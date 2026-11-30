// Tuner string gate: plucked strings are read, other sounds (whistle, hum, beep, fan, swelling
// sounds, a sung note with vibrato) are not. Each sound runs through the same steps as the tuner screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { StringGate, harmonicity, rmsOf, decayBound, pitchWaver } from '../app/js/tuner/string-gate.js';
import { Tuner, instrumentPitch, PITCH_WINDOW } from '../app/js/tuner/tuner.js';
import { magnitudes } from '../app/js/dsp/fft.js';
import { pluck, rng } from '../app/js/synth/pluck.js';
import { noteToHz } from '../app/js/dsp/notes.js';

const SR = 48000, B = 1024, LEAD = 0.5; // half a second of room noise before each sound
const STANDARD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
const CFG = { decimate: 1, minHz: 55, maxHz: 1400 };

/** Room noise, then the sound. */
function scene(sound, seconds = 3, noise = 0.002) {
  const r = rng(7), lead = Math.round(LEAD * SR);
  const out = new Float32Array(lead + Math.round(seconds * SR));
  for (let i = 0; i < out.length; i++) out[i] = (r() * 2 - 1) * noise;
  for (let i = 0; i < out.length - lead && i < sound.length; i++) out[lead + i] += sound[i];
  return out;
}

/** The tuner screen's loop: returns the times (s from the sound's start) with a live reading. */
function run(signal, { target = null, minRms = 0.003 } = {}) {
  const gate = new StringGate(minRms), tuner = new Tuner(STANDARD, { target });
  const win = new Float32Array(PITCH_WINDOW);
  const live = [], strings = [];
  for (let b = 0, off = 0; off + B <= signal.length; b++, off += B) {
    const block = signal.subarray(off, off + B), now = ((off + B) / SR) * 1000;
    win.copyWithin(0, B); win.set(block, PITCH_WINDOW - B);
    gate.block(rmsOf(block), now);
    if (b % 2 === 0) continue;
    let pitch = instrumentPitch(win, SR, CFG, minRms);
    if (pitch && !gate.accepts(harmonicity(magnitudes(win, 8192), SR, pitch.hz), now, pitch.hz)) pitch = null;
    const r = tuner.update(pitch, now);
    if (pitch && r.state !== 'idle') { live.push(now / 1000 - LEAD); strings.push(r.string); }
  }
  return { live, strings, last: live.length ? live[live.length - 1] : -1 };
}

const tone = (hz, seconds, kind, amp = 0.2, env = () => 1) => Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
  const p = ((i * hz) / SR) % 1;
  const v = kind === 'sine' ? Math.sin(2 * Math.PI * p) : kind === 'square' ? (p < 0.5 ? 1 : -1) : 2 * p - 1;
  return amp * env(i / SR) * v;
});

/** A long-sustaining string: harmonics, a quick early drop, then only 1.5 dB a second. */
function sustained(hz, seconds) {
  return Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    const t = i / SR, env = (0.6 * Math.exp(-t * 4) + 0.4 * 10 ** ((-1.5 * t) / 20)) * Math.min(1, t * 400);
    let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * hz * h * t) / h;
    return 0.25 * env * v;
  });
}

test('gate: plucks on every string are read, on the right string', () => {
  STANDARD.forEach((n, s) => {
    const r = run(scene(pluck(noteToHz(n), SR, 3, { seed: 3 }).map((x) => x * 0.5)));
    assert.ok(r.live.length >= 15, `${n}: ${r.live.length} readings`);
    assert.ok(r.live[0] < 0.35, `${n}: first reading at ${r.live[0]} s`);
    assert.ok(r.strings.filter((x) => x === s).length >= r.strings.length * 0.9, `${n}: read as string ${s}`);
  });
});

test('gate: a badly detuned string and a long-sustaining string are still read', () => {
  const low = run(scene(pluck(noteToHz('A2') * 2 ** (-300 / 1200), SR, 3, { seed: 5 }).map((x) => x * 0.5)));
  assert.ok(low.live.length >= 15, `A2 300 cents flat: ${low.live.length} readings`);
  const ring = run(scene(sustained(noteToHz('D3'), 4), 4));
  assert.ok(ring.last > 2.5, `sustained D3 read until ${ring.last.toFixed(2)} s`);
  const manual = run(scene(pluck(noteToHz('E2') * 2 ** (-700 / 1200), SR, 3, { seed: 9 }).map((x) => x * 0.5)), { target: 0 });
  assert.ok(manual.live.length >= 15, `manual E2, 700 cents flat: ${manual.live.length} readings`);
});

