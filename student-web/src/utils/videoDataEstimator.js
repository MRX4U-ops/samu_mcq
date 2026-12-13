/**
 * Data usage estimator & adaptive quality helper for MedicalVideoPlayer.
 * Estimates MB/hour and remaining MB for a lecture based on resolution or HLS bitrate.
 */

export const RESOLUTION_PROFILES = [
  { id: 'auto', label: 'Auto (Smart ABR)', desc: 'Adapts to speed', mbPerHour: null, isAuto: true },
  { id: 'original', label: 'Original', desc: 'Source quality', mbPerHour: 1500 },
  { id: '1024', label: '1024p', desc: 'Full HD+', mbPerHour: 1200 },
  { id: '720', label: '720p HD', desc: 'Crisp slides', mbPerHour: 720 },
  { id: '480', label: '480p SD', desc: 'Balanced', mbPerHour: 400 },
  { id: '360', label: '360p', desc: 'Data Saver', mbPerHour: 240 },
  { id: '240', label: '240p', desc: 'Low Data', mbPerHour: 138 },
  { id: '144', label: '144p', desc: 'Ultra Saver', mbPerHour: 72 },
];

/**
 * Estimate MB/hour from an HLS bitrate (bits/sec) or fallback resolution height.
 */
export function estimateMbPerHourFromLevel(bitrateBps, height) {
  if (Number.isFinite(bitrateBps) && bitrateBps > 0) {
    // bits/sec -> bytes/sec -> MB/hr (1 MB = 1024 * 1024 bytes)
    return Math.max(20, Math.round((bitrateBps * 3600) / (8 * 1024 * 1024)));
  }
  if (height >= 1000) return 1200;
  if (height >= 700) return 720;
  if (height >= 460) return 400;
  if (height >= 340) return 240;
  if (height >= 220) return 138;
  return 72;
}

/**
 * Format MB/hr and optional remaining lecture MB into a compact label.
 * Example: "~240 MB/hr · ~80 MB left"
 */
export function formatDataEstimate(mbPerHour, remainingSeconds = 0) {
  if (!Number.isFinite(mbPerHour) || mbPerHour <= 0) return 'Adaptive';
  const hrText = mbPerHour >= 1000 ? `~${(mbPerHour / 1000).toFixed(1)} GB/hr` : `~${Math.round(mbPerHour)} MB/hr`;
  if (Number.isFinite(remainingSeconds) && remainingSeconds > 30) {
    const remMb = Math.max(1, Math.round((mbPerHour * remainingSeconds) / 3600));
    const remText = remMb >= 1000 ? `~${(remMb / 1000).toFixed(1)} GB left` : `~${remMb} MB left`;
    return `${hrText} · ${remText}`;
  }
  return hrText;
}

/**
 * Pick optimal resolution id for Telegram/MP4 streams based on Network Information API and Data Saver.
 */
export function pickSmartTelegramQuality(dataSaverEnabled = false) {
  const conn = typeof navigator !== 'undefined'
    ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection)
    : null;

  if (dataSaverEnabled || conn?.saveData) {
    return conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g' ? '240' : '360';
  }

  const eff = conn?.effectiveType;
  const downlink = Number(conn?.downlink || 0); // Mbps

  if (eff === 'slow-2g' || eff === '2g' || (downlink > 0 && downlink < 0.7)) return '240';
  if (eff === '3g' || (downlink >= 0.7 && downlink < 1.8)) return '360';
  if (downlink >= 1.8 && downlink < 4.0) return '480';
  if (downlink >= 4.0 && downlink < 8.0) return '720';
  if (downlink >= 8.0) return 'original';
  // Unknown network: balanced default that avoids buffering
  return '480';
}

/**
 * Read current network info snapshot safely.
 */
export function getNetworkSnapshot() {
  const conn = typeof navigator !== 'undefined'
    ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection)
    : null;
  return {
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    effectiveType: conn?.effectiveType || '4g',
    downlink: Number(conn?.downlink || 0),
    saveData: Boolean(conn?.saveData),
  };
}
