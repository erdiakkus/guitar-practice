// The chord path: one chord per stage, in the usual learning order, each finished by a song test
// that uses only chords learned so far and contains the new one (checked by a test).
// test: a song from data/songs.js and how it is arranged for this stage (see music/songsheet.js
// arrange: shift in semitones, subs swap chords after the shift, at replaces single chords).
export const LEVELS = [
  ['open', 'Open chords'],
  ['sevenths', 'Seventh chords'],
  ['f', 'The F chord'],
  ['barre', 'First barre chords'],
  ['colour', 'Colour chords'],
  ['more', 'More chord types'],
];

const s = (id, chord, level, tip, song, arr = {}) => ({ id, chord, level, tip, test: { song, ...arr } });

export const STAGES = [
  s('em', 'E:m', 'open', 'Two fingers on the second fret of the A and D strings. Strum all six strings.', 'are-you-sleeping'),
  s('am', 'A:m', 'open', 'The E minor shape moves one string over, plus your first finger on the B string. Leave the low E out.', 'drunken-sailor', { subs: { 'G:maj': 'E:m' } }),
  s('d', 'D:maj', 'open', 'A small triangle on the top three strings. Strum only the four highest strings.', 'drunken-sailor', { shift: 7 }),
  s('a', 'A:maj', 'open', 'Three fingers side by side on the second fret. Leave the low E out.', 'clementine', { shift: -5 }),
  s('e', 'E:maj', 'open', 'E minor with your first finger added on the G string. Strum all six.', 'skip-to-my-lou', { shift: 2 }),
  s('g', 'G:maj', 'open', 'Fingers on the low E, A and high E strings. Let all six strings ring.', 'clementine'),
  s('c', 'C:maj', 'open', 'Ring, middle and first fingers climb from the A string to the B string. Leave the low E out.', 'saints'),
  s('dm', 'D:m', 'open', 'Like D major with the high E string one fret lower. Strum the top four strings.', 'drunken-sailor', { shift: 5 }),
  s('e7', 'E:7', 'sevenths', 'Play E and lift your third finger: the open D string makes it a seventh.', 'oh-susanna', { subs: { 'E:maj': 'E:7' } }),
  s('a7', 'A:7', 'sevenths', 'Play A without the finger on the G string: the open G is the seventh.', 'saints', { shift: -5, subs: { 'A:maj': 'A:7' } }),
  s('d7', 'D:7', 'sevenths', 'A turned-round D shape: first finger on the B string, the others either side.', 'clementine', { subs: { 'D:maj': 'D:7' } }),
  s('g7', 'G:7', 'sevenths', 'Like G, but the high E string is played at the first fret with your first finger.', 'clementine', { shift: 5, subs: { 'G:maj': 'G:7' } }),
  s('b7', 'B:7', 'sevenths', 'Four fingers: second fret of A, G and high E, first fret of D. Leave the low E out.', 'greensleeves', { shift: -5, subs: { 'B:maj': 'B:7', 'B:m': 'D:maj' } }),
  s('fmaj7', 'F:maj7', 'f', 'An easy F: three fingers on the D, G and B strings with the high E open. Leave the two low strings out.', 'silent-night', { shift: 5, subs: { 'F:maj': 'F:maj7' } }),
  s('f', 'F:maj', 'f', 'Your first finger presses all six strings at the first fret. Press firmly, close to the fret.', 'twinkle'),
  s('c7', 'C:7', 'f', 'C with your little finger added on the G string at the third fret.', 'amazing-grace', { shift: 5, subs: { 'G:maj': 'G:7' }, at: [{ index: 1, from: 'C:maj', to: 'C:7' }, { index: 15, from: 'C:maj', to: 'C:7' }] }),
  s('bm', 'B:m', 'barre', 'A minor shape moved up to the second fret, with your first finger barring from the A string.', 'amazing-grace', { shift: -5, at: [{ index: 5, from: 'D:maj', to: 'B:m' }, { index: 19, from: 'D:maj', to: 'B:m' }] }),
  s('fsm', 'F#:m', 'barre', 'E minor shape moved up to the second fret, with your first finger barring all six strings.', 'amazing-grace', { shift: 2, at: [{ index: 5, from: 'A:maj', to: 'F#:m' }, { index: 19, from: 'A:maj', to: 'F#:m' }] }),
  s('b', 'B:maj', 'barre', 'A major shape at the second fret, with your first finger barring from the A string.', 'skip-to-my-lou', { shift: -3 }),
  s('bb', 'Bb:maj', 'barre', 'The B shape one fret lower: barre the first fret from the A string.', 'twinkle', { shift: 5 }),
  s('am7', 'A:m7', 'colour', 'A minor with the G string left open.', 'greensleeves', { subs: { 'A:m': 'A:m7' } }),
  s('em7', 'E:m7', 'colour', 'E minor with only one finger: the open D string adds the seventh.', 'greensleeves', { shift: -5, subs: { 'E:m': 'E:m7', 'B:maj': 'B:7', 'B:m': 'D:maj' } }),
  s('dm7', 'D:m7', 'colour', 'D minor with the B and high E strings both at the first fret.', 'drunken-sailor', { shift: 5, subs: { 'D:m': 'D:m7' } }),
  s('cmaj7', 'C:maj7', 'colour', 'C without the finger on the B string.', 'silent-night', { shift: 5, subs: { 'C:maj': 'C:maj7', 'F:maj': 'F:maj7' } }),
  s('dsus4', 'D:sus4', 'colour', 'D with your little finger on the third fret of the high E string.', 'clementine', { shift: -5, at: [{ index: 3, from: 'D:maj', to: 'D:sus4' }, { index: 9, from: 'D:maj', to: 'D:sus4' }] }),
  s('dsus2', 'D:sus2', 'colour', 'D with the high E string open.', 'clementine', { shift: -5, at: [{ index: 3, from: 'D:maj', to: 'D:sus2' }, { index: 9, from: 'D:maj', to: 'D:sus2' }] }),
  s('e5', 'E:5', 'colour', 'A power chord: the low E plus two fingers on the A and D strings. Strum only those three strings.', 'drunken-sailor', { shift: 7, subs: { 'E:m': 'E:5' } }),
  s('a5', 'A:5', 'colour', 'The E5 shape one string over: open A plus the second fret of D and G.', 'drunken-sailor', { subs: { 'A:m': 'A:5' } }),
  s('cadd9', 'C:add9', 'more', 'C with your little finger on the third fret of the B string.', 'saints', { subs: { 'C:maj': 'C:add9' } }),
  s('g6', 'G:6', 'more', 'G with the high E string open.', 'clementine', { at: [{ index: 11, from: 'G:maj', to: 'G:6' }] }),
  s('e9', 'E:9', 'more', 'E7 with your third finger on the second fret of the high E string.', 'oh-susanna', { at: [{ index: 8, from: 'E:maj', to: 'E:9' }] }),
  s('bdim', 'B:dim', 'more', 'A small diminished shape at the second fret, from the A string to the B string.', 'twinkle', { at: [{ index: 5, from: 'G:maj', to: 'B:dim' }] }),
  s('caug', 'C:aug', 'more', 'C with the G string open and the B string at the first fret: a rising, unsettled sound.', 'amazing-grace', { shift: 5, at: [{ index: 1, from: 'C:maj', to: 'C:aug' }, { index: 15, from: 'C:maj', to: 'C:aug' }] }),
  s('a7sus4', 'A:7sus4', 'more', 'A7 with your third finger on the third fret of the B string.', 'saints', { shift: -5, subs: { 'A:maj': 'A:7' }, at: [{ index: 2, from: 'A:7', to: 'A:7sus4' }] }),
  s('bdim7', 'B:dim7', 'more', 'A four-note diminished shape at the first to third frets; every note is three frets apart.', 'amazing-grace', { shift: 5, at: [{ index: 12, from: 'G:maj', to: 'B:dim7' }, { index: 26, from: 'G:maj', to: 'B:dim7' }] }),
  s('fsm7b5', 'F#:m7b5', 'more', 'Half-diminished: low E at the second fret, then the D, G and B strings.', 'greensleeves', { shift: -5, subs: { 'B:maj': 'B:7', 'B:m': 'D:maj' }, at: [{ index: 5, from: 'E:m', to: 'F#:m7b5' }] }),
  s('am6', 'A:m6', 'more', 'A minor with your little finger on the second fret of the high E string.', 'drunken-sailor', { at: [{ index: 2, from: 'A:m', to: 'A:m6' }] }),
];

export const stageById = (id) => STAGES.find((x) => x.id === id) || null;
