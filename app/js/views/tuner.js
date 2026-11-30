// S03 tuner (auto), S04 manual mode and reference tones, S05 tuning picker with custom tunings,
// S06 chromatic mode, with the S02 microphone card and a "tune by ear" fallback.
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { getAudio } from '../audio/context.js';
import { hzToNote, noteToHz } from '../dsp/notes.js';
import { pluck } from '../synth/pluck.js';
import { Tuner, Chromatic, instrumentPitch, PITCH_WINDOW } from '../tuner/tuner.js';
import { StringGate, harmonicity, rmsOf } from '../tuner/string-gate.js';
import { magnitudes } from '../dsp/fft.js';
import { gateRms } from '../settings.js';
import { renderMeter, setMeter } from '../ui/meter.js';
import { renderHeadstock, updateHeadstock } from '../ui/headstock.js';
import { permissionCard } from '../ui/permission.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { TUNINGS, GROUPS, INSTRUMENTS, instrumentById, tuningsFor, tuningById, letter, customNotes, checkCustomTuning } from '../data/tunings.js';
import { store } from '../store.js';

const TONE_SECONDS = 3;

const loadSettings = () => store.load('ga_settings_v1');
const saveTuner = (patch) => {
  const s = loadSettings();
  s.tuner = { ...s.tuner, ...patch };
  store.save('ga_settings_v1', s);
};

let tone = null;
/** Reference tone: a plucked string at the note, tuned to the A4 setting. */
function playTone(note, a4) {
  const ctx = getAudio();
  const samples = pluck(noteToHz(note, a4), ctx.sampleRate, TONE_SECONDS, { decay: 0.998 });
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const fade = Math.round(0.05 * ctx.sampleRate);
  for (let i = 0; i < samples.length; i++) samples[i] *= (0.45 / (peak || 1)) * Math.min(1, (samples.length - i) / fade);
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.copyToChannel(samples, 0);
  stopTone();
  tone = ctx.createBufferSource();
  tone.buffer = buf;
  tone.connect(ctx.destination);
  tone.start();
}
function stopTone() {
  if (tone) { try { tone.stop(); } catch { /* already ended */ } tone = null; }
}

function sheetList(current, custom, instrumentId) {
  const group = (id, title, list) => `<li class="section label-caps" id="tg-${id}">${title}</li>
    <li><div role="radiogroup" aria-labelledby="tg-${id}">${list.map((t) => `
      <button type="button" role="radio" data-tuning="${t.id}" aria-checked="${t.id === current.id}">${icon('check', { cls: 'check' })}<span class="name"></span><span class="detail">${t.strings.map(letter).join(' ')}</span></button>`).join('')}
    </div></li>`;
  const isCustom = current.id.startsWith('custom-');
  const presets = tuningsFor(instrumentId);
  const guitar = instrumentId === 'guitar6';
  return `<div class="pad">${radioGroup({ label: 'Instrument', cls: 'chips', id: 'ts-instrument', value: instrumentId, options: INSTRUMENTS.map((i) => [i.id, i.name]) })}</div>
    <ul class="list">${GROUPS.map(([g, title]) => { const list = presets.filter((t) => t.group === g); return list.length ? group(g, title, list) : ''; }).join('')}
    ${!guitar ? '' : custom.length ? group('custom', 'Custom', custom) : '<li class="section label-caps">Custom</li><li class="pad small muted">No custom tunings yet.</li>'}
    ${guitar ? `<li class="pad row"><button class="btn" type="button" data-new>${icon('plus')}New custom tuning</button>
      ${isCustom ? `<button class="btn danger" type="button" data-delete="${current.id}"></button>` : ''}</li>` : ''}</ul>`;
}

