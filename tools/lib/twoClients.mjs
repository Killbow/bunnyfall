// Two (or more) live browser clients against the real self-hosted servers: the relay and the account service run
// through selfhost/start.mjs with selfhost/relay.toml and accounts.toml (the code the owner's box runs), on throwaway
// ports with a throwaway data folder. One offline boot composes the classic start's save; each client is a guest
// account with its own realm character holding that save, booted online in its own browser context. `formParty`
// joins them through the real hub frames (party.invite / party.accept).
// Used by tools/twoClientProbe.mjs. Needs ARENA2_PATH and `npm ci` in server/.
// Software GL in this container draws a frame in about a second, so anything that depends on a wall-clock window
// below that belongs in the node bench (tools/lib/bench.mjs); this harness checks what two real clients see.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

import { probeTransforms, editsPlugin, SWIFTSHADER_ARGS } from '../frameProbe.mjs';
import { ONLINE_PROBE_EDITS } from '../onlineFrameProbe.mjs';
import { localFetch, botStorage, LOAD_SERVICE } from '../loadHarness.mjs';
import { killTree } from './wranglerLaunch.mjs';
import { SESSION_KEY, SERVICE_KEY } from '../../src/net/accountClient.js';
import { realmIo, realmCreate, createRealmSession } from '../../src/saves/realmSaves.js';
import { ACCEPTED } from '../../src/net/legalLaw.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PREINSTALLED = '/opt/pw-browsers/chromium';
export const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Probe-only seams, edited into the served modules (never into the repository): the co-op host and the social link
// of the online world, the dungeon context's foes with their blow state, and the hooks the scenarios drive.
export const TWO_CLIENT_EDITS = Object.freeze([
  { file: 'src/net/onlineWorld.js', edits: [['  const coopStanceBits = () => stanceBits(', `  window.__two = {
    coop: () => coopThrow(), bits: () => coopStanceBits(), social: () => shared.social, link: () => socialLink(),
    online: () => shared.online, near: () => peersNear() ?? [], mate: (id) => isPartyMate(id), player: () => player,
    entity: () => playerEntity, guard: () => guardState(), shared: () => shared,
  };
  const coopStanceBits = () => stanceBits(`]] },
  { file: 'src/scenes/worldModes.js', edits: [['    window.__takeLoot = (k) => (dungeonCtx ? dungeonCtx.takeLoot(k) : null);', `    window.__takeLoot = (k) => (dungeonCtx ? dungeonCtx.takeLoot(k) : null);
    window.__dctx = () => dungeonCtx;
    window.__seat = () => (dungeonCtx ? JSON.stringify({ authority: !!dungeonCtx.isAuthority?.(), location: dungeonCtx.locationKey?.() ?? null }) : null);`]] },
  // The room's target for a peer, so a scenario can hold a foe on one player (the AI otherwise takes the nearest).
  { file: 'src/scenes/dungeonContext.js', edits: [["  const peerCandidate = (id) => { peerCandidates(); return (typeof id === 'string' && _peerCands.get(id)) || null; };", `  const peerCandidate = (id) => { peerCandidates(); return (typeof id === 'string' && _peerCands.get(id)) || null; };
  globalThis.__peerCandidate = peerCandidate;`]] },
]);

async function launchBrowser() {
  try { return await chromium.launch({ headless: true, args: SWIFTSHADER_ARGS }); } catch (e) {
    return chromium.launch({ headless: true, args: SWIFTSHADER_ARGS, executablePath: PREINSTALLED }).catch(() => { throw e; });
  }
}

function healthy(port, path) {
  return new Promise((resolve) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, timeout: 1500 }, (r) => { r.resume(); resolve(r.statusCode === 200); });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
    req.end();
  });
}

/**
 * The servers as the owner's box runs them: selfhost/start.mjs (both Workers in one workerd) on `port` (accounts),
 * `port + 1` (relay) and `port + 2` (updater), data in `dir`.
 * @param {{ port: number, dir: string }} o
 */
