// Progress summary (pure): what the Progress screen shows, from the stored documents.
import { COURSES, lessonKey } from './data/learn.js';

const DAY = 86400000;

/** Seconds one attempt took: stored on new attempts, estimated from its changes on older ones. */
export const attemptSeconds = (a) => a.durationS ?? ((a.offsetsMs ? a.offsetsMs.length : 0) * 4 * 60) / (a.bpm || 60);

export function summariseProgress({ practice, quiz, learn }, now = Date.now()) {
  const attempts = practice.attempts || [];
  const week = attempts.filter((a) => now - Date.parse(a.at) < 7 * DAY);
  const courses = COURSES.map((c) => ({ id: c.id, title: c.title, done: c.lessons.filter((l) => learn.done[lessonKey(c, l)]).length, total: c.lessons.length }));
  return {
    runs: attempts.length,
    minutes: Math.round(attempts.reduce((s, a) => s + attemptSeconds(a), 0) / 60),
    runsThisWeek: week.length,
    minutesThisWeek: Math.round(week.reduce((s, a) => s + attemptSeconds(a), 0) / 60),
    best: Object.entries(practice.best || {}).map(([id, b]) => ({ id, ...b })).sort((x, y) => y.score - x.score),
    quiz: { ...quiz.bestStreak },
    courses,
    lessonsDone: courses.reduce((s, c) => s + c.done, 0),
    lessonsTotal: courses.reduce((s, c) => s + c.total, 0),
  };
}
