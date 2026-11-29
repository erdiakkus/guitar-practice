import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, ALL_TUNINGS, tuningsFor, tuningById, instrumentById } from '../app/js/data/tunings.js';
import { parseNote, noteToHz, midiToHz } from '../app/js/dsp/notes.js';
import { headstockLayout, renderHeadstock } from '../app/js/ui/headstock.js';
import { Tuner, instrumentPitch, PITCH_WINDOW, HOLD_MS } from '../app/js/tuner/tuner.js';
import { pluck } from '../app/js/synth/pluck.js';
import { parseChordName, STANDARD_TUNING } from '../app/js/music/theory.js';
import { renderFretboard, chordOnFretboard } from '../app/js/ui/fretboard.js';
import { voicingsFor } from '../app/js/data/voicings.js';
import { withMultiplier, adaptTempo, summarise, targetsFor, lapBeats, judge, STREAK } from '../app/js/practice/score.js';
import { EXERCISES, exerciseById } from '../app/js/data/exercises.js';
import { noteAt, noteNeed, verifyNote } from '../app/js/practice/notes.js';
import { OnsetDetector } from '../app/js/dsp/onset.js';
import { normaliseSettings } from '../app/js/settings.js';
import { DEFAULTS } from '../app/js/store.js';

const count = (s, re) => (s.match(re) || []).length;
const cents = (a, b) => 1200 * Math.log2(a / b);

test('instruments: string counts, presets in range, unique ids, every instrument has presets', () => {
  const strings = { guitar6: 6, guitar7: 7, guitar12: 12, bass4: 4, bass5: 5, ukulele: 4 };
  assert.deepEqual(INSTRUMENTS.map((i) => i.id), Object.keys(strings));
  assert.equal(new Set(ALL_TUNINGS.map((t) => t.id)).size, ALL_TUNINGS.length);
  for (const i of INSTRUMENTS) {
    const list = tuningsFor(i.id);
    assert.ok(list.length >= 1, i.id);
    assert.equal(new Set(list.map((t) => t.name)).size, list.length, `${i.id}: names unique`);
    for (const t of list) {
      assert.equal(t.strings.length, strings[i.id], t.id);
      for (const n of t.strings) assert.ok(parseNote(n) >= parseNote(i.low) && parseNote(n) <= parseNote(i.high), `${t.id} ${n} within ${i.low}..${i.high}`);
      assert.ok(noteToHz(t.strings.reduce((a, b) => (parseNote(a) < parseNote(b) ? a : b))) >= i.pitch.minHz * 1.05, `${t.id}: lowest string above the pitch floor`);
    }
  }
  assert.equal(tuningById('b5-standard').instrumentId, 'bass5');
  assert.equal(instrumentById('nope').id, 'guitar6');
});

test('headstock: any string count, six strings drawn as before, pegs never closer than 70 units in a column', () => {
  assert.deepEqual(headstockLayout(6), { posts: [[118, 236], [118, 166], [118, 96], [202, 96], [202, 166], [202, 236]], nutY: 352, height: 360 });
  for (const n of [4, 5, 7, 12]) {
    const { posts } = headstockLayout(n);
    assert.equal(posts.length, n);
    for (const x of [118, 202]) {
      const ys = posts.filter((p) => p[0] === x).map((p) => p[1]).sort((a, b) => a - b);
      ys.forEach((y, i) => { if (i) assert.ok(y - ys[i - 1] >= 70); });
    }
    const notes = tuningsFor({ 4: 'bass4', 5: 'bass5', 7: 'guitar7', 12: 'guitar12' }[n])[0].strings;
    const html = renderHeadstock({ notes, interactive: true });
    assert.equal(count(html, /<button/g), n);
    assert.match(html, new RegExp(`aria-label="String ${n}, ${notes[0]}"`));
    assert.match(html, new RegExp(`aria-label="String 1, ${notes[n - 1]}"`));
  }
});