export async function startSelfHost({ port, dir }) {
  const env = { ...process.env, BUNNYFALL_DATA: join(dir, 'data'), BUNNYFALL_UPDATES: join(dir, 'updates'), BIND: '127.0.0.1', ACCOUNT_PORT: String(port), RELAY_PORT: String(port + 1), UPDATER_PORT: String(port + 2) };
  const p = spawn(process.execPath, [join(ROOT, 'selfhost/start.mjs')], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let log = '';
  const keep = (d) => { log = (log + d).slice(-20000); };
  p.stdout.on('data', keep); p.stderr.on('data', keep);
  const stop = () => { try { killTree(p.pid, 'SIGKILL'); } catch { } };
  for (let i = 0; i < 300; i++) {
    if (p.exitCode != null) throw new Error(`selfhost/start.mjs exited ${p.exitCode}:\n${log.slice(-3000)}`);
    if ((await healthy(port, '/v1/health')) && (await healthy(port + 1, '/health'))) return { accountPort: port, relayPort: port + 1, stop, log: () => log };
    await sleep(1000);
  }
  stop();
  throw new Error(`the self-hosted services never answered:\n${log.slice(-3000)}`);
}

const standing = (page) => page.evaluate(() => ({ frame: window.__frame | 0, text: (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 140) })).catch((e) => ({ error: e.message.slice(0, 120) }));

/** Polls fn in the page until truthy; throws after `timeout` ms. */
export async function until(page, fn, arg, { what, timeout = 600000, every = 1000 } = {}) {
  const t0 = Date.now();
  let saidAt = t0;
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error(`${what}: not within ${Math.round(timeout / 1000)} s (${JSON.stringify(await standing(page))})`);
    if (Date.now() - saidAt >= 30000) { saidAt = Date.now(); console.log(`   ${what} - ${Math.round((saidAt - t0) / 1000)} s: ${JSON.stringify(await standing(page))}`); }
    await sleep(every);
  }
}

/**
 * The whole stage: a vite server with the probe seams, the self-hosted services, one composed save, and `n` online
 * clients in the classic start's dungeon. Close with `stage.close()`.
 * @param {{ n?: number, port?: number, svcPort?: number, viewport?: { width: number, height: number }, edits?: any[], log?: (s: string) => void }} [o]
 */
