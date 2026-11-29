// S09 chord library (root row and quality chips) with the S10 detail: diagram, voicing pager, strum.
// Choosing a chord updates the detail in place and rewrites the address without a new
// history entry, so the picker keeps keyboard focus.
import { playVoicing, stopVoicing } from '../audio/chord-sound.js';
import { ROOTS, QUALITIES, QUALITY_ORDER, chordName, chordLongName, parseChordName, parseChordId, STANDARD_TUNING } from '../music/theory.js';
import { chordOnFretboard } from '../ui/fretboard.js';
import { voicingsFor } from '../data/voicings.js';
import { renderChord, fingerLegend } from '../ui/chord-diagram.js';
import { radioGroup, bindRadio, setRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

function voicingName(v) {
  if (v.barre && v.barre.to - v.barre.from >= 4) return `Barre at fret ${v.barre.fret}`;
  if (v.baseFret === 1 && v.frets.every((f) => f <= 4)) return 'Open position';
  return `From fret ${Math.min(...v.frets.filter((f) => f > 0))}`;
}

export const chordsView = {
  enter(el, params) {
    let root = ROOTS.includes(params.root) ? params.root : 'C';
    let quality = QUALITIES[params.quality] ? params.quality : 'maj';
    let list = [], at = 0;
    const mirror = store.load('ga_settings_v1').leftHanded;
    let view = store.load('ga_settings_v1').chordView;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Chords</h1><a class="btn sm" href="#/chords/quiz">Quiz</a><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="chords-layout">
        <section class="stack chord-picker">
          <form class="chord-search" id="c-search" role="search" novalidate>
            <label class="visually-hidden" for="c-find">Find a chord by name</label>
            <input id="c-find" type="search" placeholder="Find a chord, e.g. F#m7" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="c-find-msg">
            <button class="btn" type="submit">Show</button>
          </form>
          <p class="field-error" id="c-find-msg" role="status"></p>
          <h2 class="label-caps">Root</h2>
          ${radioGroup({ label: 'Root', cls: 'roots', id: 'c-root', value: root, options: ROOTS.map((r) => [r, r]) })}
          <h2 class="label-caps">Chord type</h2>
          ${radioGroup({ label: 'Chord type', cls: 'chips', id: 'c-quality', value: quality, options: QUALITY_ORDER.map((q) => [q, QUALITIES[q].chip]) })}
        </section>
        <section class="card stack chord-detail" aria-labelledby="c-name">
          <div class="chord-title"><h2 id="c-name"></h2><span class="small muted" id="c-long"></span></div>
          <div class="chord-big fingers" id="c-diagram"></div>${fingerLegend()}
          <p class="small muted num" id="c-pos"></p>
          <div class="pager">
            <button class="btn icon" type="button" id="c-prev" aria-label="Previous voicing">${icon('back')}</button>
            <button class="btn primary lg" type="button" id="c-play">${icon('speaker')}Play</button>
            <button class="btn icon" type="button" id="c-next" aria-label="Next voicing">${icon('back', { cls: 'flip' })}</button>
          </div>
          <div class="row chord-extras">
            ${radioGroup({ label: 'Chord view', id: 'c-view', value: view, options: [['diagram', 'Diagram'], ['fretboard', 'Fretboard']] })}
            <button class="btn" type="button" id="c-arp">Arpeggio</button>
          </div>
        </section>
      </div>
      <p class="visually-hidden" aria-live="polite" id="c-say"></p></div>`;
    const $ = (s) => el.querySelector(s);

    function showVoicing() {
      const id = `${root}:${quality}`;
      const v = list[at];
      $('#c-diagram').innerHTML = view === 'fretboard'
        ? chordOnFretboard(v, { tuning: STANDARD_TUNING, mirror, name: chordName(id) })
        : renderChord({ ...v, name: chordName(id) }, { mirror, showName: false });
      const box = $('#c-diagram');
      box.classList.toggle('wide', view === 'fretboard');
      if (view === 'fretboard') {
        // Scroll the neck so the shape is in view (the fretboard is wider than a phone).
        const fretted = v.frets.filter((f) => f > 0);
        const mid = fretted.length ? (Math.min(...fretted) + Math.max(...fretted)) / 2 : 1;
        const svg = box.querySelector('svg');
        const x = ((36 + (mid - 0.5) * 44) / svg.viewBox.baseVal.width) * svg.clientWidth;
        box.scrollLeft = mirror ? box.scrollWidth - x - box.clientWidth / 2 : x - box.clientWidth / 2;
      }
      $('#c-pos').textContent = `${voicingName(v)}, ${at + 1} of ${list.length}`;
      $('#c-prev').disabled = at === 0;
      $('#c-next').disabled = at === list.length - 1;
    }

    function showChord({ announce = true } = {}) {
      const id = `${root}:${quality}`;
      list = voicingsFor(id);
      at = 0;
      $('#c-name').textContent = chordName(id);
      $('#c-long').textContent = chordLongName(id);
      showVoicing();
      history.replaceState(null, '', `#/chords/${encodeURIComponent(root)}/${quality}`);
      if (announce) $('#c-say').textContent = `${chordLongName(id)}, ${list.length} ${list.length === 1 ? 'voicing' : 'voicings'}`;
    }

    bindRadio($('#c-root'), (v) => { root = v; showChord(); });
    bindRadio($('#c-quality'), (v) => { quality = v; showChord(); });
    $('#c-prev').addEventListener('click', () => { if (at > 0) { at--; showVoicing(); } });
    $('#c-next').addEventListener('click', () => { if (at < list.length - 1) { at++; showVoicing(); } });

    $('#c-play').addEventListener('click', () => {
      el.dataset.played = playVoicing(list[at].frets); // the key lets the browser check confirm playback started
    });
    $('#c-arp').addEventListener('click', () => {
      el.dataset.played = playVoicing(list[at].frets, { arpeggio: true });
    });
    bindRadio($('#c-view'), (v) => {
      view = v;
      const s = store.load('ga_settings_v1');
      store.save('ga_settings_v1', { ...s, chordView: v });
      showVoicing();
    });
    $('#c-search').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('#c-find').value.trim();
      if (!text) return;
      const id = parseChordName(text);
      if (!id) {
        $('#c-find-msg').textContent = `No chord called "${text}" here. Try names like F#m7, Bbmaj7 or Dsus4.`;
        $('#c-find').setAttribute('aria-invalid', 'true');
        return;
      }
      $('#c-find-msg').textContent = '';
      $('#c-find').removeAttribute('aria-invalid');
      ({ root, quality } = parseChordId(id));
      setRadio($('#c-root'), root);
      setRadio($('#c-quality'), quality);
      showChord();
    });

    showChord({ announce: false });
    return stopVoicing;
  },
};
