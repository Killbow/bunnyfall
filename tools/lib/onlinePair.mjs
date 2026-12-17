// Two online players for a browser probe: a vite dev server with the probe seams, a local relay and account service
// (loadHarness standServices), one save composed offline at the classic start, and two guest realm characters booted
// online on it (so both stand in the same room). Taken from tools/partyLootProbe.mjs; software GL makes each boot slow.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { probeTransforms, editsPlugin, waitFrames, SWIFTSHADER_ARGS } from '../frameProbe.mjs';
import { ONLINE_PROBE_EDITS } from '../onlineFrameProbe.mjs';
import { standServices, stopAll, localFetch, botStorage, LOAD_SERVICE } from '../loadHarness.mjs';
import { SESSION_KEY, SERVICE_KEY } from '../../src/net/accountClient.js';
import { realmIo, realmCreate, createRealmSession } from '../../src/saves/realmSaves.js';
import { ACCEPTED } from '../../src/net/legalLaw.js';

export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export async function until(page, fn, arg, { what, timeout = 600000, every = 1000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error(`${what}: not within ${Math.round(timeout / 1000)} s`);
    await sleep(every);
  }
}
// Booted: a dungeon's foes stood, or the street's streaming settled, and some frames drawn.
const ready = () => !!window.__probeSaveText && (window.__frame | 0) > 30 && (window.__mode?.() === 'dungeon' ? window.__foes?.() != null : window.__mode?.() === 'exterior' && !!window.__streamIdle?.());
async function launch() {
  try { return await chromium.launch({ args: SWIFTSHADER_ARGS }); } catch (e) {
    if (!existsSync('/opt/pw-browsers/chromium')) throw e;
    return chromium.launch({ args: SWIFTSHADER_ARGS, executablePath: '/opt/pw-browsers/chromium' });
  }
}

/**
 * @param {{ root: string, port: number, svcPort: number, edits: { name: string, table: any }[], size?: [number, number], street?: boolean }} o  `street`: the
 *   save stands in Daggerfall's streets at noon instead of the classic start in Privateer's Hold
 * @returns {Promise<{ players: { label: string, page: any, errors: string[] }[], close: () => Promise<void> }>}
 */
