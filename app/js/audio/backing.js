// Backing band for play-along: the guitar part (a strum pattern of the right voicing), a bass note
// and the melody on a soft separate tone. Events are worked out in beats (pure, tested); the
// player turns the ones due in each beat into sounds on the audio clock, through its own gains
// so the parts can be switched and Stop silences what is already scheduled.
import { strum, pluck } from '../synth/pluck.js';
import { midiToHz } from '../dsp/notes.js';
import { parseChordId, voicingMidi } from '../music/theory.js';
import { voicingsFor } from '../data/voicings.js';

// Strum pattern per metre: [beat in bar, 'D' down | 'U' up]. 4/4 is the common beginner pattern
// down, down-up, up-down-up; 3/4 leaves beat one to the bass (oom-pah-pah).
export const PATTERNS = {
  4: [[0, 'D'], [1, 'D'], [1.5, 'U'], [2.5, 'U'], [3, 'D'], [3.5, 'U']],
  3: [[1, 'D'], [2, 'D']],
};
// Bass: root on beat one, the fifth halfway (4/4), the root only (3/4).
const BASS = { 4: [[0, 0], [2, 7]], 3: [[0, 0]] };

/** Chord sounding at song beat b, and where its span starts. */
function chordAt(seq, b) {
  let at = 0;
  for (const s of seq) { if (b < at + s.beats - 1e-9) return { chord: s.chord, start: at }; at += s.beats; }
  return null;
}

/**
 * All events of one pass through the song: [{ beat, kind: 'strum' | 'bass' | 'note', ... }],
 * beat 0 = first bar (the melody pickup is negative). A strum that falls on a chord change plays
 * the new chord; a bar with two chords strums each.
 */
export function backingEvents(ex) {
  const meter = ex.beatsPerBar;
  const pattern = PATTERNS[meter] || PATTERNS[4];
  const bass = BASS[meter] || BASS[4];
  const total = ex.sequence.reduce((a, s) => a + s.beats, 0);
  const events = [];
  for (let bar = 0; bar * meter < total; bar++) {
    for (const [off, dir] of pattern) {
      const b = bar * meter + off;
      const c = chordAt(ex.sequence, b);
      if (c) events.push({ beat: b, kind: 'strum', chord: c.chord, dir });
    }
    for (const [off, interval] of bass) {
      const b = bar * meter + off;
      const c = chordAt(ex.sequence, b);
      if (c) events.push({ beat: b, kind: 'bass', chord: c.chord, interval });
    }
  }
  // A chord that starts between pattern strums still gets a down strum on its first beat
  // (except a 3/4 downbeat, which belongs to the bass).
  for (const s of ex.sequence.reduce((acc, x) => { acc.list.push({ ...x, start: acc.at }); acc.at += x.beats; return acc; }, { list: [], at: 0 }).list) {
    if (meter === 3 && s.start % meter === 0) continue;
    if (!events.some((e) => e.kind === 'strum' && Math.abs(e.beat - s.start) < 1e-9)) events.push({ beat: s.start, kind: 'strum', chord: s.chord, dir: 'D' });
  }
  for (const n of ex.melody || []) events.push({ beat: n.beat, kind: 'note', midi: n.midi, beats: n.beats });
  return events.sort((a, b) => a.beat - b.beat);
}

/** Bass note for a chord: its root in the octave from E2 up, plus an interval. */
export function bassMidi(chord, interval = 0) {
  const { pc } = parseChordId(chord);
  return 40 + ((pc - 4 + 12) % 12) + interval;
}

export const DEFAULT_PARTS = { guitar: true, melody: true, bass: true };

export class BackingPlayer {
  /** ex: a sequence exercise; parts: { guitar, melody, bass } switched on or off. */
  constructor(ctx, ex, parts = DEFAULT_PARTS) {
    this.ctx = ctx;
    this.ex = ex;
    this.events = backingEvents(ex);
    this.lap = ex.sequence.reduce((a, s) => a + s.beats, 0);
    this.out = ctx.createGain();
    this.out.connect(ctx.destination);
    this.gain = {};
    for (const [part, level] of [['guitar', 0.55], ['melody', 0.32], ['bass', 0.5]]) {
      const g = ctx.createGain();
      g.gain.value = parts[part] === false ? 0 : level;
      g.connect(this.out);
      this.gain[part] = { node: g, level };
    }
    this.buffers = new Map();
    for (const c of new Set(ex.sequence.map((s) => s.chord))) this.#prepare(c);
  }

  #buffer(samples) {
    const b = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate);
    b.copyToChannel(samples, 0);
    return b;
  }

  #prepare(chord) {
    const sr = this.ctx.sampleRate;
    const v = voicingsFor(chord)[0];
    const hz = voicingMidi(v.frets).map((m) => midiToHz(m));
    this.buffers.set(`${chord}:D`, this.#buffer(strum(hz, sr, 1.4, { spreadMs: 22, gain: 0.5, down: true })));
    this.buffers.set(`${chord}:U`, this.#buffer(strum(hz.slice(-4), sr, 0.9, { spreadMs: 14, gain: 0.32, down: false })));
    for (const iv of [0, 7]) {
      const key = `${chord}:B${iv}`;
      const s = pluck(midiToHz(bassMidi(chord, iv)), sr, 1.2, { brightness: 0.3, seed: 5 });
      let peak = 0;
      for (const x of s) peak = Math.max(peak, Math.abs(x));
      for (let i = 0; i < s.length; i++) s[i] *= (0.6 / (peak || 1)) * Math.min(1, (s.length - i) / 2000);
      this.buffers.set(key, this.#buffer(s));
    }
  }

  /** Switch a part on or off while playing. */
  setPart(part, on) {
    const p = this.gain[part];
    if (p) p.node.gain.setTargetAtTime(on ? p.level : 0, this.ctx.currentTime, 0.02);
  }

  /**
   * Schedules the events of song beats [songBeat, songBeat + 1) starting at audio time `time`;
   * spb: seconds per beat. Song beats run on across laps (loop mode).
   */
  scheduleBeat(songBeat, time, spb) {
    const lapIndex = Math.floor(songBeat / this.lap);
    const local = songBeat - lapIndex * this.lap;
    // The pickup of the first lap sounds during the count-in (negative song beats).
    const from = songBeat < 0 ? songBeat : local;
    for (const e of this.events) {
      if (e.beat < from || e.beat >= from + 1) continue;
      const t = time + (e.beat - from) * spb;
      if (e.kind === 'note') this.#note(e.midi, t, e.beats * spb);
      else if (e.kind === 'strum') this.#play(`${e.chord}:${e.dir}`, t, 'guitar');
      else this.#play(`${e.chord}:B${e.interval}`, t, 'bass');
    }
  }

  #play(key, t, part) {
    const buf = this.buffers.get(key);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.gain[part].node);
    src.start(t);
  }

  #note(midi, t, dur) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = midiToHz(midi);
    const end = t + Math.max(0.08, dur * 0.92);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.15);
    g.gain.setValueAtTime(0.6, Math.max(t + 0.15, end - 0.06));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g).connect(this.gain.melody.node);
    osc.start(t);
    osc.stop(end + 0.02);
  }

  /** Silences everything, including sounds already scheduled. */
  stop() {
    this.out.disconnect();
  }
}
