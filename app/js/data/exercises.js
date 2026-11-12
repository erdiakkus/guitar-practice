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
];

export const exerciseById = (id) => EXERCISES.find((e) => e.id === id) || null;
