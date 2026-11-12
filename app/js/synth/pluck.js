// Karplus-Strong plucked string with fractional-delay tuning (Jaffe and Smith),
// and a strum of several strings. Pure functions: run in the browser and in Node.

/** Small seeded generator (mulberry32), so synthetic fixtures are repeatable. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One plucked string at hz for dur seconds. */
export function pluck(hz, sr, dur, { decay = 0.996, brightness = 0.6, seed = 1 } = {}) {
  // Loop delay = N (buffer) + 0.5 (averaging filter) + frac (allpass) = sr / hz
  const D = sr / hz;
  let N = Math.floor(D - 0.5);
  let frac = D - 0.5 - N;
  if (frac < 0.1) { N -= 1; frac += 1; }
  const C = (1 - frac) / (1 + frac);

  const r = rng(seed);
  const buf = new Float64Array(N);
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp = brightness * (r() * 2 - 1) + (1 - brightness) * lp; buf[i] = lp; mean += lp; }
  mean /= N;
  for (let i = 0; i < N; i++) buf[i] -= mean;

  const out = new Float32Array(Math.round(dur * sr));
  let idx = 0, prev = 0, x1 = 0, y1 = 0;
  for (let i = 0; i < out.length; i++) {
    const cur = buf[idx];
    const avg = decay * 0.5 * (cur + prev);
    prev = cur;
    const y = C * avg + x1 - C * y1;
    x1 = avg; y1 = y;
    buf[idx] = y;
    out[i] = cur;
    idx = idx + 1 === N ? 0 : idx + 1;
  }
  return out;
}

/** Strum: strings start spreadMs apart (low to high when down), peak normalised to gain. */
export function strum(hzList, sr, dur, { spreadMs = 20, down = true, gain = 0.5, seed = 1 } = {}) {
  const out = new Float32Array(Math.round(dur * sr));
  const order = down ? hzList : [...hzList].reverse();
  const step = order.length > 1 ? (spreadMs / 1000) * sr / (order.length - 1) : 0;
  order.forEach((hz, i) => {
    const offset = Math.round(i * step);
    const s = pluck(hz, sr, dur - offset / sr, { seed: seed * 31 + i });
    for (let j = 0; j < s.length; j++) out[offset + j] += s[j];
  });
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] *= gain / peak;
  // 30 ms fade at the end so a strum never stops with a click
  const fade = Math.min(out.length, Math.round(0.03 * sr));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
