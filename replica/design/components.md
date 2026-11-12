# Components

Tokens: `tokens.json` (generated into `app/css/tokens.css` by `tools/make-tokens.js`). Components use CSS variables only, never raw hex or pixel values outside the token scale. Every interactive part is a real `<button>`, `<input>` or link, reachable by keyboard, with a visible focus ring (2 px `--focus`, 2 px offset). Minimum tap target 44 px. Motion respects `prefers-reduced-motion`.

Icons: our own SVG set (`app/js/ui/icons.js`), 24 px grid, 2 px stroke, round caps, `currentColor`. Decorative icons get `aria-hidden="true"`; icon-only buttons get an `aria-label`. No third-party icon files.

Fonts: system stack, tabular numerals for every changing number (BPM, cents, Hz, score, timer).

Look, decided against the references: no photographic textures, no wood headstock, no mint green. Flat shapes, one accent, functional colours only where they carry meaning (in tune, close, far; hit, miss).

```
Tab bar
  variants  4 tabs: Tuner, Metronome, Chords, Practice (icon above label)
  states    default (text-muted), active (accent icon and label, aria-current="page"), focus-visible
  tokens    bg surface, top border border, height layout.tabbar plus safe-area inset, label xs/500
  a11y      <nav aria-label="Tools"> with links; active link has aria-current
  layout    bottom of the screen below md; left rail at lg and up
  used on   S01 (all tool screens)

Top bar
  variants  title only; back + title; title + trailing icon button (settings, more)
  states    default
  tokens    height layout.header, title lg/600, bg bg
  a11y      title is the page <h1>; back is a link with aria-label "Back"
  used on   S03 to S16

Button
  variants  primary, secondary, ghost, danger; icon-only (round)
  sizes     sm 32px, md 44px, lg 56px (Start on metronome and practice)
  states    default, hover, active (scale .98), focus-visible, disabled (opacity .45, no pointer), busy (spinner replaces icon, label kept)
  tokens    primary: bg accent, text on-accent; secondary: bg surface-raised, text text; ghost: transparent, text text, hover surface-raised; danger: text danger
            radius pill, font base/600, padding 0 space-5
  a11y      <button type="button">; busy sets aria-busy="true"; icon-only needs aria-label
  used on   S02, S07, S11, S12, S13, S14, S16

Segmented control
  variants  2 to 6 options, text or icon + text
  states    default, selected (bg surface, text text, shadow card), hover, focus-visible, disabled
  tokens    track bg surface-raised, radius pill, option sm/600, height 36px
  a11y      role="radiogroup" with role="radio" buttons and aria-checked; arrow keys move selection
  used on   S03 (auto/manual), S07 (subdivision, sound), S08 (count-in, silent bars), S10 (diagram/fretboard), S11 (shape/ear)

Toggle switch
  states    off, on (track accent), focus-visible, disabled
  tokens    track 44x26, knob 20, off track border-input, on track accent
  a11y      <button role="switch" aria-checked>; label is visible text beside it
  used on   S03 (auto), S08, S15

Slider
  variants  plain; with min/max labels
  states    default, dragging, focus-visible, disabled
  tokens    track 6px surface-raised, fill accent, thumb 24px accent with 3px bg ring
  a11y      native <input type="range">; arrow keys step 1, PageUp/PageDown step 10; aria-valuetext "120 beats per minute"
  used on   S07 (BPM, volume), S13 (practice tempo), S15 (noise gate)

Stepper
  variants  number with minus and plus buttons; optional typed input
  states    default, at min or max (that button disabled), invalid typed value (border danger, value restored on blur)
  tokens    buttons icon-only secondary sm, value lg/700 tabular
  a11y      buttons labelled "Decrease tempo" / "Increase tempo"; typed input is <input inputmode="numeric">
  used on   S07, S08, S12, S15

Big numeral
  variants  hero (BPM, detected note), display (score)
  states    idle (text-muted), live (text), in tune (success)
  tokens    hero 72/72/700 tabular, unit label xs/500 text-muted uppercase
  a11y      wrapped in an element with aria-live="polite" only where a change matters (tuner note on string change, not every frame)
  used on   S03, S06, S07, S14

Beat dots
  variants  2 to 12 dots; small (count-in on S13)
  states    accent (filled ring, larger), normal (ring), muted (dashed ring, dim), current (filled accent), focus-visible
  tokens    dot 28px, ring 2px border-input, current fill accent, gap space-3
  a11y      each dot is a button "Beat 2, normal" cycling accent > normal > muted on Enter/Space; current beat is not announced (too frequent)
  used on   S07, S13

Card / Tile
  variants  card (content container), tile (large tappable choice with icon, title, subtitle)
  states    default, hover (surface-raised), focus-visible, selected (2px accent border), locked is not used (nothing is paid)
  tokens    bg surface, radius md, padding space-5, title base/600, subtitle sm text-muted
  a11y      tiles are buttons or links; selected uses aria-pressed or aria-current
  used on   S05, S11 (mode and level), S12, S14

List row
  variants  title + trailing detail (tuning name + notes); with check mark when selected; section header
  states    default, hover, selected (check icon, text accent), focus-visible
  tokens    height 48px, title sm/600, detail sm mono text-muted, section header xs/600 uppercase text-muted
  a11y      list of buttons inside a role="radiogroup" per section, or a plain list of links
  used on   S05, S12, S15

Sheet
  variants  bottom sheet below md; centred dialog at md and up
  states    closed, opening, open, closing
  tokens    bg surface, radius lg (top corners on mobile), shadow pop, backdrop rgba(0,0,0,.5)
  a11y      native <dialog> with showModal(); Esc closes; focus moves to the title and returns to the opener; inert background
  used on   S05 (tuning picker), S08 (training options), S02 (permission explainer)

Tuner meter
  variants  string meter (auto/manual), chromatic (wider range, octave shown)
  states    listening (no signal: needle centred, dim, "Play a string"), live (needle at cents, colour by distance), in tune (needle centred, success, check), too noisy (warning text)
  tokens    arc track border, ticks text-muted, needle colour from tuner.roles (in-tune <= 5 cents success, <= 15 warning, else danger), motion.meter
  a11y      role="meter" aria-valuemin=-50 aria-valuemax=50 aria-valuenow=cents aria-valuetext "12 cents sharp"; a polite live region announces only in tune / string changes
  used on   S03, S04, S06

Headstock
  variants  3+3 (default), mirrored (left-handed)
  states    peg idle, peg target (accent ring), peg tuned (success fill with check)
  tokens    body surface-raised with border, strings text-muted 1.5px, note buttons 44px round secondary
  a11y      the six note buttons are the controls ("String 6, E2, tuned"); the drawing itself is aria-hidden
  used on   S03, S04

Note readout
  variants  note only; note + octave + cents + Hz (chromatic)
  states    idle (dash), live, in tune
  tokens    note hero, octave lg text-muted, cents and Hz sm mono tabular
  used on   S03, S04, S06

Chord diagram
  variants  vertical (default, as on S10), horizontal (quiz cards), small thumbnail (track, results), mirrored (left-handed)
  states    default, current (accent outline), next (dimmed .6), correct / wrong (quiz feedback border)
  parts     nut (thick line) or base-fret label ("5fr") when baseFret > 1; X and O above the nut; finger dots with numbers; barre as a rounded bar
  tokens    grid border-input, nut text, dots text with number in bg, X/O text-muted, label sm/600
  a11y      SVG role="img" with aria-label "C major: x 3 2 0 1 0, fingers 3 2 1"
  used on   S10, S11, S13, S14

Root and quality picker
  variants  root row (12 buttons, sharps by default, flat names in labels where common) and quality list (chips)
  states    default, selected (accent), focus-visible
  tokens    root buttons 44px sm/600, chips pill
  a11y      two radiogroups with labels "Root" and "Chord type"; arrow keys move within each
  used on   S09

Answer option
  states    default, hover, focus-visible, correct (success border and check), wrong (danger border and x), disabled after answering
  tokens    bg surface-raised, radius md, height 56px, label lg/600
  a11y      buttons; result announced in a polite live region ("Correct, D major")
  used on   S11

Progress bar
  variants  countdown (quiz), session progress (practice), level (input meter on S02 and S16)
  states    running, paused, low (countdown under 5 s: warning), done
  tokens    track surface-raised 6px, fill accent (or warning), radius pill
  a11y      role="progressbar" with aria-valuenow; countdown not announced every second
  used on   S02, S11, S13, S16

Practice track
  variants  landscape (phone sideways, desktop), portrait (phone upright, shorter track with larger current chord)
  parts     now-line (accent, 3px) at 25 % from the left; chord blocks on one lane, width = beats; beat ticks; bar numbers; count-in beat dots
  states    upcoming (surface-raised), current (accent outline), hit (success fill), late or early (warning edge marker), miss (danger outline, struck name), paused (dimmed, overlay with resume)
  tokens    lane height 64px, block radius sm, chord name lg/700, grade label sm/700
  a11y      the track is aria-hidden; a visually hidden live region announces the next chord one beat early ("Next: C") and the result after each change only if the user turns on spoken feedback (off by default)
  used on   S13
  note      deliberately not a tablature lane with fret-number pills (the Yousician look); ours is a chord-block timeline

Score card
  parts     stars 0 to 3, score display, accuracy %, timing split (early, on time, late) as a three-segment bar, per-chord list
  states    default, personal best (accent badge "New best")
  tokens    stars warning when earned, border-input when not
  a11y      stars read as "2 of 3 stars"
  used on   S14

Permission card
  variants  prompt, denied (steps to re-enable for the detected browser), no device, insecure (not HTTPS)
  tokens    card, icon mic / mic-off, primary button
  a11y      heading + paragraph + button; focus moves to the heading when it appears
  used on   S02, S13

Toast
  variants  info, warning, success
  states    shown (auto hide 4 s, longer if focused), dismissed
  tokens    bg surface-raised, shadow pop, radius md, sm text
  a11y      role="status" (info, success) or role="alert" (warning)
  used on   all ("Ready to use offline", "Too noisy: move closer", "Settings saved")
```

Icon set (own drawings): tuner (tuning fork), metronome, chords (grid with dot), practice (target), settings (sliders), mic, mic-off, play, pause, stop, plus, minus, back (chevron left), speaker, check, close (x), star, info, alert.
