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

/** Valid metronome settings from whatever was stored: tempo clamped, meter checked, one accent per beat. */
export function normaliseMetronome(doc, def) {
  const bpm = clampBpm(doc.bpm) ?? def.bpm;
  const m = doc.meter || {};
  const meter = METERS.some(([b, u]) => b === m.beats && u === m.unit) ? { beats: m.beats, unit: m.unit } : { ...def.meter };
  let accents = Array.isArray(doc.accents) && doc.accents.length === meter.beats && doc.accents.every((a) => LEVELS.includes(a))
    ? doc.accents : defaultAccents(meter);
  accents = [...accents];
  return { ...doc, bpm, meter, accents };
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
