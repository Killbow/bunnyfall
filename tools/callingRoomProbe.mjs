// Stands the House of Spiders' calling room inside the first building the probe can enter and takes screenshots:
// the arrival view, Rena and the Loom, the way out, and Rena's talk. Run: ARENA2_PATH=... node tools/callingRoomProbe.mjs [outDir]
import { createServer } from 'vite';
import { chromium } from 'playwright';

const out = process.argv[2] ?? '/tmp';
const server = await createServer({ root: process.cwd(), server: { port: 5214, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (/calling/i.test(m.text())) console.log('[console]', m.text()); });
await page.goto('http://localhost:5214/play/?shot&play&exterior&time=12:00&class=16');
await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 300000 });
const waitFrames = async (n) => {
  const f = await page.evaluate(() => window.__frame);
  await page.waitForFunction(([f0, k]) => window.__frame > f0 + k, [f, n], { timeout: 120000 });
};
await page.waitForSelector('#bf-name-picker input', { timeout: 20000 }).catch(() => {});
await page.evaluate(() => {
  const ins = [...document.querySelectorAll('#bf-name-picker input')];
  ins.forEach((el, i) => { el.value = i ? 'Probe' : 'Ada'; el.dispatchEvent(new Event('input')); });
  ins.at(-1)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
await page.waitForTimeout(1000);
await page.keyboard.press('Escape').catch(() => {});
const fail = (m) => { console.log('FAIL:', m); process.exit(1); };
const ENTERABLE = new Set([0, 2, 5, 6, 7, 8, 9, 12, 13, 15]);
const doors = JSON.parse(await page.evaluate(() => JSON.stringify(window.__doors())));
let inside = false;
for (let i = 0; i < doors.length && !inside; i++) {
  const b = JSON.parse(await page.evaluate((j) => window.__buildingAt(j), i));
  if (!b || !ENTERABLE.has(b.buildingType)) continue;
  const { pos, normal } = doors[i];
  await page.evaluate(([x, y, z, yaw]) => window.__pose(x, y, z, yaw, -0.05),
    [pos[0] + normal[0] * 1.5, pos[1] - 1.2, pos[2] + normal[2] * 1.5, Math.atan2(-normal[0], -normal[2])]);
  if (!await page.evaluate(() => window.__enter())) continue;
  await waitFrames(10);
  if (JSON.parse(await page.evaluate(() => window.__building()) ?? 'null')) inside = true;
}
if (!inside) fail('could not get inside any building');
await waitFrames(20);
await page.screenshot({ path: `${out}/0-building.png` });
// The calling door as the hall's decorator would place it, in front of the visitor.
console.log('door placed:', await page.evaluate(() => window.__callingRoom('HOS', 'door')));
await waitFrames(40);
await page.screenshot({ path: `${out}/0b-hall-door.png` });
if (!await page.evaluate(() => window.__callingRoom('HOS'))) fail('the room did not stand');
// Threads as the account service would send them: Sedojer's map pixel and a few regions' Renown.
await page.evaluate(() => window.__callingRoom('HOS', { web: [{ region: 20, xp: 9000 }, { region: 0, xp: 4200 }, { region: 17, xp: 2600 }, { region: 23, xp: 1500 }, { region: 50, xp: 900 }, { region: 33, xp: 400 }], hall: { px: 334, py: 396 } }));
await waitFrames(40);
await page.screenshot({ path: `${out}/1-arrive.png` });
await page.evaluate(() => window.__callingRoom('HOS', null, -0.6));
await waitFrames(20);
await page.screenshot({ path: `${out}/1b-rena-side.png` });
await page.evaluate(() => window.__callingRoom('HOS', null, Math.PI));
await waitFrames(20);
await page.screenshot({ path: `${out}/1c-way-out.png` });
await page.evaluate(() => window.__callingRoom('HOS', null, 0));
await waitFrames(10);
// Up to the Loom, to read its map.
await page.evaluate(() => { const p = window.__player?.pos; if (p) window.__pose(p[0], p[1] + 1.2, p[2] + 4.6, 0, 0.0); });
await waitFrames(30);
await page.screenshot({ path: `${out}/1d-loom-close.png` });
await page.evaluate(() => window.__callingRoom('HOS', 'calling:keeper'));
await waitFrames(10);
await page.screenshot({ path: `${out}/2-rena.png` });
await page.keyboard.press('KeyL');
await waitFrames(6);
await page.screenshot({ path: `${out}/3-rena-loom.png` });
await page.keyboard.press('Escape');
await waitFrames(6);
await page.evaluate(() => window.__callingRoom('HOS', 'calling:loom'));
await waitFrames(6);
await page.screenshot({ path: `${out}/4-loom.png` });
await page.keyboard.press('Enter');
await waitFrames(6);
await page.evaluate(() => window.__callingRoom('HOS', 'calling:out'));
await waitFrames(20);
await page.screenshot({ path: `${out}/5-back.png` });
await browser.close();
await server.close();
