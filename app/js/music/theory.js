// Chords as ids 'C:maj', 'A:m', 'G:7'. M0 subset of qualities; grows in M2.
import { pitchClass, parseNote } from '../dsp/notes.js';

export const QUALITIES = {
  maj: { label: '', intervals: [0, 4, 7] },
  m: { label: 'm', intervals: [0, 3, 7] },
  7: { label: '7', intervals: [0, 4, 7, 10] },
};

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

/** MIDI notes sounded by a voicing (muted strings left out), low string first. */
export function voicingMidi(frets, tuning = STANDARD_TUNING) {
  return frets.flatMap((f, s) => (f < 0 ? [] : [parseNote(tuning[s]) + f]));
}
