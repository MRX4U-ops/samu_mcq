import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX,
  Maximize, Minimize, PictureInPicture2, Subtitles, AlertCircle, RefreshCw,
  Settings, Check, Wifi, WifiOff, Leaf
} from 'lucide-react';
import {
  estimateMbPerHourFromLevel,
  formatDataEstimate,
  getNetworkSnapshot,
} from '../utils/videoDataEstimator';
import styles from './MedicalVideoPlayer.module.css';

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const DATA_SAVER_KEY = 'samu_data_saver';
const LOCAL_PROGRESS_PREFIX = 'samu_video_progress_';

function getProgressStorageKey(src) {
  if (!src) return '';
  const cleaned = String(src).replace(/([?&])(token|_r)=[^&]+/gi, '$1').replace(/[?&]$/, '');
  return LOCAL_PROGRESS_PREFIX + cleaned.slice(-120);
}

function readLocalProgress(src) {
  try {
    const key = getProgressStorageKey(src);
    if (!key) return null;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalProgress(src, pos, dur) {
  try {
    const key = getProgressStorageKey(src);
    if (!key || !Number.isFinite(pos)) return;
    const completed = dur > 0 && pos / dur >= 0.9;
    localStorage.setItem(
      key,
      JSON.stringify({
        lastPosition: Math.floor(pos),
        totalDuration: Math.floor(dur || 0),
        completed,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function appendRecoveryParam(baseSrc, nonce) {
  if (!baseSrc || !nonce) return baseSrc || '';
  const sep = baseSrc.includes('?') ? '&' : '?';
  return `${baseSrc}${sep}_r=${nonce}`;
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
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef(null);
  const stallTimerRef = useRef(null);
  const lastTapRef = useRef({ time: 0, x: 0 });
  const touchStartRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [networkBanner, setNetworkBanner] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [brightness, setBrightness] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualities, setQualities] = useState([]);
  const [activeQuality, setActiveQuality] = useState(-1);

  const [dataSaver, setDataSaver] = useState(() => {
    try {
      const saved = localStorage.getItem(DATA_SAVER_KEY);
      if (saved !== null) return saved === '1';
      return getNetworkSnapshot().saveData;
    } catch {
      return false;
    }
  });

  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [subtitlesOn, setSubtitlesOn] = useState(Boolean(subtitleUrl));
  const [recoveryNonce, setRecoveryNonce] = useState(0);
  const [hoverSeek, setHoverSeek] = useState(null);
  const [gestureHud, setGestureHud] = useState(null);
  const gestureTimerRef = useRef(null);
  const pendingSeekRef = useRef(null);
  const shouldAutoPlayRef = useRef(false);

  const effectiveResumePos = useMemo(() => {
    if (initialPosition > 5) return initialPosition;
    const local = readLocalProgress(src);
    if (local && !local.completed && local.lastPosition > 5) {
      return local.lastPosition;
    }
    return 0;
  }, [src, initialPosition]);

  const isHlsSource = useMemo(() => /\.m3u8(\?|$)/i.test(src || ''), [src]);

  // Always use verified Original HTTP 206 stream for single-file sources (never broken transcoded URLs)
  const effectiveSrc = useMemo(() => appendRecoveryParam(src, recoveryNonce), [src, recoveryNonce]);

  const remainingSeconds = useMemo(
    () => Math.max(0, (duration || 0) - (currentTime || 0)),
    [duration, currentTime]
  );

  const showHud = useCallback((label, side = 'center') => {
    setGestureHud({ label, side });
    if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = setTimeout(() => setGestureHud(null), 750);
  }, []);

  const clearTimers = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const emitProgress = useCallback(
    (force = false) => {
      const v = videoRef.current;
      if (!v) return;
      const pos = v.currentTime || 0;
      const dur = v.duration || 0;
      const delta = Math.max(0, pos - lastSavedPosRef.current);
      if (!force && Math.abs(pos - lastSavedPosRef.current) < 5) return;
      lastSavedPosRef.current = pos;
      writeLocalProgress(src, pos, dur);
      if (onProgress) {
        onProgress({
          lastPosition: pos,
          totalDuration: dur,
          watchedDelta: delta > 0 && delta < 30 ? delta : 0,
        });
      }
    },
    [onProgress, src]
  );

  const triggerSilentRecovery = useCallback(
    (reason = 'Stream interrupted') => {
      const v = videoRef.current;
      const attempt = retryCountRef.current + 1;
      if (attempt > 3) {
        clearTimers();
        setLoading(false);
        setNetworkBanner('');
        setError('Video stream could not be loaded after 3 automatic retries. Please check your connection and tap Retry.');
        return false;
      }

      if (v) {
        const pos = v.currentTime || currentTime;
        if (pos > 0.5) pendingSeekRef.current = pos;
        shouldAutoPlayRef.current = !v.paused || playing;
      }

      retryCountRef.current = attempt;
      const delayMs = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
      setNetworkBanner(`${reason} — reconnecting (${attempt}/3)...`);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(() => {
        setRecoveryNonce((n) => n + 1);
      }, delayMs);
      return true;
    },
    [clearTimers, currentTime, playing]
  );

  useEffect(() => {
    pendingSeekRef.current = null;
    resumedRef.current = false;
    retryCountRef.current = 0;
    setRecoveryNonce(0);
    setNetworkBanner('');
    setError('');
  }, [src]);

  useEffect(() => {
    const onOffline = () => setNetworkBanner('Connection lost — waiting to resume...');
    const onOnline = () => {
      setNetworkBanner('');
      if (error) {
        retryCountRef.current = 0;
        setError('');
        setRecoveryNonce((n) => n + 1);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [error]);

  // Attach MP4 (HTTP 206) or HLS (.m3u8) source cleanly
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
      const net = getNetworkSnapshot();
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        startLevel: -1,
        capLevelToPlayerSize: true,
        maxBufferLength: dataSaver ? 18 : 40,
        maxMaxBufferLength: dataSaver ? 30 : 80,
        abrEwmaDefaultEstimate: net.downlink > 0 ? net.downlink * 1_000_000 : 1_200_000,
      });
      hlsRef.current = hls;
      hls.loadSource(effectiveSrc);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        setLoading(false);
        setNetworkBanner('');
        retryCountRef.current = 0;
        if (Array.isArray(data?.levels) && data.levels.length > 0) {
          const mapped = data.levels.map((lvl, idx) => ({
            idx,
            height: lvl.height || 0,
            bitrate: lvl.bitrate || 0,
            mbPerHour: estimateMbPerHourFromLevel(lvl.bitrate, lvl.height),
            label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
          }));
          setQualities(mapped);
          if (dataSaver) {
            const capIdx = mapped.reduce((best, l) => (l.height <= 480 && l.idx > best ? l.idx : best), -1);
            if (capIdx >= 0) hls.autoLevelCapping = capIdx;
          }
        }
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data?.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && retryCountRef.current < 3) {
          const attempt = retryCountRef.current + 1;
          retryCountRef.current = attempt;
          setNetworkBanner(`Reconnecting stream (${attempt}/3)...`);
          retryTimerRef.current = setTimeout(() => hls.startLoad(), 1000 * Math.pow(2, attempt - 1));
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && retryCountRef.current < 3) {
          retryCountRef.current += 1;
          hls.recoverMediaError();
          return;
        }
        triggerSilentRecovery('HLS stream interrupted');
      });
    } else {
      video.src = effectiveSrc;
      video.playbackRate = speed;
      video.preservesPitch = true;
    }

    return () => {
      clearTimers();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [effectiveSrc, isHlsSource, dataSaver, clearTimers]);

  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls || qualities.length === 0) return;
    if (dataSaver) {
      const capIdx = qualities.reduce((best, l) => (l.height <= 480 && l.idx > best ? l.idx : best), -1);
      hls.autoLevelCapping = capIdx >= 0 ? capIdx : -1;
    } else {
      hls.autoLevelCapping = -1;
    }
  }, [dataSaver, qualities]);

  useEffect(() => {
    const onBeforeUnload = () => emitProgress(true);
    window.addEventListener('beforeunload', onBeforeUnload);
    let id = null;
    if (playing) {
      id = setInterval(() => emitProgress(false), 10000);
    }
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (id) clearInterval(id);
    };
  }, [playing, emitProgress]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => setError('Playback could not start. Tap Retry or check stream source.'));
    } else {
      v.pause();
    }
  }, []);

  const seekBy = useCallback(
    (delta) => {
      const v = videoRef.current;
      if (!v) return;
      v.currentTime = Math.max(0, Math.min(v.duration || 0, (v.currentTime || 0) + delta));
      showHud(delta > 0 ? `+${delta}s` : `${delta}s`, delta > 0 ? 'right' : 'left');
    },
    [showHud]
  );

  const handleSpeedChange = useCallback((val) => {
    const s = Number(val);
    setSpeed(s);
    if (videoRef.current) {
      videoRef.current.playbackRate = s;
      videoRef.current.preservesPitch = true;
    }
  }, []);

  const handleQualityChange = (val) => {
    const idx = Number(val);
    setActiveQuality(idx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = idx;
    }
    setQualityMenuOpen(false);
  };

  const toggleDataSaver = () => {
    setDataSaver((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DATA_SAVER_KEY, next ? '1' : '0');
      } catch {}
      showHud(next ? 'Data Saver ON (Buffer Throttled)' : 'Data Saver OFF', 'center');
      return next;
    });
  };

  const toggleFullscreen = useCallback(async () => {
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
  }, []);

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

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
      if (!videoRef.current) return;

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'j':
        case 'arrowleft':
          e.preventDefault();
          seekBy(-10);
          break;
        case 'l':
        case 'arrowright':
          e.preventDefault();
          seekBy(10);
          break;
        case 'arrowup':
          e.preventDefault();
          setVolume((v) => {
            const next = Math.min(1, +(v + 0.1).toFixed(2));
            if (videoRef.current) {
              videoRef.current.volume = next;
              videoRef.current.muted = false;
            }
            setMuted(false);
            showHud(`Volume ${Math.round(next * 100)}%`, 'right');
            return next;
          });
          break;
        case 'arrowdown':
          e.preventDefault();
          setVolume((v) => {
            const next = Math.max(0, +(v - 0.1).toFixed(2));
            if (videoRef.current) {
              videoRef.current.volume = next;
              videoRef.current.muted = next === 0;
            }
            setMuted(next === 0);
            showHud(`Volume ${Math.round(next * 100)}%`, 'right');
            return next;
          });
          break;
        case 'm':
          e.preventDefault();
          setMuted((m) => {
            const next = !m;
            if (videoRef.current) videoRef.current.muted = next;
            showHud(next ? 'Muted' : 'Unmuted', 'center');
            return next;
          });
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, seekBy, toggleFullscreen, showHud]);

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      side: t.clientX - rect.left < rect.width / 2 ? 'left' : 'right',
      startVol: volume,
      startBright: brightness,
      moved: false,
    };
  };

  const handleTouchMove = (e) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dy = start.y - t.clientY;
    const dx = Math.abs(t.clientX - start.x);
    if (Math.abs(dy) > 18 && Math.abs(dy) > dx) {
      start.moved = true;
      const delta = dy / 220;
      if (start.side === 'right') {
        const nextVol = Math.max(0, Math.min(1, start.startVol + delta));
        setVolume(nextVol);
        setMuted(nextVol === 0);
        if (videoRef.current) {
          videoRef.current.volume = nextVol;
          videoRef.current.muted = nextVol === 0;
        }
        showHud(`Volume ${Math.round(nextVol * 100)}%`, 'right');
      } else {
        const nextBright = Math.max(0.4, Math.min(1.4, start.startBright + delta));
        setBrightness(nextBright);
        showHud(`Brightness ${Math.round(nextBright * 100)}%`, 'left');
      }
    }
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.moved) return;
    const now = Date.now();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const tapX = e.changedTouches?.[0]?.clientX ?? start.x;
    if (now - lastTapRef.current.time < 280) {
      const rel = (tapX - rect.left) / rect.width;
      if (rel < 0.4) {
        seekBy(-10);
      } else if (rel > 0.6) {
        seekBy(10);
      } else {
        togglePlay();
      }
      lastTapRef.current = { time: 0, x: 0 };
    } else {
      lastTapRef.current = { time: now, x: tapX };
    }
  };

  const scheduleStallRecovery = () => {
    if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
    stallTimerRef.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && !v.paused && v.readyState < 3) {
        triggerSilentRecovery('Stream stalled');
      }
    }, 7500);
  };

  const activeQualityLabel = useMemo(() => {
    if (qualities.length > 0) {
      return activeQuality === -1
        ? (dataSaver ? 'Auto (Saver)' : 'Auto')
        : (qualities.find((q) => q.idx === activeQuality)?.label || 'Auto');
    }
    return dataSaver ? 'Original (Saver)' : 'Original';
  }, [qualities, activeQuality, dataSaver]);

  return (
    <div
      ref={containerRef}
      className={styles.playerShell}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <video
        ref={videoRef}
        className={styles.videoEl}
        style={brightness !== 1 ? { filter: `brightness(${brightness})` } : undefined}
        poster={poster || undefined}
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onLoadStart={() => setLoading(true)}
        onCanPlay={() => {
          setLoading(false);
          if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
        }}
        onWaiting={() => {
          setLoading(true);
          scheduleStallRecovery();
        }}
        onStalled={() => {
          scheduleStallRecovery();
        }}
        onSuspend={() => {
          if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
        }}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
          setNetworkBanner('');
          retryCountRef.current = 0;
          if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
          if (hlsRef.current) {
            try { hlsRef.current.startLoad(); } catch {}
          }
        }}
        onPause={() => {
          setPlaying(false);
          if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
          emitProgress(true);
        }}
        onEnded={() => {
          setPlaying(false);
          if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
          emitProgress(true);
        }}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (Number.isFinite(v.duration) && v.duration > 0) {
            setDuration(v.duration);
          }
          v.playbackRate = speed;
          v.preservesPitch = true;
          setLoading(false);
          setNetworkBanner('');
          if (pendingSeekRef.current !== null && pendingSeekRef.current > 0) {
            const target = pendingSeekRef.current;
            pendingSeekRef.current = null;
            if (target < (v.duration || Infinity) - 1) v.currentTime = target;
          } else if (!resumedRef.current && effectiveResumePos > 5 && effectiveResumePos < (v.duration || Infinity) - 5) {
            v.currentTime = effectiveResumePos;
            resumedRef.current = true;
            showHud(`Resumed at ${formatTime(effectiveResumePos)}`, 'center');
          }
          if (shouldAutoPlayRef.current) {
            shouldAutoPlayRef.current = false;
            v.play().catch(() => {});
          }
        }}
        onDurationChange={(e) => {
          const v = e.currentTarget;
          if (Number.isFinite(v.duration) && v.duration > 0) {
            setDuration(v.duration);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime || 0);
        }}
        onError={() => {
          triggerSilentRecovery('Stream connection dropped');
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

      {networkBanner && !error && (
        <div className={styles.networkBanner} role="status">
          {navigator.onLine === false ? <WifiOff size={14} /> : <Wifi size={14} />}
          <span>{networkBanner}</span>
        </div>
      )}

      {gestureHud && (
        <div
          className={`${styles.gestureHud} ${
            gestureHud.side === 'left'
              ? styles.gestureLeft
              : gestureHud.side === 'right'
                ? styles.gestureRight
                : styles.gestureCenter
          }`}
        >
          {gestureHud.label}
        </div>
      )}

      {loading && !error && (
        <div className={styles.centerOverlay} style={{ pointerEvents: 'none' }}>
          <div className={styles.spinner} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            {networkBanner ? 'Reconnecting stream...' : 'Loading lecture stream...'}
          </span>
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
            onClick={() => {
              retryCountRef.current = 0;
              setError('');
              setRecoveryNonce((n) => n + 1);
            }}
          >
            <RefreshCw size={15} /> Retry Playback
          </button>
        </div>
      )}

      <div className={styles.controlsBar}>
        <div className={styles.seekRow}>
          <div
            className={styles.seekWrap}
            onMouseMove={(e) => {
              if (!duration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              setHoverSeek({ time: ratio * duration, percent: ratio * 100 });
            }}
            onMouseLeave={() => setHoverSeek(null)}
          >
            {hoverSeek && (
              <div
                className={styles.seekTooltip}
                style={{ left: `${hoverSeek.percent}%` }}
              >
                {formatTime(hoverSeek.time)}
              </div>
            )}
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={1}
              value={currentTime}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                if (videoRef.current) {
                  videoRef.current.currentTime = t;
                }
              }}
              className={styles.seekInput}
              aria-label="Seek video"
            />
          </div>
          <span className={styles.timeText}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        <div className={styles.btnRow}>
          <div className={styles.leftControls}>
            <button type="button" className={styles.ctrlBtn} onClick={togglePlay} title={playing ? 'Pause (Space)' : 'Play (Space)'}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button type="button" className={styles.ctrlBtn} onClick={() => seekBy(-10)} title="Backward 10s (J)">
              <RotateCcw size={14} /> 10s
            </button>
            <button type="button" className={styles.ctrlBtn} onClick={() => seekBy(10)} title="Forward 10s (L)">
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
              title={muted ? 'Unmute (M)' : 'Mute (M)'}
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

            <div className={styles.qualityWrap}>
              <button
                type="button"
                className={`${styles.ctrlBtn} ${qualityMenuOpen || dataSaver ? styles.qualityBtnActive : ''}`}
                onClick={() => setQualityMenuOpen((o) => !o)}
                aria-label="Video quality"
                title="Stream quality & data saver"
              >
                <Settings size={14} />
                <span>{activeQualityLabel}</span>
              </button>

              {qualityMenuOpen && (
                <div className={styles.qualityPanel} role="menu" aria-label="Video quality options">
                  <div className={styles.qualityHeader}>
                    <span>Quality &amp; Data</span>
                    <span className={styles.qualitySub}>
                      {qualities.length > 0 ? 'HLS Adaptive' : 'HTTP 206 Stream'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={`${styles.dataSaverRow} ${dataSaver ? styles.dataSaverRowActive : ''}`}
                    onClick={toggleDataSaver}
                  >
                    <span className={styles.dataSaverLabel}>
                      <Leaf size={13} /> Data Saver Mode
                    </span>
                    <span className={styles.dataSaverState}>{dataSaver ? 'ON' : 'OFF'}</span>
                  </button>

                  {qualities.length > 0 ? (
                    <>
                      <button
                        type="button"
                        className={`${styles.qualityOption} ${activeQuality === -1 ? styles.qualityOptionActive : ''}`}
                        onClick={() => handleQualityChange(-1)}
                      >
                        <span>Auto (ABR)</span>
                        <span className={styles.qualityMeta}>
                          {dataSaver ? '≤480p' : 'Adaptive'} {activeQuality === -1 && <Check size={13} />}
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
                            <span>{formatDataEstimate(q.mbPerHour, remainingSeconds)}</span>
                            {activeQuality === q.idx && <Check size={13} />}
                          </span>
                        </button>
                      ))}
                    </>
                  ) : (
                    <div className={styles.qualityOptionActive} style={{ padding: '7px 9px', borderRadius: 8, fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Original (Verified)</span>
                        <Check size={13} />
                      </div>
                      <div style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 3 }}>
                        Single-quality lecture — HTTP 206 byte-range stream for zero cutoff.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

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

            <button type="button" className={styles.ctrlBtn} onClick={toggleFullscreen} title="Fullscreen (F)">
              {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
