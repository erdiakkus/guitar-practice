# Build plan: M5, the missing sections

Date: 2026-11-29. Source: the user's own GuitarTuna screenshots (tuner, Songs, Learn, Guitar courses, Tools; saved in `replica/screens/*_user_guitartuna.png`), which showed four tools the web recon never saw, and the user's decision: add every missing section, use songs that need no licence only, and give the app a more polished look in its own style.

Not copied: their songs, lessons, videos, artwork, wood headstock, brand colour and wording. The "Yousician" tab is an advert for another app and has no equivalent.

## Acceptance

1. **Shell.** Five tabs: Tune, Songs, Learn, Tools, Progress. Metronome, Chords (with quiz) and Practice live under Tools; their addresses keep working and light the Tools tab. Settings is reached from Progress and from every top bar.
2. **Tools hub (`#/tools`).** Grouped like a tools list: Metronome and Chord library; Tuner (alternate tunings, chromatic); With your guitar (Practice exercises, Play the chord, Play chords from memory, Custom practice); Without your guitar (Chord quiz, Draw the chord, Chord ear training).
3. **Play the chord (`#/tools/play-chord`) and from memory (`?memory=1`).** A chord from a chosen set (open major, open minor, both, with F); the diagram is shown (memory: only the name, diagram on request or after success). The microphone checks each strum with the chord check; a pass moves on, a miss names what it heard and asks again. Score and streak.
4. **Draw the chord (`#/tools/draw`).** A chord name and an empty diagram (frets 1 to 4, open and muted marks); tap to place one finger per string; Check accepts any shape whose sounding notes are exactly the chord's with the root lowest; a wrong answer shows a correct shape.
5. **Custom practice (`#/tools/custom`).** Choose 2 to 4 chords (the nine the chord check knows), beats per chord (2, 4 or 8) and tempo; it runs in the practice screen and keeps its own best score. The choice is saved.
6. **Songs (`#/songs`, `#/songs/:id`).** About 12 public-domain songs with a credit line, own simple arrangements in chords the chord check knows; list with search and level; song page with the chords used (diagrams), a lyric sheet with chords above the words, and Play along: the song's chord sequence in the practice screen with the current lyric line shown, scored like an exercise. A test checks every song parses, uses only those chords and has a whole number of bars.
7. **Learn (`#/learn`, course and lesson pages).** Four courses of own lessons. Lesson kinds: read (text, links into the app), chord (diagram, sound, check it with the microphone), change (a two-chord practice run), song (play along). A lesson is done when its task is met (chord check passed, a run with at least one star) or marked done; progress per course ("3 of 7") in `ga_learn_v1`.
8. **Progress (`#/progress`).** Practice runs and time, runs this week, best score per exercise and song, quiz best streaks, course progress, a link to settings.
9. **Look.** A more finished style of our own: tuner meter with coloured zones and a cents bubble on the needle, a shaded headstock with drawn tuning keys, tool and course tiles with coloured icon chips, generated song covers (own patterns, no photos). Same tokens; contrast still checked.
10. **Platform.** Service worker 0.5.0, unit tests for all new logic, `npm run check:app` updated for the new shell and covering each new screen at 390 and 1440 px, screenshots in `replica/build-screens/M5/`.

## Pieces, each committed when its tests pass

A. Data and logic: songs and their parser, sequence and mixed-chord exercises, draw check, learn courses and progress, stats.
B. Shell, Tools hub, Progress.
C. Play the chord, from memory, Draw the chord, Custom practice.
D. Songs and play-along.
E. Learn.
F. Look.
G. Service worker, checks, screenshots, feature matrix, README, build log.
