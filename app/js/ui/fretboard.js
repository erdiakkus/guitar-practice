// Fretboard view: a horizontal neck with the nut on the left (right when mirrored), frets 1 to
// `frets`, inlay dots, string names and marks. Pure: returns SVG markup, testable in Node.
//
// marks: [{ s, f, text }] string index (0 = lowest) and fret (0 = open, shown at the nut);
// muted: [s]; barre: { fret, from, to } | null; tuning: notes low to high (names at the nut).
const FW = 44;             // fret width
const SP = 22;             // string spacing
const LEFT = 36, TOP = 14; // room for string names and markers
const INLAYS = [3, 5, 7, 9, 15, 17];

export function renderFretboard({ marks = [], muted = [], barre = null, tuning, frets = 12, mirror = false, label }) {
  const n = tuning.length;
  const W = LEFT + frets * FW + 12, H = TOP + (n - 1) * SP + 30;
  const X = (x) => (mirror ? W - x : x);
  const y = (s) => TOP + (n - 1 - s) * SP; // highest string at the top, as in tab
  const fx = (f) => LEFT + (f - 0.5) * FW;  // centre of fret f
  const out = [];
  const mid = TOP + ((n - 1) * SP) / 2;
  for (let f = 1; f <= frets; f++) {
    if (INLAYS.includes(f)) out.push(`<circle class="inlay" cx="${X(fx(f))}" cy="${mid}" r="5"/>`);
    if (f === 12) out.push(`<circle class="inlay" cx="${X(fx(f))}" cy="${mid - SP}" r="5"/><circle class="inlay" cx="${X(fx(f))}" cy="${mid + SP}" r="5"/>`);
    out.push(`<text class="fret-no" x="${X(fx(f))}" y="${H - 6}">${f}</text>`);
  }
  for (let s = 0; s < n; s++) out.push(`<line class="string" x1="${X(LEFT)}" y1="${y(s)}" x2="${X(LEFT + frets * FW)}" y2="${y(s)}"/>`);
  for (let f = 0; f <= frets; f++) out.push(`<line class="${f === 0 ? 'nut' : 'fret'}" x1="${X(LEFT + f * FW)}" y1="${y(n - 1)}" x2="${X(LEFT + f * FW)}" y2="${y(0)}"/>`);
  tuning.forEach((note, s) => out.push(`<text class="string-name" x="${X(10)}" y="${y(s)}">${note.replace(/-?\d+$/, '')}</text>`));
  for (const s of muted) out.push(`<path class="marker" data-mark="x" d="M${X(LEFT - 12) - 4} ${y(s) - 4}l8 8M${X(LEFT - 12) + 4} ${y(s) - 4}l-8 8"/>`);
  if (barre) {
    const x = X(fx(barre.fret));
    out.push(`<rect class="dot barre" x="${x - 9}" y="${y(barre.to) - 9}" width="18" height="${y(barre.from) - y(barre.to) + 18}" rx="9"/>`);
  }
  for (const m of marks) {
    if (m.f === 0) { out.push(`<circle class="marker" data-mark="o" cx="${X(LEFT - 12)}" cy="${y(m.s)}" r="5"/>`); continue; }
    const underBarre = barre && m.f === barre.fret && m.s >= barre.from && m.s <= barre.to;
    if (!underBarre) out.push(`<circle class="dot" cx="${X(fx(m.f))}" cy="${y(m.s)}" r="9"/>`);
    if (m.text && (!underBarre || m.s === barre.to)) out.push(`<text class="finger" x="${X(fx(m.f))}" y="${y(m.s)}">${m.text}</text>`);
  }
  return `<svg class="fretboard" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${out.join('')}</svg>`;
}

/** A chord voicing on the fretboard: one mark per sounding string, finger numbers as text. */
export function chordOnFretboard(v, { tuning, mirror = false, name }) {
  const top = Math.max(...v.frets);
  const marks = v.frets.map((f, s) => ({ s, f, text: v.fingers[s] ? String(v.fingers[s]) : '' })).filter((m) => m.f >= 0);
  const muted = v.frets.map((f, s) => (f < 0 ? s : -1)).filter((s) => s >= 0);
  return renderFretboard({ marks, muted, barre: v.barre, tuning, mirror, frets: Math.max(12, top), label: `${name} on the fretboard: ${v.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')}` });
}
