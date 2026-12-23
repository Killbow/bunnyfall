// Rain catching: the Rain Bucket's law, the service's claim, the distilling work, and the client kind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RAIN_BUCKET, RAIN_KEY, RAIN_BUCKET_HOLDS, RAIN_UNIT_S, RAIN_CATCHES_PER_DAY, RAIN_KEEP_DAYS,
  rainKey, rainUnits, rainUnitsOk, rainDayOk, rainFalls, rainNear,
} from '../src/net/rainLaw.js';
import { parseNodeKey } from '../src/net/nodeLaw.js';
import { smeltRecipe, WORK_RECIPES, DISTIL_IN, minedMaterial } from '../src/net/professionLaw.js';
import { CHAIN_WORKS } from '../src/net/chainLaw.js';
import { POTIONS } from '../src/net/alchemyLaw.js';
import { templateByIndex } from '../src/items/itemTemplates.js';
import { rainBucketItemsForGroup, PROF_ITEM_GROUP } from '../src/professions/profTemplates.js';

const nowS = 1_800_000_000, day = Math.floor(nowS / 86400);
const ID = '0123456789ab';

test('a rain node key reads back only in its one spelling', () => {
  const key = rainKey({ x: 120, y: 200, day, id: ID });
  assert.deepEqual(parseNodeKey(key), { kind: 'rain', x: 120, y: 200, day, id: ID });
  assert.equal(parseNodeKey(`rain:0120:200:${day}:${ID}`), null);
  assert.equal(parseNodeKey(`rain:120:200:${day}:0123456789AB`), null);
  assert.equal(parseNodeKey(`rain:120:200:${day}:${ID}0`), null);
});

test('the bucket fills one Rain Water a minute of rain, up to what it holds', () => {
  assert.equal(rainUnits(0), 0);
  assert.equal(rainUnits(RAIN_UNIT_S - 1), 0);
  assert.equal(rainUnits(RAIN_UNIT_S), 1);
  assert.equal(rainUnits(RAIN_UNIT_S * 99), RAIN_BUCKET_HOLDS);
  assert.ok(rainUnitsOk(1) && rainUnitsOk(RAIN_BUCKET_HOLDS));
  assert.ok(!rainUnitsOk(0) && !rainUnitsOk(RAIN_BUCKET_HOLDS + 1) && !rainUnitsOk(1.5) && !rainUnitsOk('2'));
  assert.ok(rainFalls('rain') && rainFalls('thunder'));
  assert.ok(!rainFalls('snow') && !rainFalls('cloudy') && !rainFalls('rain', 0.8));
  assert.ok(rainNear({ x: 10, y: 10 }, { x: 11, y: 9 }) && !rainNear({ x: 10, y: 10 }, { x: 12, y: 10 }) && !rainNear(null, { x: 1, y: 1 }));
  assert.ok(rainDayOk(day, day) && rainDayOk(day - RAIN_KEEP_DAYS, day));
  assert.ok(!rainDayOk(day + 1, day) && !rainDayOk(day - RAIN_KEEP_DAYS - 1, day));
});

test('the Rain Bucket is a lawful template, shelved online beside the knife', () => {
  const row = templateByIndex(RAIN_BUCKET.templateIndex);
  assert.equal(row?.name, 'Rain Bucket');
  assert.equal(row?.custom, true);
  assert.deepEqual(rainBucketItemsForGroup('Weapons'), []);
  assert.ok(Array.isArray(rainBucketItemsForGroup(PROF_ITEM_GROUP)));
});

test('distilling turns two Rain Water into one Pure Water at an alchemy station, and chains for a brew', () => {
  const r = smeltRecipe('distil:water');
  assert.ok(r && WORK_RECIPES.includes(r));
  assert.equal(r.station, 'alchemy');
  assert.equal(r.out, 'reagent:pure-water');
  assert.deepEqual(r.inputs, [{ key: RAIN_KEY, n: DISTIL_IN }]);
  assert.equal(r.xp, null);
  assert.ok(minedMaterial(r.out) && minedMaterial(RAIN_KEY));
  assert.ok(CHAIN_WORKS.includes(r), 'a brew short of Pure Water may distil it from Rain Water');
  // Both waters are real ingredients of the classic recipes.
  assert.ok(POTIONS.some((p) => p.ingredients.includes(59)) && POTIONS.some((p) => p.ingredients.includes(60)));
});

