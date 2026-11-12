// Strum onset detection: spectral flux with an adaptive threshold, then refined
// to about 1 ms by the sharpest energy rise. Streaming: push() blocks as they arrive.
import { magnitudes } from './fft.js';

export const ONSET = {
  frame: 1024,
  hop: 512,
  minGapMs: 120,   // two onsets closer than this are one strum
  history: 24,     // hops of flux kept for the adaptive threshold
  warmup: 8,       // hops of history needed before the first onset can be reported
  ratio: 1.6,      // flux must exceed ratio * median of recent flux ...
  delta: 0.08,     // ... plus this absolute amount
  minRms: 0.003,   // frames quieter than this are never onsets
  gamma: 100,      // log compression of the spectrum
};

const ENV = 32; // samples per envelope block in refinement

export class OnsetDetector {
  constructor(sr, opts = {}) {
    this.sr = sr;
    this.o = { ...ONSET, ...opts };
    this.data = new Float32Array(0); // retained samples
    this.base = 0;                   // absolute index of data[0]
    this.next = 0;                   // absolute start of the next analysis frame
    this.prevLog = null;
    this.flux = [];                  // [{ start, value, rms }] recent hops
    this.last = -Infinity;           // absolute index of the last onset
    this.hops = 0;                   // hops analysed so far (warm-up)
  }

  /** samples: Float32Array of new audio. Returns onsets [{ index, strength }] (absolute sample index). */
  push(samples) {
    const merged = new Float32Array(this.data.length + samples.length);
    merged.set(this.data); merged.set(samples, this.data.length);
    this.data = merged;
    const { frame, hop } = this.o;
    const found = [];
    while (this.next + frame <= this.base + this.data.length) {
      const hit = this.#analyse(this.next);
      if (hit) found.push(hit);
      this.next += hop;
    }
    // keep two frames back for refinement
    const keepFrom = Math.max(this.base, this.next - 2 * frame);
    if (keepFrom > this.base) {
      this.data = this.data.slice(keepFrom - this.base);
      this.base = keepFrom;
    }
    return found;
  }

  #analyse(start) {
    const { frame, hop, gamma, history, warmup, ratio, delta, minRms, minGapMs } = this.o;
    const f = this.data.subarray(start - this.base, start - this.base + frame);
    let e = 0;
    for (let i = 0; i < f.length; i++) e += f[i] * f[i];
    const rms = Math.sqrt(e / f.length);
    const mags = magnitudes(f);
    const L = new Float64Array(mags.length);
    for (let k = 0; k < mags.length; k++) L[k] = Math.log1p(gamma * mags[k]);
    let value = 0;
    if (this.prevLog) for (let k = 0; k < L.length; k++) { const d = L[k] - this.prevLog[k]; if (d > 0) value += d; }
    value /= L.length;
    this.prevLog = L;

    this.flux.push({ start, value, rms });
    if (this.flux.length > history + 2) this.flux.shift();
    const n = this.flux.length;
    this.hops += 1;
    if (n < 3 || this.hops < warmup + 2) return null;

    // Is the previous hop a peak above the threshold?
    const [a, b, c] = [this.flux[n - 3], this.flux[n - 2], this.flux[n - 1]];
    const past = this.flux.slice(0, n - 2).map((h) => h.value).sort((x, y) => x - y);
    const median = past.length ? past[past.length >> 1] : 0;
    const thr = ratio * median + delta;
    if (!(b.value > thr && b.value >= a.value && b.value > c.value)) return null;
    if (Math.max(b.rms, c.rms) < minRms) return null;

    const index = this.#refine(b.start - hop, b.start + frame + hop);
    if ((index - this.last) / this.sr * 1000 < minGapMs) return null;
    this.last = index;
    return { index, strength: b.value };
  }

  /** Sharpest rise of short-term energy in [from, to): the first string of the strum. */
  #refine(from, to) {
    const lo = Math.max(from, this.base);
    const hi = Math.min(to, this.base + this.data.length);
    const blocks = [];
    for (let s = lo; s + ENV <= hi; s += ENV) {
      let e = 0;
      for (let i = s; i < s + ENV; i++) { const v = this.data[i - this.base]; e += v * v; }
      blocks.push({ s, e: e / ENV });
    }
    let best = lo, bestRise = -Infinity;
    for (let i = 8; i < blocks.length; i++) {
      let prev = 0;
      for (let j = i - 8; j < i; j++) prev += blocks[j].e;
      const rise = Math.log(blocks[i].e + 1e-10) - Math.log(prev / 8 + 1e-10);
      if (rise > bestRise) { bestRise = rise; best = blocks[i].s; }
    }
    return best;
  }
}

/** Offline helper: all onsets in a whole signal. */
export function detectOnsets(signal, sr, opts = {}) {
  const d = new OnsetDetector(sr, opts);
  const padded = new Float32Array(signal.length + (d.o.frame + d.o.hop) * 2);
  padded.set(signal);
  return d.push(padded);
}
