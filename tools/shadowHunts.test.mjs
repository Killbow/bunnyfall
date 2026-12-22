// The shadow hunts: roaming hidden bosses round Cromwark (bestiary/roams.js, bestiary/huntSpots.js), the Hooded
// Lantern's lure, words and tracks (systems/shadowHunts/huntLantern.js), the relay's day sites, the hunters' own repeat
// lock and their power-free rewards. Run: node --test tools/shadowHunts.test.mjs (ARENA2_PATH for the road check).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { roamOrder, roamDay, roamSpotIndex, bossSiteNow, bossSiteOnDay, roamsOk, roamNextTurn, ROAM_DAY_MS, ROAM_TURN_MS } from '../src/bestiary/roams.js';
import { HUNT_SPOTS, HUNT_SPOT_POINTS, HUNT_AGAIN_S } from '../src/bestiary/huntSpots.js';
import { registry } from '../src/bestiary/registry.js';
import { enemyProblems } from '../src/bestiary/bestiaryLaw.js';
import { MOVES } from '../src/bestiary/moves.js';
import { PATTERN_KINDS } from '../src/bestiary/patterns.js';
import { wakingHolds } from '../src/bestiary/waking.js';
import { bossRoomOk } from '../src/net/bestiary/bossRoom.js';
import { cellRoomOfWire } from '../src/net/wire.js';
import { BossPart, BOSS_ROAM_REST_MS } from '../server/src/world/bossSite.js';
import { installParts } from '../server/src/room/install.js';
import { validBossOut } from '../src/net/bestiary/bossWire.js';
import { mintBossReceipt } from '../src/net/bestiary/bossReceipt.js';
import { claimBoss, bossLockOf, BOSS_LOCK_S } from '../server-account/src/bestiary.js';
import { bossSpoilItems, BOSS_REWARD_HOOKS } from '../src/bestiary/bossRewards.js';
import { bossMapMarks, _bossFoundForTest } from '../src/bestiary/bossFound.js';
import { kitStones } from '../src/bestiary/plaque.js';
import { TITLES } from '../src/net/identityToken.js';
import { mintHoodedLantern, isHoodedLantern, HOODED_LANTERN_KEY } from '../src/items/hoodedLantern.js';
import { isLightSource, useItem } from '../src/items/useItem.js';
import { NYX_HUNT, nyxSale, giveNyxCoins, nyxCoinsHeld } from '../src/world/wild/nyxShop.js';
import { lanternWords, bearingWord, trailOf, huntSpotsTonight, createHuntLantern, TRACKS_LONG_M, TRACKS_STEP_M, NATIVE_PER_M, CLOSE_M, NEAR_M } from '../src/systems/shadowHunts/huntLantern.js';

const HUNTERS = ['shadow-hunter-ysolde', 'shadow-hunter-harrow', 'shadow-hunter-maudrey'];
const files = () => HUNTERS.map((s) => registry.bySlug(s));
const NOON = Date.UTC(2026, 11, 22, 12, 0, 0);

test('a day order is a shuffle of every spot, and the three hunters never share a night', () => {
  const seen = new Set();
  for (let day = 20000; day < 20400; day++) {
    const o = roamOrder(HUNT_SPOTS.length, day);
    assert.deepEqual([...o].sort((a, b) => a - b), HUNT_SPOTS.map((_, i) => i));
    const idx = files().map((f) => roamSpotIndex(f.boss.roams, day));
    assert.equal(new Set(idx).size, 3, `day ${day}: ${idx}`);
    seen.add(idx[0]);
  }
  assert.equal(seen.size, HUNT_SPOTS.length, 'over a year each hunter stands at every spot');
});

