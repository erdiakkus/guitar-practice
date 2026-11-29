// Song sheets (pure): parses the text format in data/songs.js into sections and lines for the
// lyric sheet, and a chord sequence (chord, beats, line) for the play-along.
import { parseChordName } from './theory.js';

const MARK = /\[([^\]]+)\]/g;

/** '[G*2]' -> { name: 'G', bars: 2 }; '[F:2]' -> { name: 'F', beats: 2 }. */
function parseMark(inner) {
  const m = /^\s*([^*:\s]+)\s*(?:\*\s*(\d+)|:\s*(\d+))?\s*$/.exec(inner);
  if (!m) throw new Error(`bad chord mark [${inner}]`);
  const id = parseChordName(m[1]);
  if (!id) throw new Error(`unknown chord [${inner}]`);
  return { id, bars: m[2] ? Number(m[2]) : m[3] ? null : 1, beats: m[3] ? Number(m[3]) : null };
}

/**
 * Returns { sections: [{ name, lines: [{ index, segments: [{ chord, text }] }] }],
 *           sequence: [{ chord, beats, line }], chords: [ids in order of first use], beats }.
 * segments: chord is the id that starts at that text, or null for text before the first chord.
 */
export function parseSong(song) {
  const sections = [];
  const sequence = [];
  let line = 0;
  for (const raw of song.text.split('\n')) {
    const text = raw.trimEnd();
    if (!text.trim()) continue;
    if (text.startsWith('#')) { sections.push({ name: text.replace(/^#\s*/, ''), lines: [] }); continue; }
    if (!sections.length) sections.push({ name: '', lines: [] });
    const segments = [];
    let last = 0, chord = null, m;
    MARK.lastIndex = 0;
    while ((m = MARK.exec(text))) {
      if (m.index > last || chord) segments.push({ chord, text: text.slice(last, m.index) });
      const mark = parseMark(m[1]);
      chord = mark.id;
      sequence.push({ chord: mark.id, beats: mark.beats ?? mark.bars * song.meter, line });
      last = m.index + m[0].length;
    }
    segments.push({ chord, text: text.slice(last) });
    sections[sections.length - 1].lines.push({ index: line, segments: segments.filter((s) => s.chord || s.text) });
    line++;
  }
  const chords = [...new Set(sequence.map((s) => s.chord))];
  return { sections, sequence, chords, beats: sequence.reduce((a, s) => a + s.beats, 0) };
}
