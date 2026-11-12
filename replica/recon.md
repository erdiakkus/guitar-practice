# Recon map: Yousician and GuitarTuna, tools slice (web app, PWA)

Scope: tuner (microphone pitch detection), metronome, chord library with diagrams, chord quiz, and one microphone-scored practice exercise (chord changes against a scrolling track). Guitar first, standard six-string.
For: the user's own personal use. Not for sale at this stage.
Date: 2026-11-11

Method: public sources only (store listings, the public GuitarTuna web tools, third-party reviews). No account was used, so nothing behind a login was observed. The Yousician help centre refuses automated reads (HTTP 403) and was not worked around. Click counts and states below are inferred from these descriptions, not measured in the app; anything inferred is marked.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | GuitarTuna App Store listing (US) | https://apps.apple.com/us/app/527588389 | feature list, instruments, tiers (Pro, Play, Tools, Learn), 4.8 from about 149K ratings, version 7.105.0 |
| 2 | Yousician App Store listing (US) | https://apps.apple.com/us/app/id959883039 | lessons, listening feedback, Premium Plus pricing, 4.6 from about 139K ratings, version 5.43.2 |
| 3 | GuitarTuna online guitar tuner | https://guitartuna.com/online-guitar-tuner | tap to tune, Auto control, acoustic/electric, tuning groups, reference tones fallback, setting saved in browser |
| 4 | GuitarTuna online metronome | https://guitartuna.com/metronome | 20 to 300 BPM, tap tempo, meters, per-beat accent cycling, subdivisions, sounds, count-in, training mode |
| 5 | GuitarTuna chord finder | https://guitartuna.com/chord-finder | 12-root row, quality list (triads, sevenths, sus, extended, altered), diagram/fretboard toggle |
| 6 | GuitarTuna chord quiz | https://guitartuna.com/chord-quiz | two modes (name from diagram, name by ear), multiple choice, streak |
| 7 | Guitar World review of Yousician | https://www.guitarworld.com/artists/yousician-fast-fun-way-learn-play-guitar-video | scrolling notes, score and stars gate progress |
| 8 | Music Gateway guide to Yousician | https://www.musicgateway.com/blog/music-production/your-guide-to-yousician | hit/miss feedback, points, multiplier up to 5x, stars from a quality rating |
| 9 | Beginner Guitar HQ review | https://beginnerguitarhq.com/yousician-guitar-review | timing grades (perfect, great, good, early, late), practice mode tempo 25 to 125 % in 5 % steps, looping |
| 10 | Yousician support titles (search snippets only) | https://support.yousician.com/hc/en-us/articles/201558362-Practice-vs-Play-mode-Guitar- | Practice vs Play mode exists; article body not read |
| 11 | Guitar World on GuitarTuna Play | https://guitarworld.com/news/yousician-guitartuna-play | microphone follows played chords and scrolls a chord sheet |
| 12 | User reviews (aggregator) | https://justuseapp.com/en/app/527588389/guitartuna-tune-play-guitar/reviews | tuner sensitive to room noise; chord library hard to navigate (scroll dial); subscription prompts |

Terms: the user has no account with either app, so the "account terms forbid building a competitor" question does not arise. Everything here comes from public pages.

## Observed in the reference screenshots (added 2026-11-11)

Screenshots in `screens/` (index in `screens/README.md`). What they add to the sources above:

- **Look (their trade dress, not to be copied):** near-black backgrounds, mint-green primary accent, purple secondary (metronome controls, a chord tile), white type, rounded dark cards. A photo-real wooden headstock is the tuner's centrepiece. Our version needs a different accent hue and a non-photographic headstock.
- **Mobile navigation:** bottom tab bar with Songs, Tools, Tune, Learn, Settings. Tools is a grid of tiles (Metronome, Chord library, Learn chords, and more). Our S01 keeps a bottom tab bar but with our own four tabs (Tuner, Metronome, Chords, Practice).
- **Onboarding:** instrument grid ("what are you tuning"), then a free-trial paywall, then the tuner with a "Tune later" skip. We skip the paywall; instrument choice moves into S05.
- **Tuner:** headstock with 3+3 pegs and a note circle beside each peg; Auto toggle; Acoustic / Electric switch; tuning list grouped (Standard, Power, ...) with notes listed high to low (E4 B3 G3 D3 A2 E2); most non-standard tunings carry a lock (paid). Mobile shows flat and sharp markers in the top corners and a ring indicator that moves along a grid above the headstock.
- **Metronome:** beat circles across the top (current beat outlined), very large BPM number, 20 to 300 slider, Start, Tap tempo, time signature tiles (4/4, 3/4, 2/4, 6/8, 5/4, 7/8). Options panel: subdivision, click sound, volume, count-in. Training mode: silent bars (off, every other bar, 2 on 1 off), raise BPM every 4, 8, 16, 32 or custom bars, BPM step.
- **Chord finder:** two dropdowns (root, quality), vertical diagram with X and O above the nut and finger numbers in the dots, a speaker button, a Diagram / Fretboard switch, "more chords" chips and a chord search box.
- **Quiz:** mode cards (from diagram, by sound), then level cards by chord set (Open Major G D C A E; Open Minor; Power Chords; Seventh; Major 7th; Minor 7th; Sus and Add; Barre Major; Mixed), then a "learn these chords" intro, then questions: horizontal diagram, answer buttons, a countdown bar (about 20 s), score, three progress dots. A correct answer advances straight to the next question.
- **Play track (Yousician):** landscape; six string lines like tablature; notes as coloured pills with fret numbers moving right to left towards a now-line on the left; chord names on a lane above; floating "Perfect!" grades; multiplier ("5x") top left; score top right; progress bar with a waveform and a pause button at the bottom.

## Core loop

Pick up the guitar, tune it in seconds by plucking each string, then practise against a click or a scrolling track while the app listens and says whether it was right and on time.

## Screens

States legend: empty, loading, filled, error, denied (mic permission), offline, mobile. "inferred" means not seen, expected from the source descriptions.

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Tools home / tab bar | app start; bottom tabs | reach every tool in one tap; tuner is the default tab | tab bar (Tuner, Metronome, Chords, Practice), settings icon | filled, mobile |
| S02 | Microphone permission | first use of any mic tool | explain why the mic is needed, then trigger the browser prompt | explainer card, primary button, "use reference tones instead" link | empty, denied, error (no input device) (inferred) |
| S03 | Tuner, auto mode | Tuner tab | detect which string is being played and show sharp/flat until centred | headstock with string pegs, detected note, needle/meter, in-tune flash, mode switch, tuning name | listening (no signal), filled (detecting), in tune, too noisy (inferred), denied |
| S04 | Tuner, manual mode | mode switch on S03 | user picks the target string; detection compares against it only | same as S03 with selectable pegs, play reference tone per string | filled, reference tone playing |
| S05 | Tuning picker | tap tuning name on S03 | choose instrument and tuning preset or build a custom one | instrument list, grouped presets (Standard, Drop, Open, Alternate), custom editor (note per string) | filled, custom empty, custom invalid (inferred) |
| S06 | Chromatic tuner | instrument "Chromatic" on S05 | show any detected pitch with octave and cents | large note + octave, cents meter, frequency readout | listening, filled |
| S07 | Metronome | Metronome tab | play a steady click | BPM display + slider + plus/minus, tap tempo, meter selector, beat dots (tap to cycle accent/normal/mute), subdivision selector, sound + volume, start/stop | stopped, playing, mobile |
| S08 | Metronome training options | "more" on S07 | count-in, silent bars, tempo ramp, stop after N bars | toggles and steppers | off, configured, ramp at max (inferred) |
| S09 | Chord library | Chords tab | find a chord fast | root row (12 notes), quality list, search (inferred), recent chords | filled, no voicing for combination (inferred) |
| S10 | Chord detail | select chord on S09 | show how to play it and how it sounds | chord diagram (frets, fingers, open/muted, barre, base fret), diagram/fretboard toggle, voicing pager, play (strum) and arpeggiate buttons | filled, left-handed mirror, audio loading (inferred) |
| S11 | Chord quiz | Chords tab, "Quiz" | train chord recognition | mode switch (by shape, by ear), question (diagram or sound), multiple-choice answers, streak counter, chord set filter | question, correct, wrong, end of round (inferred) |
| S12 | Practice picker | Practice tab | choose an exercise and its settings | exercise list (chord pairs, progressions), tempo, beats per chord, practice vs play toggle | filled, locked/unplayed state (inferred) |
| S13 | Practice play | start on S12 | play chord changes in time while the mic listens | count-in, scrolling track (chord blocks on a timeline, now-line), current/next chord diagrams, hit/miss marks, timing grade (early, on time, late), streak/multiplier, pause, tempo control, loop section | count-in, playing, paused, no signal warning (inferred), denied |
| S14 | Practice results | end of S13 | show how it went and what to do next | score, stars (0 to 3), accuracy %, timing histogram (early/late), per-chord breakdown, retry, slower/faster, next | filled, personal best (inferred) |
| S15 | Settings | gear icon | global options | left-hand mode, A4 reference (432 to 446 Hz), input device, noise gate/sensitivity, latency calibration entry, theme, data reset | filled |
| S16 | Latency calibration | S15 | measure output-to-input delay so timing grades are fair | instruction card, click playback, "tap or strum on the click" capture, result in ms, save/retry | idle, measuring, result, failed (too noisy) (inferred) |