test('instrument pitch: bass reads B0 and E1 by halving the rate; ukulele A4; the guitar window cannot', () => {
  const sr = 48000;
  const read = (note, inst) => {
    const s = pluck(noteToHz(note), sr, 1, { seed: 3 });
    const win = s.subarray(4800, 4800 + PITCH_WINDOW * instrumentById(inst).pitch.decimate);
    const p = instrumentPitch(win, sr, instrumentById(inst).pitch, 0.003);
    return p && cents(p.hz, noteToHz(note));
  };
  for (const note of ['B0', 'E1', 'A1', 'G2']) assert.ok(Math.abs(read(note, 'bass5')) < 5, `${note}: ${read(note, 'bass5')}`);
  assert.ok(Math.abs(read('A4', 'ukulele')) < 5);
  assert.ok(Math.abs(read('B1', 'guitar7')) < 5);
  const g = read('B0', 'guitar6');
  assert.ok(g == null || Math.abs(g) > 50, 'the guitar setting does not claim a 31 Hz note');
});

test('12-string: a unison pair is tuned together', () => {
  const t = new Tuner(tuningById('g12-standard').strings);
  let r;
  for (let ms = 0; ms <= HOLD_MS + 60; ms += 20) r = t.update({ hz: noteToHz('B3') }, ms);
  assert.deepEqual(r.tuned.map((x, i) => (x ? i : -1)).filter((i) => i >= 0), [8, 9]);
});

test('chord names: spellings, accidentals and suffix aliases', () => {
  const cases = { 'F#m7': 'F#:m7', Bbmaj7: 'Bb:maj7', Db: 'C#:maj', 'D#': 'Eb:maj', Am: 'A:m', amin: 'A:m', 'A-': 'A:m', Dsus: 'D:sus4', E5: 'E:5', 'G°': 'G:dim', 'C+': 'C:aug', AM7: 'A:maj7', Am7: 'A:m7', 'b': 'B:maj', bb: 'Bb:maj', ' g 7 ': 'G:7', 'E♭m': 'Eb:m', Cmaj: 'C:maj', A6: 'A:6', E9: 'E:9', Gbdim: 'F#:dim', Bsus2: 'B:sus2', Cadd9: 'C:add9', A7sus4: 'A:7sus4', 'B°7': 'B:dim7', Bdim7: 'B:dim7', 'F#m7b5': 'F#:m7b5', 'Bø': 'B:m7b5', Am6: 'A:m6' };
  for (const [text, id] of Object.entries(cases)) assert.equal(parseChordName(text), id, text);
  for (const bad of ['', 'H', 'Cmaj9', 'X7', 'Am7b9', '7', 'toString', 'Cconstructor']) assert.equal(parseChordName(bad), null, bad);
});

test('fretboard: open and muted marks, finger dots, barre, inlays, mirrored', () => {
  const C = voicingsFor('C:maj')[0];
  const svg = chordOnFretboard(C, { tuning: STANDARD_TUNING, name: 'C' });
  assert.equal(count(svg, /<circle class="dot"/g), 3);
  assert.equal(count(svg, /data-mark="x"/g), 1);
  assert.equal(count(svg, /data-mark="o"/g), 2);
  assert.equal(count(svg, /class="inlay"/g), 6, '3 5 7 9 and two at 12');
  assert.equal(count(svg, /class="fret-no"/g), 12);
  assert.match(svg, /role="img" aria-label="C on the fretboard: x 3 2 0 1 0"/);
  const F = chordOnFretboard(voicingsFor('F:maj')[0], { tuning: STANDARD_TUNING, name: 'F' });
  assert.equal(count(F, /class="dot barre"/g), 1);
  assert.equal(count(F, /<circle class="dot"/g), 3);
  const high = chordOnFretboard(voicingsFor('E:maj')[2], { tuning: STANDARD_TUNING, name: 'E' });
  assert.equal(count(high, /class="fret-no"/g), 14, 'a shape up to fret 14 widens the neck');
  const nutX = (s) => Number(s.match(/<line class="nut" x1="([\d.]+)"/)[1]);
  assert.ok(nutX(svg) < 100);
  assert.ok(nutX(chordOnFretboard(C, { tuning: STANDARD_TUNING, name: 'C', mirror: true })) > 400, 'nut on the right when mirrored');
  assert.match(renderFretboard({ tuning: ['G4', 'C4', 'E4', 'A4'], marks: [{ s: 3, f: 2, text: 'B' }], label: 'x' }), /class="finger"[^>]*>B</);
});

