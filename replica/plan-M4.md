# Build plan: M4, could-haves

Date: 2026-11-28. Source: `architecture.md` (Build order, M4), the could rows of `features.csv`, and the quiz countdown that `plan-M3.md` moved here. The user will do the real-guitar and iPhone test after this build.

## Acceptance

1. **Instruments (S05).** The tuning sheet starts with an instrument choice: guitar, 7-string guitar, 12-string guitar, bass, 5-string bass, ukulele, each with its own presets (7-string standard and drop A; 12-string standard in octave and unison pairs; bass standard and drop D; 5-string bass standard; ukulele standard, low G, baritone and D tuning). The headstock draws any number of strings (two columns, lowest string bottom left), labels them by string number from the highest, and keeps 44 px pegs. Bass reads down to B0 (31 Hz): its pitch window covers 85 ms by halving the sample rate first. On a 12-string, both strings of a unison pair are marked tuned together. Custom tunings stay six-string guitar only. The instrument is saved (`tuner.instrumentId`).
2. **Fretboard view (S10).** A Diagram / Fretboard switch on the chord detail; the fretboard shows frets 0 to 12 (further if the shape needs it) with inlays, string names, open and muted marks, finger dots and the barre; it mirrors in left-handed mode. The choice is kept.
3. **Arpeggio playback (S10).** An Arpeggio button plays the voicing one string at a time.
4. **Typed chord search (S09).** A search field takes names such as F#m7, Bbmaj7, Db, Am, Dsus, E5, G°, C+, AM7 and opens that chord; sharps and flats map to the root row's spelling; an unknown name gets a message and changes nothing.
5. **Quiz countdown (S11).** A timer switch (20 s per question) with a countdown bar that turns to warning under 5 s; running out counts as wrong and shows the answer. Saved in `ga_quiz_v1`.
6. **Practice streak and multiplier (S13, S14).** Consecutive hits build a streak; the multiplier rises by one every 4 hits up to 5x and drops to 1x on a miss; points are multiplied; the play screen shows the multiplier, the result shows the best streak.
7. **Adaptive tempo (S12).** A switch: after a run with at least 90 % of changes hit, the next run is 5 BPM faster; under 60 %, 5 BPM slower; within the exercise's limits. The result says what the next tempo is.
8. **Single-note and scale exercises (S12, S13).** Two scale exercises (E minor pentatonic in open position, C major scale in open position), one note per beat up and down. Each note is checked from the microphone by pitch (the nearest note must match) after its onset; the current note is shown on the fretboard. The fingering in the data is checked against the tuning by test, and the pitch check is tested on synthetic plucks.
9. **Theme (S15).** System / Light / Dark in settings, applied at start and at once, with the browser bar colour to match.
10. **Platform.** Service worker 0.4.0. `npm run check:app` covers each new control at 390 and 1440 px, with no horizontal scroll, no covered controls and no console errors. Screenshots in `replica/build-screens/M4/`.

## Pieces, each committed when its tests pass

A. Logic and data: instruments and tunings, headstock layout, instrument pitch, chord name parser, fretboard renderer, streak multiplier, adaptive tempo, scale exercises and the note check, theme setting. Unit tests.
B. Tuner: instrument choice, any string count, bass pitch.
C. Chords: fretboard switch, arpeggio, search; quiz countdown.
D. Practice: multiplier, adaptive tempo, scale exercises.
E. Settings theme; service worker, browser checks, screenshots, feature matrix, README, build log.
