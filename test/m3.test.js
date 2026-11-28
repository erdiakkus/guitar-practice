import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULTS, KEYS } from '../app/js/store.js';
import { BeatScheduler } from '../app/js/metronome/scheduler.js';
import { SUBDIVISIONS, barPlan, normaliseMetronome } from '../app/js/metronome/meter.js';
import { gateRms, gateDb, normaliseSettings } from '../app/js/settings.js';
import { PITCH } from '../app/js/dsp/pitch.js';
import { TUNINGS, tuningById, customNotes, checkCustomTuning } from '../app/js/data/tunings.js';
import { CHORD_SETS, makeQuestion, setById, quizVoicing, OPTIONS } from '../app/js/quiz/quiz.js';
import { estimateLatency, LOOPBACK, TAP } from '../app/js/calibrate/latency.js';
import { EXERCISES } from '../app/js/data/exercises.js';
import { OPEN_VOICINGS } from '../app/js/data/voicings.js';
import { targetsFor, sectionExercise } from '../app/js/practice/score.js';
import { rng } from '../app/js/synth/pluck.js';
import { Chromatic, HOLD_MS, IDLE_MS } from '../app/js/tuner/tuner.js';

const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const MET = DEFAULTS.ga_metronome_v1;

test('subdivisions: clicks inside the beat, in order, starting on the beat', () => {
  for (const [name, f] of Object.entries(SUBDIVISIONS)) {
    assert.equal(f[0], 0, name);
    assert.ok(f.every((x, i) => x >= 0 && x < 1 && (i === 0 || x > f[i - 1])), name);
  }
  assert.deepEqual(SUBDIVISIONS.swing, [0, 2 / 3]);
});

test('bar plan: count-in, silent bars, ramp with a ceiling, stop after N bars', () => {
  const plan = (bar, t, extra = {}) => barPlan(bar, { bpm: 100, countInBars: 2, training: { ...MET.training, ...t }, ...extra });
  assert.equal(plan(0, {}).countIn, true); assert.equal(plan(1, {}).countIn, true);
  assert.deepEqual(plan(2, {}), { countIn: false, silent: false, bpm: 100, stop: false, n: 0 });
  const mute = { playBars: 2, muteBars: 1 };
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((b) => plan(b, mute).silent), [false, false, true, false, false, true]);
  assert.equal(plan(4, { playBars: 2, muteBars: 0 }).silent, false, 'needs both numbers');
  const ramp = { rampBpm: 5, rampEveryBars: 4, maxBpm: 110 };
  assert.deepEqual([2, 5, 6, 10, 14, 30].map((b) => plan(b, ramp).bpm), [100, 100, 105, 110, 110, 110]);
  assert.equal(barPlan(9, { bpm: 150, countInBars: 0, training: { ...MET.training, rampBpm: 5, maxBpm: 120 } }).bpm, 150, 'a ceiling below the start tempo never slows it');
  assert.equal(plan(9, { stopAfterBars: 8 }).stop, false);
  assert.equal(plan(10, { stopAfterBars: 8 }).stop, true);
});

test('metronome store: new fields checked, old documents gain defaults', () => {
  const n = normaliseMetronome({ v: 1, bpm: 90, meter: { beats: 4, unit: 4 }, accents: ['accent', 'normal', 'normal', 'normal'] }, MET);
  assert.equal(n.subdivision, 'quarter'); assert.equal(n.sound, 'click'); assert.equal(n.volume, 80); assert.deepEqual(n.training, MET.training);
  const bad = normaliseMetronome({ ...MET, subdivision: 'x', sound: 'gong', volume: 300, countInBars: 3, training: { playBars: -2, rampBpm: 999, rampEveryBars: 0, maxBpm: 'a' } }, MET);
  assert.equal(bad.subdivision, 'quarter'); assert.equal(bad.sound, 'click'); assert.equal(bad.volume, 100); assert.equal(bad.countInBars, 0);
  assert.deepEqual(bad.training, { playBars: 0, muteBars: 0, rampBpm: 50, rampEveryBars: 1, maxBpm: 300, stopAfterBars: 0 });
});

test('scheduler: a ramp anchored on a bar line starts the new tempo on that beat', () => {
  const ctx = { currentTime: 0 };
  const seen = [];
  const s = new BeatScheduler(ctx, { bpm: 60, lookahead: 0.1, onBeat: (i, t) => { seen.push(t); if (i === 4) s.setBpm(120, i); } });
  s.t0 = 0; s.next = 0;
  ctx.currentTime = 5.5; s.tick();
  assert.deepEqual(seen.map((t) => +t.toFixed(9)), [0, 1, 2, 3, 4, 4.5, 5, 5.5]);
});

