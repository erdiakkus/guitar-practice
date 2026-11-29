// Listens for strums: onsets from the microphone, then the audio after each onset once enough
// has arrived. Used where a single chord is checked (Play the chord, lessons); the practice
// screen keeps its own copy because it also corrects for latency against a beat grid.
import { OnsetDetector } from '../dsp/onset.js';
import { strumChroma, CHROMA } from '../dsp/chroma.js';

/** Samples needed after an onset for the chord check. */
export const chordNeed = (sr) => Math.round((CHROMA.startMs / 1000) * sr) + CHROMA.n;

/**
 * mic: from audio/session.js. onStrum({ time, chroma }) runs once per strum (time in audio-clock
 * seconds). Returns the unsubscribe function.
 */
export function listenForChords(mic, onStrum) {
  const sr = mic.sampleRate;
  const need = chordNeed(sr);
  const ring = new Float32Array(sr * 4);
  const detector = new OnsetDetector(sr);
  let total = 0, f0 = null;
  const pending = [];
  const range = (a, b) => { const out = new Float32Array(b - a); for (let i = a; i < b; i++) out[i - a] = ring[i % ring.length]; return out; };
  return mic.onBlock(({ frame, samples }) => {
    if (f0 == null) f0 = frame;
    for (let i = 0; i < samples.length; i++) ring[(total + i) % ring.length] = samples[i];
    total += samples.length;
    for (const o of detector.push(samples)) pending.push(o.index);
    while (pending.length && total >= pending[0] + need) {
      const at = pending.shift();
      onStrum({ time: (f0 + at) / sr, chroma: strumChroma(range(at, at + need), 0, sr) });
    }
  });
}
