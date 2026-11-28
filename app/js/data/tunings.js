// Tunings per instrument, strings from the lowest (or, on a 12-string, course by course with the
// thicker string first). Frequencies are derived from the note names, never typed. Tests check
// every string parses, lies in its instrument's range, and every id is unique.
// TUNINGS: six-string guitar presets; OTHER_TUNINGS: the other instruments.
import { parseNote, NOTE_NAMES } from '../dsp/notes.js';
export const GROUPS = [
  ['standard', 'Standard'],
  ['drop', 'Drop'],
  ['open', 'Open'],
  ['alternate', 'Alternate'],
];

const t = (id, name, group, strings, instrumentId = 'guitar6') => ({ id, name, group, instrumentId, strings: strings.split(' ') });

// pitch: how the tuner listens. decimate 2 halves the sample rate first, so a 2048-sample
// window covers 85 ms, enough for the 31 Hz low B of a 5-string bass.
export const INSTRUMENTS = [
  { id: 'guitar6', name: 'Guitar', short: '', low: 'B1', high: 'G4', pitch: { decimate: 1, minHz: 55, maxHz: 1200 } },
  { id: 'guitar7', name: '7-string guitar', short: '7-string', low: 'G#1', high: 'G4', pitch: { decimate: 1, minHz: 48, maxHz: 1200 } },
  { id: 'guitar12', name: '12-string guitar', short: '12-string', low: 'B1', high: 'G4', pitch: { decimate: 1, minHz: 55, maxHz: 1200 } },
  { id: 'bass4', name: 'Bass', short: 'Bass', low: 'B0', high: 'C3', pitch: { decimate: 2, minHz: 28, maxHz: 500 } },
  { id: 'bass5', name: '5-string bass', short: '5-string bass', low: 'A0', high: 'C3', pitch: { decimate: 2, minHz: 26, maxHz: 500 } },
  { id: 'ukulele', name: 'Ukulele', short: 'Ukulele', low: 'C3', high: 'C5', pitch: { decimate: 1, minHz: 120, maxHz: 1200 } },
];
export const instrumentById = (id) => INSTRUMENTS.find((i) => i.id === id) || INSTRUMENTS[0];

export const TUNINGS = [
  t('standard', 'Standard', 'standard', 'E2 A2 D3 G3 B3 E4'),
  t('half-down', 'Half step down', 'standard', 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4'),
  t('full-down', 'Full step down', 'standard', 'D2 G2 C3 F3 A3 D4'),
  t('drop-d', 'Drop D', 'drop', 'D2 A2 D3 G3 B3 E4'),
  t('drop-db', 'Drop C#', 'drop', 'Db2 Ab2 Db3 Gb3 Bb3 Eb4'),
  t('drop-c', 'Drop C', 'drop', 'C2 G2 C3 F3 A3 D4'),
  t('double-drop-d', 'Double drop D', 'drop', 'D2 A2 D3 G3 B3 D4'),
  t('open-g', 'Open G', 'open', 'D2 G2 D3 G3 B3 D4'),
  t('open-d', 'Open D', 'open', 'D2 A2 D3 F#3 A3 D4'),
  t('open-e', 'Open E', 'open', 'E2 B2 E3 G#3 B3 E4'),
  t('open-a', 'Open A', 'open', 'E2 A2 E3 A3 C#4 E4'),
  t('open-c', 'Open C', 'open', 'C2 G2 C3 G3 C4 E4'),
  t('open-dm', 'Open D minor', 'open', 'D2 A2 D3 F3 A3 D4'),
  t('dadgad', 'DADGAD', 'alternate', 'D2 A2 D3 G3 A3 D4'),
  t('all-fourths', 'All fourths', 'alternate', 'E2 A2 D3 G3 C4 F4'),
  t('c6', 'C6', 'alternate', 'C2 A2 C3 G3 C4 E4'),
];

export const OTHER_TUNINGS = [
  t('g7-standard', 'Standard', 'standard', 'B1 E2 A2 D3 G3 B3 E4', 'guitar7'),
  t('g7-drop-a', 'Drop A', 'drop', 'A1 E2 A2 D3 G3 B3 E4', 'guitar7'),
  t('g12-standard', 'Standard', 'standard', 'E2 E3 A2 A3 D3 D4 G3 G4 B3 B3 E4 E4', 'guitar12'),
  t('g12-half-down', 'Half step down', 'standard', 'Eb2 Eb3 Ab2 Ab3 Db3 Db4 Gb3 Gb4 Bb3 Bb3 Eb4 Eb4', 'guitar12'),
  t('b4-standard', 'Standard', 'standard', 'E1 A1 D2 G2', 'bass4'),
  t('b4-drop-d', 'Drop D', 'drop', 'D1 A1 D2 G2', 'bass4'),
  t('b5-standard', 'Standard', 'standard', 'B0 E1 A1 D2 G2', 'bass5'),
  t('uke-standard', 'Standard (high G)', 'standard', 'G4 C4 E4 A4', 'ukulele'),
  t('uke-low-g', 'Low G', 'standard', 'G3 C4 E4 A4', 'ukulele'),
  t('uke-d', 'D tuning', 'alternate', 'A4 D4 F#4 B4', 'ukulele'),
  t('uke-baritone', 'Baritone', 'alternate', 'D3 G3 B3 E4', 'ukulele'),
];
export const ALL_TUNINGS = [...TUNINGS, ...OTHER_TUNINGS];

/** Presets of one instrument. */
export const tuningsFor = (instrumentId) => ALL_TUNINGS.filter((x) => x.instrumentId === instrumentId);

/** The tuning with this id (presets, then the user's custom ones), or standard guitar tuning. */
export const tuningById = (id, custom = []) => ALL_TUNINGS.find((x) => x.id === id) || custom.find((x) => x.id === id) || TUNINGS[0];

// Custom tunings: one note per string, each between B1 and E5.
export const CUSTOM_LOW = 'B1';
export const CUSTOM_HIGH = 'E5';
export const MAX_NAME = 30;

/** Every note a custom string may use, low to high, e.g. ['B1', 'C2', 'C#2', ...]. */
export function customNotes() {
  const out = [];
  for (let m = parseNote(CUSTOM_LOW); m <= parseNote(CUSTOM_HIGH); m++) out.push(`${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`);
  return out;
}

/**
 * Checks a custom tuning { id?, name, strings } against the ones already saved.
 * Returns { ok, name: message | null, strings: [index of each bad string] }.
 */
export function checkCustomTuning(t, saved = []) {
  const name = typeof t.name === 'string' ? t.name.trim() : '';
  const lower = name.toLowerCase();
  let nameError = null;
  if (!name) nameError = 'Give the tuning a name.';
  else if (name.length > MAX_NAME) nameError = `Use ${MAX_NAME} characters or fewer.`;
  else if ([...TUNINGS, ...saved.filter((x) => x.id !== t.id)].some((x) => x.name.toLowerCase() === lower)) nameError = 'A tuning with this name already exists.';
  const lo = parseNote(CUSTOM_LOW), hi = parseNote(CUSTOM_HIGH);
  const strings = Array.isArray(t.strings) && t.strings.length === 6 ? t.strings : [];
  const bad = [];
  for (let i = 0; i < 6; i++) {
    let m = null;
    try { m = parseNote(strings[i]); } catch { m = null; }
    if (m == null || m < lo || m > hi) bad.push(i);
  }
  return { ok: !nameError && !bad.length, name: nameError, strings: bad };
}

/** 'Eb2' -> 'Eb' */
export const letter = (note) => note.replace(/-?\d+$/, '');