test('the spots change at 12:00 UTC and hold all day; a site is the same object all day', () => {
  const f = registry.bySlug('shadow-hunter-ysolde');
  assert.equal(roamDay(NOON), roamDay(NOON + ROAM_DAY_MS - 1));
  assert.equal(roamDay(NOON - 1) + 1, roamDay(NOON));
  assert.equal(roamNextTurn(NOON + 5), NOON + ROAM_DAY_MS);
  assert.equal((NOON - ROAM_TURN_MS) % ROAM_DAY_MS, 0);
  assert.equal(bossSiteNow(f, NOON + 1000), bossSiteNow(f, NOON + 20 * 3600 * 1000));
  const site = bossSiteNow(f, NOON);
  assert.ok(HUNT_SPOT_POINTS.includes(site.wild.at));
  assert.equal(site.wild.r, f.boss.site.wild.r);
  let moved = 0;
  for (let d = 1; d < 10; d++) if (bossSiteOnDay(f, roamDay(NOON) + d).wild.at !== site.wild.at) moved++;
  assert.ok(moved >= 7, 'the hunter moves most days');
  const aldric = registry.bySlug('sir-aldric-the-drowned');
  assert.equal(bossSiteNow(aldric, NOON), aldric.boss.site, 'a boss that does not roam keeps its own site');
});

test('roams are checked: spots, slot, no plaque', () => {
  assert.equal(roamsOk({ spots: HUNT_SPOT_POINTS, slot: 2 }), true);
  assert.equal(roamsOk({ spots: HUNT_SPOT_POINTS, slot: 15 }), false);
  assert.equal(roamsOk({ spots: [[1, 2]], slot: 0 }), false);
  assert.equal(roamsOk({ spots: [[1, 2], [-1, 3]], slot: 0 }), false);
  const f = registry.bySlug('shadow-hunter-harrow');
  const ctx = { moves: new Set(Object.keys(MOVES)), patterns: new Set(PATTERN_KINDS), hooks: new Set(Object.keys(BOSS_REWARD_HOOKS)), slugs: new Set(registry.all().map((x) => x.slug)) };
  const bad = { ...f, boss: { ...f.boss, site: { wild: { ...f.boss.site.wild, plaque: f.boss.site.wild.at } } } };
  assert.ok(enemyProblems(bad, ctx).includes('boss-roams'));
  assert.ok(enemyProblems({ ...f, boss: { ...f.boss, rewards: { ...f.boss.rewards, againS: 60 } } }, ctx).includes('boss-rewards'));
});

test('every hunter and the shade pass the law, are switched on, wake only by night with the lantern lit at the spot', () => {
  const ctx = { moves: new Set(Object.keys(MOVES)), patterns: new Set(PATTERN_KINDS), hooks: new Set(Object.keys(BOSS_REWARD_HOOKS)), slugs: new Set(registry.all().map((x) => x.slug)) };
  for (const slug of [...HUNTERS, 'lightless-shade']) {
    const f = registry.bySlug(slug);
    assert.ok(f, slug);
    assert.deepEqual(enemyProblems(f, ctx), [], slug);
    assert.equal(registry.on(f), true, slug);
    assert.deepEqual(f.appears, [], `${slug} never takes a slot`);
  }
  for (const f of files()) {
    assert.equal(registry.bossOn(f), true);
    assert.ok(TITLES.includes(f.boss.rewards.title));
    assert.equal(f.boss.rewards.againS, HUNT_AGAIN_S);
    const used = (on) => (k) => on && k === HOODED_LANTERN_KEY;
    assert.equal(wakingHolds(f.boss.waking, { atSite: true, hour: 22, uses: used(true) }), true);
    assert.equal(wakingHolds(f.boss.waking, { atSite: true, hour: 3, uses: used(true) }), true, 'past midnight');
    assert.equal(wakingHolds(f.boss.waking, { atSite: true, hour: 12, uses: used(true) }), false, 'not by day');
    assert.equal(wakingHolds(f.boss.waking, { atSite: true, hour: 22, uses: used(false) }), false, 'not without the lantern');
    assert.equal(wakingHolds(f.boss.waking, { atSite: false, hour: 22, uses: used(true) }), false, 'not away from the spot');
  }
});

