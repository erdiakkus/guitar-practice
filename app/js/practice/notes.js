// Single-note check (pure): the pitch just after an onset must be the expected note.
import { detectPitch } from '../dsp/pitch.js';
import { hzToNote, parseNote } from '../dsp/notes.js';

// The analysis starts a little after the onset, past the pick noise, and covers 2048 samples.
export const NOTE_CHECK = { startMs: 30, n: 2048, minHz: 70, maxHz: 1200 };

/** Samples needed after an onset before its note can be read. */
export const noteNeed = (sr) => Math.round((NOTE_CHECK.startMs / 1000) * sr) + NOTE_CHECK.n;

/** MIDI note of the window that starts NOTE_CHECK.startMs into `samples` (taken at the onset), or null. */
export function noteAt(samples, sr) {
  const start = Math.round((NOTE_CHECK.startMs / 1000) * sr);
  if (start + NOTE_CHECK.n > samples.length) return null;
  const p = detectPitch(samples.subarray(start, start + NOTE_CHECK.n), sr, { minHz: NOTE_CHECK.minHz, maxHz: NOTE_CHECK.maxHz });
  return p ? hzToNote(p.hz).midi : null;
}

/** strum: { midi }; note: 'G3'. The nearest note must be the expected one. */
export const verifyNote = (strum, note) => ({ pass: strum.midi != null && strum.midi === parseNote(note) });
