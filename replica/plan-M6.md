# Build plan: M6, chord path with song tests, backing music and a finger guide

Date: 2026-11-29. From the user: every guitar chord in the app; a staged path in the usual learning order; after each chord a test with a song that contains it; the songs play backing music (the guitar part plus a melody) so the user plays the same part along; while playing, the app shows which finger goes on which string, as GuitarTuna does. Decisions: echo cancellation when no headphones are used (headphones are the usual case); backing = guitar part + melody (switchable); the next stage unlocks when the song test reaches one star, with a skip.

## Acceptance

1. **Chords.** Five more types (add9, 7sus4, dim7, m7b5, m6): 17 types x 12 roots = 204 chords, each with at least one voicing whose notes the test checks; the chord search knows their names.
2. **Song format with melody.** Each song has a melody written bar by bar under its lyric lines (a test checks every line's melody fills exactly its chords' beats, and the melody's strong beats are mostly chord tones); a pickup before the first bar; songs can be transposed and have chords swapped or replaced at given places (arrangements), so one song serves several tests. Metres 3, 4 and 6 (6/8).
3. **Backing.** A generated band, scheduled on the audio clock with the practice run: the guitar part (strum pattern per metre, down and up strums of the right voicing), a bass note, and the melody on a soft separate tone; switches for guitar part, melody and bass; Stop silences everything already scheduled.
4. **Microphone.** With headphones (default) the microphone stays unprocessed; without, it is opened with echo cancellation and the result says so.
5. **Finger guide.** On the play screen, the current chord is drawn large with each finger in its own colour and number (1 index, 2 middle, 3 ring, 4 little), with a legend and the next chord; the track shows the strum pattern (down and up arrows). The chord library uses the same colours.
6. **Chord path (Learn tab).** 37 stages in six levels (open chords; sevenths; F; first barre chords; colours: m7, maj7, sus, power; more types). Each stage: learn the chord (diagram, sound, microphone check), practise the change from the chord before, then the song test (play along with backing). The next stage opens when the test reaches one star; a skip is offered. A test checks every stage's song uses only chords learned up to that stage and contains the stage's chord. Progress in `ga_path_v1`. The earlier four courses are replaced by the path.
7. **Songs tab.** Every song with melody and backing; play along from the song page with the backing switches.
8. **Platform.** Service worker 0.6.0; unit tests for all new logic; `npm run check:app` updated and covering the new screens at 390 and 1440 px; screenshots in `replica/build-screens/M6/`.

## Pieces

A. Chord types and parser. B. Song format with melody, arrangements, the songs. C. Backing player and microphone mode. D. Finger guide. E. Chord path. F. Songs tab and play screen. G. Checks and documents.
