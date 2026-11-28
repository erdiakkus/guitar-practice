// Radio groups (segmented control, root row, quality chips, meter picker).
// Markup from radioGroup(); behaviour from bindRadio(), which listens on the stable group
// element, so options can be re-rendered without losing their handlers.

/** options: [[value, label]]; cls: 'seg' | 'roots' | 'chips' */
export function radioGroup({ label, options, value, cls = 'seg', id = '' }) {
  const items = options.map(([v, text]) => {
    const on = String(v) === String(value);
    return `<button type="button" role="radio" data-value="${v}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${text}</button>`;
  }).join('');
  return `<div class="${cls}" role="radiogroup" aria-label="${label}"${id ? ` id="${id}"` : ''}>${items}</div>`;
}

/** Marks value as selected without calling onChange. */
export function setRadio(group, value) {
  for (const b of group.querySelectorAll('[role="radio"]')) {
    const on = b.dataset.value === String(value);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
}

/** Click or arrow keys select; onChange(value) runs only when the value changes. */
export function bindRadio(group, onChange) {
  const pick = (b, focus) => {
    if (!b || b.disabled) return;
    if (focus) b.focus();
    if (b.getAttribute('aria-checked') === 'true') return;
    setRadio(group, b.dataset.value);
    onChange(b.dataset.value);
  };
  group.addEventListener('click', (e) => pick(e.target.closest('[role="radio"]'), false));
  group.addEventListener('keydown', (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
    const all = [...group.querySelectorAll('[role="radio"]:not([disabled])')];
    const at = all.indexOf(document.activeElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + keys[e.key] + all.length) % all.length;
    e.preventDefault();
    pick(all[next], true);
  });
}
