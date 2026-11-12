// M0 mic lab: live onset + chroma + verify on the microphone, and fixture recording.
// Developer tool; not shipped. window.__lab exposes results for tools/check-lab.js.
import { openMic, MicError } from '../app/js/audio/mic.js';
import { getAudio } from '../app/js/audio/context.js';
import { encodeWav } from '../app/js/audio/wav.js';
import { OnsetDetector } from '../app/js/dsp/onset.js';
import { strumChroma, CHROMA } from '../app/js/dsp/chroma.js';
import { verifyChord } from '../app/js/dsp/verify.js';
import { detectPitch } from '../app/js/dsp/pitch.js';
import { hzToNote, NOTE_NAMES } from '../app/js/dsp/notes.js';
import { M0_CHORDS } from '../app/js/data/voicings.js';
import { chordName, chordPcs } from '../app/js/music/theory.js';

const $ = (id) => document.getElementById(id);
const MIC_TEXT = {
  insecure: 'The microphone needs HTTPS or localhost. Open this page from http://localhost.',
  unsupported: 'This browser cannot open the microphone.',
  denied: 'Microphone access is blocked. Allow it in the site settings, then press Start again.',
  'no-device': 'No microphone found.',
  busy: 'The microphone is in use by another app, or could not start.',
};

const lab = (window.__lab = { results: [], onsets: 0, ready: false, sampleRate: 0 });
let mic = null, detector = null, ring = null, total = 0, pending = [], blocksSincePitch = 0;
let recording = null; // { chunks, kind, until }

// Options
for (const sel of [$('target'), $('imp-chord')]) {
  sel.innerHTML = M0_CHORDS.map((id) => `<option value="${id}">${chordName(id)}</option>`).join('');
}
$('imp-chord').insertAdjacentHTML('beforeend', '<option value="noise">Room noise</option>');
$('bars').innerHTML = NOTE_NAMES.map((n) => `<div><span style="height:0%"></span>${n}</div>`).join('');

// Ring buffer of the last 4 s, indexed by absolute sample count since start
function ringPush(samples) {
  for (let i = 0; i < samples.length; i++) ring[(total + i) % ring.length] = samples[i];
  total += samples.length;
}
function ringRange(from, to) {
  const out = new Float32Array(Math.max(0, to - from));
  for (let i = from; i < to; i++) out[i - from] = ring[i % ring.length];
  return out;
}

function onBlock({ samples }) {
  const sr = mic.sampleRate;
  ringPush(samples);
  if (recording) {
    recording.chunks.push(samples.slice());
    if (recording.until && total >= recording.until) stopRecording();
  }

  let e = 0;
  for (const v of samples) e += v * v;
  $('level').style.setProperty('--value', `${Math.min(100, Math.sqrt(e / samples.length) * 400)}%`);

  if (++blocksSincePitch >= 2 && total >= 2048) {
    blocksSincePitch = 0;
    showPitch(detectPitch(ringRange(total - 2048, total), sr));
  }

  for (const o of detector.push(samples)) { pending.push(o.index); lab.onsets++; }
  const need = Math.round((CHROMA.startMs / 1000) * sr) + CHROMA.n;
  while (pending.length && total >= pending[0] + need) {
    const at = pending.shift();
    const win = ringRange(at, at + need);
    showStrum(at / sr, strumChroma(win, 0, sr));
  }
}

function showPitch(p) {
  if (!p) { $('note').classList.add('idle'); return; }
  const n = hzToNote(p.hz);
  $('note').classList.remove('idle');
  $('note').textContent = n.name;
  $('octave').textContent = n.octave;
  const c = Math.round(n.cents);
  $('pitch-detail').textContent = `${p.hz.toFixed(1)} Hz, ${c === 0 ? 'in tune' : `${Math.abs(c)} cents ${c < 0 ? 'flat' : 'sharp'}`}, clarity ${p.clarity.toFixed(2)}`;
}

function showStrum(time, ch) {
  const expected = $('target').value;
  const r = verifyChord(ch, expected, M0_CHORDS);
  const inChord = new Set(chordPcs(expected));
  [...$('bars').children].forEach((d, i) => {
    d.classList.toggle('in', inChord.has(i));
    d.firstElementChild.style.height = `${Math.round(ch[i] * 100)}%`;
  });
  $('verdict').textContent = `${r.pass ? 'Pass' : 'Fail'}: expected ${chordName(expected)}, best ${chordName(r.best)}, score ${r.score.toFixed(3)}, margin ${r.margin.toFixed(3)}`;
  const row = `<tr><td>${time.toFixed(2)} s</td><td>${chordName(expected)}</td><td>${chordName(r.best)}</td><td>${r.score.toFixed(3)}</td><td>${r.margin.toFixed(3)}</td><td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'pass' : 'fail'}</td></tr>`;
  $('log').insertAdjacentHTML('afterbegin', row);
  while ($('log').children.length > 20) $('log').lastElementChild.remove();
  lab.results.push({ time, expected, best: r.best, score: r.score, margin: r.margin, pass: r.pass });
}

