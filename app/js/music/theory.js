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
};

/** Display order of the qualities (object keys that look like numbers would sort first). */
export const QUALITY_ORDER = ['maj', 'm', '7', 'maj7', 'm7', 'sus2', 'sus4', '5', 'dim', 'aug', '6', '9'];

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
