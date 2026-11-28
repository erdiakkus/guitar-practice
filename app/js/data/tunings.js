// Six-string guitar tunings, strings low to high. Frequencies are derived from the note
// names, never typed. A test checks every string parses and every id is unique.
import { parseNote, NOTE_NAMES } from '../dsp/notes.js';
export const GROUPS = [
  ['standard', 'Standard'],
  ['drop', 'Drop'],
  ['open', 'Open'],
  ['alternate', 'Alternate'],
];

const t = (id, name, group, strings) => ({ id, name, group, strings: strings.split(' ') });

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

/** The tuning with this id (presets, then the user's custom ones), or standard tuning. */
export const tuningById = (id, custom = []) => TUNINGS.find((x) => x.id === id) || custom.find((x) => x.id === id) || TUNINGS[0];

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