## Flows

```
F01 Tune a guitar in standard tuning (auto)
    S01 -> S02 (first time only) -> S03
    happy path clicks: 1 (first time 2: allow mic); then pluck each string
    edge: mic denied; no input device; noisy room; string an octave off; harmonics confuse detection; low E below detector range on poor phone mics

F02 Tune to an alternate tuning (Drop D)
    S03 -> S05 -> S03
    happy path clicks: 3 (tuning name, preset, back)
    edge: custom tuning with duplicate strings; tuning remembered after reload

F03 Tune by ear with reference tones (no mic)
    S02 "use reference tones" -> S04
    happy path clicks: 2, then 1 per string
    edge: audio blocked until a user gesture (mobile browsers); phone on silent switch (iOS)

F04 Practise with the metronome
    S01 -> S07
    happy path clicks: 2 (tab, start); tempo change by slider or tap tempo (4 taps)
    edge: tab switched or screen locked while playing; very high BPM with sixteenths; tap tempo with one tap only

F05 Speed trainer (tempo ramp)
    S07 -> S08 -> S07
    happy path clicks: about 5 (more, ramp on, step, every N bars, max)
    edge: ramp reaches max; ramp combined with silent bars

F06 Look up a chord and hear it
    S01 -> S09 -> S10
    happy path clicks: 3 (tab, root, quality); +1 to play
    edge: combination with no common voicing; left-hand mirror; audio before any user gesture

F07 Chord quiz by ear
    S09 -> S11
    happy path clicks: 2 to start, 1 per answer
    edge: two chords that sound alike (sus2 vs sus4) in the same question; round ends; streak resets

F08 Practise a chord change exercise with mic scoring
    S01 -> S12 -> S13 -> S14
    happy path clicks: 3 (tab, exercise, start)
    edge: mic denied mid-session; silence (user not playing); strumming early on every change; latency not calibrated; app backgrounded; very slow tempo (40 BPM)

F09 Calibrate latency
    S15 -> S16 -> S15
    happy path clicks: 3
    edge: Bluetooth headphones (large delay); no strum detected; result outside a sane range

F10 Switch to left-handed layout
    S15 -> toggle
    happy path clicks: 2
    edge: diagrams, headstock and fretboard all mirror; track direction unchanged
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Tab bar | 4 tabs | default, active, focus | S01 and all tool screens |
| Button | primary, secondary, ghost, icon | default, hover, active, focus, disabled | all |
| Tuning meter (needle) | auto, manual, chromatic | idle, flat, sharp, in tune | S03, S04, S06 |
| Headstock | 6-string (3+3), 6-in-line, mirrored | peg idle, peg target, peg tuned | S03, S04 |
| Note readout | note only, note + octave + cents + Hz | idle, live, in tune | S03, S04, S06 |
| BPM control | slider, stepper, numeric input, tap tempo | default, dragging, invalid | S07, S12, S13 |
| Beat dots | 2 to 12 beats | accent, normal, muted, current beat | S07, S13 count-in |
| Segmented control | 2 to 5 options | default, selected, focus | S03 mode, S07 subdivision, S10 view, S11 mode |
| Chord diagram | vertical, horizontal fretboard, mirrored, small (thumbnail) | default, highlighted (current), dimmed (next) | S10, S11, S13, S14 |
| Root / quality picker | root row, quality list | default, selected | S09 |
| Answer option | text | default, correct, wrong, disabled | S11 |
| Practice track | chord blocks on a timeline with a now-line | upcoming, current, hit, miss, partial | S13 |
| Score card | stars 0 to 3, percentage, histogram | default, personal best | S14 |
| Permission card | mic | prompt, denied (with how-to-enable), no device | S02, S13 |
| Toggle / stepper | on/off, numeric | default, focus, disabled | S08, S15 |
| Toast | info, warning | shown, dismissed | "too noisy", "settings saved", "offline ready" |

## Inferred data model

Everything is stored on the device (no accounts in this slice).

```
Settings      leftHanded, a4Hz (default 440), inputDeviceId, noiseGate, latencyMs, theme, lastTab
              evidence: GuitarTuna listing "left-hand mode"; online tuner saves setting in browser (source 3)
              confidence: high for leftHanded and saved settings; a4Hz, latencyMs are guesses (standard in tuners and rhythm games)

