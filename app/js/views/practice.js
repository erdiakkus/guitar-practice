// S12 practice list, S13 practice play, S14 result.
import { getAudio } from '../audio/context.js';
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { scheduleClick } from '../audio/click.js';
import { BeatScheduler } from '../metronome/scheduler.js';
import { OnsetDetector } from '../dsp/onset.js';
import { strumChroma, CHROMA } from '../dsp/chroma.js';
import { verifyChord } from '../dsp/verify.js';
import { targetsFor, judgeTarget, summarise, sectionExercise, lapBeats as lapBeatsOf, withMultiplier, adaptTempo, TIMING } from '../practice/score.js';
import { noteAt, noteNeed, verifyNote } from '../practice/notes.js';
import { renderFretboard } from '../ui/fretboard.js';
import { songById, songSheet } from '../data/song-exercises.js';
import { EXERCISES, exerciseById } from '../data/exercises.js';
import { voicingsFor } from '../data/voicings.js';
import { BackingPlayer, PATTERNS } from '../audio/backing.js';
import { chordName, STANDARD_TUNING } from '../music/theory.js';
import { renderChord, fingerLegend } from '../ui/chord-diagram.js';
import { permissionCard } from '../ui/permission.js';
import { icon } from '../ui/icons.js';
import { go } from '../ui/router.js';
import { toast } from '../ui/toast.js';
import { store } from '../store.js';

const PX_PER_BEAT = 48;
const voicingOf = (id) => voicingsFor(id)[0];
const diagram = (id, opts = {}) => renderChord({ ...voicingOf(id), name: chordName(id) }, { mirror: store.load('ga_settings_v1').leftHanded, ...opts });
const bpmFor = (ex) => store.load('ga_practice_v1').lastBpm[ex.id] || ex.defaultBpm;
const isNotes = (ex) => ex.type === 'notes';
const label = (key) => (key.includes(':') ? chordName(key) : key); // a chord id or a note name
const mirrored = () => store.load('ga_settings_v1').leftHanded;
// Where Stop and "back" lead: the screen that started the run (a lesson, custom practice), the
// song for a song run, otherwise the exercise list.
let returnTo = null;
const homeOf = (ex) => (ex && returnTo && returnTo.id === ex.id ? returnTo.path : ex && ex.songId ? `/songs/${ex.songId}` : '/practice');

/** The scale on a short fretboard: every position once, labelled with its note letter. */
function scaleBoard(ex) {
  const seen = new Map();
  for (const p of ex.notes) seen.set(`${p.s}:${p.f}`, { s: p.s, f: p.f, text: p.note.replace(/-?\d+$/, '') });
  return renderFretboard({ marks: [...seen.values()], tuning: STANDARD_TUNING, frets: 5, mirror: mirrored(), label: `${ex.name}: the notes on the first frets` });
}

/** One note on the fretboard, for the play screen. */
const noteBoard = (pos) => renderFretboard({ marks: [{ s: pos.s, f: pos.f, text: pos.note.replace(/-?\d+$/, '') }], tuning: STANDARD_TUNING, frets: 5, mirror: mirrored(), label: `Play ${pos.note}: string ${6 - pos.s}, ${pos.f ? `fret ${pos.f}` : 'open'}` });
const RECENT = 10;
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function recentList(p, id) {
  const rows = p.attempts.filter((a) => a.exerciseId === id).slice(0, RECENT);
  if (!rows.length) return '';
  return `<details class="recent"><summary class="small">Recent attempts</summary>
    <table class="recent-table small"><thead><tr><th scope="col">When</th><th scope="col">Tempo</th><th scope="col">Score</th><th scope="col">Stars</th></tr></thead><tbody>
    ${rows.map((a) => `<tr><td>${when(a.at)}</td><td class="num">${a.bpm}</td><td class="num">${a.score}${a.mode === 'loop' ? ' <span class="muted">loop</span>' : ''}</td><td><span class="visually-hidden">${a.stars} of 3</span><span aria-hidden="true">${'★'.repeat(a.stars)}${'☆'.repeat(3 - a.stars)}</span></td></tr>`).join('')}
    </tbody></table></details>`;
}

