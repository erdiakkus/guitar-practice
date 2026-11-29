import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderChord, chordLabel } from '../app/js/ui/chord-diagram.js';
import { bandFor, angleFor, renderMeter } from '../app/js/ui/meter.js';
import { renderHeadstock } from '../app/js/ui/headstock.js';
import { icon, ICON_NAMES } from '../app/js/ui/icons.js';
import { buildCss } from '../tools/make-tokens.js';

const C = { name: 'C', frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barre: null, baseFret: 1 };
const F = { name: 'F', frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 }, baseFret: 1 };
const Bm7 = { name: 'Bm7', frets: [-1, 2, 4, 2, 3, 2], fingers: [0, 1, 3, 1, 2, 1], barre: { fret: 2, from: 1, to: 5 }, baseFret: 2 };

const count = (s, re) => (s.match(re) || []).length;
const dotXs = (svg) => [...svg.matchAll(/<circle class="dot"[^>]*? cx="([\d.]+)"/g)].map((m) => Number(m[1]));

test('open chord: one dot per fretted string, X for muted, O for open, nut drawn', () => {
  const svg = renderChord(C);
  assert.equal(count(svg, /<circle class="dot"/g), 3);
  assert.equal(count(svg, /data-mark="x"/g), 1);
  assert.equal(count(svg, /data-mark="o"/g), 2);
  assert.equal(count(svg, /class="nut"/g), 1);
  assert.doesNotMatch(svg, /fret-label/);
});

test('barre chord: barre drawn once, strings under it get no separate dot', () => {
  const svg = renderChord(F);
  assert.equal(count(svg, /class="dot barre"/g), 1);
  assert.equal(count(svg, /<circle class="dot"/g), 3); // 3 3 2 on strings 5, 4, 3
});

test('base fret above 1: label shown, no nut', () => {
  const svg = renderChord(Bm7);
  assert.match(svg, />2fr</);
  assert.equal(count(svg, /class="nut"/g), 0);
});

test('left-handed mirror reverses string order', () => {
  const right = dotXs(renderChord(C));
  const left = dotXs(renderChord(C, { mirror: true }));
  assert.equal(right.length, left.length);
  // string 5 (A, 3rd fret) is left of string 2 (B) right-handed, right of it mirrored
  assert.ok(right[0] < right[2]);
  assert.ok(left[0] > left[2]);
});

test('horizontal orientation renders the same parts', () => {
  const svg = renderChord(C, { orientation: 'horizontal' });
  assert.equal(count(svg, /<circle class="dot"/g), 3);
  assert.equal(count(svg, /data-mark="x"/g), 1);
});

test('accessible label lists frets and fingers', () => {
  assert.equal(chordLabel(C), 'C: x 3 2 0 1 0, fingers 3 2 1');
  assert.match(renderChord(C), /role="img" aria-label="C: x 3 2 0 1 0, fingers 3 2 1"/);
});

test('meter bands follow the token thresholds', () => {
  assert.equal(bandFor(0), 'in-tune');
  assert.equal(bandFor(-5), 'in-tune');
  assert.equal(bandFor(6), 'close');
  assert.equal(bandFor(-15), 'close');
  assert.equal(bandFor(16), 'far');
  const tokens = JSON.parse(readFileSync(new URL('../replica/design/tokens.json', import.meta.url)));
  assert.equal(tokens.tuner['in-tune-cents'], 5);
  assert.equal(tokens.tuner['close-cents'], 15);
});

test('meter needle angle is clamped to the arc', () => {
  assert.equal(angleFor(0), 0);
  assert.equal(angleFor(50), 60);
  assert.equal(angleFor(-200), -60);
  assert.match(renderMeter(), /role="meter"/);
});

test('headstock: six labelled pegs, low E bottom left, mirrored to the right', () => {
  const notes = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
  const html = renderHeadstock({ notes, states: ['tuned', 'target'] });
  assert.equal(count(html, /class="peg"/g), 6);
  assert.match(html, /aria-label="String 6, E2, tuned"/);
  assert.match(html, /aria-label="String 5, A2, target"/);
  const left = (h) => Number(h.match(/data-string="6"[^>]*left:([\d.]+)%/)[1]);
  assert.ok(left(html) < 50);
  assert.ok(left(renderHeadstock({ notes, mirror: true })) > 50);
});

test('every icon renders; unlabelled icons are hidden from screen readers', () => {
  for (const n of ICON_NAMES) assert.match(icon(n), /aria-hidden="true"/);
  assert.match(icon('mic', { label: 'Microphone' }), /aria-label="Microphone"/);
  assert.throws(() => icon('nope'));
});

test('tokens.css is generated from the current tokens.json', () => {
  const tokens = JSON.parse(readFileSync(new URL('../replica/design/tokens.json', import.meta.url)));
  const css = readFileSync(new URL('../app/css/tokens.css', import.meta.url), 'utf8');
  assert.equal(css, buildCss(tokens));
});
