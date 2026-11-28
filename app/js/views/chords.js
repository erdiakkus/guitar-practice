// S09 chord library (root row and quality chips) with the S10 detail: diagram, voicing pager, strum.
// Choosing a chord updates the detail in place and rewrites the address without a new
// history entry, so the picker keeps keyboard focus.
import { getAudio } from '../audio/context.js';
import { strum } from '../synth/pluck.js';
import { midiToHz } from '../dsp/notes.js';
import { ROOTS, QUALITIES, QUALITY_ORDER, chordName, chordLongName, voicingMidi } from '../music/theory.js';
import { voicingsFor } from '../data/voicings.js';
import { renderChord } from '../ui/chord-diagram.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

const STRUM_SECONDS = 2.5;

function voicingName(v) {
  if (v.barre && v.barre.to - v.barre.from >= 4) return `Barre at fret ${v.barre.fret}`;
  if (v.baseFret === 1 && v.frets.every((f) => f <= 4)) return 'Open position';
  return `From fret ${Math.min(...v.frets.filter((f) => f > 0))}`;
}

export const chordsView = {
  enter(el, params) {
    let root = ROOTS.includes(params.root) ? params.root : 'C';
    let quality = QUALITIES[params.quality] ? params.quality : 'maj';
    let list = [], at = 0, playing = null;
    const cache = new Map();
    const mirror = store.load('ga_settings_v1').leftHanded;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Chords</h1></header>
      <div class="chords-layout">
        <section class="stack chord-picker">
          <h2 class="label-caps">Root</h2>
          ${radioGroup({ label: 'Root', cls: 'roots', id: 'c-root', value: root, options: ROOTS.map((r) => [r, r]) })}
          <h2 class="label-caps">Chord type</h2>
          ${radioGroup({ label: 'Chord type', cls: 'chips', id: 'c-quality', value: quality, options: QUALITY_ORDER.map((q) => [q, QUALITIES[q].chip]) })}
        </section>
        <section class="card stack chord-detail" aria-labelledby="c-name">
          <div class="chord-title"><h2 id="c-name"></h2><span class="small muted" id="c-long"></span></div>
          <div class="chord-big" id="c-diagram"></div>
          <p class="small muted num" id="c-pos"></p>
          <div class="pager">
            <button class="btn icon" type="button" id="c-prev" aria-label="Previous voicing">${icon('back')}</button>
            <button class="btn primary lg" type="button" id="c-play">${icon('speaker')}Play</button>
            <button class="btn icon" type="button" id="c-next" aria-label="Next voicing">${icon('back', { cls: 'flip' })}</button>
          </div>
        </section>
      </div>
      <p class="visually-hidden" aria-live="polite" id="c-say"></p></div>`;
    const $ = (s) => el.querySelector(s);

    function showVoicing() {
      const id = `${root}:${quality}`;
      const v = list[at];
      $('#c-diagram').innerHTML = renderChord({ ...v, name: chordName(id) }, { mirror, showName: false });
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
      const ctx = getAudio(); // inside the tap
      const v = list[at];
      const key = `${v.frets.join()}@${ctx.sampleRate}`;
      let buf = cache.get(key);
      if (!buf) {
        const samples = strum(voicingMidi(v.frets).map((m) => midiToHz(m)), ctx.sampleRate, STRUM_SECONDS, { spreadMs: 45, gain: 0.45 });
        buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        buf.copyToChannel(samples, 0);
        cache.set(key, buf);
      }
      if (playing) { try { playing.stop(); } catch { /* already ended */ } }
      playing = ctx.createBufferSource();
      playing.buffer = buf;
      playing.connect(ctx.destination);
      playing.start();
      el.dataset.played = key; // lets the browser check confirm playback started
    });

    showChord({ announce: false });
    return () => { if (playing) { try { playing.stop(); } catch { /* already ended */ } } };
  },
};
