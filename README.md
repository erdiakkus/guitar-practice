# Guitar practice

A personal guitar tuner and chord-change trainer that listens through the microphone. It runs in the browser, installs to the home screen and works offline. Audio is analysed on the device; nothing is recorded or sent anywhere.

Open it at https://erdiakkus.github.io/guitar-practice/ (on iPhone: Safari, Share, Add to Home Screen).

## What it does

- **Tuner:** pluck a string; it finds the string, shows how far sharp or flat it is, and marks it once it holds in tune.
- **Practice:** chord changes against a click and a moving chord strip; each change is graded on time, early, late, wrong chord or missed, then scored.

Metronome, chord library, quiz and more exercises are on the way.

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
