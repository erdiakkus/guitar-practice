// Flat, drawn 3+3 headstock with six note buttons beside the posts.
// notes: six notes low to high, e.g. ['E2','A2','D3','G3','B3','E4']
// states: six values from 'idle' | 'target' | 'tuned'

// Post positions in the 320 x 360 drawing. Left column holds the three bass
// strings with the lowest at the bottom; right column the treble strings with
// the highest at the bottom.
const POSTS = [
  [118, 236], [118, 166], [118, 96],   // strings 6, 5, 4
  [202, 96], [202, 166], [202, 236],   // strings 3, 2, 1
];
const NUT_Y = 352;

// interactive: false renders the note labels as plain text (auto mode), true as buttons (manual mode).
export function renderHeadstock({ notes, states = [], mirror = false, interactive = true }) {
  const posX = (x) => (mirror ? 320 - x : x);
  const strings = POSTS.map(([x, y], s) => {
    const nutX = 135 + s * 10; // strings fan in to the nut, low E on the left
    return `<line class="string" x1="${posX(x)}" y1="${y}" x2="${posX(nutX)}" y2="${NUT_Y}"/>`;
  }).join('');
  const posts = POSTS.map(([x, y]) => `<circle class="post" cx="${posX(x)}" cy="${y}" r="9"/>`).join('');
  const body = 'M126 360 L126 320 Q96 288 92 70 Q92 28 160 18 Q228 28 228 70 Q224 288 194 320 L194 360 Z';
  const pegs = POSTS.map(([x, y], s) => {
    const side = x < 160 ? -1 : 1;
    const px = posX(x + side * 70);
    const note = notes[s];
    const letter = note.replace(/-?\d+$/, '');
    const state = states[s] || 'idle';
    const stateText = state === 'tuned' ? ', tuned' : state === 'target' ? ', target' : '';
    const style = `left:${(px / 320) * 100}%;top:${(y / 360) * 100}%`;
    const label = `String ${6 - s}, ${note}${stateText}`;
    return interactive
      ? `<button type="button" class="peg" data-string="${6 - s}" data-state="${state}" style="${style}" aria-label="${label}">${letter}</button>`
      : `<span class="peg" data-string="${6 - s}" data-state="${state}" style="${style}" role="img" aria-label="${label}">${letter}</span>`;
  }).join('');
  // The outline is symmetric about x = 160, so it needs no mirroring.
  return `<div class="headstock"><svg viewBox="0 0 320 360" aria-hidden="true"><path class="body" d="${body}"/>${strings}${posts}</svg><div class="pegs">${pegs}</div></div>`;
}

/**
 * Updates a mounted headstock in place (keeps keyboard focus on a peg button).
 * selected: string index chosen in manual mode, shown with aria-pressed; -1 for none.
 */
export function updateHeadstock(el, { notes, states = [], selected = -1 }) {
  el.querySelectorAll('.peg').forEach((peg) => {
    const s = 6 - Number(peg.dataset.string);
    const state = states[s] || 'idle';
    const stateText = state === 'tuned' ? ', tuned' : state === 'target' ? ', target' : '';
    peg.dataset.state = state;
    peg.textContent = notes[s].replace(/-?\d+$/, '');
    peg.setAttribute('aria-label', `String ${6 - s}, ${notes[s]}${stateText}`);
    if (peg.tagName === 'BUTTON') peg.setAttribute('aria-pressed', String(s === selected));
  });
}
