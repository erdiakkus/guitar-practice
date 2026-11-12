// Monophonic pitch detection: McLeod pitch method (normalised square difference
// function, key maxima, parabolic interpolation). Used by the tuner.

export const PITCH = { minHz: 70, maxHz: 1200, minClarity: 0.8, minRms: 0.005, k: 0.9 };

/**
 * x: Float32Array window (2048 samples at 44.1/48 kHz covers low E).
 * Returns { hz, clarity } or null when there is no clear pitch.
 */
export function detectPitch(x, sr, opts = {}) {
  const { minHz, maxHz, minClarity, minRms, k } = { ...PITCH, ...opts };
  const W = x.length;
  let energy = 0;
  for (let i = 0; i < W; i++) energy += x[i] * x[i];
  if (Math.sqrt(energy / W) < minRms) return null;

  const tMin = Math.max(2, Math.floor(sr / maxHz));
  const tMax = Math.min(W - 2, Math.ceil(sr / minHz));
  const nsdf = new Float64Array(tMax + 2);
  let m = 2 * energy;
  for (let t = 0; t <= tMax + 1; t++) {
    if (t > 0) m -= x[t - 1] * x[t - 1] + x[W - t] * x[W - t];
    let r = 0;
    for (let j = 0; j < W - t; j++) r += x[j] * x[j + t];
    nsdf[t] = m > 0 ? (2 * r) / m : 0;
  }

  // Key maxima: the highest point of each positive region after the first negative crossing.
  const peaks = [];
  let t = 1;
  while (t <= tMax && nsdf[t] > 0) t++;
  while (t <= tMax) {
    while (t <= tMax && nsdf[t] <= 0) t++;
    let best = -Infinity, at = -1;
    while (t <= tMax && nsdf[t] > 0) {
      if (nsdf[t] > best) { best = nsdf[t]; at = t; }
      t++;
    }
    if (at >= tMin) peaks.push(at);
  }
  if (!peaks.length) return null;

  let top = 0;
  for (const p of peaks) top = Math.max(top, nsdf[p]);
  const p = peaks.find((q) => nsdf[q] >= k * top);
  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
  const den = a - 2 * b + c;
  const shift = den !== 0 ? (0.5 * (a - c)) / den : 0;
  const clarity = b - 0.25 * (a - c) * shift;
  if (clarity < minClarity) return null;
  return { hz: sr / (p + shift), clarity };
}
