# Build plan: M1, vertical slice

Date: 2026-11-12. Source: `architecture.md` (Build order, M1). The user asked to go on without the M0 recordings, so M0 step 8 (gate on real audio) stays open and practice scoring uses the verifier with its synthetic-tuned thresholds. The gate can retune `VERIFY` later without touching screens.

## Acceptance

1. App shell at `app/index.html`: tab bar (Tuner, Metronome, Chords, Practice), hash router; Metronome and Chords are stubs until M2.
2. S02 microphone card in every state (prompt, denied, no device, not HTTPS, unsupported, busy); one shared mic session across views.
3. S03 tuner, auto mode, standard tuning: nearest string picked with hysteresis, meter and readout live, string marked tuned after 300 ms within 5 cents, idle after silence.
4. S12 practice list with one exercise (G to C), tempo 40 to 120 BPM, chord diagrams of both chords.
5. S13 practice play: one-bar count-in, click on every beat (audio clock), chord-block track moving to a now-line, current and next chord diagrams, hit / wrong chord / miss marks with timing grade; latency from the AudioContext estimate; stops cleanly when the app goes to the background.
6. S14 result: stars, score, accuracy, early / on time / late / missed split, per-chord counts, new best; attempt saved (`ga_practice_v1`).
7. Store `ga_settings_v1`, `ga_practice_v1` with defaults, migration hook, corrupt JSON kept under `<key>_corrupt_<date>`, storage failures tolerated.
8. Installable offline PWA: manifest, own icons, service worker (cache-first; network-first on localhost so development is not stale), asset list enforced by a test.
9. Unit tests for store, tuner logic, scheduler and target times, matching and scoring, service-worker asset list. Browser check (`npm run check:app`) with Chrome's fake mic: tuner detects a plucked A2 on string 5; a full practice run reaches the result page and stores an attempt; app reloads offline; no console errors; no horizontal scroll at 390 px; screenshots in `replica/build-screens/M1/`.

## Not in M1

Manual tuner mode, other tunings, metronome screen, chord library, quiz, settings screen, calibration, pause, more exercises. Deployment to HTTPS and the iPhone check need the user's hosting decision (GitHub Pages from a public repository, or Netlify / Cloudflare Pages from a private one).

## Pieces, each committed when its tests pass

A. Store, router, shell, stubs, toast, manifest, icons, service worker.
B. Mic session, permission card, tuner logic and S03.
C. Click synth, beat scheduler, practice targets, matching and scoring (pure, tested).
D. S12, S13, S14.
E. Browser check, screenshots, feature matrix and build log updated.
