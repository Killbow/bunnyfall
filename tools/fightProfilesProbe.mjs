// E6 in the real game: with Enhanced AI on, a pack of three bears stood beside the player in a dungeon engages, two
// are killed through the real damage door, and the third breaks and runs (the pack archetype's morale), with no page
// error. Walks into a dungeon from the street, as cromwarkDungeonProbe.mjs does.
// Run: ARENA2_PATH=/path/to/arena2 node tools/fightProfilesProbe.mjs (SHOTS sets the screenshot dir).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import { editsPlugin } from './frameProbe.mjs';

const SHOTS = process.env.SHOTS ?? 'fight-profiles-shots';
mkdirSync(SHOTS, { recursive: true });
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const PORT = Number(process.env.PORT || 5239);
const BEAR = 4;

// A probe-only window hook beside __foes: each dungeon foe's brain state and flight.
const EDITS = [{ file: 'src/scenes/worldModes.js', edits: [['    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {', `    window.__tacOf = () => JSON.stringify((dungeonCtx?.foes ?? []).map((f, i) => ({ i, type: f.mobileType, dead: !!f.dead, state: f.ai?._tac?.state ?? null, flee: f.ai?.fleeLeft ?? 0 })));
    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {`]] }];
const server = await createServer({ root: process.cwd(), plugins: [editsPlugin('fight-profiles-probe', EDITS)], server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// The project's Playwright may expect a browser build that is not installed; fall back to the preinstalled one.
const browser = await chromium.launch({ headless: true, args: ARGS, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) })
  .catch((e) => { if (!existsSync('/opt/pw-browsers/chromium')) throw e; return chromium.launch({ headless: true, args: ARGS, executablePath: '/opt/pw-browsers/chromium' }); });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.addInitScript(() => { try { localStorage.setItem('dagger.ui.v1', JSON.stringify({ enhancedAI: true })); } catch { } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; return !!ok; };
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const finish = async () => {
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  try { await page.screenshot({ path: `${SHOTS}/end.png`, timeout: 20000 }); } catch { }
  await browser.close(); await server.close();
  process.exit(fails ? 1 : 0);
};
const waitFor = async (fn, ms, arg) => { for (const end = Date.now() + ms; Date.now() < end;) { const v = await ev(fn, arg).catch(() => null); if (v) return v; await page.waitForTimeout(1000); } return null; };

await page.goto(`http://localhost:${PORT}/play/?world&shot&play&region=Daggerfall&loc=Daggerfall&class=1&novideo&tod=12:00`);
check(await waitFor(() => window.__mode?.() === 'exterior' && window.__streamIdle?.(), 900000), 'booted on the street');
for (let i = 0; i < 60 && JSON.parse(await ev(() => window.__talk())).overlay; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(400); }
const door = (await ev(() => window.__doors())).find((d) => d.type === 2);
if (!check(!!door, 'a dungeon door')) await finish();
await ev(([p, y]) => window.__warpTo(p, y), [[door.pos[0] + door.normal[0], door.pos[1] - 0.5, door.pos[2] + door.normal[2]], Math.atan2(-door.normal[0], -door.normal[2])]);
await page.waitForTimeout(500);
await ev(() => window.__enter());
if (!check(await waitFor(() => window.__mode?.() === 'dungeon', 180000), 'inside a dungeon')) await finish();
await page.waitForTimeout(4000);
for (let i = 0; i < 30; i++) {
  const done = page.locator('button', { hasText: 'Done' });
  if (await done.count()) {
    const inputs = page.locator('input[type="text"], input:not([type])');
    if (await inputs.count() >= 2) { await inputs.nth(0).fill('Probe'); await inputs.nth(1).fill('Hunter'); await inputs.nth(1).press('Enter').catch(() => {}); } else await done.first().click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400); continue;
  }
  const notice = page.locator('#enhanced-notice .notice:not(.notice-toast)');
  if (!((await ev(() => window.__overlayKind?.() ?? null)) || (await notice.count()))) break;
  await page.keyboard.press('Space');
  if (i % 3 === 2 && await notice.count()) await notice.first().click({ timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(400);
}
const bears = [];
for (let k = 0; k < 3; k++) bears.push(await ev(([t]) => window.__dungeonSpawn(t, 4), [BEAR]));
if (!check(bears.every((i) => Number.isInteger(i)), `three bears stand beside the player (${bears})`)) await finish();
const tac = async () => JSON.parse(await ev(() => window.__tacOf())).filter((f) => bears.includes(f.i));
const engaged = await waitFor((ids) => JSON.parse(window.__tacOf()).filter((f) => ids.includes(f.i) && f.state && f.state !== 'wait').length >= 2, 120000, bears);
check(!!engaged, `the pack engages: ${JSON.stringify(await tac())}`);
await page.screenshot({ path: `${SHOTS}/pack.png`, timeout: 20000 }).catch(() => {});
for (const i of bears.slice(0, 2)) await ev(([n]) => window.__damageFoe(n), [i]);
const broke = await waitFor((i) => (JSON.parse(window.__tacOf()).find((f) => f.i === i)?.flee ?? 0) > 0, 60000, bears[2]);
check(!!broke, `two down, the last bear runs: ${JSON.stringify(await tac())}`);
await finish();
