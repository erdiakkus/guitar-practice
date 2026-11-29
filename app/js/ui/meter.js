// Tuner meter: an arc from -50 to +50 cents with a needle.
// renderMeter() returns markup; setMeter() updates a mounted meter.

export const IN_TUNE_CENTS = 5;  // tokens.json tuner.in-tune-cents
export const CLOSE_CENTS = 15;   // tokens.json tuner.close-cents
const CX = 160, CY = 170, R = 140, SWEEP = 60; // degrees either side of centre

export function bandFor(cents) {
  const c = Math.abs(cents);
  if (c <= IN_TUNE_CENTS) return 'in-tune';
  if (c <= CLOSE_CENTS) return 'close';
  return 'far';
}

export function angleFor(cents) {
  const c = Math.max(-50, Math.min(50, cents));
  return (c / 50) * SWEEP;
}

function polar(deg, r) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}

export function renderMeter({ label = 'Tuning' } = {}) {
  const [x1, y1] = polar(-SWEEP, R); const [x2, y2] = polar(SWEEP, R);
  const ticks = [];
  for (let c = -50; c <= 50; c += 10) {
    const major = c === 0 || Math.abs(c) === 50;
    const [a, b] = polar(angleFor(c), R - (major ? 18 : 10));
    const [d, e] = polar(angleFor(c), R);
    ticks.push(`<line class="tick" x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${d.toFixed(1)}" y2="${e.toFixed(1)}" stroke-width="${major ? 3 : 1.5}"/>`);
  }
  // Zones: close (within CLOSE_CENTS) under in tune (within IN_TUNE_CENTS), drawn on the arc
  const arc = (from, to, r) => {
    const [ax, ay] = polar(angleFor(from), r); const [bx, by] = polar(angleFor(to), r);
    return `M${ax.toFixed(1)} ${ay.toFixed(1)} A${r} ${r} 0 0 1 ${bx.toFixed(1)} ${by.toFixed(1)}`;
  };
  const zones = `<path class="zone close" d="${arc(-CLOSE_CENTS, CLOSE_CENTS, R)}" fill="none" stroke-width="10" stroke-linecap="round"/>`
    + `<path class="zone in-tune" d="${arc(-IN_TUNE_CENTS, IN_TUNE_CENTS, R)}" fill="none" stroke-width="10" stroke-linecap="round"/>`;
  // flat and sharp signs sit just below each end of the arc
  const [fx, fy0] = polar(-SWEEP, R); const [sx, sy0] = polar(SWEEP, R);
  const fy = fy0 + 32; const sy = sy0 + 32;
  return `<div class="meter" data-state="idle" role="meter" aria-label="${label}" aria-valuemin="-50" aria-valuemax="50" aria-valuenow="0" aria-valuetext="No signal">
<svg viewBox="0 0 320 190" aria-hidden="true">
<path class="track" d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke-width="10" stroke-linecap="round"/>
${zones}
${ticks.join('')}
<text class="flat" x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" text-anchor="middle">♭</text>
<text class="sharp" x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" text-anchor="middle">♯</text>
<g class="needle"><line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - R + 14}" stroke-width="4" stroke-linecap="round"/><circle class="tip" cx="${CX}" cy="${CY - R}" r="9"/><circle cx="${CX}" cy="${CY}" r="10"/><circle class="hub" cx="${CX}" cy="${CY}" r="4"/></g>
</svg></div>`;
}

/** cents: number, or null for no signal. */
export function setMeter(el, cents) {
  const needle = el.querySelector('.needle');
  if (cents == null) {
    el.dataset.state = 'idle';
    delete el.dataset.band;
    needle.style.transform = 'rotate(0deg)';
    el.setAttribute('aria-valuenow', '0');
    el.setAttribute('aria-valuetext', 'No signal');
    return;
  }
  const c = Math.round(cents);
  el.dataset.state = 'live';
  el.dataset.band = bandFor(c);
  needle.style.transform = `rotate(${angleFor(c)}deg)`;
  el.setAttribute('aria-valuenow', String(c));
  el.setAttribute('aria-valuetext', c === 0 ? 'In tune' : `${Math.abs(c)} cents ${c < 0 ? 'flat' : 'sharp'}`);
}
