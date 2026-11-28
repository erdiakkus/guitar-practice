// Look-ahead beat scheduler on the audio clock. A timer wakes every `interval` ms and
// hands every beat due within `lookahead` seconds to onBeat(index, audioTime), so sound
// timing never depends on timer jitter.

export const beatTime = (t0, bpm, i) => t0 + (i * 60) / bpm;

export class BeatScheduler {
  constructor(ctx, { bpm, onBeat, lookahead = 0.12, interval = 25 }) {
    Object.assign(this, { ctx, bpm, onBeat, lookahead, interval });
    this.timer = null;
  }

  start(t0 = this.ctx.currentTime + 0.15) {
    this.t0 = t0;
    this.next = 0;
    this.tick();
    this.timer = setInterval(() => this.tick(), this.interval);
    return t0;
  }

  tick() {
    const horizon = this.ctx.currentTime + this.lookahead;
    while (beatTime(this.t0, this.bpm, this.next) < horizon) {
      this.onBeat(this.next, beatTime(this.t0, this.bpm, this.next));
      this.next++;
    }
  }

  /**
   * Changes tempo. Beats up to `anchor` keep their times; later ones follow at the new period.
   * The default anchor is the last beat already scheduled. Inside onBeat(i), pass i so that
   * beat i is the first of the new tempo (a ramp that starts on a bar line).
   */
  setBpm(bpm, anchor = this.next - 1) {
    if (this.t0 != null && anchor >= 0) this.t0 = beatTime(this.t0, this.bpm, anchor) - (anchor * 60) / bpm;
    this.bpm = bpm;
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
}
