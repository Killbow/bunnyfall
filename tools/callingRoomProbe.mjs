// Stands each Company's calling room inside the first building the probe can enter, with a demo state as the account
// service would send it, and takes screenshots: the door in the hall, the arrival view, the room's heart up close, the
// keeper's talk and the heart's dialog. Run: ARENA2_PATH=... node tools/callingRoomProbe.mjs [outDir] [TAG,TAG]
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

const only = (process.argv[3] ?? '').split(',').filter(Boolean);
const R = (t, n) => Array.from({ length: n }, (_, i) => ({ at: 0, line: `${t} ${i + 1}` }));
const DEMO = {
  HOS: { state: { hallPx: { px: 334, py: 396 }, web: [{ region: 20, xp: 9000 }, { region: 0, xp: 4200 }, { region: 17, xp: 2600 }, { region: 23, xp: 1500 }, { region: 50, xp: 900 }, { region: 33, xp: 400 }] }, heart: 'calling:loom', ahead: 4.6 },
  TACC: { state: { work: { word: 34, tier: 'Renowned', log: [{ at: 0, line: 'Ada closed the escort contract: 1875 gold to the strongbox.' }], board: [
    { slot: 0, kind: 'escort', region: 20, pay: 1875, xp: 1500, food: 0, state: 'done', price: 'fair', have: 1500, need: 1500 },
    { slot: 1, kind: 'ambush', region: 47, pay: 3125, xp: 3000, food: 0, state: 'taken', price: 'high', have: 1200, need: 3750 },
    { slot: 2, kind: 'provisions', region: 20, pay: 1500, xp: 0, food: 40, state: 'walked', price: null, have: 0, need: 0 }] } }, heart: 'calling:board', ahead: 4.4 },
  TWC: { state: { work: { jars: 46, studied: 180, tier: 2, waiting: 12, studyLeft: 8, breached: false, log: R('Studied', 2) } }, heart: 'calling:bell', ahead: 2.4 },
  FRAT: { state: { work: { leads: 5, eyes: [{ region: 50, burned: false }, { region: 20, burned: false }, { region: 17, burned: true }, { region: 23, burned: false }, { region: 0, burned: false }],
    sigs: [{ region: 50, day: 0, have: 400, need: 1000 }], reports: [{ region: 50, rumour: 5 }, { region: 20, rumour: 2 }], log: [] } }, heart: 'calling:maptable', ahead: 3.2 },
  STAR: { state: { work: { residents: [{ name: 'Wren Ashby', role: 'healer', region: 20, since: 0 }, { name: 'Hamid Vale', role: 'cook', region: 47, since: 0 }, { name: 'Gwen Lark', role: 'priest', region: 17, since: 0 }, { name: 'Dorin Pike', role: 'cook', region: 33, since: 0 }],
    pleas: [{ slot: 0, region: 33, name: 'Sella Reed', role: 'healer', need: 1000, have: 1000, answered: false }, { slot: 1, region: 20, name: 'Tomas Hale', role: 'priest', need: 1000, have: 200, answered: false }, { slot: 2, region: 50, name: 'Una Kell', role: 'cook', need: 1000, have: 0, answered: false }], log: [] } }, heart: 'calling:hearth', ahead: 4.0 },
  ORC: { state: { work: { work: 'mountain', filled: 140, units: 300, done: false, stage: 2, stageName: 'A gate', tally: { forge: 3, hunt: 1, hearth: 0, shield: 2, mountain: 4 }, log: R('Gave', 2) } }, heart: 'calling:stone', ahead: 2.2 },
};
// A key that closes a dialog can also reach the pause menu in the headless page: put it away by its own button.
const unpause = async () => { await page.evaluate(() => { const el = [...document.querySelectorAll('button, a, div, li, span')].find((e) => e.children.length === 0 && /^resume$/i.test(e.textContent?.trim() ?? '')); el?.click(); }); await waitFrames(4); };
let first = true;
for (const tag of Object.keys(DEMO)) {
  if (only.length && !only.includes(tag)) continue;
  const d = DEMO[tag];
  if (first) {
    console.log('door placed:', await page.evaluate((t) => window.__callingRoom(t, 'door'), tag));
    await waitFrames(40);
    await page.screenshot({ path: `${out}/${tag}-0-hall-door.png` });
    first = false;
  }
  if (!await page.evaluate((t) => window.__callingRoom(t), tag)) fail(`${tag}: the room did not stand`);
  await page.evaluate(([t, st]) => window.__callingRoom(t, { state: st }), [tag, d.state]);
  await waitFrames(60);
  await page.screenshot({ path: `${out}/${tag}-1-arrive.png` });
  await page.evaluate((t) => window.__callingRoom(t, null, -0.7), tag);
  await waitFrames(20);
  await page.screenshot({ path: `${out}/${tag}-2-left.png` });
  await page.evaluate((t) => window.__callingRoom(t, null, 0.7), tag);
  await waitFrames(20);
  await page.screenshot({ path: `${out}/${tag}-3-right.png` });
  await page.evaluate((t) => window.__callingRoom(t, null, 0), tag);
  await waitFrames(5);
  await page.evaluate((a) => { const p = window.__player?.pos; if (p) window.__pose(p[0], p[1] + 1.2, p[2] + a, 0, -0.15); }, d.ahead);
  await waitFrames(30);
  await page.screenshot({ path: `${out}/${tag}-4-heart.png` });
  await page.evaluate((t) => window.__callingRoom(t, 'calling:keeper'), tag);
  await waitFrames(10);
  await page.screenshot({ path: `${out}/${tag}-5-keeper.png` });
  await page.evaluate(() => window.__overlayKey?.('Escape'));
  await waitFrames(6);
  await unpause();
  await page.evaluate(([t, k]) => window.__callingRoom(t, k), [tag, d.heart]);
  await waitFrames(10);
  await page.screenshot({ path: `${out}/${tag}-6-heart-dialog.png` });
  await page.evaluate(() => window.__overlayKey?.('Escape'));
  await waitFrames(6);
  await unpause();
  console.log(tag, 'done');
}
await browser.close();
await server.close();
