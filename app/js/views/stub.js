// Placeholder for screens that arrive in a later milestone.
import { icon } from '../ui/icons.js';

export function stubView(title, iconName, text) {
  return {
    enter(el) {
      el.innerHTML = `<div class="content screen"><header class="topbar"><h1>${title}</h1></header>
        <div class="stub">${icon(iconName)}<p>${text}</p></div></div>`;
    },
  };
}
