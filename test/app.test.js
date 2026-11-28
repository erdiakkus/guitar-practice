import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, DEFAULTS } from '../app/js/store.js';
import { Tuner, HOLD_MS, IDLE_MS } from '../app/js/tuner/tuner.js';
import { noteToHz } from '../app/js/dsp/notes.js';
import { STANDARD_TUNING } from '../app/js/music/theory.js';
import { beatTime, BeatScheduler } from '../app/js/metronome/scheduler.js';
import { targetsFor, timingGrade, judge, summarise, TIMING } from '../app/js/practice/score.js';
import { EXERCISES, exerciseById } from '../app/js/data/exercises.js';
import { chordPcs } from '../app/js/music/theory.js';
import { renderHeadstock } from '../app/js/ui/headstock.js';

const APP = join(fileURLToPath(import.meta.url), '..', '..', 'app');
const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const cents = (hz, c) => hz * 2 ** (c / 1200);

test('store: defaults, round trip, attempts and best', () => {
  const s = createStore(memStorage());
  assert.deepEqual(s.load('ga_settings_v1'), DEFAULTS.ga_settings_v1);
  const doc = s.load('ga_settings_v1'); doc.leftHanded = true; s.save('ga_settings_v1', doc);
  assert.equal(s.load('ga_settings_v1').leftHanded, true);
  assert.equal(s.addAttempt({ exerciseId: 'g-c', score: 0, bpm: 60, at: 'w' }).newBest, false, 'a zero score is never a best');
  assert.equal(s.addAttempt({ exerciseId: 'g-c', score: 500, bpm: 60, at: 'x' }).newBest, true);
  assert.equal(s.addAttempt({ exerciseId: 'g-c', score: 400, bpm: 60, at: 'y' }).newBest, false);
  const p = s.load('ga_practice_v1');
  assert.equal(p.attempts.length, 3); assert.equal(p.attempts[0].score, 400); assert.equal(p.best['g-c'].score, 500);
});

