// Chord quiz (pure): chord sets and questions. Each chord is shown or played with its
// first voicing from the catalogue.
import { voicingsFor } from '../data/voicings.js';

const OPEN_MAJOR = ['C:maj', 'D:maj', 'E:maj', 'G:maj', 'A:maj'];
const OPEN_MINOR = ['A:m', 'D:m', 'E:m'];
const SETS = [
  ['open-major', 'Open major', OPEN_MAJOR],
  ['open-minor', 'Open minor', OPEN_MINOR],
  ['open-major-minor', 'Open major and minor', [...OPEN_MAJOR, ...OPEN_MINOR]],
  ['power', 'Power chords', ['E:5', 'A:5', 'D:5', 'G:5', 'C:5', 'F:5']],
  ['sevenths', 'Sevenths', ['A:7', 'B:7', 'D:7', 'E:7', 'G:7', 'A:m7', 'E:m7', 'D:m7', 'C:maj7', 'F:maj7']],
  ['sus', 'Sus chords', ['D:sus2', 'A:sus2', 'D:sus4', 'A:sus4', 'E:sus4']],
  ['barre', 'Barre chords', ['F:maj', 'B:m', 'F#:m', 'Bb:maj', 'C#:m', 'G:m']],
];
export const CHORD_SETS = [
  ...SETS.map(([id, name, chords]) => ({ id, name, chords })),
  { id: 'mixed', name: 'Mixed', chords: [...new Set(SETS.filter(([id]) => id !== 'open-major-minor').flatMap(([, , c]) => c))] },
];
export const MODES = { shape: 'Name the shape', ear: 'Name by ear' };
export const OPTIONS = 4;

export const setById = (id) => CHORD_SETS.find((s) => s.id === id) || CHORD_SETS.find((s) => s.id === 'open-major-minor');
export const quizVoicing = (chord) => voicingsFor(chord)[0];

/** rng: () => [0, 1). Picks a chord other than `prev`, plus up to three others from the set, shuffled. */
export function makeQuestion(set, rng, prev = null) {
  const pool = set.chords.filter((c) => c !== prev);
  const chord = pool[Math.floor(rng() * pool.length)];
  const others = set.chords.filter((c) => c !== chord);
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const options = [chord, ...others.slice(0, OPTIONS - 1)];
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
  return { chord, options };
}
