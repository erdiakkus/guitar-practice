# Build log

| milestone | date | status | notes |
| --- | --- | --- | --- |
| M0 steps 1 to 7 | 2026-11-12 | done; step 8 (gate on real recordings) still open | details below |
| M1 vertical slice | 2026-11-12 | done locally; HTTPS deployment and iPhone check wait for the hosting decision | details below |
| M2 must-haves | 2026-11-28 | done locally; 16 of 17 must-haves (the practice chord check waits for M0 step 8) | details below |
| M3 should-haves | 2026-11-28 | done locally; every should-have; parity 90.3 | details below |
| M4 could-haves | 2026-11-28 | done locally; every could-have; parity 98.3; real-guitar and iPhone test next (user) | details below |
| M5 missing sections | 2026-11-29 | done locally; songs, learn, tools, progress, own look; parity 97.1 with songs and lessons now counted | details below |
| M6 chord path, backing, finger guide | 2026-11-29 | done; pushed to GitHub with M2 to M5 | details below |
| Tuner string gate | 2026-11-30 | done; the tuner reads plucked strings only | details below |

## Tuner string gate, 2026-11-29 to 2026-11-30

From the user: the tuner reacted to sounds that are not a guitar, where GuitarTuna reads only the guitar while tuning. The tuner now reads a sound only when it behaves like a plucked string (`tuner/string-gate.js`), in every mode including chromatic:

- Attack: the level jumps sharply over the last few blocks and well above the room's noise floor. The floor learns the room between notes only, so a long ringing note cannot raise it; the noise-gate setting stays as the lowest threshold.
- Peak then decay: a string is loudest in its first 120 ms. A sound louder than that early peak pauses the reading, and 2 dB louder is a swell (a voice, a blown or bowed note) and is dropped. From 1 s on, the loudest level of the last 0.7 s must stay under a line falling 1 dB a second from the peak (1 dB to spare); a sound above it is a held note (a hum, a whistle, a held beep) and is dropped until the next pluck. Taking the loudest level over 0.7 s follows the tops of a beating string and ignores its dips. Nothing is read in the first 120 ms.
- Overtones: a string rings with harmonics; a whistle or a sine beep is nearly one pure tone and is dropped.
- Near a string: in automatic mode a pitch more than 450 cents from every string is ignored; in manual mode, more than an octave from the chosen string.
- Pitch clarity (McLeod's NSDF peak) was already required by the pitch detector.

Basis in the literature: onset as a sharp rise in energy (Bello et al., IEEE TSAP 2005); the clarity measure of the McLeod pitch method (McLeod and Wyvill, ICMC 2005); exponential decay of string partials, so a straight line in dB (Valimaki et al.; Richardson et al., IOA 2008). Considered and not used: inharmonicity (f_n = n f0 sqrt(1 + B n^2), Rauhala et al.) is the one property only a stiff string has, but on guitar strings, nylon above all, the shift of the first partials is a few cents and cannot be measured reliably in a tuner's short window; a straight-line fit of dB against time was tried and dropped, because over one beat of a beating string its slope depends on where the beat is; a trained sound classifier (YAMNet has guitar classes, about 3.7 million weights) is heavy for an offline app and was left as a later option.

Measured on generated sounds: plucks on all six strings, a string 300 cents flat and a string sustaining at 1.5 dB a second are read from 0.18 s to the end of the note; strings beating at 0.5 to 3 Hz, up to 80 % deep, are read to the end when they decay 1.5 dB a second or faster (a 1 dB a second string with strong 1 to 1.5 Hz beats is read for 1.1 to 1.7 s); a whistle, a pure tone on A2, a 1 kHz beep, fan noise and a swelling hum are never read; a steady hum that starts suddenly on a string's pitch is dropped after about 1.1 s, a wobbling hum after 2.3 s, a voice-like tone with vibrato after 1.9 s. The settings favour real strings: cutting off a real string is worse than a second of a hum. Found on the way: the noise floor crept up during a long note and ended it early (now frozen while a note rings); the swell rule compared each block with the one before, so a slow swell slipped through (now compared with the early peak). 85 unit tests; `npm run check:app` 266 checks pass, every tuner reading going through the gate. Service worker 0.6.2.

Not tested: a real guitar and room. If a real string drops out early, the values to look at are `maxSlope` and `marginDb` in `GATE`; if a voice or a hum still gets through, a pitch-steadiness check (a voice wavers, a string holds its pitch) is the next step.

## M6, 2026-11-29

Plan: `plan-M6.md`, from the user: every chord in the app, a staged path in the usual learning order with a song test after each chord, songs with backing music to play along with, and a finger guide while playing. Decisions: echo cancellation when no headphones are used; backing = guitar part + melody; the next stage opens at one star, with a skip. Acceptance 1 to 8 met.

Done:
- Chords: add9, 7sus4, dim7, m7b5 and m6 added (open shapes and movable templates): 17 types x 12 roots = 204 chords, every voicing note-checked; the search knows their names (°7, ø, m7-5 and so on).
- Songs with melody: each lyric line carries its melody (`~` lines, `@n` repeats, pickups); a test checks every line's melody fills exactly its chords' beats and that most downbeats land on chord tones (the few misses are passing sevenths in the standard harmony). `arrange()` transposes a song and swaps or replaces chords, with a guard on what is replaced. Eleven songs with melody; Scarborough Fair left (well-known tune collected 1947, published 1960), Down in the Valley, Red River Valley and Home on the Range left until their melodies are checked against old sources.
- Backing band (`audio/backing.js`): the guitar part (down-up pattern in 4/4, bass then two strums in 3/4, a strum on every chord change), the bass (root and fifth) and the melody on a soft triangle tone, scheduled on the audio clock with the practice run through switchable gains; Stop silences what is already scheduled. The click only counts in when a song plays.
- Microphone: without headphones the microphone opens with echo cancellation (the session reopens it when the mode changes); the result says so.
- Finger guide: diagrams carry the finger number on each dot; on the play screen, the stage page, the song page and the library each finger has its own colour, with a legend; the track shows the strum pattern as arrows.
- Chord path (Learn tab): 37 stages in six levels (open chords, sevenths, F, first barre chords, colour chords, more types); each stage is learn the chord (diagram, sound, microphone check), practise the change from the chord before, and a song test arranged for that stage. A test checks that every stage's song uses only chords learned so far and contains the new one. The next stage opens at one star or a skip (`ga_path_v1`). The four M5 courses were replaced by the path; Progress shows the path by level.
- Service worker 0.6.0.
- Tests: 78 unit tests. `npm run check:app`: 266 checks pass, including the path's locking, the finger colours, the band actually playing during a test (20 strum and bass sounds and 17 melody notes in seven seconds), echo cancellation requested when headphones are off, and every screen at 390 and 1440 px.

Found and fixed: in 3/4 the change strum also hit the downbeat that belongs to the bass; the new legend pushed Play below the tab bar on a phone (diagram made smaller); a path test lit the Tools tab. Checks that were wrong rather than the app: the type count was still 12; one check read a page before its navigation finished; four seconds of a song is mostly count-in.

Not tested: how the band sounds, the echo cancellation with a real speaker and guitar, and the chord check on chords beyond the nine it was tuned on; all wait for the user's real test.

## M5, 2026-11-29

Plan: `plan-M5.md`, from the user's own GuitarTuna screenshots (saved in `replica/screens/*_user_guitartuna.png`) and the user's decision: every missing section, songs that need no licence only, and a more polished look in our own style. Acceptance 1 to 10 met.

Done:
- Shell: five tabs (Tune, Songs, Learn, Tools, Progress); metronome, chords and practice under Tools with their addresses unchanged; song runs light Songs.
- Tools hub: eleven tools in four groups; links open the tuning list, chromatic mode and ear training directly.
- Play the chord and Play chords from memory: a chord from a chosen set, each strum checked from the microphone; a miss names what was heard. Draw the chord: tap one finger per string on an empty grid; any shape with exactly the chord's notes and the root lowest is right. Custom practice: 2 to 4 of the nine checked chords, 2, 4 or 8 beats each, own best score.
- Songs: twelve public-domain songs (traditional, or published before 1900) with credits and our own arrangements in the nine checked chords (`data/songs.js`, inline chord marks parsed by `music/songsheet.js`); list with search and level; song page with diagrams, a lyric sheet with chords above the words, and a scored play-along that shows the current and next lyric line.
- Learn: four own courses, 26 lessons (`data/learn.js`): read, chord (diagram, sound, checked by the microphone), change (a two-chord run) and song (play along); done when the task is met or marked done (`ga_learn_v1`); next step on the Learn page.
- Progress: runs and minutes (this week and in all), lessons done, course progress, best scores, best streaks.
- Look: meter zones (in tune, close) and a glowing needle; a shaded headstock with drawn tuning keys and metal-look posts; depth on cards, a soft background glow, a frosted tab bar; generated covers for songs and courses (own patterns, no photos). No wood, no copied artwork, no brand colour.
- Service worker 0.5.0.
- Tests: 71 unit tests (song parsing and bar counts, chords limited to the checked nine, song and mixed runs, the draw check against every open shape, course data, progress summary). `npm run check:app`: 258 checks pass.

Found and fixed along the way, each now covered by a check: the tab bar kept four columns so Progress wrapped under the content; the draw grid's strings and frets were wiped by a more specific rule; the lyric segments shared a class name with the segmented control and showed as pills; a lesson released the microphone a practice run had just opened, so the run fell back to the microphone card; Stop on a lesson or custom run now returns there, and Play again keeps that; the shanty had two bars too many.

Not tested: real guitar, room and iPhone. Play the chord, from memory, chord lessons and every play-along rest on the chord check that still waits for M0 step 8.
Parity after M5 (`parity.py`): 97.1 / 100 over 48 rows (songs and lessons now counted as partial), must-haves 16 of 17.

## M4, 2026-11-28

Plan: `plan-M4.md`. Acceptance 1 to 10 met.

Done:
- Instruments: guitar, 7-string, 12-string, bass, 5-string bass and ukulele in the tuning sheet, each with its presets (`INSTRUMENTS`, `OTHER_TUNINGS` in `data/tunings.js`). The headstock draws any string count (posts 70 units apart, so pegs keep 44 px; six strings unchanged). Bass halves the sample rate before the pitch analysis (`instrumentPitch`), so a 2048-sample window covers 85 ms and reads B0. A 12-string's unison pair is marked tuned together. Custom tunings stay six-string guitar.
- Chords: typed search (`parseChordName`: enharmonic roots to the root row's spelling, suffix aliases such as min, -, M7, sus, °, +); a Diagram / Fretboard switch (`ui/fretboard.js`: neck to fret 12 or the shape's top fret, inlays, string names, barre, mirrored; on a phone the neck scrolls to the shape); Arpeggio playback.
- Quiz: a 20 s countdown per question (warning colour in the last 5 s; time out counts as wrong and shows the answer); setting kept.
- Practice: two single-note exercises (E minor pentatonic, C major scale; open position, up and down), judged by the pitch just after each onset (`practice/notes.js`), the current note shown on a fretboard. Streak multiplier (+1x every 4 hits up to 5x, reset by a miss) on the play screen and the longest streak on the result. Adaptive tempo switch (+5 BPM after 90 % or more, -5 under 60 %, within the exercise limits), with the next tempo on the result.
- Settings: theme (System / Light / Dark), applied at start and at once, browser bar colour included.
- Service worker 0.4.0.
- Tests: 65 unit tests, including the instrument ranges, the bass pitch at 31 Hz, the chord-name table, the fretboard parts, the multiplier sequence, adaptive tempo, scale fingering against the tuning, and synthetic scales at 44.1 and 48 kHz run through the onset and pitch path with every note a hit. `npm run check:app`: 190 checks pass.

Found and fixed along the way:
- The guitar tuner ignored pitches below 70 Hz, so the C2 of Drop C and C6 (65.4 Hz) could never be read; the floor is now 55 Hz (a range test per instrument guards it).
- In auto mode a reading that rounded to 0 cents said "in tune" above "Too high: loosen slowly"; now "In tune. Let it ring." (checked).
- Switches with long labels squeezed their track into a circle (checked: tracks stay 44 px).
- The phone fretboard was too small to read; it now keeps a readable width and scrolls to the shape (checked).
- A shadowed variable in the tuner showed "String NaN" during the build; caught by the first browser check.
- Two checks were wrong rather than the app: synthetic test notes that stopped dead made the onset detector fire early (real strings ring on), and the fake microphone's plucks happened to fall just outside every note window at 120 BPM (the check now runs at 110 BPM, where 10 of 24 notes were matched and judged by pitch, one of them a hit on A2).

Not tested: real guitar, bass and ukulele, real room, the iPhone; how the sounds actually sound. The user does the real test next.
Parity after M4 (`parity.py`): 98.3 / 100, must-haves 16 of 17 (the practice chord check waits for M0 step 8, the real recordings); every should-have and could-have done.

## M3, 2026-11-28

Plan: `plan-M3.md`. Acceptance 1 to 7 met.

Done:
- Tuner: Auto / Manual / Chromatic. Chromatic (S06) shows note, octave, cents and Hz with the same smoothing and hold (`Chromatic` in `tuner/tuner.js`). Reference tones (S04): a Play button for the chosen string in manual mode, and "Tune by ear instead" on the microphone card (pegs play their note, no microphone). Custom tunings (S05): editor in the tuning sheet, name plus six notes from B1 to E5, empty, duplicate or out-of-range input refused with messages, saved in `ga_settings_v1.customTunings`, deletable. A4 (432 to 446 Hz) and the noise gate drive the tuner, chromatic mode and the tones.
- Metronome: subdivisions (quarter, eighths, 16ths, triplets, swing 2:1), four synthesised sounds (click, wood, beep, soft) and volume through a per-run gain node, so Stop also silences clicks already scheduled. S08 sheet: count-in (0, 1, 2, 4 bars), silent bars (play N, mute M), tempo ramp (+R BPM every K bars up to a ceiling), stop after N bars. Rules in `barPlan` (pure, tested); the ramp re-anchors the scheduler on the bar line (`setBpm(bpm, anchor)`). Status line shows count-in, bar, tempo and silent bars. Start stays above the tab bar on phones; two columns on desktop.
- Chord quiz (S11, `#/chords/quiz`): by shape (diagram, name hidden) or by ear (strummed), eight chord sets, up to four answers, correct and wrong feedback with the right answer shown, score, streak, best streak per mode, last mode and set kept (`ga_quiz_v1`). Chord playback moved to `audio/chord-sound.js`, shared with the library.
- Practice: three more exercises (Em C G D; A D E; Am F C G), all from the nine M0 shapes so the chord check runs on what it was tuned on. Loop switch: the exercise repeats until Stop, laps added ahead of time, the result covers every change played; a loop part (one chord change back and forth) on longer exercises. Last 10 attempts on each card. A zero-point run now reads "No points scored yet", not "Not played yet".
- Settings (S15, `#/settings`, linked from every tool): left-handed, A4, noise gate, the delay in use and its source, backup to a JSON file and restore (checked before anything is written; a bad file changes nothing). Settings are checked on every load (`settings.js`).
- Latency (S16, `#/settings/latency`): speaker loopback (8 clicks 0.75 s apart, onsets from the microphone, at least 6 heard, spread under 25 ms) and strumming (8 clicks with a count-in, spread under 60 ms); result saved with its source, or refused with the reason; reset to the estimate. The practice result names the delay as measured or estimated.
- Platform: service worker 0.3.0.
- Tests: 54 unit tests. `npm run check:app`: 154 checks pass. New: reference tone, chromatic reading (A2 at 110.0 Hz), A4 446 Hz moving the target (A2 reads 23 cents flat), custom tuning errors, save, reload and delete, tune by ear; click times read from the audio clock for eighths, swing, count-in plus stop after 4 bars (exactly 20 clicks), silent bars (a 1.25 s gap) and the ramp (240, 260, then 280 BPM); click levels rendered offline; the whole quiz flow including a wrong answer and by-ear playback; loop laps and loop part; left-handed mirroring; backup export, a refused file and a restore; both latency tests with the fake microphone (the speaker test must refuse, the strumming test measured 11 to 13 ms and saved it); every new screen offline and at 390 and 1440 px.

Found by the checks or the screenshots, then fixed: chromatic hint said "Sharp" under "in tune"; subdivision labels were cut off; on desktop the sticky Start covered "More"; the wood click was about a sixth of the plain click's level and the beep was low (both raised, now checked); four-chord diagrams took two rows on a phone; an old latency result stayed on screen during a new measurement. Two checks were wrong rather than the app: the click recorder missed buffer sources (the wood sound), and the covered-control check flagged buttons whose centre was below the window.

Not tested: real guitar, real room, the iPhone, and how the sounds actually sound (levels only). The speaker loopback has only been seen to refuse; a successful loopback needs real speakers and a real microphone.
Parity after M3 (`parity.py`): 90.3 / 100, must-haves 16 of 17 (the practice row waits for M0 step 8); every should-have done. Left: seven could-haves (M4).

## M2, 2026-11-28

Plan: `plan-M2.md`. Acceptance 1 to 6 met.

Done:
- Tuner: Auto / Manual control (S04); in manual mode the pegs are buttons and the chosen string is the only target, however far off the pitch is ("Far too high: is this the right string?"). Tuning sheet (S05) with 16 tunings in Standard, Drop, Open and Alternate groups (`app/js/data/tunings.js`); tuning and mode saved in `ga_settings_v1.tuner`. Pegs are updated in place (`updateHeadstock`), so keyboard focus stays on a peg while the tuner runs.
- Metronome (S07, `app/js/views/metronome.js`): 20 to 300 BPM by slider, stepper and typed value (letters marked invalid and restored on blur; out-of-range numbers clamped), tap tempo (last four taps, reset after 2 s), meters 2/4 to 12/8 with compound accents on 1, 4, 7 and 10, beat dots cycling accent, normal and mute, the current beat lit from the audio clock. `BeatScheduler.setBpm` changes tempo while playing; the next beat follows the last scheduled one at the new period. Store `ga_metronome_v1` with a normaliser (`app/js/metronome/meter.js`): tempo clamped, meter checked, one accent per beat.
- Chords (S09, S10, `app/js/views/chords.js`): 12 roots and 12 chord types; diagram, voicing pager and strum playback. Catalogue (`app/js/data/voicings.js`): 9 M0 open shapes plus 20 more, and 22 movable E-shape and A-shape templates placed for every root (fret 17 limit). A test checks every voicing of all 144 chords: exact pitch classes, root lowest, fits five rows, fingers only on fretted strings. Choosing a chord rewrites the address with `replaceState`, so the picker keeps focus. Shared radio-group behaviour (`app/js/ui/radio.js`): click, arrow keys, Home and End.
- Practice: unchanged from M1 (grades, marks and result were already complete).
- Platform: service worker 0.2.0; the placeholder `views/stub.js` was removed now that every tab is real.
- Tests: 42 unit tests. `npm run check:app`: 71 checks pass, including manual mode, the tuning sheet and a reload, metronome tempo controls, tap tempo, accent cycling, beats lit in order while playing, every root and chord type drawn, the voicing pager and playback, offline loading of every screen, every screen at 390 and 1440 px with no horizontal scroll and no covered controls, and no console errors. Screenshots in `replica/build-screens/M2/`.

Found by looking at the screenshots, then fixed and covered by checks: on a 390 px phone the chord diagram and Play sat below the fold (chord types now scroll in one row on phones; Play is checked to sit above the tab bar); the unwrapped chip row then widened the page (grid column minimum set to 0); at 1440 px the 12 root buttons were squeezed into the picker column and B sat under the detail card (six columns there; a new check finds controls covered by others, confirmed to catch this case).

Not tested: real guitar, real room and the iPhone (need the user); audible quality of the strum and the click (checked only that playback starts without errors).
Parity after M2 (`parity.py`): 58.5 / 100, must-haves 16 of 17. The open must-have is the practice row, which stays partial until the chord check is validated on real recordings (M0 step 8).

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
