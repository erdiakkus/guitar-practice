# Build log

| milestone | date | status | notes |
| --- | --- | --- | --- |
| M0 steps 1 to 7 | 2026-11-12 | done; step 8 (gate on real recordings) still open | details below |
| M1 vertical slice | 2026-11-12 | done locally; HTTPS deployment and iPhone check wait for the hosting decision | details below |

## M1, 2026-11-12

The user asked to go on without the M0 recordings, so practice scoring uses the verifier with thresholds set on synthetic audio. The M0 gate can retune `VERIFY` later without touching screens.

Done (plan-M1.md acceptance 1 to 9):
- Shell `app/index.html`, hash router, tab bar (bottom on phones, rail from 960 px), Metronome and Chords stubs, toasts.
- Store `ga_settings_v1`, `ga_practice_v1`: defaults, migration hook, corrupt JSON kept aside, storage failures fall back to memory; zero scores never count as a best.
- S02 mic card in all states; one shared mic session (`app/js/audio/session.js`).
- S03 tuner: auto string choice with hysteresis, median smoothing, tuned after 300 ms within 5 cents, idle after 600 ms; headstock labels are plain text in auto mode.
- S12 practice list (G to C, 40 to 120 BPM, saved per exercise), S13 play (one-bar count-in, audio-clock clicks, chord-block strip, current and next diagrams, live hit / wrong / miss labels, stops when the app is hidden), S14 result (stars, score, four-part timing split, per chord, latency used).
- PWA: manifest, own icons (`npm run icons`), service worker 0.1.0 (cache-first; network-first on localhost), asset list test.
- Tests: 35 unit tests; `npm run check:app` (Chrome fake mic, A2 plucks): 20 checks pass, including six visible pegs above the tab bar at 390 x 844, offline reload, no console errors. Screenshots in `replica/build-screens/M1/`.

Found by looking at the screenshots, not by the first checks, then fixed and covered by new checks: the headstock collapsed to one peg inside the centred tuner layout; a 0-point first run showed "New best"; the result bar merged late and missed; the headstock was below the fold on a phone; a focus ring showed on the page title after navigation.

Not tested: the visibility-hidden stop (no reliable way in headless Chrome); real guitar, real latency and the iPhone (need the user).
Parity after M1 (`parity.py`): 26.1 / 100, must-haves 5 of 17.

## M0, 2026-11-12 (scheduled run, 01:15)

Done:
- DSP core: `app/js/dsp/` fft, notes, pitch (McLeod), chroma (spectral peaks, 8192-point FFT), onset (spectral flux, warm-up, energy-rise refinement), verify (harmonic-aware chord templates); `app/js/music/theory.js`; `app/js/data/voicings.js` (9 open shapes, checked by test); `app/js/synth/pluck.js` (Karplus-Strong with fractional tuning, strum with 30 ms fade).
- Audio: `app/js/audio/` context, mic (processing off, error kinds), capture worklet (1024-sample batches with frame index), wav (encode/decode).
- Harness: `tools/make-synth.js`, `tools/eval.js`, `tools/fixtures.js`; `npm run synth`, `npm run eval`.
- Lab: `lab/mic.html` + `lab/mic.js` (live pitch, strum chroma, verdict, log, record chord, record 30 s noise, import phone file); dev server `PUT /fixtures/<name>.wav`.
- Browser check: `npm run check:lab` (Chrome fake mic from synthetic C): C 5/5 pass, same audio with G expected 3/3 fail, record and import save WAVs, no horizontal scroll at 390 px, no console errors. Screenshots in `replica/build-screens/M0/`.
- Unit tests: 24 pass (`npm test`).

Synthetic baseline (`replica/eval/synthetic-baseline.md`): 180 strums at 44.1 and 48 kHz, onset recall 100 %, accepted 100 %, wrong chord accepted 0 %, timing median 0.2 to 0.3 ms, no false onsets. Sanity probe: mislabel check 0/10 accepted; with detuning and 10 times the noise 179/180, narrowest pairs C/Am and Dm/D.

Deviations from plan-M0.md:
- WAV code lives in `app/js/audio/wav.js` (needed by the browser lab and by Node), not `tools/wav.js`.
- Recordings are labelled by file name (`<device>_<Chord>_<n>x_<id>.wav`, `<device>_noise_<id>.wav`), which the lab writes; only synthetic fixtures use `fixtures/synth/labels.json` (they need onset times).
- The onset detector needed a warm-up (8 hops, about 85 ms) before its first onset; found by the steady-noise test.

Harder than expected: nothing material. Not yet known: behaviour with a real guitar, real room and real microphones; that is step 8.
