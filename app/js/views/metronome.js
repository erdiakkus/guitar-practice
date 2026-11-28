// S07 metronome: tempo by slider, stepper, typed value or tap; meter; beat accents; subdivision,
// sound and volume; start / stop. S08 sheet: count-in and training (silent bars, ramp, stop after).
import { getAudio } from '../audio/context.js';
import { scheduleClick } from '../audio/click.js';
import { BeatScheduler } from '../metronome/scheduler.js';
import { METERS, MIN_BPM, MAX_BPM, SUBDIVISIONS, SOUNDS, COUNT_IN, clampBpm, defaultAccents, nextLevel, barPlan, TapTempo } from '../metronome/meter.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

const KEY = 'ga_metronome_v1';
const LEVEL_TEXT = { accent: 'accent', normal: 'normal', mute: 'muted' };
const SUB_LABEL = { quarter: 'Quarter', eighth: 'Eighths', sixteenth: '16ths', triplet: 'Triplets', swing: 'Swing' };
const SOUND_LABEL = { click: 'Click', wood: 'Wood', beep: 'Beep', soft: 'Soft' };

// S08 steppers: [field in training, label, min, max, step, format]
const off0 = (v) => (v === 0 ? 'Off' : String(v));
const TRAINING = [
  ['playBars', 'Play bars', 0, 32, 1, off0],
  ['muteBars', 'Then silent bars', 0, 32, 1, off0],
  ['rampBpm', 'Speed up by (BPM)', 0, 50, 1, off0],
  ['rampEveryBars', 'Every (bars)', 1, 32, 1, String],
  ['maxBpm', 'Up to (BPM)', MIN_BPM, MAX_BPM, 5, String],
  ['stopAfterBars', 'Stop after (bars)', 0, 999, 4, off0],
];

const masterGain = (volume) => ((volume / 100) ** 2) * 1.25;

