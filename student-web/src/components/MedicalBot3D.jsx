import { useState, useEffect, useId, useRef } from 'react';
import styles from './MedicalBot3D.module.css';

export const BOT_EXPRESSIONS = ['happy', 'thinking', 'speaking', 'excited', 'wink', 'clinical'];

/**
 * Interactive multi-layer 3D CSS-perspective + SVG sculpted medical AI mascot
 * supporting mouse-follow 3D tilt, floating physics, natural blinking,
 * and dynamic reactive expressions.
 */
export default function MedicalBot3D({
  size = 64,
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

  // Sync external expression changes cleanly (e.g. when loading starts)
  useEffect(() => {
    setOverrideExpr(null);
  }, [expression]);

  // Natural blinking timer in calm states
  useEffect(() => {
    if (activeExpr !== 'happy' && activeExpr !== 'speaking') return;
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 210);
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

  // Unique gradient/filter IDs per component instance
  const ids = {
    whiteClay: `mbWhiteClay-${uid}`,
    tealMetal: `mbTealMetal-${uid}`,
    visorDark: `mbVisorDark-${uid}`,
    visorRim: `mbVisorRim-${uid}`,
    stethTube: `mbStethTube-${uid}`,
    silverMetal: `mbSilver-${uid}`,
    cyanGlow: `mbCyanGlow-${uid}`,
    dropShadow: `mbDrop-${uid}`,
  };

  const sharedDefs = (
    <defs>
      <radialGradient id={ids.whiteClay} cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="58%" stopColor="#F1F5F9" />
        <stop offset="86%" stopColor="#CBD5E1" />
        <stop offset="100%" stopColor="#94A3B8" />
      </radialGradient>

      <linearGradient id={ids.tealMetal} x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stopColor="#67E8F9" />
        <stop offset="35%" stopColor="#0EA5E9" />
        <stop offset="72%" stopColor="#0D9488" />
        <stop offset="100%" stopColor="#0A3154" />
      </linearGradient>

      <radialGradient id={ids.visorDark} cx="38%" cy="30%" r="75%">
        <stop offset="0%" stopColor="#162D47" />
        <stop offset="55%" stopColor="#081526" />
        <stop offset="100%" stopColor="#020813" />
      </radialGradient>

      <linearGradient id={ids.visorRim} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#99F6E4" />
        <stop offset="50%" stopColor="#0EA5E9" />
        <stop offset="100%" stopColor="#0F4C75" />
      </linearGradient>

      <linearGradient id={ids.stethTube} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="50%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#0A3154" />
      </linearGradient>

      <radialGradient id={ids.silverMetal} cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="48%" stopColor="#CBD5E1" />
        <stop offset="100%" stopColor="#475569" />
      </radialGradient>

      <filter id={ids.cyanGlow} x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <filter id={ids.dropShadow} x="-20%" y="-20%" width="140%" height="145%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0A3154" floodOpacity="0.22" />
      </filter>
    </defs>
  );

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

          {/* Layer 1: Torso & Miniature 3D Stethoscope */}
          <svg className={styles.layerBody} viewBox="0 0 200 200" fill="none">
            {sharedDefs}
            <g filter={`url(#${ids.dropShadow})`}>
              {/* Lower sphere base cap */}
              <ellipse cx="100" cy="166" rx="22" ry="7" fill={`url(#${ids.tealMetal})`} />

              {/* Main glossy white spherical chest/body */}
              <ellipse cx="100" cy="137" rx="41" ry="33" fill={`url(#${ids.whiteClay})`} />

              {/* Side teal-blue armor curve panels */}
              <path
                d="M61 124 C56 142, 62 158, 76 164 C69 151, 69 134, 73 121 Z"
                fill={`url(#${ids.tealMetal})`}
              />
              <path
                d="M139 124 C144 142, 138 158, 124 164 C131 151, 131 134, 127 121 Z"
                fill={`url(#${ids.tealMetal})`}
              />

              {/* Neck collar ring */}
              <ellipse cx="100" cy="112" rx="28" ry="8" fill="#0F172A" />
              <ellipse cx="100" cy="114" rx="29" ry="7" fill={`url(#${ids.tealMetal})`} />

              {/* Stethoscope clinical blue tubing draped across chest */}
              <path
                d="M73 111 C67 126, 73 145, 96 147 C115 149, 127 137, 127 111"
                stroke={`url(#${ids.stethTube})`}
                strokeWidth="6.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M73 111 C67 126, 73 145, 96 147 C115 149, 127 137, 127 111"
                stroke="#BAE6FD"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity="0.55"
                fill="none"
              />
              {/* Downward stem to chestpiece & silver earpieces */}
              <path
                d="M99 147 C101 157, 114 162, 123 156 C129 152, 128 144, 124 140"
                stroke={`url(#${ids.stethTube})`}
                strokeWidth="4.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M73 113 C67 124, 66 138, 72 150 C76 155, 81 154, 83 149"
                stroke={`url(#${ids.silverMetal})`}
                strokeWidth="3.1"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M77 114 C83 125, 86 138, 84 149"
                stroke={`url(#${ids.silverMetal})`}
                strokeWidth="3.1"
                strokeLinecap="round"
                fill="none"
              />
              {/* Silver diaphragm chestpiece */}
              <circle cx="122" cy="138" r="10.5" fill={`url(#${ids.silverMetal})`} stroke="#475569" strokeWidth="1.2" />
              <circle cx="122" cy="138" r="6.5" fill="#94A3B8" stroke="#FFFFFF" strokeWidth="0.9" />
              <circle cx="122" cy="138" r="2.6" fill="#0EA5E9" />
            </g>
          </svg>

          {/* Layer 2: Floating Segmented Robotic Arms */}
          <svg className={styles.layerArms} viewBox="0 0 200 200" fill="none">
            {sharedDefs}
            <g className={styles.armLeft} filter={`url(#${ids.dropShadow})`}>
              <rect x="40" y="121" width="13" height="24" rx="6.5" transform="rotate(14 46 133)" fill={`url(#${ids.whiteClay})`} />
              <ellipse cx="44" cy="145" rx="6" ry="5" fill={`url(#${ids.tealMetal})`} />
              <circle cx="40" cy="152" r="2.4" fill="#CBD5E1" />
              <circle cx="44" cy="153" r="2.4" fill="#CBD5E1" />
              <circle cx="48" cy="152" r="2.3" fill="#CBD5E1" />
            </g>
            <g className={styles.armRight} filter={`url(#${ids.dropShadow})`}>
              <rect x="147" y="121" width="13" height="24" rx="6.5" transform="rotate(-14 154 133)" fill={`url(#${ids.whiteClay})`} />
              <ellipse cx="156" cy="145" rx="6" ry="5" fill={`url(#${ids.tealMetal})`} />
              <circle cx="152" cy="152" r="2.3" fill="#CBD5E1" />
              <circle cx="156" cy="153" r="2.4" fill="#CBD5E1" />
              <circle cx="160" cy="152" r="2.4" fill="#CBD5E1" />
            </g>
          </svg>

          {/* Layer 3: Spherical Head Dome, Earpods & Dual Sensor Antennae */}
          <svg className={styles.layerHead} viewBox="0 0 200 200" fill="none">
            {sharedDefs}
            <g filter={`url(#${ids.dropShadow})`}>
              {/* Left & Right Sensor Antennae */}
              <g className={styles.antennaPulse}>
                <line x1="74" y1="45" x2="66" y2="29" stroke="#94A3B8" strokeWidth="4.2" strokeLinecap="round" />
                <circle cx="65" cy="26" r="6.5" fill={`url(#${ids.tealMetal})`} />
                <circle cx="63.5" cy="24.5" r="2.8" fill="#A5F3FC" />

                <line x1="126" y1="45" x2="134" y2="29" stroke="#94A3B8" strokeWidth="4.2" strokeLinecap="round" />
                <circle cx="135" cy="26" r="6.5" fill={`url(#${ids.tealMetal})`} />
                <circle cx="133.5" cy="24.5" r="2.8" fill="#A5F3FC" />
              </g>

              {/* Side Earpods */}
              <rect x="44" y="65" width="11" height="26" rx="5.5" fill={`url(#${ids.tealMetal})`} />
              <rect x="145" y="65" width="11" height="26" rx="5.5" fill={`url(#${ids.tealMetal})`} />

              {/* Spherical Chibi Head */}
              <ellipse cx="100" cy="77" rx="50" ry="39" fill={`url(#${ids.whiteClay})`} />

              {/* Top Teal Forehead Crown Cap */}
              <ellipse cx="100" cy="40" rx="18" ry="5.5" fill={`url(#${ids.tealMetal})`} />
            </g>
          </svg>

          {/* Layer 4: Recessed Dark Glass Visor + Live Animated Cyan Expression Screen */}
          <svg className={styles.layerVisor} viewBox="0 0 200 200" fill="none">
            {sharedDefs}

            {/* Metallic Visor Rim */}
            <rect
              x="60"
              y="52"
              width="80"
              height="52"
              rx="23"
              fill={`url(#${ids.visorDark})`}
              stroke={`url(#${ids.visorRim})`}
              strokeWidth="3.5"
            />

            {/* Soft inner glass glow rim */}
            <rect
              x="63"
              y="55"
              width="74"
              height="46"
              rx="20"
              stroke="#22D3EE"
              strokeOpacity="0.28"
              strokeWidth="1"
            />

            {/* Dynamic Expression Canvas */}
            <g filter={`url(#${ids.cyanGlow})`}>
              {activeExpr === 'happy' && (
                <>
                  <g className={`${styles.eyeGroup} ${isBlinking ? styles.blinkActive : ''}`}>
                    <path d="M77 77 Q84 68 91 77" stroke="#22D3EE" strokeWidth="4.4" strokeLinecap="round" fill="none" />
                    <path d="M109 77 Q116 68 123 77" stroke="#22D3EE" strokeWidth="4.4" strokeLinecap="round" fill="none" />
                  </g>
                  <path d="M93 85 Q100 92 107 85" stroke="#67E8F9" strokeWidth="3.8" strokeLinecap="round" fill="none" />
                </>
              )}

              {activeExpr === 'thinking' && (
                <>
                  <circle cx="84" cy="74" r="4.5" fill="#22D3EE" />
                  <path d="M109 75 Q116 70 123 75" stroke="#22D3EE" strokeWidth="3.8" strokeLinecap="round" fill="none" />
                  <path d="M92 87 Q100 84 108 87" stroke="#67E8F9" strokeWidth="3.4" strokeLinecap="round" fill="none" />
                  <g className={styles.thinkDots}>
                    <circle cx="121" cy="63" r="1.8" fill="#67E8F9" />
                    <circle cx="127" cy="61" r="2.2" fill="#A5F3FC" />
                  </g>
                </>
              )}

              {activeExpr === 'speaking' && (
                <>
                  <g className={`${styles.eyeGroup} ${isBlinking ? styles.blinkActive : ''}`}>
                    <path d="M77 74 Q84 66 91 74" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                    <path d="M109 74 Q116 66 123 74" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                  </g>
                  {/* Animated sound equalizer mouth */}
                  <rect x="86" y="83" width="4" height="9" rx="2" fill="#67E8F9" className={styles.speakBar1} />
                  <rect x="94" y="81" width="4" height="13" rx="2" fill="#22D3EE" className={styles.speakBar2} />
                  <rect x="102" y="81" width="4" height="13" rx="2" fill="#22D3EE" className={styles.speakBar3} />
                  <rect x="110" y="83" width="4" height="9" rx="2" fill="#67E8F9" className={styles.speakBar4} />
                </>
              )}

              {activeExpr === 'excited' && (
                <>
                  {/* Sparkling star eyes */}
                  <path d="M84 66 L86.4 72.6 L93 75 L86.4 77.4 L84 84 L81.6 77.4 L75 75 L81.6 72.6 Z" fill="#67E8F9" />
                  <path d="M116 66 L118.4 72.6 L125 75 L118.4 77.4 L116 84 L113.6 77.4 L107 75 L113.6 72.6 Z" fill="#67E8F9" />
                  {/* Cheek glows */}
                  <ellipse cx="74" cy="83" rx="4.2" ry="2.2" fill="#FB7185" opacity="0.65" />
                  <ellipse cx="126" cy="83" rx="4.2" ry="2.2" fill="#FB7185" opacity="0.65" />
                  {/* Big cheerful open smile */}
                  <path d="M90 83 Q100 95 110 83 Z" fill="#22D3EE" />
                </>
              )}

              {activeExpr === 'wink' && (
                <>
                  <path d="M77 76 Q84 67 91 76" stroke="#22D3EE" strokeWidth="4.4" strokeLinecap="round" fill="none" />
                  <path d="M109 75 L123 75" stroke="#67E8F9" strokeWidth="4.2" strokeLinecap="round" />
                  <path d="M92 85 Q101 92 110 84" stroke="#67E8F9" strokeWidth="3.8" strokeLinecap="round" fill="none" />
                </>
              )}

              {activeExpr === 'clinical' && (
                <>
                  <circle cx="84" cy="70" r="3.6" fill="#22D3EE" />
                  <circle cx="116" cy="70" r="3.6" fill="#22D3EE" />
                  {/* Live ECG waveform pulse */}
                  <path
                    d="M72 86 L86 86 L91 79 L96 93 L102 74 L107 90 L111 86 L128 86"
                    stroke="#34D399"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                    className={styles.ecgLine}
                  />
                </>
              )}
            </g>

            {/* Curved glossy glass reflection on upper visor */}
            <path
              d="M72 59 C80 56, 94 56, 102 58 C95 62, 82 65, 72 67 C68 65, 68 61, 72 59 Z"
              fill="#FFFFFF"
              opacity="0.34"
            />
          </svg>

          {/* Layer 5: Floating Cyan Sparkles */}
          {showSparkles && (
            <svg className={styles.layerSparkles} viewBox="0 0 200 200" fill="none">
              <g className={styles.sparkleTwinkle} fill="#67E8F9">
                <path d="M31 66 L33 70 L37 72 L33 74 L31 78 L29 74 L25 72 L29 70 Z" />
                <circle cx="169" cy="60" r="2.5" opacity="0.8" />
                <path d="M174 92 L175.5 95 L178.5 96.5 L175.5 98 L174 101 L172.5 98 L169.5 96.5 L172.5 95 Z" opacity="0.85" />
                <circle cx="28" cy="108" r="2.2" opacity="0.7" />
              </g>
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
