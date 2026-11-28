# Guitar practice

A personal guitar tuner and chord-change trainer that listens through the microphone. It runs in the browser, installs to the home screen and works offline. Audio is analysed on the device; nothing is recorded or sent anywhere.

Open it at https://erdiakkus.github.io/guitar-practice/ (on iPhone: Safari, Share, Add to Home Screen).

## What it does

- **Tuner:** pluck a string; it finds the string (or tunes the one you pick in manual mode), shows how far sharp or flat it is, and marks it once it holds in tune. 16 tunings: standard, drop, open and alternate.
- **Metronome:** 20 to 300 BPM by slider, buttons, typing or tapping; time signatures from 2/4 to 12/8; each beat can be accented, normal or muted.
- **Chords:** any of 12 roots and 12 chord types, with diagrams of open and barre shapes and a strummed sound.
- **Practice:** chord changes against a click and a moving chord strip; each change is graded on time, early, late, wrong chord or missed, then scored.

Chord quiz, reference tones, a chromatic tuner and more exercises are on the way.

## Development

No build step and no runtime dependencies: plain JavaScript modules, CSS and a service worker in `app/`.

```bash
npm test                 # unit tests (Node 22)
npm run serve            # http://localhost:5173/app/  (localhost allows the microphone)
npm i --no-save playwright-core
npm run check:app        # browser check with Chrome's fake microphone
```

`lab/` holds developer pages (design system, microphone lab); `replica/` holds the planning notes. Only `app/` is published.

Release: bump `VERSION` in `app/sw.js` so installed copies update.