/** Opens the mic inside the user's tap, then starts the exercise. Shows the mic card on failure. */
export async function startExercise(id, errorBox, { back } = {}) {
  returnTo = back ? { id, path: back } : null;
  getAudio(); // resume audio inside the gesture
  // Backing on the speakers (no headphones): echo cancellation keeps the app's own sound out.
  const ex = exerciseById(id);
  const echoCancellation = !!(ex && ex.melody && !store.load('ga_settings_v1').headphones);
  try {
    await ensureMic({ echoCancellation });
  } catch (e) {
    errorBox.innerHTML = permissionCard(e instanceof MicError ? e.kind : 'busy');
    const retry = errorBox.querySelector('[data-action="mic"]');
    if (retry) retry.addEventListener('click', () => startExercise(id, errorBox, { back }));
    return;
  }
  go(`/practice/${id}`);
}

export const practiceListView = {
  enter(el) {
    const p = store.load('ga_practice_v1');
    el.innerHTML = `<div class="content screen"><header class="topbar"><h1>Practice</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="stack switches">
        <button class="switch" type="button" role="switch" id="p-loop" aria-checked="${p.loop === true}"><span class="track"></span><span>Loop: keep playing until I stop</span></button>
        <button class="switch" type="button" role="switch" id="p-adapt" aria-checked="${p.adaptive === true}"><span class="track"></span><span>Adaptive tempo: 5 BPM faster after a good run, slower after a poor one</span></button>
      </div>
      ${EXERCISES.map((ex) => {
        const best = p.best[ex.id];
        return `<section class="card stack" data-ex="${ex.id}">
          <div><h2>${ex.name}</h2><p class="small muted">${ex.description}</p>
            <p class="small muted">${best ? `Best: ${best.score} points at ${best.bpm} BPM` : p.attempts.some((a) => a.exerciseId === ex.id) ? 'No points scored yet' : 'Not played yet'}</p></div>
          ${isNotes(ex) ? `<div class="scale-board">${scaleBoard(ex)}</div>` : `<div class="chord-pair${ex.chords.length > 2 ? ' many' : ''}">${ex.chords.map((c) => `<div class="chord-card">${diagram(c)}</div>`).join('')}</div>`}
          <div class="row" style="justify-content:space-between">
            <div class="stepper" role="group" aria-label="Tempo">
              <button class="btn icon sm" type="button" data-step="-5" aria-label="Slower">${icon('minus')}</button>
              <span class="value" data-bpm>${bpmFor(ex)}</span><span class="unit">BPM</span>
              <button class="btn icon sm" type="button" data-step="5" aria-label="Faster">${icon('plus')}</button>
            </div>
            <button class="btn primary lg" type="button" data-start>${icon('play')}Start</button>
          </div>
          ${!isNotes(ex) && ex.chords.length > 2 ? `<label class="loop-part setting-row"${p.loop ? '' : ' hidden'}><span class="small">Loop part</span>
            <select data-section><option value="-1">Whole exercise</option>${ex.chords.map((c, i) => `<option value="${i}"${p.section[ex.id] === i ? ' selected' : ''}>${chordName(c)} and ${chordName(ex.chords[(i + 1) % ex.chords.length])}</option>`).join('')}</select></label>` : ''}
          <div data-error></div>${recentList(p, ex.id)}</section>`;
      }).join('')}
      <a class="tool-row" href="#/tools/custom"><span class="chip-icon" data-tint="blue">${icon('list')}</span><span class="tool-text"><strong>Custom practice</strong><span class="small muted">Choose your own chords</span></span>${icon('chevron', { cls: 'go' })}</a></div>`;
    el.querySelector('#p-loop').addEventListener('click', (e) => {
      const b = e.currentTarget;
      const doc = store.load('ga_practice_v1');
      doc.loop = b.getAttribute('aria-checked') !== 'true';
      store.save('ga_practice_v1', doc);
      b.setAttribute('aria-checked', String(doc.loop));
      el.querySelectorAll('.loop-part').forEach((x) => { x.hidden = !doc.loop; });
    });
    el.querySelector('#p-adapt').addEventListener('click', (e) => {
      const b = e.currentTarget;
      const doc = store.load('ga_practice_v1');
      doc.adaptive = b.getAttribute('aria-checked') !== 'true';
      store.save('ga_practice_v1', doc);
      b.setAttribute('aria-checked', String(doc.adaptive));
    });
    el.querySelectorAll('[data-section]').forEach((s) => s.addEventListener('change', () => {
      const doc = store.load('ga_practice_v1');
      doc.section[s.closest('[data-ex]').dataset.ex] = Number(s.value);
      store.save('ga_practice_v1', doc);
    }));

    el.querySelectorAll('[data-ex]').forEach((card) => {
      const ex = exerciseById(card.dataset.ex);
      const out = card.querySelector('[data-bpm]');
      const sync = () => {
        const v = Number(out.textContent);
        card.querySelector('[data-step="-5"]').disabled = v <= ex.minBpm;
        card.querySelector('[data-step="5"]').disabled = v >= ex.maxBpm;
      };
      card.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
        const v = Math.min(ex.maxBpm, Math.max(ex.minBpm, Number(out.textContent) + Number(b.dataset.step)));
        out.textContent = v;
        const doc = store.load('ga_practice_v1'); doc.lastBpm[ex.id] = v; store.save('ga_practice_v1', doc);
        sync();
      }));
      sync();
      card.querySelector('[data-start]').addEventListener('click', () => startExercise(ex.id, card.querySelector('[data-error]')));
    });
  },
};

