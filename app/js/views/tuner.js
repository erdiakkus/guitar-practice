// S03 tuner (auto mode, standard tuning) with the S02 microphone card.
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { detectPitch } from '../dsp/pitch.js';
import { hzToNote } from '../dsp/notes.js';
import { Tuner } from '../tuner/tuner.js';
import { renderMeter, setMeter } from '../ui/meter.js';
import { renderHeadstock } from '../ui/headstock.js';
import { permissionCard } from '../ui/permission.js';
import { STANDARD_TUNING } from '../music/theory.js';
import { store } from '../store.js';

const WINDOW = 2048;

export const tunerView = {
  enter(el) {
    const settings = store.load('ga_settings_v1');
    const notes = STANDARD_TUNING;
    let off = null;

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Tuner</h1><span class="sub">Guitar, standard tuning</span></header>
      <div id="tuner-body"></div>
      <div class="visually-hidden" aria-live="polite" id="tuner-live"></div></div>`;
    const body = el.querySelector('#tuner-body');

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
      const mic = currentMic();
      const sr = mic.sampleRate;
      const tuner = new Tuner(notes, { a4: settings.a4Hz });
      const win = new Float32Array(WINDOW);
      let blocks = 0, latest = null, raf = 0;

      body.innerHTML = `<div class="tuner-stage">
        ${renderMeter({ label: 'Tuning' })}
        <div class="readout"><span class="hero-num idle" id="t-note">-</span><span class="octave" id="t-oct"></span>
          <div class="detail" id="t-detail">&nbsp;</div></div>
        <p class="tuner-hint small muted" id="t-hint">Pluck one string and let it ring.</p>
        <div id="t-head">${renderHeadstock({ notes, interactive: false, mirror: settings.leftHanded })}</div>
        <button class="btn ghost sm" type="button" id="t-stop">Stop listening</button></div>`;
      const meter = body.querySelector('.meter');
      const $ = (id) => body.querySelector(id);
      let lastTuned = tuner.tuned.slice();
      let lastStates = '';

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
          $('#t-hint').textContent = r.state === 'in-tune' ? 'In tune. Next string.' : c < 0 ? 'Too low: tighten slowly.' : 'Too high: loosen slowly.';
        } else {
          noteEl.classList.add('idle'); noteEl.classList.remove('ok');
          $('#t-hint').textContent = 'Pluck one string and let it ring.';
        }
        const states = notes.map((_, s) => (r.tuned[s] ? 'tuned' : s === r.string && live ? 'target' : 'idle'));
        if (states.join() !== lastStates) {
          lastStates = states.join();
          $('#t-head').innerHTML = renderHeadstock({ notes, states, interactive: false, mirror: settings.leftHanded });
        }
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
      off = () => { unsubscribe(); if (raf) cancelAnimationFrame(raf); };
    }

    function stop() {
      if (off) off();
      off = null;
      releaseMic();
    }

    if (currentMic()) listen(); else showCard('prompt');
    return stop;
  },
};
