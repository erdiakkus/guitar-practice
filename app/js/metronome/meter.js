// Metronome rules (pure): tempo limits, meters, beat accents and tap tempo.

export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const LEVELS = ['accent', 'normal', 'mute'];

/** [beats, unit]. In 6/8, 9/8 and 12/8 the click is on every eighth, grouped in threes. */
export const METERS = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 8], [7, 8], [9, 8], [12, 8]];

/** An integer BPM within the limits, or null if the value is not a number. */
export function clampBpm(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || (typeof v === 'string' && v.trim() === '')) return null;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, n));
}

/** Accent on beat 1, and on the start of every group of three in compound meters. */
export function defaultAccents({ beats, unit }) {
  const compound = unit === 8 && beats % 3 === 0;
  return Array.from({ length: beats }, (_, i) => (i === 0 || (compound && i % 3 === 0) ? 'accent' : 'normal'));
}

/** accent > normal > mute > accent */
export const nextLevel = (level) => LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];

/** Click positions inside one beat, as fractions of the beat. Swing: long-short eighths (2:1). */
export const SUBDIVISIONS = {
  quarter: [0],
  eighth: [0, 1 / 2],
  sixteenth: [0, 1 / 4, 2 / 4, 3 / 4],
  triplet: [0, 1 / 3, 2 / 3],
  swing: [0, 2 / 3],
};
export const SOUNDS = ['click', 'wood', 'beep', 'soft'];
export const COUNT_IN = [0, 1, 2, 4];

const int = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);

/** Valid metronome settings from whatever was stored: every field checked, one accent per beat. */
export function normaliseMetronome(doc, def) {
  const bpm = clampBpm(doc.bpm) ?? def.bpm;
  const m = doc.meter || {};
  const meter = METERS.some(([b, u]) => b === m.beats && u === m.unit) ? { beats: m.beats, unit: m.unit } : { ...def.meter };
  let accents = Array.isArray(doc.accents) && doc.accents.length === meter.beats && doc.accents.every((a) => LEVELS.includes(a))
    ? doc.accents : defaultAccents(meter);
  accents = [...accents];
  const t = { ...def.training, ...(doc.training || {}) };
  return {
    ...doc,
    bpm,
    meter,
    accents,
    subdivision: SUBDIVISIONS[doc.subdivision] ? doc.subdivision : def.subdivision,
    sound: SOUNDS.includes(doc.sound) ? doc.sound : def.sound,
    volume: int(doc.volume, 0, 100, def.volume),
    countInBars: COUNT_IN.includes(doc.countInBars) ? doc.countInBars : def.countInBars,
    training: {
      playBars: int(t.playBars, 0, 32, 0),
      muteBars: int(t.muteBars, 0, 32, 0),
      rampBpm: int(t.rampBpm, 0, 50, 0),
      rampEveryBars: int(t.rampEveryBars, 1, 32, 4),
      maxBpm: int(t.maxBpm, MIN_BPM, MAX_BPM, MAX_BPM),
      stopAfterBars: int(t.stopAfterBars, 0, 999, 0),
    },
  };
}

/**
 * What bar `bar` does (0 = first bar after Start, count-in included).
 * Returns { countIn, silent, bpm, stop, n } where n counts bars after the count-in.
 * Silent bars: play `playBars`, then mute `muteBars`, repeating (both must be set).
 * Ramp: + `rampBpm` every `rampEveryBars` bars, never above `maxBpm` (or the start tempo, if higher).
 */
export function barPlan(bar, { bpm, countInBars = 0, training: t }) {
  if (bar < countInBars) return { countIn: true, silent: false, bpm, stop: false, n: -1 };
  const n = bar - countInBars;
  if (t.stopAfterBars && n >= t.stopAfterBars) return { countIn: false, silent: true, bpm, stop: true, n };
  const silent = t.playBars > 0 && t.muteBars > 0 && n % (t.playBars + t.muteBars) >= t.playBars;
  const steps = t.rampBpm > 0 ? Math.floor(n / t.rampEveryBars) : 0;
  return { countIn: false, silent, bpm: Math.min(Math.max(bpm, t.maxBpm), bpm + steps * t.rampBpm), stop: false, n };
}

export const TAP_RESET_MS = 2000;
const TAPS = 4;

/** Tap tempo: average interval of the last four taps; a gap over 2 s starts again. */
export class TapTempo {
  constructor() { this.times = []; }

  /** now: ms. Returns the BPM once there are two taps, else null. */
  tap(now) {
    const last = this.times[this.times.length - 1];
    if (last != null && now - last > TAP_RESET_MS) this.times = [];
    this.times.push(now);
    if (this.times.length > TAPS) this.times.shift();
    if (this.times.length < 2) return null;
    const span = this.times[this.times.length - 1] - this.times[0];
    return clampBpm(60000 / (span / (this.times.length - 1)));
  }
}
