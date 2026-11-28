import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULTS } from '../app/js/store.js';
import { Tuner, HOLD_MS } from '../app/js/tuner/tuner.js';
import { noteToHz, parseNote } from '../app/js/dsp/notes.js';
import { BeatScheduler, beatTime } from '../app/js/metronome/scheduler.js';
import { clampBpm, defaultAccents, nextLevel, normaliseMetronome, TapTempo, METERS, MIN_BPM, MAX_BPM } from '../app/js/metronome/meter.js';
import { TUNINGS, GROUPS, tuningById } from '../app/js/data/tunings.js';
import { voicingsFor, OPEN_EXTRA, MOVABLE } from '../app/js/data/voicings.js';
import { ROOTS, QUALITY_ORDER, QUALITIES, chordPcs, chordName, chordLongName, voicingMidi } from '../app/js/music/theory.js';

const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const cents = (hz, c) => hz * 2 ** (c / 1200);

test('tunings: six valid notes each, unique ids and names, every group used', () => {
  assert.equal(new Set(TUNINGS.map((t) => t.id)).size, TUNINGS.length);
  assert.equal(new Set(TUNINGS.map((t) => t.name)).size, TUNINGS.length);
  for (const t of TUNINGS) {
    assert.equal(t.strings.length, 6, t.id);
    const midi = t.strings.map(parseNote);
    assert.ok(midi.every((m) => m >= parseNote('B1') && m <= parseNote('G4')), `${t.id} within a guitar's range`);
    assert.ok(GROUPS.some(([g]) => g === t.group), `${t.id} group`);
  }
  for (const [g] of GROUPS) assert.ok(TUNINGS.some((t) => t.group === g), `group ${g} has tunings`);
  assert.equal(tuningById('nope').id, 'standard');
  assert.deepEqual(tuningById('drop-d').strings, ['D2', 'A2', 'D3', 'G3', 'B3', 'E4']);
});

test('voicings: every voicing of every root and quality sounds exactly its chord, root included, fits the diagram', () => {
  assert.equal(QUALITY_ORDER.length, Object.keys(QUALITIES).length);
  let n = 0;
  for (const root of ROOTS) {
    for (const q of QUALITY_ORDER) {
      const id = `${root}:${q}`;
      const list = voicingsFor(id);
      assert.ok(list.length >= 1, `${id} has a voicing`);
      assert.equal(new Set(list.map((v) => v.frets.join())).size, list.length, `${id} no duplicate shapes`);
      for (const v of list) {
        n++;
        const notes = voicingMidi(v.frets);
        const pcs = new Set(notes.map((m) => m % 12));
        assert.deepEqual([...pcs].sort((a, b) => a - b), [...new Set(chordPcs(id))].sort((a, b) => a - b), `${id} ${v.frets}`);
        assert.equal(notes[0] % 12, chordPcs(id)[0], `${id} ${v.frets}: lowest note is the root`);
        const fretted = v.frets.filter((f) => f > 0);
        if (fretted.length) {
          assert.ok(Math.max(...fretted) - v.baseFret <= 4, `${id} ${v.frets} fits five rows from ${v.baseFret}`);
          assert.ok(Math.min(...fretted) >= v.baseFret, `${id} ${v.frets} not above the base fret`);
        }
        if (v.barre) assert.ok(v.frets.slice(v.barre.from, v.barre.to + 1).every((f) => f >= v.barre.fret || f < 0), `${id} barre under the fretted notes`);
        v.frets.forEach((f, s) => assert.equal(v.fingers[s] === 0, f <= 0, `${id} ${v.frets}: finger only on fretted strings`));
      }
    }
  }
  assert.ok(n > 200, `${n} voicings`);
  assert.ok(OPEN_EXTRA.length >= 20 && MOVABLE.length >= 19);
  assert.equal(voicingsFor('C:maj')[0].frets.join(), '-1,3,2,0,1,0', 'open shape first');
  assert.equal(voicingsFor('F#:m')[0].frets.join(), '2,4,4,2,2,2', 'F#m E-shape barre at fret 2 comes first');
  assert.equal(voicingsFor('F#:m')[0].baseFret, 1, 'shown from the nut while it fits five frets');
  assert.equal(voicingsFor('C#:m')[1].baseFret, 9, 'C#m E-shape at fret 9 gets a base-fret label');
  assert.equal(chordName('Eb:maj7'), 'Ebmaj7');
  assert.equal(chordLongName('A:m'), 'A minor');
});

