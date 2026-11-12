// Showcase of every primitive in every state. Not part of the shipped app.
import { icon, ICON_NAMES } from '../app/js/ui/icons.js';
import { renderChord } from '../app/js/ui/chord-diagram.js';
import { renderMeter, setMeter } from '../app/js/ui/meter.js';
import { renderHeadstock } from '../app/js/ui/headstock.js';

const C = { name: 'C', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barre: null, baseFret: 1 };
const G = { name: 'G', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], barre: null, baseFret: 1 };
const D = { name: 'D', frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], barre: null, baseFret: 1 };
const F = { name: 'F', frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 }, baseFret: 1 };
const Bm7 = { name: 'Bm7', frets: [-1, 2, 4, 2, 3, 2], fingers: [0, 1, 3, 1, 2, 1], barre: { fret: 2, from: 1, to: 5 }, baseFret: 2 };
const STD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

const section = (title, html) => `<section><h2>${title}</h2>${html}</section>`;
const COLOURS = ['bg', 'surface', 'surface-raised', 'border', 'border-input', 'text', 'text-muted', 'accent', 'on-accent', 'focus', 'success', 'warning', 'danger'];

const html = [
  section('Colour roles', `<div class="swatches">${COLOURS.map((c) => `<div><div class="swatch" style="background:var(--${c});height:40px"></div><span class="xs">${c}</span></div>`).join('')}</div>`),

  section('Type', `<div class="stack">
    <div class="hero-num">120</div><div class="unit">BPM</div>
    <p style="font-size:var(--fs-display);line-height:var(--lh-display);font-weight:700">Display 40</p>
    <p style="font-size:var(--fs-xl);line-height:var(--lh-xl);font-weight:700">Extra large 28</p>
    <h2>Large 20 semibold</h2><p>Base 16 regular. Pluck a string and let it ring.</p>
    <p class="small muted">Small 14 muted. Standard tuning, E A D G B E.</p>
    <p class="label-caps">Section label</p></div>`),

  section('Icons', `<div class="row">${ICON_NAMES.map((n) => `<span title="${n}" style="display:inline-grid;place-items:center;width:44px;height:44px">${icon(n)}</span>`).join('')}</div>`),

  section('Buttons', `<div class="stack">
    <div class="row"><button class="btn primary lg" type="button">${icon('play')}Start</button>
      <button class="btn primary" type="button">Allow microphone</button>
      <button class="btn" type="button">Tap tempo</button>
      <button class="btn ghost" type="button">Use reference tones</button>
      <button class="btn danger" type="button">Reset data</button></div>
    <div class="row"><button class="btn sm" type="button">Small</button>
      <button class="btn icon" type="button" aria-label="Back">${icon('back')}</button>
      <button class="btn icon sm" type="button" aria-label="Decrease">${icon('minus')}</button>
      <button class="btn primary" type="button" disabled>Disabled</button>
      <button class="btn primary" type="button" aria-busy="true">${icon('practice')}Listening</button></div></div>`),

  section('Segmented control, switch, slider, stepper', `<div class="stack">
    <div class="seg" role="radiogroup" aria-label="Subdivision">${['Quarter', 'Eighth', '16th', 'Triplet', 'Swing'].map((t, i) => `<button type="button" role="radio" aria-checked="${i === 0}">${t}</button>`).join('')}</div>
    <div class="row"><button class="switch" type="button" role="switch" aria-checked="true"><span class="track"></span>Auto string detection</button>
      <button class="switch" type="button" role="switch" aria-checked="false"><span class="track"></span>Left-handed</button></div>
    <label class="slider"><span class="small muted num">20</span><input type="range" min="20" max="300" value="120" aria-label="Tempo" aria-valuetext="120 beats per minute"><span class="small muted num">300</span></label>
    <div class="row"><div class="stepper"><button class="btn icon sm" type="button" aria-label="Decrease tempo">${icon('minus')}</button><span class="value">120</span><button class="btn icon sm" type="button" aria-label="Increase tempo">${icon('plus')}</button></div>
      <div class="stepper"><input inputmode="numeric" value="999" aria-invalid="true" aria-label="Tempo"></div><span class="small muted">invalid typed value</span></div></div>`),

  section('Beat dots', `<div class="stack"><div class="beats" id="beats">${['accent', 'normal', 'normal', 'mute'].map((l, i) => `<button type="button" data-level="${l}" class="${i === 1 ? 'now' : ''}" aria-label="Beat ${i + 1}, ${l}"></button>`).join('')}</div>
    <div class="beats small">${[1, 2, 3, 4].map((i) => `<button type="button" data-level="normal" class="${i <= 2 ? 'now' : ''}" aria-label="Count-in ${i}"></button>`).join('')}</div></div>`),

  section('Tuner meter (idle, far flat, close sharp, in tune)', `<div class="demo-grid" id="meters">${[null, -32, 11, 2].map((c) => `<div data-cents="${c}">${renderMeter()}</div>`).join('')}</div>`),

  section('Headstock and note readout', `<div class="demo-grid">
    <div>${renderHeadstock({ notes: STD, states: ['tuned', 'tuned', 'target'] })}
      <div class="readout"><span class="hero-num">D</span><span class="octave">3</span><div class="detail">146.8 Hz, 4 cents flat</div></div></div>
    <div>${renderHeadstock({ notes: STD, mirror: true })}<p class="center small muted">Left-handed</p></div></div>`),

  section('Chord diagrams', `<div class="row" style="align-items:flex-start">
    <div class="chord-card">${renderChord(C)}</div>
    <div class="chord-card current">${renderChord(F)}</div>
    <div class="chord-card next">${renderChord(Bm7)}</div>
    <div class="chord-card">${renderChord(D, { mirror: true })}<span class="xs muted">mirrored</span></div>
    <div class="chord-card correct">${renderChord(G, { orientation: 'horizontal' })}</div>
    <div class="chord-card wrong">${renderChord(D, { orientation: 'horizontal' })}</div></div>`),

  section('Root and quality picker', `<div class="stack">
    <div class="roots" role="radiogroup" aria-label="Root">${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((r) => `<button type="button" role="radio" aria-checked="${r === 'C'}">${r}</button>`).join('')}</div>
    <div class="chips" role="radiogroup" aria-label="Chord type">${['major', 'minor', '5', '7', 'maj7', 'm7', 'sus2', 'sus4', 'dim', 'aug', 'add9'].map((q) => `<button type="button" role="radio" aria-checked="${q === 'major'}">${q}</button>`).join('')}</div></div>`),

  section('Tiles and list rows', `<div class="stack">
    <div class="tiles"><button class="tile" type="button" aria-pressed="true">${icon('chords')}<span>From the shape</span><span class="sub">See a diagram, name the chord</span></button>
      <button class="tile" type="button">${icon('speaker')}<span>By ear</span><span class="sub">Hear a chord, name it</span></button>
      <button class="tile" type="button"><span>Open major</span><span class="sub">G D C A E</span></button></div>
    <ul class="list card" style="padding:0" role="radiogroup" aria-label="Tuning">
      <li class="section label-caps">Standard</li>
      <li><button type="button" role="radio" aria-checked="true">Standard<span class="detail">E A D G B E</span>${icon('check', { cls: 'check' })}</button></li>
      <li class="section label-caps">Drop</li>
      <li><button type="button" role="radio" aria-checked="false">Drop D<span class="detail">D A D G B E</span>${icon('check', { cls: 'check' })}</button></li>
      <li><button type="button" role="radio" aria-checked="false">Half step down<span class="detail">Eb Ab Db Gb Bb Eb</span>${icon('check', { cls: 'check' })}</button></li></ul></div>`),

  section('Quiz answers and progress', `<div class="stack" style="max-width:420px">
    <div class="progress"><span style="--value:62%"></span></div>
    <div class="progress low"><span style="--value:18%"></span></div>
    <div class="answers"><button class="answer correct" type="button" disabled>${icon('check')}D</button><button class="answer" type="button" disabled>G</button>
      <button class="answer wrong" type="button" disabled>${icon('close')}A</button><button class="answer" type="button">E</button></div></div>`),

  section('Practice track', `<div class="track" aria-hidden="true">
    <span class="bar-no" style="left:8px">1</span><span class="bar-no" style="left:200px">2</span><span class="bar-no" style="left:392px">3</span>
    <div class="lane"><div class="block hit" style="width:192px">G</div><div class="block late" style="width:192px">C</div><div class="block current" style="width:192px">G</div><div class="block" style="width:192px">C</div></div>
    <div class="ticks">${Array.from({ length: 16 }, (_, i) => `<i style="left:${i * 48}px"></i>`).join('')}</div>
    <span class="now"></span><span class="grade" style="left:25%">On time</span></div>
    <div class="track" aria-hidden="true" style="margin-top:var(--sp-3)"><div class="lane"><div class="block miss" style="width:192px">Am</div><div class="block" style="width:192px">F</div></div><span class="now"></span></div>`),

  section('Score card', `<div class="card stack" style="max-width:420px">
    <div class="row" style="justify-content:space-between"><div class="stars" role="img" aria-label="2 of 3 stars">${icon('star', { cls: 'on' })}${icon('star', { cls: 'on' })}${icon('star')}</div><span class="badge">New best</span></div>
    <div><span style="font-size:var(--fs-display);font-weight:700" class="num">840</span> <span class="muted">points, 86 % accuracy</span></div>
    <div class="split"><span class="early" style="flex:2"></span><span class="on" style="flex:9"></span><span class="miss" style="flex:1"></span></div>
    <div class="row xs muted" style="justify-content:space-between"><span>Early 2</span><span>On time 9</span><span>Missed 1</span></div></div>`),

  section('Permission cards', `<div class="demo-grid">
    <div class="card perm">${icon('mic')}<h3>The tuner needs to hear your guitar</h3><p class="small muted">Sound is analysed on this device and never recorded or sent anywhere.</p><button class="btn primary" type="button">Allow microphone</button><button class="btn ghost sm" type="button">Use reference tones instead</button></div>
    <div class="card perm denied">${icon('mic-off')}<h3>Microphone is blocked</h3><p class="small muted">Open the site settings in your browser, allow the microphone, then come back.</p><button class="btn" type="button">Try again</button></div></div>`),

  section('Toasts', `<div class="stack" style="align-items:flex-start">
    <div class="toast info" role="status">${icon('info')}Ready to use offline</div>
    <div class="toast warning" role="alert">${icon('alert')}Too noisy: move closer to the guitar</div>
    <div class="toast success" role="status">${icon('check')}Settings saved</div></div>`),

  section('Sheet', `<button class="btn" type="button" id="open-sheet">Open tuning picker</button>
    <dialog class="sheet" id="sheet" aria-labelledby="sheet-title"><div class="sheet-head"><h2 id="sheet-title">Tuning</h2><button class="btn icon" type="button" aria-label="Close" id="close-sheet">${icon('close')}</button></div>
    <ul class="list"><li><button type="button" role="radio" aria-checked="true">Standard<span class="detail">E A D G B E</span>${icon('check', { cls: 'check' })}</button></li></ul></dialog>`),

  section('Tab bar', `<nav class="tabbar static" aria-label="Tools">
    <a href="#" aria-current="page">${icon('tuner')}Tuner</a><a href="#">${icon('metronome')}Metronome</a><a href="#">${icon('chords')}Chords</a><a href="#">${icon('practice')}Practice</a></nav>`),
].join('');

