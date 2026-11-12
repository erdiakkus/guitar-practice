// Toasts: role="status" for info and success, role="alert" for warnings.
import { icon } from './icons.js';

const ICON = { info: 'info', success: 'check', warning: 'alert' };

export function toast(text, kind = 'info', ms = 4000) {
  const region = document.getElementById('toasts');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', kind === 'warning' ? 'alert' : 'status');
  el.innerHTML = `${icon(ICON[kind])}<span></span>`;
  el.lastElementChild.textContent = text;
  region.append(el);
  setTimeout(() => el.remove(), ms);
}
