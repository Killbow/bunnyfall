// Fishing NPCs (src/characters/fishers/): the sprite format, the town's ground grid, lake and dock spots, the day's
// schedule and who fishes. Run: node --test tools/fishers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import zlib from 'node:zlib';
import {
  townGround, findLakeSpots, findDockSpots, spotDay, spotWanted, spotLate, pickFisher, seeded, viewOf, linePoint,
  FISHER_ARCHIVES, FISHER_PEOPLE, MAX_PER_TOWN, TILE, ANIM, WATER_RECORDS,
} from '../src/characters/fishers/fishersLaw.js';
import { decodeFnpc, frameColors } from '../src/characters/fishers/fishersSprites.js';

const sprite = (archive) => decodeFnpc(new Uint8Array(zlib.inflateRawSync(Buffer.from(readFileSync(new URL(`../vendor/fishing-npcs/p${archive}.txt`, import.meta.url), 'utf8').trim(), 'base64'))));

test('every fisher archive decodes into four actions of five views', () => {
  for (const a of FISHER_ARCHIVES) {
    const s = sprite(a);
    assert.equal(s.anims.length, 20, `p${a}`);
    assert.equal(s.anims[ANIM.cast].frames.length, 7);
    assert.equal(s.anims[ANIM.pack].frames.length, 6);
    assert.equal(s.anims[ANIM.fish].frames.length, 4);
    assert.equal(s.anims[ANIM.walk].frames.length, 4);
    assert.ok(s.anims[ANIM.fish].frames[0].floatCm > 0, 'fishing shows the line');
    assert.equal(s.anims[ANIM.walk].frames[0].floatCm, 0, 'walking does not');
  }
  const people = Object.values(FISHER_PEOPLE).flatMap((t) => [...t.men, ...t.women]).sort((x, y) => x - y);
  assert.deepEqual(people, [...FISHER_ARCHIVES]);
});

test('frame colours are bottom row first, index 0 clear', () => {
  const s = sprite(381), a = s.anims[0];
  const c = frameColors(s, 0, 0);
  assert.equal(c.colors.length, a.w * a.h * 4);
  const top = a.frames[0].px[0], bottomRowFirst = c.colors[(a.h - 1) * a.w * 4 + 3];
  assert.equal(bottomRowFirst, top ? 255 : 0);
});

// A block of grass (record 2) with a 4x4 pond of open water in the middle, its rim shallow (record 5).
function pondBlock({ building = false } = {}) {
  const tiles = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => ({ textureRecord: 2 })));
  for (let x = 5; x <= 10; x++) for (let y = 5; y <= 10; y++) tiles[x][y].textureRecord = (x === 5 || x === 10 || y === 5 || y === 10) ? 5 : 0;
  const autoMapData = new Uint8Array(64 * 64);
  if (building) autoMapData.fill(1);
  return { x: 0, y: 0, dfBlock: { rmbBlock: { fldHeader: { groundData: { groundTiles: tiles }, autoMapData } } } };
}

test('the ground grid flips RMB rows to world z and marks built tiles', () => {
  const g = townGround([pondBlock()]);
  assert.equal(g.W, 16); assert.equal(g.H, 16);
  assert.equal(g.rec[(15 - 7) * 16 + 7], 0);
  assert.equal(g.free[0], 1);
  assert.equal(townGround([pondBlock({ building: true })]).free[0], 0);
});

test('a pond gives spots on its shore facing the water, no more than the town keeps', () => {
  const g = townGround([pondBlock()]);
  const out = findLakeSpots(g, seeded(1), () => null);
  assert.equal(out.lakes, 1);
  assert.equal(out.lakeTiles, 36);
  assert.ok(out.spots.length >= 1 && out.spots.length <= Math.min(2, MAX_PER_TOWN));
  for (const s of out.spots) {
    const tx = Math.floor(s.x / TILE), tz = Math.floor(s.z / TILE);
    assert.ok(!WATER_RECORDS.has(g.rec[tz * 16 + tx]), 'stands on land');
    const ax = Math.floor((s.x + s.fx * (TILE + s.extraCast)) / TILE), az = Math.floor((s.z + s.fz * (TILE + s.extraCast)) / TILE);
    assert.ok(WATER_RECORDS.has(g.rec[az * 16 + ax]), 'faces water');
    assert.equal(s.extraCast, TILE, 'beside a shallow rim it casts a tile further');
  }
  if (out.spots.length === 2) assert.ok(Math.hypot(out.spots[0].x - out.spots[1].x, out.spots[0].z - out.spots[1].z) >= 8);
  assert.deepEqual(findLakeSpots(g, seeded(1), () => null).spots, out.spots, 'the same town, the same spots');
});

