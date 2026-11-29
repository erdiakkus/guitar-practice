// Chord diagram as an SVG string. Pure: no DOM needed, so it is testable in Node.
//
// voicing: { name, frets: [6], fingers: [6], barre: {fret, from, to} | null, baseFret }
//   strings are indexed 0 = low E (6th string) .. 5 = high E (1st string)
//   frets: -1 muted, 0 open, n absolute fret number
//   barre.from / barre.to: string indexes covered by the barre (inclusive)
// opts: { orientation: 'vertical' | 'horizontal', mirror: bool (left-handed), showName: bool, frets: rows shown }

const SP = 16;   // distance between strings
const FS = 22;   // distance between frets
const PAD = 26;  // room for name and open/muted markers
const SIDE = 26; // room for the base-fret label

function noteList(v) {
  return v.frets.map((f) => (f < 0 ? 'x' : String(f))).join(' ');
}

export function chordLabel(v) {
  const fingers = v.fingers.filter((f) => f > 0).join(' ');
  return `${v.name}: ${noteList(v)}${fingers ? `, fingers ${fingers}` : ''}`;
}

export function renderChord(v, opts = {}) {
  const { orientation = 'vertical', mirror = false, showName = true, rows = 5 } = opts;
  const base = v.baseFret || 1;
  const across = SP * 5;                 // grid size across the strings
  const along = FS * rows;               // grid size along the neck
  const vertical = orientation === 'vertical';
  const top = showName ? PAD + 18 : PAD;
  const W = vertical ? SIDE + across + 14 : PAD + along + 14;
  const H = vertical ? top + along + 10 : across + 2 * 14 + (showName ? 22 : 0) + 14;
  const originY = vertical ? top : (showName ? 22 : 0) + 14;

  // s: string index 0..5, a: distance along the neck from the nut in px
  const pt = (s, a) => {
    const idx = mirror ? 5 - s : s;
    if (vertical) return [SIDE + idx * SP, top + a];
    return [PAD + a, originY + (5 - idx) * SP]; // low E at the bottom
  };
  const line = (x1, y1, x2, y2, cls) => `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const out = [];

  if (showName) {
    const cx = vertical ? SIDE + across / 2 : PAD + along / 2;
    out.push(`<text class="name" x="${cx}" y="15">${v.name}</text>`);
  }
  for (let s = 0; s < 6; s++) {
    const [x1, y1] = pt(s, 0); const [x2, y2] = pt(s, along);
    out.push(line(x1, y1, x2, y2, 'grid'));
  }
  for (let r = 0; r <= rows; r++) {
    const [x1, y1] = pt(0, r * FS); const [x2, y2] = pt(5, r * FS);
    out.push(line(x1, y1, x2, y2, r === 0 && base === 1 ? 'nut' : 'grid'));
  }
  if (base > 1) {
    const [x, y] = pt(mirror ? 5 : 0, FS / 2);
    out.push(vertical
      ? `<text class="fret-label" x="${x - 8}" y="${y + 4}" text-anchor="end">${base}fr</text>`
      : `<text class="fret-label" x="${x}" y="${y + 22}" text-anchor="middle">${base}fr</text>`);
  }

  const rel = (f) => f - base + 1; // 1-based row on the diagram
  const underBarre = (s, f) => v.barre && f === v.barre.fret && s >= v.barre.from && s <= v.barre.to;

  v.frets.forEach((f, s) => {
    const [mx, my] = pt(s, -10);
    if (f < 0) {
      out.push(`<path class="marker" data-mark="x" d="M${mx - 4} ${my - 4}l8 8M${mx + 4} ${my - 4}l-8 8"/>`);
    } else if (f === 0) {
      out.push(`<circle class="marker" data-mark="o" cx="${mx}" cy="${my}" r="4.5"/>`);
    }
  });

  if (v.barre) {
    const a = (rel(v.barre.fret) - 0.5) * FS;
    const [x1, y1] = pt(v.barre.from, a); const [x2, y2] = pt(v.barre.to, a);
    const x = Math.min(x1, x2) - 7; const y = Math.min(y1, y2) - 7;
    const w = Math.abs(x2 - x1) + 14; const h = Math.abs(y2 - y1) + 14;
    const finger = v.fingers[v.barre.from];
    out.push(`<rect class="dot barre" data-f="${finger || 0}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`);
    if (finger) out.push(`<text class="finger" data-f="${finger}" x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2}">${finger}</text>`);
  }

  v.frets.forEach((f, s) => {
    if (f <= 0 || underBarre(s, f)) return;
    const [x, y] = pt(s, (rel(f) - 0.5) * FS);
    out.push(`<circle class="dot" data-f="${v.fingers[s] || 0}" cx="${x}" cy="${y}" r="7"/>`);
    if (v.fingers[s]) out.push(`<text class="finger" data-f="${v.fingers[s]}" x="${x}" y="${y}">${v.fingers[s]}</text>`);
  });

  return `<svg class="chord" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${chordLabel(v)}">${out.join('')}</svg>`;
}

/** Which colour stands for which finger (the diagram's dots carry data-f with the finger). */
export const FINGER_NAMES = ['index', 'middle', 'ring', 'little'];
export const fingerLegend = () => `<ul class="finger-legend" aria-label="Fingers">${FINGER_NAMES.map((n, i) => `<li data-f="${i + 1}"><span class="fl-dot">${i + 1}</span>${n}</li>`).join('')}</ul>`;
