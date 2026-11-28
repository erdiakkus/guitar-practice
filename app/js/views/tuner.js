// S03 tuner (auto), S04 manual mode, S05 tuning picker (sheet), with the S02 microphone card.
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { detectPitch } from '../dsp/pitch.js';
import { hzToNote } from '../dsp/notes.js';
import { Tuner } from '../tuner/tuner.js';
import { renderMeter, setMeter } from '../ui/meter.js';
import { renderHeadstock, updateHeadstock } from '../ui/headstock.js';
import { permissionCard } from '../ui/permission.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { TUNINGS, GROUPS, tuningById, letter } from '../data/tunings.js';
import { store } from '../store.js';

const WINDOW = 2048;

const saveTuner = (patch) => {
  const s = store.load('ga_settings_v1');
  s.tuner = { ...s.tuner, ...patch };
  store.save('ga_settings_v1', s);
};

function tuningSheet(currentId) {
  const rows = GROUPS.map(([g, title]) => `<li class="section label-caps" id="tg-${g}">${title}</li>
    <li><div role="radiogroup" aria-labelledby="tg-${g}">${TUNINGS.filter((t) => t.group === g).map((t) => `
      <button type="button" role="radio" data-tuning="${t.id}" aria-checked="${t.id === currentId}">${icon('check', { cls: 'check' })}${t.name}<span class="detail">${t.strings.map(letter).join(' ')}</span></button>`).join('')}
    </div></li>`).join('');
  return `<dialog class="sheet" id="tuning-sheet" aria-labelledby="ts-title">
    <div class="sheet-head"><h2 id="ts-title" tabindex="-1">Tuning</h2>
      <button class="btn icon ghost" type="button" data-close aria-label="Close">${icon('close')}</button></div>
    <ul class="list sheet-body">${rows}</ul></dialog>`;
}