document.getElementById('root').innerHTML = html;

// Meters: apply each demo state
document.querySelectorAll('#meters > div').forEach((wrap) => {
  const c = wrap.dataset.cents;
  setMeter(wrap.querySelector('.meter'), c === 'null' ? null : Number(c));
});

// Slider fill
document.querySelectorAll('input[type="range"]').forEach((r) => {
  const sync = () => r.style.setProperty('--fill', `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
  r.addEventListener('input', sync); sync();
});

// Radio groups (segmented, roots, chips, list)
document.addEventListener('click', (e) => {
  const radio = e.target.closest('[role="radio"]');
  if (radio) {
    const group = radio.closest('[role="radiogroup"]');
    group.querySelectorAll('[role="radio"]').forEach((b) => b.setAttribute('aria-checked', String(b === radio)));
    if (group.id === 'theme') document.documentElement.dataset.theme = radio.dataset.theme;
  }
  const sw = e.target.closest('[role="switch"]');
  if (sw) sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
  const dot = e.target.closest('#beats button');
  if (dot) {
    const next = { accent: 'normal', normal: 'mute', mute: 'accent' }[dot.dataset.level];
    dot.dataset.level = next;
    dot.setAttribute('aria-label', dot.getAttribute('aria-label').replace(/\w+$/, next));
  }
  if (e.target.closest('#open-sheet')) document.getElementById('sheet').showModal();
  if (e.target.closest('#close-sheet')) document.getElementById('sheet').close();
});

// Start in the theme given by ?theme=, else dark
const theme = new URLSearchParams(location.search).get('theme') || 'dark';
document.documentElement.dataset.theme = theme;
document.querySelectorAll('#theme [role="radio"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === theme)));
