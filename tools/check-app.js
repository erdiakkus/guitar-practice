// Browser check for the app (plan-M1.md acceptance 9, plan-M2.md acceptance 6, plan-M3.md acceptance 7, plan-M4.md acceptance 10, plan-M5.md acceptance 10, plan-M6.md acceptance 8). Chrome's fake microphone plays
// a plucked A2 every second. Checks the tuner, a full practice run, offline reload,
// console errors and layout; screenshots go to replica/build-screens/M6/.
// Needs playwright-core (npm i --no-save playwright-core) and Chrome (BROWSER=msedge for Edge).
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startServer } from './serve.js';
import { encodeWav } from '../app/js/audio/wav.js';
import { pluck } from '../app/js/synth/pluck.js';
import { noteToHz } from '../app/js/dsp/notes.js';
import { ROOT } from './fixtures.js';

const SHOTS = join(ROOT, 'replica', 'build-screens', 'M6');
mkdirSync(SHOTS, { recursive: true });

// Fake mic audio: A2 plucked once a second for 12 s
const sr = 48000;
const audio = new Float32Array(sr * 12);
for (let s = 0; s < 12; s++) {
  const p = pluck(noteToHz('A2'), sr, 1, { seed: s + 1 });
  for (let i = 0; i < p.length; i++) audio[s * sr + i] += 0.5 * p[i];
}
const FAKE = join(tmpdir(), 'guitar-app-check-A2.wav');
writeFileSync(FAKE, encodeWav(audio, sr));

const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };

