// S11 chord quiz: name the chord from its diagram, or by ear. Score and streak per session;
// the best streak per mode and the last choices are kept in ga_quiz_v1.
import { playVoicing, stopVoicing } from '../audio/chord-sound.js';
import { CHORD_SETS, MODES, makeQuestion, setById, quizVoicing } from '../quiz/quiz.js';
import { chordName, chordLongName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

const KEY = 'ga_quiz_v1';
export const QUESTION_SECONDS = 20;
const LOW_SECONDS = 5;

export const quizView = {
  // query: mode=shape|ear starts in that mode (the Tools list links to ear training).
  enter(el, params, query = {}) {
    const doc = store.load(KEY);
    if (MODES[query.mode]) doc.mode = query.mode;
    const mirror = store.load('ga_settings_v1').leftHanded;
    let mode = MODES[doc.mode] ? doc.mode : 'shape';
    let set = setById(doc.chordSet);
    let q = null, score = 0, asked = 0, streak = 0, timerRaf = 0;
    let timer = doc.timer === true;
    const stopTimer = () => { cancelAnimationFrame(timerRaf); timerRaf = 0; };

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/chords" aria-label="Back">${icon('back')}</a><h1>Chord quiz</h1>
        <a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div id="q-body"></div>
      <p class="visually-hidden" aria-live="polite" id="q-say"></p></div>`;
    const body = el.querySelector('#q-body');
    const say = (t) => { el.querySelector('#q-say').textContent = t; };

    function intro() {
      stopVoicing();
      stopTimer();
      body.innerHTML = `<div class="stack">
        <h2 class="label-caps">Mode</h2>
        ${radioGroup({ label: 'Quiz mode', id: 'q-mode', value: mode, options: Object.entries(MODES) })}
        <h2 class="label-caps" id="q-sets-label">Chords</h2>
        <ul class="list card flush"><li><div role="radiogroup" aria-labelledby="q-sets-label" id="q-sets">${CHORD_SETS.map((s) => `
          <button type="button" role="radio" data-set="${s.id}" aria-checked="${s.id === set.id}">${icon('check', { cls: 'check' })}${s.name}<span class="detail">${s.chords.length} chords</span></button>`).join('')}
        </div></li></ul>
        <button class="switch" type="button" role="switch" id="q-timer" aria-checked="${timer}"><span class="track"></span><span>Timer: ${QUESTION_SECONDS} seconds per question</span></button>
        <p class="small muted" id="q-best"></p>
        <button class="btn primary lg" type="button" id="q-start">${icon('play')}Start</button></div>`;
      const showBest = () => { body.querySelector('#q-best').textContent = `Best streak, ${MODES[mode].toLowerCase()}: ${store.load(KEY).bestStreak[mode]}`; };
      showBest();
      bindRadio(body.querySelector('#q-mode'), (v) => { mode = v; saveChoice(); showBest(); });
      body.querySelector('#q-sets').addEventListener('click', (e) => {
        const b = e.target.closest('[data-set]');
        if (!b) return;
        set = setById(b.dataset.set);
        body.querySelectorAll('[data-set]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        saveChoice();
      });
      body.querySelector('#q-timer').addEventListener('click', (e) => {
        timer = e.currentTarget.getAttribute('aria-checked') !== 'true';
        e.currentTarget.setAttribute('aria-checked', String(timer));
        const d = store.load(KEY); d.timer = timer; store.save(KEY, d);
      });
      body.querySelector('#q-start').addEventListener('click', () => { score = 0; asked = 0; streak = 0; q = null; next(); });
    }

    function saveChoice() {
      const d = store.load(KEY);
      d.mode = mode; d.chordSet = set.id;
      store.save(KEY, d);
    }

    function next() {
      q = makeQuestion(set, Math.random, q && q.chord);
      const v = quizVoicing(q.chord);
      body.innerHTML = `<div class="stack quiz">
        <div class="row quiz-status small"><span>Score <strong class="num" id="q-score">${score} of ${asked}</strong></span><span>Streak <strong class="num" id="q-streak">${streak}</strong></span></div>
        <section class="card stack quiz-card" aria-labelledby="q-ask">
          ${timer ? `<div class="progress countdown" role="progressbar" aria-label="Time left" aria-valuemin="0" aria-valuemax="${QUESTION_SECONDS}" aria-valuenow="${QUESTION_SECONDS}"><span id="q-time"></span></div>` : ''}
          <h2 id="q-ask" tabindex="-1">${mode === 'shape' ? 'Which chord is this?' : 'Which chord do you hear?'}</h2>
          ${mode === 'shape'
            ? `<div class="chord-big">${renderChord({ ...v, name: '?' }, { mirror, showName: false }).replace(/aria-label="[^"]*"/, 'aria-label="Chord diagram, name hidden"')}</div>`
            : `<button class="btn lg" type="button" id="q-play">${icon('speaker')}Play again</button>`}
          <div class="answers" role="group" aria-label="Answers">${q.options.map((o) => `<button class="answer" type="button" data-answer="${o}">${chordName(o)}</button>`).join('')}</div>
          <p class="small center" id="q-feedback" aria-hidden="true">&nbsp;</p>
        </section>
        <div class="row"><button class="btn primary" type="button" id="q-next" hidden>Next</button><button class="btn ghost" type="button" id="q-finish">Finish</button></div></div>`;
      body.querySelector('#q-ask').focus();
      if (mode === 'ear') {
        const play = () => { el.dataset.played = playVoicing(v.frets); };
        body.querySelector('#q-play').addEventListener('click', play);
        play(); // the Start or Next tap allows the sound
      }
      body.querySelector('.answers').addEventListener('click', (e) => {
        const b = e.target.closest('[data-answer]');
        if (b && !b.disabled) answer(b);
      });
      body.querySelector('#q-next').addEventListener('click', next);
      body.querySelector('#q-finish').addEventListener('click', intro);
      if (timer) startTimer();
    }

    function startTimer() {
      stopTimer();
      const bar = body.querySelector('.countdown'), fill = body.querySelector('#q-time');
      const end = performance.now() + QUESTION_SECONDS * 1000;
      let shown = QUESTION_SECONDS;
      const tick = () => {
        const left = Math.max(0, (end - performance.now()) / 1000);
        fill.style.setProperty('--value', `${(left / QUESTION_SECONDS) * 100}%`);
        bar.classList.toggle('low', left <= LOW_SECONDS);
        if (Math.ceil(left) !== shown) { shown = Math.ceil(left); bar.setAttribute('aria-valuenow', String(shown)); }
        if (left <= 0) { timerRaf = 0; answer(null); return; }
        timerRaf = requestAnimationFrame(tick);
      };
      timerRaf = requestAnimationFrame(tick);
    }

    /** b: the chosen answer button, or null when the time ran out. */
    function answer(b) {
      stopTimer();
      const right = !!b && b.dataset.answer === q.chord;
      asked++;
      if (right) score++;
      streak = right ? streak + 1 : 0;
      const d = store.load(KEY);
      const best = streak > d.bestStreak[mode];
      if (best) { d.bestStreak[mode] = streak; store.save(KEY, d); }
      body.querySelectorAll('.answer').forEach((x) => {
        x.disabled = true;
        if (x.dataset.answer === q.chord) { x.classList.add('correct'); x.insertAdjacentHTML('afterbegin', icon('check')); }
        else if (x === b) { x.classList.add('wrong'); x.insertAdjacentHTML('afterbegin', icon('close')); }
      });
      const text = right ? `Correct, ${chordLongName(q.chord)}.${best ? ' New best streak.' : ''}` : b ? `Not quite: it was ${chordLongName(q.chord)}.` : `Time is up: it was ${chordLongName(q.chord)}.`;
      body.querySelector('#q-feedback').textContent = text;
      body.querySelector('#q-score').textContent = `${score} of ${asked}`;
      body.querySelector('#q-streak').textContent = String(streak);
      say(text);
      const nextBtn = body.querySelector('#q-next');
      nextBtn.hidden = false;
      nextBtn.focus();
    }

    intro();
    return () => { stopTimer(); stopVoicing(); };
  },
};
