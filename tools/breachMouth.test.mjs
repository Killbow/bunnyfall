// The Breach's mouth (src/systems/breach/breachMouth.js): where the hole in Cromwark's wall stands, and that pressing it
// opens the Duty Finder on The Breach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { breachMouthPlace, createBreachMouth, BREACH_KEY, WAYREST_PX } from '../src/systems/breach/breachMouth.js';
import { breachWall, breachFloor, breachFloorLift, BREACH_FLOOR_SAMPLES, MOUTH } from '../src/systems/breach/breachMouthMeshes.js';
import { cromwarkSeal, sealCrossed, BARRIER_MARGIN, CROMWARK_CITY } from '../src/world/wild/cromwarkBarrier.js';
import { trs } from '../src/world/mat4.js';
import { dutyStartPick } from '../src/ui/dutyFinderWindow.js';
import { dutyOf } from '../src/net/duty/dutyLaw.js';
import { dutyName } from '../src/systems/duty/dutyWords.js';

// Cromwark's exterior is 6 by 7 blocks in MAPS.BSA (checked against the real file below when ARENA2_PATH is set).
const CROMWARK_EXTERIOR = { width: 6, height: 7 };
const seal = /** @type {{ x: number, z: number, radius: number }} */ (cromwarkSeal(CROMWARK_EXTERIOR));

test('the mouth stands outside the seal, its passage clear of it', () => {
  const p = breachMouthPlace(seal, WAYREST_PX);
  const d = Math.hypot(p.x - seal.x, p.z - seal.z);
  assert.ok(d >= seal.radius + BARRIER_MARGIN, `wall at ${d.toFixed(1)} m, seal ${seal.radius.toFixed(1)} m`);
  const deepest = d - MOUTH.halfDepth - MOUTH.passage - 0.8;
  assert.ok(deepest > seal.radius + 1, `passage reaches ${deepest.toFixed(1)} m`);
  // A player at the hole's foot and walking up to it is not pushed back by the seal.
  const foot = [p.x + p.out[0] * (MOUTH.halfDepth + 1), 0, p.z + p.out[1] * (MOUTH.halfDepth + 1)];
  const away = [p.x + p.out[0] * 20, 0, p.z + p.out[1] * 20];
  assert.equal(sealCrossed({ ...seal, height: 380 }, away, foot), false);
  // The wall's ends are outside the seal too.
  for (const s of [-1, 1]) {
    const ex = p.x + p.out[1] * MOUTH.halfLen * s, ez = p.z - p.out[0] * MOUTH.halfLen * s;
    assert.ok(Math.hypot(ex - seal.x, ez - seal.z) > seal.radius + 1);
  }
});

test('the mouth faces Wayrest, where the shots came from (south, a little east)', () => {
  const p = breachMouthPlace(seal, WAYREST_PX);
  const dx = WAYREST_PX.px - CROMWARK_CITY.px, dz = -(WAYREST_PX.py - CROMWARK_CITY.py), l = Math.hypot(dx, dz);
  assert.ok(p.out[0] * (dx / l) + p.out[1] * (dz / l) > 0.999);
  assert.ok(p.z < seal.z - seal.radius, 'south of the seal');
  assert.ok(p.x > seal.x, 'a little east');
  // The model's outer face (+z) turned by the yaw points the same way.
  const m = trs(0, 0, 0, 0, p.yaw, 0);
  assert.ok(Math.abs(m[8] - p.out[0]) < 1e-5 && Math.abs(m[10] - p.out[1]) < 1e-5);
});

test('the wall model builds, with stone, dark passage and cold crystals', () => {
  const m = breachWall(), fl = breachFloor();
  assert.ok(m.positions.length > 0 && m.positions.every(Number.isFinite));
  assert.ok(new Set([...m.subMeshes, ...fl.subMeshes].map((x) => x.textureRecord)).size >= 3, 'stone, the passage and the crystals');
  assert.ok(breachWall({ rubble: false }).positions.length < m.positions.length, 'the solid wall leaves the thrown blocks out');
  const b = breachWall();
  assert.deepEqual([...b.positions.slice(0, 30)], [...m.positions.slice(0, 30)], 'seeded: the same wall every time');
});

/** A mouth with fake deps: the world at the origin, flat ground at 100 m, the player in front of the hole. */
function fakeMouth({ online = true, duty = true, heightAt = () => 100, collider = null } = {}) {
  const said = [], opened = [];
  const p = breachMouthPlace(seal, WAYREST_PX);
  const deps = {
    maps: { getLocation: (r, l) => (r === CROMWARK_CITY.region && l === CROMWARK_CITY.location ? { exterior: { exteriorData: CROMWARK_EXTERIOR } } : null) },
    mode: () => 'exterior', pixelTranslation: () => [0, 0, 0], heightAt, collider: collider ? () => collider : undefined,
    feet: () => [p.x + p.out[0] * 5, 100, p.z + p.out[1] * 5],
    io: () => (online ? { secret: 's' } : null), say: (/** @type {string} */ s) => said.push(s),
    openDuty: duty ? (/** @type {string} */ pick) => { opened.push(pick); return true; } : null,
  };
  return { mouth: createBreachMouth(deps), said, opened };
}