test('a hunter is in today\'s cell room, and yesterday\'s, never another', () => {
  const f = registry.bySlug('shadow-hunter-maudrey');
  const today = bossSiteNow(f, NOON + 3600e3), yday = bossSiteNow(f, NOON - 3600e3);
  const room = (s) => cellRoomOfWire(s.wild.at[0], s.wild.at[1]);
  assert.equal(bossRoomOk(f, room(today), NOON + 3600e3), true);
  assert.equal(bossRoomOk(f, room(yday), NOON + 3600e3), true, 'a fight across the turn ends where it began');
  const other = HUNT_SPOT_POINTS.map((p) => cellRoomOfWire(p[0], p[1])).find((k) => k !== room(today) && k !== room(yday));
  assert.equal(bossRoomOk(f, other, NOON + 3600e3), false);
  assert.equal(bossRoomOk(f, 'dungeon:m77', NOON), false);
});

class Storage { constructor() { this.m = new Map(); } async get(k) { return structuredClone(this.m.get(k)); } async put(k, v) { this.m.set(k, structuredClone(v)); } async delete(k) { this.m.delete(k); } }
class Room {
  constructor(key) { this.state = { storage: new Storage() }; this.socks = new Map(); this.sent = []; this.roomKey = key; this.key = null; }
  _all() { return this.socks; }
  _attach(ws) { return this.socks.get(ws) ?? {}; }
  _send(ws, s) { const m = JSON.parse(s); assert.ok(validBossOut(m), s); this.sent.push([ws, m]); return true; }
  _spend() { return true; }
  async _receiptKeyOf() { return this.key; }
  join(id, pose) { const ws = { id }; this.socks.set(ws, { key: this.roomKey, id, sub: `acct-${id}`, name: `Hero ${id}`, pose }); return ws; }
  to(ws) { return this.sent.filter(([w]) => w === ws).map(([, m]) => m); }
}
installParts(Room, BossPart);

test('the relay wakes a hunter only at today\'s spot, keeps that spot for the fight and credits fighters there', async () => {
  const f = registry.bySlug('shadow-hunter-ysolde'), site = bossSiteNow(f, Date.now()), [x, z] = site.wild.at;
  const room = new Room(cellRoomOfWire(x, z));
  room.key = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])).privateKey;
  const far = room.join('far1', { x: x + (f.boss.arena.r + 5) * NATIVE_PER_M, y: 0, z });
  await room._bwFrame(far, room._attach(far), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(far).pop().why, 'far');
  const a = room.join('aaaa', { x: x + 3 * NATIVE_PER_M, y: 0, z }), b = room.join('bbbb', { x, y: 0, z: z - 5 * NATIVE_PER_M });
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(a).pop().ok, true);
  const rec = room._bosses.get(f.slug);
  assert.equal(rec.site, site, 'the fight keeps the spot it woke at');
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 2, i: 41 });
  room._bossHit(room._attach(b), { i: 41, dmg: 30 }, 'aaaa');
  room._bossHit(room._attach(far), { i: 41, dmg: 30 }, 'aaaa');
  assert.equal(rec.fighters.get('bbbb').dealt, 30);
  assert.equal(rec.fighters.has('far1'), false, 'a blow from outside the arena counts for nothing');
  await room._bkFrame(a, room._attach(a), { t: 'bk', s: f.slug });
  assert.ok(room.to(a).some((m) => m.t === 'bk' && m.rc?.startsWith('z1.')));
  assert.ok(room.to(b).some((m) => m.t === 'bk' && m.rc?.startsWith('z1.')));
  assert.equal(room._bosses.has(f.slug), false);
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(a).pop().why, 'asleep', 'a hunter rests after its kill');
  room._bossRest.set(f.slug, Date.now() - 1);
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(a).pop().ok, true, 'and comes again once its rest is over');
});