export const practicePlayView = {
  enter(el, { id }) {
    const whole = exerciseById(id);
    const loop = store.load('ga_practice_v1').loop === true;
    const part = loop && whole ? store.load('ga_practice_v1').section[id] ?? -1 : -1;
    const ex = whole && !isNotes(whole) && part >= 0 && part < whole.chords.length && whole.chords.length > 2 ? sectionExercise(whole, part) : whole;
    if (!ex) { el.innerHTML = `<div class="content screen"><header class="topbar"><h1>Practice</h1></header><p>That exercise does not exist. <a href="#/practice">All exercises</a></p></div>`; return null; }
    if (!currentMic()) {
      el.innerHTML = `<div class="content screen"><header class="topbar"><a class="btn icon ghost" href="#/practice" aria-label="Back">${icon('back')}</a><h1>${ex.name}</h1></header><div data-error>${permissionCard('prompt', { lead: `The app listens to check each ${isNotes(ex) ? 'note' : 'chord change'}.` })}</div></div>`;
      const box = el.querySelector('[data-error]');
      // On success startExercise navigates to this same address, which renders the view again.
      box.querySelector('[data-action="mic"]').addEventListener('click', () => startExercise(id, box));
      return null;
    }

    const ctx = getAudio();
    const mic = currentMic();
    const sr = mic.sampleRate;
    const bpm = bpmFor(ex);
    const spb = 60 / bpm;
    const settings = store.load('ga_settings_v1');
    const latencyMs = settings.latencyMs ?? Math.round(((ctx.outputLatency || 0) + (ctx.baseLatency || 0) + (mic.settings.latency || 0)) * 1000);
    const pxPerSec = PX_PER_BEAT / spb;
    const lapBeats = lapBeatsOf(ex);
    const notes = isNotes(ex);
    // A song run shows the lyric line of the chord being played.
    const lyricLines = ex.songId ? songSheet(songById(ex.songId)).sections.flatMap((s) => s.lines.map((l) => l.segments.map((g) => g.text).join(''))) : null;
    let laps = 1;
    const totalBeats = () => ex.beatsPerBar + laps * lapBeats;

    el.innerHTML = `<div class="content screen">
      <header class="play-head"><div><h1>${ex.name}</h1><span class="sub">${bpm} BPM, ${notes ? 'one note per beat' : ex.songId ? 'strum on each chord' : 'strum on each change'}${loop ? `, looping${ex.section != null ? ` ${ex.chords.map(chordName).join(' and ')}` : ''}` : ''}</span></div>
        <span class="badge mult" data-mult hidden></span>
        <button class="btn" type="button" data-stop>${icon('stop')}Stop</button></header>
      <div class="count-in" aria-live="off" data-count>&nbsp;</div>
      ${notes ? '<div class="play-note"><div class="scale-board" data-cur></div><p class="small muted center" data-next></p></div>'
        : `<div class="play-chords fingers"><div class="chord-card current" data-cur></div><div class="chord-card next" data-next></div></div>${fingerLegend()}`}
      ${lyricLines ? '<div class="lyric-now"><p class="lyric" data-lyric>&nbsp;</p><p class="lyric next small muted" data-lyric-next>&nbsp;</p></div>' : ''}
      <div class="track" aria-hidden="true"><div class="strip" data-strip></div><span class="now"></span><span class="grade" data-grade></span></div>
      <p class="visually-hidden" aria-live="polite" data-say></p></div>`;
    const $ = (s) => el.querySelector(s);

    // Songs play a backing band (guitar part, bass, melody); the click then only counts in.
    const backing = ex.melody ? new BackingPlayer(ctx, ex, settings.backing) : null;
    const scheduler = new BeatScheduler(ctx, {
      bpm,
      onBeat: (i, time) => {
        if (!loop && i >= totalBeats()) return;
        if (!backing || i < ex.beatsPerBar) scheduleClick(ctx, time, { accent: i % ex.beatsPerBar === 0 });
        if (backing) backing.scheduleBeat(i - ex.beatsPerBar, time, spb);
      },
    });
    const t0 = scheduler.start();
    let targets = targetsFor(ex, bpm, t0);
    // Songs: the guitar part's strums as arrows under the chord blocks (down and up).
    const pattern = ex.melody ? PATTERNS[ex.beatsPerBar] || PATTERNS[4] : [];
    const strumMarks = (fromBeat) => {
      let out = '';
      for (let bar = Math.ceil(fromBeat / ex.beatsPerBar); bar * ex.beatsPerBar < totalBeats(); bar++) {
        if (bar === 0) continue; // count-in bar
        for (const [off, dir] of pattern) out += `<i class="strum-mark" style="left:${(bar * ex.beatsPerBar + off) * PX_PER_BEAT}px">${dir === 'D' ? '↓' : '↑'}</i>`;
      }
      return out;
    };
    const addBlocks = (fromTarget, fromBeat) => {
      $('[data-strip]').insertAdjacentHTML('beforeend', targets.slice(fromTarget).map((t) => `<div class="block${notes ? ' note' : ''}" data-t="${t.i}" style="left:${(t.time - t0) * pxPerSec}px;width:${t.beats * PX_PER_BEAT}px">${notes ? t.note : chordName(t.chord)}</div>`).join('')
        + Array.from({ length: totalBeats() - fromBeat }, (_, b) => `<i class="tick" style="left:${(fromBeat + b) * PX_PER_BEAT}px"></i>`).join('')
        + strumMarks(fromBeat));
    };
    addBlocks(0, 0);

    // Microphone: onsets, then the chroma (chords) or the pitch (notes) once enough audio has arrived
    const need = notes ? noteNeed(sr) : Math.round((CHROMA.startMs / 1000) * sr) + CHROMA.n;
    const ring = new Float32Array(sr * 4);
    const detector = new OnsetDetector(sr);
    const strums = [];
    let total = 0, f0 = null, pending = [];
    const range = (a, b) => { const out = new Float32Array(b - a); for (let i = a; i < b; i++) out[i - a] = ring[i % ring.length]; return out; };
    const unsubscribe = mic.onBlock(({ frame, samples }) => {
      if (f0 == null) f0 = frame;
      for (let i = 0; i < samples.length; i++) ring[(total + i) % ring.length] = samples[i];
      total += samples.length;
      for (const o of detector.push(samples)) pending.push(o.index);
      while (pending.length && total >= pending[0] + need) {
        const at = pending.shift();
        const time = (f0 + at) / sr - latencyMs / 1000;
        strums.push(notes ? { time, midi: noteAt(range(at, at + need), sr) } : { time, chroma: strumChroma(range(at, at + need), 0, sr) });
      }
    });

    const verify = notes ? verifyNote : (s, chord) => verifyChord(s.chroma, chord, ex.candidates);
    const used = new Set();
    const results = [];
    let shownCur = -1, raf = 0, gradeUntil = 0, finished = false;
    const JUDGE_DELAY = (TIMING.after + 300) / 1000; // window end plus time for the chroma

    const LABEL = { 'on-time': ['On time', 'var(--success)'], early: ['Early', 'var(--warning)'], late: ['Late', 'var(--warning)'], wrong: [notes ? 'Wrong note' : 'Wrong chord', 'var(--danger)'], miss: ['Missed', 'var(--danger)'] };

    function frame() {
      raf = requestAnimationFrame(frame);
      const now = ctx.currentTime;
      // Loop: add the next lap halfway through the current one
      if (loop && now > t0 + (totalBeats() - lapBeats / 2) * spb) {
        const before = targets.length, beats = totalBeats();
        laps++;
        targets = targetsFor(ex, bpm, t0, laps);
        addBlocks(before, beats);
      }
      const trackW = $('.track').clientWidth;
      $('[data-strip]').style.transform = `translateX(${trackW * 0.25 - (now - t0) * pxPerSec}px)`;

      const beat = Math.floor((now - t0) / spb);
      $('[data-count]').textContent = now >= t0 && beat < ex.beatsPerBar ? String(beat + 1) : ' ';

      const cur = targets.findIndex((t) => t.time + t.beats * spb > now);
      if (cur !== shownCur && cur >= 0) {
        shownCur = cur;
        const nx = targets[cur + 1];
        if (notes) {
          $('[data-cur]').innerHTML = noteBoard(targets[cur].pos);
          $('[data-next]').textContent = nx ? `Then ${nx.note}` : '';
        } else {
          $('[data-cur]').innerHTML = diagram(targets[cur].chord);
          $('[data-next]').innerHTML = nx ? diagram(nx.chord) : '';
        }
        $('[data-say]').textContent = `Next: ${notes ? targets[cur].note : chordName(targets[cur].chord)}`;
        if (lyricLines) {
          const line = targets[cur].line;
          $('[data-lyric]').textContent = lyricLines[line] || ' ';
          $('[data-lyric-next]').textContent = lyricLines[line + 1] || (loop ? lyricLines[0] : ' ');
        }
        el.querySelectorAll('.block.current').forEach((b) => b.classList.remove('current'));
        $(`.block[data-t="${cur}"]`)?.classList.add('current');
      }

      while (results.length < targets.length && now > targets[results.length].time + JUDGE_DELAY) {
        const r = judgeTarget(targets[results.length], strums, used, verify);
        results.push(r);
        const b = $(`.block[data-t="${r.i}"]`);
        b.classList.add(r.status === 'hit' ? 'hit' : 'miss');
        if (r.status === 'hit' && r.grade !== 'on-time') b.classList.add(r.grade);
        const [text, colour] = LABEL[r.grade] || LABEL.miss;
        const g = $('[data-grade]');
        g.textContent = text; g.style.color = colour; g.style.left = '25%';
        gradeUntil = now + 1.2;
        const m = withMultiplier(results);
        const badge = $('[data-mult]');
        badge.hidden = m.mult < 2;
        badge.textContent = `×${m.mult}`;
        badge.setAttribute('aria-label', `Multiplier ${m.mult}, streak ${m.streak}`);
      }
      if (now > gradeUntil) $('[data-grade]').textContent = '';
      if (results.length === targets.length && !finished) finish();
    }
    raf = requestAnimationFrame(frame);

    function stopAll() {
      scheduler.stop();
      if (backing) backing.stop();
      cancelAnimationFrame(raf);
      unsubscribe();
      document.removeEventListener('visibilitychange', onHide);
    }

    function finish() {
      finished = true;
      stopAll();
      const s = summarise(results);
      const p = store.load('ga_practice_v1');
      let nextBpm = null;
      if (p.adaptive) {
        nextBpm = adaptTempo(bpm, s.accuracy, whole);
        p.lastBpm[whole.id] = nextBpm;
        store.save('ga_practice_v1', p);
      }
      const { newBest } = store.addAttempt({
        id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()),
        exerciseId: ex.id, at: new Date().toISOString(), bpm, mode: loop ? 'loop' : 'play', section: ex.section ?? null,
        score: s.score, stars: s.stars, accuracy: s.accuracy, split: s.split, perChord: s.perChord, bestStreak: s.bestStreak, nextBpm,
        durationS: Math.max(0, Math.round(ctx.currentTime - t0)),
        offsetsMs: results.map((r) => (r.offsetMs == null ? null : Math.round(r.offsetMs))), latencyMs, latencySource: settings.latencyMs != null ? settings.latencySource : 'estimate',
        echoCancellation: !!mic.echoCancellation,
      });
      location.replace(`#/practice/${ex.id}/result${newBest ? '?best=1' : ''}`);
    }

    function onHide() {
      if (document.visibilityState !== 'hidden' || finished) return;
      finished = true;
      stopAll();
      releaseMic();
      toast('Practice stopped because the app went to the background.', 'warning');
      location.replace(`#${homeOf(ex)}`);
    }
    document.addEventListener('visibilitychange', onHide);
    // Stop: in loop mode the changes played so far are scored; otherwise the run is abandoned.
    $('[data-stop]').addEventListener('click', () => {
      if (loop && results.length) { finish(); return; }
      finished = true;
      go(homeOf(ex));
    });

    return () => { finished = true; stopAll(); releaseMic(); };
  },
};

