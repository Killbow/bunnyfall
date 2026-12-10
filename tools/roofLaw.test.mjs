// The roof law (src/world/city/roofLaw.js): the same roofs every time, a hamlet keeps Daggerfall's own, a capital goes to
// its style's set, temples and palaces take the best, only roof faces change, and snow lies on every roof but the desert's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roofOf, roofKey, withRoof, isClassicRoof, roofRemap, homeRemapWithRoof, ROOF_LAW, ROOF_PICTURES } from '../src/world/city/roofLaw.js';
import { CITY_ART_ARCHIVE } from '../src/world/city/cityArt.js';
import { BUILDING_TYPES as B } from '../src/world/buildingNames.js';
import { SEASON } from '../src/world/climateSwaps.js';

const CLIMATES = { desert: 0, mountain: 100, temperate: 300, swamp: 400 };
const all = (climate, rank, type = null, n = 400) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(roofOf({ town: 1234, block: [i % 7, (i / 7) | 0], record: i % 13, type, climate, rank }));
  return out;
};

test('roofOf: the same roof for the same building, every time', () => {
  for (const climate of Object.values(CLIMATES)) for (let rank = 0; rank < 5; rank++) assert.deepEqual(all(climate, rank), all(climate, rank));
});

test('roofOf: a hamlet keeps the classic roof, a big town lays only its own set', () => {
  for (const [style, climate] of Object.entries(CLIMATES)) {
    assert.ok(all(climate, 0).every((m) => m === null), `${style} rank 0 keeps classic`);
    for (let rank = 1; rank < 5; rank++) {
      const set = ROOF_LAW.sets[style][rank];
      for (const m of all(climate, rank)) assert.ok(m === null ? 'classic' in set : m in set, `${style} rank ${rank}: ${m}`);
    }
  }
  const capital = all(CLIMATES.temperate, 4);
  assert.ok(capital.every((m) => m !== null), 'a temperate capital has no classic roofs left');
  assert.ok(new Set(capital).size >= 2, 'a capital mixes its materials');
});

test('roofOf: a street keeps a family look but neighbours can differ', () => {
  let same = 0, n = 0;
  for (let bx = 0; bx < 8; bx++) for (let by = 0; by < 8; by++) {
    const row = [];
    for (let r = 0; r < 12; r++) row.push(roofOf({ town: 99, block: [bx, by], record: r, climate: CLIMATES.temperate, rank: 3 }));
    const counts = new Map();
    for (const m of row) counts.set(m, (counts.get(m) ?? 0) + 1);
    same += Math.max(...counts.values()); n += row.length;
  }
  assert.ok(same / n >= ROOF_LAW.street, `the block's own material leads (${(same / n).toFixed(2)})`);
  assert.ok(same / n < 1, 'not every building on every block matches');
});

test('roofOf: temples, palaces and guild halls take the best from rank 2', () => {
  for (const [style, climate] of Object.entries(CLIMATES)) for (const type of [B.Temple, B.Palace, B.GuildHall]) {
    assert.ok(all(climate, 2, type, 40).every((m) => m === ROOF_LAW.best[style]), `${style} ${type}`);
    assert.ok(all(climate, 1, type, 40).every((m) => m !== ROOF_LAW.best[style] || m in ROOF_LAW.sets[style][1]), `${style} rank 1 is not raised`);
  }
});

test('withRoof: only roof faces at a climate base change', () => {
  const base = (a, r) => `${a}_${r}`;
  const lay = withRoof(base, 'slate', false), key = roofKey('slate', false);
  for (const a of [69, 70, 169, 170, 369, 370, 469, 470]) assert.equal(lay(a, 2), key, `${a} is a roof`);
  for (const [a, r] of [[269, 0], [270, 1], [9, 0], [358, 3], [121, 0], [CITY_ART_ARCHIVE, 3]]) assert.equal(lay(a, r), `${a}_${r}`, `${a}:${r} kept`);
  assert.equal(withRoof(base, null, false), base, 'no material: the base resolver itself');
  assert.ok(isClassicRoof(369, 0) && !isClassicRoof(269, 0));
});

test('roofKey: a snow twin for every roof but the desert plaster', () => {
  for (const [m, [rec, snow]] of Object.entries(ROOF_PICTURES)) {
    assert.equal(roofKey(m, false), `${CITY_ART_ARCHIVE}_${rec}`);
    assert.equal(roofKey(m, true), `${CITY_ART_ARCHIVE}_${snow}`);
    if (m === 'plaster') assert.equal(rec, snow); else assert.notEqual(rec, snow, `${m} has snow`);
  }
});

const pipe = () => {
  const up = [];
  return { up, getTexture: async () => ({ recordCount: 64 }), uploadRecord: (a, r) => up.push(`${a}_${r}`) };
};
const subs = [[369, 0], [369, 1], [358, 2], [CITY_ART_ARCHIVE, 4]].map(([a, r]) => ({ textureArchive: a, textureRecord: r }));

test('roofRemap: roofs to the material, other faces through the base map, picture uploaded', async () => {
  const p = pipe(), base = new Map([['358_2', '458_2']]);
  const out = await roofRemap(subs, base, 'pantile', true, p);
  assert.equal(out.get('369_0'), roofKey('pantile', true));
  assert.equal(out.get('369_1'), roofKey('pantile', true));
  assert.equal(out.get('358_2'), '458_2');
  assert.ok(!out.has(`${CITY_ART_ARCHIVE}_4`));
  assert.deepEqual(p.up, [roofKey('pantile', true)]);
  const none = pipe();
  await roofRemap([{ textureArchive: 358, textureRecord: 0 }], base, 'slate', false, none);
  assert.deepEqual(none.up, [], 'no roof faces, nothing uploaded');
});

test('homeRemapWithRoof: the owner\'s roof wins, else the town\'s', async () => {
  const base = new Map();
  assert.equal(await homeRemapWithRoof(subs, base, null, SEASON.Summer, pipe(), null), null, 'nothing to change');
  const town = await homeRemapWithRoof(subs, base, null, SEASON.Summer, pipe(), 'slate');
  assert.equal(town.get('369_0'), roofKey('slate', false));
  const walls = await homeRemapWithRoof(subs, base, { walls: { set: 'manor', climate: 'temperate' } }, SEASON.Winter, pipe(), 'slate');
  assert.equal(walls.get('369_0'), roofKey('slate', true), 'a look without a roof keeps the town roof, in snow');
  const own = await homeRemapWithRoof(subs, base, { roof: { climate: 'swamp', record: 2 } }, SEASON.Summer, pipe(), 'slate');
  assert.notEqual(own.get('369_0'), roofKey('slate', false), 'the owner chose a roof');
});
