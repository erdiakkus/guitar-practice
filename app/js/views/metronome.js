// S07 metronome: tempo by slider, stepper, typed value or tap; meter; beat accents; start / stop.
import { getAudio } from '../audio/context.js';
import { scheduleClick } from '../audio/click.js';
import { BeatScheduler } from '../metronome/scheduler.js';
import { METERS, MIN_BPM, MAX_BPM, clampBpm, defaultAccents, nextLevel, TapTempo } from '../metronome/meter.js';
import { radioGroup, bindRadio } from '../ui/radio.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

const KEY = 'ga_metronome_v1';
const LEVEL_TEXT = { accent: 'accent', normal: 'normal', mute: 'muted' };

export const metronomeView = {
  enter(el) {
    const doc = store.load(KEY);
    const save = () => store.save(KEY, doc);
    const tapper = new TapTempo();
    let sched = null, raf = 0, queue = [];

    el.innerHTML = `<div class="content screen metro">
      <header class="topbar"><h1>Metronome</h1></header>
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
        <p class="xs muted center">Tap a beat to change it: accent, normal, muted.</p>
        <h2 class="label-caps" id="m-meter-label">Time signature</h2>
        <div id="m-meter-wrap"></div>
      </section>
      <button class="btn primary lg metro-start" type="button" id="m-start"></button>
      <p class="xs muted center">No sound on iPhone? Turn off silent mode.</p></div>`;
    const $ = (s) => el.querySelector(s);
    const input = $('#m-bpm'), slider = $('#m-slider'), beatsEl = $('#m-beats'), startBtn = $('#m-start');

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
      if (sched) sched.setBpm(v);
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

    // Playback
    function light(i) {
      beatsEl.querySelectorAll('.now').forEach((b) => b.classList.remove('now'));
      if (i != null) beatsEl.querySelector(`[data-beat="${i}"]`)?.classList.add('now');
    }
    function frame() {
      raf = requestAnimationFrame(frame);
      const now = getAudio().currentTime;
      let shown = null;
      while (queue.length && queue[0].time <= now) shown = queue.shift().beat;
      if (shown != null) light(shown);
    }
    function start() {
      const ctx = getAudio(); // inside the tap, so the audio is allowed to start
      queue = [];
      sched = new BeatScheduler(ctx, {
        bpm: doc.bpm,
        onBeat: (i, time) => {
          const beat = i % doc.meter.beats;
          const level = doc.accents[beat];
          if (level !== 'mute') scheduleClick(ctx, time, { accent: level === 'accent' });
          queue.push({ beat, time });
        },
      });
      sched.start();
      raf = requestAnimationFrame(frame);
      showStart();
    }
    function stop() {
      if (sched) sched.stop();
      sched = null;
      cancelAnimationFrame(raf);
      queue = [];
      light(null);
      showStart();
    }
    function showStart() {
      startBtn.innerHTML = sched ? `${icon('stop')}Stop` : `${icon('play')}Start`;
    }
    startBtn.addEventListener('click', () => (sched ? stop() : start()));

    setBpm(doc.bpm);
    renderBeats();
    showStart();
    return stop;
  },
};
