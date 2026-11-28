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

applyTheme(store.load('ga_settings_v1').theme);

const TABS = [
  ['tuner', 'Tuner', 'tuner'],
  ['metronome', 'Metronome', 'metronome'],
  ['chords', 'Chords', 'chords'],
  ['practice', 'Practice', 'practice'],
];
const tabs = document.getElementById('tabs');
tabs.innerHTML = TABS.map(([id, label, ic]) => `<a href="#/${id}" data-tab="${id}">${icon(ic)}${label}</a>`).join('');

route('/tuner', tunerView);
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
    const tab = path.split('/')[1];
    for (const a of tabs.children) {
      if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  },
});

if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('nosw')) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('service worker not registered', e));
}
