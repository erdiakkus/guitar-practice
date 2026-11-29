// Practice scoring (pure). Formula from architecture.md: a target is a chord change at its
// beat; a strum within the window that the verifier accepts is a hit, graded by timing.

export const TIMING = { before: 150, after: 250, onTime: 40, good: 90 }; // ms
export const POINTS = { onTime: 100, good: 70, off: 40 };

/**
 * Chord-change targets after a one-bar count-in. t0: audio time of the first count-in beat.
 * laps: how many times the exercise runs back to back (loop mode adds laps as it goes).
 */
export function targetsFor(ex, bpm, t0, laps = 1) {
  const spb = 60 / bpm;
  if (ex.type === 'notes') {
    return Array.from({ length: ex.notes.length * laps }, (_, i) => {
      const beat = ex.beatsPerBar + i * ex.beatsPerNote;
      const pos = ex.notes[i % ex.notes.length];
      return { i, note: pos.note, pos, beat, beats: ex.beatsPerNote, time: t0 + beat * spb };
    });
  }
  if (ex.type === 'sequence') {
    // A song: chords of different lengths, each with the lyric line it belongs to.
    const out = [];
    let beat = ex.beatsPerBar;
    for (let lap = 0; lap < laps; lap++) {
      for (const s of ex.sequence) {
        out.push({ i: out.length, chord: s.chord, line: s.line, beat, beats: s.beats, time: t0 + beat * spb });
        beat += s.beats;
      }
    }
    return out;
  }
  const changes = ((ex.bars * ex.beatsPerBar) / ex.beatsPerChord) * laps;
  return Array.from({ length: changes }, (_, i) => ({
    i,
    chord: ex.chords[i % ex.chords.length],
    beat: ex.beatsPerBar + i * ex.beatsPerChord,
    beats: ex.beatsPerChord,
    time: t0 + (ex.beatsPerBar + i * ex.beatsPerChord) * spb,
  }));
}

/** Beats in one lap of an exercise (count-in not included). */
export const lapBeats = (ex) => (ex.type === 'notes' ? ex.notes.length * ex.beatsPerNote
  : ex.type === 'sequence' ? ex.sequence.reduce((a, s) => a + s.beats, 0) : ex.bars * ex.beatsPerBar);

// Streak and multiplier: every STREAK.every hits in a row add 1x, up to STREAK.max; a miss resets.
export const STREAK = { every: 4, max: 5 };
const multFor = (streak) => Math.min(STREAK.max, 1 + Math.floor(streak / STREAK.every));

/** Results in order with { mult, points } multiplied; the longest run of hits; the current streak and multiplier. */
export function withMultiplier(results) {
  let streak = 0, best = 0;
  const out = results.map((r) => {
    const mult = multFor(streak);
    const hit = r.status === 'hit';
    streak = hit ? streak + 1 : 0;
    best = Math.max(best, streak);
    return { ...r, mult, points: hit ? r.points * mult : 0 };
  });
  return { results: out, bestStreak: best, streak, mult: multFor(streak) };
}

// Adaptive tempo: a good run speeds the next one up, a poor one slows it down.
export const ADAPT = { up: 0.9, down: 0.6, step: 5 };
export function adaptTempo(bpm, accuracy, ex) {
  const next = accuracy >= ADAPT.up ? bpm + ADAPT.step : accuracy < ADAPT.down ? bpm - ADAPT.step : bpm;
  return Math.min(ex.maxBpm, Math.max(ex.minBpm, next));
}

/**
 * One part of an exercise to loop: chord i and the chord after it, back and forth, so each
 * lap is one change each way. Keeps the exercise id (attempts count for the exercise).
 */
export function sectionExercise(ex, i) {
  const a = ex.chords[i], b = ex.chords[(i + 1) % ex.chords.length];
  return { ...ex, chords: [a, b], bars: (2 * ex.beatsPerChord) / ex.beatsPerBar, section: i };
}

export function timingGrade(offsetMs) {
  const a = Math.abs(offsetMs);
  if (a <= TIMING.onTime) return { grade: 'on-time', points: POINTS.onTime };
  return { grade: offsetMs < 0 ? 'early' : 'late', points: a <= TIMING.good ? POINTS.good : POINTS.off };
}

/**
 * Judges one target. strums: [{ time }] (seconds, latency-corrected); used: Set of strum
 * indexes already taken; verify(strum, chord) -> { pass }.
 */
export function judgeTarget(target, strums, used, verify) {
  let best = -1, bestAbs = Infinity;
  strums.forEach((s, i) => {
    if (used.has(i)) return;
    const off = (s.time - target.time) * 1000;
    if (off >= -TIMING.before && off <= TIMING.after && Math.abs(off) < bestAbs) { best = i; bestAbs = Math.abs(off); }
  });
  if (best < 0) return { ...target, status: 'miss', offsetMs: null, grade: 'miss', points: 0 };
  used.add(best);
  const offsetMs = (strums[best].time - target.time) * 1000;
  if (!verify(strums[best], target.chord ?? target.note).pass) return { ...target, status: 'wrong', offsetMs, grade: 'wrong', points: 0 };
  return { ...target, status: 'hit', offsetMs, ...timingGrade(offsetMs) };
}

export function judge(targets, strums, verify) {
  const used = new Set();
  return targets.map((t) => judgeTarget(t, strums, used, verify));
}

export function summarise(results) {
  const hits = results.filter((r) => r.status === 'hit');
  const accuracy = results.length ? hits.length / results.length : 0;
  const goodShare = hits.length ? hits.filter((r) => Math.abs(r.offsetMs) <= TIMING.good).length / hits.length : 0;
  const stars = accuracy >= 0.95 && goodShare >= 0.7 ? 3 : accuracy >= 0.8 ? 2 : accuracy >= 0.6 ? 1 : 0;
  const split = {
    early: hits.filter((r) => r.grade === 'early').length,
    onTime: hits.filter((r) => r.grade === 'on-time').length,
    late: hits.filter((r) => r.grade === 'late').length,
    missed: results.length - hits.length,
  };
  const perChord = {}; // per chord, or per note in a note exercise
  for (const r of results) {
    const key = r.chord ?? r.note;
    perChord[key] ||= { hit: 0, miss: 0 };
    perChord[key][r.status === 'hit' ? 'hit' : 'miss']++;
  }
  const m = withMultiplier(results);
  return { score: m.results.reduce((s, r) => s + r.points, 0), accuracy, stars, split, perChord, bestStreak: m.bestStreak };
}
