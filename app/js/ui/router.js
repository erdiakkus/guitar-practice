// Hash router. A view is { enter(el, params, query) -> optional cleanup function }.
const routes = [];
let cleanup = null;
let renderCurrent = null;

export function route(pattern, view) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ re, keys, view });
}

/** Navigates; going to the current address renders the view again (no hashchange fires). */
export function go(hash) {
  if (location.hash === `#${hash}` && renderCurrent) renderCurrent();
  else location.hash = hash;
}

export function startRouter(el, { fallback = '/tuner', onChange } = {}) {
  const render = () => {
    const raw = location.hash.replace(/^#/, '') || fallback;
    const [path, qs] = raw.split('?');
    const match = routes.map((r) => ({ r, m: r.re.exec(path) })).find((x) => x.m);
    if (!match) { location.replace(`#${fallback}`); return; }
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    el.innerHTML = '';
    el.scrollTop = 0;
    window.scrollTo(0, 0);
    const params = Object.fromEntries(match.r.keys.map((k, i) => [k, decodeURIComponent(match.m[i + 1])]));
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    cleanup = match.r.view.enter(el, params, query) || null;
    if (onChange) onChange(path);
    const h1 = el.querySelector('h1');
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  };
  renderCurrent = render;
  window.addEventListener('hashchange', render);
  render();
}
