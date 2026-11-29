// Progress: practice totals, this week, best scores, quiz streaks and course progress.
import { summariseProgress } from '../progress.js';
import { passedStages } from '../path-progress.js';
import { exerciseById } from '../data/exercises.js';
import { icon } from '../ui/icons.js';
import { store } from '../store.js';

const STREAKS = [['shape', 'Chord quiz'], ['ear', 'Ear training'], ['play', 'Play the chord'], ['memory', 'From memory'], ['draw', 'Draw the chord']];

export const progressView = {
  enter(el) {
    const practice = store.load('ga_practice_v1');
    const s = summariseProgress({ practice, quiz: store.load('ga_quiz_v1'), passed: passedStages(store.load('ga_path_v1'), practice.attempts) });
    const nameOf = (id) => exerciseById(id)?.name || id;
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Progress</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      <div class="stat-tiles">
        <div class="stat"><span class="stat-num num">${s.runsThisWeek}</span><span class="small muted">runs this week</span></div>
        <div class="stat"><span class="stat-num num">${s.minutesThisWeek}</span><span class="small muted">minutes this week</span></div>
        <div class="stat"><span class="stat-num num">${s.runs}</span><span class="small muted">runs in all</span></div>
        <div class="stat"><span class="stat-num num">${s.stagesDone}<span class="small muted"> / ${s.stagesTotal}</span></span><span class="small muted">chords passed</span></div>
      </div>
      <section class="card stack" aria-labelledby="pg-courses"><h2 id="pg-courses">Chord path</h2>
        <div class="per-chord">${s.levels.map((c) => `<a href="#/learn"><strong>${c.title}</strong></a><div class="progress"><span style="--value:${(c.done / c.total) * 100}%"></span></div><span class="num small">${c.done} of ${c.total}</span>`).join('')}</div>
      </section>
      <section class="card stack" aria-labelledby="pg-best"><h2 id="pg-best">Best scores</h2>
        ${s.best.length ? `<ul class="best-list">${s.best.map((b) => `<li><span>${nameOf(b.id)}</span><span class="num small muted">${b.bpm} BPM</span><strong class="num">${b.score}</strong></li>`).join('')}</ul>` : '<p class="small muted">Play an exercise or a song to see your best scores here.</p>'}
      </section>
      <section class="card stack" aria-labelledby="pg-streaks"><h2 id="pg-streaks">Best streaks</h2>
        <ul class="best-list">${STREAKS.map(([k, label]) => `<li><span>${label}</span><span></span><strong class="num">${s.quiz[k] || 0}</strong></li>`).join('')}</ul>
      </section>
      <a class="btn" href="#/settings">${icon('settings')}Settings</a>
    </div>`;
    return null;
  },
};