test('settings: noise gate maps 0..1 to -70..-20 dB and 0.5 keeps the old pitch threshold', () => {
  assert.equal(gateDb(0), -70); assert.equal(gateDb(1), -20);
  assert.ok(Math.abs(gateRms(0.5) - PITCH.minRms) / PITCH.minRms < 0.15, `${gateRms(0.5)} vs ${PITCH.minRms}`);
  const d = DEFAULTS.ga_settings_v1;
  const n = normaliseSettings({ ...d, a4Hz: 500, noiseGate: 2, latencyMs: 80, latencySource: 'tap', leftHanded: 'yes' }, d);
  assert.equal(n.a4Hz, 440); assert.equal(n.noiseGate, 0.5); assert.equal(n.latencyMs, 80); assert.equal(n.latencySource, 'tap'); assert.equal(n.leftHanded, false);
  assert.equal(normaliseSettings({ ...d, a4Hz: 432 }, d).a4Hz, 432);
  assert.equal(normaliseSettings({ ...d, latencyMs: null, latencySource: 'tap' }, d).latencySource, 'estimate');
});

test('custom tunings: range, names, duplicates; bad ones are dropped on load', () => {
  const notes = customNotes();
  assert.equal(notes[0], 'B1'); assert.equal(notes[notes.length - 1], 'E5'); assert.equal(notes.length, 42);
  const good = { id: 'custom-1', name: 'My open', strings: ['D2', 'A2', 'D3', 'F#3', 'B3', 'E4'] };
  assert.deepEqual(checkCustomTuning(good), { ok: true, name: null, strings: [] });
  assert.equal(checkCustomTuning({ ...good, name: '  ' }).ok, false);
  assert.match(checkCustomTuning({ ...good, name: 'drop d' }).name, /already exists/);
  assert.match(checkCustomTuning({ ...good, id: 'custom-2' }, [good]).name, /already exists/);
  assert.equal(checkCustomTuning(good, [good]).ok, true, 'editing itself is not a duplicate');
  assert.deepEqual(checkCustomTuning({ ...good, strings: ['A1', 'A2', 'D3', 'G3', 'B3', 'F5'] }).strings, [0, 5]);
  const d = DEFAULTS.ga_settings_v1;
  const n = normaliseSettings({ ...d, customTunings: [good, { ...good, id: 'custom-3' }, { id: 'x', name: 'Bad id', strings: good.strings }, null] }, d);
  assert.deepEqual(n.customTunings.map((t) => t.id), ['custom-1']);
  assert.equal(tuningById('custom-1', n.customTunings).name, 'My open');
  assert.equal(tuningById('custom-9', n.customTunings).id, 'standard');
  assert.ok(TUNINGS.every((t) => t.strings.every((s) => notes.includes(s.replace('Eb', 'D#').replace('Ab', 'G#').replace('Db', 'C#').replace('Gb', 'F#').replace('Bb', 'A#')))), 'presets lie inside the custom range');
});

test('quiz: every chord has a voicing; questions include the answer, have distinct options and never repeat the last chord', () => {
  for (const s of CHORD_SETS) {
    assert.ok(s.chords.length >= 3, s.id);
    for (const c of s.chords) assert.ok(quizVoicing(c), `${s.id} ${c}`);
    const r = rng(7);
    let prev = null;
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion(s, r, prev);
      assert.notEqual(q.chord, prev);
      assert.ok(q.options.includes(q.chord));
      assert.equal(new Set(q.options).size, q.options.length);
      assert.equal(q.options.length, Math.min(OPTIONS, s.chords.length));
      assert.ok(q.options.every((o) => s.chords.includes(o)));
      prev = q.chord;
    }
  }
  const shapes = setById('mixed').chords.map((c) => quizVoicing(c).frets.join());
  assert.equal(new Set(shapes).size, shapes.length, 'no two quiz chords share a diagram');
  assert.equal(setById('nope').id, 'open-major-minor');
});

test('latency: median of the answered clicks, rejected when too few or too uneven', () => {
  const clicks = Array.from({ length: 8 }, (_, i) => 1 + i * LOOPBACK.gap);
  const onsets = clicks.map((c, i) => c + 0.1 + (i % 2 ? 0.004 : -0.003));
  let r = estimateLatency(clicks, [0.2, ...onsets], LOOPBACK);
  assert.equal(r.ok, true); assert.equal(r.hits, 8); assert.ok(r.ms >= 96 && r.ms <= 104, String(r.ms));
  r = estimateLatency(clicks, onsets.slice(0, 5), LOOPBACK);
  assert.deepEqual([r.ok, r.reason, r.hits], [false, 'too-few', 5]);
  const uneven = clicks.map((c, i) => c + 0.05 + (i % 3) * 0.08);
  r = estimateLatency(clicks, uneven, LOOPBACK);
  assert.deepEqual([r.ok, r.reason], [false, 'uneven']);
  const early = clicks.map((c) => c - 0.03);
  assert.equal(estimateLatency(clicks, early, LOOPBACK).ok, false, 'loopback never accepts sound before the click');
  assert.equal(estimateLatency(clicks.map((c) => 1 + (c - 1) / LOOPBACK.gap * TAP.gap), clicks.map((c) => 1 + (c - 1) / LOOPBACK.gap * TAP.gap - 0.03), TAP).ms, 0, 'tap: early strums clamp at zero');
});

