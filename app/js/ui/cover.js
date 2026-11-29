// Generated cover art for songs and courses: two hues and a simple pattern picked from the id,
// so every item has its own picture without photos or other people's artwork.
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function cover(id, { size = 56, label = '' } = {}) {
  const h = hash(id);
  const a = h % 360, b = (a + 40 + (h >> 9) % 80) % 360;
  const kind = (h >> 17) % 3;
  const shapes = kind === 0
    ? [18, 30, 42].map((r, i) => `<circle cx="${(h >> (i + 3)) % 2 ? 8 : 48}" cy="48" r="${r}" fill="none" stroke="rgba(255,255,255,${0.32 - i * 0.08})" stroke-width="5"/>`).join('')
    : kind === 1
      ? [0, 1, 2, 3, 4, 5].map((i) => `<line x1="${8 + i * 8}" y1="6" x2="${8 + i * 8}" y2="50" stroke="rgba(255,255,255,${0.12 + i * 0.04})" stroke-width="${1 + i * 0.5}"/>`).join('') + `<circle cx="${20 + (h % 20)}" cy="${18 + (h >> 5) % 20}" r="6" fill="rgba(255,255,255,.75)"/>`
      : `<path d="M0 ${40 - (h % 12)} Q14 ${24 + (h >> 4) % 10} 28 36 T56 ${28 + (h >> 7) % 12} V56 H0Z" fill="rgba(255,255,255,.22)"/><path d="M0 48 Q20 38 34 46 T56 44 V56 H0Z" fill="rgba(255,255,255,.18)"/>`;
  return `<svg class="cover" viewBox="0 0 56 56" width="${size}" height="${size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    <defs><linearGradient id="g${h}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a} 62% 46%)"/><stop offset="1" stop-color="hsl(${b} 58% 30%)"/></linearGradient></defs>
    <rect width="56" height="56" rx="10" fill="url(#g${h})"/>${shapes}</svg>`;
}
