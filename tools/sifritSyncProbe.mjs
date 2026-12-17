#!/usr/bin/env node
// E4 end to end: two online players in Sifrit's court must see the same fight. Two players on a local relay
// (tools/lib/onlinePair.mjs, a save in Daggerfall's streets), both walked into the same court and up to her; the seat
// holder stands and runs her copy, the other follows its beat. Each page's director timeline (zone, shape, landing on the relay's shared
// clock) is read every second, and the zones both saw are compared.
// Usage: ARENA2_PATH=<dir> node tools/sifritSyncProbe.mjs  (env: WATCH_S=120 PORT SVC_PORT TOL_MS=200)
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { standPair, until, sleep } from './lib/onlinePair.mjs';

const ROOT = process.env.TREE || fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 5251);
const SVC_PORT = Number(process.env.SVC_PORT || 8874);
const WATCH_S = Number(process.env.WATCH_S || 120);
const TOL_MS = Number(process.env.TOL_MS || 200);

// A probe-only hook beside __dungeonSpawn: the court, the seat, her copy and the director's zones on the shared clock.
export const SIFRIT_SYNC_EDITS = Object.freeze([
  { file: 'src/scenes/worldModes.js', edits: [['    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {', `    window.__sifritHardy = () => { playerEntity.maxHealth = playerEntity.health = 1e7; return true; };   // her zones take a share each: a level-1 probe character would die and leave
    window.__sifritSync = () => {
      const now = tacticsNow(), sh = host.sharedNowMs?.() ?? null, her = (dungeonCtx?.foes ?? []).find((f) => f?.entity?.sifrit && !f.dead);
      return JSON.stringify({ sh, court: mode === 'dungeon' && isSifritArena(dungeonLoc), seat: dungeonCtx?.isAuthority?.() ?? null, loc: dungeonCtx?.locationKey?.() ?? null,
        her: her ? { led: !!dungeonCtx?.isPuppetFoe?.(her), feet: [...her.ai.feet], beat: her.entity.sifritBeat ?? null } : null,
        zones: sifritDirector.timeline().map((z) => ({ ...z, landShared: z.landMs ?? (sh == null ? null : Math.round((z.land - now) * 1000 + sh)) })) });
    };
    window.__dungeonSpawn = (type, dist = 5, fixed = null) => {`]] },
]);