test('a blocked spot is skipped, a puddle is no lake, and a built shore gives none', () => {
  const g = townGround([pondBlock()]);
  assert.equal(findLakeSpots(g, seeded(1), () => 'bridge').spots.length, 0);
  const puddle = pondBlock();
  for (const col of puddle.dfBlock.rmbBlock.fldHeader.groundData.groundTiles) for (const t of col) if (t.textureRecord === 0) t.textureRecord = 5;
  assert.equal(findLakeSpots(townGround([puddle]), seeded(1), () => null).lakes, 0);
  assert.equal(findLakeSpots(townGround([pondBlock({ building: true })]), seeded(1), () => null).spots.length, 0);
});

test('a dock over open water gives a spot at its end', () => {
  const g = townGround([pondBlock()]);
  // A pier along x from the east shore into the pond at z 45..46, top at 1.
  const deck = (x, z) => (z > 44.5 && z < 46.5 && x > 50 && x < 70 ? 1 : null);
  const seen = [];
  const out = findDockSpots(g, deck, seeded(2), [], (s) => { seen.push(s); return null; });
  assert.equal(out.spots.length, 2, 'two at most');
  for (const s of out.spots) { assert.equal(s.onDeck, true); assert.equal(s.deckY, 1); assert.ok(deck(s.x, s.z) != null); }
  assert.ok(Math.hypot(out.spots[0].x - out.spots[1].x, out.spots[0].z - out.spots[1].z) >= 8);
  const end = seen.find((x) => x.fx === -1);
  assert.ok(end && Math.abs(end.x - 50.6) < 0.3, 'the end of the pier, 0.6 back from its edge, facing the water');
  assert.ok(!seen.some((x) => x.fx === 1), 'never facing back along the pier');
});

test('the day: 80% come, arriving 6:00-8:00 and leaving 18:00-19:30, the same for everyone', () => {
  let shows = 0;
  for (let day = 0; day < 2000; day++) {
    const d = spotDay(1234, day, 0);
    if (d.shows) shows++;
    assert.ok(d.arrive >= 360 && d.arrive <= 480 && d.leave >= 1080 && d.leave <= 1170);
  }
  assert.ok(shows > 1500 && shows < 1700, `${shows}`);
  const a = spotDay(9, 5, 1), b = spotDay(9, 5, 1);
  assert.deepEqual([a.shows, a.arrive, a.leave], [b.shows, b.arrive, b.leave]);
  const d = { shows: true, arrive: 400, leave: 1100 };
  assert.equal(spotWanted(d, 399, false), false);
  assert.equal(spotWanted(d, 400, false), true);
  assert.equal(spotWanted(d, 1100, false), false);
  assert.equal(spotWanted({ ...d, shows: false }, 600, true), true, 'test mode');
  assert.equal(spotLate(d, 1150), false);
  assert.equal(spotLate(d, 1161), true);
  assert.equal(spotLate(d, 300), true);
});

test('fishers are of the region\'s people', () => {
  for (const race of ['Nord', 'Breton', 'Redguard']) {
    const r = seeded(race.length);
    for (let i = 0; i < 50; i++) {
      const a = pickFisher(race, r);
      const t = FISHER_PEOPLE[race];
      assert.ok(t.men.includes(a) || t.women.includes(a));
    }
  }
  assert.ok(FISHER_PEOPLE.Nord.men.includes(pickFisher('Redguard', seeded(1), (a) => FISHER_PEOPLE.Nord.men.includes(a))), 'falls back to Nord men');
});

test('views mirror past the side, and the line sags', () => {
  assert.deepEqual(viewOf(0), { view: 0, flip: false });
  assert.deepEqual(viewOf(6), { view: 2, flip: true });
  const mid = linePoint([0, 2, 0], [0, 0, 10], 0.5);
  assert.ok(mid[1] < 1, 'below the straight line');
  assert.deepEqual(linePoint([0, 2, 0], [0, 0, 10], 1), [0, 0, 10]);
});