export async function standPair({ root, port, svcPort, edits, size = [480, 270], street = false }) {
  const state = mkdtempSync(join(tmpdir(), 'online-pair-'));
  let server = null, browser = null;
  const close = async () => {
    try { await browser?.close(); } catch { }
    try { await server?.close(); } catch { }
    try { stopAll(); } finally { try { rmSync(state, { recursive: true, force: true }); } catch { } }
  };
  try {
    server = await createServer({ root, configFile: `${root}/vite.config.js`, plugins: [probeTransforms(), editsPlugin('online-probe-transforms', ONLINE_PROBE_EDITS), ...edits.map((e) => editsPlugin(e.name, e.table))], server: { port, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
    await server.listen();
    const svc = await standServices({ port: svcPort }, state);
    const io = { fetch: localFetch({ port: svc.accountPort, ip: '10.9.9.9' }) };
    browser = await launch();
    const [W, H] = size;
    console.log('== the first save, composed offline');
    const cctx = await browser.newContext({ viewport: { width: W, height: H } });
    const cpage = await cctx.newPage();
    await cpage.goto(`http://localhost:${port}/play/?world&${street ? 'region=Daggerfall&loc=Daggerfall&tod=12:00' : 'classic'}&class=1&novideo&shot&play`);
    await until(cpage, ready, null, { what: 'the start', timeout: 1800000, every: 2000 });
    if (street) for (let i = 0; i < 60 && JSON.parse(await cpage.evaluate(() => window.__talk?.() ?? '{}')).overlay; i++) { await cpage.keyboard.press('Space'); await sleep(400); }
    await waitFrames(cpage, 3);
    const saveText = await cpage.evaluate(() => window.__probeSaveText());
    await cctx.close();
    if (!saveText) throw new Error('no save composed');
    const player = async (label) => {
      const made = await io.fetch(`${LOAD_SERVICE}/v1/auth/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label, ...ACCEPTED }) }).then((r) => r.json());
      if (!made?.secret) throw new Error(`no guest for ${label}`);
      const storage = botStorage({ [SESSION_KEY]: JSON.stringify({ secret: made.secret, id: made.id, name: made.name }), [SERVICE_KEY]: LOAD_SERVICE });
      const pio = realmIo({ fetch: io.fetch, storage });
      const c = await realmCreate(pio, made.name || label, null);
      if (!c.ok) throw new Error(`no realm character for ${label} (${c.error})`);
      const rs = createRealmSession({ io: pio, id: c.data.id, lease: c.data.lease, seq: c.data.seq ?? 0, gzip: c.data.gzip === true, hidden: () => false, watchHidden: () => {} });
      if (!(await rs.checkpoint(saveText))?.ok) throw new Error(`${label}'s first save did not land`);
      const ctx = await browser.newContext({ viewport: { width: W, height: H } });
      await ctx.addInitScript(({ sk, sv, sess, base }) => {
        try { localStorage.setItem(sk, sess); localStorage.setItem(sv, base); localStorage.setItem('dagger.ui.v1', JSON.stringify({ tutorialPopups: false })); } catch { }
      }, { sk: SESSION_KEY, sv: SERVICE_KEY, sess: JSON.stringify({ secret: made.secret, id: made.id, name: made.name }), base: `http://127.0.0.1:${svc.accountPort}` });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (/\[(online|grant|realm)\]/.test(m.text())) console.log(`   ${label} ${m.type()}: ${m.text().slice(0, 240)}`); });
      await page.goto(`http://localhost:${port}/play/?world&online&realm=${c.data.id}&load&server=ws://127.0.0.1:${svc.relayPort}&novideo&shot&play`);
      await until(page, ready, null, { what: `${label}'s online boot`, timeout: 1800000, every: 5000 });
      await until(page, () => window.__probeOnline?.()?.status === 'open', null, { what: `${label}'s session`, timeout: 300000, every: 2000 });
      console.log(`   ${label} online`);
      return { label, page, errors };
    };
    const players = [await player('first'), await player('second')];
    return { players, close };
  } catch (e) { await close(); throw e; }
}

/** Clears what holds a fresh character's input: the name window, the opening notices and any overlay (as the dungeon
 *  probes do). Answers what is still up, or null. @param {any} page */
export async function settleInput(page) {
  for (let i = 0; i < 30; i++) {
    const done = page.locator('button', { hasText: 'Done' });
    if (await done.count()) {
      const inputs = page.locator('input[type="text"], input:not([type])');
      if (await inputs.count() >= 2) { await inputs.nth(0).fill('Probe'); await inputs.nth(1).fill(`Pair${i}`); await inputs.nth(1).press('Enter').catch(() => {}); } else await done.first().click({ timeout: 1500 }).catch(() => {});
      await sleep(600); continue;
    }
    const notice = page.locator('#enhanced-notice .notice:not(.notice-toast)');
    const up = (await page.evaluate(() => window.__overlayKind?.() ?? null).catch(() => null)) || (await notice.count());
    if (!up) return null;
    await page.keyboard.press('Space');
    if (i % 3 === 2 && await notice.count()) await notice.first().click({ timeout: 1500 }).catch(() => {});
    if (i % 5 === 4) await page.keyboard.press('Escape');
    await sleep(600);
  }
  return String((await page.evaluate(() => window.__overlayKind?.() ?? null).catch(() => null)) ?? `a notice: ${(await page.locator('#enhanced-notice .notice:not(.notice-toast)').first().innerText().catch(() => '')).slice(0, 120)}`);
}

/** A key into the game's input ring, held for `holdMs`. The page's keydown did not reach the ring in the online probe
 *  pages (tools/coopPairProbe.mjs logs why), so this needs the probe hook `__gameKey` (keys and the press latch).
 *  @param {any} page @param {string} code @param {number} holdMs */
export async function gameKey(page, code, holdMs = 1500) {
  await page.evaluate((c) => window.__gameKey(c, true), code);
  await sleep(holdMs);
  await page.evaluate((c) => window.__gameKey(c, false), code);
}