test('exercises: chords have M0 shapes, laps keep the progression continuous, loop laps follow on', () => {
  const m0 = new Set(OPEN_VOICINGS.map((v) => v.chord));
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length);
  for (const e of EXERCISES.filter((x) => x.type !== 'notes')) {
    for (const c of [...e.chords, ...e.candidates]) assert.ok(m0.has(c), `${e.id} ${c} uses a shape the chord check was tuned on`);
    const perLap = (e.bars * e.beatsPerBar) / e.beatsPerChord;
    assert.equal(perLap % e.chords.length, 0, `${e.id}: a lap ends on the last chord`);
    const two = targetsFor(e, 60, 0, 2);
    assert.equal(two.length, 2 * perLap);
    assert.deepEqual(two.slice(0, perLap), targetsFor(e, 60, 0, 1));
    assert.equal(two[perLap].chord, e.chords[0]);
    assert.equal(two[perLap].time - two[perLap - 1].time, (e.beatsPerChord * 60) / 60);
  }
});

test('backup: export then import restores every document; a bad file changes nothing', () => {
  const a = createStore(memStorage());
  const s = a.load('ga_settings_v1'); s.leftHanded = true; a.save('ga_settings_v1', s);
  a.addAttempt({ exerciseId: 'g-c', score: 300, bpm: 60, at: 'x' });
  const file = JSON.parse(JSON.stringify(a.exportAll(new Date('2026-11-28T10:00:00Z'))));
  assert.deepEqual(Object.keys(file.docs).sort(), [...KEYS].sort());
  const st = memStorage();
  const b = createStore(st);
  assert.throws(() => b.importAll({ app: 'other' }), /not a backup/);
  assert.throws(() => b.importAll({ app: 'guitar-practice', docs: { ga_settings_v1: { v: 9 } } }), /damaged or from a newer/);
  assert.throws(() => b.importAll({ app: 'guitar-practice', docs: { ga_settings_v1: { ...s }, ga_practice_v1: 'x' } }), /damaged/);
  assert.equal(st.m.size, 0, 'nothing written by a refused import');
  b.importAll(file);
  assert.equal(b.load('ga_settings_v1').leftHanded, true);
  assert.equal(b.load('ga_practice_v1').best['g-c'].score, 300);
});

test('chromatic: nearest note with octave and cents, against the chosen A4; idle after silence', () => {
  const c = new Chromatic({ a4: 432 });
  let r;
  for (let ms = 0; ms <= HOLD_MS + 40; ms += 20) r = c.update({ hz: 432 * 2 ** (3 / 1200) }, ms);
  assert.deepEqual([r.name, r.octave, Math.round(r.cents), r.state], ['A', 4, 3, 'in-tune']);
  assert.equal(c.update({ hz: 440 }, 400).state, 'in-tune', 'one odd reading cannot move the median');
  for (let ms = 420; ms <= 460; ms += 20) r = c.update({ hz: 440 }, ms);
  assert.equal(r.state, 'live', '440 Hz against A4 = 432 is 32 cents sharp');
  assert.equal(Math.round(r.cents), 32);
  assert.equal(c.update(null, 460 + IDLE_MS - 10).state, 'live', 'last reading held briefly');
  assert.equal(c.update(null, 460 + IDLE_MS + 10).state, 'idle');
  r = new Chromatic().update({ hz: 82.41 }, 0);
  assert.deepEqual([r.name, r.octave], ['E', 2]);
});

test('loop part: one change back and forth, same exercise id', () => {
  const ex = EXERCISES.find((e) => e.id === 'am-f-c-g');
  const part = sectionExercise(ex, 3);
  assert.deepEqual(part.chords, ['G:maj', 'A:m']);
  assert.equal(part.id, ex.id); assert.equal(part.section, 3);
  const t = targetsFor(part, 60, 0, 2);
  assert.deepEqual(t.map((x) => x.chord), ['G:maj', 'A:m', 'G:maj', 'A:m']);
  assert.deepEqual(t.map((x) => x.time), [4, 8, 12, 16]);
  assert.deepEqual(sectionExercise(ex, 0).chords, ['A:m', 'F:maj']);
});