test('store: corrupt JSON is kept aside and defaults returned; failing storage falls back to memory', () => {
  const st = memStorage();
  st.setItem('ga_practice_v1', '{not json');
  const s = createStore(st);
  assert.deepEqual(s.load('ga_practice_v1'), DEFAULTS.ga_practice_v1);
  assert.ok([...st.m.keys()].some((k) => k.startsWith('ga_practice_v1_corrupt_')));
  const broken = createStore({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
  broken.save('ga_settings_v1', { ...DEFAULTS.ga_settings_v1, a4Hz: 442 });
  assert.equal(broken.load('ga_settings_v1').a4Hz, 442);
});

test('tuner: nearest string, tuned only after the hold time, idle after silence', () => {
  const t = new Tuner(STANDARD_TUNING);
  const a2 = noteToHz('A2');
  let r = t.update({ hz: cents(a2, -30) }, 0);
  assert.equal(r.string, 1); assert.ok(r.cents < -20); assert.equal(r.state, 'live');
  for (let ms = 20; ms <= 200; ms += 20) r = t.update({ hz: cents(a2, 2) }, ms);
  assert.equal(r.tuned[1], false, 'not tuned before the hold time');
  for (let ms = 220; ms <= 200 + HOLD_MS + 60; ms += 20) r = t.update({ hz: cents(a2, 2) }, ms);
  assert.equal(r.state, 'in-tune'); assert.equal(r.tuned[1], true);
  r = t.update(null, 600 + IDLE_MS + 1);
  assert.equal(r.state, 'idle'); assert.equal(r.tuned[1], true);
});

test('tuner: a string a little off does not flip to its neighbour (hysteresis)', () => {
  const t = new Tuner(STANDARD_TUNING);
  const g3 = noteToHz('G3'); // B3 is 400 cents above
  t.update({ hz: g3 }, 0);
  let r;
  // G3 + 220 cents is B3 - 180: B3 is nearer by only 40 cents, so stay on G3
  for (let ms = 20; ms < 200; ms += 20) r = t.update({ hz: cents(g3, 220) }, ms);
  assert.equal(r.string, 3);
  // G3 + 245 cents is B3 - 155: nearer by 90 cents, so switch to B3
  for (let ms = 200; ms < 400; ms += 20) r = t.update({ hz: cents(g3, 245) }, ms);
  assert.equal(r.string, 4);
});

test('scheduler: beats on the audio clock, look-ahead only', () => {
  assert.equal(beatTime(1, 120, 4), 3);
  const ctx = { currentTime: 0 };
  const seen = [];
  const s = new BeatScheduler(ctx, { bpm: 120, onBeat: (i, t) => seen.push([i, t]), lookahead: 0.6 });
  s.t0 = 0.1; s.next = 0; s.tick();
  assert.deepEqual(seen.map((x) => x[0]), [0]); // beat 1 at 0.6 is not yet inside the 0.6 s horizon
  ctx.currentTime = 0.55; s.tick();
  assert.deepEqual(seen.map((x) => x[0]), [0, 1, 2]);
  assert.ok(Math.abs(seen[2][1] - 1.1) < 1e-12);
});

test('practice: targets follow the one-bar count-in and alternate chords', () => {
  const ex = exerciseById('g-c');
  const t = targetsFor(ex, 60, 10);
  assert.equal(t.length, 8);
  assert.deepEqual(t.slice(0, 3).map((x) => [x.chord, x.time]), [['G:maj', 14], ['C:maj', 18], ['G:maj', 22]]);
  for (const e of EXERCISES.filter((x) => x.type !== 'notes')) for (const c of [...e.chords, ...e.candidates]) assert.ok(chordPcs(c).length >= 3);
  for (const e of EXERCISES.filter((x) => x.type !== 'notes')) for (const c of e.chords) assert.ok(e.candidates.includes(c));
});

test('practice: timing grades and points', () => {
  assert.deepEqual(timingGrade(0), { grade: 'on-time', points: 100 });
  assert.deepEqual(timingGrade(-60), { grade: 'early', points: 70 });
  assert.deepEqual(timingGrade(120), { grade: 'late', points: 40 });
});

test('practice: hits, wrong chords, misses; one strum cannot serve two targets', () => {
  const targets = [{ chord: 'G:maj', time: 1 }, { chord: 'C:maj', time: 2 }, { chord: 'G:maj', time: 3 }, { chord: 'C:maj', time: 4 }];
  const strums = [
    { time: 1.01, played: 'G:maj' },  // on time
    { time: 1.95, played: 'G:maj' },  // wrong chord, 50 ms early
    { time: 3.3, played: 'G:maj' },   // too late for target 3 (300 ms)
  ];
  const verify = (s, chord) => ({ pass: s.played === chord });
  const r = judge(targets, strums, verify);
  assert.deepEqual(r.map((x) => x.status), ['hit', 'wrong', 'miss', 'miss']);
  assert.equal(r[0].grade, 'on-time');
  assert.ok(Math.abs(r[1].offsetMs + 50) < 1e-6);
  const s = summarise(r);
  assert.equal(s.score, 100); assert.equal(s.accuracy, 0.25); assert.equal(s.stars, 0);
  assert.deepEqual(s.split, { early: 0, onTime: 1, late: 0, missed: 3 });
  assert.deepEqual(s.perChord, { 'G:maj': { hit: 1, miss: 1 }, 'C:maj': { hit: 0, miss: 2 } });
  assert.ok(TIMING.after > TIMING.good);
});

test('practice: stars need accuracy, and 3 stars need good timing', () => {
  const mk = (n, hit, off) => Array.from({ length: n }, (_, i) => (i < hit ? { chord: 'G:maj', status: 'hit', offsetMs: off, grade: 'on-time', points: 100 } : { chord: 'G:maj', status: 'miss', points: 0 }));
  assert.equal(summarise(mk(20, 20, 10)).stars, 3);
  assert.equal(summarise(mk(20, 20, 120)).stars, 2);
  assert.equal(summarise(mk(20, 16, 10)).stars, 2);
  assert.equal(summarise(mk(20, 12, 10)).stars, 1);
});

test('headstock: auto mode renders labels, not buttons', () => {
  const html = renderHeadstock({ notes: STANDARD_TUNING, interactive: false });
  assert.equal((html.match(/<button/g) || []).length, 0);
  assert.equal((html.match(/role="img" aria-label="String/g) || []).length, 6);
});

test('service worker precaches every app file and nothing missing', () => {
  const sw = readFileSync(join(APP, 'sw.js'), 'utf8');
  const listed = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((p) => p !== './');
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const files = walk(APP).map((p) => relative(APP, p).replaceAll('\\', '/')).filter((p) => p !== 'sw.js');
  assert.deepEqual([...listed].sort(), [...files].sort());
  assert.match(sw, /const VERSION = '\d+\.\d+\.\d+';/);
});
