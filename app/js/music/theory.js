// Chords as ids 'C:maj', 'A:m', 'G:7'.
import { pitchClass, parseNote } from '../dsp/notes.js';

// label: suffix after the root; chip: text on the S09 quality chip; long: spoken name.
export const QUALITIES = {
  maj: { label: '', chip: 'Major', long: 'major', intervals: [0, 4, 7] },
  m: { label: 'm', chip: 'Minor', long: 'minor', intervals: [0, 3, 7] },
  7: { label: '7', chip: '7', long: 'seventh', intervals: [0, 4, 7, 10] },
  maj7: { label: 'maj7', chip: 'maj7', long: 'major seventh', intervals: [0, 4, 7, 11] },
  m7: { label: 'm7', chip: 'm7', long: 'minor seventh', intervals: [0, 3, 7, 10] },
  sus2: { label: 'sus2', chip: 'sus2', long: 'suspended second', intervals: [0, 2, 7] },
  sus4: { label: 'sus4', chip: 'sus4', long: 'suspended fourth', intervals: [0, 5, 7] },
  5: { label: '5', chip: '5', long: 'power chord', intervals: [0, 7] },
  dim: { label: 'dim', chip: 'dim', long: 'diminished', intervals: [0, 3, 6] },
  aug: { label: 'aug', chip: 'aug', long: 'augmented', intervals: [0, 4, 8] },
  6: { label: '6', chip: '6', long: 'sixth', intervals: [0, 4, 7, 9] },
  9: { label: '9', chip: '9', long: 'ninth', intervals: [0, 4, 7, 10, 14] },
  add9: { label: 'add9', chip: 'add9', long: 'add nine', intervals: [0, 4, 7, 14] },
  '7sus4': { label: '7sus4', chip: '7sus4', long: 'seventh suspended fourth', intervals: [0, 5, 7, 10] },
  dim7: { label: 'dim7', chip: 'dim7', long: 'diminished seventh', intervals: [0, 3, 6, 9] },
  m7b5: { label: 'm7b5', chip: 'm7b5', long: 'half-diminished', intervals: [0, 3, 6, 10] },
  m6: { label: 'm6', chip: 'm6', long: 'minor sixth', intervals: [0, 3, 7, 9] },
};

/** Display order of the qualities (object keys that look like numbers would sort first). */
export const QUALITY_ORDER = ['maj', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', '5', 'dim', 'aug', '6', '9', 'add9', '7sus4', 'dim7', 'm7b5', 'm6'];

/** The 12 roots as shown on S09: sharps, with flat names where they are the usual spelling. */
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export const STANDARD_TUNING = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

export function parseChordId(id) {
  const [root, quality] = id.split(':');
  if (!QUALITIES[quality]) throw new Error(`unknown chord quality in ${id}`);
  return { root, quality, pc: pitchClass(root) };
}

/** Pitch classes of the chord, root first. */
export function chordPcs(id) {
  const { pc, quality } = parseChordId(id);
  return QUALITIES[quality].intervals.map((i) => (pc + i) % 12);
}

/** 'A:m' -> 'Am' */
export function chordName(id) {
  const { root, quality } = parseChordId(id);
  return root + QUALITIES[quality].label;
}

/** 'A:m' -> 'A minor' */
export function chordLongName(id) {
  const { root, quality } = parseChordId(id);
  return `${root} ${QUALITIES[quality].long}`;
}

/** MIDI notes sounded by a voicing (muted strings left out), low string first. */
export function voicingMidi(frets, tuning = STANDARD_TUNING) {
  return frets.flatMap((f, s) => (f < 0 ? [] : [parseNote(tuning[s]) + f]));
}

// Typed chord names (S09 search). Roots map to the root row's spelling; suffixes have the
// usual aliases. Case matters only where it carries meaning (M7 is maj7, m7 is minor seventh).
const ROOT_SPELLING = { C: 'C', 'C#': 'C#', Db: 'C#', D: 'D', 'D#': 'Eb', Eb: 'Eb', E: 'E', Fb: 'E', 'E#': 'F', F: 'F', 'F#': 'F#', Gb: 'F#', G: 'G', 'G#': 'Ab', Ab: 'Ab', A: 'A', 'A#': 'Bb', Bb: 'Bb', B: 'B', Cb: 'B', 'B#': 'C' };
const SUFFIX = {
  '': 'maj', maj: 'maj', M: 'maj', major: 'maj',
  m: 'm', min: 'm', '-': 'm', minor: 'm',
  7: '7', dom7: '7',
  maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', ma7: 'maj7',
  m7: 'm7', min7: 'm7', '-7': 'm7',
  sus2: 'sus2', sus4: 'sus4', sus: 'sus4',
  5: '5',
  dim: 'dim', '°': 'dim', o: 'dim',
  aug: 'aug', '+': 'aug',
  6: '6', 9: '9',
  add9: 'add9', '7sus4': '7sus4', dim7: 'dim7', '°7': 'dim7', o7: 'dim7', m7b5: 'm7b5', 'm7-5': 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', m6: 'm6', min6: 'm6'
};

/** 'F#m7' -> 'F#:m7', 'Db' -> 'C#:maj', 'bbmaj7' -> 'Bb:maj7'; null when it is not a chord this app knows. */
export function parseChordName(text) {
  const m = /^\s*([A-Ga-g])([#♯b♭]?)\s*(.*?)\s*$/.exec(String(text));
  if (!m) return null;
  const acc = m[2] === '♯' ? '#' : m[2] === '♭' ? 'b' : m[2];
  const root = ROOT_SPELLING[m[1].toUpperCase() + acc];
  const raw = m[3].replace(/\s+/g, '');
  const quality = Object.hasOwn(SUFFIX, raw) ? SUFFIX[raw] : Object.hasOwn(SUFFIX, raw.toLowerCase()) ? SUFFIX[raw.toLowerCase()] : null;
  return root && quality ? `${root}:${quality}` : null;
}
