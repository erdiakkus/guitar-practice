// App entry: tabs, routes, service worker.
import { icon } from './ui/icons.js';
import { route, startRouter } from './ui/router.js';
import { applyTheme } from './ui/theme.js';
import { store } from './store.js';
import { tunerView } from './views/tuner.js';
import { metronomeView } from './views/metronome.js';
import { chordsView } from './views/chords.js';
import { quizView } from './views/quiz.js';
import { settingsView, latencyView } from './views/settings.js';
import { practiceListView, practicePlayView, practiceResultView } from './views/practice.js';
import { toolsView } from './views/tools.js';
import { progressView } from './views/progress.js';
import { playChordView } from './views/play-chord.js';
import { drawChordView } from './views/draw-chord.js';
import { customView } from './views/custom.js';
import { songsView, songView } from './views/songs.js';
import { pathView, stageView } from './views/path.js';
import './data/song-exercises.js'; // registers song play-along runs

applyTheme(store.load('ga_settings_v1').theme);

const TABS = [
  ['tuner', 'Tune', 'tuner'],
  ['songs', 'Songs', 'songs'],
  ['learn', 'Learn', 'learn'],
  ['tools', 'Tools', 'tools'],
  ['progress', 'Progress', 'progress'],
];
// Screens without a tab of their own light the tab they belong to.
const TAB_OF = { metronome: 'tools', chords: 'tools', practice: 'tools', settings: 'progress' };
const tabFor = (path) => {
  const first = path.split('/')[1];
  if (first === 'practice' && /^\/practice\/song~/.test(path)) return 'songs';
  if (first === 'practice' && /^\/practice\/path~/.test(path)) return 'learn';
  return TAB_OF[first] || first;
};
const tabs = document.getElementById('tabs');
tabs.innerHTML = TABS.map(([id, label, ic]) => `<a href="#/${id}" data-tab="${id}">${icon(ic)}${label}</a>`).join('');

route('/tuner', tunerView);
route('/tools', toolsView);
route('/progress', progressView);
route('/tools/play-chord', playChordView);
route('/tools/draw', drawChordView);
route('/tools/custom', customView);
route('/songs', songsView);
route('/songs/:id', songView);
route('/learn', pathView);
route('/learn/:stage', stageView);
route('/metronome', metronomeView);
route('/chords', chordsView);
route('/chords/quiz', quizView);
route('/chords/:root/:quality', chordsView);
route('/settings', settingsView);
route('/settings/latency', latencyView);
route('/practice', practiceListView);
route('/practice/:id', practicePlayView);
route('/practice/:id/result', practiceResultView);

startRouter(document.getElementById('view'), {
  onChange(path) {
    const tab = tabFor(path);
    for (const a of tabs.children) {
      if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  },
});

if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('service worker not registered', e));
}
