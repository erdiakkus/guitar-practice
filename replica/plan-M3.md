# Build plan: M3, should-haves

Date: 2026-11-28. Source: `architecture.md` (Build order, M3) and the should rows of `features.csv` that are not yet `yes`. M0 step 8 (gate on real recordings) stays open.

## Acceptance

1. **Tuner.**
   - Mode control Auto / Manual / Chromatic (S06): chromatic shows any pitch as note, octave, cents and Hz, with no headstock.
   - Reference tones (S04): in manual mode a "Play E2" button sounds the chosen string; the microphone card offers "Tune by ear" which shows the headstock with pegs that play their note, no microphone needed.
   - Custom tunings (S05): the tuning sheet has a Custom group with "New custom tuning"; the editor has a name and one note per string (B1 to E5); an empty or duplicate name, or a string outside the range, is shown as invalid and not saved; custom tunings can be chosen and deleted. Saved in `ga_settings_v1.customTunings`.
   - A4 (432 to 446 Hz) and noise gate (0 to 1, mapped to -70 to -20 dB RMS; 0.5 keeps today's -45 dB) from settings drive the tuner, chromatic mode and reference tones.
2. **Metronome (S07, S08).** Subdivision (quarter, eighth, sixteenth, triplet, swing), sound (click, wood, beep, soft) and volume (0 to 100) on S07. A "More" sheet (S08): count-in (0, 1, 2 or 4 bars), silent bars (play N bars then mute M), tempo ramp (+R BPM every K bars up to a maximum), stop after N bars. A status line shows count-in, bar number, silent bars and the current tempo. Stop silences everything already scheduled. The Start button stays reachable on a phone. Rules are pure and tested (`barPlan`, sub-beat offsets).
3. **Chord quiz (S11).** `#/chords/quiz`: modes "Name the shape" (diagram without its name) and "Name by ear" (strummed); chord sets open major, open minor, open major and minor, power, sevenths, sus, barre, mixed; up to four answers; correct and wrong feedback with the right answer shown; score and streak; best streak per mode saved in `ga_quiz_v1` with the last chord set. No chord twice in a row.
4. **Practice.** A Loop switch on S12 repeats the exercise until Stop; the result covers every change played. Three more exercises from the nine M0 chords (so the chord check uses the shapes it was tuned on). Recent attempts (last 10: date, tempo, score, stars) on each exercise card. Tempo stays a BPM stepper (same job as the originals' percentage).
5. **Settings (S15)** at `#/settings`, linked from every tool's top bar: left-handed (mirrors headstock and diagrams), A4, noise gate, latency (value and source, link to S16), export and import of all data as JSON (import goes through the store's checks; a bad file is refused with a message).
6. **Latency calibration (S16)** at `#/settings/latency`: loopback (8 clicks through the speaker, onsets found in the microphone, median offset, accepted only if at least 6 clicks are heard with a spread under 25 ms); tap fallback (strum on 8 clicks, same rule, spread under 60 ms); result saved with its source; reset to the estimate.
7. **Platform.** Service worker 0.3.0 with every new file listed. `npm run check:app` covers each new screen and control at 390 px and 1440 px, with no horizontal scroll, no covered controls and no console errors. Screenshots in `replica/build-screens/M3/`.

## Not in M3

Quiz countdown timer, 7- and 12-string, ukulele and bass, fretboard view, arpeggio playback, typed chord search, streak multiplier, adaptive tempo, theme setting, scale exercises (all M4). Choice of input device.

## Pieces, each committed when its tests pass

A. Logic and data: store fields, custom tuning checks, gate mapping, metronome plan and sounds, scheduler anchor, quiz sets and questions, latency estimate, exercises. Unit tests.
B. Tuner: chromatic, reference tones and tune by ear, custom tuning editor, A4 and gate.
C. Metronome: S07 additions and the S08 sheet.
D. Chord quiz.
E. Practice: loop, exercises, recent attempts.
F. Settings and latency calibration.
G. Service worker, browser checks, screenshots, feature matrix, README, build log.