Instrument    id, name, stringCount, layout (3+3 | in-line)
              evidence: source 1 instrument list, source 3 7- and 12-string
              confidence: high

Tuning        id, instrumentId, name, group (standard | drop | open | alternate | custom), strings[] (note + octave, low to high)
              evidence: source 3 groups and presets
              confidence: high

Chord         id, root (C..B), quality (maj, m, 5, 7, maj7, m7, sus2, sus4, aug, dim, dim7, 6, 9, add9, ...)
              evidence: source 5 quality list
              confidence: high

Voicing       id, chordId, frets[6] (-1 muted, 0 open, n), fingers[6], barre (fret, fromString, toString) | null, baseFret, difficulty
              evidence: source 5 diagram; standard chord diagram convention
              confidence: medium (fields are the standard way diagrams are drawn; the original's storage is not known)

MetronomePreset  bpm, meter (beats, unit), accents[] (accent | normal | mute), subdivision, sound, volume, countInBars, silentBars, ramp (step, everyBars, maxBpm), stopAfterBars
              evidence: source 4
              confidence: high

Exercise      id, name, chordIds[] (sequence), beatsPerChord, defaultBpm, bars
              evidence: sources 7, 8, 9 (scrolling track, chord changes)
              confidence: medium

Attempt       id, exerciseId, date, bpm, mode (practice | play), score, stars, accuracy, timingOffsetsMs[], perChord (hit, miss)
              evidence: sources 8, 9 (points, stars, timing grades)
              confidence: medium; exact scoring formula unknown (help article not read)

QuizStats     mode, chordSet, bestStreak, history[] (asked, answered, correct, date)
              evidence: source 6 streak
              confidence: medium
```

Relationships: Instrument 1-n Tuning; Chord 1-n Voicing; Exercise n-n Chord (ordered); Exercise 1-n Attempt; Settings 1 per device.

## Feature matrix

See `features.csv`. Must: 18, should: 18, could: 10, skip: 9 (55 rows). Rows with `original` = `no` are our own requirements or unconfirmed in the sources (offline PWA, A4 reference, latency calibration, alternative voicings, typed chord search, arpeggio playback, dark theme); `parity.py` does not score them.

## Out of scope (cannot or should not be cloned)

- The song catalogues: GuitarTuna's 20,000+ songs with chords, tabs and lyrics, and Yousician's licensed songs. Licensed content, not a feature.
- Yousician's 10,000+ lessons, exercises and video tutorials, and its learning path. Their content. Our exercises are written fresh.
- The chord voicing database itself. Chord shapes are musical facts, but the data set is authored here from theory and standard shapes, not copied.
- Accounts, subscriptions, paywalls, leaderboards and certificates. Not needed for personal use.
- Bass, singing, piano and the other instruments' lessons. Separate products.
- Their names, logos, mascots, sounds, colours and screen look. Rebranded later in the pack.

## Size

Screens 16, flows 10, entities 9. Hard parts:

1. Chord verification from the microphone in S13. Detecting one note (the tuner) is a solved problem (YIN or McLeod pitch method). Checking that a strummed chord matches the expected chord needs a pitch-class (chroma) comparison and onset detection, and must tolerate cheap phone mics and room noise. Verification of a known expected chord is much easier than open recognition, and that is the approach to take.
2. Timing accuracy in the browser: an audio-clock look-ahead scheduler for the metronome and track, plus measured input/output latency (S16) so early/late grades are fair. Bluetooth headphones add large delays.
3. Mobile browser audio quirks: audio only starts after a user gesture, iOS silent switch and standalone PWA microphone behaviour, screen lock stopping audio. These need testing on the user's actual phone.

Also: offline install (service worker), and low E (82 Hz) detection on small phone mics.

Size: M (a few weeks). The tuner, metronome and chord library are about a weekend each. The microphone-scored practice exercise carries most of the risk and should get a quick prototype early.