async function start() {
  $('start').disabled = true;
  $('mic-status').textContent = 'Opening the microphone...';
  try {
    mic = await openMic({ deviceId: $('device').value || undefined });
  } catch (e) {
    $('mic-status').textContent = e instanceof MicError ? MIC_TEXT[e.kind] : String(e);
    $('start').disabled = false;
    return;
  }
  const sr = mic.sampleRate;
  ring = new Float32Array(sr * 4);
  total = 0; pending = [];
  detector = new OnsetDetector(sr);
  mic.onBlock(onBlock);
  const s = mic.settings;
  $('settings').textContent = `sample rate ${sr} Hz; echo cancellation ${s.echoCancellation}; noise suppression ${s.noiseSuppression}; auto gain ${s.autoGainControl}`;
  $('mic-status').textContent = 'Listening. Strum the expected chord.';
  for (const id of ['stop', 'rec', 'rec-noise', 'device']) $(id).disabled = false;
  await listDevices();
  Object.assign(lab, { ready: true, sampleRate: sr, settings: s });
}

function stop() {
  if (recording) stopRecording();
  if (mic) mic.stop();
  mic = null;
  lab.ready = false;
  $('start').disabled = false;
  for (const id of ['stop', 'rec', 'rec-noise', 'rec-stop']) $(id).disabled = true;
  $('mic-status').textContent = 'Microphone off.';
}

async function listDevices() {
  const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
  const current = $('device').value;
  $('device').innerHTML = '<option value="">Default</option>' + devices.map((d, i) => `<option value="${d.deviceId}">${d.label || `Input ${i + 1}`}</option>`).join('');
  $('device').value = current;
}

const safe = (s) => s.replace(/[^A-Za-z0-9-]/g, '').toLowerCase() || 'device';
const stamp = () => Date.now().toString(36);

async function save(name, samples, sr, statusEl) {
  statusEl.textContent = `Saving ${name}...`;
  const res = await fetch(`/fixtures/${encodeURIComponent(name)}`, { method: 'PUT', body: encodeWav(samples, sr) });
  const msg = res.ok ? `Saved ${(await res.json()).saved} (${(samples.length / sr).toFixed(1)} s).` : `Save failed: ${res.status} ${await res.text()}`;
  statusEl.textContent = msg;
  lab.lastSave = { ok: res.ok, name, msg };
  return res.ok;
}

function startRecording(kind) {
  const sr = mic.sampleRate;
  recording = { kind, chunks: [], until: kind === 'noise' ? total + 30 * sr : 0 };
  $('rec-status').innerHTML = `<span class="rec">Recording</span> ${kind === 'noise' ? 'room noise for 30 s, do not play' : chordName($('target').value)}...`;
  for (const id of ['rec', 'rec-noise']) $(id).disabled = true;
  $('rec-stop').disabled = false;
}

async function stopRecording() {
  const r = recording;
  recording = null;
  $('rec-stop').disabled = true;
  for (const id of ['rec', 'rec-noise']) $(id).disabled = !mic;
  const len = r.chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(len);
  let o = 0;
  for (const c of r.chunks) { all.set(c, o); o += c.length; }
  const device = safe($('rec-device').value);
  const name = r.kind === 'noise'
    ? `${device}_noise_${stamp()}.wav`
    : `${device}_${chordName($('target').value)}_${Number($('rec-count').value) || 10}x_${stamp()}.wav`;
  await save(name, all, mic ? mic.sampleRate : lab.sampleRate, $('rec-status'));
}

async function importFile() {
  const file = $('imp-file').files[0];
  if (!file) return;
  const status = $('imp-status');
  status.textContent = `Decoding ${file.name}...`;
  try {
    const buf = await getAudio().decodeAudioData(await file.arrayBuffer());
    const mono = new Float32Array(buf.length);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    const device = safe($('imp-device').value);
    const chord = $('imp-chord').value;
    const name = chord === 'noise'
      ? `${device}_noise_${stamp()}.wav`
      : `${device}_${chordName(chord)}_${Number($('imp-count').value) || 10}x_${stamp()}.wav`;
    await save(name, mono, buf.sampleRate, status);
  } catch (e) {
    status.textContent = `Could not read ${file.name}: ${e.message || e}`;
  }
  $('imp-file').value = '';
}

$('start').addEventListener('click', start);
$('stop').addEventListener('click', stop);
$('device').addEventListener('change', () => { if (mic) { stop(); start(); } });
$('rec').addEventListener('click', () => startRecording('chord'));
$('rec-noise').addEventListener('click', () => startRecording('noise'));
$('rec-stop').addEventListener('click', stopRecording);
$('imp-file').addEventListener('change', importFile);
