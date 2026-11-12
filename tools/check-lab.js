// Browser check for the M0 mic lab (plan-M0.md step 6). Chrome's fake microphone
// plays fixtures/synth/48000/synth_C.wav in a loop. Checks: C strums pass, the same
// strums fail when G is expected, recording and import save WAV files through the
// dev server, no console errors. Screenshots go to replica/build-screens/M0/.
// Needs playwright-core (npm i --no-save playwright-core) and Chrome (BROWSER=msedge for Edge).
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from './serve.js';
import { decodeWav } from '../app/js/audio/wav.js';
import { ROOT, FIXTURES, wavFiles } from './fixtures.js';

const FAKE = join(FIXTURES, 'synth', '48000', 'synth_C.wav');
const IMPORT = join(FIXTURES, 'synth', '44100', 'synth_G.wav');
const SHOTS = join(ROOT, 'replica', 'build-screens', 'M0');
if (!existsSync(FAKE)) { console.error('run npm run synth first'); process.exit(1); }
mkdirSync(SHOTS, { recursive: true });

const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };

const server = await startServer(0);
const url = `http://localhost:${server.address().port}/lab/mic.html`;
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${FAKE}`, '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });

  // 1. Live detection, expected C
  await page.click('#start');
  await page.waitForFunction(() => window.__lab.ready, null, { timeout: 15000 });
  const settings = await page.evaluate(() => window.__lab.settings);
  console.log(`     mic settings: ${JSON.stringify(settings)}`);
  await page.waitForFunction(() => window.__lab.results.length >= 5, null, { timeout: 40000 });
  const asC = await page.evaluate(() => window.__lab.results.slice(0, 5));
  const passC = asC.filter((r) => r.pass).length;
  check(passC >= 4, `fake mic playing C, expected C: ${passC}/5 pass (best: ${asC.map((r) => r.best).join(', ')})`);
  await page.screenshot({ path: join(SHOTS, 'lab_desktop_expected_C.png'), fullPage: true });

  // 2. Same audio, expected G: must fail
  await page.selectOption('#target', 'G:maj');
  const before = await page.evaluate(() => window.__lab.results.length);
  await page.waitForFunction((n) => window.__lab.results.length >= n + 3, before, { timeout: 30000 });
  const asG = await page.evaluate((n) => window.__lab.results.slice(n, n + 3), before);
  check(asG.every((r) => !r.pass), `fake mic playing C, expected G: ${asG.filter((r) => !r.pass).length}/3 fail`);

  // 3. Record 3 s and save through the dev server
  await page.fill('#rec-device', 'check');
  await page.selectOption('#target', 'C:maj');
  await page.click('#rec');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { window.__lab.lastSave = null; });
  await page.click('#rec-stop');
  await page.waitForFunction(() => window.__lab.lastSave, null, { timeout: 10000 });
  const rec = await page.evaluate(() => window.__lab.lastSave);
  const recPath = join(FIXTURES, rec.name);
  const recOk = rec.ok && existsSync(recPath) && /^check_C_10x_[a-z0-9]+\.wav$/.test(rec.name);
  const recWav = recOk ? decodeWav(readFileSync(recPath)) : null;
  const recLen = recWav ? recWav.data.length / recWav.sampleRate : 0;
  check(recOk && recLen > 2.5 && recLen < 4, `recording saved as ${rec.name}, ${recLen.toFixed(2)} s at ${recWav ? recWav.sampleRate : '?'} Hz`);

  // 4. Import a file as the phone would
  await page.fill('#imp-device', 'check');
  await page.selectOption('#imp-chord', 'G:maj');
  await page.evaluate(() => { window.__lab.lastSave = null; });
  await page.setInputFiles('#imp-file', IMPORT);
  await page.waitForFunction(() => window.__lab.lastSave, null, { timeout: 20000 });
  const imp = await page.evaluate(() => window.__lab.lastSave);
  check(imp.ok && /^check_G_10x_[a-z0-9]+\.wav$/.test(imp.name) && existsSync(join(FIXTURES, imp.name)), `import saved as ${imp.name}`);

  // Phone-width screenshot
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SHOTS, 'lab_phone.png'), fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, 'no horizontal scroll at 390 px');
} finally {
  await browser.close();
  server.close();
  // remove this check's own fixture files
  for (const p of wavFiles(FIXTURES)) if (/[\\/]check_[^\\/]+\.wav$/.test(p)) rmSync(p);
}
check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
if (failures.length) process.exit(1);
console.log('lab check passed');
