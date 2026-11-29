// Registers 'song~<id>' practice runs (kept apart so exercises.js does not load every song).
import { SONGS, songById } from './songs.js';
import { parseSong } from '../music/songsheet.js';
import { addExerciseResolver, songExercise } from './exercises.js';

const parsed = new Map();
export function songSheet(song) {
  if (!parsed.has(song.id)) parsed.set(song.id, parseSong(song));
  return parsed.get(song.id);
}

addExerciseResolver((id) => {
  const m = /^song~(.+)$/.exec(id || '');
  const song = m && songById(m[1]);
  return song ? songExercise(song, songSheet(song)) : null;
});

export { SONGS, songById };
