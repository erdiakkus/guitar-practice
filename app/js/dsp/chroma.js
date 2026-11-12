// 12-bin pitch-class profile (chroma) from spectral peaks.
import { magnitudes } from './fft.js';

export const CHROMA = {
  n: 8192,          // FFT size; about 170 ms at 48 kHz, enough to separate semitones from about 100 Hz
  fmin: 100,
  fmax: 1500,
  floorDb: -40,     // ignore peaks more than 40 dB below the strongest
  gamma: 100,       // log compression: log(1 + gamma * mag / max)
  startMs: 50,      // after an onset, skip the pick noise of the attack
};

/** Chroma of one frame. Returns a unit-length Float64Array(12) (all zeros for silence). */
export function chroma(frame, sr, opts = {}) {
  const { n, fmin, fmax, floorDb, gamma } = { ...CHROMA, ...opts };
  const a4 = opts.a4 || 440;
  const mags = magnitudes(frame, n);
  const kMin = Math.max(1, Math.ceil((fmin * n) / sr));
  const kMax = Math.min(mags.length - 2, Math.floor((fmax * n) / sr));
  let max = 0;
  for (let k = kMin; k <= kMax; k++) max = Math.max(max, mags[k]);
  const out = new Float64Array(12);
  if (max === 0) return out;
  const floor = max * 10 ** (floorDb / 20);

  for (let k = kMin; k <= kMax; k++) {
    const m = mags[k];
    if (m < floor || m <= mags[k - 1] || m < mags[k + 1]) continue; // local peaks only
    // parabolic interpolation on log magnitude for the true peak frequency
    const a = Math.log(mags[k - 1] + 1e-12), b = Math.log(m + 1e-12), c = Math.log(mags[k + 1] + 1e-12);
    const den = a - 2 * b + c;
    const shift = den !== 0 ? (0.5 * (a - c)) / den : 0;
    const f = ((k + shift) * sr) / n;
    const semis = 12 * Math.log2(f / a4) + 9; // relative to C
    const near = Math.round(semis);
    const dev = semis - near; // -0.5 .. 0.5 semitone
    const weight = Math.cos(Math.PI * dev) ** 2;
    out[((near % 12) + 12) % 12] += weight * Math.log1p((gamma * m) / max);
  }
  let norm = 0;
  for (const v of out) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm > 0) for (let i = 0; i < 12; i++) out[i] /= norm;
  return out;
}

/** Chroma of the strum that starts at sample onset in signal. */
export function strumChroma(signal, onset, sr, opts = {}) {
  const { n, startMs } = { ...CHROMA, ...opts };
  const start = onset + Math.round((startMs / 1000) * sr);
  return chroma(signal.subarray(start, Math.min(signal.length, start + n)), sr, opts);
}
