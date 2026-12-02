import { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import {
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX,
  Maximize, Minimize, PictureInPicture2, Subtitles, AlertCircle, RefreshCw
} from 'lucide-react';
import styles from './MedicalVideoPlayer.module.css';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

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
  const [activeQuality, setActiveQuality] = useState(-1); // -1 = Auto
  const [subtitlesOn, setSubtitlesOn] = useState(Boolean(subtitleUrl));
  const [retryKey, setRetryKey] = useState(0);

  const emitProgress = useCallback((force = false) => {
    const v = videoRef.current;
    if (!v || !onProgress) return;
    const pos = v.currentTime || 0;
    const dur = v.duration || 0;
    const delta = Math.max(0, pos - lastSavedPosRef.current);
    if (!force && Math.abs(pos - lastSavedPosRef.current) < 5) return;
    lastSavedPosRef.current = pos;
    onProgress({
      lastPosition: pos,
      totalDuration: dur,
      watchedDelta: delta > 0 && delta < 30 ? delta : 0,
    });
  }, [onProgress]);

  // Attach MP4 or HLS source cleanly
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) {
      setLoading(false);
      setError('Video stream URL is unavailable.');
      return;
    }

    setLoading(true);
    setError('');
    setQualities([]);
    setActiveQuality(-1);
    resumedRef.current = false;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls = /\.m3u8(\?|$)/i.test(src);

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      hlsRef.current = hls;
      hls.loadSource(src);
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
      video.src = src;
    }

    return () => {
      emitProgress(true);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [src, retryKey]);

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
          setDuration(v.duration || 0);
          setLoading(false);
          if (!resumedRef.current && initialPosition > 5 && initialPosition < (v.duration || Infinity) - 5) {
            v.currentTime = initialPosition;
            resumedRef.current = true;
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onError={() => {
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
              if (videoRef.current) videoRef.current.currentTime = t;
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

            {qualities.length > 0 && (
              <select
                className={styles.ctrlSelect}
                value={activeQuality}
                onChange={(e) => handleQualityChange(e.target.value)}
                aria-label="Video quality"
                title="Video quality"
              >
                <option value={-1}>Auto</option>
                {qualities.map((q) => (
                  <option key={q.idx} value={q.idx}>{q.label}</option>
                ))}
              </select>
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
