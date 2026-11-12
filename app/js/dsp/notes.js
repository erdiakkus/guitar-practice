// Note names, MIDI numbers, frequencies and cents. MIDI 69 = A4, 60 = C4.

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NATURAL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'C' -> 0, 'F#' -> 6, 'Bb' -> 10 */
export function pitchClass(name) {
  const m = /^([A-G])([#b]?)$/.exec(name);
  if (!m) throw new Error(`not a note name: ${name}`);
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (NATURAL[m[1]] + shift + 12) % 12;
}

/** 'E2' -> 40 */
export function parseNote(s) {
  const m = /^([A-G][#b]?)(-?\d+)$/.exec(s);
  if (!m) throw new Error(`not a note: ${s}`);
  return pitchClass(m[1]) + (Number(m[2]) + 1) * 12;
}

export const midiToHz = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);
export const noteToHz = (s, a4 = 440) => midiToHz(parseNote(s), a4);
export const centsBetween = (hz, refHz) => 1200 * Math.log2(hz / refHz);

/** Nearest note to hz, with the deviation in cents (negative = flat). */
export function hzToNote(hz, a4 = 440) {
  const exact = 69 + 12 * Math.log2(hz / a4);
  const midi = Math.round(exact);
  return {
    midi,
    name: NOTE_NAMES[((midi % 12) + 12) % 12],
    octave: Math.floor(midi / 12) - 1,
    cents: (exact - midi) * 100,
  };
}
