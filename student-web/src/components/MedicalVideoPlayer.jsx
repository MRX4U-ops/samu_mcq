import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX,
  Maximize, Minimize, PictureInPicture2, Subtitles, AlertCircle, RefreshCw,
  Settings, Check
} from 'lucide-react';
import styles from './MedicalVideoPlayer.module.css';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

const QUALITY_OPTIONS = [
  { id: 'original', label: 'Original', desc: 'Full quality', dataRate: '~25+ MB/min' },
  { id: '1024', label: '1024p', desc: 'Full HD+', dataRate: '~20 MB/min' },
  { id: '720', label: '720p', desc: 'HD', dataRate: '~12 MB/min' },
  { id: '480', label: '480p', desc: 'SD Clear', dataRate: '~6.7 MB/min' },
  { id: '360', label: '360p', desc: 'Data Saver', dataRate: '~4.0 MB/min' },
  { id: '240', label: '240p', desc: 'Low Data', dataRate: '~2.3 MB/min' },
  { id: '144', label: '144p', desc: 'Ultra Saver', dataRate: '~1.2 MB/min' },
];

const QUALITY_STORAGE_KEY = 'samu_video_quality';

function buildStreamSrc(baseSrc, quality, startSec) {
  if (!baseSrc) return '';
  if (!/\/api\/telegram\/stream\//i.test(baseSrc)) return baseSrc;
  const sep = baseSrc.includes('?') ? '&' : '?';
  let url = `${baseSrc}${sep}quality=${encodeURIComponent(quality || 'original')}`;
  if (quality && quality !== 'original' && startSec > 0) {
    url += `&start=${Math.floor(startSec)}`;
  }
  return url;
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export default function MedicalVideoPlayer({
  src,
  poster,
  subtitleUrl,
  initialPosition = 0,
  onProgress,
  title,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const lastSavedPosRef = useRef(initialPosition || 0);
  const resumedRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualities, setQualities] = useState([]);
  const [activeQuality, setActiveQuality] = useState(-1); // -1 = Auto (HLS)
  const [selectedQuality, setSelectedQuality] = useState(() => {
    try {
      return localStorage.getItem(QUALITY_STORAGE_KEY) || 'original';
    } catch {
      return 'original';
    }
  });
  const [streamStartOffset, setStreamStartOffset] = useState(0);
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(Boolean(subtitleUrl));
  const [retryKey, setRetryKey] = useState(0);
  const pendingSeekRef = useRef(null);
  const shouldAutoPlayRef = useRef(false);
  const knownDurationRef = useRef(0);

  const isTelegramStream = useMemo(() => /\/api\/telegram\/stream\//i.test(src || ''), [src]);
  const isHlsSource = useMemo(() => /\.m3u8(\?|$)/i.test(src || ''), [src]);
  const effectiveSrc = useMemo(
    () => (isTelegramStream ? buildStreamSrc(src, selectedQuality, streamStartOffset) : src),
    [src, isTelegramStream, selectedQuality, streamStartOffset]
  );

  const emitProgress = useCallback((force = false) => {
    const v = videoRef.current;
    if (!v || !onProgress) return;
    const isTranscoded = isTelegramStream && selectedQuality !== 'original';
    const pos = (isTranscoded ? streamStartOffset : 0) + (v.currentTime || 0);
    const dur = v.duration || 0;
    const delta = Math.max(0, pos - lastSavedPosRef.current);
    if (!force && Math.abs(pos - lastSavedPosRef.current) < 5) return;
    lastSavedPosRef.current = pos;
    onProgress({
      lastPosition: pos,
      totalDuration: dur,
      watchedDelta: delta > 0 && delta < 30 ? delta : 0,
    });
  }, [onProgress, isTelegramStream, selectedQuality, streamStartOffset]);

  // Reset offset when base src changes
  useEffect(() => {
    setStreamStartOffset(0);
    pendingSeekRef.current = null;
    resumedRef.current = false;
    knownDurationRef.current = 0;
  }, [src]);

  // Attach MP4 or HLS source cleanly
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !effectiveSrc) {
      setLoading(false);
      setError('Video stream URL is unavailable.');
      return;
    }

    setLoading(true);
    setError('');
    setQualities([]);
    setActiveQuality(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (isHlsSource && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hlsRef.current = hls;
      hls.loadSource(effectiveSrc);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        setLoading(false);
        if (Array.isArray(data?.levels) && data.levels.length > 0) {
          setQualities(
            data.levels.map((lvl, idx) => ({
              idx,
              label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
            }))
          );
        }
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data?.fatal) {
          setLoading(false);
          setError('Unable to stream HLS video. Please check your connection and retry.');
        }
      });
    } else {
      video.src = effectiveSrc;
      video.playbackRate = speed;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [effectiveSrc, isHlsSource, retryKey]);

  // Periodic progress save every 10s while playing
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => emitProgress(false), 10000);
    return () => clearInterval(id);
  }, [playing, emitProgress]);

  // Track fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => setError('Playback could not start. Tap Retry or check stream source.'));
    } else {
      v.pause();
    }
  };

  const seekBy = (delta) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, (v.currentTime || 0) + delta));
  };

  const handleSpeedChange = (val) => {
    const s = Number(val);
    setSpeed(s);
    if (videoRef.current) videoRef.current.playbackRate = s;
  };

  const handleQualityChange = (val) => {
    const idx = Number(val);
    setActiveQuality(idx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = idx;
    }
    setQualityMenuOpen(false);
  };

  const handleResolutionSelect = (qualityId) => {
    setQualityMenuOpen(false);
    if (qualityId === selectedQuality) return;
    const v = videoRef.current;
    const isCurrentlyTranscoded = isTelegramStream && selectedQuality !== 'original';
    const currentPos = v ? (isCurrentlyTranscoded ? streamStartOffset : 0) + (v.currentTime || 0) : 0;
    shouldAutoPlayRef.current = Boolean(v && !v.paused);
    try {
      localStorage.setItem(QUALITY_STORAGE_KEY, qualityId);
    } catch {}
    if (qualityId === 'original') {
      pendingSeekRef.current = currentPos;
      setStreamStartOffset(0);
    } else {
      pendingSeekRef.current = null;
      setStreamStartOffset(Math.floor(currentPos));
    }
    setSelectedQuality(qualityId);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        if (window.screen?.orientation?.lock) {
          window.screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
        if (window.screen?.orientation?.unlock) {
          window.screen.orientation.unlock();
        }
      }
    } catch {}
  };

  const togglePiP = async () => {
    const v = videoRef.current;
    if (!v || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await v.requestPictureInPicture();
      }
    } catch {}
  };

  const toggleSubtitles = () => {
    const v = videoRef.current;
    const next = !subtitlesOn;
    setSubtitlesOn(next);
    if (v && v.textTracks && v.textTracks.length > 0) {
      v.textTracks[0].mode = next ? 'showing' : 'hidden';
    }
  };

  return (
    <div ref={containerRef} className={styles.playerShell}>
      <video
        ref={videoRef}
        className={styles.videoEl}
        poster={poster || undefined}
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onLoadStart={() => setLoading(true)}
        onCanPlay={() => setLoading(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
        }}
        onPause={() => {
          setPlaying(false);
          emitProgress(true);
        }}
        onEnded={() => {
          setPlaying(false);
          emitProgress(true);
        }}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          const isTranscoded = isTelegramStream && selectedQuality !== 'original';
          if (Number.isFinite(v.duration) && v.duration > 0) {
            const candidate = isTranscoded ? streamStartOffset + v.duration : v.duration;
            if (!isTranscoded || candidate > knownDurationRef.current) {
              knownDurationRef.current = candidate;
            }
            setDuration(Math.max(knownDurationRef.current, candidate));
          }
          v.playbackRate = speed;
          setLoading(false);
          if (pendingSeekRef.current !== null && pendingSeekRef.current > 0) {
            const target = pendingSeekRef.current;
            pendingSeekRef.current = null;
            if (target < (v.duration || Infinity) - 1) v.currentTime = target;
          } else if (!resumedRef.current && initialPosition > 5 && initialPosition < (v.duration || Infinity) - 5) {
            if (isTranscoded) {
              setStreamStartOffset(Math.floor(initialPosition));
            } else {
              v.currentTime = initialPosition;
            }
            resumedRef.current = true;
          }
          if (shouldAutoPlayRef.current) {
            shouldAutoPlayRef.current = false;
            v.play().catch(() => {});
          }
        }}
        onDurationChange={(e) => {
          const v = e.currentTarget;
          const isTranscoded = isTelegramStream && selectedQuality !== 'original';
          if (Number.isFinite(v.duration) && v.duration > 0) {
            const candidate = isTranscoded ? streamStartOffset + v.duration : v.duration;
            if (!isTranscoded || candidate > knownDurationRef.current) {
              knownDurationRef.current = candidate;
            }
            setDuration(Math.max(knownDurationRef.current, candidate));
          }
        }}
        onTimeUpdate={(e) => {
          const isTranscoded = isTelegramStream && selectedQuality !== 'original';
          const t = (isTranscoded ? streamStartOffset : 0) + (e.currentTarget.currentTime || 0);
          setCurrentTime(t);
          if (isTranscoded && t > knownDurationRef.current) {
            knownDurationRef.current = t;
            setDuration(t);
          }
        }}
        onError={() => {
          if (isTelegramStream && selectedQuality !== 'original') {
            try { localStorage.setItem(QUALITY_STORAGE_KEY, 'original'); } catch {}
            setStreamStartOffset(0);
            setSelectedQuality('original');
            return;
          }
          setLoading(false);
          setError('Video source could not be loaded. It may be unavailable or your network interrupted.');
        }}
      >
        {subtitleUrl && (
          <track
            kind="subtitles"
            src={subtitleUrl}
            srcLang="en"
            label="English"
            default={subtitlesOn}
          />
        )}
      </video>

      {loading && !error && (
        <div className={styles.centerOverlay} style={{ pointerEvents: 'none' }}>
          <div className={styles.spinner} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Loading lecture stream...</span>
        </div>
      )}

      {error && (
        <div className={styles.centerOverlay}>
          <AlertCircle size={34} color="#F87171" />
          <div style={{ fontWeight: 700, fontSize: 15 }}>{title || 'Playback Unavailable'}</div>
          <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1', maxWidth: 380 }}>{error}</p>
          <button
            type="button"
            className={styles.retryBtn}
            onClick={() => setRetryKey((k) => k + 1)}
          >
            <RefreshCw size={15} /> Retry Playback
          </button>
        </div>
      )}

      <div className={styles.controlsBar}>
        <div className={styles.seekRow}>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={1}
            value={currentTime}
            onChange={(e) => {
              const t = Number(e.target.value);
              setCurrentTime(t);
              if (isTelegramStream && selectedQuality !== 'original') {
                shouldAutoPlayRef.current = Boolean(videoRef.current && !videoRef.current.paused);
                setStreamStartOffset(Math.floor(t));
              } else if (videoRef.current) {
                videoRef.current.currentTime = t;
              }
            }}
            className={styles.seekInput}
            aria-label="Seek video"
          />
          <span className={styles.timeText}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className={styles.btnRow}>
          <div className={styles.leftControls}>
            <button type="button" className={styles.ctrlBtn} onClick={togglePlay} title={playing ? 'Pause' : 'Play'}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button type="button" className={styles.ctrlBtn} onClick={() => seekBy(-10)} title="Backward 10s">
              <RotateCcw size={14} /> 10s
            </button>
            <button type="button" className={styles.ctrlBtn} onClick={() => seekBy(10)} title="Forward 10s">
              10s <RotateCw size={14} />
            </button>
            <button
              type="button"
              className={styles.ctrlBtn}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (videoRef.current) videoRef.current.muted = next;
              }}
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const vol = Number(e.target.value);
                setVolume(vol);
                setMuted(vol === 0);
                if (videoRef.current) {
                  videoRef.current.volume = vol;
                  videoRef.current.muted = vol === 0;
                }
              }}
              className={styles.volSlider}
              aria-label="Volume"
            />
          </div>

          <div className={styles.rightControls}>
            <select
              className={styles.ctrlSelect}
              value={speed}
              onChange={(e) => handleSpeedChange(e.target.value)}
              aria-label="Playback speed"
              title="Playback speed"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>{s}x</option>
              ))}
            </select>

            {(qualities.length > 0 || isTelegramStream) && (
              <div className={styles.qualityWrap}>
                <button
                  type="button"
                  className={`${styles.ctrlBtn} ${qualityMenuOpen || selectedQuality !== 'original' ? styles.qualityBtnActive : ''}`}
                  onClick={() => setQualityMenuOpen((o) => !o)}
                  aria-label="Video quality"
                  title="Video quality & data saver"
                >
                  <Settings size={14} />
                  <span>
                    {qualities.length > 0
                      ? (activeQuality === -1 ? 'Auto' : (qualities.find((q) => q.idx === activeQuality)?.label || 'Auto'))
                      : (QUALITY_OPTIONS.find((q) => q.id === selectedQuality)?.label || 'Original')}
                  </span>
                </button>

                {qualityMenuOpen && (
                  <div className={styles.qualityPanel} role="menu" aria-label="Video quality options">
                    <div className={styles.qualityHeader}>
                      <span>Quality</span>
                      <span className={styles.qualitySub}>Data by resolution</span>
                    </div>

                    {qualities.length > 0 ? (
                      <>
                        <button
                          type="button"
                          className={`${styles.qualityOption} ${activeQuality === -1 ? styles.qualityOptionActive : ''}`}
                          onClick={() => handleQualityChange(-1)}
                        >
                          <span>Auto</span>
                          <span className={styles.qualityMeta}>
                            Adaptive {activeQuality === -1 && <Check size={13} />}
                          </span>
                        </button>
                        {qualities.map((q) => (
                          <button
                            type="button"
                            key={q.idx}
                            className={`${styles.qualityOption} ${activeQuality === q.idx ? styles.qualityOptionActive : ''}`}
                            onClick={() => handleQualityChange(q.idx)}
                          >
                            <span>{q.label}</span>
                            <span className={styles.qualityMeta}>
                              {activeQuality === q.idx && <Check size={13} />}
                            </span>
                          </button>
                        ))}
                      </>
                    ) : (
                      QUALITY_OPTIONS.map((q) => {
                        const isActive = selectedQuality === q.id;
                        return (
                          <button
                            type="button"
                            key={q.id}
                            className={`${styles.qualityOption} ${isActive ? styles.qualityOptionActive : ''}`}
                            onClick={() => handleResolutionSelect(q.id)}
                          >
                            <span>{q.label}</span>
                            <span className={styles.qualityMeta}>
                              <span>{q.dataRate}</span>
                              {isActive && <Check size={13} />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {subtitleUrl && (
              <button
                type="button"
                className={styles.ctrlBtn}
                onClick={toggleSubtitles}
                title="Toggle Subtitles"
                style={{ opacity: subtitlesOn ? 1 : 0.6 }}
              >
                <Subtitles size={15} />
              </button>
            )}

            {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
              <button type="button" className={styles.ctrlBtn} onClick={togglePiP} title="Picture-in-Picture">
                <PictureInPicture2 size={15} />
              </button>
            )}

            <button type="button" className={styles.ctrlBtn} onClick={toggleFullscreen} title="Fullscreen">
              {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
