// Six-string guitar tunings, strings low to high. Frequencies are derived from the note
// names, never typed. A test checks every string parses and every id is unique.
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

/** The tuning with this id, or standard tuning for an unknown id. */
export const tuningById = (id) => TUNINGS.find((x) => x.id === id) || TUNINGS[0];

/** 'Eb2' -> 'Eb' */
export const letter = (note) => note.replace(/-?\d+$/, '');
