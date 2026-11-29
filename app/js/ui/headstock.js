// Flat, drawn headstock for any number of strings: two columns of posts, a note button beside each.
// notes: low to high, e.g. ['E2','A2','D3','G3','B3','E4'] (string n - index is the string number,
// so string 1 is the highest). states: one value per string, 'idle' | 'target' | 'tuned'.
//
// Left column: the lower half of the strings, the lowest at the bottom. Right column: the rest,
// the highest at the bottom. Posts are 70 units apart, so the drawing grows with the string count
// and the pegs keep their 44 px tap size. With six strings it is the original 320 x 360 drawing.
const TOP = 96, GAP = 70, LEFT_X = 118, RIGHT_X = 202, PEG_OFFSET = 70;

export function headstockLayout(n) {
  const left = Math.ceil(n / 2);
  const posts = Array.from({ length: n }, (_, s) => (s < left
    ? [LEFT_X, TOP + (left - 1 - s) * GAP]
    : [RIGHT_X, TOP + (s - left) * GAP]));
  const lowest = TOP + (left - 1) * GAP;
  return { posts, nutY: lowest + 116, height: lowest + 124 };
}

const label = (n, s, note, state) => `String ${n - s}, ${note}${state === 'tuned' ? ', tuned' : state === 'target' ? ', target' : ''}`;
const letterOf = (note) => note.replace(/-?\d+$/, '');

// interactive: false renders the note labels as plain text (auto mode), true as buttons (manual mode).
export function renderHeadstock({ notes, states = [], mirror = false, interactive = true }) {
  const n = notes.length;
  const { posts, nutY, height: H } = headstockLayout(n);
  const posX = (x) => (mirror ? 320 - x : x);
  const strings = posts.map(([x, y], s) => {
    const nutX = 135 + (n > 1 ? (s * 50) / (n - 1) : 25); // strings fan in to the nut, lowest on the left
    return `<line class="string" x1="${posX(x)}" y1="${y}" x2="${posX(nutX)}" y2="${nutY}"/>`;
  }).join('');
  // Tuning keys: a shaft from the post to the side, ending in a rounded key (drawn, not a photo)
  const keys = posts.map(([x, y]) => {
    const dir = x < 160 ? -1 : 1, x0 = posX(x), x1 = posX(x + dir * 30);
    const kx = Math.min(posX(x + dir * 26), posX(x + dir * 46));
    return `<line class="shaft" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/><rect class="key" x="${kx}" y="${y - 11}" width="20" height="22" rx="7"/>`;
  }).join('');
  const postDots = posts.map(([x, y]) => `<circle class="post" cx="${posX(x)}" cy="${y}" r="9"/><circle class="post-hole" cx="${posX(x)}" cy="${y}" r="3"/>`).join('');
  const nut = `<rect class="nut" x="124" y="${nutY - 4}" width="72" height="8" rx="2"/>`;
  const defs = `<defs><linearGradient id="hs-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="hs-a"/><stop offset="1" class="hs-b"/></linearGradient>
    <linearGradient id="hs-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="metal-a"/><stop offset=".5" class="metal-b"/><stop offset="1" class="metal-c"/></linearGradient>
    <radialGradient id="hs-post" cx=".35" cy=".35" r=".7"><stop offset="0" class="metal-a"/><stop offset="1" class="metal-c"/></radialGradient></defs>`;
  const body = `M126 ${H} L126 ${H - 40} Q96 ${H - 72} 92 70 Q92 28 160 18 Q228 28 228 70 Q224 ${H - 72} 194 ${H - 40} L194 ${H} Z`;
  const pegs = posts.map(([x, y], s) => {
    const px = posX(x + (x < 160 ? -1 : 1) * PEG_OFFSET);
    const state = states[s] || 'idle';
    const style = `left:${(px / 320) * 100}%;top:${(y / H) * 100}%`;
    const attrs = `aria-label="${label(n, s, notes[s], state)}" data-string="${n - s}" data-state="${state}" style="${style}"`;
    return interactive
      ? `<button type="button" class="peg" ${attrs}>${letterOf(notes[s])}</button>`
      : `<span class="peg" role="img" ${attrs}>${letterOf(notes[s])}</span>`;
  }).join('');
  // The outline is symmetric about x = 160, so it needs no mirroring.
  return `<div class="headstock" style="aspect-ratio:320/${H}"><svg viewBox="0 0 320 ${H}" aria-hidden="true">${defs}${keys}<path class="body" d="${body}"/><path class="body-edge" d="${body}"/>${nut}${strings}${postDots}</svg><div class="pegs">${pegs}</div></div>`;
}

/**
 * Updates a mounted headstock in place (keeps keyboard focus on a peg button).
 * selected: string index chosen in manual mode, shown with aria-pressed; -1 for none.
 */
export function updateHeadstock(el, { notes, states = [], selected = -1 }) {
  const n = notes.length;
  el.querySelectorAll('.peg').forEach((peg) => {
    const s = n - Number(peg.dataset.string);
    const state = states[s] || 'idle';
    peg.dataset.state = state;
    peg.textContent = letterOf(notes[s]);
    peg.setAttribute('aria-label', label(n, s, notes[s], state));
    if (peg.tagName === 'BUTTON') peg.setAttribute('aria-pressed', String(s === selected));
  });
}
