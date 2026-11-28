// Strums a chord voicing through the speakers (Karplus-Strong). One chord sounds at a time;
// rendered buffers are kept per shape and sample rate.
import { getAudio } from './context.js';
import { strum } from '../synth/pluck.js';
import { midiToHz } from '../dsp/notes.js';
import { voicingMidi } from '../music/theory.js';

const STRUM_SECONDS = 2.5;
const cache = new Map();
let playing = null;

/** frets: six values, -1 muted. Call from a tap or click (audio needs a user gesture). */
export function playVoicing(frets) {
  const ctx = getAudio();
  const key = `${frets.join()}@${ctx.sampleRate}`;
  let buf = cache.get(key);
  if (!buf) {
    const samples = strum(voicingMidi(frets).map((m) => midiToHz(m)), ctx.sampleRate, STRUM_SECONDS, { spreadMs: 45, gain: 0.45 });
    buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.copyToChannel(samples, 0);
    cache.set(key, buf);
  }
  stopVoicing();
  playing = ctx.createBufferSource();
  playing.buffer = buf;
  playing.connect(ctx.destination);
  playing.start();
  return key;
}

export function stopVoicing() {
  if (playing) { try { playing.stop(); } catch { /* already ended */ } playing = null; }
}
