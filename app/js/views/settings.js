// S15 settings and S16 latency calibration.
import { getAudio } from '../audio/context.js';
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { scheduleClick } from '../audio/click.js';
import { OnsetDetector } from '../dsp/onset.js';
import { estimateLatency, LOOPBACK, TAP } from '../calibrate/latency.js';
import { A4_MIN, A4_MAX, gateDb } from '../settings.js';
import { permissionCard } from '../ui/permission.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { applyTheme } from '../ui/theme.js';
import { store } from '../store.js';

const KEY = 'ga_settings_v1';
const SOURCE = { estimate: 'estimated from this device', loopback: 'measured with the speaker', tap: 'measured by strumming' };

function back() {
  if (history.length > 1) history.back(); else location.hash = '#/tuner';
}

/** The delay the practice screen will use, and where it comes from. */
export const latencyText = (s) => (s.latencyMs != null ? `${s.latencyMs} ms, ${SOURCE[s.latencySource]}` : SOURCE.estimate);

export const settingsView = {
  enter(el) {
    const render = () => {
      const s = store.load(KEY);
      el.innerHTML = `<div class="content screen settings">
        <header class="topbar"><button class="btn icon ghost" type="button" data-back aria-label="Back">${icon('back')}</button><h1>Settings</h1></header>
        <section class="card stack" aria-labelledby="st-play"><h2 id="st-play">Playing</h2>
          <button class="switch" type="button" role="switch" id="st-left" aria-checked="${s.leftHanded}"><span class="track"></span><span>Left-handed: mirror the headstock, chord diagrams and fretboard</span></button>
          <div class="setting-row"><span id="st-theme-label">Theme</span>${radioGroup({ label: 'Theme', id: 'st-theme', value: s.theme, options: [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] })}</div>
        </section>
        <section class="card stack" aria-labelledby="st-tuner"><h2 id="st-tuner">Tuner</h2>
          <div class="setting-row"><span id="st-a4-label">Reference pitch A4</span>
            <div class="stepper" role="group" aria-labelledby="st-a4-label">
              <button class="btn icon sm" type="button" data-a4="-1" aria-label="Lower A4">${icon('minus')}</button>
              <span class="value num" id="st-a4">${s.a4Hz}</span><span class="small muted">Hz</span>
              <button class="btn icon sm" type="button" data-a4="1" aria-label="Raise A4">${icon('plus')}</button></div></div>
          <p class="xs muted">440 Hz is standard. Change it only to match another instrument.</p>
          <label class="setting-row" for="st-gate"><span>Noise gate</span><span class="num small" id="st-gate-out"></span></label>
          <input type="range" id="st-gate" min="0" max="100" step="1" value="${Math.round(s.noiseGate * 100)}" aria-describedby="st-gate-help">
          <p class="xs muted" id="st-gate-help">Raise it if the tuner reacts to room noise; lower it if it misses quiet strings.</p>
        </section>
        <section class="card stack" aria-labelledby="st-timing"><h2 id="st-timing">Timing</h2>
          <p class="small">Audio delay: <strong id="st-latency"></strong></p>
          <p class="xs muted">Practice scoring subtracts this delay, so on-time strums count as on time.</p>
          <a class="btn" href="#/settings/latency">Measure the delay</a>
        </section>
        <section class="card stack" aria-labelledby="st-data"><h2 id="st-data">Your data</h2>
          <p class="xs muted">Everything stays on this device. Save a backup before clearing the browser or changing phone.</p>
          <div class="row"><button class="btn" type="button" id="st-export">Save a backup</button>
            <label class="btn" for="st-import-file">Restore a backup</label>
            <input type="file" id="st-import-file" accept="application/json,.json" class="visually-hidden"></div>
          <p class="small" id="st-import-msg" role="status"></p>
        </section></div>`;
      const $ = (q) => el.querySelector(q);
      const update = (patch) => { const d = store.load(KEY); store.save(KEY, { ...d, ...patch }); };
      $('[data-back]').addEventListener('click', back);
      bindRadio($('#st-theme'), (v) => { update({ theme: v }); applyTheme(v); });
      $('#st-left').addEventListener('click', (e) => {
        const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
        update({ leftHanded: on });
        e.currentTarget.setAttribute('aria-checked', String(on));
      });
      const showA4 = () => {
        const v = store.load(KEY).a4Hz;
        $('#st-a4').textContent = v;
        $('[data-a4="-1"]').disabled = v <= A4_MIN;
        $('[data-a4="1"]').disabled = v >= A4_MAX;
      };
      el.querySelectorAll('[data-a4]').forEach((b) => b.addEventListener('click', () => {
        update({ a4Hz: Math.min(A4_MAX, Math.max(A4_MIN, store.load(KEY).a4Hz + Number(b.dataset.a4))) });
        showA4();
      }));
      const gate = $('#st-gate');
      const showGate = () => {
        const v = Number(gate.value) / 100;
        $('#st-gate-out').textContent = `${Math.round(gateDb(v))} dB`;
        gate.style.setProperty('--fill', `${gate.value}%`);
        gate.setAttribute('aria-valuetext', `ignore sounds below ${Math.round(gateDb(v))} decibels`);
      };
      gate.addEventListener('input', () => { update({ noiseGate: Number(gate.value) / 100 }); showGate(); });
      showA4();
      showGate();
      $('#st-latency').textContent = latencyText(s);

      $('#st-export').addEventListener('click', () => {
        const data = store.exportAll();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        a.download = `guitar-practice-backup-${data.exportedAt.slice(0, 10)}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
      $('#st-import-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        let msg;
        try {
          let data;
          try { data = JSON.parse(await file.text()); } catch { throw new Error('This file is not a backup from this app.'); }
          store.importAll(data);
          toast('Backup restored', 'success');
          render();
          return;
        } catch (err) {
          msg = err.message;
        }
        $('#st-import-msg').textContent = `Not restored: ${msg} Nothing was changed.`;
      });
    };
    render();
    return null;
  },
};

export const latencyView = {
  enter(el) {
    let cancel = null, left = false;
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/settings" aria-label="Back">${icon('back')}</a><h1>Audio delay</h1></header>
      <p class="small">Sound takes time to reach the speaker and to come back through the microphone. Measuring it makes practice timing fair on this device.</p>
      <p class="small">Now: <strong id="lt-now"></strong></p>
      <section class="card stack" aria-labelledby="lt-loop"><h2 id="lt-loop">Measure with the speaker</h2>
        <p class="small muted">Unplug headphones, turn the volume up and keep the room quiet. The app plays ${LOOPBACK.clicks} clicks and listens for them.</p>
        <button class="btn primary" type="button" data-measure="loopback">${icon('play')}Start</button></section>
      <section class="card stack" aria-labelledby="lt-tap"><h2 id="lt-tap">Measure by strumming</h2>
        <p class="small muted">If the speaker test fails (for example with headphones): strum a muted string exactly on each of ${TAP.clicks} clicks.</p>
        <button class="btn" type="button" data-measure="tap">${icon('play')}Start</button></section>
      <div id="lt-run" aria-live="polite"></div>
      <button class="btn ghost" type="button" id="lt-reset">Use the estimate instead</button></div>`;
    const $ = (q) => el.querySelector(q);
    const showNow = () => { $('#lt-now').textContent = latencyText(store.load(KEY)); };
    showNow();

    async function measure(kind) {
      const cfg = kind === 'loopback' ? LOOPBACK : TAP;
      const run = $('#lt-run');
      run.innerHTML = ''; // an earlier result must not stay on screen during a new measurement
      const ctx = getAudio(); // inside the tap
      try {
        await ensureMic();
      } catch (e) {
        run.innerHTML = permissionCard(e instanceof MicError ? e.kind : 'busy');
        run.querySelector('[data-action="mic"]')?.addEventListener('click', () => measure(kind));
        return;
      }
      el.querySelectorAll('[data-measure], #lt-reset').forEach((b) => { b.disabled = true; });
      const mic = currentMic();
      const sr = mic.sampleRate;
      const detector = new OnsetDetector(sr);
      const onsets = [];
      let f0 = null, total = 0;
      const unsubscribe = mic.onBlock(({ frame, samples }) => {
        if (f0 == null) f0 = frame;
        for (const o of detector.push(samples)) onsets.push((f0 + o.index) / sr);
        total += samples.length;
      });
      const first = ctx.currentTime + (kind === 'tap' ? 2 : 1);
      const clicks = Array.from({ length: cfg.clicks }, (_, k) => first + k * cfg.gap);
      // Tap: one bar of count-in clicks first, so the strumming can settle into the beat.
      if (kind === 'tap') for (let k = 1; k <= 4; k++) scheduleClick(ctx, first - (k * cfg.gap) / 2, { volume: 0.4 });
      clicks.forEach((t) => scheduleClick(ctx, t, { accent: true, volume: 0.9 }));
      run.innerHTML = `<div class="card stack"><p class="small" id="lt-status">${kind === 'tap' ? 'Get ready: strum on the loud clicks.' : 'Listening…'}</p>
        <div class="progress" role="progressbar" aria-label="Clicks played" aria-valuemin="0" aria-valuemax="${cfg.clicks}" aria-valuenow="0"><span id="lt-bar"></span></div></div>`;
      const end = clicks[clicks.length - 1] + cfg.window[1] + 0.3;
      await new Promise((resolve) => {
        let raf = 0;
        const tick = () => {
          const done = clicks.filter((t) => t <= ctx.currentTime).length;
          $('#lt-bar').style.setProperty('--value', `${(done / cfg.clicks) * 100}%`);
          $('.progress').setAttribute('aria-valuenow', String(done));
          if (ctx.currentTime >= end) { resolve(); return; }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        cancel = () => { cancelAnimationFrame(raf); resolve(); };
      });
      unsubscribe();
      releaseMic();
      cancel = null;
      if (left) return; // the user went to another screen
      const r = estimateLatency(clicks, onsets, cfg);
      let text;
      if (r.ok) {
        const s = store.load(KEY);
        store.save(KEY, { ...s, latencyMs: r.ms, latencySource: kind });
        text = `Measured ${r.ms} ms (${r.hits} of ${cfg.clicks} clicks, spread ${Math.round(r.spreadMs)} ms). Saved.`;
      } else if (r.reason === 'too-few') {
        text = `Only ${r.hits} of ${cfg.clicks} clicks were ${kind === 'tap' ? 'matched by a strum' : 'heard'}. ${kind === 'tap' ? 'Strum firmly on each loud click.' : 'Turn the volume up and unplug headphones, or measure by strumming.'} Nothing was saved.`;
      } else {
        text = `The timing varied too much (spread ${Math.round(r.spreadMs)} ms). Try again${kind === 'tap' ? ', strumming as evenly as you can' : ' in a quieter room'}. Nothing was saved.`;
      }
      run.innerHTML = `<div class="card ${r.ok ? '' : 'warn'}"><p class="small" id="lt-result">${text}</p></div>`;
      el.querySelectorAll('[data-measure], #lt-reset').forEach((b) => { b.disabled = false; });
      showNow();
    }

    el.querySelectorAll('[data-measure]').forEach((b) => b.addEventListener('click', () => measure(b.dataset.measure)));
    $('#lt-reset').addEventListener('click', () => {
      const s = store.load(KEY);
      store.save(KEY, { ...s, latencyMs: null, latencySource: 'estimate' });
      showNow();
      toast('Using the estimate', 'info');
    });
    return () => { left = true; if (cancel) cancel(); releaseMic(); };
  },
};
