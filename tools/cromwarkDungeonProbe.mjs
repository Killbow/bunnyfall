// Stands Sifrit's summons (the Cromwark creatures) in a dungeon in the real game and checks that each carries its own
// name, starts its pattern and hits the player. Walks into Castle Daggerfall from the street, as castleProbe.mjs does.
// Run: ARENA2_PATH=/path/to/arena2 node tools/cromwarkDungeonProbe.mjs (SHOTS sets the screenshot dir).

import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'cromwark-dungeon-shots';
mkdirSync(SHOTS, { recursive: true });
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';

const server = await createServer({ root: process.cwd(), server: { port: 5237, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack ?? e.message)));
page.on('console', (m) => { if (m.type() === 'error' && !/CURSOR\.IMG|status of 40[24]|status of 502|WebSocket|ERR_CONNECTION/.test(m.text())) errors.push(`[console] ${m.text()}`); });

let fails = 0;
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) fails++; return !!ok; };
const ev = (fn, ...args) => page.evaluate(fn, ...args);
const shot = async (name) => { try { await page.screenshot({ path: `${SHOTS}/${name}`, timeout: 20000 }); } catch (e) { console.log(`(screenshot ${name} skipped: ${e.message.split('\n')[0]})`); } };
const finish = async () => {
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  await browser.close();
  await server.close();
  process.exit(fails ? 1 : 0);
};

await page.goto('http://localhost:5237/play/?world&shot&play&region=Daggerfall&loc=Daggerfall&class=1&novideo&tod=12:00');
let mode = null;
for (const until = Date.now() + 300000; Date.now() < until;) {
  mode = await ev(() => (window.__mode ? window.__mode() : null)).catch(() => null);
  const idle = await ev(() => (window.__streamIdle ? window.__streamIdle() : false)).catch(() => false);
  if (mode && idle) break;
  await page.waitForTimeout(1000);
}
if (!check(mode === 'exterior', `booted on the street (mode: ${mode})`)) await finish();
await page.waitForTimeout(3000);
for (let i = 0; i < 60; i++) {
  const t = JSON.parse(await ev(() => window.__talk()));
  if (!t.overlay) break;
  await page.keyboard.press('Space');
  await page.waitForTimeout(400);
}
const door = (await ev(() => window.__doors())).find((d) => d.type === 2);
if (!check(!!door, 'a dungeon door in the loaded world')) await finish();
await ev(([p, y]) => window.__warpTo(p, y), [[door.pos[0] + door.normal[0], door.pos[1] - 0.5, door.pos[2] + door.normal[2]], Math.atan2(-door.normal[0], -door.normal[2])]);
await page.waitForTimeout(500);
await ev(() => window.__enter());
for (const until = Date.now() + 180000; Date.now() < until;) {
  mode = await ev(() => window.__mode());
  if (mode === 'dungeon') break;
  await page.waitForTimeout(1000);
}
if (!check(mode === 'dungeon', `inside (mode: ${mode})`)) await finish();
await page.waitForTimeout(4000);
// A new character is asked their name once, and the opening text waits for a key: a window up holds every foe.
for (let i = 0; i < 30; i++) {
  const done = page.locator('button', { hasText: 'Done' });
  if (await done.count()) {
    const inputs = page.locator('input[type="text"], input:not([type])');
    // Enter in a field sends the names, as Done does (ui/namePicker.js).
    if (await inputs.count() >= 2) { await inputs.nth(0).fill('Probe'); await inputs.nth(1).fill('Summoner'); await inputs.nth(1).press('Enter').catch(() => {}); }
    else await done.first().click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
    continue;
  }
  // A notice panel (the opening text, a quest message) waits for a click and is not a dungeon window.
  const notice = page.locator('#enhanced-notice .notice:not(.notice-toast)');
  const up = (await ev(() => window.__overlayKind?.() ?? null)) || (await notice.count());
  if (!up) break;
  await page.keyboard.press('Space');
  if (i % 3 === 2 && await notice.count()) await notice.first().click({ timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(400);
}
check(!(await ev(() => window.__overlayKind?.() ?? null)) && !(await page.locator('#enhanced-notice .notice:not(.notice-toast)').count()), 'no window or notice is up');

const NAMES = { 3136: 'Judge', 3137: 'Horror Mite', 3138: 'Gazadar', 3140: 'Bishop' };
const hp0 = await ev(() => JSON.parse(window.__hp()).health ?? null);
const stood = [];
// AT_<type>="x,y,z" stands that creature at fixed feet (a spot from an earlier run's trace) instead of a random one.
for (const [type, dist] of [[3138, 6], [3136, 8]]) {
  const fixed = process.env[`AT_${type}`]?.split(',').map(Number) ?? null;
  stood.push([Number(type), await ev(([t, d, a]) => window.__dungeonSpawn(t, d, a), [Number(type), dist, fixed])]);
}
check(stood.every(([, i]) => Number.isInteger(i)), `stood ${JSON.stringify(stood)}`);
await page.waitForTimeout(1500);
await shot('1-summons.png');
let started = new Set(), hp = hp0;
for (const until = Date.now() + 30000; Date.now() < until;) {
  const foes = JSON.parse(await ev(() => window.__foes()));
  for (const [t, i] of stood) {
    if (!foes[i]?.crom || started.has(t)) continue;
    started.add(t);
    // Turn to the creature as its pattern starts, so the screenshot shows its body and its marks.
    const me = await ev(() => window.__player?.pos ?? null);
    if (me && foes[i].pos) await ev(([y]) => window.__look?.(y, -0.35), [Math.atan2(foes[i].pos[0] - me[0], foes[i].pos[2] - me[2])]);
    await page.waitForTimeout(600);
    await shot(`3-${NAMES[t].replace(/\s+/g, '-').toLowerCase()}.png`);
  }
  hp = await ev(() => JSON.parse(window.__hp()).health ?? null);
  if (process.env.TRACE) {
    const me = await ev(() => window.__player?.pos ?? null);
    console.log(`  t me=${JSON.stringify(me?.map((v) => +v.toFixed(2)))} hp=${hp} ${stood.map(([, i]) => { const f = foes[i]; return `[${i} hp=${f?.health} d=${me && f?.pos ? Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]).toFixed(1) : '?'} det=${+!!f?.detected} see=${+!!f?.inSight} crom=${+!!f?.crom} yaw=${f?.yaw} blk=${f?.blocker} mv=${+!!f?.moving} h=${f?.height} gu=${f?.giveUp}]`; }).join(' ')}`);
  }
  if (started.size === stood.length && hp < hp0) break;
  await page.waitForTimeout(process.env.TRACE ? 1000 : 250);
}
await shot('2-pattern.png');
const foes = JSON.parse(await ev(() => window.__foes()));
for (const [, i] of stood) console.log(`  [foe ${i}] ${JSON.stringify(foes[i])}`);
for (const [t, i] of stood) check(foes[i]?.name === NAMES[t], `${NAMES[t]} is named "${foes[i]?.name}"`);
for (const [t] of stood) check(started.has(t), `${NAMES[t]} started its pattern`);
check(Number.isFinite(hp0) && hp < hp0, `the patterns hit the player (health ${hp0} -> ${hp})`);
await finish();
