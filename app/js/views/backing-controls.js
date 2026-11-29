// Backing switches shared by the song page and the path's song test: which parts play (guitar
// part, melody, bass) and whether headphones are used (without them the microphone uses echo
// cancellation so the backing is not taken for your guitar). Saved in ga_settings_v1.
import { store } from '../store.js';

const PARTS = [['guitar', 'Guitar part'], ['melody', 'Melody'], ['bass', 'Bass']];

export function backingControls() {
  const s = store.load('ga_settings_v1');
  return `<div class="backing-controls stack">
    <div class="chips" role="group" aria-label="Backing parts">${PARTS.map(([k, label]) => `<button type="button" data-part="${k}" aria-pressed="${s.backing[k]}">${label}</button>`).join('')}</div>
    <button class="switch" type="button" role="switch" data-headphones aria-checked="${s.headphones}"><span class="track"></span><span>I'm using headphones</span></button>
    <p class="xs muted" data-headphones-note></p></div>`;
}

export function bindBackingControls(el, onPart) {
  const note = () => {
    const on = store.load('ga_settings_v1').headphones;
    el.querySelector('[data-headphones-note]').textContent = on
      ? 'Best results: the microphone hears only your guitar.'
      : 'Speakers: the app cancels its own sound from the microphone. Scores may be less exact than with headphones.';
  };
  el.querySelectorAll('[data-part]').forEach((b) => b.addEventListener('click', () => {
    const s = store.load('ga_settings_v1');
    const on = b.getAttribute('aria-pressed') !== 'true';
    s.backing = { ...s.backing, [b.dataset.part]: on };
    store.save('ga_settings_v1', s);
    b.setAttribute('aria-pressed', String(on));
    if (onPart) onPart(b.dataset.part, on);
  }));
  el.querySelector('[data-headphones]').addEventListener('click', (e) => {
    const s = store.load('ga_settings_v1');
    s.headphones = e.currentTarget.getAttribute('aria-checked') !== 'true';
    store.save('ga_settings_v1', s);
    e.currentTarget.setAttribute('aria-checked', String(s.headphones));
    note();
  });
  note();
}
