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

export const exerciseById = (id) => EXERCISES.find((e) => e.id === id) || null;
