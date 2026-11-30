// String gate (pure): lets the tuner read only sounds that behave like a plucked string, so a
// voice, a whistle, a fan or a beep does not move the needle. The method, with its formulas and
// measurements, is written up in replica/string-gate.md.
//
// A reading is allowed when all of these hold:
// 1. Attack: the level jumped (by attackRatio over the last few blocks, and well above the room's
//    noise floor) within the last holdMs. Humming, a fan or a slowly rising sound never opens it.
// 2. Fading: a string's level peaks at once and then only falls. A sound still getting louder riseMs
//    after its start is a swell (a voice, a bowed or blown note). Once flatMs have passed, a sound
//    whose loudest level over the last topMs has not fallen below a line dropping maxSlope dB a second
//    from the peak (with marginDb to spare) is a held note (a hum, a whistle, a held beep) and closes
//    the gate until the next attack.
// 3. Overtones: a string rings with a set of harmonics; a whistle or a sine beep is nearly one
//    pure tone. harmonicity() below must reach minHarmonicity.
// 4. Steady pitch: a string's pitch only glides smoothly (a few cents down as it quietens, or one
//    way while a peg turns), while a voice wavers 5 to 7 times a second by tens of cents (vibrato)
//    and a whistle wanders. A robust straight line is fitted through the last steadyFrames pitch
//    readings; if the readings stray from it by more than maxWaverCents (median), nothing is read.
// The noise floor follows quiet levels quickly and loud ones slowly (between notes only), so the
// threshold adjusts to the room by itself; the user's noise-gate setting stays as the lowest threshold.

export const GATE = {
  attackRatio: 2.2,     // level must jump this much over the recent average (about 7 dB)
  overFloor: 4,         // and be this much above the noise floor (12 dB)
  holdMs: 6000,         // a pluck is read for at most this long
  riseMs: 120,          // a string peaks right after the attack; still rising after this = a swell
  riseRatio: 1.25,      // 'still rising' means 2 dB over the peak of the first riseMs
  flatMs: 1000,         // after this, a sound that stops fading is not a string
  topMs: 700,           // the decay is judged on the loudest level of the last 0.7 s, so the dips
                        // of a beating string are ignored and only its tops count
  maxSlope: -1.0,       // a string's tops fall at least this many dB a second from the peak ...
  marginDb: 1.0,        // ... give or take this much, for the wobble of short level readings
  endOverFloor: 1.6,    // the note has ended when it falls this close to the floor
  floorDown: 0.3,       // floor follows a quieter level quickly ...
  floorUp: 0.01,        // ... and a louder one slowly
  minHarmonicity: 0.12, // overtone energy relative to the fundamental
  steadyFrames: 8,      // pitch readings in the steadiness fit (about 0.35 s)
  minFrames: 4,         // readings needed before anything is shown
  maxWaverCents: 6,     // median stray from the line: strings stay under 4, sung vibrato goes over 6
};

const mean = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);

export class StringGate {
  /** minRms: the user's noise gate as an RMS level (the lowest threshold). */
  constructor(minRms = 0) {
    this.minRms = minRms;
    this.floor = null;
    this.levels = [];        // recent block levels
    this.recentLevels = [];  // [time ms, rms] over the last topMs
    this.peakAt = -Infinity;
    this.earlyPeak = 0;
    this.rising = false;
    this.attackAt = -Infinity;
    this.peak = 0;
    this.closed = true;
    this.reason = 'waiting';
    this.pitches = [];       // [time ms, cents] of the readings since the attack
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
      this.peakAt = now;
      this.earlyPeak = rms;
      this.pitches = [];
      this.closed = false;
      this.reason = 'pluck';
    }
    this.levels.push(rms);
    if (this.levels.length > 64) this.levels.shift();
    if (this.closed) return;
    // A swell: louder, after riseMs, than anything in the first riseMs. Any rise pauses the reading;
    // riseRatio over closes the gate.
    this.rising = false;
    if (now - this.attackAt <= g.riseMs) this.earlyPeak = Math.max(this.earlyPeak, rms);
    else if (rms > this.earlyPeak * g.riseRatio) { this.closed = true; this.reason = 'held'; return; }
    else this.rising = rms > this.earlyPeak;
    if (rms > this.peak) { this.peak = rms; this.peakAt = now; }
    if (now - this.attackAt > g.holdMs) { this.closed = true; this.reason = 'waiting'; return; }
    if (rms < Math.max(this.minRms, this.floor * g.endOverFloor)) { this.closed = true; this.reason = 'waiting'; return; }
    this.recentLevels.push([now, rms]);
    while (now - this.recentLevels[0][0] > g.topMs) this.recentLevels.shift();
    if (now - this.attackAt > g.flatMs) {
      const top = Math.max(...this.recentLevels.map((x) => x[1]));
      if (top > decayBound(this.peak, now - this.peakAt)) { this.closed = true; this.reason = 'held'; }
    }
  }

  /** May a pitch be read now? harmonic: harmonicity() of the current window; now: ms; hz: the
   *  detected pitch. Nothing is read until riseMs after the attack, when a swell has shown itself,
   *  nor until minFrames readings show the pitch is steady. */
  accepts(harmonic, now, hz) {
    const g = GATE;
    if (this.closed || this.rising || now - this.attackAt < g.riseMs) return false;
    if (harmonic < g.minHarmonicity) { this.reason = 'pure-tone'; return false; }
    if (hz == null) return true;
    // Cents against the first reading, folded to the nearest octave so an octave slip is one bad
    // reading, not a jump of 1200 cents.
    const ref = this.pitches.length ? this.pitches[0][2] : hz;
    let c = 1200 * Math.log2(hz / ref);
    c -= 1200 * Math.round(c / 1200);
    this.pitches.push([now, c, ref]);
    if (this.pitches.length > g.steadyFrames) this.pitches.shift();
    if (this.pitches.length < g.minFrames) { this.reason = 'checking'; return false; }
    if (pitchWaver(this.pitches) > g.maxWaverCents) { this.reason = 'unsteady'; return false; }
    this.reason = 'pluck';
    return true;
  }
}

/**
 * The loudest a string may still be, ms after its peak: a string's partials decay exponentially,
 * so its level in dB falls on a straight line (at least -maxSlope dB a second). A held note stays
 * at its peak and crosses this line.
 */
export const decayBound = (peak, ms) => peak * 10 ** ((GATE.maxSlope * ms) / 1000 / 20 + GATE.marginDb / 20);

/**
 * How much a run of pitch readings wavers: the median distance, in cents, of the readings from a
 * straight line through them. The line is the Theil-Sen line (slope = median of the slopes between
 * every pair of readings, Theil 1950, Sen 1968), so one or two bad readings do not tilt it. A steady
 * or smoothly gliding pitch (a string, a turning peg) stays near 0; vibrato or a wandering pitch
 * does not. points: [time ms, cents, ...].
 */
export function pitchWaver(points) {
  const n = points.length;
  if (n < 3) return 0;
  const slopes = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const dt = points[j][0] - points[i][0];
    if (dt) slopes.push((points[j][1] - points[i][1]) / dt);
  }
  const slope = median(slopes);
  const offset = median(points.map(([t, c]) => c - slope * t));
  return median(points.map(([t, c]) => Math.abs(c - offset - slope * t)));
}

function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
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
