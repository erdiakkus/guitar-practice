# Build log

| milestone | date | status | notes |
| --- | --- | --- | --- |
| M0 steps 1 to 7 | 2026-11-12 | done; blocked on the user's recordings (step 8) | details below |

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
