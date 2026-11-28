// Latency calibration (pure). Clicks are played at known audio-clock times; onsets are found
// in the microphone on the same clock. The round trip (output plus input delay) is the
// median gap from each click to the onset that answers it.

export const LOOPBACK = { clicks: 8, gap: 0.75, window: [0, 0.6], minHits: 6, maxSpreadMs: 25 };
export const TAP = { clicks: 8, gap: 1, window: [-0.25, 0.6], minHits: 6, maxSpreadMs: 60 };

/**
 * clickTimes, onsetTimes: seconds. Each click takes the first unused onset inside its window.
 * Returns { ok, ms, spreadMs, hits, reason } where spread is the range of the offsets once the
 * lowest and highest are dropped.
 */
export function estimateLatency(clickTimes, onsetTimes, { window, minHits, maxSpreadMs }) {
  const used = new Set();
  const offsets = [];
  for (const c of clickTimes) {
    const i = onsetTimes.findIndex((t, k) => !used.has(k) && t >= c + window[0] && t <= c + window[1]);
    if (i >= 0) { used.add(i); offsets.push((onsetTimes[i] - c) * 1000); }
  }
  const hits = offsets.length;
  if (hits < minHits) return { ok: false, ms: null, spreadMs: null, hits, reason: 'too-few' };
  const s = [...offsets].sort((a, b) => a - b);
  const mid = s.length >> 1;
  const median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  const core = s.slice(1, -1);
  const spreadMs = core[core.length - 1] - core[0];
  if (spreadMs > maxSpreadMs) return { ok: false, ms: null, spreadMs, hits, reason: 'uneven' };
  return { ok: true, ms: Math.max(0, Math.round(median)), spreadMs, hits, reason: null };
}
