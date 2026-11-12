# M0 evaluation

Run: 2026-11-12T01:22:03.522Z. Candidates: all nine chords (C G D A E Am Em Dm F).
Synthetic noise: synthetic (soft noise and 50 Hz hum).

| group | rate | strums | onset recall | accepted | wrong chord accepted | timing median | false onsets | verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| synth-44100 | 44100 | 90 | 100.0 % | 100.0 % | 0.0 % | 0.3 ms | 0 | pass |
| synth-48000 | 48000 | 90 | 100.0 % | 100.0 % | 0.0 % | 0.2 ms | 0 | pass |

Gate: accepted >= 90.0 %, wrong chord accepted <= 5.0 %, onset recall >= 95.0 %, timing median < 25 ms (timing only where onset times are known).

## synth-44100: confusion (rows played, columns best match)

| played | C | G | D | A | E | Am | Em | Dm | F |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C | 10 |  |  |  |  |  |  |  |  |
| G |  | 10 |  |  |  |  |  |  |  |
| D |  |  | 10 |  |  |  |  |  |  |
| A |  |  |  | 10 |  |  |  |  |  |
| E |  |  |  |  | 10 |  |  |  |  |
| Am |  |  |  |  |  | 10 |  |  |  |
| Em |  |  |  |  |  |  | 10 |  |  |
| Dm |  |  |  |  |  |  |  | 10 |  |
| F |  |  |  |  |  |  |  |  | 10 |

- synth/44100/synth_C.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_G.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_D.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_A.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_E.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_Am.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_Em.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_Dm.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/44100/synth_F.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted

## synth-48000: confusion (rows played, columns best match)

| played | C | G | D | A | E | Am | Em | Dm | F |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C | 10 |  |  |  |  |  |  |  |  |
| G |  | 10 |  |  |  |  |  |  |  |
| D |  |  | 10 |  |  |  |  |  |  |
| A |  |  |  | 10 |  |  |  |  |  |
| E |  |  |  |  | 10 |  |  |  |  |
| Am |  |  |  |  |  | 10 |  |  |  |
| Em |  |  |  |  |  |  | 10 |  |  |
| Dm |  |  |  |  |  |  |  | 10 |  |
| F |  |  |  |  |  |  |  |  | 10 |

- synth/48000/synth_C.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_G.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_D.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_A.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_E.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_Am.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_Em.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_Dm.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted
- synth/48000/synth_F.wav: 10/10 strums, 10 accepted, 0 wrong chord accepted

## Sanity probe (2026-11-12)

- Mislabel check: the 10 synthetic C strums judged as G: 0 accepted. The scorer can fail, so 100 % above is not a broken measurement.
- Headroom: 20 strums per chord with every string detuned at random by up to 15 cents and white noise about 10 times the fixture level, candidates all nine chords. 179 of 180 accepted. Narrowest margins: C 0.034 (rival Am), Am 0.037 (rival C), Dm -0.002 (one strum taken as D). The margin threshold is 0.03, so C/Am and Dm/D are the pairs to watch in the real recordings.
- Synthetic strings are ideal (exact harmonics, no body resonance, no fret buzz). These numbers are a floor check of the code, not the gate.