export async function standTwoClients(o = {}) {
  const n = o.n ?? 2, port = o.port ?? 5251, svcPort = o.svcPort ?? 8890;
  const viewport = o.viewport ?? { width: 640, height: 360 };
  const log = o.log ?? ((s) => console.log(s));
  const dir = mkdtempSync(join(tmpdir(), 'two-clients-'));
  let server = null, browser = null, svc = null;
  const close = async () => {
    try { await browser?.close(); } catch { }
    try { await server?.close(); } catch { }
    try { svc?.stop(); } catch { }
    try { rmSync(dir, { recursive: true, force: true }); } catch { }
  };
  try {
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.js'), plugins: [probeTransforms(), editsPlugin('online-probe-transforms', ONLINE_PROBE_EDITS), editsPlugin('two-client-seams', [...TWO_CLIENT_EDITS, ...(o.edits ?? [])])], server: { port, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
    await server.listen();
    log('== the self-hosted services (selfhost/start.mjs)');
    svc = await startSelfHost({ port: svcPort, dir });
    const io = { fetch: localFetch({ port: svc.accountPort, ip: '10.9.9.9' }) };
    browser = await launchBrowser();

    log('== the first save: the classic start, composed offline');
    const cctx = await browser.newContext({ viewport });
    const cpage = await cctx.newPage();
    await cpage.goto(`http://localhost:${port}/play/?world&classic&class=1&novideo&shot&play`);
    await until(cpage, () => !!window.__probeSaveText && window.__foes?.() != null && (window.__frame | 0) > 30, null, { what: 'the classic start', timeout: 1800000, every: 2000 });
    const saveText = await cpage.evaluate(() => window.__probeSaveText());
    await cctx.close();
    if (!saveText) throw new Error('the world host composed no save');

    const clients = [];
    for (let k = 0; k < n; k++) {
      const label = `p${k + 1}`;
      const made = await io.fetch(`${LOAD_SERVICE}/v1/auth/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label, ...ACCEPTED }) }).then((r) => r.json());
      if (!made?.secret) throw new Error(`no guest for ${label} (${JSON.stringify(made)})`);
      const sess = JSON.stringify({ secret: made.secret, id: made.id, name: made.name });
      const pio = realmIo({ fetch: io.fetch, storage: botStorage({ [SESSION_KEY]: sess, [SERVICE_KEY]: LOAD_SERVICE }) });
      const c = await realmCreate(pio, made.name || label, null);
      if (!c.ok) throw new Error(`no realm character for ${label} (${c.error})`);
      const rs = createRealmSession({ io: pio, id: c.data.id, lease: c.data.lease, seq: c.data.seq ?? 0, gzip: c.data.gzip === true, hidden: () => false, watchHidden: () => {} });
      const first = await rs.checkpoint(saveText);
      if (!first?.ok) throw new Error(`${label}'s first save did not land (${first?.error})`);
      const ctx = await browser.newContext({ viewport });
      await ctx.addInitScript(({ sk, sv, s, base }) => {
        try {
          localStorage.setItem(sk, s); localStorage.setItem(sv, base);
          const shelf = JSON.parse(localStorage.getItem('dagger.ui.v1') ?? '{}');
          localStorage.setItem('dagger.ui.v1', JSON.stringify({ ...shelf, tutorialPopups: false }));
        } catch { }
      }, { sk: SESSION_KEY, sv: SERVICE_KEY, s: sess, base: `http://127.0.0.1:${svc.accountPort}` });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const t0 = Date.now();
      await page.goto(`http://localhost:${port}/play/?world&online&realm=${c.data.id}&load&server=ws://127.0.0.1:${svc.relayPort}&novideo&shot&play`);
      await until(page, () => !!window.__two && !!window.__seat?.() && window.__foes?.() != null && (window.__frame | 0) > 30, null, { what: `${label}'s online boot`, timeout: 1800000, every: 3000 });
      await until(page, () => window.__probeOnline?.()?.status === 'open', null, { what: `${label}'s session open` });
      log(`   ${label} (${made.name}) online after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      clients.push({ label, acct: made.id, name: made.name, page, ctx, errors });
    }
    return { clients, svc, port, close, dir };
  } catch (e) {
    await close();
    throw e;
  }
}

/** Each client's own online peer id. */
export const peerIdOf = (c) => c.page.evaluate(() => window.__two.online()?.id ?? null);

/**
 * The windows a fresh guest meets first, answered: the classic quick start composes a character with no first or
 * last name, so the name window opens once in the world (src/ui/namePicker.js); then the realm's notices.
 */
export async function settleWindows(c, { first = 'Probe', last = c.label.toUpperCase() } = {}) {
  await c.page.evaluate(async ({ first, last }) => {
    const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
    const shown = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent);
    const button = (text) => shown('button').find((b) => b.textContent.trim() === text);
    const names = shown('input.ui-input');
    if (names.length >= 2 && button('Done')) {
      for (const [i, v] of [[0, first], [1, last]]) { names[i].value = v; names[i].dispatchEvent(new Event('input', { bubbles: true })); }
      button('Done').click();
      await wait(3000);
    }
    for (let k = 0; k < 4 && button('✕'); k++) { button('✕').click(); await wait(1500); }
  }, { first, last });
}

/**
 * Forms one party through the hub: the first client invites each other one by its peer (the hub refuses an invite by
 * account to someone not yet met), and each accepts. Resolves once every client sees every other one's peer as a
 * party mate.
 */
export async function formParty(clients, { timeout = 180000 } = {}) {
  const [lead, ...rest] = clients;
  for (const c of rest) {
    const peer = await until(c.page, () => window.__two.online()?.id ?? null, null, { what: `${c.label}'s peer id`, timeout });
    await until(lead.page, (p) => window.__two.near().some((q) => q.id === p), peer, { what: `${lead.label} seeing ${c.label}`, timeout });
    await until(lead.page, (p) => window.__two.link()?.sendSocial({ k: 'party.invite', peer: p }) ?? false, peer, { what: `${lead.label} inviting ${c.label}`, timeout });
    const party = await until(c.page, () => { const s = window.__two.social(); const inv = s?.liveInvites?.()[0]; return inv?.party ?? null; }, null, { what: `${c.label} hearing the invite`, timeout });
    await until(c.page, (p) => window.__two.link()?.sendSocial({ k: 'party.accept', party: p }) ?? false, party, { what: `${c.label} accepting`, timeout });
  }
  for (const c of clients) {
    await until(c.page, (n) => { const near = window.__two.near(); return near.filter((p) => window.__two.mate(p.id)).length >= n; }, clients.length - 1, { what: `${c.label} seeing its party mates near`, timeout });
  }
}