test('gate: a whistle, a pure tone on a string, a beep, a fan and a swelling sound are not read', () => {
  const cases = {
    'whistle 880 Hz': tone(880, 3, 'sine', 0.2),
    'pure tone on A2': tone(110, 3, 'sine', 0.2),
    'beep 1000 Hz': tone(1000, 3, 'square', 0.1),
    'swelling hum on A2': tone(110, 3, 'saw', 0.2, (t) => Math.min(1, t / 1.5)),
  };
  for (const [name, sound] of Object.entries(cases)) { const r = run(scene(sound)); assert.equal(r.live.length, 0, `${name}: read at ${r.live.slice(0, 3).map((t) => t.toFixed(2))}`); }
  const r = rng(11), fan = Float32Array.from({ length: 3 * SR }, () => (r() * 2 - 1) * 0.1);
  assert.ok(run(scene(fan)).live.length <= 1, 'fan noise');
});

test('gate: a steady hum that starts suddenly is dropped once it does not fade', () => {
  const r = run(scene(tone(110, 3, 'saw', 0.2)));
  assert.ok(r.last < 1.3, `hum read until ${r.last.toFixed(2)} s`);
});

test('tuner: pitches far from every string are ignored', () => {
  const t = new Tuner(STANDARD);
  assert.equal(t.update({ hz: 1000 }, 0).state, 'idle');
  assert.equal(t.update({ hz: noteToHz('A2') }, 10).string, 1);
  const m = new Tuner(STANDARD, { target: 5 });
  assert.equal(m.update({ hz: noteToHz('E2') }, 0).state, 'idle', 'manual high E ignores low E (2400 cents away)');
});

/** A string whose two polarisations are beatHz apart: the level beats while it decays dbPerS. */
function beating(hz, seconds, beatHz = 1.5, dbPerS = 2) {
  return Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    const t = i / SR, env = 10 ** ((-dbPerS * t) / 20) * Math.min(1, t * 400);
    let v = 0;
    for (let h = 1; h <= 5; h++) v += (Math.sin(2 * Math.PI * hz * h * t) + 0.8 * Math.sin(2 * Math.PI * (hz + beatHz) * h * t)) / h;
    return 0.15 * env * v;
  });
}

test('gate: a beating string (level wobbling while it decays) is still read', () => {
  for (const beatHz of [0.5, 1, 1.5, 3]) {
    const r = run(scene(beating(noteToHz('G3'), 4, beatHz, 1.5), 4));
    assert.ok(r.last > 3.5, `G3 beating at ${beatHz} Hz, decaying 1.5 dB/s: read until ${r.last.toFixed(2)} s`);
  }
});

test('decayBound: a line falling 1 dB a second from the peak, with 1 dB to spare', () => {
  assert.ok(Math.abs(20 * Math.log10(decayBound(1, 0)) - 1) < 1e-9);
  assert.ok(Math.abs(20 * Math.log10(decayBound(0.5, 2000) / 0.5) + 1) < 1e-9);
});

/** A harmonic tone whose pitch follows cents(t) and whose level fades dbPerS from a sharp start. */
function glide(hz, seconds, cents, dbPerS = 4) {
  let ph = 0;
  return Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    const t = i / SR, env = 10 ** ((-dbPerS * t) / 20) * Math.min(1, t * 400);
    ph += (hz * 2 ** (cents(t) / 1200)) / SR;
    let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * h * ph) / h;
    return 0.2 * env * v;
  });
}

test('steadiness: a sung note with vibrato is not read, even when it starts sharply and fades', () => {
  for (const [cents, rate] of [[100, 5.5], [50, 5.5], [30, 6], [20, 5]]) {
    const r = run(scene(glide(196, 3, (t) => cents * Math.sin(2 * Math.PI * rate * t))));
    assert.equal(r.live.length, 0, `vibrato ${cents} cents at ${rate} Hz: read at ${r.live.slice(0, 3).map((t) => t.toFixed(2))}`);
  }
});

test('steadiness: the pitch glide after a pluck and a turning peg are still read', () => {
  const cases = {
    'pluck glide 15 cents': (t) => 15 * Math.exp(-t * 6),
    'peg down 100 cents': (t) => (-100 * (1 - Math.cos((Math.PI * Math.min(t, 1.5)) / 1.5))) / 2,
    'peg up 200 cents': (t) => 200 * Math.min(t, 1),
  };
  for (const [name, cents] of Object.entries(cases)) {
    const r = run(scene(glide(110, 3, cents, 3)));
    assert.ok(r.live.length >= 55 && r.last > 2.9, `${name}: ${r.live.length} readings, until ${r.last.toFixed(2)} s`);
  }
});

test('pitchWaver: distance from the fitted line, so a glide is 0 and vibrato is not', () => {
  const line = Array.from({ length: 8 }, (_, i) => [i * 43, 5 + i * 3]);
  assert.ok(pitchWaver(line) < 1e-9);
  const wobble = Array.from({ length: 8 }, (_, i) => [i * 43, 30 * Math.sin(2 * Math.PI * 5.5 * i * 0.043)]);
  assert.ok(pitchWaver(wobble) > 8);
  const slip = line.map((p, i) => (i === 3 ? [p[0], p[1] + 40] : p));
  assert.ok(pitchWaver(slip) < 1, 'one bad reading does not count');
});
