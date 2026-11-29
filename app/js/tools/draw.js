// Draw the chord (pure): a drawn shape is right when its sounding notes are exactly the chord's
// notes and its lowest note is the root, so any correct fingering counts, not one stored shape.
import { chordPcs, voicingMidi } from '../music/theory.js';
import { OPEN_VOICINGS, OPEN_EXTRA } from '../data/voicings.js';

export const DRAW_FRETS = 4; // rows on the drawing grid

/** Chords with a shape inside the first four frets: the ones that can be drawn on the grid. */
export const DRAW_CHORDS = [...new Set([...OPEN_VOICINGS, ...OPEN_EXTRA].filter((v) => Math.max(...v.frets) <= DRAW_FRETS).map((v) => v.chord))];

/** frets: six values, -1 muted, 0 open, 1..4. */
export function shapeMatches(frets, chordId) {
  if (frets.length !== 6 || frets.some((f) => f < -1 || f > DRAW_FRETS)) return false;
  const notes = voicingMidi(frets);
  if (notes.length < 3) return false;
  const want = chordPcs(chordId);
  const have = new Set(notes.map((m) => m % 12));
  return have.size === new Set(want).size && want.every((pc) => have.has(pc)) && notes[0] % 12 === want[0];
}

/** A correct shape to show after a wrong answer. */
export const exampleShape = (chordId) => [...OPEN_VOICINGS, ...OPEN_EXTRA].find((v) => v.chord === chordId);