test('pressing the mouth opens the Duty Finder with The Breach chosen', () => {
  const { mouth, said, opened } = fakeMouth();
  mouth.frame();
  const [box] = mouth.targets();
  assert.equal(box?.key, BREACH_KEY);
  assert.ok(box.aabb.min[1] === 100 - 0.15 && box.aabb.max[1] > box.aabb.min[1]);
  assert.equal(mouth.hoverName(BREACH_KEY)?.title, 'The Breach');
  assert.equal(mouth.activate(BREACH_KEY), true);
  assert.deepEqual(opened, ['breach']);
  assert.equal(said.length, 0);
  assert.equal(mouth.activate('something-else'), false);
  // The window opens on the duty it is given.
  assert.equal(dutyStartPick('breach'), 'breach');
  assert.equal(dutyStartPick('nonsense'), 'barrow');
  assert.ok(dutyOf('breach'));
  assert.equal(dutyName('breach'), 'The Breach');
});

test('offline, the mouth says you need to be online and opens nothing', () => {
  for (const o of [{ online: false }, { duty: false }]) {
    const { mouth, said, opened } = fakeMouth(o);
    mouth.frame();
    assert.equal(mouth.activate(BREACH_KEY), true);
    assert.equal(opened.length, 0);
    assert.match(said[0], /online/);
  }
  const { mouth, said, opened } = fakeMouth();
  mouth.frame();
  mouth.activate(BREACH_KEY, 'info');
  assert.equal(opened.length, 0);
  assert.match(said[0], /wall/);
});

test('real map files: Cromwark is 6 by 7 blocks and Wayrest sits where the mouth looks', { skip: !process.env.ARENA2_PATH }, async () => {
  const { MapsFile } = await import('../src/formats/mapsFile.js');
  const bytes = (/** @type {string} */ n) => new Uint8Array(readFileSync(resolve(/** @type {string} */ (process.env.ARENA2_PATH), n)));
  const maps = new MapsFile(); maps.load(...['MAPS.BSA', 'CLIMATE.PAK', 'POLITIC.PAK'].map(bytes));
  const ed = maps.getLocation(CROMWARK_CITY.region, CROMWARK_CITY.location)?.exterior?.exteriorData;
  assert.deepEqual([ed?.width, ed?.height], [CROMWARK_EXTERIOR.width, CROMWARK_EXTERIOR.height]);
  const w = maps.getLocationByName('Wayrest', 'Wayrest').mapTableData;
  assert.deepEqual([Math.trunc(w.longitude / 128), 499 - Math.trunc(w.latitude / 128)], [WAYREST_PX.px, WAYREST_PX.py]);
});

test('the passage floor lifts clear of ground that rises behind the wall, never sinks', () => {
  assert.equal(breachFloorLift([0, 0.2, -1]), 0, 'ground below the floor: it stays');
  assert.ok(Math.abs(breachFloorLift([0.3, 1.1, 0.9]) - 0.58) < 1e-9, 'the highest point plus a little, over the floor top at 0.6 m');
  assert.equal(breachFloorLift([NaN]), 0);
  assert.ok(BREACH_FLOOR_SAMPLES.every(([x, z]) => Math.abs(x) < MOUTH.holeHalf && z < -MOUTH.halfDepth && z >= -MOUTH.halfDepth - MOUTH.passage));
});

test('the wall stands in the collider once, in the pixel frame, floor lifted with the ground', () => {
  const added = [];
  const collider = { addMesh: (key, pos, idx, m, tr) => added.push({ key, n: pos.length, y: m[13], tr }), removeBucket: () => {} };
  const p = breachMouthPlace(seal, WAYREST_PX);
  // Ground 100 m in front of the wall, rising to 101.5 m behind it (toward the city).
  const heightAt = (x, z) => ((x - p.x) * p.out[0] + (z - p.z) * p.out[1] > 0 ? 100 : 101.5);
  const { mouth } = fakeMouth({ heightAt, collider });
  mouth.frame(); mouth.frame();
  assert.equal(added.length, 2, 'the wall and the floor, once');
  assert.ok(added.every((a) => a.key === BREACH_KEY && typeof a.tr === 'function' && a.n > 0));
  assert.ok(Math.abs(added[0].y - 99.85) < 1e-3, `the wall at the ground in front (${added.map((a) => a.y)})`);
  assert.ok(Math.abs(added[1].y - (99.85 + (101.5 - 99.85) + 0.08 - 0.6)) < 1e-3, 'the floor lifted over the ground behind');
});
