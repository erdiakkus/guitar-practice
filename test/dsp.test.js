import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fft, ifft } from '../app/js/dsp/fft.js';
import { parseNote, noteToHz, hzToNote, midiToHz } from '../app/js/dsp/notes.js';
import { detectPitch } from '../app/js/dsp/pitch.js';
import { chroma, strumChroma } from '../app/js/dsp/chroma.js';
import { verifyChord } from '../app/js/dsp/verify.js';
import { detectOnsets } from '../app/js/dsp/onset.js';
import { chordPcs, voicingMidi, chordName, STANDARD_TUNING } from '../app/js/music/theory.js';
import { OPEN_VOICINGS, M0_CHORDS } from '../app/js/data/voicings.js';
import { pluck, strum, rng } from '../app/js/synth/pluck.js';

const RATES = [44100, 48000];
const sine = (hz, sr, n, amp = 0.5) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / sr));
const cents = (a, b) => 1200 * Math.log2(a / b);
const voicing = (id) => OPEN_VOICINGS.find((v) => v.chord === id);
const strumOf = (id, sr, opts = {}) => strum(voicingMidi(voicing(id).frets).map((m) => midiToHz(m)), sr, 1.2, opts);
const noise = (n, amp, seed = 7) => { const r = rng(seed); return Float32Array.from({ length: n }, () => amp * (r() * 2 - 1)); };
const mixInto = (dst, src, at) => { for (let i = 0; i < src.length && at + i < dst.length; i++) dst[at + i] += src[i]; };

test('FFT: a sine lands on its bin; inverse restores the signal', () => {
  const n = 1024, sr = 48000, bin = 37;
  const x = sine((bin * sr) / n, sr, n);
  const re = Float64Array.from(x), im = new Float64Array(n);
  fft(re, im);
  let best = 0;
  for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k], im[k]) > Math.hypot(re[best], im[best])) best = k;
  assert.equal(best, bin);
  ifft(re, im);
  for (let i = 0; i < n; i += 97) assert.ok(Math.abs(re[i] - x[i]) < 1e-9);
});

test('notes: names, frequencies and cents', () => {
  assert.equal(parseNote('E2'), 40);
  assert.equal(parseNote('A4'), 69);
  assert.equal(parseNote('Bb3'), 58);
  assert.ok(Math.abs(noteToHz('E2') - 82.4069) < 1e-3);
  assert.ok(Math.abs(noteToHz('A4', 432) - 432) < 1e-9);
  const sharp = hzToNote(440 * 2 ** (10 / 1200));
  assert.equal(sharp.name, 'A'); assert.equal(sharp.octave, 4); assert.ok(Math.abs(sharp.cents - 10) < 1e-9);
  const flat = hzToNote(noteToHz('E2') * 2 ** (-20 / 1200));
  assert.equal(flat.name, 'E'); assert.equal(flat.octave, 2); assert.ok(Math.abs(flat.cents + 20) < 1e-9);
});

test('pitch: sines and plucked open strings within 1 cent at 44.1 and 48 kHz', () => {
  for (const sr of RATES) {
    for (const note of STANDARD_TUNING) {
      const hz = noteToHz(note);
      const s = detectPitch(sine(hz, sr, 2048), sr);
      assert.ok(s && Math.abs(cents(s.hz, hz)) < 1, `sine ${note} at ${sr}: ${s && s.hz}`);
      const p = pluck(hz, sr, 0.5, { seed: 3 });
      const r = detectPitch(p.subarray(4096, 4096 + 2048), sr);
      assert.ok(r && Math.abs(cents(r.hz, hz)) < 1, `string ${note} at ${sr}: ${r && r.hz} vs ${hz}`);
    }
  }
});

test('pitch: silence and noise give no pitch', () => {
  assert.equal(detectPitch(new Float32Array(2048), 48000), null);
  assert.equal(detectPitch(noise(2048, 0.3), 48000), null);
});

test('voicings: every open shape sounds exactly its chord, root included', () => {
  for (const v of OPEN_VOICINGS) {
    const pcs = new Set(voicingMidi(v.frets).map((m) => m % 12));
    const want = new Set(chordPcs(v.chord));
    assert.deepEqual([...pcs].sort(), [...want].sort(), v.chord);
    assert.ok(pcs.has(chordPcs(v.chord)[0]), `${v.chord} root`);
  }
  assert.equal(chordName('A:m'), 'Am');
});

test('chroma: a synthetic C major strum peaks on C, E and G', () => {
  for (const sr of RATES) {
    const c = strumChroma(strumOf('C:maj', sr), 0, sr);
    const top3 = [...c.keys()].sort((a, b) => c[b] - c[a]).slice(0, 3).sort((a, b) => a - b);
    assert.deepEqual(top3, [0, 4, 7], `at ${sr}: ${Array.from(c, (v) => v.toFixed(2))}`);
  }
  assert.deepEqual(Array.from(chroma(new Float32Array(8192), 48000)), new Array(12).fill(0));
});

test('verify: each synthetic open chord is accepted against all nine', () => {
  for (const sr of RATES) {
    for (const id of M0_CHORDS) {
      const r = verifyChord(strumChroma(strumOf(id, sr), 0, sr), id, M0_CHORDS);
      assert.ok(r.pass, `${id} at ${sr}: best ${r.best}, score ${r.score.toFixed(3)}, margin ${r.margin.toFixed(3)}`);
    }
  }
});

test('verify: a G strum is rejected when C is expected; Am and C are separated', () => {
  const sr = 48000;
  assert.equal(verifyChord(strumChroma(strumOf('G:maj', sr), 0, sr), 'C:maj', M0_CHORDS).pass, false);
  assert.equal(verifyChord(strumChroma(strumOf('A:m', sr), 0, sr), 'C:maj', ['C:maj', 'A:m']).pass, false);
  assert.equal(verifyChord(strumChroma(strumOf('C:maj', sr), 0, sr), 'A:m', ['C:maj', 'A:m']).pass, false);
});

test('onset: strums at known times are found within 10 ms, in light noise too', () => {
  for (const sr of RATES) {
    const sig = noise(sr * 9, 0.002, 11);
    const times = [1.0, 2.7, 4.1, 6.0, 7.55];
    times.forEach((t, i) => mixInto(sig, strumOf(M0_CHORDS[i], sr, { seed: i + 1, down: i % 2 === 0 }), Math.round(t * sr)));
    const found = detectOnsets(sig, sr).map((o) => o.index / sr);
    assert.equal(found.length, times.length, `at ${sr}: ${found.map((t) => t.toFixed(3))}`);
    found.forEach((t, i) => assert.ok(Math.abs(t - times[i]) < 0.010, `at ${sr}: ${t.toFixed(4)} vs ${times[i]}`));
  }
});

test('onset: steady noise and silence give no onsets', () => {
  assert.equal(detectOnsets(noise(48000 * 4, 0.05, 5), 48000).length, 0);
  assert.equal(detectOnsets(new Float32Array(48000 * 2), 48000).length, 0);
});
