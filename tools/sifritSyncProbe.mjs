#!/usr/bin/env node
// E4 end to end: two online players in Sifrit's court must see the same fight. A local relay and account service,
// two guest characters on one composed save, both walked into the same court; the seat holder stands her, the other
// sees her copy as a puppet. Each page's director timeline (zone, shape, landing on the relay's shared clock) is read
// every second, and the zones both saw are compared.
// Usage: ARENA2_PATH=<dir> node tools/sifritSyncProbe.mjs  (env: WATCH_S=120 PORT SVC_PORT TOL_MS=200)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { probeTransforms, editsPlugin, waitFrames, SWIFTSHADER_ARGS } from './frameProbe.mjs';
import { ONLINE_PROBE_EDITS } from './onlineFrameProbe.mjs';
import { isMain } from './lib/isMain.mjs';
import { standServices, stopAll, localFetch, botStorage, LOAD_SERVICE } from './loadHarness.mjs';
import { SESSION_KEY, SERVICE_KEY } from '../src/net/accountClient.js';
import { realmIo, realmCreate, createRealmSession } from '../src/saves/realmSaves.js';
import { ACCEPTED } from '../src/net/legalLaw.js';

const ROOT = process.env.TREE || fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 5251);
const SVC_PORT = Number(process.env.SVC_PORT || 8874);
const WATCH_S = Number(process.env.WATCH_S || 120);
const TOL_MS = Number(process.env.TOL_MS || 200);
const W = 480, H = 270;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// A probe-only hook beside __dungeonSpawn: the court, the seat, her copy and the director's zones on the shared clock.
export const SIFRIT_SYNC_EDITS = Object.freeze([
  { file: 'src/scenes/worldModes.js', edits: [['    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {', `    window.__sifritSync = () => {
      const now = tacticsNow(), sh = host.sharedNowMs?.() ?? null, her = (dungeonCtx?.foes ?? []).find((f) => f?.entity?.sifrit && !f.dead);
      return JSON.stringify({ sh, court: mode === 'dungeon' && isSifritArena(dungeonLoc), seat: dungeonCtx?.isAuthority?.() ?? null, loc: dungeonCtx?.locationKey?.() ?? null,
        her: her ? { puppet: !!her.puppet, beat: her.entity.sifritBeat ?? null } : null,
        zones: sifritDirector.timeline().map((z) => ({ ...z, landShared: sh == null ? null : Math.round((z.land - now) * 1000 + sh) })) });
    };
    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {`]] },
]);

let stateDir = null;
const dropState = () => { if (stateDir) { try { rmSync(stateDir, { recursive: true, force: true }); } catch { } stateDir = null; } };
async function until(page, fn, arg, { what, timeout = 600000, every = 1000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error(`${what}: not within ${Math.round(timeout / 1000)} s`);
    await sleep(every);
  }
}
async function launch() {
  try { return await chromium.launch({ args: SWIFTSHADER_ARGS }); } catch (e) {
    if (!existsSync('/opt/pw-browsers/chromium')) throw e;
    return chromium.launch({ args: SWIFTSHADER_ARGS, executablePath: '/opt/pw-browsers/chromium' });
  }
}

