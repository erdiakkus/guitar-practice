// Service worker: precaches the app so it works offline.
// Release rule: bump VERSION and list every new file in ASSETS (a test enforces the list).
// On localhost it fetches network-first so development never serves stale files.
const VERSION = '0.6.3';
const CACHE = `guitar-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/base.css',
  'css/components.css',
  'css/tokens.css',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/audio/backing.js',
  'js/audio/capture-worklet.js',
  'js/audio/chord-sound.js',
  'js/audio/click.js',
  'js/audio/context.js',
  'js/audio/mic.js',
  'js/audio/session.js',
  'js/audio/strums.js',
  'js/audio/wav.js',
  'js/calibrate/latency.js',
  'js/data/exercises.js',
  'js/data/path.js',
  'js/data/song-exercises.js',
  'js/data/songs.js',
  'js/data/tunings.js',
  'js/data/voicings.js',
  'js/dsp/chroma.js',
  'js/dsp/fft.js',
  'js/dsp/notes.js',
  'js/dsp/onset.js',
  'js/dsp/pitch.js',
  'js/dsp/verify.js',
  'js/main.js',
  'js/metronome/meter.js',
  'js/metronome/scheduler.js',
  'js/music/songsheet.js',
  'js/music/theory.js',
  'js/practice/notes.js',
  'js/path-progress.js',
  'js/progress.js',
  'js/practice/score.js',
  'js/quiz/quiz.js',
  'js/settings.js',
  'js/store.js',
  'js/synth/pluck.js',
  'js/tools/draw.js',
  'js/tuner/string-gate.js',
  'js/tuner/tuner.js',
  'js/ui/chord-diagram.js',
  'js/ui/cover.js',
  'js/ui/fretboard.js',
  'js/ui/headstock.js',
  'js/ui/icons.js',
  'js/ui/meter.js',
  'js/ui/permission.js',
  'js/ui/radio.js',
  'js/ui/router.js',
  'js/ui/theme.js',
  'js/ui/toast.js',
  'js/views/backing-controls.js',
  'js/views/chords.js',
  'js/views/custom.js',
  'js/views/draw-chord.js',
  'js/views/path.js',
  'js/views/metronome.js',
  'js/views/play-chord.js',
  'js/views/practice.js',
  'js/views/progress.js',
  'js/views/quiz.js',
  'js/views/settings.js',
  'js/views/songs.js',
  'js/views/tools.js',
  'js/views/tuner.js',
];
const DEV = self.location.hostname === 'localhost' || self.location.hostname === '127.0.0.1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('guitar-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const fromCache = () => caches.match(req, { ignoreSearch: true })
    .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  if (DEV) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => fromCache().then((r) => r || Response.error())));
  } else {
    e.respondWith(fromCache().then((r) => r || fetch(req)));
  }
});
