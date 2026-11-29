import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, songSheet, stageArrangement, STAGES } from '../app/js/data/song-exercises.js';
import { LEVELS, stageById } from '../app/js/data/path.js';
import { parseSong, parseMelody, arrange, transposeChord } from '../app/js/music/songsheet.js';
import { chordPcs, QUALITY_ORDER, ROOTS } from '../app/js/music/theory.js';
import { voicingsFor } from '../app/js/data/voicings.js';
import { exerciseById } from '../app/js/data/exercises.js';
import { targetsFor } from '../app/js/practice/score.js';
import { backingEvents, bassMidi, PATTERNS } from '../app/js/audio/backing.js';
import { passedStages, currentIndex, isOpen } from '../app/js/path-progress.js';

/** Chord sounding at beat b of an arranged song. */
function chordAt(seq, b) {
  let at = 0;
  for (const s of seq) { if (b < at + s.beats) return s.chord; at += s.beats; }
  return null;
}

test('melody: every song has one that fills its chords, starts with the pickup, stays in a singing range', () => {
  for (const s of SONGS) {
    const p = songSheet(s);
    assert.ok(p.melody.length >= 16, s.id);
    const end = Math.max(...p.melody.map((n) => n.beat + n.beats));
    assert.ok(Math.abs(end - p.beats) < 1e-9, `${s.id}: melody ends at ${end}, song at ${p.beats}`);
    if (s.pickup) assert.ok(p.melody[0].beat < 0, `${s.id}: pickup before the first bar`);
    for (const n of p.melody) assert.ok(n.midi >= 50 && n.midi <= 84, `${s.id}: ${n.midi}`);
  }
});

test('melody: on most downbeats the note sounding belongs to the chord (catches slips in the transcription)', () => {
  for (const s of SONGS) {
    const p = songSheet(s);
    let fit = 0, all = 0;
    for (let b = 0; b < p.beats; b += s.meter) {
      const n = p.melody.find((x) => x.beat <= b && b < x.beat + x.beats);
      if (!n) continue;
      all++;
      if (chordPcs(chordAt(p.sequence, b)).includes(n.midi % 12)) fit++;
    }
    assert.ok(fit / all >= 0.8, `${s.id}: ${fit} of ${all} downbeats on chord tones`);
  }
});

test('song format: melody lines are checked against their chords; @ repeats a line', () => {
  assert.deepEqual(parseMelody('G4 B4:.5 r:1 | D5:2'), [{ midi: 67, beats: 1 }, { midi: 71, beats: 0.5 }, { midi: null, beats: 1 }, { midi: 74, beats: 2 }]);
  assert.throws(() => parseSong({ id: 'x', meter: 4, text: '[G]la\n~ G4 G4 G4' }), /melody has 3 beats, chords 4/);
  const p = parseSong({ id: 'y', meter: 4, pickup: 'D4', text: '[G]la\n~ G4:4\n[D]la\n~ @0' });
  assert.deepEqual(p.melody.map((n) => [n.beat, n.midi]), [[-1, 62], [0, 67], [4, 67]]);
});

test('arrangements: shift, swap and replace, with a guard on what is replaced', () => {
  assert.equal(transposeChord('G:maj', 2), 'A:maj');
  assert.equal(transposeChord('A:m', -5), 'E:m');
  assert.equal(transposeChord('E:maj', 6), 'Bb:maj');
  const p = parseSong({ id: 'z', meter: 4, text: '[G]a [C]b [D]c\n~ G4:4 | E4:4 | F#4:4' });
  const a = arrange(p, { shift: 2, subs: { 'E:maj': 'E:7' }, at: [{ index: 0, from: 'A:maj', to: 'A:6' }] });
  assert.deepEqual(a.sequence.map((x) => x.chord), ['A:6', 'D:maj', 'E:7']);
  assert.deepEqual(a.melody.map((n) => n.midi), [69, 66, 68]);
  assert.equal(a.sections[0].lines[0].segments.find((g) => g.chord).chord, 'A:6');
  assert.throws(() => arrange(p, { at: [{ index: 1, from: 'G:maj', to: 'G:7' }] }), /expected G:maj, found C:maj/);
});

