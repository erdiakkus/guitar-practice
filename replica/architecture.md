# Architecture: Guitar_App (working name; a rebuild of the tools slice of Yousician and GuitarTuna)

Reads: `recon.md` (S01 to S16, F01 to F10), `features.csv` (18 must, 17 should, 9 could).
Date: 2026-11-11

The pack's default stack (Next.js, Postgres, auth, Stripe, email, jobs) assumes a server, users and payments. This app has none: one person, one device at a time, offline. So there is no server, no database server and no API over the network. Everything runs in the browser. The "schema" is the on-device store and the "API" is the set of internal module interfaces.

## Stack

| layer | choice | why |
| --- | --- | --- |
| web app | Buildless vanilla JavaScript (ES modules), one `index.html`, hash routes | Same pattern as the user's English Coach PWA, which already runs installed on the user's iPhone. No build step means nothing to break between edit and test. |
| types | JSDoc comments, checked by `tsc --noEmit --allowJs` only if bugs start slipping through | Keeps the buildless setup; types are optional, not a dependency. |
| styling | Plain CSS with custom properties (tokens from replica-design) | No Tailwind needs a build step; tokens as CSS variables give the same discipline. |
| audio | Web Audio API: `AudioContext`, `AudioWorklet` for capture, oscillators and generated buffers for sound | Built into every target browser; low latency; no audio files to license. |
| signal processing | Own code: McLeod pitch method, radix-2 FFT, chroma, onset detector | Small (a few hundred lines), testable with synthetic signals, no library that could hide behaviour. |
| storage | `localStorage`, one versioned JSON document per area, with migrations | Data is tiny (settings, a few hundred attempts). Synchronous and simple. `navigator.storage.persist()` requested; JSON export/import as backup. |
| offline | Service worker, cache-first, `VERSION` constant bumped per release, asset list enforced by a test | English Coach pattern, proven on this machine. |
| hosting | Static HTTPS host (GitHub Pages as in English Coach, or Netlify/Cloudflare Pages) | The microphone needs a secure context (HTTPS or localhost), so phone testing needs an HTTPS deployment. Choice of host and public/private repo is the user's, decided at M1. |
| tests | `node --test` (no dependencies) for DSP, music theory and store; browser checks with `playwright-core` (installed with `npm i --no-save`) driving the installed Chrome or Edge | Chrome's fake microphone flags (`--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`) let the whole mic pipeline run on recorded guitar audio in an automated test. |
| dev server | `tools/serve.js`, Node's built-in `http`, serves the repo root on localhost | Localhost counts as a secure context, so the mic works in development. No dependency. |

Not used: auth, payments, email, background jobs, database server. `/replica-backend` is skipped for this project.

## Schema (on-device store)

No SQL file: there is no relational database. The store is defined here and implemented in `app/js/store.js`.

Stores: 4 user-data documents in `localStorage` plus 3 static catalogues shipped as JS modules. Access rules: none needed (single user, data never leaves the device). Mic audio is analysed in memory and never stored, except in the M0 lab when the user explicitly records a test fixture.

```js
// localStorage keys, each a JSON document with a schema version
"ga_settings_v1": {
  v: 1,
  leftHanded: false,
  a4Hz: 440,                 // check 432..446
  inputDeviceId: null,       // null = browser default
  noiseGate: 0.5,            // 0..1, mapped to an RMS threshold
  latencyMs: null,           // null = not calibrated; use AudioContext estimate
  latencySource: "estimate", // "estimate" | "loopback" | "tap"
  theme: "system",           // "system" | "light" | "dark"
  lastTab: "tuner",
  tuner: { instrumentId: "guitar6", tuningId: "standard", mode: "auto" },
  updatedAt: "2026-11-11T10:00:00Z" // ISO 8601 UTC
}

"ga_metronome_v1": {
  v: 1,
  bpm: 100,                  // check 20..300, integer
  meter: { beats: 4, unit: 4 },          // beats 1..12, unit 2|4|8
  accents: ["accent","normal","normal","normal"], // length == beats
  subdivision: "quarter",    // quarter|eighth|sixteenth|triplet|swing
  sound: "click",            // click|wood|beep|soft (own synthesised sounds)
  volume: 80,                // 0..100
  countInBars: 0,            // 0|1|2|4
  training: { silentBars: 0, everyBars: 0, rampBpm: 0, maxBpm: 300, stopAfterBars: 0 }
}

"ga_practice_v1": {
  v: 1,
  attempts: [                // newest first, capped at 500 (oldest dropped)
    { id: "uuid", exerciseId: "g-c", at: "ISO UTC", bpm: 70, mode: "play",
      score: 840, stars: 2, accuracy: 0.86,
      offsetsMs: [12, -30, 45],          // per chord change, latency-corrected
      perChord: { "G:maj": { hit: 5, miss: 1 }, "C:maj": { hit: 6, miss: 0 } } }
  ],
  best: { "g-c": { score: 840, bpm: 70, at: "ISO UTC" } }
}

"ga_quiz_v1": {
  v: 1,
  bestStreak: { shape: 0, ear: 0 },
  chordSet: "open-major-minor"
}
```