function sheetEditor(strings) {
  const notes = customNotes();
  return `<form class="stack pad" id="ct-form" novalidate>
    <h3>New custom tuning</h3>
    <div class="field"><label for="ct-name">Name</label>
      <input id="ct-name" maxlength="30" autocomplete="off" aria-describedby="ct-name-err"><p class="field-error" id="ct-name-err"></p></div>
    <fieldset class="ct-strings"><legend class="label-caps">Notes, low to high (B1 to E5)</legend>
      ${strings.map((n, i) => `<label class="ct-string"><span>String ${6 - i}</span><select data-s="${i}">${notes.map((x) => `<option${x === n ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`).join('')}
    </fieldset>
    <div class="row"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-cancel>Cancel</button></div>
  </form>`;
}

export const tunerView = {
  // query: mode=auto|manual|chromatic starts in that mode; sheet=1 opens the tuning list (Tools links).
  enter(el, params, query = {}) {
    let settings = loadSettings();
    let tuning = tuningById(settings.tuner.tuningId, settings.customTunings);
    const instrumentOf = (t) => instrumentById(t.instrumentId || 'guitar6');
    let sheetInstrument = instrumentOf(tuning).id;
    if (['auto', 'manual', 'chromatic'].includes(query.mode)) saveTuner({ mode: query.mode });
    let mode = ['manual', 'chromatic'].includes(query.mode || settings.tuner.mode) ? (query.mode || settings.tuner.mode) : 'auto';
    let target = 0; // manual mode and ear mode: string index, 0 = 6th string
    let stage = 'card'; // 'card' | 'ear' | 'listen'
    let off = null;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Tuner</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="tuner-controls">
        <button class="btn sm tuning-btn" type="button" id="t-tuning" aria-haspopup="dialog"></button>
        <div id="t-mode-wrap">${radioGroup({ label: 'Tuner mode', options: [['auto', 'Auto'], ['manual', 'Manual'], ['chromatic', 'Chromatic']], value: mode, id: 't-mode' })}</div>
      </div>
      <div id="tuner-body"></div>
      <div class="visually-hidden" aria-live="polite" id="tuner-live"></div>
      <dialog class="sheet" id="tuning-sheet" aria-labelledby="ts-title">
        <div class="sheet-head"><h2 id="ts-title" tabindex="-1">Tuning</h2>
          <button class="btn icon ghost" type="button" data-close aria-label="Close">${icon('close')}</button></div>
        <div class="sheet-body" id="ts-body"></div></dialog></div>`;
    const body = el.querySelector('#tuner-body');
    const sheet = el.querySelector('#tuning-sheet');
    const sheetBody = el.querySelector('#ts-body');
    const tuningBtn = el.querySelector('#t-tuning');
    const modeWrap = el.querySelector('#t-mode-wrap');

    const showControls = () => {
      const inst = instrumentOf(tuning);
      const name = `${inst.short ? `${inst.short}: ` : ''}${tuning.name}`;
      const notesText = tuning.strings.length > 7 ? `${tuning.strings.length} strings` : tuning.strings.map(letter).join(' ');
      tuningBtn.innerHTML = `${name.length > 24 ? `${name.slice(0, 23)}…` : name}<span class="mono muted">${notesText}</span>`;
      tuningBtn.setAttribute('aria-label', `Tuning: ${inst.name}, ${tuning.name}, ${tuning.strings.join(' ')}. Change tuning`);
      tuningBtn.hidden = stage === 'listen' && mode === 'chromatic';
      modeWrap.hidden = stage === 'ear';
    };
    const rerender = () => { showControls(); if (stage === 'listen') listen(); else if (stage === 'ear') ear(); };

    // S05: tuning sheet with custom tunings
    function showList() {
      settings = loadSettings();
      sheetBody.innerHTML = sheetList(tuning, settings.customTunings, sheetInstrument);
      bindRadio(sheetBody.querySelector('#ts-instrument'), (v) => {
        sheetInstrument = v;
        showList();
        sheetBody.querySelector(`#ts-instrument [data-value="${v}"]`).focus();
      });
      // Names go in as text: custom names are typed by the user.
      sheetBody.querySelectorAll('[data-tuning]').forEach((b) => { b.querySelector('.name').textContent = tuningById(b.dataset.tuning, settings.customTunings).name; });
      const del = sheetBody.querySelector('[data-delete]');
      if (del) { del.textContent = `Delete ${tuning.name}`; }
    }
    function showEditor() {
      const start = tuning.strings.length === 6 && tuning.strings.every((n) => customNotes().includes(n)) ? tuning.strings : TUNINGS[0].strings;
      sheetBody.innerHTML = sheetEditor(start);
      sheetBody.querySelector('#ct-name').focus();
    }
    function choose(t) {
      tuning = t;
      target = 0;
      saveTuner({ tuningId: t.id, instrumentId: instrumentOf(t).id });
      sheet.close();
      rerender(); // new targets, tuned marks cleared
    }
    tuningBtn.addEventListener('click', () => { sheetInstrument = instrumentOf(tuning).id; showList(); sheet.showModal(); sheet.querySelector('#ts-title').focus(); });
    sheet.querySelector('[data-close]').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.close(); return; } // backdrop
      const pick = e.target.closest('[data-tuning]');
      if (pick) { choose(tuningById(pick.dataset.tuning, settings.customTunings)); return; }
      if (e.target.closest('[data-new]')) { showEditor(); return; }
      if (e.target.closest('[data-cancel]')) { showList(); sheetBody.querySelector('[data-new]').focus(); return; }
      const del = e.target.closest('[data-delete]');
      if (del) {
        const s = loadSettings();
        const gone = s.customTunings.find((t) => t.id === del.dataset.delete);
        s.customTunings = s.customTunings.filter((t) => t.id !== del.dataset.delete);
        store.save('ga_settings_v1', s);
        toast(`Deleted ${gone ? gone.name : 'the tuning'}`, 'info');
        choose(TUNINGS[0]);
      }
    });
    sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      const s = loadSettings();
      const draft = {
        id: `custom-${Date.now().toString(36)}`,
        name: sheetBody.querySelector('#ct-name').value,
        group: 'custom',
        strings: [...sheetBody.querySelectorAll('[data-s]')].map((x) => x.value),
      };
      const check = checkCustomTuning(draft, s.customTunings);
      const nameInput = sheetBody.querySelector('#ct-name');
      sheetBody.querySelector('#ct-name-err').textContent = check.name || '';
      if (check.name) nameInput.setAttribute('aria-invalid', 'true'); else nameInput.removeAttribute('aria-invalid');
      sheetBody.querySelectorAll('[data-s]').forEach((x, i) => { if (check.strings.includes(i)) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid'); });
      if (!check.ok) { (check.name ? nameInput : sheetBody.querySelector('[aria-invalid="true"]')).focus(); return; }
      draft.name = draft.name.trim();
      s.customTunings = [...s.customTunings, draft];
      store.save('ga_settings_v1', s);
      settings = s;
      toast(`Saved ${draft.name}`, 'success');
      choose(draft);
    });
    sheet.addEventListener('close', () => tuningBtn.focus());

    // S04 / S06: mode
    bindRadio(el.querySelector('#t-mode'), (v) => {
      mode = v;
      saveTuner({ mode });
      rerender();
    });

    function showCard(kind) {
      stage = 'card';
      showControls();
      body.innerHTML = `${permissionCard(kind, { lead: 'Pluck a string and the tuner finds it.' })}
        <div class="center"><button class="btn ghost" type="button" data-action="ear">${icon('speaker')}Tune by ear instead</button></div>`;
      const btn = body.querySelector('[data-action="mic"]');
      if (btn) btn.addEventListener('click', start);
      body.querySelector('[data-action="ear"]').addEventListener('click', () => { ear(); body.querySelector('h2')?.focus(); });
    }

    // S04 without a microphone: reference tones only
    function ear() {
      if (off) off();
      releaseMic();
      stage = 'ear';
      showControls();
      const notes = tuning.strings;
      body.innerHTML = `<div class="tuner-stage">
        <h2 class="center" tabindex="-1">Tune by ear</h2>
        <p class="small muted center">Tap a string to hear its note, then turn the peg until your string sounds the same.</p>
        <div id="t-head">${renderHeadstock({ notes, interactive: true, mirror: settings.leftHanded })}</div>
        <button class="btn" type="button" id="t-use-mic">${icon('mic')}Use the microphone</button></div>`;
      const head = body.querySelector('#t-head');
      updateHeadstock(head, { notes, states: [], selected: target });
      head.addEventListener('click', (e) => {
        const peg = e.target.closest('button.peg');
        if (!peg) return;
        target = notes.length - Number(peg.dataset.string);
        updateHeadstock(head, { notes, states: [], selected: target });
        playTone(notes[target], settings.a4Hz);
      });
      body.querySelector('#t-use-mic').addEventListener('click', () => { stopTone(); showCard('prompt'); });
    }

    async function start() {
      try {
        await ensureMic();
      } catch (e) {
        showCard(e instanceof MicError ? e.kind : 'busy');
        return;
      }
      listen();
    }

    function listen() {
      if (off) off();
      stage = 'listen';
      settings = loadSettings();
      showControls();
      const mic = currentMic();
      const sr = mic.sampleRate;
      const notes = tuning.strings;
      const chromatic = mode === 'chromatic';
      const manual = mode === 'manual';
      const minRms = gateRms(settings.noiseGate);
      const tuner = chromatic ? new Chromatic({ a4: settings.a4Hz }) : new Tuner(notes, { a4: settings.a4Hz, target: manual ? target : null });
      const n = notes.length;
      const pitchCfg = instrumentOf(tuning).pitch;
      const WINDOW = PITCH_WINDOW * pitchCfg.decimate;
      if (target >= n) target = 0;
      const win = new Float32Array(WINDOW);
      let blocks = 0, latest = null, raf = 0;
      const idleHint = chromatic ? () => 'Play any note.' : manual ? () => `Pluck string ${n - target}, ${notes[target]}.` : () => 'Pluck one string and let it ring.';

      body.innerHTML = `<div class="tuner-stage">
        ${renderMeter({ label: 'Tuning' })}
        <div class="readout"><span class="hero-num idle" id="t-note">-</span><span class="octave" id="t-oct"></span>
          <div class="detail" id="t-detail">&nbsp;</div></div>
        <div class="tuner-hint-row"><p class="tuner-hint small muted" id="t-hint">${idleHint()}</p>
          ${manual ? `<button class="btn sm" type="button" id="t-tone">${icon('speaker')}<span>Play ${notes[target]}</span></button>` : ''}</div>
        ${chromatic ? '' : `<div id="t-head">${renderHeadstock({ notes, interactive: manual, mirror: settings.leftHanded })}</div>`}
        <button class="btn ghost sm" type="button" id="t-stop">Stop listening</button></div>`;
      const meter = body.querySelector('.meter');
      const $ = (id) => body.querySelector(id);
      const head = $('#t-head');
      let lastTuned = chromatic ? [] : tuner.tuned.slice();
      let lastStates = '';

      const paintHead = (r) => {
        if (chromatic) return;
        const live = r && r.state !== 'idle' && r.cents != null;
        const states = notes.map((_, s) => (r && r.tuned[s] ? 'tuned' : s === (manual ? target : r && r.string) && (manual || live) ? 'target' : 'idle'));
        const key = states.join() + target;
        if (key === lastStates) return;
        lastStates = key;
        updateHeadstock(head, { notes, states, selected: manual ? target : -1 });
      };
      paintHead(null);

      if (manual) {
        head.addEventListener('click', (e) => {
          const peg = e.target.closest('button.peg');
          if (!peg) return;
          target = n - Number(peg.dataset.string);
          tuner.setTarget(target);
          latest = null;
          setMeter(meter, null);
          $('#t-note').textContent = '-'; $('#t-note').className = 'hero-num idle'; $('#t-oct').textContent = '';
          $('#t-detail').innerHTML = '&nbsp;';
          $('#t-hint').textContent = idleHint();
          $('#t-tone span').textContent = `Play ${notes[target]}`;
          paintHead({ state: 'idle', cents: null, string: target, tuned: tuner.tuned.slice() });
        });
        $('#t-tone').addEventListener('click', () => playTone(notes[target], settings.a4Hz));
      }

      // A sound the gate turned away gets a word, so silence on the meter is not a mystery.
      const ignoredHint = (r) => (r.gate === 'unsteady' ? 'That pitch wavers, so it is not a string: ignored.'
        : r.gate === 'held' || r.gate === 'pure-tone' ? 'That does not sound like a plucked string: ignored.' : '');

      const renderChromatic = (r) => {
        const live = r.state !== 'idle';
        setMeter(meter, live ? r.cents : null);
        if (r.state === 'in-tune') meter.dataset.band = 'in-tune';
        const noteEl = $('#t-note');
        noteEl.classList.toggle('idle', !live);
        noteEl.classList.toggle('ok', r.state === 'in-tune');
        if (!live) { $('#t-hint').textContent = ignoredHint(r) || idleHint(); return; }
        const c = Math.round(r.cents);
        noteEl.textContent = r.name; $('#t-oct').textContent = r.octave;
        $('#t-detail').textContent = `${c === 0 ? 'in tune' : `${c > 0 ? '+' : '−'}${Math.abs(c)} cents`}, ${r.hz.toFixed(1)} Hz`;
        $('#t-hint').textContent = r.state === 'in-tune' || c === 0 ? 'In tune.' : c < 0 ? 'Flat.' : 'Sharp.';
      };

      const render = () => {
        raf = 0;
        const r = latest;
        if (!r) return;
        if (chromatic) { renderChromatic(r); return; }
        const live = r.state !== 'idle' && r.cents != null;
        setMeter(meter, live ? r.cents : null);
        if (r.state === 'in-tune') meter.dataset.band = 'in-tune';
        const noteEl = $('#t-note');
        if (r.string >= 0 && live) {
          const nt = hzToNote(tuner.hz[r.string], settings.a4Hz);
          noteEl.textContent = nt.name; $('#t-oct').textContent = nt.octave;
          noteEl.classList.toggle('idle', false);
          noteEl.classList.toggle('ok', r.state === 'in-tune');
          const c = Math.round(r.cents);
          $('#t-detail').textContent = `String ${n - r.string}, ${c === 0 ? 'in tune' : `${Math.abs(c)} cents ${c < 0 ? 'flat' : 'sharp'}`}`;
          $('#t-hint').textContent = r.state === 'in-tune' ? (manual ? 'In tune. Choose the next string.' : 'In tune. Next string.')
            : Math.abs(c) > 50 ? (c < 0 ? 'Far too low: is this the right string?' : 'Far too high: is this the right string?')
              : c === 0 ? 'In tune. Let it ring.' : c < 0 ? 'Too low: tighten slowly.' : 'Too high: loosen slowly.';
        } else {
          noteEl.classList.add('idle'); noteEl.classList.remove('ok');
          $('#t-hint').textContent = ignoredHint(r) || idleHint();
        }
        paintHead(r);
        r.tuned.forEach((t, s) => {
          if (t && !lastTuned[s]) el.querySelector('#tuner-live').textContent = `String ${n - s}, ${notes[s]}, in tune`;
        });
        lastTuned = r.tuned.slice();
      };

      // Only plucked strings are read: an attack that keeps fading, with overtones (string-gate.js).
      const gate = new StringGate(minRms);
      const unsubscribe = mic.onBlock(({ samples }) => {
        const k = Math.min(samples.length, WINDOW);
        win.copyWithin(0, k);
        win.set(samples.subarray(samples.length - k), WINDOW - k);
        const now = performance.now();
        gate.block(rmsOf(samples), now);
        if (++blocks % 2) return;
        let pitch = instrumentPitch(win, sr, pitchCfg, minRms);
        if (pitch && !gate.accepts(harmonicity(magnitudes(win, 8192), sr, pitch.hz), now, pitch.hz)) pitch = null;
        latest = tuner.update(pitch, now);
        latest.gate = gate.reason;
        if (!raf) raf = requestAnimationFrame(render);
      });

      $('#t-stop').addEventListener('click', () => { stop(); showCard('prompt'); });
      off = () => { unsubscribe(); if (raf) cancelAnimationFrame(raf); off = null; };
    }

    function stop() {
      if (off) off();
      stopTone();
      releaseMic();
    }

    if (currentMic()) listen(); else showCard('prompt');
    if (query.sheet === '1') tuningBtn.click();
    return () => { if (sheet.open) sheet.close(); stop(); };
  },
};