test('streak multiplier: up by one every four hits to five, back to one after a miss', () => {
  const hit = { status: 'hit', points: 100, grade: 'on-time', offsetMs: 0, chord: 'G:maj' };
  const miss = { status: 'miss', points: 0, chord: 'G:maj' };
  const seq = [...Array(20).fill(hit), miss, hit, hit];
  const m = withMultiplier(seq);
  assert.deepEqual(m.results.map((r) => r.mult), [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 1, 1]);
  assert.equal(m.results[20].points, 0);
  assert.equal(m.bestStreak, 20); assert.equal(m.streak, 2); assert.equal(m.mult, 1);
  assert.equal(summarise(seq).score, 100 * (4 + 8 + 12 + 16 + 20) + 200);
  assert.equal(summarise(seq).bestStreak, 20);
  assert.equal(STREAK.max, 5);
});

test('adaptive tempo: faster after a good run, slower after a poor one, within the limits', () => {
  const ex = exerciseById('g-c');
  assert.equal(adaptTempo(60, 0.95, ex), 65);
  assert.equal(adaptTempo(60, 0.9, ex), 65);
  assert.equal(adaptTempo(60, 0.75, ex), 60);
  assert.equal(adaptTempo(60, 0.5, ex), 55);
  assert.equal(adaptTempo(120, 1, ex), 120);
  assert.equal(adaptTempo(40, 0, ex), 40);
});

test('scale exercises: fingering sounds the written note; laps fill whole bars', () => {
  const notesEx = EXERCISES.filter((e) => e.type === 'notes');
  assert.equal(notesEx.length, 2);
  for (const e of notesEx) {
    for (const p of e.notes) assert.equal(parseNote(STANDARD_TUNING[p.s]) + p.f, parseNote(p.note), `${e.id} ${p.note}`);
    assert.equal(lapBeats(e) % e.beatsPerBar, 0, e.id);
    const t = targetsFor(e, 60, 0, 2);
    assert.equal(t.length, e.notes.length * 2);
    assert.equal(t[0].time, 4); assert.equal(t[1].time, 5);
    assert.equal(t[e.notes.length].note, e.notes[0].note);
  }
});

test('note check: synthetic scales played on the beat are all hits; a wrong note fails', () => {
  for (const sr of [44100, 48000]) {
    for (const ex of EXERCISES.filter((e) => e.type === 'notes')) {
      const targets = targetsFor(ex, 60, 0);
      const sig = new Float32Array(Math.ceil((targets[targets.length - 1].time + 1.5) * sr));
      targets.forEach((t, i) => {
        const s = pluck(noteToHz(t.note), sr, 1.5, { seed: i + 1 }); // rings on into the next note, like a string
        const at = Math.round(t.time * sr);
        for (let k = 0; k < s.length && at + k < sig.length; k++) sig[at + k] += 0.5 * s[k];
      });
      const det = new OnsetDetector(sr);
      const strums = [];
      for (let off = 0; off < sig.length; off += 1024) {
        for (const o of det.push(sig.subarray(off, Math.min(sig.length, off + 1024)))) {
          strums.push({ time: o.index / sr, midi: noteAt(sig.subarray(o.index, o.index + noteNeed(sr)), sr) });
        }
      }
      const r = judge(targets, strums, verifyNote);
      assert.deepEqual(r.filter((x) => x.status !== 'hit').map((x) => `${x.i} ${x.note} ${x.status}`), [], `${ex.id} at ${sr}`);
    }
  }
  assert.equal(verifyNote({ midi: parseNote('G2') }, 'E2').pass, false);
  assert.equal(verifyNote({ midi: null }, 'E2').pass, false);
  assert.equal(verifyNote({ midi: Math.round(69 + 12 * Math.log2(midiToHz(52) / 440)) }, 'E3').pass, true);
});

test('settings: theme is system, light or dark', () => {
  const d = DEFAULTS.ga_settings_v1;
  assert.equal(normaliseSettings({ ...d, theme: 'dark' }, d).theme, 'dark');
  assert.equal(normaliseSettings({ ...d, theme: 'neon' }, d).theme, 'system');
});