async function service() {
  const { d1Sqlite } = await import('./lib/d1Sqlite.mjs');
  const { harvestNode } = await import('../server-account/src/profHarvest.js');
  const { db, sqlite } = d1Sqlite();
  sqlite.exec("INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES ('p1', 'Catcher', 'Catcher', 1, 1)");
  let n = 0;
  let rid = 0;
  const ctx = { db, nowS, rand: () => ((n++ * 0.37) % 1) };
  const empty = (body = {}) => harvestNode(ctx, { id: 'p1', handle: 'Catcher' }, { PROFESSIONS_OPEN: 'on' }, {
    character: 'char-0001', kind: 'water', climate: 231, region: 17, at: nowS, rid: `rid-rain-${String(++rid).padStart(8, '0')}`, ...body,
  });
  const held = () => Number(sqlite.prepare("SELECT COALESCE(SUM(qty), 0) AS q FROM prof_stores WHERE material = ?1 AND origin = 'own'").get(RAIN_KEY).q);
  empty.ctx = ctx;
  return { empty, held, sqlite };
}
const idOf = (i) => i.toString(16).padStart(12, '0');

test('the service puts an emptied bucket into the Stores once, with no experience', async () => {
  const { empty, held, sqlite } = await service();
  const node = rainKey({ x: 120, y: 200, day: day - 2, id: ID });
  const r = await empty({ node, act: { units: 3 } });
  assert.equal(r.error, undefined, JSON.stringify(r));
  assert.equal(r.qty, 3);
  assert.equal(r.xp, 0);
  assert.equal(r.material, RAIN_KEY);
  assert.equal(held(), 3);
  assert.equal(Number(sqlite.prepare("SELECT COUNT(*) AS n FROM prof_tracks WHERE xp > 0").get().n), 0);
  const again = await empty({ node, act: { units: 3 } });
  assert.equal(again.error, 'node-taken', 'one bucket, emptied once');
  assert.equal(held(), 3);
});

test('the service refuses an empty, overfull, or stale bucket', async () => {
  const { empty, held } = await service();
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day, id: ID }), act: { units: 0 } })).error, 'prof-rain-empty');
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day, id: ID }), act: { units: RAIN_BUCKET_HOLDS + 1 } })).error, 'prof-rain-empty');
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day, id: ID }) })).error, 'prof-rain-empty');
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day: day - RAIN_KEEP_DAYS - 1, id: ID }), act: { units: 2 } })).error, 'rain-old');
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day: day + 1, id: ID }), act: { units: 2 } })).error, 'rain-old');
  assert.equal((await empty({ node: rainKey({ x: 120, y: 200, day, id: ID }), kind: 'fish', act: { units: 2 } })).error, 'prof-kind');
  assert.equal(held(), 0);
});

test('an account empties at most RAIN_CATCHES_PER_DAY buckets a day', async () => {
  const { empty, held } = await service();
  for (let i = 0; i < RAIN_CATCHES_PER_DAY; i++) {
    const r = await empty({ node: rainKey({ x: 120, y: 200, day, id: idOf(i + 1) }), act: { units: 1 } });
    assert.equal(r.error, undefined, JSON.stringify(r));
  }
  const over = await empty({ node: rainKey({ x: 120, y: 200, day, id: idOf(999) }), act: { units: 1 } });
  assert.equal(over.error, 'rain-day-full');
  assert.equal(held(), RAIN_CATCHES_PER_DAY);
});

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
async function clientKind(over = {}) {
  const { rainKind } = await import('../src/professions/rainHost.js');
  const storage = memoryStorage();
  const restands = [];
  const w = { mode: 'exterior', weather: 'rain', snow: 0, pixel: { x: 120, y: 200 }, free: true, ...over };
  delete w.art;
  const book = { taken: () => false, counting: () => false, gone: () => false, held: () => 0, store: () => ({ own: 0 }), state: { caps: { stores: 100 } }, carrying: () => false };
  const kind = rainKind({ book, host: {
    character: () => 'char-0001', pixel: () => w.pixel, mode: () => w.mode, free: () => w.free, feet: () => [10, 5, 20], yaw: () => 0,
    pixelTranslation: (x, y, out) => { out[0] = 1000; out[1] = 0; out[2] = 2000; return out; }, groundY: () => 4.5,
    ground: () => ({ climate: 231, region: 17 }), day: () => day, weather: () => w.weather, snow: () => w.snow,
    restand: (x, y) => restands.push([x, y]), storage: () => storage, rand: (() => { let r = 0; return () => ((r += 0.37) % 1); })(),
    art: over.art ?? null,
  } });
  return { kind, storage, restands, w };
}

