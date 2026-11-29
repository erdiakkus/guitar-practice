// Song sheets (pure): parses the text format in data/songs.js into sections and lines for the
// lyric sheet, a chord sequence (chord, beats, line) for the play-along, and the melody as timed
// notes for the backing band. arrange() transposes a song and swaps or replaces chords, so one
// song can serve several chord-path tests.
import { parseChordName, parseChordId, ROOTS } from './theory.js';
import { parseNote } from '../dsp/notes.js';

const MARK = /\[([^\]]+)\]/g;

/** '[G*2]' -> { id, bars: 2 }; '[F:2]' -> { id, beats: 2 }. */
function parseMark(inner) {
  const m = /^\s*([^*:\s]+)\s*(?:\*\s*(\d+)|:\s*(\d+))?\s*$/.exec(inner);
  if (!m) throw new Error(`bad chord mark [${inner}]`);
  const id = parseChordName(m[1]);
  if (!id) throw new Error(`unknown chord [${inner}]`);
  return { id, bars: m[2] ? Number(m[2]) : m[3] ? null : 1, beats: m[3] ? Number(m[3]) : null };
}

/** 'G4 B4:.5 r:1 | D5:2' -> [{ midi, beats }] (midi null for a rest). */
export function parseMelody(text) {
  return text.replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean).map((tok) => {
    const m = /^(r|[A-G][#b]?-?\d)(?::(\d*\.?\d+))?$/.exec(tok);
    if (!m) throw new Error(`bad melody note ${tok}`);
    return { midi: m[1] === 'r' ? null : parseNote(m[1]), beats: m[2] ? Number(m[2]) : 1 };
  });
}

const sum = (xs) => xs.reduce((a, x) => a + x.beats, 0);

/**
 * Returns { sections: [{ name, lines: [{ index, segments: [{ chord, text }] }] }],
 *           sequence: [{ chord, beats, line }], chords: [ids in order of first use], beats,
 *           melody: [{ beat, midi, beats }] (beat 0 = first bar; the pickup is negative) }.
 * Throws when a melody line does not fill exactly its chords' beats.
 */
export function parseSong(song) {
  const sections = [];
  const sequence = [];
  const lineMelody = [];
  const lineBeats = [];
  let line = 0;
  for (const raw of song.text.split('\n')) {
    const text = raw.trimEnd();
    if (!text.trim()) continue;
    if (text.startsWith('#')) { sections.push({ name: text.replace(/^#\s*/, ''), lines: [] }); continue; }
    if (text.startsWith('~')) {
      if (!line) throw new Error('melody before any lyric line');
      const body = text.slice(1).trim();
      const ref = /^@(\d+)$/.exec(body);
      if (ref && !lineMelody[Number(ref[1])]) throw new Error(`melody @${ref[1]} refers to a line without melody`);
      lineMelody[line - 1] = ref ? lineMelody[Number(ref[1])] : parseMelody(body);
      continue;
    }
    if (!sections.length) sections.push({ name: '', lines: [] });
    const segments = [];
    let last = 0, chord = null, m, beats = 0;
    MARK.lastIndex = 0;
    while ((m = MARK.exec(text))) {
      if (m.index > last || chord) segments.push({ chord, text: text.slice(last, m.index) });
      const mark = parseMark(m[1]);
      chord = mark.id;
      const b = mark.beats ?? mark.bars * song.meter;
      sequence.push({ chord: mark.id, beats: b, line });
      beats += b;
      last = m.index + m[0].length;
    }
    segments.push({ chord, text: text.slice(last) });
    sections[sections.length - 1].lines.push({ index: line, segments: segments.filter((s) => s.chord || s.text) });
    lineBeats[line] = beats;
    line++;
  }
  // Melody: every line that has one must fill its chords' beats exactly.
  const melody = [];
  let at = 0;
  if (song.pickup) {
    const p = parseMelody(song.pickup);
    let b = -sum(p);
    for (const n of p) { if (n.midi != null) melody.push({ beat: b, midi: n.midi, beats: n.beats }); b += n.beats; }
  }
  for (let i = 0; i < line; i++) {
    const notes = lineMelody[i];
    if (notes) {
      const got = sum(notes);
      if (Math.abs(got - lineBeats[i]) > 1e-9) throw new Error(`${song.id || 'song'} line ${i}: melody has ${got} beats, chords ${lineBeats[i]}`);
      let b = at;
      for (const n of notes) { if (n.midi != null) melody.push({ beat: b, midi: n.midi, beats: n.beats }); b += n.beats; }
    }
    at += lineBeats[i];
  }
  const chords = [...new Set(sequence.map((s) => s.chord))];
  return { sections, sequence, chords, beats: at, melody };
}

/** Moves a chord id by semitones, spelled like the root row: 'G:maj' +2 -> 'A:maj'. */
export function transposeChord(id, shift) {
  const { pc, quality } = parseChordId(id);
  return `${ROOTS[(((pc + shift) % 12) + 12) % 12]}:${quality}`;
}

/**
 * An arrangement of a parsed song: shift (semitones) moves chords and melody; subs swaps every
 * chord of one kind after the shift ({ 'E:maj': 'E:7' }); at replaces single chords by position
 * in the chord sequence ([{ index, from, to }]; from must match, as a guard against typos).
 */
export function arrange(parsed, { shift = 0, subs = {}, at = [] } = {}) {
  const map = (id) => { const t = transposeChord(id, shift); return subs[t] || t; };
  const sequence = parsed.sequence.map((s) => ({ ...s, chord: map(s.chord) }));
  for (const r of at) {
    if (!sequence[r.index] || sequence[r.index].chord !== r.from) throw new Error(`replace at ${r.index}: expected ${r.from}, found ${sequence[r.index] && sequence[r.index].chord}`);
    sequence[r.index] = { ...sequence[r.index], chord: r.to };
  }
  // Lyric sheet: the k-th chord segment takes the k-th chord of the arranged sequence.
  let k = 0;
  const sections = parsed.sections.map((sec) => ({
    ...sec,
    lines: sec.lines.map((l) => ({ ...l, segments: l.segments.map((g) => (g.chord ? { ...g, chord: sequence[k++].chord } : g)) })),
  }));
  return {
    sections,
    sequence,
    chords: [...new Set(sequence.map((s) => s.chord))],
    beats: parsed.beats,
    melody: parsed.melody.map((n) => ({ ...n, midi: n.midi + shift })),
  };
}
