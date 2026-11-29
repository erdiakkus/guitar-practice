import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, songSheet } from '../app/js/data/song-exercises.js';
import { parseSong } from '../app/js/music/songsheet.js';
import { exerciseById, mixExercise, CHECKED_CHORDS, candidatesFor } from '../app/js/data/exercises.js';
import { OPEN_VOICINGS, OPEN_EXTRA } from '../app/js/data/voicings.js';
import { targetsFor, lapBeats } from '../app/js/practice/score.js';
import { shapeMatches, DRAW_CHORDS, exampleShape } from '../app/js/tools/draw.js';
import { COURSES, lessonKey } from '../app/js/data/learn.js';
import { summariseProgress, attemptSeconds } from '../app/js/progress.js';
import { DEFAULTS } from '../app/js/store.js';

test('songs: parse, use only checked chords, whole bars, credits, text survives the chord marks', () => {
  assert.equal(new Set(SONGS.map((s) => s.id)).size, SONGS.length);
  assert.ok(SONGS.length >= 12);
  for (const s of SONGS) {
    const p = songSheet(s);
    assert.ok(s.credit && s.title && [3, 4].includes(s.meter) && [1, 2, 3].includes(s.level), s.id);
    assert.ok(p.chords.every((c) => CHECKED_CHORDS.includes(c)), `${s.id}: ${p.chords}`);
    assert.equal(p.beats % s.meter, 0, `${s.id}: ${p.beats} beats`);
    assert.ok(p.sequence.length >= 8, s.id);
    const lyricLines = s.text.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    const sheetLines = p.sections.flatMap((x) => x.lines);
    assert.equal(sheetLines.length, lyricLines.length, s.id);
    sheetLines.forEach((l, i) => assert.equal(l.segments.map((g) => g.text).join(''), lyricLines[i].replace(/\[[^\]]+\]/g, ''), `${s.id} line ${i}`));
    assert.ok(p.sequence.every((q) => q.line >= 0 && q.line < sheetLines.length && q.beats > 0));
  }
  const g = parseSong({ meter: 4, text: '# A\nOh [G*2]when the [F:2]saints [C:2]go' });
  assert.deepEqual(g.sequence, [{ chord: 'G:maj', beats: 8, line: 0 }, { chord: 'F:maj', beats: 2, line: 0 }, { chord: 'C:maj', beats: 2, line: 0 }]);
  assert.deepEqual(g.sections[0].lines[0].segments, [{ chord: null, text: 'Oh ' }, { chord: 'G:maj', text: 'when the ' }, { chord: 'F:maj', text: 'saints ' }, { chord: 'C:maj', text: 'go' }]);
  assert.throws(() => parseSong({ meter: 4, text: '[H7]x' }), /unknown chord/);
});

test('song play-along: a sequence run with the song tempo and the lyric line on every target', () => {
  const ex = exerciseById('song~amazing-grace');
  assert.equal(ex.type, 'sequence'); assert.equal(ex.beatsPerBar, 3); assert.equal(ex.defaultBpm, 84);
  const t = targetsFor(ex, 60, 0);
  assert.equal(t.length, ex.sequence.length);
  assert.equal(t[0].beat, 3); assert.equal(t[0].time, 3);
  assert.equal(t[1].beat, 6); assert.equal(t[0].line, 0);
  assert.equal(lapBeats(ex), ex.sequence.reduce((a, s) => a + s.beats, 0));
  assert.equal(targetsFor(ex, 60, 0, 2).length, 2 * ex.sequence.length);
  assert.ok(ex.candidates.includes('G:maj') && ex.candidates.includes('E:m'));
  assert.equal(exerciseById('song~nope'), null);
});