test('a bucket set out outdoors stands in its pixel and fills only in rain with the player near', async () => {
  const { kind, storage, restands, w } = await clientKind();
  const said = kind.setOut();
  assert.match(said, /fills while it rains/);
  const b = kind.bucket();
  assert.equal(b.px, 120); assert.equal(b.py, 200); assert.equal(b.fillS, 0);
  assert.deepEqual(b.local, [10 - 1000, 4.5, 20 + 1.2 - 2000]);
  assert.deepEqual(restands, [[120, 200]]);
  assert.equal(kind.nodesOf({ px: 120, py: 200 }).length, 1);
  assert.equal(kind.nodesOf({ px: 121, py: 200 }).length, 0);
  for (let i = 0; i < 2 * 60 * 10 + 5; i++) kind.frame(0.1, {});
  assert.equal(rainUnits(kind.bucket().fillS), 2);
  w.weather = 'cloudy';
  for (let i = 0; i < 600; i++) kind.frame(0.1, {});
  assert.equal(rainUnits(kind.bucket().fillS), 2, 'no rain, no water');
  w.weather = 'thunder'; w.pixel = { x: 125, y: 200 };
  for (let i = 0; i < 600; i++) kind.frame(0.1, {});
  assert.equal(rainUnits(kind.bucket().fillS), 2, 'too far away');
  w.pixel = { x: 121, y: 201 }; w.mode = 'interior';
  for (let i = 0; i < 6000; i++) kind.frame(0.1, {});
  assert.equal(rainUnits(kind.bucket().fillS), RAIN_BUCKET_HOLDS, 'sheltering in a building nearby still counts, up to what it holds');
  assert.ok(JSON.parse(storage.getItem('bunnyfall.rainBucket.char-0001')).fillS >= RAIN_BUCKET_HOLDS * RAIN_UNIT_S - 5, 'the fill is kept');
});

test('a bucket is not set out indoors, and setting it out again moves it', async () => {
  const { kind, w } = await clientKind({ mode: 'interior' });
  assert.match(kind.setOut(), /open sky/);
  assert.equal(kind.bucket(), null);
  w.mode = 'exterior'; w.weather = 'sunny';
  assert.match(kind.setOut(), /not raining/);
  const first = kind.bucket();
  assert.match(kind.setOut(), /set it out here instead/);
  assert.notEqual(kind.bucket().id, first.id);
});

test('the bucket node asks the Rain Bucket in the pack, picks up empty, and pours what it caught', async () => {
  const { kind } = await clientKind();
  kind.setOut();
  const node = () => kind.nodesOf({ px: 120, py: 200 })[0];
  const bucketItem = { templateIndex: RAIN_BUCKET.templateIndex, currentCondition: 100 };
  assert.equal(kind.plan(node(), { entity: { items: [] } }).ready, false);
  const emptyPlan = kind.plan(node(), { entity: { items: [bucketItem] } });
  assert.equal(emptyPlan.ready, false);
  assert.equal(typeof emptyPlan.open, 'function');
  for (let i = 0; i < 3 * 60 * 10 + 5; i++) kind.frame(0.1, {});
  const plan = kind.plan(node(), { entity: { items: [bucketItem] } });
  assert.equal(plan.ready, true);
  assert.match(plan.rest, /3 of 4/);
  const a = kind.start(node(), plan, { keyLabel: () => 'E' });
  assert.deepEqual(a.ask, { climate: 231, region: 17 });
  assert.equal(a.material, RAIN_KEY);
  for (let i = 0; i < 20; i++) a.act.tick(0.1);
  assert.deepEqual(a.act.report(), { units: 3 });
  kind.answered({ node: node().key, qty: 3 });
  assert.equal(kind.bucket(), null, 'an emptied bucket comes back to the pack');
});

