// Custom practice: choose 2 to 4 chords (in playing order), beats per chord and tempo, then run
// them in the practice screen. The choice is saved; each combination keeps its own best score.
import { CHECKED_CHORDS, mixExercise } from '../data/exercises.js';
import { OPEN_VOICINGS } from '../data/voicings.js';
import { chordName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { startExercise } from './practice.js';
import { store } from '../store.js';

const MIN = 2, MAX = 4;

export const customView = {
  enter(el) {
    const p = store.load('ga_practice_v1');
    let chords = (p.custom?.chords || []).filter((c) => CHECKED_CHORDS.includes(c)).slice(0, MAX);
    let beats = [2, 4, 8].includes(p.custom?.beatsPerChord) ? p.custom.beatsPerChord : 4;
    const mirror = store.load('ga_settings_v1').leftHanded;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/tools" aria-label="Back">${icon('back')}</a><h1>Custom practice</h1></header>
      <section class="stack">
        <h2 class="label-caps" id="cu-chords-label">Chords, in playing order (${MIN} to ${MAX})</h2>
        <div class="chips" role="group" aria-labelledby="cu-chords-label" id="cu-chords">${CHECKED_CHORDS.map((c) => `<button type="button" data-chord="${c}" aria-pressed="false">${chordName(c)}</button>`).join('')}</div>
        <p class="small" id="cu-order" aria-live="polite"></p>
        <div class="chord-pair many" id="cu-preview"></div>
        <h2 class="label-caps">Beats per chord</h2>
        ${radioGroup({ label: 'Beats per chord', id: 'cu-beats', value: beats, options: [[2, '2 beats'], [4, '4 beats'], [8, '8 beats']] })}
        <div class="row" style="justify-content:space-between">
          <div class="stepper" role="group" aria-label="Tempo">
            <button class="btn icon sm" type="button" data-step="-5" aria-label="Slower">${icon('minus')}</button>
            <span class="value" id="cu-bpm"></span><span class="unit">BPM</span>
            <button class="btn icon sm" type="button" data-step="5" aria-label="Faster">${icon('plus')}</button>
          </div>
          <button class="btn primary lg" type="button" id="cu-start">${icon('play')}Start</button>
        </div>
        <p class="small muted" id="cu-best"></p>
        <div id="cu-error"></div>
      </section></div>`;
    const $ = (s) => el.querySelector(s);

    const exercise = () => (chords.length >= MIN ? mixExercise(chords, beats) : null);
    const bpmOf = (ex) => store.load('ga_practice_v1').lastBpm[ex.id] || p.custom?.bpm || ex.defaultBpm;

    function save(bpm) {
      const d = store.load('ga_practice_v1');
      d.custom = { chords, beatsPerChord: beats, bpm: bpm ?? d.custom?.bpm ?? 60 };
      const ex = exercise();
      if (ex && bpm != null) d.lastBpm[ex.id] = bpm;
      store.save('ga_practice_v1', d);
    }

    function show() {
      el.querySelectorAll('[data-chord]').forEach((b) => {
        const i = chords.indexOf(b.dataset.chord);
        b.setAttribute('aria-pressed', String(i >= 0));
        b.textContent = i >= 0 ? `${i + 1}. ${chordName(b.dataset.chord)}` : chordName(b.dataset.chord);
        b.disabled = i < 0 && chords.length >= MAX;
      });
      const ex = exercise();
      $('#cu-order').textContent = chords.length ? chords.map(chordName).join(' → ') + (chords.length < MIN ? ': choose one more' : '') : 'Tap the chords you want to practise, in order.';
      $('#cu-preview').innerHTML = chords.map((c) => `<div class="chord-card">${renderChord({ ...OPEN_VOICINGS.find((v) => v.chord === c), name: chordName(c) }, { mirror })}</div>`).join('');
      $('#cu-start').disabled = !ex;
      const bpm = ex ? bpmOf(ex) : p.custom?.bpm || 60;
      $('#cu-bpm').textContent = bpm;
      $('[data-step="-5"]').disabled = bpm <= 40;
      $('[data-step="5"]').disabled = bpm >= 120;
      const best = ex && store.load('ga_practice_v1').best[ex.id];
      $('#cu-best').textContent = best ? `Best for this set: ${best.score} points at ${best.bpm} BPM` : '';
    }

    $('#cu-chords').addEventListener('click', (e) => {
      const b = e.target.closest('[data-chord]');
      if (!b || b.disabled) return;
      const c = b.dataset.chord;
      chords = chords.includes(c) ? chords.filter((x) => x !== c) : [...chords, c];
      save();
      show();
    });
    bindRadio($('#cu-beats'), (v) => { beats = Number(v); save(); show(); });
    el.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      const v = Math.min(120, Math.max(40, Number($('#cu-bpm').textContent) + Number(b.dataset.step)));
      save(v);
      show();
    }));
    $('#cu-start').addEventListener('click', () => {
      const ex = exercise();
      if (!ex) return;
      save(Number($('#cu-bpm').textContent));
      startExercise(ex.id, $('#cu-error'), { back: '/tools/custom' });
    });

    show();
    return null;
  },
};
