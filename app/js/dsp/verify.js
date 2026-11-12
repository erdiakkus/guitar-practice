// Is the expected chord the one that was played? Compares a strum's chroma with
// chord templates for the expected chord and the candidates it could be confused with.
import { chordPcs } from '../music/theory.js';

export const VERIFY = { minScore: 0.6, minMargin: 0.03 };

// Each chord note also feeds its own 3rd harmonic (a fifth up) and 5th harmonic
// (a major third up), as a real string does.
const PARTIALS = [[0, 1], [7, 0.33], [4, 0.2]];
const cache = new Map();

export function chordTemplate(id) {
  let t = cache.get(id);
  if (!t) {
    t = new Float64Array(12);
    for (const pc of chordPcs(id)) for (const [iv, w] of PARTIALS) t[(pc + iv) % 12] += w;
    let norm = 0;
    for (const v of t) norm += v * v;
    norm = Math.sqrt(norm);
    for (let i = 0; i < 12; i++) t[i] /= norm;
    cache.set(id, t);
  }
  return t;
}

export function cosine(a, b) {
  let s = 0;
  for (let i = 0; i < 12; i++) s += a[i] * b[i];
  return s;
}

/**
 * chromaVec: unit chroma of the strum. expected: chord id. candidates: chord ids
 * (the expected chord is added if missing).
 * Returns { pass, score, best, margin, scores }.
 */
export function verifyChord(chromaVec, expected, candidates, opts = {}) {
  const { minScore, minMargin } = { ...VERIFY, ...opts };
  const ids = candidates.includes(expected) ? candidates : [expected, ...candidates];
  const scores = ids.map((id) => ({ id, score: cosine(chromaVec, chordTemplate(id)) }))
    .sort((a, b) => b.score - a.score);
  const exp = scores.find((s) => s.id === expected);
  const rival = scores.find((s) => s.id !== expected);
  const margin = exp.score - (rival ? rival.score : 0);
  const pass = scores[0].id === expected && exp.score >= minScore && margin >= minMargin;
  return { pass, score: exp.score, best: scores[0].id, margin, scores };
}
