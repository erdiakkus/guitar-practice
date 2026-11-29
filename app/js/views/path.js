// Learn: the chord path. One chord per stage in the usual learning order; each stage is learn the
// chord, practise the change from the chord before, then a song test with backing. The next
// stage opens when the test reaches one star (or is skipped).
import { getAudio } from '../audio/context.js';
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { listenForChords } from '../audio/strums.js';
import { playVoicing, stopVoicing } from '../audio/chord-sound.js';
import { verifyChord } from '../dsp/verify.js';
import { LEVELS, STAGES } from '../data/path.js';
import { stageArrangement } from '../data/song-exercises.js';
import { candidatesFor, mixExercise } from '../data/exercises.js';
import { voicingsFor } from '../data/voicings.js';
import { chordName, chordLongName } from '../music/theory.js';
import { renderChord, fingerLegend } from '../ui/chord-diagram.js';
import { permissionCard } from '../ui/permission.js';
import { cover } from '../ui/cover.js';
import { icon } from '../ui/icons.js';
import { startExercise } from './practice.js';
import { backingControls, bindBackingControls } from './backing-controls.js';
import { passedStages, currentIndex, isOpen } from '../path-progress.js';
import { store } from '../store.js';

const load = () => passedStages(store.load('ga_path_v1'), store.load('ga_practice_v1').attempts);
const big = (id, mirror) => renderChord({ ...voicingsFor(id)[0], name: chordName(id) }, { mirror, showName: false });