export const practiceResultView = {
  enter(el, { id }, query) {
    const ex = exerciseById(id);
    const a = ex && store.load('ga_practice_v1').attempts.find((x) => x.exerciseId === id);
    if (!a) { el.innerHTML = `<div class="content screen"><header class="topbar"><h1>Result</h1></header><p>No result yet. <a href="#/practice">All exercises</a></p></div>`; return null; }
    const total = a.split.onTime + a.split.early + a.split.late + a.split.missed;
    const pct = (n) => (total ? (n / total) * 100 : 0);
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>${ex.name}: result</h1></header>
      <section class="card stack">
        <div class="result-head"><div class="stars" role="img" aria-label="${a.stars} of 3 stars">${[0, 1, 2].map((i) => icon('star', { cls: i < a.stars ? 'on' : '' })).join('')}</div>
          ${query.best ? '<span class="badge">New best</span>' : ''}</div>
        <div><span class="num" style="font-size:var(--fs-display);font-weight:700">${a.score}</span> <span class="muted">points, ${Math.round(a.accuracy * 100)} % of ${total} ${isNotes(ex) ? 'notes' : 'changes'} hit, ${a.bpm} BPM${a.mode === 'loop' ? ', loop' : ''}</span></div>
        ${a.bestStreak != null ? `<p class="small">Longest streak: <strong class="num">${a.bestStreak}</strong>${a.bestStreak >= 4 ? `, up to ×${Math.min(5, 1 + Math.floor((a.bestStreak - 1) / 4))}` : ''}</p>` : ''}
        ${a.nextBpm != null ? `<p class="small" data-next-bpm>Next run: <strong class="num">${a.nextBpm} BPM</strong>${a.nextBpm > a.bpm ? ` (up ${a.nextBpm - a.bpm}: good run)` : a.nextBpm < a.bpm ? ` (down ${a.bpm - a.nextBpm}: take it slower)` : ' (same tempo)'}</p>` : ''}
        <div class="split" aria-hidden="true"><span class="early" style="flex:${pct(a.split.early)}"></span><span class="on" style="flex:${pct(a.split.onTime)}"></span><span class="late" style="flex:${pct(a.split.late)}"></span><span class="miss" style="flex:${pct(a.split.missed)}"></span></div>
        <div class="row xs muted" style="justify-content:space-between"><span>Early ${a.split.early}</span><span>On time ${a.split.onTime}</span><span>Late ${a.split.late}</span><span>Missed ${a.split.missed}</span></div>
      </section>
      <section class="card stack"><h2>By ${isNotes(ex) ? 'note' : 'chord'}</h2><div class="per-chord">
        ${Object.entries(a.perChord).map(([c, v]) => `<strong>${label(c)}</strong><div class="progress"><span style="--value:${(v.hit / (v.hit + v.miss)) * 100}%"></span></div><span class="num">${v.hit} of ${v.hit + v.miss}</span>`).join('')}
      </div>${a.echoCancellation ? '<p class="xs muted">Played without headphones: the microphone used echo cancellation, so the score may be less exact.</p>' : ''}<p class="xs muted">Timing allows for ${a.latencySource && a.latencySource !== 'estimate' ? 'a measured' : 'an estimated'} ${a.latencyMs} ms of audio delay on this device. <a href="#/settings/latency">Measure it</a></p></section>
      <div class="row"><button class="btn primary lg" type="button" data-again>${icon('play')}Play again</button><a class="btn" href="#${homeOf(ex)}">${ex.songId ? 'Back to the song' : 'All exercises'}</a></div>
      <div data-error></div></div>`;
    el.querySelector('[data-again]').addEventListener('click', () => startExercise(id, el.querySelector('[data-error]'), { back: returnTo && returnTo.id === id ? returnTo.path : undefined }));
    return null;
  },
};
