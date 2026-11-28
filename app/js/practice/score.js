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
  const changes = ((ex.bars * ex.beatsPerBar) / ex.beatsPerChord) * laps;
  return Array.from({ length: changes }, (_, i) => ({
    i,
    chord: ex.chords[i % ex.chords.length],
    beat: ex.beatsPerBar + i * ex.beatsPerChord,
    time: t0 + (ex.beatsPerBar + i * ex.beatsPerChord) * spb,
  }));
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
  if (!verify(strums[best], target.chord).pass) return { ...target, status: 'wrong', offsetMs, grade: 'wrong', points: 0 };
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
  const perChord = {};
  for (const r of results) {
    perChord[r.chord] ||= { hit: 0, miss: 0 };
    perChord[r.chord][r.status === 'hit' ? 'hit' : 'miss']++;
  }
  return { score: results.reduce((s, r) => s + r.points, 0), accuracy, stars, split, perChord };
}
