# Guitar practice

A personal guitar tuner and chord-change trainer that listens through the microphone. It runs in the browser, installs to the home screen and works offline. Audio is analysed on the device; nothing is recorded or sent anywhere.

Open it at https://erdiakkus.github.io/guitar-practice/ (on iPhone: Safari, Share, Add to Home Screen).

## What it does

Five tabs: Tune, Songs, Learn, Tools and Progress.

- **Tuner:** pluck a string; it reads only sounds that behave like a plucked string (a sharp attack, then a steady decay, with overtones and a steady pitch, near a string), so a voice, a whistle, a fan or a beep does not move the needle. It finds the string (or tunes the one you pick in manual mode), shows how far sharp or flat it is, and marks it once it holds in tune. Guitar (6, 7 and 12 strings), bass (4 and 5 strings) and ukulele, with their usual tunings, plus your own guitar tunings; a chromatic mode for any note; reference tones to tune by ear without the microphone.
- **Metronome:** 20 to 300 BPM by slider, buttons, typing or tapping; time signatures from 2/4 to 12/8; accented, normal or muted beats; subdivisions and swing; four sounds; count-in, silent bars, a tempo ramp and stop after a number of bars.
- **Chords:** any of 12 roots and 17 chord types (204 chords), found by tapping or by typing a name such as F#m7; diagrams or a fretboard view of open and barre shapes; strummed or arpeggiated sound; a quiz by shape or by ear, with an optional timer.
- **Practice:** four chord-change exercises and two scale exercises against a click and a moving strip; each change or note is graded on time, early, late, wrong or missed, with a streak multiplier, then scored. Loop a whole exercise or one change; adaptive tempo; recent attempts are kept.
- **Songs:** eleven songs free of copyright (traditional, or from before 1900) with our own chord arrangements: a chord sheet, and a play-along with a backing band (guitar part, bass and melody) scored from the microphone.
- **Learn:** a chord path of 37 stages in the usual learning order; each chord ends with a song test that unlocks the next one. A finger guide shows which finger goes where while you play.
- **Tools:** also Play the chord, Play chords from memory, Draw the chord and Custom practice.
- **Progress:** practice time, best scores, streaks and course progress.
- **Settings:** left-handed view, light or dark theme, reference pitch, noise gate, audio delay measurement, and a backup file of everything.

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
