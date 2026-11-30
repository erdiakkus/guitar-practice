# String gate: how the tuner hears only the guitar

The tuner reads a pitch only when the sound behaves like a plucked string. Five tests, all on the device and all cheap enough to run on every analysis frame, decide this. Code: `app/js/tuner/string-gate.js` (tests 1 to 4) and `app/js/tuner/tuner.js` (test 5); thresholds in `GATE`.

Notation: L(t) is the RMS level of one 1024-sample block (about 21 ms), F the room's noise floor, t_a the time of the attack, P the peak level since the attack (reached at t_p), f the detected pitch.

## 1. Sharp start (onset)

A new note opens the gate when

    L(t) > max(G, 4 F)   and   L(t) > 2.2 x mean(L over the previous 3 blocks)

G is the user's noise-gate setting. F follows the room between notes only: F <- F + 0.3 (L - F) when L < F, F <- F + 0.01 (L - F) otherwise, and it is frozen while a note rings, so a long note cannot raise it. A fan, a hum fading in or a slow crescendo never opens the gate.

Basis: onset as a sudden rise in energy (Bello et al., IEEE Transactions on Speech and Audio Processing, 2005).

## 2. Peak, then decay (envelope)

A string is loudest at once and then decays exponentially, so its level in dB falls on a straight line.

- Early peak: E = max L(t) for t_a <= t <= t_a + 120 ms.
- Swell: after 120 ms, any L > E pauses the reading; L > 1.25 E (2 dB) closes the gate. Catches a voice or a blown note that grows.
- Held note: from 1 s after the attack, with T = max L over the last 0.7 s,

      T > P x 10^((-1.0 dB/s x (t - t_p) + 1 dB) / 20)   closes the gate.

  Taking the maximum over 0.7 s follows the tops of a beating string (two near-equal vibrations of one string make its level pulse) and ignores its dips. Catches a hum, a held whistle or beep, a sustained voice.
- End: L < max(G, 1.6 F) ends the note; 6 s after the attack the gate closes anyway.

Basis: exponential decay of string partials (Valimaki et al.; Richardson et al., Institute of Acoustics, 2008).

## 3. Overtones (harmonicity)

On the Hann-windowed spectrum M (8192 points), with m(x) the largest |M| within 3 % of frequency x:

    H = sum over h = 2..6 of m(h f)  /  m(f)  >=  0.12

A whistle or a sine beep is nearly one pure tone (H near 0); plucked strings measured 1.6 to 7.9.

## 4. Steady pitch (Theil-Sen waver)

A string's pitch only glides smoothly: a few cents down as it quietens (tension modulation), or one way while a peg turns. A voice wavers 5 to 7 times a second by about 50 to 100 cents (vibrato, Sundberg and later studies), and a whistle wanders.

Take the last 8 pitch readings (about 0.35 s) as (t_i, c_i), with c_i the cents from the first reading folded to within half an octave (so an octave slip is one bad reading, not a jump of 1200 cents). Fit the Theil-Sen line (Theil 1950, Sen 1968):

    s = median over i < j of (c_j - c_i) / (t_j - t_i)
    b = median of (c_i - s t_i)
    W = median of |c_i - b - s t_i|

Read only when W <= 6 cents, and only once 4 readings exist. The medians make it robust: up to about 29 % of readings can be wrong (a fifth, a noise burst) without tilting the line.

Measured: strings, beating strings, the pluck glide and peg turns of -100 and +200 cents give W under 4 cents (under 4 for 90 % of readings even in loud room noise); sung vibrato from 20 to 100 cents gives a median W of 11 to 54.

## 5. Near a string

Automatic mode ignores a pitch more than 450 cents from every string of the tuning; manual mode ignores one more than 1200 cents from the chosen string. The pitch detector itself also requires a clear pitch: the normalised square difference peak of the McLeod pitch method is at least 0.8 (McLeod and Wyvill, 2005).

## What it does, measured on generated sounds

| Sound | Result |
|---|---|
| Plucks on all six strings, a string 300 cents flat, a long-sustaining string | read from about 0.31 s after the pluck to the end of the note |
| Strings beating at 0.5 to 3 Hz, up to 80 % deep, decaying 1.5 dB/s or faster | read to the end |
| Pluck glide, peg turned 100 cents down or 200 cents up while ringing | read throughout |
| Whistle, pure tone on A2, 1 kHz beep, fan noise, a hum swelling in | never read |
| Sung note with vibrato (20 to 100 cents), even starting sharply and fading | never read |
| Steady hum or voice-like tone starting suddenly on a string's pitch | dropped after 1 to 2 s by the decay test |
| Sung note held dead straight, starting sharply and fading like a string | read; nothing in the sound separates it from a string at this scale |

## Not used

- Inharmonicity, f_n = n f0 sqrt(1 + B n^2) (Rauhala et al.): the one property only a stiff string has, but on guitar strings, nylon above all, the shift of the low partials is a few cents and cannot be measured in a tuner's short window.
- A least-squares fit of level or pitch: one bad reading or one beat of a beating string tilts it; the maximum-of-tops and Theil-Sen forms above replace it.
- A trained sound classifier (YAMNet has guitar classes, about 3.7 million weights): heavy for an offline app; the next step only if a real room shows the rules are not enough.

## Settings to look at after the real test

- A real string drops out early: `maxSlope`, `marginDb` (decay), `maxWaverCents` (steadiness).
- A voice or a hum gets through: `maxWaverCents` down, `flatMs` down.
- The first reading feels slow: `minFrames` (4 readings, about 0.13 s of the 0.31 s).
