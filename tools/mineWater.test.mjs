// BUNNYFALL (2026-12-12, frozen and flooded): where a Flooded cavern's water lies and how deep, and the page's cold and
// water: the dungeon's water door, the drawn squares, the cold's grace and bites, a lamp's warmth.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { mineTraits, mineTraitKOf, mineTraitsClash } from '../src/net/mine/mineTraits.js';
import { mineClimateIds } from '../src/net/mine/mineClimates.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import { mineFloods, floodSurfaceAt, MINE_FLOOD, MINE_COLD } from '../src/net/mine/mineHazards.js';
import { createMineWaterStand } from '../src/systems/mine/mineWaterStand.js';
import { mineTextures, mineSurfacePictures, MINE_FROZEN_SURFACE } from '../src/world/mine/mineSurfaces.js';

const R = MINE_CAVERN_FROM;
const firstWith = (/** @type {string} */ id, ids = Array.from({ length: 4000 }, (_, i) => i + 1)) => ids.find((m) => mineTraits(m, R).includes(id));
const floodedL = mineLayout(firstWith('flooded'), R);
const frozenL = mineLayout(firstWith('frozen', mineClimateIds('mountain')), R);

test('Frozen rolls only in mountain mines, Flooded never in desert ones; neither comes with another hazard', () => {
  const desert = mineClimateIds('desert').slice(0, 600), mountain = mineClimateIds('mountain').slice(0, 600);
  assert.ok(!desert.some((m) => mineTraits(m, R).includes('flooded') || mineTraits(m, R).includes('frozen')));
  assert.ok(mountain.some((m) => mineTraits(m, R).includes('frozen')));
  assert.ok(mineTraitsClash('frozen', 'flooded') && mineTraitsClash('flooded', 'gassy') && mineTraitsClash('frozen', 'lavaVeined'));
  assert.equal(mineTraitKOf(floodedL.mineId, R).hazard, 'flood');
});

test('flood water fills Deep and Abyss chambers only, never the den or a kept chamber, with one sump over the head', () => {
  const f = mineFloods(floodedL);
  assert.ok(f.length > 0);
  for (const w of f) {
    assert.ok(tierOfRegion(w.s, floodedL.sections.length) >= 1);
    assert.ok(!(floodedL.den && floodedL.den.s === w.s && floodedL.den.c === w.c));
  }
  assert.equal(f.filter((w) => w.sump).length, 1);
  const sump = f.find((w) => w.sump);
  assert.equal(sump.depth, MINE_FLOOD.sump);
  assert.ok(f.every((w) => w.floor >= sump.floor));
  assert.deepEqual(mineFloods(floodedL), f);
  const kept = mineFloods(floodedL, { s: f[0].s, c: f[0].c });
  assert.ok(!kept.some((w) => w.s === f[0].s && w.c === f[0].c));
  assert.deepEqual(mineFloods(frozenL), []);
  // no square reaches over another chamber's floor
  for (const w of f) for (const [s, sec] of floodedL.sections.entries()) sec.chambers.forEach((ch, c) => {
    if (s === w.s && c === w.c) return;
    assert.ok(Math.abs(ch.c[0] - w.x) > w.half || Math.abs(ch.c[2] - w.z) > w.half, `${w.s}:${w.c} covers ${s}:${c}`);
  });
  assert.equal(floodSurfaceAt(f, f[0].x, f[0].z), f[0].floor + f[0].depth);
  assert.equal(floodSurfaceAt([f[0]], f[0].x + f[0].half + 1, f[0].z), null);
});

test('the page lays flood water as the dungeon\'s water and takes it away again', () => {
  const quads = [{ x: 0, z: 0, size: 1, y: 0 }];
  let water = null;
  const ctx = { waterQuads: quads, setExtraWater: (fn) => { water = fn; }, collider: null };
  const st = createMineWaterStand({ ctx, layout: floodedL, k: mineTraitKOf(floodedL.mineId, R), say: () => {}, hurt: () => {} });
  const f = st.floods();
  assert.equal(quads.length, 1 + f.length);
  assert.equal(water(f[0].x, f[0].z), f[0].floor + f[0].depth);
  st.dispose();
  assert.equal(water, null);
  assert.equal(quads.length, 1);
});

test('the Frozen cold bites in the deep after its grace, never near a lit lamp or in the Upper workings', () => {
  const said = [], bites = [];
  let tNow = 0;
  const st = createMineWaterStand({ ctx: {}, layout: frozenL, k: mineTraitKOf(frozenL.mineId, R), say: (x) => said.push(x), hurt: (s, _d, kind) => bites.push([s, kind]), now: () => tNow });
  const deepS = frozenL.sections.findIndex((_, s) => tierOfRegion(s, frozenL.sections.length) >= 1);
  const upperS = frozenL.sections.findIndex((_, s) => tierOfRegion(s, frozenL.sections.length) === 0);
  const deep = frozenL.sections[deepS].chambers[0].c, upper = frozenL.sections[upperS].chambers[0].c;
  for (tNow = 0; tNow <= 60000; tNow += 500) st.frame(upper);
  assert.equal(bites.length, 0);
  for (tNow = 100000; tNow < 100000 + MINE_COLD.waitMs; tNow += 500) st.frame(deep);
  assert.equal(bites.length, 0);
  assert.equal(said.length, 1);   // the cold line, once
  for (; tNow <= 100000 + MINE_COLD.waitMs + MINE_COLD.everyMs * 2; tNow += 500) st.frame(deep);
  assert.equal(bites.length, 3);
  assert.deepEqual(bites[0], [MINE_COLD.hurt, 'cold']);
  st.state({ lamps: [{ s: deepS, c: 0 }] });
  for (let i = 0; i < 100; i++, tNow += 500) st.frame(deep);
  assert.equal(bites.length, 3);
});

test('a Frozen cavern\'s rock gets its own iced pictures', () => {
  const tex = mineTextures(0, true);
  assert.equal(tex.wall, MINE_FROZEN_SURFACE);
  const [wall] = mineSurfacePictures(tex);
  assert.equal(wall.record, MINE_FROZEN_SURFACE);
  assert.ok(wall.colors[2] > wall.colors[0]);   // bluer than it is red
});
