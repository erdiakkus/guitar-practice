// Registers song runs (kept apart so exercises.js does not load every song):
// 'song~<song id>' plays a song as written; 'path~<stage id>' plays a chord-path stage's test.
import { SONGS, songById } from './songs.js';
import { STAGES, stageById } from './path.js';
import { parseSong, arrange } from '../music/songsheet.js';
import { chordName } from '../music/theory.js';
import { addExerciseResolver, songExercise } from './exercises.js';

const parsed = new Map();
export function songSheet(song) {
  if (!parsed.has(song.id)) parsed.set(song.id, parseSong(song));
  return parsed.get(song.id);
}

/** A stage's test song, arranged for that stage. */
export function stageArrangement(stage) {
  const song = songById(stage.test.song);
  return { song, arranged: arrange(songSheet(song), stage.test) };
}

export const stageExercise = (stage) => {
  const { song, arranged } = stageArrangement(stage);
  return songExercise(song, arranged, { id: `path~${stage.id}`, name: `${chordName(stage.chord)} test: ${song.title}` });
};

addExerciseResolver((id) => {
  const m = /^(song|path)~(.+)$/.exec(id || '');
  if (!m) return null;
  if (m[1] === 'song') { const song = songById(m[2]); return song ? songExercise(song, songSheet(song)) : null; }
  const stage = stageById(m[2]);
  return stage ? stageExercise(stage) : null;
});

export { SONGS, songById, STAGES };