test('the service distils caught Rain Water into Pure Water, two for one, keeping it the player\'s own', async () => {
  const { empty, sqlite } = await service();
  const { smeltAtForge } = await import('../server-account/src/profCraft.js');
  const r = await empty({ node: rainKey({ x: 120, y: 200, day, id: ID }), act: { units: 4 } });
  assert.equal(r.error, undefined, JSON.stringify(r));
  const s = await smeltAtForge(empty.ctx, { id: 'p1', handle: 'Catcher' }, { PROFESSIONS_OPEN: 'on' }, { character: 'char-0001', recipe: 'distil:water', count: 2, rid: 'rid-distil-00000001' });
  assert.equal(s.error, undefined, JSON.stringify(s));
  assert.equal(s.count, 2);
  assert.equal(s.own, 2);
  assert.equal(s.xp, 0);
  const qty = (k) => Number(sqlite.prepare('SELECT COALESCE(SUM(qty), 0) AS q FROM prof_stores WHERE material = ?1').get(k).q);
  assert.equal(qty(RAIN_KEY), 0);
  assert.equal(qty('reagent:pure-water'), 2);
});

test('the new bucket art: one record per fill level, a rain loop only when full and raining', async () => {
  const L = await import('../src/professions/rainArtLaw.js');
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => L.rainArtRecord(n, false)), [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3].map((n) => L.rainArtRecord(n, true)), [0, 1, 2, 3], 'a filling bucket shows its level, not a full one');
  const loop = new Set(Array.from({ length: 24 }, (_, i) => L.rainArtRecord(RAIN_BUCKET_HOLDS, true, i / 24)));
  assert.deepEqual([...loop].sort(), [5, 6, 7, 8]);
  assert.equal(L.RAIN_ART_FILES.length, 9);
  const { existsSync } = await import('node:fs');
  for (const f of L.RAIN_ART_FILES) assert.ok(existsSync(new URL(`../public/art/bunnyfall-rain/${f}.png`, import.meta.url)), f);
  const { pseudoArchiveOwner, pseudoArchiveCollisions } = await import('../src/world/eliteGates/pseudoArchives.js');
  assert.equal(pseudoArchiveOwner(L.RAIN_ART_ARCHIVE)?.name, 'RAIN_ART_ARCHIVE');
  assert.deepEqual(pseudoArchiveCollisions(), []);
});

test('with the art the placed bucket flat follows its fill and loops in rain once full', async () => {
  const L = await import('../src/professions/rainArtLaw.js');
  const uploads = [];
  const { kind, w } = await clientKind({ art: { upload: (a, r) => uploads.push([a, r]) } });
  kind.setOut();
  const node = () => kind.nodesOf({ px: 120, py: 200 })[0];
  const [flat] = kind.flatsOf(node());
  assert.equal(flat.archive, L.RAIN_ART_ARCHIVE);
  assert.equal(flat.record, 0);
  const batch = { record: flat.record };
  flat.pictured(batch);
  assert.equal(uploads.length, L.RAIN_ART_FILES.length, 'every record goes up once');
  for (let i = 0; i < 2 * 60 * 10 + 5; i++) kind.frame(0.1, {});
  assert.equal(batch.record, 2);
  for (let i = 0; i < 3 * 60 * 10; i++) kind.frame(0.1, {});
  const seen = new Set();
  for (let i = 0; i < 20; i++) { kind.frame(0.1, {}); seen.add(batch.record); }
  assert.deepEqual([...seen].sort(), [5, 6, 7, 8], 'full in the rain: the loop plays');
  w.weather = 'sunny';
  kind.frame(0.1, {});
  assert.equal(batch.record, 4, 'full and dry: the full bucket');
});

test('without the art the classic bucket flat stands', async () => {
  const { kind } = await clientKind();
  kind.setOut();
  const [flat] = kind.flatsOf(kind.nodesOf({ px: 120, py: 200 })[0]);
  assert.deepEqual([flat.archive, flat.record], RAIN_BUCKET.icon);
  assert.equal(flat.pictured, undefined);
});