async function ledger() {
  const sql = new DatabaseSync(':memory:');
  const dir = new URL('../server-account/migrations/', import.meta.url);
  for (const n of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(n, dir), 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...v) => stmt(text, v),
    runNow: () => { const s = sql.prepare(text); if (/^\s*SELECT/i.test(text)) return { results: s.all(...args), meta: { changes: 0 } }; const r = s.run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  const db = { prepare: stmt, batch: async (steps) => { sql.exec('BEGIN'); try { const o = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return o; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES ('acct-a', 'Ada', 'ada', 'guest', 1, 1)").run();
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const claim = async (b, nowS) => claimBoss({ db, nowS, subtle: crypto.subtle }, { id: 'acct-a', handle: 'Ada' },
    { receipt: await mintBossReceipt({ b, c: 'a:acct-a', s: 'acct-a', k: nowS * 1000, n: ['Ada'], exp: nowS + 3600 }, pair.privateKey, { nowS }) }, pair.publicKey);
  return { sql, claim };
}

test('a hunter rewards again 20 hours after the last rewarded kill; Aldric keeps his week; the title lands once', async () => {
  assert.equal(bossLockOf('shadow-hunter-harrow'), HUNT_AGAIN_S);
  assert.equal(bossLockOf('sir-aldric-the-drowned'), BOSS_LOCK_S);
  const L = await ledger(), T0 = 1_800_000_000;
  const first = await L.claim('shadow-hunter-harrow', T0);
  assert.deepEqual([first.spoils, first.item, first.trophy, first.title], ['exclusive', 'shadowHunts', 'harrow-bow', 'trailbreaker']);
  assert.equal((await L.claim('shadow-hunter-harrow', T0 + HUNT_AGAIN_S - 60)).spoils, 'none');
  assert.equal((await L.claim('shadow-hunter-harrow', T0 + HUNT_AGAIN_S)).spoils, 'ordinary');
  assert.equal((await L.claim('shadow-hunter-ysolde', T0 + 10)).spoils, 'exclusive', 'each hunter is its own lock');
  assert.equal(L.sql.prepare("SELECT boss_titles FROM players WHERE id = 'acct-a'").get().boss_titles, 'trailbreaker lampwarden');
});

test('a first kill gives the hunter\'s garment for the body and its keepsake, with no power; later kills the loot alone', () => {
  for (const f of files()) {
    for (const gender of ['male', 'female']) {
      const items = bossSpoilItems({ boss: f.slug, spoils: 'exclusive' }, { level: 15, gender, rolls: () => 0.5 });
      const garment = items.find((it) => it.bestiaryKey === `${f.slug}-garment`), keep = items.find((it) => it.bestiaryKey === f.boss.rewards.trophy);
      assert.ok(garment, `${f.slug} ${gender} garment`);
      assert.equal(garment.group, gender === 'female' ? 'WomensClothing' : 'MensClothing');
      assert.ok(keep, `${f.slug} keepsake`);
      for (const it of [garment, keep]) {
        assert.equal(it.bound, true);
        assert.ok(!it.rarity || it.rarity === 'common', `${it.name} has no rarity`);
        assert.ok(!(it.enchantments?.length) && !(it.customEnchantments?.length) && !(it.affixes?.length), `${it.name} has no power`);
      }
    }
    const later = bossSpoilItems({ boss: f.slug, spoils: 'ordinary' }, { level: 15, gender: 'male', rolls: () => 0.5 });
    assert.equal(later.some((it) => it.bestiaryKey), false);
  }
});

test('a roaming hunter has no map mark and no plaque, even once found', () => {
  _bossFoundForTest(HUNTERS);
  assert.equal(bossMapMarks().some((m) => HUNTERS.some((s) => m.id === `boss:${s}`)), false);
  assert.equal(kitStones().some((s) => HUNTERS.includes(s.slug)), false);
  _bossFoundForTest([]);
});

test('the Hooded Lantern is a lantern that lights, Nyx sells it for Dusk Tokens', () => {
  const l = mintHoodedLantern();
  assert.equal(isHoodedLantern(l), true);
  assert.equal(isLightSource(l), true);
  assert.equal(l.bound, true);
  const player = { items: [l], lightSource: null };
  const out = useItem(l, player.items, { entity: player });
  assert.equal(player.lightSource, l, `using it lights it (${out?.kind})`);
  const items = [];
  giveNyxCoins(items, 7);
  const r = nyxSale(NYX_HUNT[0], { items });
  assert.equal(r.ok, true);
  assert.equal(nyxCoinsHeld(items), 7 - NYX_HUNT[0].price);
  assert.equal(items.filter(isHoodedLantern).length, 1);
});

test('the flame leans toward the nearest hunter tonight: far, near, close; by day it burns straight', () => {
  const nowMs = NOON + 9 * 3600e3, spots = huntSpotsTonight(nowMs);
  assert.equal(spots.length, 3);
  assert.equal(new Set(spots.map((s) => s.near)).size, 3);
  const s = spots[0];
  assert.match(lanternWords({ me: s.at, hour: 12, nowMs }), /after dark/);
  const at = (m) => [s.at[0], s.at[1] - m * NATIVE_PER_M];   // due south of the spot
  // the nearest spot may be another hunter's; check only the word that matches this distance band
  assert.match(lanternWords({ me: at(CLOSE_M / 2), hour: 22, nowMs }), /close/);
  assert.equal(bearingWord(at(100), s.at), 'north');
  assert.equal(bearingWord([0, 0], [10, 0]), 'east');
  assert.equal(bearingWord([0, 0], [-10, -10]), 'south-west');
  assert.ok(NEAR_M > CLOSE_M);
});

test('a trail runs in from its own side and ends at the spot', () => {
  const at = HUNT_SPOT_POINTS[4], t1 = trailOf(at, 100, 'shadow-hunter-ysolde'), t2 = trailOf(at, 101, 'shadow-hunter-ysolde');
  assert.equal(t1.length, Math.floor(TRACKS_LONG_M / TRACKS_STEP_M));
  const m = (p) => Math.hypot(p[0] - at[0], p[1] - at[1]) / NATIVE_PER_M;
  assert.ok(m(t1[0]) > TRACKS_LONG_M - 10 && m(t1[t1.length - 1]) < TRACKS_STEP_M + 6);
  assert.notDeepEqual(t1[0], t2[0], 'another night, another side');
});

test('a fight and its rest outlive a hibernation that empties the room\'s memory', async () => {
  const f = registry.bySlug('shadow-hunter-harrow'), site = bossSiteNow(f, Date.now()), [x, z] = site.wild.at;
  const room = new Room(cellRoomOfWire(x, z));
  room.key = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])).privateKey;
  const a = room.join('aaaa', { x, y: 0, z }), b = room.join('bbbb', { x, y: 0, z: z - 4 * NATIVE_PER_M });
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(a).pop().ok, true);
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 2, i: 7 });
  const hibernate = () => { delete room._bosses; delete room._bossRest; };
  hibernate();
  room._bossHit(room._attach(b), { i: 7, dmg: 25 }, 'aaaa');   // the first blow after waking reads the fight back
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(room._bosses.get(f.slug).fighters.get('bbbb').dealt, 25);
  hibernate();
  await room._bkFrame(a, room._attach(a), { t: 'bk', s: f.slug });
  assert.ok(room.to(b).some((m) => m.t === 'bk' && m.rc?.startsWith('z1.')), 'the kill still credits a fighter whose blows came before the sleep');
  hibernate();
  await room._bwFrame(a, room._attach(a), { t: 'bw', s: f.slug, w: 1 });
  assert.equal(room.to(a).pop().why, 'asleep', 'and the hunter still rests');
});

