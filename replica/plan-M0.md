# Build plan: M0, microphone chord-verification prototype

Date: 2026-11-11. Scheduled start: 2026-11-12 around 01:15.
Source: `architecture.md` (Build order, M0; Module interfaces; parts that bite). This plan adds the file list, order, tests and the user's part.

## Goal

Find out, before any real screen is built, whether the browser can tell from the microphone that the expected chord was strummed, and when. Go/no-go decides how the practice exercise (S13) is scored.

## Gate (decided on the user's real recordings)

| measure | pass |
| --- | --- |
| correct chord accepted | at least 90 % of strums |
| wrong chord accepted (expected chord is another one in the candidate set) | at most 5 % |
| strums detected (onset recall) | at least 95 % |
| onset timing error, median | under 25 ms (synthetic strums mixed into real room noise, known onset times) |
| sample rates | passes at 44.1 kHz and 48 kHz |

If it fails after tuning: (1) narrow the candidate set to the exercise's chords; (2) if still failing, score "strummed on time" only, with the chord check as a hint. Option 2 is a scope change and goes to the user.

## Non-goals for M0

No app screens, routing, service worker, storage, metronome or tuner UI. The lab page is a developer tool, not shipped, not styled beyond the existing tokens.

## Files

```
app/js/dsp/fft.js            radix-2 complex FFT, Hann window
app/js/dsp/notes.js          note name <-> Hz against A4, cents
app/js/dsp/pitch.js          McLeod pitch method (NSDF, peak picking, parabolic interpolation, clarity), 70 to 1200 Hz
app/js/dsp/chroma.js         magnitude spectrum -> 12-bin pitch-class profile, 80 to 1500 Hz, log magnitude, normalised
app/js/dsp/onset.js          spectral-flux onset detector, adaptive threshold, minimum gap 120 ms, refined to sample level by energy rise
app/js/dsp/verify.js         chord templates, cosine score, pass = expected is best of candidates, score and margin over thresholds
app/js/music/theory.js       chord pitch classes for maj, m, 7 (M0 subset; grows in M2)
app/js/synth/pluck.js        Karplus-Strong string, strum renderer (pure, runs in Node; reused later for reference tones)
app/js/audio/context.js      shared AudioContext, resumed on first gesture
app/js/audio/mic.js          getUserMedia with echoCancellation, noiseSuppression, autoGainControl off; errors denied / no-device / insecure / busy
app/js/audio/capture-worklet.js  posts 1024-sample batches with their frame index
lab/mic.html, lab/mic.js     live lab: input level, pitch, chroma bars, onset marks, target chord + candidates, pass/fail with score and margin, record, import
tools/wav.js                 WAV read (16-bit PCM, 32-bit float) and write
tools/serve.js               add PUT /fixtures/<name>.wav (localhost only, name sanitised, writes only into fixtures/)
tools/make-synth.js          synthetic fixtures: strums of the 9 chords at known times, mixed with room noise when a noise fixture exists
tools/eval.js                runs onset + chroma + verify over fixtures/; prints the gate table, confusion matrix, per-file detail
tools/check-lab.js           Playwright + Chrome fake microphone fed from a synthetic WAV; asserts the lab detects the chord; no console errors
test/dsp.test.js             unit tests (below)
fixtures/labels.json         file -> device, chord, strum count, sample rate
```

## Order of work, each step verified before the next

1. **Pre-flight.** Check `G:\` is mounted (stop if not). `npm test` green. Git: no repository or commits until the user answers the git question.
2. **DSP core with unit tests** (`npm test`):
   - FFT: a sine lands on the right bin; inverse round trip.
   - notes: E2 = 82.41 Hz, A4 = 440, cents sign and size, A4 = 432 shift.
   - pitch: sines and Karplus-Strong strings for all six open strings within 1 cent at 44.1 and 48 kHz; silence and noise return null.
   - chroma: synthetic C major strum peaks on C, E, G.
   - verify: C accepted against {G, Am, F}; G strum rejected when C is expected; Am vs C (two shared notes) separated by the margin.
   - onset: clicks and strums at known times found within 10 ms; no onset in steady noise.
3. **Offline harness.** `tools/wav.js`, `tools/make-synth.js`, `tools/eval.js`. Run on synthetic fixtures at both sample rates and record the numbers as the baseline (synthetic numbers do not decide the gate).
4. **Audio plumbing.** `context.js`, `mic.js`, `capture-worklet.js`.
5. **Lab page.** Live view plus record (laptop, exact app pipeline) and import (any audio file the browser can decode, for phone recordings), both saved through the dev server into `fixtures/`.
6. **Browser check.** `tools/check-lab.js` with Chrome flags `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<synthetic C strums>`: the lab shows C as pass, onsets appear, no console errors. Screenshots into `replica/build-screens/M0/`.
7. **Stop and hand over** for the recordings (the user's part, below). Report status: done, blocked on recordings.
8. **After the recordings:** label them, run `tools/eval.js`, tune thresholds (window after onset, frequency range, harmonic weighting, margin), rerun, and report the gate table with a go / no-go recommendation.

Steps 1 to 7 need nothing from the user. Estimated 2 to 3 hours.

## The user's part (after step 7)

Laptop: run `npm run serve`, open `http://localhost:5173/lab/mic.html`, choose the chord, press Record, strum it about 10 times with about 2 seconds between strums, Stop. Repeat for C, G, D, A, E, Am, Em, Dm, F. Then record 30 seconds of the room with no playing. Guitar about 30 cm from the laptop.

Phone: same chords with the phone's voice recorder app, one file per chord, named by the chord (for example `phone_G.m4a`), plus 30 seconds of room noise; copy the files to the PC and drop them on the lab's Import box.

Limitation: phone recorder apps apply their own noise suppression and gain, so phone fixtures approximate the browser path. The exact phone-browser path is checked at M1 on the HTTPS deployment.

## Risks in M0

- Chord verification may confuse chords that share two notes (C and Am, G and Em). The margin and the narrow candidate set are the levers; the eval prints these pairs explicitly.
- Laptop mics with built-in processing that the browser cannot turn off. The lab shows whether the constraints were applied (`track.getSettings()`).
- Timing: the browser check uses a fake mic with no acoustic latency; real latency is handled by calibration (S16), not by the detector.

## Then

M1 vertical slice (architecture.md): shell, permission, tuner, one exercise G to C, result, offline install on the user's iPhone. Needs the hosting decision (GitHub Pages public repo, or Netlify / Cloudflare Pages from a private repo).
