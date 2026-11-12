// Shared fixture helpers for make-synth.js and eval.js.
// File naming for recordings: <device>_<Chord>_<count>x_<anything>.wav, e.g. laptop_Am_10x_1731370000.wav
// Room noise: <device>_noise_<anything>.wav
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
export const FIXTURES = join(ROOT, 'fixtures');
export const SYNTH = join(FIXTURES, 'synth');

/** 'Am' -> 'A:m', 'G7' -> 'G:7', 'C' -> 'C:maj', 'F#m' -> 'F#:m' */
export function chordIdFromName(name) {
  const m = /^([A-G][#b]?)(m|7)?$/.exec(name);
  if (!m) return null;
  return `${m[1]}:${m[2] || 'maj'}`;
}

/** Label from a recording's file name, or null if the name does not follow the convention. */
export function labelFromName(file) {
  const base = file.replace(/\.wav$/i, '');
  const parts = base.split('_');
  if (parts.length < 2) return null;
  const device = parts[0].toLowerCase();
  if (parts[1].toLowerCase() === 'noise') return { device, noise: true };
  const chord = chordIdFromName(parts[1]);
  if (!chord) return null;
  const count = /^(\d+)x$/.exec(parts[2] || '');
  return { device, chord, strums: count ? Number(count[1]) : null };
}

/** All .wav files under dir, recursively. */
export function wavFiles(dir) {
  let out = [];
  let entries = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const e of entries) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out = out.concat(wavFiles(p));
    else if (/\.wav$/i.test(e)) out.push(p);
  }
  return out;
}