export const metronomeView = {
  enter(el) {
    const doc = store.load(KEY);
    const save = () => store.save(KEY, doc);
    const tapper = new TapTempo();
    let sched = null, raf = 0, queue = [], master = null, endAt = null;

    el.innerHTML = `<div class="content screen metro">
      <header class="topbar"><h1>Metronome</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="metro-grid">
      <section class="card stack metro-tempo">
        <div class="bpm-hero"><input class="hero-num bpm-input" id="m-bpm" inputmode="numeric" autocomplete="off" enterkeyhint="done"
          aria-label="Tempo in beats per minute" aria-describedby="m-bpm-help"><span class="unit">BPM</span></div>
        <p class="xs muted center" id="m-bpm-help">${MIN_BPM} to ${MAX_BPM}</p>
        <div class="slider">
          <button class="btn icon sm" type="button" data-step="-1" aria-label="Decrease tempo">${icon('minus')}</button>
          <input type="range" id="m-slider" min="${MIN_BPM}" max="${MAX_BPM}" step="1" aria-label="Tempo">
          <button class="btn icon sm" type="button" data-step="1" aria-label="Increase tempo">${icon('plus')}</button>
        </div>
        <button class="btn" type="button" id="m-tap">Tap tempo</button>
      </section>
      <section class="stack">
        <h2 class="label-caps" id="m-beats-label">Beats</h2>
        <div class="beats" id="m-beats" role="group" aria-labelledby="m-beats-label"></div>
        <p class="xs muted center" id="m-status" aria-live="off">Tap a beat to change it: accent, normal, muted.</p>
        <h2 class="label-caps">Time signature</h2>
        <div id="m-meter-wrap"></div>
        <h2 class="label-caps">Subdivision</h2>
        ${radioGroup({ label: 'Subdivision', cls: 'chips', id: 'm-sub', value: doc.subdivision, options: Object.keys(SUBDIVISIONS).map((k) => [k, SUB_LABEL[k]]) })}
        <h2 class="label-caps">Sound</h2>
        ${radioGroup({ label: 'Sound', cls: 'chips', id: 'm-sound', value: doc.sound, options: SOUNDS.map((k) => [k, SOUND_LABEL[k]]) })}
        <div class="slider">${icon('speaker', { cls: 'muted' })}<input type="range" id="m-volume" min="0" max="100" step="1" aria-label="Volume"><span class="num small" id="m-volume-out"></span></div>
        <button class="btn" type="button" id="m-more" aria-haspopup="dialog">More: count-in and training</button>
      </section>
      </div>
      <button class="btn primary lg metro-start" type="button" id="m-start"></button>
      <p class="xs muted center">No sound on iPhone? Turn off silent mode.</p>
      <dialog class="sheet" id="m-sheet" aria-labelledby="m-sheet-title">
        <div class="sheet-head"><h2 id="m-sheet-title" tabindex="-1">Count-in and training</h2>
          <button class="btn icon ghost" type="button" data-close aria-label="Close">${icon('close')}</button></div>
        <div class="sheet-body stack pad">
          <h3>Count-in</h3>
          ${radioGroup({ label: 'Count-in bars', id: 'm-countin', value: doc.countInBars, options: COUNT_IN.map((n) => [n, n ? `${n} bar${n > 1 ? 's' : ''}` : 'Off']) })}
          <h3>Silent bars</h3><p class="xs muted">Keep time on your own: play some bars, then the click goes quiet.</p>
          <div class="train-grid">${TRAINING.slice(0, 2).map(stepperHtml).join('')}</div>
          <h3>Tempo ramp</h3>
          <div class="train-grid">${TRAINING.slice(2, 5).map(stepperHtml).join('')}</div>
          <h3>Stop</h3>
          <div class="train-grid">${TRAINING.slice(5).map(stepperHtml).join('')}</div>
          <button class="btn" type="button" id="m-train-reset">Turn training off</button>
        </div></dialog></div>`;
    const $ = (s) => el.querySelector(s);
    const input = $('#m-bpm'), slider = $('#m-slider'), beatsEl = $('#m-beats'), startBtn = $('#m-start'), status = $('#m-status'), sheet = $('#m-sheet');

    function stepperHtml([field, label]) {
      return `<div class="stepper train" data-field="${field}" role="group" aria-label="${label}">
        <span class="small">${label}</span>
        <button class="btn icon sm" type="button" data-d="-1" aria-label="${label}: less">${icon('minus')}</button>
        <span class="value num" data-v></span>
        <button class="btn icon sm" type="button" data-d="1" aria-label="${label}: more">${icon('plus')}</button></div>`;
    }

    // Tempo
    function setBpm(v, { fromInput = false } = {}) {
      doc.bpm = v;
      save();
      if (!fromInput) input.value = String(v);
      input.removeAttribute('aria-invalid');
      slider.value = String(v);
      slider.style.setProperty('--fill', `${((v - MIN_BPM) / (MAX_BPM - MIN_BPM)) * 100}%`);
      slider.setAttribute('aria-valuetext', `${v} beats per minute`);
      el.querySelector('[data-step="-1"]').disabled = v <= MIN_BPM;
      el.querySelector('[data-step="1"]').disabled = v >= MAX_BPM;
      if (sched && !hasRamp()) sched.setBpm(v);
    }
    slider.addEventListener('input', () => setBpm(Number(slider.value)));
    el.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => setBpm(clampBpm(doc.bpm + Number(b.dataset.step)))));
    input.addEventListener('input', () => {
      const raw = input.value.trim();
      if (!/^\d{0,3}$/.test(raw)) { input.setAttribute('aria-invalid', 'true'); return; }
      input.removeAttribute('aria-invalid'); // a number on its way to a tempo, e.g. "12" before "120"
      const n = Number(raw);
      if (raw && n >= MIN_BPM && n <= MAX_BPM) setBpm(n, { fromInput: true });
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    input.addEventListener('change', () => {
      const v = /^\s*\d+\s*$/.test(input.value) ? clampBpm(input.value) : null;
      setBpm(v ?? doc.bpm); // out of range is clamped; anything else restores the last good tempo
    });
    input.addEventListener('blur', () => { if (input.getAttribute('aria-invalid')) setBpm(doc.bpm); });
    $('#m-tap').addEventListener('click', () => {
      const v = tapper.tap(performance.now());
      if (v != null) setBpm(v);
    });

    // Beats and meter
    function renderBeats() {
      beatsEl.innerHTML = doc.accents.map((lvl, i) => `<button type="button" data-beat="${i}" data-level="${lvl}" aria-label="Beat ${i + 1}, ${LEVEL_TEXT[lvl]}"></button>`).join('');
    }
    beatsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-beat]');
      if (!b) return;
      const i = Number(b.dataset.beat);
      doc.accents[i] = nextLevel(doc.accents[i]);
      save();
      b.dataset.level = doc.accents[i];
      b.setAttribute('aria-label', `Beat ${i + 1}, ${LEVEL_TEXT[doc.accents[i]]}`);
    });
    $('#m-meter-wrap').innerHTML = radioGroup({ label: 'Time signature', cls: 'chips', id: 'm-meter', value: `${doc.meter.beats}/${doc.meter.unit}`, options: METERS.map(([b, u]) => [`${b}/${u}`, `${b}/${u}`]) });
    bindRadio($('#m-meter'), (v) => {
      const [beats, unit] = v.split('/').map(Number);
      doc.meter = { beats, unit };
      doc.accents = defaultAccents(doc.meter);
      save();
      renderBeats();
      if (sched) { stop(); start(); } // a new bar starts with the new meter
    });

    // Subdivision, sound, volume: read at scheduling time, so they apply from the next beat
    bindRadio($('#m-sub'), (v) => { doc.subdivision = v; save(); });
    bindRadio($('#m-sound'), (v) => { doc.sound = v; save(); });
    const volume = $('#m-volume');
    const showVolume = () => {
      volume.value = String(doc.volume);
      volume.style.setProperty('--fill', `${doc.volume}%`);
      volume.setAttribute('aria-valuetext', `${doc.volume} percent`);
      $('#m-volume-out').textContent = `${doc.volume}`;
    };
    volume.addEventListener('input', () => {
      doc.volume = Number(volume.value);
      save();
      showVolume();
      if (master) master.gain.setTargetAtTime(masterGain(doc.volume), getAudio().currentTime, 0.01);
    });

    // S08 sheet
    const hasRamp = () => doc.training.rampBpm > 0;
    function showTraining() {
      for (const [field, , min, max, , fmt] of TRAINING) {
        const box = sheet.querySelector(`[data-field="${field}"]`);
        const v = doc.training[field];
        box.querySelector('[data-v]').textContent = fmt(v);
        box.querySelector('[data-d="-1"]').disabled = v <= min;
        box.querySelector('[data-d="1"]').disabled = v >= max;
      }
      $('#m-more').textContent = `More: count-in and training${doc.countInBars || doc.training.muteBars || doc.training.rampBpm || doc.training.stopAfterBars ? ' (on)' : ''}`;
    }
    $('#m-more').addEventListener('click', () => { showTraining(); sheet.showModal(); $('#m-sheet-title').focus(); });
    sheet.querySelector('[data-close]').addEventListener('click', () => sheet.close());
    sheet.addEventListener('close', () => $('#m-more').focus());
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) { sheet.close(); return; }
      const b = e.target.closest('[data-d]');
      if (!b) return;
      const [field, , min, max, step] = TRAINING.find(([f]) => f === b.closest('[data-field]').dataset.field);
      doc.training[field] = Math.min(max, Math.max(min, doc.training[field] + Number(b.dataset.d) * step));
      save();
      showTraining();
    });
    bindRadio($('#m-countin'), (v) => { doc.countInBars = Number(v); save(); showTraining(); });
    $('#m-train-reset').addEventListener('click', () => {
      doc.training = { ...doc.training, playBars: 0, muteBars: 0, rampBpm: 0, stopAfterBars: 0 };
      doc.countInBars = 0;
      save();
      $('#m-countin').querySelectorAll('[role="radio"]').forEach((r) => { const on = r.dataset.value === '0'; r.setAttribute('aria-checked', String(on)); r.tabIndex = on ? 0 : -1; });
      showTraining();
    });

    // Playback
    function light(item) {
      beatsEl.querySelectorAll('.now').forEach((b) => b.classList.remove('now'));
      if (!item) { status.textContent = 'Tap a beat to change it: accent, normal, muted.'; return; }
      beatsEl.querySelector(`[data-beat="${item.beat}"]`)?.classList.add('now');
      const p = item.plan;
      status.textContent = p.countIn ? `Count-in, beat ${item.beat + 1}`
        : `Bar ${p.n + 1}${doc.training.stopAfterBars ? ` of ${doc.training.stopAfterBars}` : ''}, ${p.bpm} BPM${p.silent ? ', silent' : ''}`;
      beatsEl.classList.toggle('silent', p.silent);
    }
    function frame() {
      raf = requestAnimationFrame(frame);
      const now = getAudio().currentTime;
      let shown = null;
      while (queue.length && queue[0].time <= now) shown = queue.shift();
      if (shown) light(shown);
      if (endAt != null && now >= endAt) stop();
    }
    function start() {
      const ctx = getAudio(); // inside the tap, so the audio is allowed to start
      queue = [];
      endAt = null;
      master = ctx.createGain();
      master.gain.value = masterGain(doc.volume);
      master.connect(ctx.destination);
      const out = master;
      let plan = null;
      sched = new BeatScheduler(ctx, {
        bpm: doc.bpm,
        onBeat: (i, time) => {
          if (endAt != null) return;
          const beat = i % doc.meter.beats;
          if (beat === 0 || !plan) {
            plan = barPlan(Math.floor(i / doc.meter.beats), doc);
            if (plan.stop) { endAt = time; return; }
            if (plan.bpm !== sched.bpm) sched.setBpm(plan.bpm, i);
          }
          const level = doc.accents[beat];
          if (!plan.silent && level !== 'mute') {
            const spb = 60 / sched.bpm;
            SUBDIVISIONS[doc.subdivision].forEach((f, k) => {
              scheduleClick(ctx, time + f * spb, { level: k ? 'sub' : level, sound: doc.sound, out });
            });
          }
          queue.push({ beat, time, plan });
        },
      });
      sched.start();
      raf = requestAnimationFrame(frame);
      showStart();
    }
    function stop() {
      if (sched) sched.stop();
      sched = null;
      if (master) { master.disconnect(); master = null; } // silences clicks already scheduled
      cancelAnimationFrame(raf);
      queue = [];
      endAt = null;
      light(null);
      beatsEl.classList.remove('silent');
      showStart();
    }
    function showStart() {
      startBtn.innerHTML = sched ? `${icon('stop')}Stop` : `${icon('play')}Start`;
    }
    startBtn.addEventListener('click', () => (sched ? stop() : start()));

    setBpm(doc.bpm);
    renderBeats();
    showVolume();
    showTraining();
    showStart();
    return () => { if (sheet.open) sheet.close(); stop(); };
  },
};
