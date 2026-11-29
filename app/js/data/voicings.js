import { parseChordId } from '../music/theory.js';

// Curated open-position voicings. Strings low E (index 0) to high E (index 5).
// frets: -1 muted, 0 open; fingers: 0 none, 1 index .. 4 little.
// A test checks every voicing sounds exactly its chord's notes.
export const OPEN_VOICINGS = [
  { chord: 'C:maj', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barre: null, baseFret: 1 },
  { chord: 'G:maj', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], barre: null, baseFret: 1 },
  { chord: 'D:maj', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], barre: null, baseFret: 1 },
  { chord: 'A:maj', frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], barre: null, baseFret: 1 },
  { chord: 'E:maj', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], barre: null, baseFret: 1 },
  { chord: 'A:m', frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], barre: null, baseFret: 1 },
  { chord: 'E:m', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], barre: null, baseFret: 1 },
  { chord: 'D:m', frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], barre: null, baseFret: 1 },
  { chord: 'F:maj', frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 }, baseFret: 1 },
];

/** The nine chords used by the M0 evaluation, in recording order. */
export const M0_CHORDS = OPEN_VOICINGS.map((v) => v.chord);

// More open shapes for the chord library (S10). Same rules and same test as above.
export const OPEN_EXTRA = [
  { chord: 'A:7', frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], barre: null, baseFret: 1 },
  { chord: 'B:7', frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], barre: null, baseFret: 1 },
  { chord: 'D:7', frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], barre: null, baseFret: 1 },
  { chord: 'E:7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], barre: null, baseFret: 1 },
  { chord: 'G:7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], barre: null, baseFret: 1 },
  { chord: 'A:m7', frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], barre: null, baseFret: 1 },
  { chord: 'E:m7', frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], barre: null, baseFret: 1 },
  { chord: 'D:m7', frets: [-1, -1, 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], barre: { fret: 1, from: 4, to: 5 }, baseFret: 1 },
  { chord: 'C:maj7', frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], barre: null, baseFret: 1 },
  { chord: 'F:maj7', frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], barre: null, baseFret: 1 },
  { chord: 'A:maj7', frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], barre: null, baseFret: 1 },
  { chord: 'D:maj7', frets: [-1, -1, 0, 2, 2, 2], fingers: [0, 0, 0, 1, 1, 1], barre: { fret: 2, from: 3, to: 5 }, baseFret: 1 },
  { chord: 'D:sus2', frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], barre: null, baseFret: 1 },
  { chord: 'A:sus2', frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], barre: null, baseFret: 1 },
  { chord: 'D:sus4', frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], barre: null, baseFret: 1 },
  { chord: 'A:sus4', frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], barre: null, baseFret: 1 },
  { chord: 'E:sus4', frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], barre: null, baseFret: 1 },
  { chord: 'E:5', frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0], barre: null, baseFret: 1 },
  { chord: 'A:5', frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0], barre: null, baseFret: 1 },
  { chord: 'D:5', frets: [-1, -1, 0, 2, 3, -1], fingers: [0, 0, 0, 1, 3, 0], barre: null, baseFret: 1 },
  { chord: 'G:6', frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], barre: null, baseFret: 1 },
  { chord: 'E:9', frets: [0, 2, 0, 1, 0, 2], fingers: [0, 2, 0, 1, 0, 3], barre: null, baseFret: 1 },
  { chord: 'C:add9', frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], barre: null, baseFret: 1 },
  { chord: 'G:add9', frets: [3, 0, 0, 2, 0, 3], fingers: [2, 0, 0, 1, 0, 3], barre: null, baseFret: 1 },
  { chord: 'A:7sus4', frets: [-1, 0, 2, 0, 3, 0], fingers: [0, 0, 2, 0, 3, 0], barre: null, baseFret: 1 },
  { chord: 'A:m6', frets: [-1, 0, 2, 2, 1, 2], fingers: [0, 0, 2, 3, 1, 4], barre: null, baseFret: 1 },
];