test('chord path: 37 stages in six levels; each test uses only chords learned so far and contains the new one', () => {
  assert.equal(STAGES.length, 37);
  assert.equal(new Set(STAGES.map((s) => s.id)).size, STAGES.length);
  assert.equal(new Set(STAGES.map((s) => s.chord)).size, STAGES.length);
  const learned = new Set();
  for (const st of STAGES) {
    assert.ok(LEVELS.some(([id]) => id === st.level), st.id);
    assert.ok(voicingsFor(st.chord).length >= 1, `${st.id}: a voicing for ${st.chord}`);
    learned.add(st.chord);
    const { arranged } = stageArrangement(st);
    assert.ok(arranged.chords.includes(st.chord), `${st.id}: test contains ${st.chord}`);
    const unknown = arranged.chords.filter((c) => !learned.has(c));
    assert.deepEqual(unknown, [], `${st.id}: test uses chords not learned yet`);
    const ex = exerciseById(`path~${st.id}`);
    assert.equal(ex.type, 'sequence');
    assert.ok(targetsFor(ex, 60, 0).length === arranged.sequence.length);
    assert.ok(ex.melody.length > 0);
  }
  assert.equal(stageById('b7').level, 'sevenths');
});

test('every chord type has a voicing on every root (204 chords)', () => {
  let n = 0;
  for (const q of QUALITY_ORDER) for (const r of ROOTS) { assert.ok(voicingsFor(`${r}:${q}`).length >= 1, `${r}:${q}`); n++; }
  assert.equal(n, 204);
});

test('backing: strum pattern per bar, a strum on every chord change, bass roots, the melody with its pickup', () => {
  const ex = exerciseById('song~twinkle');
  const ev = backingEvents(ex);
  const strums = ev.filter((e) => e.kind === 'strum');
  const bar1 = strums.filter((e) => e.beat < 4);
  assert.deepEqual(bar1.map((e) => [e.beat, e.dir]), PATTERNS[4].map(([b, d]) => [b, d]));
  assert.ok(strums.some((e) => e.beat === 6 && e.chord === 'C:maj'), 'the C at beat 6 (half-bar change) gets a strum');
  assert.deepEqual(ev.filter((e) => e.kind === 'bass' && e.beat < 4).map((e) => [e.beat, bassMidi(e.chord, e.interval)]), [[0, 48], [2, 55]]);
  assert.equal(ev.filter((e) => e.kind === 'note').length, ex.melody.length);
  const grace = backingEvents(exerciseById('song~amazing-grace'));
  assert.ok(grace[0].kind === 'note' && grace[0].beat === -1, 'pickup note before the first bar');
  assert.ok(grace.filter((e) => e.kind === 'strum' && e.beat < 3).every((e) => e.beat === 1 || e.beat === 2), '3/4: beat one is left to the bass');
});

test('path progress: a star or a skip passes a stage; only the next stage opens', () => {
  const attempts = [{ exerciseId: 'path~em', stars: 1, at: 'x' }, { exerciseId: 'path~am', stars: 0, at: 'y' }];
  let p = passedStages({ v: 1, passed: {} }, attempts);
  assert.deepEqual(Object.keys(p), ['em']);
  assert.equal(currentIndex(p), 1); assert.equal(isOpen(1, p), true); assert.equal(isOpen(2, p), false);
  p = passedStages({ v: 1, passed: { am: { skipped: true } } }, attempts);
  assert.equal(currentIndex(p), 2);
  assert.equal(currentIndex(Object.fromEntries(STAGES.map((s) => [s.id, {}]))), STAGES.length);
});
