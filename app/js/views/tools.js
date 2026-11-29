// Tools: every tool in one list, grouped by whether the guitar is needed.
import { icon } from '../ui/icons.js';

const GROUPS = [
  [null, [
    ['#/metronome', 'metronome', 'Metronome', 'Steady time, accents, training', 'green'],
    ['#/chords', 'chords', 'Chord library', '144 chords, diagrams and fretboard', 'green'],
  ]],
  ['Tuner', [
    ['#/tuner?sheet=1', 'tuner', 'Alternate tunings', 'Drop, open and more; other instruments', 'violet'],
    ['#/tuner?mode=chromatic', 'gauge', 'Chromatic tuner', 'Any note, with cents and Hz', 'violet'],
  ]],
  ['With your guitar', [
    ['#/practice', 'practice', 'Practice exercises', 'Chord changes and scales, scored', 'blue'],
    ['#/tools/play-chord', 'eye', 'Play the chord', 'See a chord, play it, the app listens', 'blue'],
    ['#/tools/play-chord?memory=1', 'memory', 'Play chords from memory', 'Only the name is shown', 'blue'],
    ['#/tools/custom', 'list', 'Custom practice', 'Choose your own chords', 'blue'],
  ]],
  ['Without your guitar', [
    ['#/chords/quiz', 'cap', 'Chord quiz', 'Name the chord from its diagram', 'amber'],
    ['#/tools/draw', 'pencil', 'Draw the chord', 'Place the fingers yourself', 'amber'],
    ['#/chords/quiz?mode=ear', 'ear', 'Chord ear training', 'Name the chord by its sound', 'amber'],
  ]],
];

export const toolsView = {
  enter(el) {
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Tools</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      ${GROUPS.map(([title, items]) => `<section class="stack tool-group">${title ? `<h2 class="label-caps">${title}</h2>` : ''}
        <ul class="tool-list">${items.map(([href, ic, name, sub, tint]) => `<li><a class="tool-row" href="${href}">
          <span class="chip-icon" data-tint="${tint}">${icon(ic)}</span><span class="tool-text"><strong>${name}</strong><span class="small muted">${sub}</span></span>${icon('chevron', { cls: 'go' })}</a></li>`).join('')}</ul></section>`).join('')}
    </div>`;
    return null;
  },
};
