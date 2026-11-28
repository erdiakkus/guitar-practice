# Build plan: M2, must-haves

Date: 2026-11-28. Source: `architecture.md` (Build order, M2) and the must rows of `features.csv` that are not yet `yes`. M0 step 8 (gate on real recordings) stays open, so the practice row stays `partial` whatever M2 does.

## Acceptance

1. **Tuner, S04 manual mode:** an Auto / Manual segmented control (saved in `ga_settings_v1.tuner.mode`). In manual mode the pegs are buttons; the chosen string is the only target and the meter shows cents against it, however far off the pitch is. Switching mode or target resets the in-tune hold.
2. **Tuner, S05 tuning presets:** a sheet lists Standard, Drop, Open and Alternate groups (16 tunings in `data/tunings.js`); choosing one updates the subtitle, the headstock labels and the tuner targets, and is saved (`tuner.tuningId`). Every tuning is six valid notes (test).
3. **Metronome, S07:** 20 to 300 BPM by slider, minus / plus stepper and a typed value (invalid input marked, restored on blur); tap tempo (average of the last four taps, reset after a 2 s gap); meters 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 9/8, 12/8; beat dots that cycle accent, normal, mute; start / stop; the current beat lit in time with the click. Clicks run on the look-ahead scheduler; a tempo change while playing keeps the beat grid continuous. Store `ga_metronome_v1` (bpm, meter, accents; `accents.length == meter.beats` enforced on load).
4. **Chords, S09 and S10:** root row (12 roots) and quality chips (major, minor, 7, maj7, m7, sus2, sus4, 5, dim, aug, 6, 9); the selected chord's diagram with frets, fingers, open and muted strings, barre and base fret; a pager through its voicings (curated open shapes first, then E-shape and A-shape barres); a Play button that strums the voicing (Karplus-Strong). Address `#/chords/:root/:quality` kept in step without re-rendering the picker. Every voicing sounds exactly its chord's notes with the root present, and every root x quality has at least one voicing (tests).
5. **Practice:** timing grades, hit / miss marks and the S14 result were finished in M1; no change beyond keeping it working.
6. **Platform:** service worker `VERSION` 0.2.0 with the new files listed (test). `npm run check:app` covers every M2 screen at 390 x 844 (dark) and 1440 x 900 (light): no horizontal scroll, no console errors, screenshots in `replica/build-screens/M2/`; functional checks for manual mode, a tuning change, metronome tempo controls, tap tempo, accent cycling, beats lit while playing, chord selection, voicing pager and chord playback.

## Not in M2

Reference tones, chromatic tuner, custom tunings, A4 and noise-gate settings, subdivisions, sounds and volume, count-in and training mode, quiz, settings screen, latency calibration (all M3). The iPhone install check and the real-guitar check need the user.

## Pieces, each committed when its tests pass

A. Data and logic: chord qualities, `data/tunings.js`, voicing catalogue, `ga_metronome_v1` with normaliser, scheduler tempo change, tap tempo, tuner manual target. Unit tests.
B. Tuner: mode control, tuning sheet, interactive pegs.
C. Metronome screen.
D. Chord library and playback.
E. Service worker, browser check, screenshots, feature matrix, README and build log.