export const pathView = {
  enter(el) {
    const passed = load();
    const cur = currentIndex(passed);
    const next = STAGES[cur];
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Learn</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      ${next ? `<section class="next-step card stack" aria-labelledby="pt-next">
        <span class="label-caps">Stage ${cur + 1} of ${STAGES.length}</span>
        <h2 id="pt-next">${chordLongName(next.chord)}</h2><p class="small muted">Learn it, practise the change, then pass the song test to open the next chord.</p>
        <a class="btn primary lg" href="#/learn/${next.id}">${icon('play')}${cur ? 'Continue' : 'Start'}</a></section>`
        : '<section class="card"><h2>Every chord learned</h2><p class="small muted">All 37 stages passed. Keep playing the songs and the tools.</p></section>'}
      <p class="small muted">${Object.keys(passed).length} of ${STAGES.length} chords passed</p>
      ${LEVELS.map(([lv, title]) => `<section class="stack path-level" aria-labelledby="lv-${lv}"><h2 class="label-caps" id="lv-${lv}">${title}</h2>
        <ol class="path-list">${STAGES.map((st, i) => [st, i]).filter(([st]) => st.level === lv).map(([st, i]) => {
          const done = !!passed[st.id], open = isOpen(i, passed);
          const state = done ? 'Passed' : open ? 'Next' : 'Locked';
          const inner = `<span class="stage-no num">${i + 1}</span><span class="stage-chord">${chordName(st.chord)}</span><span class="small muted stage-state">${state}${done && passed[st.id].skipped ? ' (skipped)' : ''}</span>${icon(done ? 'check' : open ? 'chevron' : 'lock', { cls: 'go' })}`;
          return `<li>${open ? `<a class="stage-row${done ? ' done' : ' current'}" href="#/learn/${st.id}">${inner}</a>` : `<span class="stage-row locked" aria-disabled="true">${inner}</span>`}</li>`;
        }).join('')}</ol></section>`).join('')}
    </div>`;
    return null;
  },
};

export const stageView = {
  enter(el, { stage: stageId }) {
    const index = STAGES.findIndex((s) => s.id === stageId);
    if (index < 0) { location.replace('#/learn'); return null; }
    const st = STAGES[index];
    const passed = load();
    if (!isOpen(index, passed)) {
      el.innerHTML = `<div class="content screen"><header class="topbar"><a class="btn icon ghost" href="#/learn" aria-label="Back">${icon('back')}</a><h1>${chordName(st.chord)}</h1></header>
        <section class="card stack"><h2>${icon('lock')} Not open yet</h2><p class="small">Pass stage ${currentIndex(passed) + 1} first.</p><a class="btn primary" href="#/learn/${STAGES[currentIndex(passed)].id}">Go to stage ${currentIndex(passed) + 1}</a></section></div>`;
      return null;
    }
    const mirror = store.load('ga_settings_v1').leftHanded;
    const prev = STAGES[index - 1];
    const { song, arranged } = stageArrangement(st);
    const here = `/learn/${st.id}`;
    let off = null, ownMic = false;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/learn" aria-label="Back to the path">${icon('back')}</a><h1>${chordLongName(st.chord)}</h1></header>
      <p class="small muted">Stage ${index + 1} of ${STAGES.length}</p>
      <section class="card stack" aria-labelledby="st-1"><h2 id="st-1"><span class="step-no">1</span>Learn the chord</h2>
        <div class="chord-big lesson-chord fingers">${big(st.chord, mirror)}</div>${fingerLegend()}
        <p>${st.tip}</p>
        <div class="row center-row"><button class="btn" type="button" id="sg-hear">${icon('speaker')}Hear it</button>
          <button class="btn" type="button" id="sg-check">${icon('mic')}Check it with the microphone</button></div>
        <p class="center listen" id="sg-feedback" role="status"></p><div id="sg-mic-error"></div>
      </section>
      ${prev ? `<section class="card stack" aria-labelledby="st-2"><h2 id="st-2"><span class="step-no">2</span>Practise the change</h2>
        <p class="small">From ${chordName(prev.chord)} to ${chordName(st.chord)} and back, four beats each.</p>
        <button class="btn" type="button" id="sg-change">${icon('practice')}Practise ${chordName(prev.chord)} to ${chordName(st.chord)}</button><div id="sg-change-error"></div>
      </section>` : ''}
      <section class="card stack" aria-labelledby="st-3"><h2 id="st-3"><span class="step-no">${prev ? 3 : 2}</span>Song test</h2>
        <div class="song-head">${cover(song.id, { size: 64 })}<div class="stack" style="gap:var(--sp-1)"><strong>${song.title}</strong><span class="small muted">${song.credit}</span></div></div>
        <p class="small">Chords in this test: ${arranged.chords.map(chordName).join(', ')}. One star (6 of 10 chords on the beat) opens the next chord.</p>
        <div class="chord-pair many fingers">${arranged.chords.map((c) => `<div class="chord-card${c === st.chord ? ' current' : ''}">${renderChord({ ...voicingsFor(c)[0], name: chordName(c) }, { mirror })}</div>`).join('')}</div>
        ${backingControls()}
        <div class="row"><button class="btn primary lg" type="button" id="sg-test">${icon('play')}Start the test</button>
          <button class="btn ghost" type="button" id="sg-skip">Skip</button></div>
        <p class="small" id="sg-state" role="status"></p><div id="sg-test-error"></div>
      </section></div>`;
    const $ = (q) => el.querySelector(q);
    bindBackingControls(el);

    const showState = () => {
      const p = load()[st.id];
      const nextStage = STAGES[index + 1];
      $('#sg-state').innerHTML = p ? `${icon('check')} Passed${p.skipped ? ' (skipped)' : ` with ${p.stars} star${p.stars > 1 ? 's' : ''}`}. ${nextStage ? `<a href="#/learn/${nextStage.id}">Next: ${chordName(nextStage.chord)}</a>` : 'That was the last chord.'}` : '';
      $('#sg-state').classList.toggle('ok', !!p);
      $('#sg-skip').hidden = !!p;
    };
    showState();

    $('#sg-hear').addEventListener('click', () => playVoicing(voicingsFor(st.chord)[0].frets));
    $('#sg-check').addEventListener('click', async () => {
      getAudio();
      try { await ensureMic(); } catch (e) { $('#sg-mic-error').innerHTML = permissionCard(e instanceof MicError ? e.kind : 'busy'); return; }
      if (off) off();
      ownMic = true;
      const fb = $('#sg-feedback');
      fb.className = 'center listen';
      fb.innerHTML = `${icon('mic')}<span>Strum ${chordName(st.chord)} now…</span>`;
      off = listenForChords(currentMic(), ({ chroma }) => {
        const r = verifyChord(chroma, st.chord, candidatesFor([st.chord]));
        fb.className = `center listen ${r.pass ? 'ok' : 'miss'}`;
        fb.innerHTML = r.pass ? `${icon('check')}<span>That is ${chordLongName(st.chord)}.</span>`
          : `${icon('alert')}<span>${r.best && r.best !== st.chord ? `That sounded like ${chordName(r.best)}.` : 'Not quite.'} Check the shape and strum again.</span>`;
        if (r.pass) { off(); off = null; releaseMic(); ownMic = false; }
      });
    });
    if (prev) $('#sg-change').addEventListener('click', () => startExercise(mixExercise([prev.chord, st.chord]).id, $('#sg-change-error'), { back: here }));
    $('#sg-test').addEventListener('click', () => startExercise(`path~${st.id}`, $('#sg-test-error'), { back: here }));
    $('#sg-skip').addEventListener('click', () => {
      const d = store.load('ga_path_v1');
      d.passed[st.id] = { at: new Date().toISOString(), stars: 0, skipped: true };
      store.save('ga_path_v1', d);
      showState();
    });
    return () => { if (off) off(); stopVoicing(); if (ownMic) releaseMic(); };
  },
};
