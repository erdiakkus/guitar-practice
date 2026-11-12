// Tuner logic (pure): picks the target string in auto mode, smooths the pitch,
// and marks a string tuned after it stays within IN_TUNE_CENTS for HOLD_MS.
import { noteToHz, centsBetween } from '../dsp/notes.js';
import { IN_TUNE_CENTS } from '../ui/meter.js';

export const HOLD_MS = 300;      // in tune for this long marks the string tuned
export const IDLE_MS = 600;      // no pitch for this long returns to idle
const SWITCH_CENTS = 60;         // another string must be this much closer to take over
const KEEP_CENTS = 250;          // beyond this the current string is dropped
const SMOOTH = 5;                // median of the last readings

export class Tuner {
  /** notes: tuning low to high, e.g. ['E2','A2','D3','G3','B3','E4'] */
  constructor(notes, { a4 = 440 } = {}) {
    this.notes = notes;
    this.hz = notes.map((n) => noteToHz(n, a4));
    this.tuned = notes.map(() => false);
    this.string = -1;
    this.recent = [];
    this.inTuneSince = null;
    this.lastPitchAt = -Infinity;
  }

  /** pitch: { hz } or null; now: ms. Returns { state, string, cents, tuned }. */
  update(pitch, now) {
    if (!pitch) {
      if (now - this.lastPitchAt > IDLE_MS) { this.recent = []; this.inTuneSince = null; }
      return this.#out(now - this.lastPitchAt > IDLE_MS ? 'idle' : 'live', null);
    }
    this.lastPitchAt = now;
    this.recent.push(pitch.hz);
    if (this.recent.length > SMOOTH) this.recent.shift();
    const hz = [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1];

    const dist = this.hz.map((h) => Math.abs(centsBetween(hz, h)));
    const nearest = dist.indexOf(Math.min(...dist));
    if (this.string < 0 || dist[this.string] > KEEP_CENTS || dist[nearest] < dist[this.string] - SWITCH_CENTS) {
      if (nearest !== this.string) { this.inTuneSince = null; this.recent = [pitch.hz]; }
      this.string = nearest;
    }
    const cents = centsBetween(hz, this.hz[this.string]);
    if (Math.abs(cents) <= IN_TUNE_CENTS) {
      if (this.inTuneSince == null) this.inTuneSince = now;
      if (now - this.inTuneSince >= HOLD_MS) this.tuned[this.string] = true;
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
