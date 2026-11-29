// Learn: our own courses. A lesson is done when its task is met (the chord heard by the
// microphone, a practice or song run with at least one star) or when it is marked done.
import { getAudio } from '../audio/context.js';
import { ensureMic, currentMic, releaseMic } from '../audio/session.js';
import { MicError } from '../audio/mic.js';
import { listenForChords } from '../audio/strums.js';
import { playVoicing, stopVoicing } from '../audio/chord-sound.js';
import { verifyChord } from '../dsp/verify.js';
import { COURSES, courseById, lessonKey } from '../data/learn.js';
import { candidatesFor, mixExercise } from '../data/exercises.js';
import { songById } from '../data/song-exercises.js';
import { OPEN_VOICINGS } from '../data/voicings.js';
import { chordName, chordLongName } from '../music/theory.js';
import { renderChord } from '../ui/chord-diagram.js';
import { permissionCard } from '../ui/permission.js';
import { cover } from '../ui/cover.js';
import { icon } from '../ui/icons.js';
import { startExercise } from './practice.js';
import { store } from '../store.js';

const KIND_ICON = { read: 'book', chord: 'chords', change: 'practice', song: 'songs' };
const exerciseOf = (lesson) => (lesson.kind === 'change' ? mixExercise(lesson.chords).id : lesson.kind === 'song' ? `song~${lesson.song}` : null);

/** Marks change and song lessons done when a run of their exercise earned a star. */
function syncDone() {
  const learn = store.load('ga_learn_v1');
  const attempts = store.load('ga_practice_v1').attempts;
  let changed = false;
  for (const c of COURSES) {
    for (const l of c.lessons) {
      const id = exerciseOf(l), key = lessonKey(c, l);
      if (!id || learn.done[key]) continue;
      const a = attempts.find((x) => x.exerciseId === id && x.stars >= 1);
      if (a) { learn.done[key] = a.at; changed = true; }
    }
  }
  if (changed) store.save('ga_learn_v1', learn);
  return learn;
}

function markDone(course, lesson) {
  const learn = store.load('ga_learn_v1');
  if (!learn.done[lessonKey(course, lesson)]) { learn.done[lessonKey(course, lesson)] = new Date().toISOString(); store.save('ga_learn_v1', learn); }
}

const nextLesson = (course, learn) => course.lessons.find((l) => !learn.done[lessonKey(course, l)]) || null;
const doneCount = (course, learn) => course.lessons.filter((l) => learn.done[lessonKey(course, l)]).length;

export const learnView = {
  enter(el) {
    const learn = syncDone();
    const current = COURSES.find((c) => nextLesson(c, learn) && doneCount(c, learn) > 0) || COURSES.find((c) => nextLesson(c, learn));
    const step = current && nextLesson(current, learn);
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><h1>Learn</h1><a class="btn icon ghost" href="#/settings" aria-label="Settings">${icon('settings')}</a></header>
      ${step ? `<section class="next-step card stack" aria-labelledby="ln-next">
        <span class="label-caps">Next step</span>
        <h2 id="ln-next">${step.title}</h2><p class="small muted">${current.title}, lesson ${current.lessons.indexOf(step) + 1} of ${current.lessons.length}</p>
        <a class="btn primary lg" href="#/learn/${current.id}/${step.id}">${icon('play')}${doneCount(current, learn) ? 'Continue' : 'Start'}</a></section>`
        : '<section class="card"><h2>All lessons done</h2><p class="small muted">Play the songs and the tools to keep improving.</p></section>'}
      <h2 class="label-caps">Courses</h2>
      <ul class="course-list">${COURSES.map((c) => {
        const n = doneCount(c, learn);
        return `<li><a class="course-row" href="#/learn/${c.id}">${cover(`course-${c.id}`, { size: 64 })}<span class="song-text"><strong>${c.title}</strong>
          <span class="small muted">${c.blurb}</span>
          <span class="course-progress"><span class="progress"><span style="--value:${(n / c.lessons.length) * 100}%"></span></span><span class="xs muted num">${n} of ${c.lessons.length}</span></span></span>${icon('chevron', { cls: 'go' })}</a></li>`;
      }).join('')}</ul></div>`;
    return null;
  },
};

export const courseView = {
  enter(el, { course: courseId }) {
    const course = courseById(courseId);
    if (!course) { location.replace('#/learn'); return null; }
    const learn = syncDone();
    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/learn" aria-label="Back">${icon('back')}</a><h1>${course.title}</h1></header>
      <p class="small muted">${course.blurb} ${doneCount(course, learn)} of ${course.lessons.length} done.</p>
      <ol class="lesson-list">${course.lessons.map((l, i) => {
        const done = !!learn.done[lessonKey(course, l)];
        return `<li><a class="tool-row${done ? ' done' : ''}" href="#/learn/${course.id}/${l.id}"><span class="chip-icon" data-tint="${done ? 'green' : 'blue'}">${icon(done ? 'check' : KIND_ICON[l.kind])}</span>
          <span class="tool-text"><strong>${i + 1}. ${l.title}</strong><span class="small muted">${done ? 'Done' : { read: 'Read', chord: 'Learn a chord', change: 'Practise a change', song: 'Play a song' }[l.kind]}</span></span>${icon('chevron', { cls: 'go' })}</a></li>`;
      }).join('')}</ol></div>`;
    return null;
  },
};

