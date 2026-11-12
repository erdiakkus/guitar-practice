// Synthetic fixtures: 10 strums of each M0 chord at known times, at 44.1 and 48 kHz,
// over room noise. Uses a real room-noise recording from fixtures/ when one exists,
// otherwise synthetic noise with 50 Hz mains hum.
// Writes fixtures/synth/<rate>/synth_<Chord>.wav and fixtures/synth/labels.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename, relative } from 'node:path';
import { encodeWav, decodeWav } from '../app/js/audio/wav.js';
import { strum, rng } from '../app/js/synth/pluck.js';
import { OPEN_VOICINGS } from '../app/js/data/voicings.js';
import { voicingMidi, chordName } from '../app/js/music/theory.js';
import { midiToHz } from '../app/js/dsp/notes.js';
import { FIXTURES, SYNTH, labelFromName, wavFiles } from './fixtures.js';

const RATES = [44100, 48000];
const STRUMS = 10;

function roomNoise(sr, n) {
  const real = wavFiles(FIXTURES).filter((p) => !p.startsWith(SYNTH) && labelFromName(basename(p))?.noise);
  const out = new Float32Array(n);
  if (real.length) {
    const { data } = decodeWav(readFileSync(real[0])); // sample rate difference ignored: noise only
    for (let i = 0; i < n; i++) out[i] = data[i % data.length];
    return { noise: out, source: basename(real[0]) };
  }
  const r = rng(99);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.1 * (r() * 2 - 1) + 0.9 * lp; // soft broadband noise
    out[i] = 0.01 * lp + 0.002 * Math.sin((2 * Math.PI * 50 * i) / sr) + 0.001 * Math.sin((2 * Math.PI * 100 * i) / sr);
  }
  return { noise: out, source: 'synthetic (soft noise and 50 Hz hum)' };
}

const labels = [];
let source = '';
for (const sr of RATES) {
  const dir = join(SYNTH, String(sr));
  mkdirSync(dir, { recursive: true });
  OPEN_VOICINGS.forEach((v, ci) => {
    const r = rng(1000 + ci + sr);
    const hz = voicingMidi(v.frets).map((m) => midiToHz(m));
    const onsets = [];
    let t = 1.0;
    for (let i = 0; i < STRUMS; i++) { onsets.push(Number(t.toFixed(4))); t += 1.7 + 0.6 * r(); }
    const len = Math.round((t + 1.0) * sr);
    const room = roomNoise(sr, len);
    source = room.source;
    const sig = room.noise;
    onsets.forEach((at, i) => {
      const s = strum(hz, sr, 1.6, { spreadMs: 10 + 20 * r(), down: i % 2 === 0, gain: 0.25 + 0.35 * r(), seed: ci * 100 + i + 1 });
      const o = Math.round(at * sr);
      for (let j = 0; j < s.length && o + j < len; j++) sig[o + j] += s[j];
    });
    const file = join(dir, `synth_${chordName(v.chord)}.wav`);
    writeFileSync(file, encodeWav(sig, sr));
    labels.push({ file: relative(FIXTURES, file).replaceAll('\\', '/'), chord: v.chord, sampleRate: sr, onsets });
  });
}
writeFileSync(join(SYNTH, 'labels.json'), JSON.stringify({ noise: source, labels }, null, 1));
console.log(`wrote ${labels.length} synthetic fixtures (noise: ${source})`);