export const tunerView = {
  enter(el) {
    const settings = store.load('ga_settings_v1');
    let tuning = tuningById(settings.tuner.tuningId);
    let mode = settings.tuner.mode === 'manual' ? 'manual' : 'auto';
    let target = 0; // manual mode: string index, 0 = 6th string
    let off = null;
    let tuner = null;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Tuner</h1></header>
      <div class="tuner-controls">
        <button class="btn sm tuning-btn" type="button" id="t-tuning" aria-haspopup="dialog"></button>
        ${radioGroup({ label: 'Tuner mode', options: [['auto', 'Auto'], ['manual', 'Manual']], value: mode, id: 't-mode' })}
      </div>
      <div id="tuner-body"></div>
      <div class="visually-hidden" aria-live="polite" id="tuner-live"></div>
      ${tuningSheet(tuning.id)}</div>`;
    const body = el.querySelector('#tuner-body');
    const sheet = el.querySelector('#tuning-sheet');
    const tuningBtn = el.querySelector('#t-tuning');
    const showTuning = () => {
      tuningBtn.innerHTML = `${tuning.name}<span class="mono muted">${tuning.strings.map(letter).join(' ')}</span>`;
      tuningBtn.setAttribute('aria-label', `Tuning: ${tuning.name}, ${tuning.strings.join(' ')}. Change tuning`);
    };
    showTuning();

    // S05: tuning sheet
    tuningBtn.addEventListener('click', () => { sheet.showModal(); sheet.querySelector('#ts-title').focus(); });
    sheet.querySelector('[data-close]').addEventListener('click', () => sheet.close());
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.close(); return; } // backdrop
      const b = e.target.closest('[data-tuning]');
      if (!b) return;
      sheet.querySelectorAll('[data-tuning]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      tuning = tuningById(b.dataset.tuning);
      saveTuner({ tuningId: tuning.id });
      showTuning();
      sheet.close();
      if (off) listen(); // new targets, tuned marks cleared
    });

    // S04: mode
    bindRadio(el.querySelector('#t-mode'), (v) => {
      mode = v;
      saveTuner({ mode });
      if (off) listen();
    });

    const showCard = (kind) => {
      body.innerHTML = permissionCard(kind, { lead: 'Pluck a string and the tuner finds it.' });
      const btn = body.querySelector('[data-action="mic"]');
      if (btn) btn.addEventListener('click', start);
    };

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
      const mic = currentMic();
      const sr = mic.sampleRate;
      const notes = tuning.strings;
      const manual = mode === 'manual';
      tuner = new Tuner(notes, { a4: settings.a4Hz, target: manual ? target : null });
      const win = new Float32Array(WINDOW);
      let blocks = 0, latest = null, raf = 0;
      const idleHint = manual ? () => `Pluck string ${6 - target}, ${notes[target]}.` : () => 'Pluck one string and let it ring.';

      body.innerHTML = `<div class="tuner-stage">
        ${renderMeter({ label: 'Tuning' })}
        <div class="readout"><span class="hero-num idle" id="t-note">-</span><span class="octave" id="t-oct"></span>
          <div class="detail" id="t-detail">&nbsp;</div></div>
        <p class="tuner-hint small muted" id="t-hint">${idleHint()}</p>
        <div id="t-head">${renderHeadstock({ notes, interactive: manual, mirror: settings.leftHanded })}</div>
        <button class="btn ghost sm" type="button" id="t-stop">Stop listening</button></div>`;
      const meter = body.querySelector('.meter');
      const $ = (id) => body.querySelector(id);
      const head = $('#t-head');
      let lastTuned = tuner.tuned.slice();
      let lastStates = '';

      const paintHead = (r) => {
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
          target = 6 - Number(peg.dataset.string);
          tuner.setTarget(target);
          latest = null;
          setMeter(meter, null);
          $('#t-note').textContent = '-'; $('#t-note').className = 'hero-num idle'; $('#t-oct').textContent = '';
          $('#t-detail').innerHTML = '&nbsp;';
          $('#t-hint').textContent = idleHint();
          paintHead({ state: 'idle', cents: null, string: target, tuned: tuner.tuned.slice() });
        });
      }

      const render = () => {
        raf = 0;
        const r = latest;
        if (!r) return;
        const live = r.state !== 'idle' && r.cents != null;
        setMeter(meter, live ? r.cents : null);
        if (r.state === 'in-tune') meter.dataset.band = 'in-tune';
        const noteEl = $('#t-note');
        if (r.string >= 0 && live) {
          const n = hzToNote(tuner.hz[r.string], settings.a4Hz);
          noteEl.textContent = n.name; $('#t-oct').textContent = n.octave;
          noteEl.classList.toggle('idle', false);
          noteEl.classList.toggle('ok', r.state === 'in-tune');
          const c = Math.round(r.cents);
          $('#t-detail').textContent = `String ${6 - r.string}, ${c === 0 ? 'in tune' : `${Math.abs(c)} cents ${c < 0 ? 'flat' : 'sharp'}`}`;
          $('#t-hint').textContent = r.state === 'in-tune' ? (manual ? 'In tune. Choose the next string.' : 'In tune. Next string.')
            : Math.abs(c) > 50 ? (c < 0 ? 'Far too low: is this the right string?' : 'Far too high: is this the right string?')
              : c < 0 ? 'Too low: tighten slowly.' : 'Too high: loosen slowly.';
        } else {
          noteEl.classList.add('idle'); noteEl.classList.remove('ok');
          $('#t-hint').textContent = idleHint();
        }
        paintHead(r);
        r.tuned.forEach((t, s) => {
          if (t && !lastTuned[s]) el.querySelector('#tuner-live').textContent = `String ${6 - s}, ${notes[s]}, in tune`;
        });
        lastTuned = r.tuned.slice();
      };

      const unsubscribe = mic.onBlock(({ samples }) => {
        const n = Math.min(samples.length, WINDOW);
        win.copyWithin(0, n);
        win.set(samples.subarray(samples.length - n), WINDOW - n);
        if (++blocks % 2) return;
        latest = tuner.update(detectPitch(win, sr), performance.now());
        if (!raf) raf = requestAnimationFrame(render);
      });

      $('#t-stop').addEventListener('click', () => { stop(); showCard('prompt'); });
      off = () => { unsubscribe(); if (raf) cancelAnimationFrame(raf); off = null; };
    }

    function stop() {
      if (off) off();
      releaseMic();
    }

    if (currentMic()) listen(); else showCard('prompt');
    return () => { if (sheet.open) sheet.close(); stop(); };
  },
};
