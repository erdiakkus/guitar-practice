// Screenshots the design page at phone and desktop width in both themes and
// fails on any console error. Needs playwright-core (npm i --no-save playwright-core)
// and an installed Chrome or Edge (BROWSER=msedge to use Edge).
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.js';

const OUT = join(fileURLToPath(import.meta.url), '..', '..', 'replica', 'design', 'screens');
mkdirSync(OUT, { recursive: true });

const server = await startServer(0);
const base = `http://localhost:${server.address().port}/lab/design.html`;
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' });
const errors = [];
try {
  for (const [label, width, height] of [['390', 390, 844], ['1440', 1440, 900]]) {
    for (const theme of ['dark', 'light']) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 600 ? 2 : 1 });
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`${label}/${theme}: ${m.text()}`); });
      page.on('pageerror', (e) => errors.push(`${label}/${theme}: ${e.message}`));
      await page.goto(`${base}?theme=${theme}`, { waitUntil: 'networkidle' });
      const wide = await page.evaluate(() => {
        if (document.documentElement.scrollWidth <= window.innerWidth) return null;
        // innermost elements whose right edge passes the viewport
        return [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
          .filter((el) => ![...el.children].some((c) => c.getBoundingClientRect().right > window.innerWidth + 1))
          .slice(0, 8)
          .map((el) => `${el.tagName.toLowerCase()}.${el.className.baseVal ?? el.className} (${Math.round(el.getBoundingClientRect().right)}px)`);
      });
      if (wide) errors.push(`${label}/${theme}: horizontal scroll from ${wide.join(', ')}`);
      const file = join(OUT, `design_${label}_${theme}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log('saved', file);
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('no console errors, no horizontal scroll');
