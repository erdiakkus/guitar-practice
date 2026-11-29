// Chord path progress (pure). A stage is passed when its song test reached at least one star, or
// was skipped; a stage is open when every stage before it is passed.
import { STAGES } from './data/path.js';

export const PASS_STARS = 1;

/** Passed stages from the stored document plus any test attempt that earned a star. */
export function passedStages(pathDoc, attempts) {
  const passed = { ...pathDoc.passed };
  for (const st of STAGES) {
    if (passed[st.id]) continue;
    const a = attempts.find((x) => x.exerciseId === `path~${st.id}` && x.stars >= PASS_STARS);
    if (a) passed[st.id] = { at: a.at, stars: a.stars };
  }
  return passed;
}

/** Index of the first stage not passed (STAGES.length when all are). */
export const currentIndex = (passed) => { const i = STAGES.findIndex((st) => !passed[st.id]); return i < 0 ? STAGES.length : i; };

export const isOpen = (index, passed) => index <= currentIndex(passed);
