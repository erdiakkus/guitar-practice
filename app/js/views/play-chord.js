// Play the chord / Play chords from memory: a chord is shown (or only named), the microphone
// listens, and each strum is checked. A pass moves on; a miss says what it heard.
import { getAudio } from '../audio/context.js';
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { listenForChords } from '../audio/strums.js';
import { verifyChord } from '../dsp/verify.js';
import { candidatesFor } from '../data/exercises.js';
import { OPEN_VOICINGS } from '../data/voicings.js';
import { chordName, chordLongName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { permissionCard } from '../ui/permission.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

export const PLAY_SETS = [
  ['open-major', 'Open major', ['C:maj', 'D:maj', 'E:maj', 'G:maj', 'A:maj']],
  ['open-minor', 'Open minor', ['A:m', 'E:m', 'D:m']],
  ['open-major-minor', 'Major and minor', ['C:maj', 'D:maj', 'E:maj', 'G:maj', 'A:maj', 'A:m', 'E:m', 'D:m']],
  ['all', 'All nine, with F', ['C:maj', 'D:maj', 'E:maj', 'G:maj', 'A:maj', 'A:m', 'E:m', 'D:m', 'F:maj']],
];
const NEXT_MS = 1200;

export const playChordView = {
  enter(el, params, query = {}) {
    const memory = query.memory === '1';
    const kind = memory ? 'memory' : 'play';
    const title = memory ? 'Play chords from memory' : 'Play the chord';
    const quiz = store.load('ga_quiz_v1');
    let setId = PLAY_SETS.some(([id]) => id === quiz.playSet) ? quiz.playSet : 'open-major-minor';
    let off = null, chord = null, score = 0, tries = 0, streak = 0, missed = false, waiting = null;
    const mirror = store.load('ga_settings_v1').leftHanded;
    const diagram = (id) => renderChord({ ...OPEN_VOICINGS.find((v) => v.chord === id), name: chordName(id) }, { mirror, showName: false });

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/tools" aria-label="Back">${icon('back')}</a><h1>${title}</h1></header>
      <div id="pc-body"></div><p class="visually-hidden" aria-live="polite" id="pc-say"></p></div>`;
    const body = el.querySelector('#pc-body');
    const say = (t) => { el.querySelector('#pc-say').textContent = t; };

    function stopListening() { if (off) off(); off = null; clearTimeout(waiting); }

    function intro() {
      stopListening();
      body.innerHTML = `<div class="stack">
        <p class="small">${memory ? 'Only the chord name is shown. Play it from memory; the app listens and tells you when it hears it.' : 'A chord diagram is shown. Play it; the app listens and tells you when it hears it.'}</p>
        <h2 class="label-caps">Chords</h2>
        ${radioGroup({ label: 'Chords', cls: 'chips', id: 'pc-set', value: setId, options: PLAY_SETS.map(([id, name]) => [id, name]) })}
        <p class="small muted">Best streak: ${store.load('ga_quiz_v1').bestStreak[kind] || 0}</p>
        <button class="btn primary lg" type="button" id="pc-start">${icon('mic')}Start</button><div id="pc-error"></div></div>`;
      bindRadio(body.querySelector('#pc-set'), (v) => { setId = v; const d = store.load('ga_quiz_v1'); d.playSet = v; store.save('ga_quiz_v1', d); });
      body.querySelector('#pc-start').addEventListener('click', start);
    }

    async function start() {
      getAudio();
      try {
        await ensureMic();
      } catch (e) {
        body.querySelector('#pc-error').innerHTML = permissionCard(e instanceof MicError ? e.kind : 'busy');
        body.querySelector('#pc-error [data-action="mic"]')?.addEventListener('click', start);
        return;
      }
      score = 0; tries = 0; streak = 0; chord = null;
      next();
      off = listenForChords(currentMic(), onStrum);
    }

    const setChords = () => PLAY_SETS.find(([id]) => id === setId)[2];

    function next() {
      clearTimeout(waiting); waiting = null;
      const pool = setChords().filter((c) => c !== chord);
      chord = pool[Math.floor(Math.random() * pool.length)];
      missed = false;
      body.innerHTML = `<div class="stack play-chord">
        <div class="row quiz-status small"><span>Played <strong class="num" id="pc-score">${score} of ${tries}</strong></span><span>Streak <strong class="num" id="pc-streak">${streak}</strong></span></div>
        <section class="card stack quiz-card" aria-labelledby="pc-name">
          <h2 class="chord-name-big" id="pc-name" tabindex="-1">${chordName(chord)}</h2>
          <p class="small muted center">${chordLongName(chord)}</p>
          <div class="chord-big" id="pc-diagram">${memory ? '' : diagram(chord)}</div>
          ${memory ? `<button class="btn" type="button" id="pc-show">${icon('eye')}Show me</button>` : ''}
          <p class="center listen" id="pc-feedback">${icon('mic')}<span>Play it now…</span></p>
        </section>
        <div class="row"><button class="btn" type="button" id="pc-skip">Skip</button><button class="btn ghost" type="button" id="pc-finish">Finish</button></div></div>`;
      body.querySelector('#pc-name').focus();
      body.querySelector('#pc-show')?.addEventListener('click', (e) => { body.querySelector('#pc-diagram').innerHTML = diagram(chord); e.currentTarget.remove(); missed = true; });
      body.querySelector('#pc-skip').addEventListener('click', () => { tries++; streak = 0; next(); });
      body.querySelector('#pc-finish').addEventListener('click', () => { stopListening(); releaseMic(); intro(); });
    }

    function onStrum({ chroma }) {
      if (!chord || waiting) return;
      const r = verifyChord(chroma, chord, candidatesFor(setChords()));
      const fb = body.querySelector('#pc-feedback');
      if (!fb) return;
      if (r.pass) {
        tries++; score++;
        streak = missed ? 0 : streak + 1;
        const d = store.load('ga_quiz_v1');
        if (streak > (d.bestStreak[kind] || 0)) { d.bestStreak[kind] = streak; store.save('ga_quiz_v1', d); }
        fb.className = 'center listen ok';
        fb.innerHTML = `${icon('check')}<span>Yes, ${chordLongName(chord)}!</span>`;
        if (memory) body.querySelector('#pc-diagram').innerHTML = diagram(chord);
        body.querySelector('#pc-score').textContent = `${score} of ${tries}`;
        body.querySelector('#pc-streak').textContent = String(streak);
        say(`Yes, ${chordLongName(chord)}`);
        waiting = setTimeout(next, NEXT_MS);
      } else {
        missed = true;
        fb.className = 'center listen miss';
        const heard = r.best && r.best !== chord ? `That sounded like ${chordName(r.best)}.` : 'Not quite.';
        fb.innerHTML = `${icon('alert')}<span>${heard} Try again.</span>`;
        say(`${heard} Try again.`);
      }
    }

    intro();
    return () => { stopListening(); releaseMic(); };
  },
};
