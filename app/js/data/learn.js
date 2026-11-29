// Courses (our own text). Lesson kinds: read (text and a link), chord (diagram, sound, check it
// with the microphone), change (a two-chord practice run), song (play along).
// A lesson's id is '<course>/<lesson>'.
const read = (id, title, text, link) => ({ id, kind: 'read', title, text, link });
const chord = (id, title, chordId, text) => ({ id, kind: 'chord', title, chord: chordId, text });
const change = (id, title, chords, text) => ({ id, kind: 'change', title, chords, text });
const song = (id, title, songId, text) => ({ id, kind: 'song', title, song: songId, text });

export const COURSES = [
  {
    id: 'first-chords', title: 'First chords', blurb: 'Tune up, learn Em, Am and G, and play your first song.',
    lessons: [
      read('tune', 'Tune your guitar', [
        'An out-of-tune guitar makes every chord sound wrong, so tune before you play.',
        'Open the tuner, pluck one string at a time and turn its peg slowly until the needle sits in the middle and the string turns green.',
      ], { href: '#/tuner', label: 'Open the tuner' }),
      chord('em', 'E minor', 'E:m', 'Two fingers on the second fret of the A and D strings. Strum all six strings.'),
      chord('am', 'A minor', 'A:m', 'The Em shape moves one string over, plus your first finger on the B string. Leave the low E string out.'),
      change('em-am', 'Em to Am', ['E:m', 'A:m'], 'Move both fingers together. Slow and even beats are better than fast and ragged ones.'),
      chord('g', 'G major', 'G:maj', 'Fingers on the low E, A and high E strings. Let all six strings ring.'),
      change('am-g', 'Am to G', ['A:m', 'G:maj'], 'Look at where each finger goes next before the change comes.'),
      song('sailor', 'Song: The Drunken Sailor', 'drunken-sailor', 'Two chords, Am and G. Strum once on each chord to start with.'),
    ],
  },
  {
    id: 'three-chord-songs', title: 'Three-chord songs', blurb: 'Add C and D: with G they play hundreds of songs.',
    lessons: [
      chord('c', 'C major', 'C:maj', 'Ring, middle and first fingers climb from the A string to the B string. Leave the low E string out.'),
      chord('d', 'D major', 'D:maj', 'A small triangle on the top three strings. Strum only the four highest strings.'),
      change('g-c', 'G to C', ['G:maj', 'C:maj'], 'The most common change in folk songs. Keep your strumming hand moving through it.'),
      change('g-d', 'G to D', ['G:maj', 'D:maj'], 'Your third finger can stay close to the strings between the two shapes.'),
      song('saints', 'Song: When the Saints Go Marching In', 'saints', 'G, C and D, four beats to a bar.'),
      song('red-river', 'Song: Red River Valley', 'red-river-valley', 'The same three chords at an easy pace.'),
      song('grace', 'Song: Amazing Grace', 'amazing-grace', 'Three beats to a bar: count one, two, three.'),
    ],
  },
  {
    id: 'a-d-e', title: 'A, D and E', blurb: 'The chords of the key of A, and a Stephen Foster classic.',
    lessons: [
      chord('a', 'A major', 'A:maj', 'Three fingers side by side on the second fret. Leave the low E string out.'),
      chord('e', 'E major', 'E:maj', 'Like E minor with your first finger added on the G string. Strum all six.'),
      change('a-d', 'A to D', ['A:maj', 'D:maj'], 'Lift all three fingers together and place them as one shape.'),
      change('a-e', 'A to E', ['A:maj', 'E:maj'], 'Try to land the E shape before the beat, not on it.'),
      song('susanna', 'Song: Oh! Susanna', 'oh-susanna', 'A, D and E, with two quick changes at the end of each line.'),
    ],
  },
  {
    id: 'minor-and-f', title: 'Minor moods and F', blurb: 'D minor, the F chord and three old songs.',
    lessons: [
      chord('dm', 'D minor', 'D:m', 'Like D major with the high E string one fret lower. Strum the top four strings.'),
      chord('f', 'F major', 'F:maj', 'Your first finger presses all six strings at the first fret. It takes time: press firmly, close to the fret.'),
      change('c-f', 'C to F', ['C:maj', 'F:maj'], 'Keep the shape of your hand and move it as a whole.'),
      change('am-dm', 'Am to Dm', ['A:m', 'D:m'], 'Two minor chords that often sit next to each other.'),
      song('twinkle', 'Song: Twinkle, Twinkle, Little Star', 'twinkle', 'C, F and G, some chords for only two beats.'),
      song('scarborough', 'Song: Scarborough Fair', 'scarborough-fair', 'Am, G, C and D in three beats to a bar.'),
      song('greensleeves', 'Song: Greensleeves', 'greensleeves', 'Am, G, C and E, a little faster.'),
    ],
  },
];

export const courseById = (id) => COURSES.find((c) => c.id === id) || null;
export const lessonKey = (course, lesson) => `${course.id}/${lesson.id}`;
