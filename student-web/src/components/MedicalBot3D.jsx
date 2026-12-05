import { useState, useEffect, useId, useRef } from 'react';
import aiMascotImg from '../assets/ai-mascot.png';
import styles from './MedicalBot3D.module.css';

export const BOT_EXPRESSIONS = ['happy', 'thinking', 'speaking', 'excited', 'wink', 'clinical'];

/**
 * Hybrid Photorealistic 3D Medical AI Doctor Mascot:
 * Renders the studio-lit 3D clay & glass mascot sprite inside a CSS 3D
 * perspective stage with pointer-follow 3D tilt, levitation shadow,
 * pulsing antenna sensor halos, and an animated curved dark-glass visor
 * displaying glowing cyan holographic facial expressions.
 */
export default function MedicalBot3D({
  size = 76,
  expression = 'happy',
  interactive = true,
  showShadow = true,
  showSparkles = true,
  onExpressionChange,
  title,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [overrideExpr, setOverrideExpr] = useState(null);

  const activeExpr = overrideExpr || expression || 'happy';

  useEffect(() => {
    setOverrideExpr(null);
  }, [expression]);

  // Natural blinking in happy mode
  useEffect(() => {
    if (activeExpr !== 'happy') return;
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 190);
    }, 3400);
    return () => {
      clearInterval(interval);
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, [activeExpr]);

  const handlePointerMove = (e) => {
    if (!interactive || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rx: Math.max(-16, Math.min(16, -ny * 16)),
      ry: Math.max(-18, Math.min(18, nx * 18)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleTap = () => {
    if (!interactive) return;
    const idx = BOT_EXPRESSIONS.indexOf(activeExpr);
    const next = BOT_EXPRESSIONS[(idx + 1) % BOT_EXPRESSIONS.length];
    setOverrideExpr(next);
    if (onExpressionChange) onExpressionChange(next);
  };

  const floatStateClass =
    activeExpr === 'excited'
      ? styles.exprExcited
      : activeExpr === 'thinking'
        ? styles.exprThinking
        : activeExpr === 'wink'
          ? styles.exprWink
          : activeExpr === 'speaking'
            ? styles.exprSpeaking
            : '';

  // For default non-blinking 'happy', let the native studio-lit happy visor shine through untouched
  const showHolographicVisor = activeExpr !== 'happy' || isBlinking;
  const glowFilterId = `mbVisorGlow-${uid}`;

  return (
    <div
      ref={stageRef}
      className={`${styles.stage} ${interactive ? styles.interactive : ''} ${className}`}
      style={{ width: size, height: size }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={interactive ? handleTap : undefined}
      title={title}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleTap();
              }
            }
          : undefined
      }
      aria-label={interactive ? `SAMU 3D AI Mascot (${activeExpr})` : undefined}
    >
      <div
        className={styles.rig}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <div className={`${styles.floatWrap} ${floatStateClass}`}>
          {showShadow && <div className={styles.shadowLayer} />}
          <div className={styles.auraHalo} />

          {/* Studio 3D clay & glass mascot */}
          <img
            src={aiMascotImg}
            alt="SAMU 3D AI Doctor Mascot"
            className={styles.modelBase}
            draggable={false}
          />

          {/* Glowing sensor antenna halos */}
          <span className={styles.antennaHaloLeft} />
          <span className={styles.antennaHaloRight} />

          {/* Clinical stethoscope heartbeat pulse */}
          {activeExpr === 'clinical' && <span className={styles.stethPulse} />}

          {/* Holographic curved dark-glass visor expressions */}
          {showHolographicVisor && (
            <div className={styles.visorScreenMask}>
              <div className={styles.visorGlare} />
              <svg className={styles.visorSvg} viewBox="0 0 100 66" fill="none">
                <defs>
                  <filter id={glowFilterId} x="-35%" y="-35%" width="170%" height="170%">
                    <feGaussianBlur stdDeviation="2.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                <g filter={`url(#${glowFilterId})`}>
                  {/* Natural blink */}
                  {activeExpr === 'happy' && isBlinking && (
                    <>
                      <path d="M22 30 Q30 33 38 30" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" />
                      <path d="M62 30 Q70 33 78 30" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" />
                      <path d="M43 41 Q50 48 57 41" stroke="#67E8F9" strokeWidth="4" strokeLinecap="round" />
                    </>
                  )}

                  {/* Thinking: curious gaze + pulsing cyan dots */}
                  {activeExpr === 'thinking' && (
                    <>
                      <circle cx="30" cy="28" r="5" fill="#22D3EE" />
                      <circle cx="31.5" cy="26.5" r="1.8" fill="#ECFEFF" />
                      <path d="M61 28 Q70 22 79 28" stroke="#22D3EE" strokeWidth="4.4" strokeLinecap="round" />
                      <path d="M42 44 Q50 40 58 44" stroke="#67E8F9" strokeWidth="3.8" strokeLinecap="round" />
                      <circle cx="71" cy="14" r="2.2" fill="#67E8F9" className={styles.thinkDot1} />
                      <circle cx="78" cy="12" r="2.5" fill="#A5F3FC" className={styles.thinkDot2} />
                      <circle cx="85" cy="10" r="2.8" fill="#ECFEFF" className={styles.thinkDot3} />
                    </>
                  )}

                  {/* Speaking: animated cyan voice equalizer */}
                  {activeExpr === 'speaking' && (
                    <>
                      <path d="M21 27 Q30 16 39 27" stroke="#22D3EE" strokeWidth="4.8" strokeLinecap="round" />
                      <path d="M61 27 Q70 16 79 27" stroke="#22D3EE" strokeWidth="4.8" strokeLinecap="round" />
                      <rect x="33" y="38" width="5" height="12" rx="2.5" fill="#67E8F9" className={styles.speakBar1} />
                      <rect x="42.5" y="34" width="5" height="20" rx="2.5" fill="#22D3EE" className={styles.speakBar2} />
                      <rect x="52.5" y="34" width="5" height="20" rx="2.5" fill="#22D3EE" className={styles.speakBar3} />
                      <rect x="62" y="38" width="5" height="12" rx="2.5" fill="#67E8F9" className={styles.speakBar4} />
                    </>
                  )}

                  {/* Excited: sparkling star eyes + cheerful blush + grin */}
                  {activeExpr === 'excited' && (
                    <>
                      <path d="M30 15 L32.8 23.2 L41 26 L32.8 28.8 L30 37 L27.2 28.8 L19 26 L27.2 23.2 Z" fill="#67E8F9" />
                      <path d="M70 15 L72.8 23.2 L81 26 L72.8 28.8 L70 37 L67.2 28.8 L59 26 L67.2 23.2 Z" fill="#67E8F9" />
                      <ellipse cx="19" cy="39" rx="5" ry="2.6" fill="#FB7185" opacity="0.72" />
                      <ellipse cx="81" cy="39" rx="5" ry="2.6" fill="#FB7185" opacity="0.72" />
                      <path d="M38 38 Q50 54 62 38 Z" fill="#22D3EE" />
                    </>
                  )}

                  {/* Wink: cheerful arc + playful wink + smirk */}
                  {activeExpr === 'wink' && (
                    <>
                      <path d="M21 29 Q30 17 39 29" stroke="#22D3EE" strokeWidth="5" strokeLinecap="round" />
                      <path d="M61 28 L79 28" stroke="#67E8F9" strokeWidth="4.8" strokeLinecap="round" />
                      <path d="M40 41 Q51 50 61 39" stroke="#67E8F9" strokeWidth="4.4" strokeLinecap="round" />
                    </>
                  )}

                  {/* Clinical: precision glowing eyes + live ECG heartbeat wave */}
                  {activeExpr === 'clinical' && (
                    <>
                      <circle cx="31" cy="22" r="4.2" fill="#22D3EE" />
                      <circle cx="69" cy="22" r="4.2" fill="#22D3EE" />
                      <path
                        d="M14 43 L31 43 L37 34 L43 52 L50 28 L56 48 L61 43 L86 43"
                        stroke="#34D399"
                        strokeWidth="3.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={styles.ecgLine}
                      />
                    </>
                  )}
                </g>
              </svg>
            </div>
          )}

          {/* Extra orbiting sparkles */}
          {showSparkles && (
            <svg className={styles.sparkleLayer} viewBox="0 0 200 200" fill="none">
              <g className={styles.sparkleItem} fill="#67E8F9">
                <path d="M22 64 L24 68 L28 70 L24 72 L22 76 L20 72 L16 70 L20 68 Z" />
                <path d="M178 88 L180 92 L184 94 L180 96 L178 100 L176 96 L172 94 L176 92 Z" opacity="0.85" />
              </g>
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
