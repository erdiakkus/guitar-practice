// Songs: public-domain songs with our own arrangements. List with search and level; song page
// with the chords, a lyric sheet with chords above the words, and play along (a scored run).
import { SONGS, songById, songSheet } from '../data/song-exercises.js';
import { voicingsFor } from '../data/voicings.js';
import { chordName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { cover } from '../ui/cover.js';
import { icon } from '../ui/icons.js';
import { startExercise } from './practice.js';
import { backingControls, bindBackingControls } from './backing-controls.js';
import { fingerLegend } from '../ui/chord-diagram.js';
import { store } from '../store.js';

const LEVELS = { 1: 'Easy', 2: 'Medium', 3: 'Harder' };
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const songsView = {
  enter(el) {
    let level = 'all', query = '';
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Songs</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="chord-search" role="search"><label class="visually-hidden" for="sg-find">Search songs</label>
        <input id="sg-find" type="search" placeholder="Search songs" autocomplete="off"></div>
      ${radioGroup({ label: 'Level', cls: 'chips', id: 'sg-level', value: level, options: [['all', 'All'], ...Object.entries(LEVELS)] })}
      <p class="xs muted">Traditional songs and songs from before 1900: free of copyright. The chord arrangements are our own.</p>
      <ul class="song-list" id="sg-list"></ul>
      <p class="small muted" id="sg-empty" hidden>No song matches.</p></div>`;
    const list = el.querySelector('#sg-list');
    const best = store.load('ga_practice_v1').best;

    function render() {
      const q = query.trim().toLowerCase();
      const rows = SONGS.filter((s) => (level === 'all' || String(s.level) === level) && (!q || `${s.title} ${s.credit}`.toLowerCase().includes(q)));
      list.innerHTML = rows.map((s) => {
        const sheet = songSheet(s);
        const b = best[`song~${s.id}`];
        return `<li><a class="song-row" href="#/songs/${s.id}">${cover(s.id)}<span class="song-text"><strong>${esc(s.title)}</strong>
          <span class="small muted">${esc(s.credit)}</span>
          <span class="pills">${sheet.chords.map((c) => `<span class="pill">${chordName(c)}</span>`).join('')}<span class="pill level">${LEVELS[s.level]}</span>${b ? `<span class="pill best">${b.score}</span>` : ''}</span></span>${icon('chevron', { cls: 'go' })}</a></li>`;
      }).join('');
      el.querySelector('#sg-empty').hidden = rows.length > 0;
    }
    el.querySelector('#sg-find').addEventListener('input', (e) => { query = e.target.value; render(); });
    bindRadio(el.querySelector('#sg-level'), (v) => { level = v; render(); });
    render();
    return null;
  },
};

export const songView = {
  enter(el, { id }) {
    const song = songById(id);
    if (!song) { el.innerHTML = `<div class="content screen"><header class="topbar"><h1>Songs</h1></header><p>That song is not here. <a href="#/songs">All songs</a></p></div>`; return null; }
    const sheet = songSheet(song);
    const exId = `song~${song.id}`;
    const mirror = store.load('ga_settings_v1').leftHanded;
    const bpmNow = () => store.load('ga_practice_v1').lastBpm[exId] || song.bpm;
    const b = store.load('ga_practice_v1').best[exId];

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/songs" aria-label="Back">${icon('back')}</a><h1>${esc(song.title)}</h1></header>
      <div class="song-head">${cover(song.id, { size: 88 })}<div class="stack" style="gap:var(--sp-1)"><span class="small muted">${esc(song.credit)}</span>
        <span class="small">${song.meter}/4, ${LEVELS[song.level].toLowerCase()}</span><span class="badge pd">Public domain</span></div></div>
      <div class="chord-pair many song-chords fingers">${sheet.chords.map((c) => `<div class="chord-card">${renderChord({ ...voicingsFor(c)[0], name: chordName(c) }, { mirror })}</div>`).join('')}</div>${fingerLegend()}
      <section class="card stack" aria-label="Play along">
        <div class="row" style="justify-content:space-between">
          <div class="stepper" role="group" aria-label="Tempo">
            <button class="btn icon sm" type="button" data-step="-5" aria-label="Slower">${icon('minus')}</button>
            <span class="value" id="so-bpm">${bpmNow()}</span><span class="unit">BPM</span>
            <button class="btn icon sm" type="button" data-step="5" aria-label="Faster">${icon('plus')}</button>
          </div>
          <button class="btn primary lg" type="button" id="so-play">${icon('play')}Play along</button>
        </div>
        <p class="xs muted">The band plays the guitar part, bass and melody; play the guitar part along. Each chord is scored as it reaches the line.${b ? ` Best: ${b.score} points at ${b.bpm} BPM.` : ''}</p>
        ${backingControls()}
        <div id="so-error"></div>
      </section>
      <article class="lyric-sheet" aria-label="Lyrics and chords">
        ${sheet.sections.map((sec) => `<section>${sec.name ? `<h2 class="label-caps">${esc(sec.name)}</h2>` : ''}
          ${sec.lines.map((l) => `<p class="sheet-line">${l.segments.map((g) => `<span class="lseg${g.chord ? ' has-chord' : ''}">${g.chord ? `<b class="ch">${chordName(g.chord)}</b>` : ''}<span class="tx">${esc(g.text) || '&nbsp;'}</span></span>`).join('')}</p>`).join('')}</section>`).join('')}
      </article></div>`;
    const $ = (s) => el.querySelector(s);
    el.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
      const v = Math.min(160, Math.max(40, Number($('#so-bpm').textContent) + Number(btn.dataset.step)));
      $('#so-bpm').textContent = v;
      const d = store.load('ga_practice_v1'); d.lastBpm[exId] = v; store.save('ga_practice_v1', d);
    }));
    bindBackingControls(el);
    $('#so-play').addEventListener('click', () => startExercise(exId, $('#so-error')));
    return null;
  },
};
