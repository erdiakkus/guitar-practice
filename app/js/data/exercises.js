import { parseChordId, chordName } from '../music/theory.js';

// Practice exercises (our own). candidates: chords the verifier compares against, the
// exercise's chords plus the ones most easily confused with them.
export const EXERCISES = [
  {
    id: 'g-c',
    name: 'G to C',
    description: 'Strum once on each chord change. Four beats per chord.',
    chords: ['G:maj', 'C:maj'],
    candidates: ['G:maj', 'C:maj', 'E:m', 'A:m', 'D:maj'],
    beatsPerBar: 4,
    beatsPerChord: 4,
    bars: 8,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  },
  {
    id: 'em-c-g-d',
    name: 'Em, C, G, D',
    description: 'Four chords that turn up in many songs. Four beats per chord.',
    chords: ['E:m', 'C:maj', 'G:maj', 'D:maj'],
    candidates: ['E:m', 'C:maj', 'G:maj', 'D:maj', 'A:m'],
    beatsPerBar: 4,
    beatsPerChord: 4,
    bars: 8,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  },
  {
    id: 'a-d-e',
    name: 'A, D, E',
    description: 'Three major chords in A. Four beats per chord.',
    chords: ['A:maj', 'D:maj', 'E:maj'],
    candidates: ['A:maj', 'D:maj', 'E:maj', 'A:m', 'D:m', 'E:m'],
    beatsPerBar: 4,
    beatsPerChord: 4,
    bars: 12,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  },
  {
    id: 'am-f-c-g',
    name: 'Am, F, C, G',
    description: 'With the F barre chord. Four beats per chord.',
    chords: ['A:m', 'F:maj', 'C:maj', 'G:maj'],
    candidates: ['A:m', 'F:maj', 'C:maj', 'G:maj', 'D:m', 'E:m'],
    beatsPerBar: 4,
    beatsPerChord: 4,
    bars: 8,
    defaultBpm: 50,
    minBpm: 40,
    maxBpm: 120,
  },
];

// Single-note exercises: one note per beat, up and down. s: string index (0 = low E), f: fret.
const n = (note, s, f) => ({ note, s, f });
const UP_PENT = [n('E2', 0, 0), n('G2', 0, 3), n('A2', 1, 0), n('B2', 1, 2), n('D3', 2, 0), n('E3', 2, 2), n('G3', 3, 0), n('A3', 3, 2), n('B3', 4, 0), n('D4', 4, 3), n('E4', 5, 0), n('G4', 5, 3)];
const UP_C = [n('C3', 1, 3), n('D3', 2, 0), n('E3', 2, 2), n('F3', 2, 3), n('G3', 3, 0), n('A3', 3, 2), n('B3', 4, 0), n('C4', 4, 1)];
EXERCISES.push(
  {
    id: 'e-minor-pent',
    type: 'notes',
    name: 'E minor pentatonic',
    description: 'Single notes in open position, one per beat, up and back down.',
    notes: [...UP_PENT, ...[...UP_PENT].reverse()],
    beatsPerBar: 4,
    beatsPerNote: 1,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  },
  {
    id: 'c-major-scale',
    type: 'notes',
    name: 'C major scale',
    description: 'Single notes in open position, one per beat, up and back down.',
    notes: [...UP_C, ...[...UP_C].reverse()],
    beatsPerBar: 4,
    beatsPerNote: 1,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  },
);

// The nine chords the microphone chord check was built on, and the ones each is most easily
// confused with: a run is checked against its own chords plus these neighbours.
export const CHECKED_CHORDS = ['C:maj', 'G:maj', 'D:maj', 'A:maj', 'E:maj', 'A:m', 'E:m', 'D:m', 'F:maj'];
const NEIGHBOURS = {
  'C:maj': ['A:m', 'E:m'], 'G:maj': ['E:m', 'D:maj'], 'D:maj': ['D:m', 'A:maj'], 'A:maj': ['A:m', 'D:maj'],
  'E:maj': ['E:m', 'A:maj'], 'A:m': ['C:maj', 'A:maj'], 'E:m': ['G:maj', 'E:maj'], 'D:m': ['D:maj', 'F:maj'], 'F:maj': ['D:m', 'A:m'],
};
/** A chord's likely confusions: the table above, or else the major or minor chord on its root. */
const neighboursOf = (c) => {
  if (NEIGHBOURS[c]) return NEIGHBOURS[c];
  const { root } = parseChordId(c);
  return [`${root}:maj`, `${root}:m`].filter((x) => x !== c);
};
export const candidatesFor = (chords) => [...new Set(chords.flatMap((c) => [c, ...neighboursOf(c)]))];

const isChord = (id) => { try { parseChordId(id); return /^[A-G][#b]?:/.test(id); } catch { return false; } };

/**
 * A run of chosen chords (custom practice, lessons): id 'mix~G:maj~C:maj~4' (chords, beats per
 * chord). Each lap plays the chords twice round; the length is a whole number of 4/4 bars.
 */
export function mixExercise(chords, beatsPerChord = 4) {
  return {
    id: `mix~${chords.join('~')}~${beatsPerChord}`,
    name: chords.map(chordName).join(', '),
    description: 'Your own chord change practice.',
    chords,
    candidates: candidatesFor(chords),
    beatsPerBar: 4,
    beatsPerChord,
    bars: (chords.length * 2 * beatsPerChord) / 4,
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
  };
}

/**
 * Play along with a song (arranged or as written): its chord sequence as a practice run with a
 * melody for the backing band. id 'song~<song id>' or 'path~<stage id>'.
 */
export function songExercise(song, arranged, { id = `song~${song.id}`, name = song.title } = {}) {
  return {
    id,
    type: 'sequence',
    name,
    description: song.credit,
    songId: song.id,
    sequence: arranged.sequence,
    chords: arranged.chords,
    melody: arranged.melody,
    candidates: candidatesFor(arranged.chords),
    beatsPerBar: song.meter,
    defaultBpm: song.bpm,
    minBpm: 40,
    maxBpm: 160,
  };
}

const resolvers = [];
/** Lets other modules (songs) add id patterns without this module importing them. */
export const addExerciseResolver = (fn) => resolvers.push(fn);

export function exerciseById(id) {
  const fixed = EXERCISES.find((e) => e.id === id);
  if (fixed) return fixed;
  const mix = /^mix~(.+)~(2|4|8)$/.exec(id || '');
  if (mix) {
    const chords = mix[1].split('~');
    if (chords.length >= 2 && chords.length <= 4 && chords.every(isChord)) return mixExercise(chords, Number(mix[2]));
    return null;
  }
  for (const fn of resolvers) { const ex = fn(id); if (ex) return ex; }
  return null;
}