Static catalogues (shipped with the app, versioned with it):

```js
// app/js/data/tunings.js
{ id: "standard", instrumentId: "guitar6", name: "Standard", group: "standard",
  strings: ["E2","A2","D3","G3","B3","E4"] }        // low to high; validated by test

// app/js/data/chords.js : qualities and their intervals in semitones
{ id: "maj", label: "", intervals: [0,4,7] }, { id: "m7", label: "m7", intervals: [0,3,7,10] }, ...

// app/js/data/voicings.js : two sources, merged
//  1. curated open shapes, e.g. { chord: "C:maj", frets: [-1,3,2,0,1,0], fingers: [0,3,2,0,1,0], barre: null, baseFret: 1 }
//  2. movable templates per quality (E-shape, A-shape, D-shape where playable), transposed to every root
// frets: -1 muted, 0 open, n fret; fingers: 0 none, 1..4; barre: { fret, from, to } string indexes

// app/js/data/exercises.js
{ id: "g-c", name: "G to C", chords: ["G:maj","C:maj"], beatsPerChord: 4, bars: 8, defaultBpm: 60 }
```

Hard constraints, enforced in code and by tests (the equivalent of database constraints):

- Every voicing's sounding notes (frets plus tuning) must equal the chord's pitch classes, with the root present. A test computes this for all voicings, so a wrong shape cannot ship.
- Every tuning string parses to a valid note and octave; frequencies are derived, never typed.
- `accents.length == meter.beats` after any meter change (the store fixes it on load).
- Each document is migrated forward on load (`v` field). Unknown or corrupt JSON is kept under `<key>_corrupt_<date>` and replaced with defaults, never silently deleted.
- Timestamps are ISO 8601 in UTC, shown in local time.

## Module interfaces (in place of an HTTP API)

No network calls at runtime except the service worker fetching the app's own files.

| module | does | input | output | flow |
| --- | --- | --- | --- | --- |
| `audio/context.js` `getAudio()` | one shared AudioContext, resumed on the first user gesture | none | `AudioContext` | all |
| `audio/mic.js` `openMic(opts)` | getUserMedia with echoCancellation, noiseSuppression and autoGainControl off; loads the capture worklet | `{ deviceId }` | `{ onBlock(cb), sampleRate, stop() }` or error `denied` / `no-device` / `insecure` / `busy` | F01, F08, F09 |
| `audio/capture-worklet.js` | posts 128-sample blocks with their frame index (the timing reference) | mic stream | `{ frame, samples }` messages | F01, F08, F09 |
| `dsp/pitch.js` `detectPitch()` | McLeod pitch method on a 2048 to 4096 sample window | `Float32Array`, sampleRate | `{ hz, clarity }` or `null` | F01, F06 tuner side |
| `dsp/notes.js` | Hz to note, octave and cents against `a4Hz`, and back | hz, a4Hz | `{ name, octave, cents }` | F01, F02 |
| `tuner/tuner.js` | picks the target string (auto) or uses the chosen one (manual); smoothing, hysteresis, in-tune hold (within 5 cents for 300 ms) | pitch stream, tuning, mode | `{ stringIndex, cents, inTune, state }` | F01, F02, F03 |
| `dsp/fft.js`, `dsp/chroma.js` | windowed FFT, then a 12-bin pitch-class profile (80 Hz to 1.5 kHz, log magnitude, whitened) | window, sampleRate | `Float32Array(12)` | F08 |
| `dsp/onset.js` | spectral-flux onset detector with adaptive threshold | block stream | `{ frame, strength }` events | F08, F09 |
| `dsp/verify.js` `verifyChord()` | compares the chroma just after an onset with the expected chord and with the confusable candidates (the other chords in the exercise, plus near neighbours) | chroma, expected chord, candidates | `{ pass, score, best, margin }` | F08 |
| `metronome/scheduler.js` | look-ahead scheduler on the audio clock (25 ms timer, 120 ms horizon); accents, subdivisions, swing, count-in, silent bars, ramp, stop-after | metronome document | `start()`, `stop()`, `onBeat(cb)` with exact audio times | F04, F05, F08 |
| `synth/click.js` | own synthesised click sounds | sound, accent level, time | scheduled audio nodes | F04, F08 |
| `synth/pluck.js` | Karplus-Strong string synthesis rendered to buffers, strummed or arpeggiated | notes, time | scheduled buffers | F03 reference tones, F06, F07 |
| `music/theory.js` | chord tones, voicing to notes, transposition, left-hand mirroring | chord, voicing, tuning | notes / pitch classes | F06, F07, F08 |
| `practice/session.js` | runs count-in, timeline and capture; matches each chord change to the onset nearest its beat; asks `verifyChord` | exercise, bpm, latencyMs | live events, then an `Attempt` | F08 |
| `practice/score.js` | timing grade and score formula (below) | offsets, verifications | grades, score, stars | F08 |
| `calibrate/latency.js` | loopback: plays clicks and finds them in the mic (round trip); fallback: user strums on the click | none | `latencyMs`, source | F09 |
| `store.js` | load, migrate, save, export and import JSON | key, document | document | all |
| `ui/router.js` + `ui/views/*.js` | hash routes, one view per screen | route | DOM | all |