test('metronome rules: tempo limits, accents per meter, level cycle', () => {
  assert.equal(clampBpm(5), MIN_BPM); assert.equal(clampBpm(999), MAX_BPM); assert.equal(clampBpm('120'), 120);
  assert.equal(clampBpm('abc'), null); assert.equal(clampBpm(''), null); assert.equal(clampBpm(99.6), 100);
  assert.deepEqual(defaultAccents({ beats: 4, unit: 4 }), ['accent', 'normal', 'normal', 'normal']);
  assert.deepEqual(defaultAccents({ beats: 6, unit: 8 }), ['accent', 'normal', 'normal', 'accent', 'normal', 'normal']);
  assert.deepEqual(defaultAccents({ beats: 7, unit: 8 }).filter((a) => a === 'accent').length, 1);
  assert.equal(nextLevel('accent'), 'normal'); assert.equal(nextLevel('normal'), 'mute'); assert.equal(nextLevel('mute'), 'accent');
  assert.ok(METERS.some(([b, u]) => b === 12 && u === 8));
});

test('store: ga_metronome_v1 keeps one accent per beat and a valid tempo whatever was stored', () => {
  const st = memStorage();
  const s = createStore(st);
  assert.deepEqual(s.load('ga_metronome_v1'), DEFAULTS.ga_metronome_v1);
  st.setItem('ga_metronome_v1', JSON.stringify({ v: 1, bpm: 900, meter: { beats: 3, unit: 4 }, accents: ['accent', 'mute', 'normal', 'normal'] }));
  let m = s.load('ga_metronome_v1');
  assert.equal(m.bpm, 300);
  assert.deepEqual(m.accents, ['accent', 'normal', 'normal']);
  st.setItem('ga_metronome_v1', JSON.stringify({ v: 1, bpm: 'x', meter: { beats: 11, unit: 4 }, accents: [] }));
  m = s.load('ga_metronome_v1');
  assert.equal(m.bpm, 100); assert.deepEqual(m.meter, { beats: 4, unit: 4 }); assert.equal(m.accents.length, 4);
  const good = { ...DEFAULTS.ga_metronome_v1, bpm: 72, meter: { beats: 6, unit: 8 }, accents: ['accent', 'mute', 'normal', 'accent', 'normal', 'mute'] };
  s.save('ga_metronome_v1', good);
  assert.deepEqual(s.load('ga_metronome_v1'), good);
  assert.deepEqual(normaliseMetronome({ ...good }, DEFAULTS.ga_metronome_v1), good);
});

test('tap tempo: average of the last four taps, two taps needed, reset after a long gap', () => {
  const t = new TapTempo();
  assert.equal(t.tap(0), null);
  assert.equal(t.tap(500), 120);
  t.tap(1000); t.tap(1500);
  assert.equal(t.tap(2100), clampBpm(60000 / ((2100 - 500) / 3)), 'only the last four taps count');
  assert.equal(t.tap(5000), null, 'gap over 2 s starts again');
  assert.equal(t.tap(5600), 100);
});

test('scheduler: a tempo change keeps scheduled beats and spaces the rest at the new tempo', () => {
  const ctx = { currentTime: 0 };
  const seen = [];
  const s = new BeatScheduler(ctx, { bpm: 60, onBeat: (i, t) => seen.push([i, t]), lookahead: 0.1 });
  s.t0 = 0; s.next = 0;
  ctx.currentTime = 1.95; s.tick();                 // beats 0, 1, 2 at 0, 1, 2
  assert.deepEqual(seen.map((x) => x[0]), [0, 1, 2]);
  s.setBpm(120);
  ctx.currentTime = 3.45; s.tick();                 // beat 3 follows beat 2 at the new period
  const times = seen.map((x) => x[1]);
  assert.ok(Math.abs(times[3] - 2.5) < 1e-9 && Math.abs(times[4] - 3) < 1e-9 && Math.abs(times[5] - 3.5) < 1e-9, times.join());
  assert.equal(beatTime(s.t0, 120, 3), times[3]);
});

test('tuner manual mode: compares with the chosen string only, however far off', () => {
  const notes = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  const t = new Tuner(notes, { target: 0 });
  let r = t.update({ hz: noteToHz('A2') }, 0);    // auto would pick string 5
  assert.equal(r.string, 0); assert.ok(Math.abs(r.cents - 500) < 1e-6);
  t.setTarget(1);
  for (let ms = 20; ms <= HOLD_MS + 60; ms += 20) r = t.update({ hz: cents(noteToHz('A2'), 3) }, ms);
  assert.equal(r.string, 1); assert.equal(r.state, 'in-tune'); assert.equal(r.tuned[1], true);
  t.setTarget(null);
  r = t.update({ hz: noteToHz('D3') }, 1000);
  assert.equal(r.string, 2, 'auto again');
});