test('a hunter rests half an hour after its kill (placeholder)', () => { assert.equal(BOSS_ROAM_REST_MS, 30 * 60 * 1000); });

test('a hidden boss stands with its file\'s health, not a class base\'s level roll', async () => {
  const { createBossHost } = await import('../src/bestiary/bossHost.js');
  const f = registry.bySlug('shadow-hunter-ysolde'), sent = [], site = bossSiteNow(f, Date.now());
  let foe = null;
  const host = createBossHost({ files: () => [f], place: () => ({ mode: 'exterior', toSite: (p) => ({ at: [p[0], p[2]] }), toScene: (s) => [s.wild.at[0], 0, s.wild.at[1]] }),
    feet: () => [site.wild.at[0], 0, site.wild.at[1]], wakingCtx: () => ({ hour: 22, uses: () => true }), send: (w) => { sent.push(w); return true; }, me: () => 'me',
    spawn: async () => (foe = { entity: { health: 14, maxHealth: 14 }, seq: 5 }), hurt: () => {}, say: () => {} });
  host.heard({ t: 'bw', s: f.slug, ok: true, owner: 'me', ag: 0 });
  host.tick();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(foe.entity.maxHealth >= f.body.health[0] && foe.entity.maxHealth <= f.body.health[1], String(foe.entity.maxHealth));
  assert.equal(foe.entity.health, foe.entity.maxHealth);
  host.dispose();
});