Routes (hash): `#/tuner` (S03, S04 by mode), `#/tuner/tunings` (S05), `#/tuner/chromatic` (S06), `#/metronome` (S07), `#/metronome/more` (S08), `#/chords` (S09), `#/chords/:root/:quality` (S10), `#/chords/quiz` (S11), `#/practice` (S12), `#/practice/:exerciseId` (S13), `#/practice/:exerciseId/result` (S14), `#/settings` (S15), `#/settings/latency` (S16). S01 is the shell (tab bar); S02 is an overlay shown by any mic view. 13 routes.

Score formula (our own; the originals' formula is unknown and not needed):

- Each chord change is a target at its beat time. The match window runs from 150 ms before to 250 ms after the beat.
- Timing grade on the latency-corrected offset: on time within 40 ms, good within 90 ms (shown as early or late), otherwise early or late.
- Hit = an onset in the window and `verifyChord` passes. Points: on time 100, good 70, early or late 40, miss 0. Streak bonus is a could-have.
- Accuracy = hits / targets. Stars: 1 at 60 %, 2 at 80 %, 3 at 95 % accuracy with at least 70 % of hits on time or good.
- All thresholds live in one constants block so they can be tuned after M0.

## The parts that bite

- **Microphone processing:** browsers apply noise suppression and auto gain by default, which smear guitar tones. All three are turned off; iOS may ignore some constraints, so this is checked on the user's iPhone at M1.
- **Secure context:** `getUserMedia` only works on HTTPS or localhost. A phone on the LAN cannot reach the dev server's mic features over plain HTTP, so phone testing uses the HTTPS deployment.
- **Audio unlock:** no sound until a user gesture; every tool's start button resumes the shared context. iOS mutes Web Audio when the silent switch is on; S02 and S07 say so.
- **Timing:** the metronome never uses `setTimeout` for sound times, only the audio clock. Practice timing compares capture frame indexes with scheduled audio times, then subtracts `latencyMs`. Bluetooth output adds 150 to 300 ms and opening the mic can switch headsets to a low-quality profile; calibration (S16) and a warning cover it.
- **Background and lock:** on `visibilitychange` to hidden, practice pauses and the mic is released; the metronome keeps going only while the browser allows it.
- **Sample rate:** 44.1 or 48 kHz depending on device; all DSP takes `sampleRate` as a parameter, and tests run at both.
- **Low E and noise:** 82 Hz needs a window of at least 2048 samples at 48 kHz; the noise gate (RMS threshold) stops the tuner jumping on room noise, the review complaint about the originals.
- **CPU:** pitch at about 20 Hz and chroma at about 20 Hz on the main thread. If frames drop on the phone, move DSP into a Worker; the module interfaces do not change.
- **Offline and updates:** cache-first service worker; a release must bump `VERSION` and list new assets (test-enforced), or phones keep the old version.
- **Storage eviction:** request persistent storage; settings are cheap to lose, practice history is backed up by JSON export.
- **Privacy:** nothing leaves the device; no analytics. Fixture recordings in the lab are saved only when the user presses record and stay in the repo's `fixtures/` folder.
- Not applicable: time zones beyond display, webhooks, rate limits, email, multi-tenancy, GDPR deletion requests.

## Project layout

```
Guitar_App/
  replica/            planning (this pack); never shipped
  app/                the PWA: index.html, manifest.webmanifest, sw.js, css/, js/, icons/
  lab/                M0 prototype pages (mic lab); not cached by the service worker
  fixtures/           WAV recordings of the user's guitar for tests
  test/               node --test suites
  tools/              serve.js, browser checks, fixture tools
  package.json        scripts only: test, serve, check:browser
```

## Build order

**M0. Mic chord-verification prototype (go/no-go gate). Do this first.**
- `lab/mic.html`: live input level, detected pitch, a 12-bin chroma bar chart, onset marks, and a "play this chord" check that shows pass/fail and the margin. A record button saves a WAV fixture.
- `tools/eval.js`: runs the onset + chroma + verify pipeline over every fixture and prints accuracy, false accepts and timing error.
- Fixtures: the user records about 10 strums each of 8 open chords (C, G, D, A, E, Am, Em, Dm) plus F barre, at about 30 cm from the phone and from the laptop, plus 30 seconds of room noise. Synthetic fixtures (Karplus-Strong chords with added noise) fill gaps but do not replace real ones.
- Gate, on the user's real recordings: correct chord accepted at least 90 %; wrong chord (from the exercise's candidate set) accepted at most 5 %; onset time error median under 25 ms; works at 44.1 and 48 kHz. If it fails, options in order: tune the chroma and thresholds; narrow the candidate set; fall back to "strum detected on time" scoring with chord checking as a hint only. The fallback is a scope change and goes to the user, not a silent downgrade.
- Modules: `audio/context`, `audio/mic`, `capture-worklet`, `dsp/fft`, `dsp/chroma`, `dsp/onset`, `dsp/verify`, `dsp/pitch`.

