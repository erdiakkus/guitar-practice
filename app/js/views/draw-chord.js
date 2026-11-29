// Draw the chord: a chord name and an empty diagram. Tap a fret to place a finger (one per string),
// tap the marker above the nut to switch a string between open and muted. Check accepts any shape
// whose notes are the chord's with the root lowest.
import { DRAW_CHORDS, DRAW_FRETS, shapeMatches, exampleShape } from '../tools/draw.js';
import { chordName, chordLongName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

export const drawChordView = {
  enter(el) {
    const mirror = store.load('ga_settings_v1').leftHanded;
    let chord = null, frets = [], score = 0, tries = 0, streak = 0, checked = false;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/tools" aria-label="Back">${icon('back')}</a><h1>Draw the chord</h1></header>
      <div class="row quiz-status small"><span>Right <strong class="num" id="dc-score">0 of 0</strong></span><span>Streak <strong class="num" id="dc-streak">0</strong></span></div>
      <section class="card stack quiz-card" aria-labelledby="dc-name">
        <h2 class="chord-name-big" id="dc-name" tabindex="-1"></h2>
        <p class="small muted center" id="dc-long"></p>
        <div class="draw-wrap"><div class="draw-grid" id="dc-grid" role="group" aria-label="Chord grid: frets 1 to ${DRAW_FRETS}, strings from 6 to 1"></div><div class="draw-answer" id="dc-answer"></div></div>
        <p class="small center" id="dc-feedback" role="status">Tap the frets to place your fingers. Tap above the nut to mute a string.</p>
      </section>
      <div class="row"><button class="btn primary" type="button" id="dc-check">${icon('check')}Check</button><button class="btn" type="button" id="dc-next">Next chord</button><button class="btn ghost" type="button" id="dc-clear">Clear</button></div></div>`;
    const $ = (s) => el.querySelector(s);
    const grid = $('#dc-grid');
    const order = mirror ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5]; // string index in each column

    function render() {
      const cells = [];
      for (const s of order) {
        const f = frets[s];
        cells.push(`<button type="button" class="draw-mark" data-s="${s}" data-f="mark" aria-label="String ${6 - s}: ${f < 0 ? 'muted' : 'open'}${f > 0 ? ', fretted' : ''}">${f < 0 ? '×' : f === 0 ? '○' : ''}</button>`);
      }
      for (let fr = 1; fr <= DRAW_FRETS; fr++) {
        for (const s of order) {
          const on = frets[s] === fr;
          cells.push(`<button type="button" class="draw-cell${fr === 1 ? ' first' : ''}" data-s="${s}" data-f="${fr}" aria-pressed="${on}" aria-label="String ${6 - s}, fret ${fr}">${on ? '<span class="dot"></span>' : ''}</button>`);
        }
      }
      grid.innerHTML = cells.join('');
    }

    function next() {
      const pool = DRAW_CHORDS.filter((c) => c !== chord);
      chord = pool[Math.floor(Math.random() * pool.length)];
      frets = [0, 0, 0, 0, 0, 0];
      checked = false;
      $('#dc-name').textContent = chordName(chord);
      $('#dc-long').textContent = `Draw ${chordLongName(chord)}`;
      $('#dc-answer').innerHTML = '';
      $('#dc-feedback').className = 'small center';
      $('#dc-feedback').textContent = 'Tap the frets to place your fingers. Tap above the nut to mute a string.';
      $('#dc-check').disabled = false;
      render();
      $('#dc-name').focus();
    }

    grid.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || checked) return;
      const s = Number(b.dataset.s);
      if (b.dataset.f === 'mark') frets[s] = frets[s] < 0 ? 0 : -1;
      else frets[s] = frets[s] === Number(b.dataset.f) ? 0 : Number(b.dataset.f);
      render();
      grid.querySelector(`[data-s="${s}"][data-f="${b.dataset.f}"]`).focus();
    });

    $('#dc-check').addEventListener('click', () => {
      if (checked) return;
      checked = true;
      tries++;
      const right = shapeMatches(frets, chord);
      if (right) { score++; streak++; } else streak = 0;
      const d = store.load('ga_quiz_v1');
      if (streak > (d.bestStreak.draw || 0)) { d.bestStreak.draw = streak; store.save('ga_quiz_v1', d); }
      const fb = $('#dc-feedback');
      fb.className = `small center ${right ? 'ok' : 'miss'}`;
      fb.textContent = right ? `Right: that is ${chordLongName(chord)}.` : `Not quite. Here is one way to play ${chordLongName(chord)}:`;
      if (!right) $('#dc-answer').innerHTML = renderChord({ ...exampleShape(chord), name: chordName(chord) }, { mirror, showName: false });
      $('#dc-score').textContent = `${score} of ${tries}`;
      $('#dc-streak').textContent = String(streak);
      $('#dc-check').disabled = true;
      $('#dc-next').focus();
    });
    $('#dc-next').addEventListener('click', next);
    $('#dc-clear').addEventListener('click', () => { if (!checked) { frets = [0, 0, 0, 0, 0, 0]; render(); } });

    next();
    return null;
  },
};