async function main() {
  const state = stateDir = mkdtempSync(join(tmpdir(), 'sifrit-sync-probe-'));
  let server = null, browser = null;
  try {
    server = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, plugins: [probeTransforms(), editsPlugin('online-probe-transforms', ONLINE_PROBE_EDITS), editsPlugin('sifrit-sync-probe', SIFRIT_SYNC_EDITS)], server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
    await server.listen();
    const svc = await standServices({ port: SVC_PORT }, state);
    const io = { fetch: localFetch({ port: svc.accountPort, ip: '10.9.9.9' }) };
    browser = await launch();

    console.log('== the first save, composed offline');
    const cctx = await browser.newContext({ viewport: { width: W, height: H } });
    const cpage = await cctx.newPage();
    await cpage.goto(`http://localhost:${PORT}/play/?world&classic&class=1&novideo&shot&play`);
    await until(cpage, () => !!window.__probeSaveText && window.__foes?.() != null && (window.__frame | 0) > 30, null, { what: 'the classic start', timeout: 1800000, every: 2000 });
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
      await page.goto(`http://localhost:${PORT}/play/?world&online&realm=${c.data.id}&load&server=ws://127.0.0.1:${svc.relayPort}&novideo&shot&play`);
      await until(page, () => window.__foes?.() != null && (window.__frame | 0) > 30 && window.__probeOnline?.()?.status === 'open', null, { what: `${label}'s online boot`, timeout: 1800000, every: 5000 });
      console.log(`   ${label} online`);
      return { label, page, errors, sync: async () => JSON.parse(await page.evaluate(() => window.__sifritSync())) };
    };
    const a = await player('first'), b = await player('second');
    console.log('== both into the same court');
    for (const p of [a, b]) await p.page.evaluate(() => window.__sifritArena());
    for (const p of [a, b]) await until(p.page, () => JSON.parse(window.__sifritSync()).court, null, { what: `${p.label} in the court`, timeout: 900000, every: 3000 });
    await sleep(8000);
    const [sa, sb] = [await a.sync(), await b.sync()];
    if (sa.loc !== sb.loc) throw new Error(`two courts: ${sa.loc} and ${sb.loc}`);
    const [lead, other] = sa.seat ? [a, b] : [b, a];
    console.log(`   one court (${sa.loc}); ${lead.label} holds the seat and stands her`);
    await lead.page.evaluate(() => window.__sifritArena('stand'));
    await until(other.page, () => JSON.parse(window.__sifritSync()).her?.puppet === true, null, { what: 'her copy on the other page', timeout: 300000, every: 2000 });
    await until(other.page, () => !!JSON.parse(window.__sifritSync()).her?.beat, null, { what: 'her beat heard on the other page', timeout: 300000, every: 2000 });

    console.log(`== watching ${WATCH_S} s`);
    const seen = { [a.label]: new Map(), [b.label]: new Map() };
    for (const end = Date.now() + WATCH_S * 1000; Date.now() < end;) {
      for (const p of [a, b]) {
        const s = await p.sync();
        for (const z of s.zones) if (z.landShared != null) { const k = `${z.id}@${Math.round(z.landShared / 1000)}`; if (!seen[p.label].has(k)) seen[p.label].set(k, z); }
      }
      await sleep(1000);
    }
    const zs = (l) => [...seen[l].values()];
    const match = (z, list) => list.find((y) => y.id === z.id && y.shape === z.shape && Math.abs(y.landShared - z.landShared) <= TOL_MS);
    const both = zs(lead.label).filter((z) => match(z, zs(other.label)));
    const onlyLead = zs(lead.label).filter((z) => !match(z, zs(other.label))), onlyOther = zs(other.label).filter((z) => !match(z, zs(lead.label)));
    const worst = Math.max(0, ...both.map((z) => Math.abs(match(z, zs(other.label)).landShared - z.landShared)));
    console.log(`   seen by both: ${both.length} zones (worst landing gap ${worst} ms); only on ${lead.label}: ${onlyLead.map((z) => z.id).join(', ') || 'none'}; only on ${other.label}: ${onlyOther.map((z) => z.id).join(', ') || 'none'}`);
    const errors = [...a.errors, ...b.errors];
    if (errors.length) console.log(`== page errors: ${errors.slice(0, 6).join(' | ')}`);
    const ok = both.length >= 5 && !onlyLead.length && !onlyOther.length && !errors.length;
    console.log(`\n${ok ? 'PASS' : 'FAIL'}: the two pages ${ok ? 'saw one fight' : 'did not see one fight'}`);
    return ok;
  } finally {
    try { await browser?.close(); } catch { }
    try { await server?.close(); } catch { }
    try { stopAll(); } finally { dropState(); }
  }
}

if (isMain(import.meta.url)) {
  for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143]]) process.on(sig, () => { try { stopAll(); } finally { dropState(); process.exit(code); } });
  main().then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(`\nthe sifrit sync probe failed: ${e?.stack ?? e}`); try { stopAll(); } finally { dropState(); process.exit(2); } });
}