**M1. Vertical slice: tune, practise, see the result, installed on the phone.**
- Screens: S01 shell (tabs, router), S02 mic permission, S03 tuner auto (standard tuning only), S12 with one exercise (G to C), S13 basic track with count-in, S14 basic result.
- Store: `ga_settings_v1`, `ga_practice_v1`. Routes: `#/tuner`, `#/practice`, `#/practice/g-c`, `#/practice/g-c/result`.
- Service worker and manifest; deployed to HTTPS; installed on the user's iPhone and checked: mic works in standalone mode, works offline, timing feels right.
- Proves the stack. Ugly is fine.

**M2. Must-haves, by area (the remaining 18 must rows).**
- Tuner: S03 meter and in-tune state finished, S04 manual mode, S05 presets (standard, drop, open, alternate).
- Metronome: S07 with 20 to 300 BPM, slider, stepper, typed value, tap tempo, meters, accent cycling, audio-clock scheduler.
- Chords: S09 root and quality picker, S10 diagram (frets, fingers, open, muted, barre, base fret) and strum playback; voicing catalogue with the note-check test.
- Practice: timing grades, hit/miss marks, full S14 result with stars and accuracy; latency from the AudioContext estimate.
- Platform: offline install, 390 px and 1440 px layouts.
- Store: `ga_metronome_v1`. Routes: all M2 screens above.

**M3. Should-haves.**
- S04 reference tones, S06 chromatic tuner, custom tuning editor, A4 setting, noise gate.
- S08 subdivisions, sounds and volume, count-in, training mode.
- Alternative voicings; S11 quiz by shape and by ear (`ga_quiz_v1`).
- Practice mode tempo and loop, practice history and personal bests.
- S15 settings with left-hand mode and saved state; S16 latency calibration (loopback, then tap fallback).

**M4. Could-haves.** 7- and 12-string, ukulele and bass tunings; fretboard view; arpeggio playback; typed chord search; streak and multiplier; adaptive tempo; dark theme; a single-note and scale exercise type (reuses the pitch detector).

**M5. Fixes from replica-entrepreneur.** Optional for a personal app. Two review complaints are already designed in: room-noise sensitivity (noise gate, mic processing off) and the slow chord dial (typed chord search, root row instead of a dial).

Pack steps for this project: design, build, test and diff apply as written. Backend is skipped (no server). Brand is light (own name and look, no trademark search needed while it stays personal). Launch is skipped. Deploy is reduced to the static HTTPS host at M1.
