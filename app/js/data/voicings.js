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
