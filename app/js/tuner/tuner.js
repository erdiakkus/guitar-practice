// Tuner logic (pure): picks the target string in auto mode (or uses the chosen one in
// manual mode), smooths the pitch,
// and marks a string tuned after it stays within IN_TUNE_CENTS for HOLD_MS.
import { noteToHz, centsBetween, hzToNote } from '../dsp/notes.js';
import { detectPitch } from '../dsp/pitch.js';
import { IN_TUNE_CENTS } from '../ui/meter.js';

export const HOLD_MS = 300;      // in tune for this long marks the string tuned
export const IDLE_MS = 600;      // no pitch for this long returns to idle
const SWITCH_CENTS = 60;         // another string must be this much closer to take over
const KEEP_CENTS = 250;          // beyond this the current string is dropped
const SMOOTH = 5;                // median of the last readings
// Pitches this far from every string (auto) or from the chosen string (manual) are not a string
// being tuned (a voice, a beep, another instrument) and are ignored.
export const NEAR_AUTO_CENTS = 450;
export const NEAR_MANUAL_CENTS = 1200;

export class Tuner {
  /** notes: tuning low to high, e.g. ['E2','A2','D3','G3','B3','E4']; target: string index (manual) or null (auto) */
  constructor(notes, { a4 = 440, target = null } = {}) {
    this.notes = notes;
    this.hz = notes.map((n) => noteToHz(n, a4));
    this.tuned = notes.map(() => false);
    this.string = -1;
    this.recent = [];
    this.inTuneSince = null;
    this.lastPitchAt = -Infinity;
    this.target = target;
    if (target != null) this.string = target;
  }

  /** Manual mode: compare against this string only; null returns to auto. */
  setTarget(target) {
    this.target = target;
    this.string = target ?? -1;
    this.recent = [];
    this.inTuneSince = null;
  }

  /** pitch: { hz } or null; now: ms. Returns { state, string, cents, tuned }. */
  update(pitch, now) {
    if (!pitch) {
      if (now - this.lastPitchAt > IDLE_MS) { this.recent = []; this.inTuneSince = null; }
      return this.#out(now - this.lastPitchAt > IDLE_MS ? 'idle' : 'live', null);
    }
    const far = this.target != null
      ? Math.abs(centsBetween(pitch.hz, this.hz[this.target])) > NEAR_MANUAL_CENTS
      : Math.min(...this.hz.map((h) => Math.abs(centsBetween(pitch.hz, h)))) > NEAR_AUTO_CENTS;
    if (far) return this.update(null, now);
    this.lastPitchAt = now;
    this.recent.push(pitch.hz);
    if (this.recent.length > SMOOTH) this.recent.shift();
    const hz = [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1];

    const dist = this.hz.map((h) => Math.abs(centsBetween(hz, h)));
    const nearest = dist.indexOf(Math.min(...dist));
    if (this.target != null) {
      this.string = this.target;
    } else if (this.string < 0 || dist[this.string] > KEEP_CENTS || dist[nearest] < dist[this.string] - SWITCH_CENTS) {
      if (nearest !== this.string) { this.inTuneSince = null; this.recent = [pitch.hz]; }
      this.string = nearest;
    }
    const cents = centsBetween(hz, this.hz[this.string]);
    if (Math.abs(cents) <= IN_TUNE_CENTS) {
      if (this.inTuneSince == null) this.inTuneSince = now;
      if (now - this.inTuneSince >= HOLD_MS) {
        // Strings at the same pitch (a 12-string's unison pair) cannot be told apart: both are tuned.
        this.hz.forEach((h, s) => { if (Math.abs(centsBetween(h, this.hz[this.string])) < 1) this.tuned[s] = true; });
      }
    } else {
      this.inTuneSince = null;
    }
    const held = this.inTuneSince != null && now - this.inTuneSince >= HOLD_MS;
    return this.#out(held ? 'in-tune' : 'live', cents);
  }

  #out(state, cents) {
    return { state, string: this.string, cents, tuned: [...this.tuned] };
  }
}

/** Chromatic mode: any pitch as the nearest note, smoothed the same way; in tune after HOLD_MS. */
export class Chromatic {
  constructor({ a4 = 440 } = {}) {
    this.a4 = a4;
    this.recent = [];
    this.lastPitchAt = -Infinity;
    this.midi = null;
    this.inTuneSince = null;
  }

  /** Returns { state: 'idle' | 'live' | 'in-tune', hz, name, octave, cents } (hz null when idle). */
  update(pitch, now) {
    if (!pitch) {
      if (now - this.lastPitchAt > IDLE_MS) { this.recent = []; this.inTuneSince = null; this.midi = null; return { state: 'idle', hz: null }; }
      return this.last || { state: 'idle', hz: null };
    }
    this.lastPitchAt = now;
    this.recent.push(pitch.hz);
    if (this.recent.length > SMOOTH) this.recent.shift();
    const hz = [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1];
    const n = hzToNote(hz, this.a4);
    if (n.midi !== this.midi) { this.midi = n.midi; this.inTuneSince = null; }
    if (Math.abs(n.cents) <= IN_TUNE_CENTS) { if (this.inTuneSince == null) this.inTuneSince = now; } else this.inTuneSince = null;
    const held = this.inTuneSince != null && now - this.inTuneSince >= HOLD_MS;
    this.last = { state: held ? 'in-tune' : 'live', hz, name: n.name, octave: n.octave, cents: n.cents };
    return this.last;
  }
}

export const PITCH_WINDOW = 2048;

/**
 * Pitch for an instrument. win: the latest samples, at least PITCH_WINDOW * decimate long.
 * cfg: the instrument's pitch settings ({ decimate, minHz, maxHz }); minRms: the noise gate.
 * With decimate 2, pairs of samples are averaged (a gentle low-pass) before the analysis.
 */
export function instrumentPitch(win, sr, cfg, minRms) {
  const d = cfg.decimate || 1;
  let x = win.length === PITCH_WINDOW ? win : win.subarray(win.length - PITCH_WINDOW * d);
  if (d > 1) {
    const y = new Float32Array(PITCH_WINDOW);
    for (let i = 0; i < PITCH_WINDOW; i++) { let sum = 0; for (let k = 0; k < d; k++) sum += x[i * d + k]; y[i] = sum / d; }
    x = y;
  }
  return detectPitch(x, sr / d, { minHz: cfg.minHz, maxHz: cfg.maxHz, minRms });
}
