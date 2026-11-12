import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, decodeWav } from '../app/js/audio/wav.js';
import { labelFromName, chordIdFromName } from '../tools/fixtures.js';

test('WAV: 16-bit encode then decode keeps rate and samples', () => {
  const x = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 7) * 0.8);
  const { sampleRate, data } = decodeWav(encodeWav(x, 44100));
  assert.equal(sampleRate, 44100);
  assert.equal(data.length, x.length);
  for (let i = 0; i < x.length; i += 50) assert.ok(Math.abs(data[i] - x[i]) < 1e-4);
});

test('WAV: stereo float files are mixed to mono', () => {
  const frames = 4, buf = new ArrayBuffer(44 + frames * 8), v = new DataView(buf), b = new Uint8Array(buf);
  const str = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  str(0, 'RIFF'); v.setUint32(4, 36 + frames * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, 48000, true);
  v.setUint32(28, 48000 * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); str(36, 'data'); v.setUint32(40, frames * 8, true);
  for (let i = 0; i < frames; i++) { v.setFloat32(44 + i * 8, 0.5, true); v.setFloat32(48 + i * 8, -0.1, true); }
  const { sampleRate, data } = decodeWav(buf);
  assert.equal(sampleRate, 48000);
  assert.ok(Math.abs(data[2] - 0.2) < 1e-6);
});

test('fixture names: chord, count and noise are read from the file name', () => {
  assert.equal(chordIdFromName('Am'), 'A:m');
  assert.equal(chordIdFromName('C'), 'C:maj');
  assert.equal(chordIdFromName('F#m'), 'F#:m');
  assert.equal(chordIdFromName('Xm'), null);
  assert.deepEqual(labelFromName('laptop_Am_10x_1731370000.wav'), { device: 'laptop', chord: 'A:m', strums: 10 });
  assert.deepEqual(labelFromName('phone_G_8x_a.wav'), { device: 'phone', chord: 'G:maj', strums: 8 });
  assert.deepEqual(labelFromName('phone_noise_1.wav'), { device: 'phone', noise: true });
  assert.equal(labelFromName('random.wav'), null);
});
