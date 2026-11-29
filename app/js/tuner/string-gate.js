// String gate (pure): lets the tuner read only sounds that behave like a plucked string, so a
// voice, a whistle, a fan or a beep does not move the needle.
//
// A reading is allowed when all of these hold:
// 1. Attack: the level jumped (by attackRatio over the last few blocks, and well above the room's
//    noise floor) within the last holdMs. Humming, a fan or a slowly rising sound never opens it.
// 2. Fading: a string's level peaks at once and then only falls. A sound still getting louder riseMs
//    after its start is a swell (a voice, a bowed or blown note). Once flatMs have passed, a sound whose
//    level over the last stretch is not below a stretch about 0.4 s earlier (steady or swelling)
//    closes the gate until the next attack. That stops held notes: a hum, a whistle, a held beep.
// 3. Overtones: a string rings with a set of harmonics; a whistle or a sine beep is nearly one
//    pure tone. harmonicity() below must reach minHarmonicity.
// The noise floor follows quiet levels quickly and loud ones slowly (between notes only), so the
// threshold adjusts to the room by itself; the user's noise-gate setting stays as the lowest threshold.

export const GATE = {
  attackRatio: 2.2,     // level must jump this much over the recent average (about 7 dB)
  overFloor: 4,         // and be this much above the noise floor (12 dB)
  holdMs: 6000,         // a pluck is read for at most this long
  riseMs: 120,          // a string peaks right after the attack; still rising after this = a swell
  riseRatio: 1.05,      // 'rising' means 5 % over the peak so far, so small wobbles do not count
  flatMs: 700,          // after this, a sound that stops fading is not a string
  flatRatio: 0.97,      // last stretch at or above 97 % of an earlier one = not fading
  stretch: 8,           // blocks per stretch when comparing levels (about 0.19 s)
  gap: 8,               // blocks between the two stretches, so beating strings average out
  endOverFloor: 1.6,    // the note has ended when it falls this close to the floor
  floorDown: 0.3,       // floor follows a quieter level quickly ...
  floorUp: 0.01,        // ... and a louder one slowly
  minHarmonicity: 0.12, // overtone energy relative to the fundamental
};

const mean = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);

export class StringGate {
  /** minRms: the user's noise gate as an RMS level (the lowest threshold). */
  constructor(minRms = 0) {
    this.minRms = minRms;
    this.floor = null;
    this.levels = [];        // recent block levels
    this.attackAt = -Infinity;
    this.peak = 0;
    this.closed = true;
    this.reason = 'waiting';
  }

  /** One block of audio: its RMS level and the time in ms. */
  block(rms, now) {
    const g = GATE;
    // The floor learns the room between notes only; a ringing string must not raise it.
    if (this.floor == null) this.floor = rms;
    else if (this.closed || rms < this.floor) this.floor += (rms - this.floor) * (rms < this.floor ? g.floorDown : g.floorUp);
    const recent = mean(this.levels.slice(-3));
    const threshold = Math.max(this.minRms, this.floor * g.overFloor);
    if (rms > threshold && rms > recent * g.attackRatio) {
      this.attackAt = now;
      this.peak = rms;
      this.closed = false;
      this.reason = 'pluck';
    }
    this.levels.push(rms);
    if (this.levels.length > 64) this.levels.shift();
    if (this.closed) return;
    if (rms > this.peak) {
      const rising = now - this.attackAt > g.riseMs && rms > this.peak * g.riseRatio;
      this.peak = rms;
      if (rising) { this.closed = true; this.reason = 'held'; return; }
    }
    if (now - this.attackAt > g.holdMs) { this.closed = true; this.reason = 'waiting'; return; }
    if (rms < Math.max(this.minRms, this.floor * g.endOverFloor)) { this.closed = true; this.reason = 'waiting'; return; }
    const span = 2 * g.stretch + g.gap;
    if (now - this.attackAt > g.flatMs && this.levels.length >= span) {
      const last = mean(this.levels.slice(-g.stretch));
      const before = mean(this.levels.slice(-span, -span + g.stretch));
      if (last >= before * g.flatRatio) { this.closed = true; this.reason = 'held'; }
    }
  }

  /** May a pitch be read now? harmonic: harmonicity() of the current window; now: ms.
   *  Nothing is read until riseMs after the attack, when a swell has shown itself. */
  accepts(harmonic, now) {
    if (this.closed || now - this.attackAt < GATE.riseMs) return false;
    if (harmonic < GATE.minHarmonicity) { this.reason = 'pure-tone'; return false; }
    return true;
  }
}

/** RMS level of a block of samples. */
export function rmsOf(samples) {
  let e = 0;
  for (let i = 0; i < samples.length; i++) e += samples[i] * samples[i];
  return Math.sqrt(e / (samples.length || 1));
}

/**
 * Overtone energy relative to the fundamental: the strongest magnitude near 2f..6f over the one
 * near f. mags: magnitudes() of the window; sr: its sample rate; f0: the detected pitch.
 * A pure tone gives about 0; a plucked string well above 0.12.
 */
export function harmonicity(mags, sr, f0) {
  const n = mags.length * 2;
  const peak = (f) => {
    const k = Math.round((f * n) / sr);
    const span = Math.max(1, Math.round(k * 0.03));
    let m = 0;
    for (let i = Math.max(1, k - span); i <= Math.min(mags.length - 1, k + span); i++) m = Math.max(m, mags[i]);
    return m;
  };
  const fund = peak(f0);
  let over = 0;
  for (let h = 2; h <= 6; h++) if (f0 * h < sr / 2) over += peak(f0 * h);
  return fund > 0 ? over / fund : over > 0 ? Infinity : 0;
}