export const lessonView = {
  enter(el, { course: courseId, lesson: lessonId }) {
    const course = courseById(courseId);
    const index = course ? course.lessons.findIndex((l) => l.id === lessonId) : -1;
    if (index < 0) { location.replace('#/learn'); return null; }
    const lesson = course.lessons[index];
    const key = lessonKey(course, lesson);
    const mirror = store.load('ga_settings_v1').leftHanded;
    let off = null, ownMic = false; // ownMic: this screen opened the microphone for its chord check
    const diagram = (id) => renderChord({ ...OPEN_VOICINGS.find((v) => v.chord === id), name: chordName(id) }, { mirror });
    const isDone = () => !!syncDone().done[key];
    const prev = course.lessons[index - 1], next = course.lessons[index + 1];

    const text = Array.isArray(lesson.text) ? lesson.text : [lesson.text];
    let task = '';
    if (lesson.kind === 'read') task = lesson.link ? `<a class="btn" href="${lesson.link.href}">${lesson.link.label}</a>` : '';
    if (lesson.kind === 'chord') {
      task = `<div class="chord-big lesson-chord">${diagram(lesson.chord)}</div>
        <div class="row center-row"><button class="btn" type="button" id="ls-hear">${icon('speaker')}Hear it</button>
        <button class="btn primary" type="button" id="ls-check">${icon('mic')}Check it with the microphone</button></div>
        <p class="center listen" id="ls-feedback" role="status"></p><div id="ls-error"></div>`;
    }
    if (lesson.kind === 'change') {
      task = `<div class="chord-pair">${lesson.chords.map((c) => `<div class="chord-card">${diagram(c)}</div>`).join('')}</div>
        <button class="btn primary lg" type="button" id="ls-practise">${icon('play')}Practise the change</button>
        <p class="xs muted">Done once a run earns at least one star.</p><div id="ls-error"></div>`;
    }
    if (lesson.kind === 'song') {
      const song = songById(lesson.song);
      task = `<a class="song-row" href="#/songs/${song.id}">${cover(song.id)}<span class="song-text"><strong>${song.title}</strong><span class="small muted">${song.credit}</span></span>${icon('chevron', { cls: 'go' })}</a>
        <button class="btn primary lg" type="button" id="ls-play">${icon('play')}Play along</button>
        <p class="xs muted">Done once a play-along earns at least one star.</p><div id="ls-error"></div>`;
    }

    el.innerHTML = `<div class="content screen">
      <header class="topbar"><a class="btn icon ghost" href="#/learn/${course.id}" aria-label="Back to ${course.title}">${icon('back')}</a><h1>${lesson.title}</h1></header>
      <p class="small muted">${course.title}, lesson ${index + 1} of ${course.lessons.length}</p>
      <section class="card stack lesson">
        ${text.map((t) => `<p>${t}</p>`).join('')}
        ${task}
      </section>
      <p class="small lesson-state" id="ls-state" role="status"></p>
      <div class="row lesson-nav">
        ${prev ? `<a class="btn" href="#/learn/${course.id}/${prev.id}">${icon('back')}Previous</a>` : ''}
        <button class="btn" type="button" id="ls-mark">${icon('check')}Mark as done</button>
        ${next ? `<a class="btn primary" href="#/learn/${course.id}/${next.id}" id="ls-next">Next lesson</a>` : `<a class="btn primary" href="#/learn" id="ls-next">Back to Learn</a>`}
      </div></div>`;
    const $ = (s) => el.querySelector(s);
    const showState = () => {
      const done = isDone();
      $('#ls-state').textContent = done ? 'Lesson done.' : '';
      $('#ls-state').classList.toggle('ok', done);
      $('#ls-mark').hidden = done;
    };
    showState();
    $('#ls-mark').addEventListener('click', () => { markDone(course, lesson); showState(); $('#ls-next').focus(); });

    if (lesson.kind === 'chord') {
      $('#ls-hear').addEventListener('click', () => playVoicing(OPEN_VOICINGS.find((v) => v.chord === lesson.chord).frets));
      $('#ls-check').addEventListener('click', async () => {
        getAudio();
        try { await ensureMic(); } catch (e) {
          $('#ls-error').innerHTML = permissionCard(e instanceof MicError ? e.kind : 'busy');
          return;
        }
        if (off) off();
        ownMic = true;
        const fb = $('#ls-feedback');
        fb.className = 'center listen';
        fb.innerHTML = `${icon('mic')}<span>Strum ${chordLongName(lesson.chord)} now…</span>`;
        off = listenForChords(currentMic(), ({ chroma }) => {
          const r = verifyChord(chroma, lesson.chord, candidatesFor([lesson.chord]));
          if (r.pass) {
            fb.className = 'center listen ok';
            fb.innerHTML = `${icon('check')}<span>That is ${chordLongName(lesson.chord)}.</span>`;
            off(); off = null; releaseMic(); ownMic = false;
            markDone(course, lesson);
            showState();
          } else {
            fb.className = 'center listen miss';
            fb.innerHTML = `${icon('alert')}<span>${r.best && r.best !== lesson.chord ? `That sounded like ${chordName(r.best)}.` : 'Not quite.'} Check the shape and strum again.</span>`;
          }
        });
      });
    }
    const here = `/learn/${course.id}/${lesson.id}`;
    if (lesson.kind === 'change') $('#ls-practise').addEventListener('click', () => startExercise(exerciseOf(lesson), $('#ls-error'), { back: here }));
    if (lesson.kind === 'song') $('#ls-play').addEventListener('click', () => startExercise(exerciseOf(lesson), $('#ls-error'), { back: here }));

    // A practice or song run started here opens its own microphone: only release the one this screen opened.
    return () => { if (off) off(); stopVoicing(); if (ownMic) releaseMic(); };
  },
};