test('mixed chords: custom practice ids, whole 4/4 bars, only checked chords', () => {
  for (const chords of [['G:maj', 'C:maj'], ['E:m', 'C:maj', 'G:maj'], ['A:m', 'F:maj', 'C:maj', 'G:maj']]) {
    for (const b of [2, 4, 8]) {
      const ex = mixExercise(chords, b);
      assert.equal(Number.isInteger(ex.bars), true);
      assert.deepEqual(exerciseById(ex.id), ex);
      const t = targetsFor(ex, 60, 0);
      assert.equal(t.length, chords.length * 2);
      assert.deepEqual(t.slice(0, chords.length).map((x) => x.chord), chords);
    }
  }
  assert.equal(exerciseById('mix~G:7~C:maj~4'), null, 'chords the check does not know are refused');
  assert.equal(exerciseById('mix~G:maj~4'), null, 'at least two chords');
  assert.equal(exerciseById('mix~G:maj~C:maj~3'), null);
  assert.deepEqual(candidatesFor(['G:maj', 'C:maj']).sort(), ['A:m', 'C:maj', 'D:maj', 'E:m', 'G:maj'].sort());
});

test('draw the chord: any correct shape counts; wrong notes or a wrong bass note do not', () => {
  for (const v of [...OPEN_VOICINGS, ...OPEN_EXTRA].filter((x) => Math.max(...x.frets) <= 4)) assert.equal(shapeMatches(v.frets, v.chord), true, `${v.chord} ${v.frets}`);
  assert.ok(DRAW_CHORDS.length >= 20);
  assert.equal(shapeMatches([0, 2, 2, 0, 0, 0], 'A:m'), false);
  assert.equal(shapeMatches([0, 3, 2, 0, 1, 0], 'C:maj'), false, 'low E under a C shape: the bass is not C');
  assert.equal(shapeMatches([-1, 3, 2, 0, 1, 3], 'C:maj'), true, 'another correct C (G on top)');
  assert.equal(shapeMatches([-1, -1, -1, -1, 1, 0], 'C:maj'), false, 'fewer than three strings');
  assert.equal(shapeMatches([-1, 3, 2, 0, 1, 7], 'C:maj'), false, 'off the grid');
  for (const c of DRAW_CHORDS) assert.equal(shapeMatches(exampleShape(c).frets, c), true);
});

test('learn: courses use checked chords and real songs; lesson ids unique', () => {
  const keys = new Set();
  for (const c of COURSES) {
    for (const l of c.lessons) {
      const k = lessonKey(c, l);
      assert.ok(!keys.has(k), k); keys.add(k);
      if (l.kind === 'chord') assert.ok(CHECKED_CHORDS.includes(l.chord), k);
      if (l.kind === 'change') { assert.ok(l.chords.every((x) => CHECKED_CHORDS.includes(x)), k); assert.ok(exerciseById(mixExercise(l.chords).id), k); }
      if (l.kind === 'song') assert.ok(exerciseById(`song~${l.song}`), k);
      assert.ok(['read', 'chord', 'change', 'song'].includes(l.kind), k);
    }
  }
  assert.equal(COURSES.length, 4);
});

test('progress: runs, minutes, this week, bests, quiz and course progress', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const practice = { ...DEFAULTS.ga_practice_v1, attempts: [
    { at: '2026-11-29T10:00:00Z', bpm: 60, durationS: 120, offsetsMs: [] },
    { at: '2026-11-10T10:00:00Z', bpm: 120, offsetsMs: new Array(8).fill(0) },
  ], best: { 'g-c': { score: 500, bpm: 60, at: 'x' }, 'song~saints': { score: 900, bpm: 100, at: 'y' } } };
  assert.equal(attemptSeconds(practice.attempts[1]), 16);
  const learn = { v: 1, done: { 'first-chords/tune': 'x', 'first-chords/em': 'y' } };
  const s = summariseProgress({ practice, quiz: DEFAULTS.ga_quiz_v1, learn }, now);
  assert.equal(s.runs, 2); assert.equal(s.runsThisWeek, 1); assert.equal(s.minutes, 2); assert.equal(s.minutesThisWeek, 2);
  assert.deepEqual(s.best.map((b) => b.id), ['song~saints', 'g-c']);
  assert.equal(s.courses[0].done, 2); assert.equal(s.lessonsDone, 2);
  assert.equal(s.lessonsTotal, COURSES.reduce((a, c) => a + c.lessons.length, 0));
});