async function main() {
  const pair = await standPair({ root: ROOT, port: PORT, svcPort: SVC_PORT, edits: [{ name: 'sifrit-sync-probe', table: SIFRIT_SYNC_EDITS }], street: true });
  const [a, b] = pair.players.map((p) => ({ ...p, sync: async () => JSON.parse(await p.page.evaluate(() => window.__sifritSync())) }));
  try {
    console.log('== both into the same court');
    for (const p of [a, b]) await p.page.evaluate(() => window.__sifritArena());
    for (const p of [a, b]) await until(p.page, () => JSON.parse(window.__sifritSync()).court, null, { what: `${p.label} in the court`, timeout: 900000, every: 3000 });
    await sleep(8000);
    const [sa, sb] = [await a.sync(), await b.sync()];
    if (sa.loc !== sb.loc) throw new Error(`two courts: ${sa.loc} and ${sb.loc}`);
    const [lead, other] = sa.seat ? [a, b] : [b, a];
    console.log(`   one court (${sa.loc}); ${lead.label} holds the seat and runs her copy`);
    // The seat holder stands her (as edFight does past the rift); the other page's copy comes over the room's lane. Each
    // player walks up to her so the runner's copy sees them.
    await lead.page.evaluate(() => window.__sifritArena('stand'));
    for (const p of [a, b]) await p.page.evaluate(() => window.__sifritHardy());
    const herAt = (await until(lead.page, () => JSON.parse(window.__sifritSync()).her, null, { what: 'her standing', timeout: 120000, every: 2000 })).feet;
    for (const [p, side] of [[lead, 1], [other, -1]]) await p.page.evaluate(([f, k]) => window.__warpTo([f[0] + 5 * k, f[1] + 0.5, f[2] + 3], Math.atan2(-5 * k, -3)), [herAt, side]);
    const herFoes = (p) => p.page.evaluate(() => JSON.stringify(JSON.parse(window.__foes() ?? '[]').filter((f) => f.type === 3072)));
    try {
      await until(other.page, () => JSON.parse(window.__sifritSync()).her?.led === true, null, { what: 'the other page seeing her copy as the seat holder\'s', timeout: 300000, every: 2000 });
      await until(other.page, () => !!JSON.parse(window.__sifritSync()).her?.beat, null, { what: 'her beat heard on the other page', timeout: 300000, every: 2000 });
    } catch (e) {
      for (const p of [lead, other]) console.log(`   ${p.label}: her ${await herFoes(p)}; sync ${JSON.stringify({ ...(await p.sync()), zones: undefined })}`);
      throw e;
    }
    console.log(`== watching ${WATCH_S} s`);
    const seen = { [a.label]: new Map(), [b.label]: new Map() };
    const withdrawn = { [a.label]: 0, [b.label]: 0 };
    let seatMoved = false;   // a page that left the court or handed the seat on (its stand went with it): no verdict on sync
    for (const end = Date.now() + WATCH_S * 1000; Date.now() < end;) {
      { const s0 = await lead.sync(), s1 = await other.sync(); if (!s0.seat || !s0.court || !s1.court) seatMoved = true; for (const p of [a, b]) await p.page.evaluate(() => window.__sifritHardy()); }
      for (const p of [a, b]) {
        const s = await p.sync();
        const key = (z) => `${z.id}@${Math.round(z.landShared / 1000)}`, here = new Set(s.zones.filter((z) => z.landShared != null).map(key));
        for (const [k, z] of seen[p.label]) if (!here.has(k) && z.landShared > s.sh) { seen[p.label].delete(k); withdrawn[p.label]++; }   // withdrawn before it landed
        for (const z of s.zones) if (z.landShared != null) { const k = key(z); if (!seen[p.label].has(k)) seen[p.label].set(k, z); }
      }
      await sleep(1000);
    }
    const zs = (l) => [...seen[l].values()];
    const match = (z, list) => list.find((y) => y.id === z.id && y.shape === z.shape && Math.abs(y.landShared - z.landShared) <= TOL_MS);
    const both = zs(lead.label).filter((z) => match(z, zs(other.label)));
    const onlyLead = zs(lead.label).filter((z) => !match(z, zs(other.label))), onlyOther = zs(other.label).filter((z) => !match(z, zs(lead.label)));
    const worst = Math.max(0, ...both.map((z) => Math.abs(match(z, zs(other.label)).landShared - z.landShared)));
    console.log(`   seen by both: ${both.length} zones (worst landing gap ${worst} ms); only on ${lead.label}: ${onlyLead.map((z) => z.id).join(', ') || 'none'}; only on ${other.label}: ${onlyOther.map((z) => z.id).join(', ') || 'none'}; withdrawn ${JSON.stringify(withdrawn)}`);
    const errors = [...a.errors, ...b.errors];
    if (errors.length) console.log(`== page errors: ${errors.slice(0, 6).join(' | ')}`);
    if (seatMoved) console.log('   a page left the court or the seat moved during the watch: the run says nothing about the fight');
    const ok = !seatMoved && both.length >= 12 && !onlyLead.length && !onlyOther.length && !errors.length;
    console.log(`\n${ok ? 'PASS' : 'FAIL'}: the two pages ${ok ? 'saw one fight' : 'did not see one fight'}`);
    return ok;
  } finally { await pair.close(); }
}

if (isMain(import.meta.url)) {
  main().then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(`\nthe sifrit sync probe failed: ${e?.stack ?? e}`); process.exit(2); });
}