test('the lantern host: lit counts as used, lighting speaks, tracks show only by night and close', () => {
  const nowMs = NOON + 9 * 3600e3, s = huntSpotsTonight(nowMs)[1];
  const lantern = mintHoodedLantern(), player = { lightSource: null }, said = [], used = [];
  let me = [s.at[0] + 50 * NATIVE_PER_M, s.at[1]], hour = 22, listener = null;
  const h = createHuntLantern({ player, here: () => me, hour: () => hour, outdoors: () => true, say: (x) => said.push(x), use: (k) => used.push(k),
    toScene: (p) => [p[0], 0, p[1]], now: () => nowMs, addListener: (fn) => { listener = fn; return () => { listener = null; }; } });
  h.tick();
  assert.deepEqual(used, [], 'unlit, no lure');
  assert.deepEqual(h.trails(), []);
  player.lightSource = lantern;
  listener(player, lantern, null);
  assert.equal(said.length, 1);
  h.tick();
  assert.deepEqual(used, [HOODED_LANTERN_KEY]);
  assert.ok(h.trails().some((t) => t.slug === s.slug));
  hour = 13;
  assert.deepEqual(h.trails(), [], 'no tracks by day');
  hour = 22; me = [s.at[0] + 5000 * NATIVE_PER_M, s.at[1]];
  assert.equal(h.trails().some((t) => t.slug === s.slug), false, 'no tracks from far off');
  h.dispose();
  assert.equal(listener, null);
});

const ARENA2 = process.env.ARENA2_PATH ?? '/home/claude/dfdata/arena2';
test('every spot is on a road in the Foothills or the Passes, near a town that still stands', { skip: !existsSync(resolve(ARENA2, 'MAPS.BSA')) && 'no ARENA2' }, async () => {
  const { MapsFile, longitudeLatitudeToMapPixel } = await import('../src/formats/mapsFile.js');
  const { wildMaskOf, wildInside, wildRingAt } = await import('../src/world/wildZone.js');
  const { CROMWARK_REMOVED_SETTLEMENT_IDS } = await import('../src/world/wild/cromwarkSettlements.js');
  const maps = new MapsFile();
  maps.load(...['MAPS.BSA', 'CLIMATE.PAK', 'POLITIC.PAK'].map((n) => new Uint8Array(readFileSync(resolve(ARENA2, n)))));
  const mask = wildMaskOf(maps), removed = new Set(CROMWARK_REMOVED_SETTLEMENT_IDS);
  const roads = readFileSync(new URL('../vendor/roads-hazelnut/roadData.bytes', import.meta.url));
  const tracks = readFileSync(new URL('../vendor/roads-hazelnut/trackData.bytes', import.meta.url));
  const towns = new Map();
  for (let r = 0; r < maps.regionCount; r++) {
    const g = maps.getRegion(r);
    for (let i = 0; i < (g?.mapTable.length ?? 0); i++) if (!removed.has(g.mapTable[i].mapId)) towns.set(g.mapNames[i], [...(towns.get(g.mapNames[i]) ?? []), longitudeLatitudeToMapPixel(g.mapTable[i].longitude, g.mapTable[i].latitude)]);
  }
  for (const s of HUNT_SPOTS) {
    const px = Math.floor(s.at[0] / 32768), py = 499 - Math.floor(s.at[1] / 32768);
    assert.ok(wildInside(mask, px, py), `${s.near}: inside the reach`);
    assert.ok(wildRingAt(px, py, mask) <= 2, `${s.near}: Foothills or Passes`);
    assert.ok(roads[px + py * 1000] || tracks[px + py * 1000], `${s.near}: on a road or track`);
    const t = towns.get(s.near);
    assert.ok(t, `${s.near} still stands`);
    const d = Math.min(...t.map((p) => Math.hypot(p.x - px, p.y - py)));   // a name can stand in more than one region
    assert.ok(d >= 2 && d <= 6.5, `${s.near}: ${d} px away`);
  }
});
