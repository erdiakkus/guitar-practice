// M0 evaluation: runs onset detection, chroma and chord verification over every
// fixture and prints the gate table (plan-M0.md) per group, plus a confusion matrix.
// Groups: synth-44100, synth-48000, and one per recording device (laptop, phone).
// Usage: node tools/eval.js [--out replica/eval/latest.md]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, basename, dirname, relative } from 'node:path';
import { decodeWav } from '../app/js/audio/wav.js';
import { detectOnsets } from '../app/js/dsp/onset.js';
import { strumChroma } from '../app/js/dsp/chroma.js';
import { verifyChord } from '../app/js/dsp/verify.js';
import { M0_CHORDS } from '../app/js/data/voicings.js';
import { chordName } from '../app/js/music/theory.js';
import { ROOT, FIXTURES, SYNTH, labelFromName, wavFiles } from './fixtures.js';

const GATE = { accept: 0.90, falseAccept: 0.05, recall: 0.95, timingMs: 25 };
const MATCH_MS = 60; // a detected onset within this of a labelled one counts as that strum

const synthLabels = existsSync(join(SYNTH, 'labels.json'))
  ? JSON.parse(readFileSync(join(SYNTH, 'labels.json'), 'utf8')) : { labels: [] };
const byFile = new Map(synthLabels.labels.map((l) => [l.file, l]));

const groups = new Map();
const group = (name) => {
  if (!groups.has(name)) groups.set(name, { strums: 0, expected: 0, detected: 0, accepted: 0, falseAccepted: 0, timing: [], falseOnsets: 0, noiseFiles: 0, confusion: new Map(), files: [], rates: new Set() });
  return groups.get(name);
};
const skipped = [];

for (const path of wavFiles(FIXTURES)) {
  const rel = relative(FIXTURES, path).replaceAll('\\', '/');
  const synth = byFile.get(rel);
  const label = synth ? { device: `synth-${synth.sampleRate}`, chord: synth.chord, strums: synth.onsets.length } : labelFromName(basename(path));
  if (!label) { skipped.push(rel); continue; }
  const { sampleRate: sr, data } = decodeWav(readFileSync(path));
  const g = group(label.device);
  g.rates.add(sr);
  const onsets = detectOnsets(data, sr).map((o) => o.index);

  if (label.noise) { g.noiseFiles++; g.falseOnsets += onsets.length; g.files.push(`${rel}: ${onsets.length} onsets in room noise`); continue; }

  let strumIdx = onsets;
  if (synth) {
    // match labelled onsets to detections; unmatched detections are false onsets
    const used = new Set();
    strumIdx = [];
    for (const t of synth.onsets) {
      const want = t * sr;
      let best = -1;
      onsets.forEach((o, i) => { if (!used.has(i) && Math.abs(o - want) <= (MATCH_MS / 1000) * sr && (best < 0 || Math.abs(o - want) < Math.abs(onsets[best] - want))) best = i; });
      if (best >= 0) { used.add(best); strumIdx.push(onsets[best]); g.timing.push(Math.abs(onsets[best] - want) / sr * 1000); }
    }
    g.falseOnsets += onsets.length - used.size;
  }
  g.expected += label.strums ?? onsets.length;
  g.detected += strumIdx.length;

  let acc = 0, fa = 0;
  for (const o of strumIdx) {
    const ch = strumChroma(data, o, sr);
    const r = verifyChord(ch, label.chord, M0_CHORDS);
    g.strums++;
    if (r.pass) acc++;
    else if (r.best !== label.chord && verifyChord(ch, r.best, M0_CHORDS).pass) fa++;
    const key = `${label.chord}>${r.best}`;
    g.confusion.set(key, (g.confusion.get(key) || 0) + 1);
  }
  g.accepted += acc; g.falseAccepted += fa;
  g.files.push(`${rel}: ${strumIdx.length}/${label.strums ?? '?'} strums, ${acc} accepted, ${fa} wrong chord accepted`);
}

const pct = (x) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)} %` : 'n/a');
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const lines = [`# M0 evaluation`, '', `Run: ${new Date().toISOString()}. Candidates: all nine chords (${M0_CHORDS.map(chordName).join(' ')}).`, `Synthetic noise: ${synthLabels.noise || 'none'}.`, ''];
lines.push('| group | rate | strums | onset recall | accepted | wrong chord accepted | timing median | false onsets | verdict |');
lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [name, g] of groups) {
  const recall = g.expected ? g.detected / g.expected : NaN;
  const accept = g.strums ? g.accepted / g.strums : NaN;
  const fa = g.strums ? g.falseAccepted / g.strums : NaN;
  const t = median(g.timing);
  const checks = [accept >= GATE.accept, fa <= GATE.falseAccept, !(recall < GATE.recall)];
  if (g.timing.length) checks.push(t < GATE.timingMs);
  const verdict = g.strums ? (checks.every(Boolean) ? 'pass' : 'FAIL') : 'no strums';
  lines.push(`| ${name} | ${[...g.rates].join(', ')} | ${g.strums} | ${pct(recall)} | ${pct(accept)} | ${pct(fa)} | ${Number.isFinite(t) ? `${t.toFixed(1)} ms` : 'n/a'} | ${g.falseOnsets} | ${verdict} |`);
}
lines.push('', `Gate: accepted >= ${pct(GATE.accept)}, wrong chord accepted <= ${pct(GATE.falseAccept)}, onset recall >= ${pct(GATE.recall)}, timing median < ${GATE.timingMs} ms (timing only where onset times are known).`);
for (const [name, g] of groups) {
  if (!g.strums) continue;
  lines.push('', `## ${name}: confusion (rows played, columns best match)`, '');
  lines.push(`| played | ${M0_CHORDS.map(chordName).join(' | ')} |`);
  lines.push(`| --- |${M0_CHORDS.map(() => ' --- |').join('')}`);
  for (const a of M0_CHORDS) {
    const row = M0_CHORDS.map((b) => g.confusion.get(`${a}>${b}`) || '');
    if (row.some((x) => x !== '')) lines.push(`| ${chordName(a)} | ${row.join(' | ')} |`);
  }
  lines.push('', ...g.files.map((f) => `- ${f}`));
}
if (skipped.length) lines.push('', 'Skipped (name does not follow `<device>_<Chord>_<n>x_...wav` or `<device>_noise_...wav`):', ...skipped.map((s) => `- ${s}`));

const report = lines.join('\n') + '\n';
console.log(report);
const outIdx = process.argv.indexOf('--out');
if (outIdx > 0) {
  const out = join(ROOT, process.argv[outIdx + 1]);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, report);
  console.log('wrote', out);
}