// Movable shapes. rootString 0 = E shape (root on the 6th string), 1 = A shape (root on the
// 5th string). frets are offsets from the root fret r (null = muted); barre.off likewise.
const T = (quality, rootString, frets, fingers, barre = null) => ({ quality, rootString, frets, fingers, barre });
const FULL = { off: 0, from: 0, to: 5 };
const FROM_A = { off: 0, from: 1, to: 5 };
export const MOVABLE = [
  T('maj', 0, [0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1], FULL),
  T('m', 0, [0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1], FULL),
  T('7', 0, [0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], FULL),
  T('m7', 0, [0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1], FULL),
  T('maj7', 0, [0, null, 1, 1, 0, null], [2, 0, 3, 4, 1, 0]),
  T('sus4', 0, [0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1], FULL),
  T('5', 0, [0, 2, 2, null, null, null], [1, 3, 4, 0, 0, 0]),
  T('aug', 0, [0, null, 2, 1, 1, null], [1, 0, 4, 2, 3, 0]),
  T('6', 0, [0, null, -1, 1, 0, null], [2, 0, 1, 4, 3, 0]),
  T('9', 0, [0, null, 0, 1, 0, 2], [2, 0, 1, 3, 1, 4], { off: 0, from: 2, to: 4 }),
  T('maj', 1, [null, 0, 2, 2, 2, 0], [0, 1, 2, 3, 4, 1], FROM_A),
  T('m', 1, [null, 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1], FROM_A),
  T('7', 1, [null, 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1], FROM_A),
  T('maj7', 1, [null, 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1], FROM_A),
  T('m7', 1, [null, 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1], FROM_A),
  T('sus2', 1, [null, 0, 2, 2, 0, 0], [0, 1, 3, 4, 1, 1], FROM_A),
  T('sus4', 1, [null, 0, 2, 2, 3, 0], [0, 1, 2, 3, 4, 1], FROM_A),
  T('5', 1, [null, 0, 2, 2, null, null], [0, 1, 3, 4, 0, 0]),
  T('dim', 1, [null, 0, 1, 2, 1, null], [0, 1, 2, 4, 3, 0]),
  T('aug', 1, [null, 0, -1, -2, -2, null], [0, 4, 3, 1, 1, 0], { off: -2, from: 3, to: 4 }),
  T('6', 1, [null, 0, 2, 2, 2, 2], [0, 1, 3, 3, 3, 3], { off: 2, from: 2, to: 5 }),
  T('9', 1, [null, 0, -1, 0, 0, 0], [0, 2, 1, 3, 3, 3], { off: 0, from: 3, to: 5 }),
  T('add9', 1, [null, 0, 2, 4, 2, 0], [0, 1, 2, 4, 3, 1], FROM_A),
  T('7sus4', 0, [0, 2, 0, 2, 0, 0], [1, 3, 1, 4, 1, 1], FULL),
  T('7sus4', 1, [null, 0, 2, 0, 3, 0], [0, 1, 3, 1, 4, 1], FROM_A),
  T('dim7', 0, [0, null, -1, 0, -1, null], [2, 0, 1, 3, 1, 0]),
  T('dim7', 1, [null, 0, 1, -1, 1, null], [0, 2, 3, 1, 4, 0]),
  T('m7b5', 0, [0, null, 0, 0, -1, null], [2, 0, 3, 4, 1, 0]),
  T('m7b5', 1, [null, 0, 1, 0, 1, null], [0, 1, 3, 2, 4, 0]),
  T('m6', 0, [0, 2, 2, 0, 2, 0], [1, 2, 3, 1, 4, 1], FULL),
  T('m6', 1, [null, 0, 2, 2, 1, 2], [0, 1, 3, 3, 2, 4]),
];

const OPEN_PC = [4, 9]; // pitch class of the open 6th (E) and 5th (A) strings
const MAX_FRET = 17;
const ROWS = 5;         // frets shown on a diagram

/** Places a movable shape for root pitch class pc; null if it would run off the neck. */
function place(t, pc) {
  let r = (pc - OPEN_PC[t.rootString] + 12) % 12;
  const fretsAt = (root) => t.frets.map((o) => (o == null ? -1 : root + o));
  if (Math.min(...fretsAt(r).filter((f) => f >= 0)) < 1) r += 12; // open position is a curated shape
  const frets = fretsAt(r);
  const fretted = frets.filter((f) => f > 0);
  const lo = Math.min(...fretted), hi = Math.max(...fretted);
  if (hi > MAX_FRET) return null;
  return {
    frets,
    fingers: t.fingers,
    barre: t.barre && { fret: r + t.barre.off, from: t.barre.from, to: t.barre.to },
    baseFret: hi <= ROWS ? 1 : lo,
  };
}

/** All voicings of a chord id ('F#:m7'): curated open shapes first, then movable ones up the neck. */
export function voicingsFor(id) {
  const { pc, quality } = parseChordId(id);
  const open = [...OPEN_VOICINGS, ...OPEN_EXTRA].filter((v) => v.chord === id);
  const seen = new Set(open.map((v) => v.frets.join()));
  const moved = MOVABLE.filter((t) => t.quality === quality).map((t) => place(t, pc)).filter(Boolean)
    .filter((v) => !seen.has(v.frets.join()))
    .sort((a, b) => Math.min(...a.frets.filter((f) => f > 0)) - Math.min(...b.frets.filter((f) => f > 0)));
  return [...open, ...moved.map((v) => ({ chord: id, ...v }))];
}