const server = await startServer(0);
const base = `http://localhost:${server.address().port}/app/`;
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${FAKE}`, '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const noScroll = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), `no horizontal scroll: ${where}`);

  // Shell and tuner
  await page.goto(base, { waitUntil: 'networkidle' });
  check(JSON.stringify(await page.locator('#tabs a').evaluateAll((a) => a.map((x) => x.dataset.tab))) === '["tuner","songs","learn","tools","progress"]', 'tab bar: Tune, Songs, Learn, Tools, Progress');
  check(await page.locator('#tabs a[aria-current="page"]').getAttribute('data-tab') === 'tuner', 'tuner is the start screen');
  await page.screenshot({ path: join(SHOTS, 'S02_mic_prompt_phone_dark.png') });
  await page.click('[data-action="mic"]');
  await page.waitForFunction(() => /String 5/.test(document.querySelector('#t-detail')?.textContent || ''), null, { timeout: 15000 });
  check((await page.textContent('#t-note')) === 'A', 'tuner shows A for a plucked A2, string 5');
  await page.waitForSelector('.peg[data-string="5"][data-state="tuned"]', { timeout: 10000 });
  check(true, 'string 5 marked tuned after holding in tune');
  const head = await page.evaluate(() => {
    const h = document.querySelector('.headstock').getBoundingClientRect();
    const pegs = [...document.querySelectorAll('.headstock .peg')].map((p) => p.getBoundingClientRect());
    const overlap = pegs.some((a, i) => pegs.some((b, j) => i < j && Math.abs(a.x - b.x) < 20 && Math.abs(a.y - b.y) < 20));
    return { width: Math.round(h.width), visible: pegs.filter((r) => r.width > 0).length, overlap };
  });
  check(head.width >= 240 && head.visible === 6 && !head.overlap, `headstock ${head.width} px wide with ${head.visible} separate pegs`);
  const pegsBottom = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.headstock .peg')].map((p) => p.getBoundingClientRect().bottom)));
  const tabsTop = await page.evaluate(() => document.getElementById('tabs').getBoundingClientRect().top);
  check(pegsBottom <= tabsTop, `all six pegs visible above the tab bar on a 390 x 844 phone (${Math.round(pegsBottom)} <= ${Math.round(tabsTop)})`);
  await page.screenshot({ path: join(SHOTS, 'S03_tuner_phone_dark.png') });
  await noScroll('tuner');

  // S04 manual mode: pegs become buttons; the chosen string is the only target
  await page.click('#t-mode [data-value="manual"]');
  await page.waitForSelector('#t-head button.peg');
  check(await page.locator('#t-head button.peg').count() === 6, 'manual mode: six peg buttons');
  await page.click('#t-head button.peg[data-string="5"]');
  check(await page.getAttribute('#t-head button.peg[data-string="5"]', 'aria-pressed') === 'true', 'manual mode: string 5 selected');
  await page.waitForSelector('.peg[data-string="5"][data-state="tuned"]', { timeout: 10000 });
  check(true, 'manual mode: A2 tunes string 5');
  await page.focus('#t-head button.peg[data-string="6"]');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /String 6, \d+ cents sharp/.test(document.querySelector('#t-detail')?.textContent || ''), null, { timeout: 10000 });
  check(/Far too high/.test(await page.textContent('#t-hint')), `manual mode: A2 against string 6 reads far too high (${await page.textContent('#t-detail')})`);
  check(await page.evaluate(() => document.activeElement?.dataset?.string) === '6', 'manual mode: focus stays on the peg while the tuner updates');
  await page.screenshot({ path: join(SHOTS, 'S04_tuner_manual_phone_dark.png') });

  // S05 tuning sheet
  await page.click('#t-tuning');
  await page.waitForSelector('#tuning-sheet[open]');
  check(await page.locator('#tuning-sheet [data-tuning]').count() === 16, 'tuning sheet lists 16 tunings');
  await page.screenshot({ path: join(SHOTS, 'S05_tunings_phone_dark.png') });
  await page.click('#tuning-sheet [data-tuning="drop-d"]');
  check(!(await page.locator('#tuning-sheet[open]').count()), 'sheet closes after choosing');
  check(/Drop D/.test(await page.textContent('#t-tuning')) && (await page.textContent('.peg[data-string="6"]')) === 'D', 'Drop D shown on the button and on string 6');
  await page.reload({ waitUntil: 'networkidle' });
  check(/Drop D/.test(await page.textContent('#t-tuning')) && await page.getAttribute('#t-mode [data-value="manual"]', 'aria-checked') === 'true', 'tuning and mode kept after a reload');
  await page.click('#t-tuning');
  await page.click('#tuning-sheet [data-tuning="standard"]');
  await page.click('#t-mode [data-value="auto"]');
  await noScroll('tuner manual');

  // M3 tuner: reference tone in manual mode
  await page.click('#t-mode [data-value="manual"]');
  await page.click('[data-action="mic"]');
  await page.click('#t-head button.peg[data-string="6"]');
  check((await page.textContent('#t-tone')).trim() === 'Play E2', 'manual mode: reference tone button names the chosen string');
  await page.click('#t-tone');
  check(true, 'reference tone plays (errors would be caught below)');

  // S06 chromatic
  await page.click('#t-mode [data-value="chromatic"]');
  await page.waitForFunction(() => /Hz/.test(document.querySelector('#t-detail')?.textContent || ''), null, { timeout: 10000 });
  check((await page.textContent('#t-note')) === 'A' && (await page.textContent('#t-oct')) === '2' && !(await page.locator('#t-head').count()), `chromatic: A2 with cents and Hz, no headstock (${await page.textContent('#t-detail')})`);
  check(await page.locator('#t-tuning').isHidden(), 'chromatic: tuning button hidden');
  const chromHint = await page.textContent('#t-hint'), chromDetail = await page.textContent('#t-detail');
  check(!/in tune/.test(chromDetail) || chromHint === 'In tune.', `chromatic: hint agrees with the reading (${chromDetail} / ${chromHint})`);
  await page.screenshot({ path: join(SHOTS, 'S06_chromatic_phone_dark.png') });
  await noScroll('chromatic');

  // A4 from settings: A2 = 110 Hz against A4 = 446 is 23 cents flat
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ga_settings_v1')); s.a4Hz = 446; s.tuner.mode = 'auto'; localStorage.setItem('ga_settings_v1', JSON.stringify(s)); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('[data-action="mic"]');
  await page.waitForFunction(() => /String 5, \d+ cents/.test(document.querySelector('#t-detail')?.textContent || ''), null, { timeout: 10000 });
  const a4text = await page.textContent('#t-detail');
  check(/String 5, 2[2-4] cents flat/.test(a4text), `A4 = 446 Hz moves the target: A2 reads ${a4text}`);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ga_settings_v1')); s.a4Hz = 440; localStorage.setItem('ga_settings_v1', JSON.stringify(s)); });

  // S05 custom tuning editor
  await page.click('#t-tuning');
  await page.click('#tuning-sheet [data-new]');
  check(await page.evaluate(() => document.activeElement?.id) === 'ct-name', 'editor opens with the name field focused');
  await page.click('#ct-form [type="submit"]');
  check((await page.textContent('#ct-name-err')) === 'Give the tuning a name.' && await page.getAttribute('#ct-name', 'aria-invalid') === 'true', 'empty name refused');
  await page.fill('#ct-name', 'drop d');
  await page.click('#ct-form [type="submit"]');
  check(/already exists/.test(await page.textContent('#ct-name-err')), 'duplicate name refused');
  await page.screenshot({ path: join(SHOTS, 'S05_custom_editor_phone_dark.png') });
  await page.fill('#ct-name', 'My open D');
  await page.selectOption('[data-s="5"]', 'D4');
  await page.selectOption('[data-s="0"]', 'D2');
  await page.click('#ct-form [type="submit"]');
  check(!(await page.locator('#tuning-sheet[open]').count()) && /My open D/.test(await page.textContent('#t-tuning')), 'custom tuning saved and chosen');
  check((await page.textContent('.peg[data-string="1"]')) === 'D' && (await page.textContent('.peg[data-string="6"]')) === 'D', 'headstock shows the custom notes');
  await page.reload({ waitUntil: 'networkidle' });
  check(/My open D/.test(await page.textContent('#t-tuning')), 'custom tuning kept after a reload');
  await page.click('#t-tuning');
  check(await page.locator('#tuning-sheet [data-tuning^="custom-"]').count() === 1, 'custom group lists it');
  await page.click('#tuning-sheet [data-delete]');
  check(/Standard/.test(await page.textContent('#t-tuning')) && JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1'))).customTunings.length === 0, 'delete removes it and returns to standard');

  // Tune by ear, no microphone
  await page.click('[data-action="ear"]');
  await page.waitForSelector('#t-head button.peg');
  check((await page.textContent('#tuner-body h2')) === 'Tune by ear' && await page.locator('#t-mode-wrap').isHidden(), 'tune by ear: pegs, mode control hidden');
  await page.click('#t-head button.peg[data-string="2"]');
  check(await page.getAttribute('#t-head button.peg[data-string="2"]', 'aria-pressed') === 'true', 'tune by ear: tapped string selected and played');
  await page.screenshot({ path: join(SHOTS, 'S04_tune_by_ear_phone_dark.png') });
  await noScroll('tune by ear');
  await page.click('#t-use-mic');
  check(await page.locator('[data-action="mic"]').count() === 1, 'back to the microphone card');

  // M4 instruments
  await page.click('#t-tuning');
  check(await page.locator('#ts-instrument [role="radio"]').count() === 6, 'tuning sheet offers six instruments');
  await page.click('#ts-instrument [data-value="bass4"]');
  check(await page.locator('#tuning-sheet [data-tuning]').count() === 2 && !(await page.locator('#tuning-sheet [data-new]').count()), 'bass: two presets, no custom tunings');
  await page.click('#tuning-sheet [data-tuning="b4-standard"]');
  check(/Bass: Standard/.test(await page.textContent('#t-tuning')), 'bass chosen');
  await page.click('[data-action="ear"]');
  check(await page.locator('#t-head button.peg').count() === 4 && await page.getAttribute('#t-head .peg[data-string="4"]', 'aria-label') === 'String 4, E1', 'bass headstock: four pegs, string 4 is E1');
  await page.click('#t-use-mic');
  await page.click('#t-tuning');
  await page.click('#ts-instrument [data-value="guitar12"]');
  await page.click('#tuning-sheet [data-tuning="g12-standard"]');
  await page.click('[data-action="mic"]');
  await page.waitForFunction(() => /String 10,/.test(document.querySelector('#t-detail')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  check(await page.locator('#t-head .peg').count() === 12 && /String 10,/.test(await page.textContent('#t-detail')), `12-string: twelve pegs, A2 read as string 10 (${await page.textContent('#t-detail')})`);
  const hintNow = await page.textContent('#t-hint'), detailNow = await page.textContent('#t-detail');
  check(!/in tune/.test(detailNow) || /^In tune/.test(hintNow), `hint agrees with the reading (${detailNow} / ${hintNow})`);
  const pegGap = await page.evaluate(() => { const r = [...document.querySelectorAll('#t-head .peg')].map((p) => p.getBoundingClientRect()); return Math.min(...r.flatMap((a, i) => r.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))); });
  check(pegGap >= 44, `12-string pegs do not overlap (closest ${Math.round(pegGap)} px)`);
  await page.screenshot({ path: join(SHOTS, 'S03_tuner_12string_phone_dark.png'), fullPage: true });
  await noScroll('12-string');
  await page.click('#t-tuning');
  await page.click('#ts-instrument [data-value="ukulele"]');
  await page.screenshot({ path: join(SHOTS, 'S05_instruments_phone_dark.png') });
  await page.click('#tuning-sheet [data-tuning="uke-standard"]');
  check(await page.locator('#t-head .peg').count() === 4 && /Ukulele/.test(await page.textContent('#t-tuning')), 'ukulele: four pegs');
  await page.click('#t-tuning');
  await page.click('#ts-instrument [data-value="guitar6"]');
  await page.click('#tuning-sheet [data-tuning="standard"]');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1'))).tuner.instrumentId === 'guitar6', 'back to guitar, instrument saved');
  await page.click('#t-stop');

  // S07 metronome
  // Tools hub: every tool listed; its links open the right screens
  await page.click('#tabs a[data-tab="tools"]');
  await page.waitForSelector('.tool-row');
  check(await page.locator('.tool-row').count() === 11, 'tools hub lists eleven tools in four groups');
  const tabRows = await page.evaluate(() => new Set([...document.querySelectorAll('#tabs a')].map((a) => Math.round(a.getBoundingClientRect().top))).size);
  check(tabRows === 1, `all five tabs in one row on a phone (${tabRows} rows)`);
  await page.screenshot({ path: join(SHOTS, 'S01_tools_hub_phone_dark.png'), fullPage: true });
  await noScroll('tools hub');
  await page.click('a.tool-row[href="#/tuner?mode=chromatic"]');
  await page.waitForSelector('#t-mode');
  check(await page.getAttribute('#t-mode [data-value="chromatic"]', 'aria-checked') === 'true', 'Chromatic tuner link starts the tuner in chromatic mode');
  await page.click('#t-mode [data-value="auto"]');
  await page.click('#tabs a[data-tab="tools"]');
  await page.click('a.tool-row[href="#/tuner?sheet=1"]');
  await page.waitForSelector('#tuning-sheet[open]', { timeout: 5000 }).catch(() => {});
  check(await page.locator('#tuning-sheet[open]').count() === 1, 'Alternate tunings link opens the tuning list');
  await page.keyboard.press('Escape');
  await page.click('#tabs a[data-tab="tools"]');
  await page.click('a.tool-row[href="#/metronome"]');
  check(await page.getAttribute('#tabs a[data-tab="tools"]', 'aria-current') === 'page', 'metronome lights the Tools tab');
  await page.waitForSelector('#m-bpm');
  check(await page.inputValue('#m-bpm') === '100', 'metronome starts at 100 BPM');
  await page.fill('#m-bpm', '250'); await page.press('#m-bpm', 'Enter');
  check(await page.inputValue('#m-slider') === '250', 'typed tempo moves the slider');
  await page.fill('#m-bpm', '999'); await page.press('#m-bpm', 'Enter');
  check(await page.inputValue('#m-bpm') === '300' && await page.locator('[data-step="1"]').isDisabled(), 'typed 999 is clamped to 300 and plus is disabled');
  await page.fill('#m-bpm', 'abc');
  check(await page.getAttribute('#m-bpm', 'aria-invalid') === 'true', 'letters are marked invalid');
  await page.focus('#m-slider');
  check(await page.inputValue('#m-bpm') === '300' && !(await page.getAttribute('#m-bpm', 'aria-invalid')), 'invalid value restored on blur');
  await page.keyboard.press('Home');
  check(await page.inputValue('#m-bpm') === '20' && await page.locator('[data-step="-1"]').isDisabled(), 'slider Home key reaches 20 BPM; minus disabled');
  for (let i = 0; i < 3; i++) await page.click('[data-step="1"]');
  check(await page.inputValue('#m-bpm') === '23', 'plus steps by one');
  for (let i = 0; i < 4; i++) { await page.click('#m-tap'); if (i < 3) await page.waitForTimeout(500); }
  const tapped = Number(await page.inputValue('#m-bpm'));
  check(tapped >= 105 && tapped <= 122, `four taps 500 ms apart give about 120 BPM (${tapped})`);
  await page.click('#m-meter [data-value="3/4"]');
  check(await page.locator('#m-beats [data-beat]').count() === 3, '3/4 shows three beats');
  await page.click('#m-beats [data-beat="0"]');
  check(await page.getAttribute('#m-beats [data-beat="0"]', 'data-level') === 'normal', 'beat 1 cycles accent to normal');
  await page.click('#m-beats [data-beat="0"]'); await page.click('#m-beats [data-beat="0"]');
  check(await page.getAttribute('#m-beats [data-beat="0"]', 'data-level') === 'accent', 'beat 1 cycles normal, mute, back to accent');
  await page.click('#m-beats [data-beat="1"]');
  check(await page.getAttribute('#m-beats [data-beat="1"]', 'data-level') === 'mute' && /Beat 2, muted/.test(await page.getAttribute('#m-beats [data-beat="1"]', 'aria-label')), 'beat 2 muted and labelled');
  await page.fill('#m-bpm', '120'); await page.press('#m-bpm', 'Enter');
  await page.click('#m-start');
  const lit = await page.evaluate(() => new Promise((resolve) => {
    const seen = []; const t = setInterval(() => { const n = document.querySelector('#m-beats .now'); if (n && seen[seen.length - 1] !== n.dataset.beat) seen.push(n.dataset.beat); }, 15);
    setTimeout(() => { clearInterval(t); resolve(seen); }, 2600);
  }));
  check(lit.length >= 4 && lit.slice(0, 4).every((b, i) => Number(b) === (Number(lit[0]) + i) % 3), `beats light in order while playing (${lit.join(' ')})`);
  check(/Stop/.test(await page.textContent('#m-start')), 'start button turns into stop');
  await page.screenshot({ path: join(SHOTS, 'S07_metronome_playing_phone_dark.png') });
  await noScroll('metronome');
  await page.reload({ waitUntil: 'networkidle' });
  check(await page.inputValue('#m-bpm') === '120' && await page.locator('#m-beats [data-beat]').count() === 3 && await page.getAttribute('#m-beats [data-beat="1"]', 'data-level') === 'mute', 'tempo, meter and accents kept after a reload');
  check(!(await page.locator('#m-beats .now').count()), 'reload stops the metronome');

  // M3 metronome: subdivisions, swing, sound, volume, count-in, training. Click times are read
  // from the audio clock by recording every scheduled source start.
  await page.evaluate(() => { localStorage.setItem('ga_metronome_v1', JSON.stringify({ v: 1, bpm: 120, meter: { beats: 4, unit: 4 }, accents: ['accent', 'normal', 'normal', 'normal'] })); });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => {
    window.__starts = [];
    // Buffer sources (the wood sound) have their own start, so wrap both.
    for (const proto of [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype]) {
      const orig = proto.start;
      proto.start = function (t, ...rest) { window.__starts.push(t || 0); return orig.call(this, t, ...rest); };
    }
  });
  const gaps = async (ms) => {
    await page.evaluate(() => { window.__starts = []; });
    await page.click('#m-start'); await page.waitForTimeout(ms); await page.click('#m-start');
    const t = await page.evaluate(() => window.__starts.slice());
    return t.slice(1).map((x, i) => +(x - t[i]).toFixed(3));
  };
  const near = (a, b) => Math.abs(a - b) < 0.002;
  await page.click('#m-sub [data-value="eighth"]');
  let g = await gaps(1300);
  check(g.length >= 4 && g.every((x) => near(x, 0.25)), `eighths at 120 BPM: clicks 0.25 s apart (${g.slice(0, 6).join(' ')})`);
  await page.click('#m-sub [data-value="swing"]');
  g = await gaps(1300);
  check(g.length >= 4 && g.every((x, i) => near(x, i % 2 ? 1 / 6 : 1 / 3)), `swing: long-short pairs (${g.slice(0, 6).join(' ')})`);
  await page.click('#m-sub [data-value="quarter"]');
  await page.click('#m-sound [data-value="wood"]');
  await page.fill('#m-volume', '30');
  await page.dispatchEvent('#m-volume', 'input');
  const met = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_metronome_v1')));
  check(met.sound === 'wood' && met.volume === 30 && met.subdivision === 'quarter', 'sound, volume and subdivision saved');

  // Each click sound rendered offline: audible, and not far louder or quieter than the plain click
  const peaks = await page.evaluate(async () => {
    const { scheduleClick } = await import('./js/audio/click.js');
    const out = {};
    for (const sound of ['click', 'wood', 'beep', 'soft']) {
      for (const level of ['accent', 'normal', 'sub']) {
        const ctx = new OfflineAudioContext(1, 48000 * 0.3, 48000);
        scheduleClick(ctx, 0.01, { sound, level, volume: 0.6 });
        const d = (await ctx.startRendering()).getChannelData(0);
        out[`${sound}-${level}`] = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      }
    }
    return out;
  });
  const ref = peaks['click-normal'];
  const odd = Object.entries(peaks).filter(([k, v]) => !(v > 0.05 && v / ref > (k.endsWith('sub') ? 0.2 : 0.35) && v / ref < 2.5));
  check(odd.length === 0, `click sounds within range of the plain click (${Object.entries(peaks).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')})`);

  // S08: count-in 1 bar, stop after 4 bars, at 240 BPM (one bar = 1 s)
  await page.fill('#m-bpm', '240'); await page.press('#m-bpm', 'Enter');
  await page.click('#m-more');
  await page.waitForSelector('#m-sheet[open]');
  await page.click('#m-countin [data-value="1"]');
  await page.click('[data-field="stopAfterBars"] [data-d="1"]');
  check((await page.textContent('[data-field="stopAfterBars"] [data-v]')) === '4', 'stop after 4 bars set in the sheet');
  await page.screenshot({ path: join(SHOTS, 'S08_training_sheet_phone_dark.png') });
  await page.click('#m-sheet [data-close]');
  check(/\(on\)/.test(await page.textContent('#m-more')), 'More button shows training is on');
  await page.evaluate(() => { window.__starts = []; });
  await page.click('#m-start');
  await page.waitForTimeout(500);
  const countInText = await page.textContent('#m-status');
  await page.waitForFunction(() => /Start/.test(document.getElementById('m-start').textContent), null, { timeout: 8000 }).catch(() => {});
  const ended = /Start/.test(await page.textContent('#m-start'));
  const n = await page.evaluate(() => window.__starts.length);
  check(/Count-in/.test(countInText), `count-in shown (${countInText})`);
  check(ended && n === 20, `stops by itself after count-in plus 4 bars (${n} clicks, expected 20)`);

  // Silent bars (play 1, mute 1) and ramp (+20 BPM every bar up to 280)
  await page.click('#m-more');
  await page.click('#m-train-reset');
  await page.click('[data-field="playBars"] [data-d="1"]');
  await page.click('[data-field="muteBars"] [data-d="1"]');
  await page.click('#m-sheet [data-close]');
  g = await gaps(3300);
  check(g.some((x) => x > 1) && g.filter((x) => near(x, 0.25)).length >= 4, `silent bars leave a one-bar gap (${g.join(' ')})`);
  await page.click('#m-more');
  await page.click('#m-train-reset');
  for (let i = 0; i < 20; i++) await page.click('[data-field="rampBpm"] [data-d="1"]');
  await page.click('[data-field="rampEveryBars"] [data-d="-1"]'); await page.click('[data-field="rampEveryBars"] [data-d="-1"]'); await page.click('[data-field="rampEveryBars"] [data-d="-1"]');
  for (let i = 0; i < 4; i++) await page.click('[data-field="maxBpm"] [data-d="-1"]');
  const tr = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_metronome_v1')).training);
  check(tr.rampBpm === 20 && tr.rampEveryBars === 1 && tr.maxBpm === 280, `ramp set: +${tr.rampBpm} every ${tr.rampEveryBars} bar up to ${tr.maxBpm}`);
  await page.click('#m-sheet [data-close]');
  await page.evaluate(() => { window.__starts = []; });
  await page.click('#m-start'); await page.waitForTimeout(3200);
  const rampStatus = await page.textContent('#m-status');
  await page.click('#m-start');
  const rt = await page.evaluate(() => window.__starts.slice());
  const rg = rt.slice(1).map((x, i) => +(x - rt[i]).toFixed(4));
  check(near(rg[0], 0.25) && near(rg[4], 60 / 260) && near(rg[8], 60 / 280) && near(rg[rg.length - 1], 60 / 280), `ramp: 240, 260, then held at 280 BPM (${rg.join(' ')})`);
  check(/280 BPM/.test(rampStatus), `status shows the ramped tempo (${rampStatus})`);
  await page.click('#m-more'); await page.click('#m-train-reset'); await page.click('#m-sheet [data-close]');
  await page.screenshot({ path: join(SHOTS, 'S07_metronome_phone_dark.png'), fullPage: true });
  const startBox = await page.evaluate(() => { const r = document.getElementById('m-start').getBoundingClientRect(); return { bottom: r.bottom, tabs: document.getElementById('tabs').getBoundingClientRect().top }; });
  check(startBox.bottom <= startBox.tabs, `Start stays reachable above the tab bar (${Math.round(startBox.bottom)} <= ${Math.round(startBox.tabs)})`);
  await noScroll('metronome M3');

  // S09 and S10 chords
  await page.click('#tabs a[data-tab="tools"]');
  await page.click('a.tool-row[href="#/chords"]');
  await page.waitForSelector('#c-diagram svg');
  check((await page.textContent('#c-name')) === 'C' && /C: x 3 2 0 1 0/.test(await page.getAttribute('#c-diagram svg', 'aria-label')), 'chords open on C major, open shape');
  check(await page.locator('#c-root [role="radio"]').count() === 12 && await page.locator('#c-quality [role="radio"]').count() === 17, '12 roots and 17 chord types (204 chords)');
  await page.click('#c-root [data-value="F#"]');
  await page.click('#c-quality [data-value="m7"]');
  check((await page.textContent('#c-name')) === 'F#m7' && page.url().endsWith('#/chords/F%23/m7'), `F#m7 shown and in the address (${page.url().split('#')[1]})`);
  await page.focus('#c-root [data-value="F#"]');
  await page.keyboard.press('ArrowRight');
  check((await page.textContent('#c-name')) === 'Gm7' && await page.evaluate(() => document.activeElement?.dataset?.value) === 'G', 'arrow key moves the root to G and keeps focus');
  check(await page.locator('#c-prev').isDisabled(), 'previous voicing disabled on the first');
  const first = await page.getAttribute('#c-diagram svg', 'aria-label');
  await page.click('#c-next');
  check((await page.getAttribute('#c-diagram svg', 'aria-label')) !== first && /2 of/.test(await page.textContent('#c-pos')), `voicing pager shows another shape (${await page.textContent('#c-pos')})`);
  await page.click('#c-play');
  check(!!(await page.getAttribute('#view', 'data-played')), 'Play strums the voicing');
  const sweep = await page.evaluate(() => {
    const bad = [];
    for (const r of document.querySelectorAll('#c-root [role="radio"]')) {
      r.click();
      for (const q of document.querySelectorAll('#c-quality [role="radio"]')) {
        q.click();
        const svg = document.querySelector('#c-diagram svg');
        if (!svg || !/\d of \d/.test(document.querySelector('#c-pos').textContent)) bad.push(`${r.dataset.value}:${q.dataset.value}`);
      }
    }
    return bad;
  });
  check(sweep.length === 0, `every root and chord type shows a diagram${sweep.length ? `: missing ${sweep.join(' ')}` : ''}`);
  await page.goto(`${base}#/chords/Bb/9`, { waitUntil: 'networkidle' });
  check((await page.textContent('#c-name')) === 'Bb9' && await page.getAttribute('#c-root [data-value="Bb"]', 'aria-checked') === 'true', 'a chord address opens that chord');
  await page.goto(`${base}#/chords/F/maj`, { waitUntil: 'networkidle' });
  const playBottom = await page.evaluate(() => document.getElementById('c-play').getBoundingClientRect().bottom);
  const tabsTopC = await page.evaluate(() => document.getElementById('tabs').getBoundingClientRect().top);
  check(playBottom <= tabsTopC, `diagram and Play visible above the tab bar on a 390 x 844 phone (${Math.round(playBottom)} <= ${Math.round(tabsTopC)})`);
  await page.screenshot({ path: join(SHOTS, 'S09_S10_chords_phone_dark.png') });
  await noScroll('chords');

  // S11 chord quiz. Open minor shapes differ by muted strings: Em 0, Am 1, Dm 2.
  await page.click('a[href="#/chords/quiz"]');
  await page.waitForSelector('#q-sets');
  check((await page.textContent('h1')) === 'Chord quiz' && await page.locator('#q-sets [data-set]').count() === 8, 'quiz opens with 8 chord sets');
  await page.click('#q-sets [data-set="open-minor"]');
  await page.screenshot({ path: join(SHOTS, 'S11_quiz_intro_phone_dark.png') });
  await page.click('#q-start');
  const byMuted = { 0: 'E:m', 1: 'A:m', 2: 'D:m' };
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector('.quiz-card .chord-big svg');
    const muted = await page.locator('.quiz-card [data-mark="x"]').count();
    const chord = byMuted[muted];
    seen.push(chord);
    check(await page.locator('.answer').count() === 3 && await page.locator(`.answer[data-answer="${chord}"]`).count() === 1, `question ${i + 1}: three answers including the shown chord (${chord})`);
    await page.click(`.answer[data-answer="${chord}"]`);
    check(await page.locator('.answer.correct').count() === 1 && !(await page.locator('.answer.wrong').count()) && /^Correct/.test(await page.textContent('#q-feedback')), `question ${i + 1}: right answer marked correct`);
    check(await page.evaluate(() => document.activeElement?.id) === 'q-next', 'focus moves to Next');
    if (i === 2) await page.screenshot({ path: join(SHOTS, 'S11_quiz_answered_phone_dark.png') });
    await page.click('#q-next');
  }
  check(seen.every((c, i) => i === 0 || c !== seen[i - 1]), `no chord twice in a row (${seen.join(' ')})`);
  check((await page.textContent('#q-streak')) === '3' && JSON.parse(await page.evaluate(() => localStorage.getItem('ga_quiz_v1'))).bestStreak.shape === 3, 'streak 3 and best streak saved');
  const now = byMuted[await page.locator('.quiz-card [data-mark="x"]').count()];
  await page.click(`.answer:not([data-answer="${now}"])`);
  check(await page.locator('.answer.wrong').count() === 1 && await page.locator(`.answer.correct[data-answer="${now}"]`).count() === 1 && /^Not quite/.test(await page.textContent('#q-feedback')), 'wrong answer marked, right one shown');
  check((await page.textContent('#q-score')) === '3 of 4' && (await page.textContent('#q-streak')) === '0', 'score 3 of 4, streak back to 0');
  await noScroll('quiz');
  await page.click('#q-finish');
  await page.click('#q-mode [data-value="ear"]');
  await page.click('#q-start');
  await page.waitForSelector('#q-play');
  check(!!(await page.getAttribute('#view', 'data-played')) && !(await page.locator('.quiz-card svg.chord').count()), 'by ear: chord plays, no diagram shown');
  await page.screenshot({ path: join(SHOTS, 'S11_quiz_ear_phone_dark.png') });
  const qdoc = JSON.parse(await page.evaluate(() => localStorage.getItem('ga_quiz_v1')));
  check(qdoc.mode === 'ear' && qdoc.chordSet === 'open-minor', 'quiz mode and chord set kept');

  // M4 chords: search, fretboard view, arpeggio
  await page.goto(`${base}#/chords/C/maj`, { waitUntil: 'networkidle' });
  await page.fill('#c-find', 'F#m7'); await page.press('#c-find', 'Enter');
  check((await page.textContent('#c-name')) === 'F#m7' && await page.getAttribute('#c-root [data-value="F#"]', 'aria-checked') === 'true' && await page.getAttribute('#c-quality [data-value="m7"]', 'aria-checked') === 'true', 'search "F#m7" opens F#m7 and moves the picker');
  await page.fill('#c-find', 'bbmaj7'); await page.press('#c-find', 'Enter');
  check((await page.textContent('#c-name')) === 'Bbmaj7', 'search "bbmaj7" opens Bbmaj7');
  await page.fill('#c-find', 'H7'); await page.press('#c-find', 'Enter');
  check((await page.textContent('#c-name')) === 'Bbmaj7' && /No chord called "H7"/.test(await page.textContent('#c-find-msg')) && await page.getAttribute('#c-find', 'aria-invalid') === 'true', 'unknown name: message, chord unchanged');
  await page.fill('#c-find', 'Db'); await page.press('#c-find', 'Enter');
  check((await page.textContent('#c-name')) === 'C#' && (await page.textContent('#c-find-msg')) === '', 'search "Db" opens C# (the root row spelling) and clears the message');
  await page.click('#c-view [data-value="fretboard"]');
  check(await page.locator('#c-diagram svg.fretboard').count() === 1 && /on the fretboard/.test(await page.getAttribute('#c-diagram svg', 'aria-label')), 'fretboard view shows the voicing on the neck');
  await page.click('#c-next');
  check(await page.locator('#c-diagram svg.fretboard').count() === 1, 'fretboard view stays while paging voicings');
  const shapeInView = await page.evaluate(() => {
    const box = document.getElementById('c-diagram'), b = box.getBoundingClientRect();
    return [...box.querySelectorAll('.dot')].every((d) => { const r = d.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1; });
  });
  check(shapeInView, 'the neck scrolls so the whole shape is in view on a phone');
  await page.click('#c-arp');
  check(/:arp@/.test(await page.getAttribute('#view', 'data-played')), 'Arpeggio plays the voicing string by string');
  await page.screenshot({ path: join(SHOTS, 'S10_fretboard_phone_dark.png') });
  await noScroll('fretboard view');
  await page.reload({ waitUntil: 'networkidle' });
  check(await page.locator('#c-diagram svg.fretboard').count() === 1, 'fretboard view kept after a reload');
  await page.click('#c-view [data-value="diagram"]');

  // Quiz countdown: let one question run out
  await page.goto(`${base}#/chords/quiz`, { waitUntil: 'networkidle' });
  await page.click('#q-timer');
  await page.click('#q-mode [data-value="shape"]');
  await page.click('#q-start');
  await page.waitForSelector('.countdown');
  await page.waitForSelector('.countdown.low', { timeout: 20000 });
  check(true, 'countdown turns to warning in the last seconds');
  await page.screenshot({ path: join(SHOTS, 'S11_quiz_timer_phone_dark.png') });
  await page.waitForFunction(() => /Time is up/.test(document.getElementById('q-feedback')?.textContent || ''), null, { timeout: 8000 });
  check((await page.textContent('#q-score')) === '0 of 1' && await page.locator('.answer.correct').count() === 1 && await page.locator('.answer[disabled]').count() === await page.locator('.answer').count(), 'time out counts as wrong and shows the answer');
  await page.click('#q-finish');
  await page.click('#q-timer');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_quiz_v1'))).timer === false, 'timer switch saved');

  // Practice list
  await page.click('#tabs a[data-tab="tools"]');
  await page.click('a.tool-row[href="#/practice"]');
  await page.waitForSelector('[data-ex="g-c"]');
  for (let i = 0; i < 12; i++) await page.click('[data-ex="g-c"] [data-step="5"]');
  check((await page.textContent('[data-ex="g-c"] [data-bpm]')) === '120', 'tempo stepper reaches the 120 BPM maximum');
  check(await page.locator('[data-ex="g-c"] [data-step="5"]').isDisabled(), 'faster button disabled at the maximum');
  await noScroll('practice list');

  // Practice play to result
  await page.click('[data-ex="g-c"] [data-start]');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: join(SHOTS, 'S13_practice_play_phone_dark.png') });
  await noScroll('practice play');
  const judged = await page.locator('[data-strip] .block.hit, [data-strip] .block.miss').count();
  check(judged >= 1, `chord changes judged live (${judged} so far)`);
  await page.waitForURL(/#\/practice\/g-c\/result/, { timeout: 40000 });
  const attempt = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_practice_v1')).attempts[0]);
  check(attempt && attempt.exerciseId === 'g-c' && attempt.bpm === 120 && attempt.offsetsMs.length === 8, `attempt stored (${attempt && `${attempt.score} points, ${attempt.split.missed} missed, latency ${attempt.latencyMs} ms`})`);
  check(attempt && attempt.split.onTime + attempt.split.early + attempt.split.late === 0, 'plucked A2 never passes as G or C');
  check(await page.locator('.badge').count() === 0, 'no "New best" badge for a zero score');
  await page.screenshot({ path: join(SHOTS, 'S14_result_phone_dark.png'), fullPage: true });
  await noScroll('result');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: join(SHOTS, 'S14_result_desktop_dark.png') });
  await noScroll('result at 1440 px');
  await page.setViewportSize({ width: 390, height: 844 });

  // M3 practice: four exercises, recent attempts, loop mode
  await page.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  check(await page.locator('[data-ex]').count() === 6, 'six exercises listed (four chord, two scale)');
  check(await page.locator('[data-ex="g-c"] details.recent tbody tr').count() === 1, 'G to C shows its recent attempt');
  check(/No points scored yet/.test(await page.textContent('[data-ex="g-c"]')), 'a zero-point run is not called "not played"');
  const rowH = await page.evaluate(() => { const r = [...document.querySelectorAll('[data-ex="em-c-g-d"] .chord-card')].map((c) => c.getBoundingClientRect().top); return new Set(r.map(Math.round)).size; });
  check(rowH === 1, `four diagrams fit one row on a phone (${rowH} rows)`);
  await page.click('[data-ex="g-c"] details.recent summary');
  await page.screenshot({ path: join(SHOTS, 'S12_practice_list_phone_dark.png'), fullPage: true });
  await page.click('#p-loop');
  check(await page.getAttribute('#p-loop', 'aria-checked') === 'true', 'loop switch on');
  for (let i = 0; i < 12; i++) await page.click('[data-ex="em-c-g-d"] [data-step="5"]');
  await page.click('[data-ex="em-c-g-d"] [data-start]');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  check(await page.locator('[data-strip] .block').count() === 8, 'loop starts with one lap of 8 changes');
  await page.waitForFunction(() => document.querySelectorAll('[data-strip] .block').length === 16, null, { timeout: 15000 }).catch(() => {});
  check(await page.locator('[data-strip] .block').count() === 16, 'loop adds the next lap before the first ends');
  await page.waitForTimeout(1500);
  await page.click('[data-stop]');
  await page.waitForURL(/#\/practice\/em-c-g-d\/result/, { timeout: 5000 }).catch(() => {});
  const loopAttempt = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_practice_v1')).attempts[0]);
  check(loopAttempt && loopAttempt.exerciseId === 'em-c-g-d' && loopAttempt.mode === 'loop' && loopAttempt.offsetsMs.length >= 5, `Stop in loop mode scores the changes played (${loopAttempt && loopAttempt.offsetsMs.length} changes)`);
  check(/loop/.test(await page.textContent('#view')), 'result says it was a loop');
  // Loop part: just one change, back and forth
  await page.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  check(await page.locator('[data-ex="am-f-c-g"] .loop-part').isVisible() && !(await page.locator('[data-ex="g-c"] .loop-part').count()), 'loop part offered for longer exercises only, while looping');
  await page.selectOption('[data-ex="am-f-c-g"] [data-section]', '0');
  await page.click('[data-ex="am-f-c-g"] [data-start]');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  const partBlocks = await page.locator('[data-strip] .block').allTextContents();
  check(partBlocks.join(' ') === 'Am F' && /looping Am and F/.test(await page.textContent('.play-head .sub')), `loop part plays only Am and F (${partBlocks.join(' ')})`);
  await page.click('[data-stop]');
  await page.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  await page.selectOption('[data-ex="am-f-c-g"] [data-section]', '-1');
  await page.click('#p-loop');
  check(await page.locator('[data-ex="am-f-c-g"] .loop-part').isHidden(), 'loop part hidden when loop is off');

  // M4 practice: scale exercise, adaptive tempo
  check(await page.locator('[data-ex="e-minor-pent"] .scale-board svg.fretboard').count() === 1 && !(await page.locator('[data-ex="e-minor-pent"] .loop-part').count()), 'scale card shows its notes on a fretboard, no loop part');
  // 110 BPM: notes 0.545 s apart drift against the fake plucks (1 s apart), so some plucks must land in a note's window
  for (let i = 0; i < 10; i++) await page.click('[data-ex="e-minor-pent"] [data-step="5"]');
  await page.click('[data-ex="e-minor-pent"] [data-start]');
  await page.waitForSelector('[data-strip] .block.note', { timeout: 10000 });
  const firstNotes = (await page.locator('[data-strip] .block').allTextContents()).slice(0, 4).join(' ');
  check(firstNotes === 'E2 G2 A2 B2' && /110 BPM, one note per beat/.test(await page.textContent('.play-head .sub')), `scale track shows notes (${firstNotes})`);
  await page.waitForTimeout(3000);
  check(await page.locator('.play-note svg.fretboard .dot').count() === 1 && /^Then /.test(await page.textContent('[data-next]')), `current note on the fretboard, next named (${await page.textContent('[data-next]')})`);
  check(await page.locator('[data-mult]').isHidden(), 'no multiplier badge before a streak');
  await page.screenshot({ path: join(SHOTS, 'S13_scale_play_phone_dark.png') });
  await noScroll('scale play');
  await page.waitForURL(/#\/practice\/e-minor-pent\/result/, { timeout: 30000 });
  const scaleAttempt = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_practice_v1')).attempts[0]);
  check(scaleAttempt.exerciseId === 'e-minor-pent' && scaleAttempt.offsetsMs.length === 24 && typeof scaleAttempt.bestStreak === 'number', `scale run stored: 24 notes judged, ${scaleAttempt.split.missed} missed, best streak ${scaleAttempt.bestStreak}`);
  check(scaleAttempt.offsetsMs.filter((x) => x != null).length >= 4, `plucks inside a note's window were matched and judged by pitch (${scaleAttempt.offsetsMs.filter((x) => x != null).length} of 24)`);
  check(/By note/.test(await page.textContent('#view')) && /E2/.test(await page.textContent('.per-chord')), 'result lists notes');
  await page.screenshot({ path: join(SHOTS, 'S14_scale_result_phone_dark.png'), fullPage: true });

  await page.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  await page.click('#p-adapt');
  await page.click('#p-loop');
  await page.click('[data-ex="g-c"] [data-start]');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-strip] .block.miss, [data-strip] .block.hit').length >= 2, null, { timeout: 20000 });
  await page.click('[data-stop]');
  await page.waitForSelector('[data-next-bpm]', { timeout: 5000 }).catch(() => {});
  const adapted = await page.evaluate(() => JSON.parse(localStorage.getItem('ga_practice_v1')));
  const nextText = await page.textContent('[data-next-bpm]').catch(() => '');
  const a0 = adapted.attempts[0];
  const expectNext = a0.accuracy >= 0.9 ? a0.bpm + 5 : a0.accuracy < 0.6 ? a0.bpm - 5 : a0.bpm;
  check(adapted.lastBpm['g-c'] === Math.min(120, Math.max(40, expectNext)) && nextText.includes(`${adapted.lastBpm['g-c']} BPM`), `adaptive tempo: ${Math.round(a0.accuracy * 100)} % at ${a0.bpm} BPM sets the next run (${nextText})`);
  await page.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  await page.click('#p-adapt');
  await page.click('#p-loop');


  // S15 settings
  await page.goto(`${base}#/tuner`, { waitUntil: 'networkidle' });
  await page.click('a[href="#/settings"]');
  await page.waitForSelector('#st-left');
  check((await page.textContent('h1')) === 'Settings', 'settings open from the tuner top bar');
  await page.click('#st-left');
  await page.click('[data-a4="1"]'); await page.click('[data-a4="1"]');
  await page.fill('#st-gate', '70'); await page.dispatchEvent('#st-gate', 'input');
  let st = JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1')));
  check(st.leftHanded === true && st.a4Hz === 442 && Math.abs(st.noiseGate - 0.7) < 1e-9 && (await page.textContent('#st-gate-out')) === '-35 dB', `left-handed, A4 442 Hz and gate saved (${await page.textContent('#st-gate-out')})`);
  const trackW = await page.evaluate(() => [...document.querySelectorAll('.switch .track')].map((t) => Math.round(t.getBoundingClientRect().width)));
  check(trackW.every((w) => w === 44), `switch tracks keep their 44 px width beside long labels (${trackW.join(', ')})`);
  await page.click('#st-theme [data-value="light"]');
  const lightBg = await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name="theme-color"][media*="dark"]').content]);
  check(lightBg[0] === 'light' && lightBg[1] === 'rgb(246, 247, 249)' && lightBg[2] === '#f6f7f9', `light theme on a dark-mode device: page and browser bar light (${lightBg.join(', ')})`);
  await page.reload({ waitUntil: 'networkidle' });
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'theme kept after a reload');
  await page.screenshot({ path: join(SHOTS, 'S15_settings_light_on_dark_device.png'), fullPage: true });
  await page.click('#st-theme [data-value="system"]');
  check(await page.evaluate(() => !('theme' in document.documentElement.dataset) && getComputedStyle(document.body).backgroundColor === 'rgb(17, 18, 20)'), 'system theme follows the device again');
  await page.screenshot({ path: join(SHOTS, 'S15_settings_phone_dark.png'), fullPage: true });
  await noScroll('settings');
  await page.goto(`${base}#/chords/C/maj`, { waitUntil: 'networkidle' });
  const muteX = await page.evaluate(() => Number(document.querySelector('#c-diagram [data-mark="x"]').getAttribute('d').match(/^M([\d.]+)/)[1]));
  const dotsX = await page.evaluate(() => [...document.querySelectorAll('#c-diagram circle.dot')].map((c) => Number(c.getAttribute('cx'))));
  check(muteX > Math.max(...dotsX), `left-handed: C major's muted 6th string is drawn on the right (${muteX} vs dots ${dotsX.join(', ')})`);

  // Backup: export, refuse a bad file, restore a good one
  await page.goto(`${base}#/settings`, { waitUntil: 'networkidle' });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#st-export')]);
  const backupPath = join(tmpdir(), 'guitar-app-check-backup.json');
  await dl.saveAs(backupPath);
  const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
  check(backup.app === 'guitar-practice' && backup.docs.ga_settings_v1.a4Hz === 442 && /^guitar-practice-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), `backup saved as ${dl.suggestedFilename()} with every document`);
  const badPath = join(tmpdir(), 'guitar-app-check-bad.json');
  writeFileSync(badPath, '{"app":"other"}');
  await page.setInputFiles('#st-import-file', badPath);
  await page.waitForFunction(() => /Not restored/.test(document.getElementById('st-import-msg')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  check(/Not restored: This is not a backup from this app\. Nothing was changed\./.test(await page.textContent('#st-import-msg')), 'a file from elsewhere is refused with a message');
  backup.docs.ga_settings_v1.a4Hz = 438;
  backup.docs.ga_settings_v1.leftHanded = false;
  writeFileSync(backupPath, JSON.stringify(backup));
  await page.setInputFiles('#st-import-file', backupPath);
  await page.waitForFunction(() => document.getElementById('st-a4')?.textContent === '438', null, { timeout: 5000 }).catch(() => {});
  check((await page.textContent('#st-a4')) === '438' && await page.getAttribute('#st-left', 'aria-checked') === 'false', 'a backup restores the settings it holds');

  // S16 latency: the fake microphone plucks once a second, so the speaker test (clicks 0.75 s
  // apart) can never line up and must refuse; the strumming test (clicks 1 s apart) lines up
  // unless the plucks fall outside its window, and must save only what it reports.
  await page.click('a[href="#/settings/latency"]');
  await page.waitForSelector('[data-measure="loopback"]');
  await page.click('[data-measure="loopback"]');
  await page.waitForSelector('#lt-result', { timeout: 20000 });
  const loopText = await page.textContent('#lt-result');
  st = JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1')));
  check(/Nothing was saved/.test(loopText) && st.latencyMs === null, `speaker test refuses clicks it cannot match (${loopText})`);
  await page.click('[data-measure="tap"]');
  check(!(await page.locator('#lt-result').count()), 'the old result is cleared when a new measurement starts');
  await page.waitForSelector('#lt-result', { timeout: 25000 });
  const tapText = await page.textContent('#lt-result');
  st = JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1')));
  const saved = /Saved\.$/.test(tapText);
  check(saved ? st.latencySource === 'tap' && Number.isInteger(st.latencyMs) && tapText.includes(`${st.latencyMs} ms`) : st.latencyMs === null, `strumming test saves only what it reports (${tapText})`);
  await page.screenshot({ path: join(SHOTS, 'S16_latency_phone_dark.png'), fullPage: true });
  await noScroll('latency');
  await page.click('#lt-reset');
  st = JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1')));
  check(st.latencyMs === null && st.latencySource === 'estimate' && /estimated/.test(await page.textContent('#lt-now')), 'reset returns to the estimate');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ga_settings_v1')); s.a4Hz = 440; s.noiseGate = 0.5; localStorage.setItem('ga_settings_v1', JSON.stringify(s)); });


  // M5 tools: Play the chord, from memory, Draw the chord, Custom practice
  await page.goto(`${base}#/tools/play-chord`, { waitUntil: 'networkidle' });
  await page.click('#pc-set [data-value="open-minor"]');
  await page.click('#pc-start');
  await page.waitForSelector('#pc-name');
  check(['Am', 'Em', 'Dm'].includes(await page.textContent('#pc-name')) && await page.locator('#pc-diagram svg.chord').count() === 1, `play the chord: an open minor chord with its diagram (${await page.textContent('#pc-name')})`);
  await page.waitForFunction(() => document.querySelector('#pc-feedback')?.classList.contains('miss'), null, { timeout: 8000 }).catch(() => {});
  check(/Try again/.test(await page.textContent('#pc-feedback')), `a plucked A2 is not taken for the chord (${await page.textContent('#pc-feedback')})`);
  await page.screenshot({ path: join(SHOTS, 'S_play_chord_phone_dark.png') });
  await noScroll('play the chord');
  await page.click('#pc-skip');
  check((await page.textContent('#pc-score')) === '0 of 1', 'skip counts as a try');
  await page.click('#pc-finish');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_quiz_v1'))).playSet === 'open-minor', 'chord set kept');
  await page.goto(`${base}#/tools/play-chord?memory=1`, { waitUntil: 'networkidle' });
  await page.click('#pc-start');
  await page.waitForSelector('#pc-name');
  check(!(await page.locator('#pc-diagram svg').count()) && /Play chords from memory/.test(await page.textContent('h1')), 'from memory: name only');
  await page.click('#pc-show');
  check(await page.locator('#pc-diagram svg.chord').count() === 1, 'Show me reveals the diagram');
  await page.click('#pc-finish');

  await page.goto(`${base}#/tools/draw`, { waitUntil: 'networkidle' });
  const target = await page.evaluate(async () => {
    const { parseChordName } = await import('./js/music/theory.js');
    const { exampleShape } = await import('./js/tools/draw.js');
    return exampleShape(parseChordName(document.getElementById('dc-name').textContent)).frets;
  });
  for (let s = 0; s < 6; s++) {
    if (target[s] < 0) await page.click(`#dc-grid [data-s="${s}"][data-f="mark"]`);
    else if (target[s] > 0) await page.click(`#dc-grid [data-s="${s}"][data-f="${target[s]}"]`);
  }
  check(await page.locator('#dc-grid .draw-cell[aria-pressed="true"]').count() === target.filter((f) => f > 0).length, `draw: shape placed (${target.join(' ')})`);
  check(await page.evaluate(() => getComputedStyle(document.querySelector('.draw-cell')).backgroundImage.includes('linear-gradient')), 'draw grid paints its strings and frets');
  await page.screenshot({ path: join(SHOTS, 'S_draw_chord_phone_dark.png') });
  await page.click('#dc-check');
  check(/^Right/.test(await page.textContent('#dc-feedback')) && (await page.textContent('#dc-score')) === '1 of 1', `draw: a correct shape is accepted (${await page.textContent('#dc-feedback')})`);
  await page.click('#dc-next');
  await page.click('#dc-check');
  check(/^Not quite/.test(await page.textContent('#dc-feedback')) && await page.locator('#dc-answer svg.chord').count() === 1, 'draw: all strings open is wrong, and a correct shape is shown');
  await noScroll('draw the chord');

  await page.goto(`${base}#/tools/custom`, { waitUntil: 'networkidle' });
  check(/G → C/.test(await page.textContent('#cu-order')), 'custom practice starts from G and C');
  await page.click('#cu-chords [data-chord="D:maj"]');
  await page.click('#cu-beats [data-value="2"]');
  check((await page.textContent('#cu-order')) === 'G → C → D' && await page.locator('#cu-preview svg').count() === 3, 'D added in order, three diagrams');
  await page.screenshot({ path: join(SHOTS, 'S_custom_practice_phone_dark.png'), fullPage: true });
  await page.click('#cu-start');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  check((await page.textContent('.play-head h1')) === 'G, C, D' && (await page.locator('[data-strip] .block').allTextContents()).join(' ') === 'G C D G C D', 'custom run plays G, C, D twice round');
  await page.click('[data-stop]');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_practice_v1'))).custom.beatsPerChord === 2, 'custom choice saved');


  // M5 songs
  await page.click('#tabs a[data-tab="songs"]');
  await page.waitForSelector('.song-row');
  check(await page.locator('.song-row').count() === 11, 'songs: eleven public-domain songs with melody listed');
  await page.fill('#sg-find', 'grace');
  check(await page.locator('.song-row').count() === 1, 'search "grace" finds one song');
  await page.fill('#sg-find', '');
  await page.click('#sg-level [data-value="3"]');
  check((await page.locator('.song-row strong').allTextContents()).join() === 'Greensleeves', 'level filter: Harder');
  await page.click('#sg-level [data-value="all"]');
  await page.screenshot({ path: join(SHOTS, 'S_songs_phone_dark.png'), fullPage: true });
  await noScroll('songs');
  await page.click('a.song-row[href="#/songs/amazing-grace"]');
  await page.waitForSelector('.lyric-sheet');
  check(await page.locator('.sheet-line').count() === 8 && (await page.locator('.sheet-line').first().locator('.ch').allTextContents()).join(' ') === 'G G C G', 'song page: eight lines, chords above the words');
  check(/Public domain/.test(await page.textContent('.song-head')) && await page.locator('.song-chords svg').count() === 3, 'credit, public-domain badge and the three chord diagrams');
  check(await page.evaluate(() => getComputedStyle(document.querySelector('.sheet-line .lseg')).backgroundColor === 'rgba(0, 0, 0, 0)'), 'lyric pieces have no background (no clash with other components)');
  await page.screenshot({ path: join(SHOTS, 'S_song_page_phone_dark.png'), fullPage: true });
  await noScroll('song page');
  await page.click('#so-play');
  await page.waitForSelector('[data-strip] .block', { timeout: 10000 });
  check((await page.textContent('.play-head h1')) === 'Amazing Grace' && /84 BPM, strum on each chord/.test(await page.textContent('.play-head .sub')), 'play along opens the song in the practice screen');
  check(await page.getAttribute('#tabs a[data-tab="songs"]', 'aria-current') === 'page', 'play along lights the Songs tab');
  const firstW = await page.evaluate(() => document.querySelector('[data-strip] .block').getBoundingClientRect().width);
  check(Math.round(firstW) === 144, `a one-bar chord in 3/4 is three beats long (${Math.round(firstW)} px)`);
  await page.waitForFunction(() => /Amazing grace/.test(document.querySelector('[data-lyric]')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  check(/Amazing grace, how sweet the sound/.test(await page.textContent('[data-lyric]')) && /That saved a wretch/.test(await page.textContent('[data-lyric-next]')), `current and next lyric lines shown (${await page.textContent('[data-lyric]')})`);
  await page.screenshot({ path: join(SHOTS, 'S_song_play_phone_dark.png') });
  await noScroll('song play');
  await page.click('[data-stop]');
  await page.waitForSelector('.lyric-sheet', { timeout: 5000 }).catch(() => {});
  check(/#\/songs\/amazing-grace$/.test(page.url()), 'Stop returns to the song');


  // M6 chord path, finger guide, backing band, microphone mode
  await page.click('#tabs a[data-tab="learn"]');
  await page.waitForSelector('.stage-row');
  check(await page.locator('.stage-row').count() === 37 && await page.locator('.stage-row.locked').count() === 36, 'learn: 37 stages, only the first open');
  check(/E minor/.test(await page.textContent('.next-step')), 'next step: E minor');
  await page.screenshot({ path: join(SHOTS, 'S_path_phone_dark.png'), fullPage: true });
  await noScroll('path');
  await page.goto(`${base}#/learn/am`, { waitUntil: 'networkidle' });
  check(/Not open yet/.test(await page.textContent('#view')), 'stage 2 is locked until stage 1 is passed');
  await page.goto(`${base}#/learn/em`, { waitUntil: 'networkidle' });
  const f2 = await page.evaluate(() => getComputedStyle(document.querySelector('.lesson-chord .dot[data-f="2"]')).fill);
  check(f2 === 'rgb(47, 191, 113)' && await page.locator('.finger-legend li').count() === 4, `finger guide: finger 2 in its own colour (${f2}), legend of four fingers`);
  await page.screenshot({ path: join(SHOTS, 'S_stage_phone_dark.png'), fullPage: true });
  await noScroll('stage');
  await page.click('#sg-skip');
  check(/Passed \(skipped\)/.test(await page.textContent('#sg-state')), 'skip passes the stage');
  await page.click('#sg-state a');
  await page.waitForFunction(() => document.querySelector('h1')?.textContent === 'A minor', null, { timeout: 5000 }).catch(() => {});
  check((await page.textContent('h1')) === 'A minor' && /Am, Em/.test(await page.textContent('#view')), 'stage 2 opens: A minor, test chords Am and Em');
  // Count the band's sounds while the test plays: buffer sources (strums, bass) and oscillators (melody)
  await page.evaluate(() => {
    window.__src = { buf: 0, osc: 0 };
    const b = AudioBufferSourceNode.prototype.start, o = OscillatorNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.__src.buf++; return b.apply(this, a); };
    OscillatorNode.prototype.start = function (...a) { window.__src.osc++; return o.apply(this, a); };
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.__gum = [];
    navigator.mediaDevices.getUserMedia = (c) => { window.__gum.push(c.audio && c.audio.echoCancellation); return gum(c); };
  });
  await page.click('#sg-test');
  await page.waitForSelector('[data-strip] .block', { timeout: 15000 });
  await page.waitForTimeout(7000);
  const src = await page.evaluate(() => window.__src);
  check(/Am test: What Shall We Do with the Drunken Sailor\?/.test(await page.textContent('.play-head h1')), 'song test opens in the practice screen');
  check(await page.getAttribute('#tabs a[data-tab="learn"]', 'aria-current') === 'page', 'a path test lights the Learn tab');
  check(src.buf >= 16 && src.osc >= 10, `backing band plays: ${src.buf} strum and bass sounds, ${src.osc} melody notes in seven seconds`);
  check(await page.locator('[data-strip] .strum-mark').count() > 10 && await page.locator('.play-chords.fingers').count() === 1 && await page.locator('.finger-legend').count() === 1, 'strum arrows on the track, coloured fingers and legend');
  check((await page.textContent('[data-lyric]')).trim().length > 5, `current lyric shown (${await page.textContent('[data-lyric]')})`);
  await page.screenshot({ path: join(SHOTS, 'S_song_test_play_phone_dark.png') });
  await noScroll('song test');
  await page.click('[data-stop]');
  await page.waitForSelector('#sg-test', { timeout: 5000 }).catch(() => {});
  check(/#\/learn\/am$/.test(page.url()), 'Stop returns to the stage');
  // Without headphones the microphone opens with echo cancellation
  await page.click('[data-headphones]');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1'))).headphones === false && /cancels its own sound/.test(await page.textContent('[data-headphones-note]')), 'headphones switch off, with a note');
  await page.click('#sg-test');
  await page.waitForSelector('[data-strip] .block', { timeout: 15000 });
  const gum = await page.evaluate(() => window.__gum);
  check(gum[gum.length - 1] === true, `no headphones: microphone opened with echo cancellation (${gum.join(', ')})`);
  await page.click('[data-stop]');
  await page.waitForSelector('[data-headphones]', { timeout: 5000 }).catch(() => {});
  await page.click('[data-headphones]');
  await page.click('[data-part="melody"]');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('ga_settings_v1'))).backing.melody === false, 'melody switched off and saved');
  await page.click('[data-part="melody"]');
  await page.click('#tabs a[data-tab="progress"]');
  await page.waitForSelector('.stat-tiles');
  check(/1\s*\/ 37/.test(await page.textContent('.stat-tiles')) && /Chord path/.test(await page.textContent('#view')), 'progress: one chord passed of 37, path by level');
  await page.screenshot({ path: join(SHOTS, 'S_progress_phone_dark.png'), fullPage: true });
  await noScroll('progress');


  // Offline reload
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.goto(`${base}#/tuner`, { waitUntil: 'networkidle' });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tabs a', { timeout: 10000 });
  check((await page.textContent('h1')) === 'Tuner', 'app reloads offline from the service worker cache');
  for (const [hash, title] of [['#/songs/amazing-grace', 'Amazing Grace'], ['#/learn', 'Learn'], ['#/tools', 'Tools'], ['#/progress', 'Progress'], ['#/metronome', 'Metronome'], ['#/chords/G/7', 'Chords'], ['#/chords/quiz', 'Chord quiz'], ['#/practice', 'Practice'], ['#/settings', 'Settings'], ['#/settings/latency', 'Audio delay']]) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction((t) => document.querySelector('h1')?.textContent === t, title, { timeout: 5000 }).catch(() => {});
    check((await page.textContent('h1')) === title, `offline: ${title} screen works`);
  }
  await context.setOffline(false);

  // Desktop layout at 1440 px, light theme: every M2 screen
  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  desk.on('pageerror', (e) => errors.push(e.message));
  desk.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const [hash, name] of [['#/tuner', 'S03_tuner'], ['#/metronome', 'S07_metronome'], ['#/chords/F%23/m7', 'S09_S10_chords'], ['#/chords/quiz', 'S11_quiz'], ['#/tools', 'S01_tools'], ['#/songs', 'S_songs'], ['#/learn', 'S_learn'], ['#/learn/em', 'S_stage'], ['#/songs/greensleeves', 'S_song_page'], ['#/tools/draw', 'S_draw'], ['#/tools/custom', 'S_custom'], ['#/progress', 'S_progress'], ['#/settings', 'S15_settings'], ['#/settings/latency', 'S16_latency'], ['#/practice', 'S12_practice_list']]) {
    await desk.goto(`${base}${hash}`, { waitUntil: 'networkidle' });
    await desk.screenshot({ path: join(SHOTS, `${name}_desktop_light.png`) });
    check(!(await desk.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), `no horizontal scroll: desktop ${name}`);
    const clipped = await desk.evaluate(() => [...document.querySelectorAll('#view button, #view input, #view a')].filter((b) => {
      const r = b.getBoundingClientRect(); if (!r.width) return false;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cy < 0 || cy >= innerHeight || cx < 0 || cx >= innerWidth) return false; // off screen: nothing to hit
      const hit = document.elementFromPoint(cx, cy);
      return !(hit === b || b.contains(hit));
    }).map((b) => b.textContent.trim() || b.getAttribute('aria-label')));
    check(clipped.length === 0, `desktop ${name}: every visible control is on top and clickable${clipped.length ? ` (covered: ${clipped.join(', ')})` : ''}`);
  }
  await desk.goto(`${base}#/practice`, { waitUntil: 'networkidle' });
  await desk.click('[data-ex="g-c"] [data-start]');
  await desk.waitForSelector('[data-strip] .block', { timeout: 10000 });
  await desk.waitForTimeout(3000);
  await desk.screenshot({ path: join(SHOTS, 'S13_practice_play_desktop_light.png') });
  check(!(await desk.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'no horizontal scroll: desktop S13 practice play');
  await desk.goto(`${base}#/tuner`, { waitUntil: 'networkidle' });
  await desk.click('#t-tuning');
  await desk.waitForSelector('#tuning-sheet[open]');
  const dlg = await desk.evaluate(() => { const r = document.getElementById('tuning-sheet').getBoundingClientRect(); return { w: Math.round(r.width), mid: Math.round(r.left + r.width / 2) }; });
  check(dlg.w <= 480 && Math.abs(dlg.mid - 720) < 2, `desktop: tuning sheet is a centred dialog (${dlg.w} px wide)`);
  await desk.screenshot({ path: join(SHOTS, 'S05_tunings_desktop_light.png') });
  await desk.keyboard.press('Escape');
  check(!(await desk.locator('#tuning-sheet[open]').count()), 'Esc closes the tuning sheet');
} finally {
  await browser.close();
  server.close();
}
check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
if (failures.length) process.exit(1);
console.log('app check passed');
