// Wild Lands probe: boots the world at each spot in tools/wildLandsSpots.json, frames the view and saves a screenshot
// to tools/shots/wild/<spot>-<tag>.png. Exits non-zero on a page error or a shader compile message.
// Run: ARENA2_PATH=/path/to/arena2 node tools/wildLandsShots.mjs <tag> [extraQuery] [spotName,...]

import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { probeTransforms } from './frameProbe.mjs';

const tag = process.argv[2] || 'shot';
const extra = process.argv[3] ? `&${process.argv[3]}` : '';
const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
const OUT = 'tools/shots/wild';
mkdirSync(OUT, { recursive: true });
const spots = JSON.parse(readFileSync('tools/wildLandsSpots.json', 'utf8')).filter((s) => !only || only.has(s.name));
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 900000);

// The frame probe's transforms widen the build slices, so a SwiftShader boot streams in minutes, not hours.
const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', plugins: [probeTransforms()], logLevel: 'error', server: { port: 5251, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  executablePath: '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

let failed = 0;
for (const s of spots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => { if (/shader|GLSL|glsl/.test(m.text()) && m.type() !== 'debug') errors.push(`[console] ${m.text()}`); });
  const q = `world&shot&class=1&novideo&nofoes=1&tod=12:00&season=summer&region=${encodeURIComponent(s.region)}&loc=${encodeURIComponent(s.loc)}${extra}`;
  try {
    await page.goto(`http://localhost:5251/play/?${q}`);
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: TIMEOUT, polling: 1000 });
    // The name prompt and the intro text stand over a fresh character: close both.
    // The picker polls every 2 s, so wait for it; its label is "Done" (the theme only draws it in capitals).
    const picker = page.locator('#bf-name-picker');
    // Overlays catch pointer clicks, so fill the fields and press Enter inside the page: Enter in a field sends.
    if (await picker.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await page.evaluate(() => {
        const ins = [...document.querySelectorAll('#bf-name-picker input')];
        ins.forEach((el, i) => { if (!el.value.trim()) { el.value = i ? 'Probe' : 'Spellsword'; el.dispatchEvent(new Event('input')); } });
        ins.at(-1)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
      await picker.waitFor({ state: 'detached', timeout: 5000 });
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.mouse.click(1100, 400).catch(() => {});
    await page.keyboard.press('Space').catch(() => {});
    await page.evaluate(([m, yaw, pitch]) => { window.__move(m[0], m[1], m[2]); window.__look(yaw, pitch); }, [s.move, s.yaw, s.pitch]);
    await page.waitForTimeout(500);
    await page.waitForFunction(() => !window.__streamIdle || window.__streamIdle() === true, null, { timeout: TIMEOUT });
    await page.waitForTimeout(1500);
    if (await picker.count()) throw new Error('the name picker is still over the view');
    await page.screenshot({ path: `${OUT}/${s.name}-${tag}.png` });
    console.log(`ok   ${s.name}`);
  } catch (e) {
    errors.push(`probe: ${e.message.split('\n')[0]}`, ...logs.slice(-4));
    await page.screenshot({ path: `${OUT}/${s.name}-${tag}-failed.png` }).catch(() => {});
  }
  if (errors.length) { failed++; console.log(`FAIL ${s.name}\n  ${errors.slice(0, 6).join('\n  ')}`); }
  await page.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
