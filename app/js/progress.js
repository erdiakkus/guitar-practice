// Progress summary (pure): what the Progress screen shows, from the stored documents.
import { LEVELS, STAGES } from './data/path.js';

const DAY = 86400000;

/** Seconds one attempt took: stored on new attempts, estimated from its changes on older ones. */
export const attemptSeconds = (a) => a.durationS ?? ((a.offsetsMs ? a.offsetsMs.length : 0) * 4 * 60) / (a.bpm || 60);

/** passed: chord-path stages passed (see path-progress.js). */
export function summariseProgress({ practice, quiz, passed }, now = Date.now()) {
  const attempts = practice.attempts || [];
  const week = attempts.filter((a) => now - Date.parse(a.at) < 7 * DAY);
  const levels = LEVELS.map(([id, title]) => {
    const stages = STAGES.filter((s) => s.level === id);
    return { id, title, done: stages.filter((s) => passed[s.id]).length, total: stages.length };
  });
  return {
    runs: attempts.length,
    minutes: Math.round(attempts.reduce((s, a) => s + attemptSeconds(a), 0) / 60),
    runsThisWeek: week.length,
    minutesThisWeek: Math.round(week.reduce((s, a) => s + attemptSeconds(a), 0) / 60),
    best: Object.entries(practice.best || {}).map(([id, b]) => ({ id, ...b })).sort((x, y) => y.score - x.score),
    quiz: { ...quiz.bestStreak },
    levels,
    stagesDone: levels.reduce((s, l) => s + l.done, 0),
    stagesTotal: STAGES.length,
  };
}
