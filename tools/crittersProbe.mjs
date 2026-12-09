// Wild critters probe: boots the world in the Daggerfall woods, lists the critters around the player through the kit's
// target registry, stands in front of a few of them and saves screenshots to tools/shots/critters/, then presses one
// (Info, then Feed) and saves what it shows. Exits non-zero on a page error, or when no critter stands.
// Run: ARENA2_PATH=/path/to/arena2 node tools/crittersProbe.mjs [region] [location]
// SHOT_BROWSER=/path/to/chrome picks the browser binary, SHOT_HEADLESS=0 shows the window.

import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { probeTransforms } from './frameProbe.mjs';

const region = process.argv[2] || 'Daggerfall';
const loc = process.argv[3] || "Old Elayne's Hovel";
const OUT = 'tools/shots/critters';
mkdirSync(OUT, { recursive: true });
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 900000);
const PORT = Number(process.env.SHOT_PORT || 5253);

const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', plugins: [probeTransforms()], logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({
  headless: process.env.SHOT_HEADLESS !== '0',
  ...(process.env.SHOT_CHANNEL ? { channel: process.env.SHOT_CHANNEL } : {}),
  ...(process.env.SHOT_BROWSER ? { executablePath: process.env.SHOT_BROWSER } : {}),
  args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'],
});
const errors = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: Number(process.env.SHOT_W || 960), height: Number(process.env.SHOT_H || 600) } });
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => { if (/critter/i.test(m.text()) || m.type() === 'error') console.log(`  [page ${m.type()}] ${m.text().slice(0, 300)}`); });
  const t0 = Date.now(), stage = (what) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${what}`);
  const beat = setInterval(() => {
    page.evaluate(() => ({ ready: window.__shotReady === true, idle: window.__streamIdle?.() ?? null, built: window.__builtCount?.() ?? null, cam: window.__camPos?.().map((v) => Math.round(v)) ?? null })).then((v) => stage(`waiting ${JSON.stringify(v)}`), () => {});
  }, 60000);
  const q = `world&shot&play&class=1&novideo&nofoes=1&tod=12:00&season=summer&region=${encodeURIComponent(region)}&loc=${encodeURIComponent(loc)}`;
  stage('loading');
  await page.goto(`http://localhost:${PORT}/play/?${q}`, { timeout: TIMEOUT });
  stage('page loaded');
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: TIMEOUT, polling: 1000 });
  const picker = page.locator('#bf-name-picker');
  if (await picker.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
    await page.evaluate(() => {
      const ins = [...document.querySelectorAll('#bf-name-picker input')];
      ins.forEach((el, i) => { if (!el.value.trim()) { el.value = i ? 'Probe' : 'Spellsword'; el.dispatchEvent(new Event('input')); } });
      ins.at(-1)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await picker.waitFor({ state: 'detached', timeout: 5000 });
  }
  stage('world ready');
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT, polling: 1000 });
  stage('streamed');
  clearInterval(beat);
  await page.waitForTimeout(4000);

  // The kit registry module is the app's own instance: the dev server serves one module per URL.
  const list = () => page.evaluate(async () => {
    const kit = await import('/src/bestiary/kitTargets.js');
    return kit.kitTargetList().filter((t) => t.key.startsWith('kit:critter|')).map((t) => ({
      key: t.key, title: kit.kitHoverName(t.key)?.title ?? null,
      x: (t.aabb.min[0] + t.aabb.max[0]) / 2, y: t.aabb.min[1], z: (t.aabb.min[2] + t.aabb.max[2]) / 2, h: t.aabb.max[1] - t.aabb.min[1],
    }));
  });
  const found = await list();
  const cam = await page.evaluate(() => window.__camPos());
  console.log(`camera at ${cam.map((v) => v.toFixed(1)).join(', ')}; ${found.length} critters:`);
  for (const c of found) console.log(`  ${c.title} at ${Math.round(Math.hypot(c.x - cam[0], c.z - cam[2]))} m (${c.key})`);
  if (!found.length) throw new Error('no critter stands near the start');

  const seen = new Set();
  const picks = found.filter((c) => !seen.has(c.title) && seen.add(c.title)).slice(0, 3);
  for (const [i, c] of picks.entries()) {
    // Stand 3.5 m south of it, looking at it; a walker stops and turns to a player this close.
    for (let pass = 0; pass < 2; pass++) {
      const now = (await list()).find((d) => d.key === c.key) ?? c;
      await page.evaluate(({ x, y, z, h }) => {
        const px = x, pz = z - 3.5, g = window.__heightAt(px, pz), py = (Number.isFinite(g) ? g : y) + 0.1;
        const yaw = Math.atan2(x - px, z - pz), pitch = Math.atan2(y + h * 0.5 - (py + 1.6), 3.5);
        window.__pose(px, py, pz, yaw, pitch); window.__look(yaw, pitch);
      }, now);
      await page.waitForTimeout(2500);
    }
    await page.screenshot({ path: `${OUT}/${i}-${c.title.toLowerCase()}.png` });
    console.log(`  saved ${OUT}/${i}-${c.title.toLowerCase()}.png`);
  }
  // Press the last one: Info, then Feed (the fresh character may carry no food: then it sniffs and goes without).
  const last = picks.at(-1);
  const pressed = await page.evaluate(async (key) => {
    const kit = await import('/src/bestiary/kitTargets.js');
    const before = kit.kitHoverName(key);
    const info = kit.activateKitTarget(key, 'info');
    const feed = kit.activateKitTarget(key, 'grab');
    return { before, info, feed, after: kit.kitHoverName(key) };
  }, last.key);
  console.log(`  pressed ${last.title}: ${JSON.stringify(pressed)}`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/pressed-${last.title.toLowerCase()}.png` });
} catch (e) {
  console.error(String(e?.stack ?? e));
  code = 1;
}
if (errors.length) { console.error(`page errors:\n  ${errors.join('\n  ')}`); code = 1; }
await browser.close();
await server.close();
process.exit(code);
