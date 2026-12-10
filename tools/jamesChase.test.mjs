// James's night chase (Legend chapter 1): the chase rules and the made town. The town test needs ARENA2_PATH.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  JAMES_LEGS, JAMES_WAKE_M, JAMES_CORNER_S, JAMES_RUN_MS, JAMES_SLIP_M, jamesStart, jamesStep, jamesFeet, routeMeasure, routePoint,
  lettersAt, letterTouches, jamesChasePixel, jamesChaseMapId,
} from '../src/systems/legend/jamesChaseLaw.js';

const run = (st, s, chasers, o) => { let r = { st, event: null }; const events = []; for (let i = 0; i < s * 20; i++) { r = jamesStep(r.st, 0.05, chasers(r.st), o); if (r.event) events.push(r.event); } return { st: r.st, events }; };

test('he waits at the start until a chaser comes near', () => {
  const leg = JAMES_LEGS.market, start = leg.route[0];
  const far = run(jamesStart('market'), 5, () => [[start[0] + JAMES_WAKE_M + 5, 0, start[2]]]);
  assert.equal(far.st.phase, 'wait');
  const near = run(jamesStart('market'), 0.1, () => [[start[0] + 3, 0, start[2]]]);
  assert.equal(near.st.phase, 'run');
});

test('he runs his route to the corner and slips ahead of a chaser at his heels', () => {
  const { length } = routeMeasure(JAMES_LEGS.roofs.route);
  const alone = run({ ...jamesStart('roofs'), phase: 'run' }, length / JAMES_RUN_MS + 0.2, () => []);
  assert.equal(alone.st.phase, 'corner');
  const heels = run({ ...jamesStart('roofs'), phase: 'run' }, 0.1, (st) => { const f = jamesFeet(st); return f ? [[f.at[0] - 1, f.at[1], f.at[2]]] : []; });
  assert.ok(heels.events.includes('slipped'));
  assert.ok(heels.st.d >= JAMES_SLIP_M);
});

test('cornered, he is caught by me, taken by a peer, or gone when his time runs out', () => {
  const end = JAMES_LEGS.stable.route.at(-1);
  const corner = { ...jamesStart('stable'), phase: 'corner', d: routeMeasure(JAMES_LEGS.stable.route).length };
  assert.deepEqual(jamesStep(corner, 0.05, [[end[0] + 1, 0, end[2]]]).event, 'caught');
  assert.deepEqual(jamesStep(corner, 0.05, [[end[0] + 20, 0, end[2]], [end[0] + 1, 0, end[2]]]).event, 'taken');
  assert.deepEqual(jamesStep(corner, 0.05, [[end[0] + 1, 0, end[2]]], { mine: false }).event, 'taken');
  // on the roofs, a chaser on the street below is not at his side
  const roofEnd = JAMES_LEGS.roofs.route.at(-1);
  const high = { ...jamesStart('roofs'), phase: 'corner', d: routeMeasure(JAMES_LEGS.roofs.route).length };
  assert.equal(jamesStep(high, 0.05, [[roofEnd[0], 0, roofEnd[2]]]).event, null);
  const out = run(corner, JAMES_CORNER_S + 0.5, () => []);
  assert.ok(out.events.includes('escaped'));
  assert.equal(out.st.phase, 'wait');
  assert.equal(jamesFeet({ ...corner, phase: 'taken' }), null);
});

test('the route is walked point by point', () => {
  const p = routePoint([[0, 0, 0], [10, 0, 0], [10, 0, 10]], 15);
  assert.deepEqual(p.at, [10, 0, 5]);
  assert.equal(routeMeasure([[0, 0, 0], [3, 4, 0]]).length, 5);
});

test('the Dead Letters drift on their lines and drag at a body they touch', () => {
  for (const leg of Object.keys(JAMES_LEGS)) assert.equal(lettersAt(leg, 12.3).length, 2);
  const [l] = lettersAt('roofs', 0);
  assert.ok(letterTouches([l], [l[0] + 0.5, l[1] - 1, l[2]]));
  assert.ok(!letterTouches([l], [l[0], l[1] - 6, l[2]]));
});

test('a party shares one town, keyed by its leader', () => {
  const a = jamesChasePixel('acct-1'), b = jamesChasePixel('acct-1');
  assert.deepEqual(a, b);
  assert.ok(a.px >= 0 && a.px < 1000 && a.py >= 0 && a.py < 500);
  assert.equal(jamesChaseMapId(a.px, a.py) >>> 20, 12);
});

const ARENA2 = process.env.ARENA2_PATH;
test('the made town stands every model where the exterior stands it', { skip: !ARENA2 || !existsSync(join(ARENA2 ?? '', 'BLOCKS.BSA')) }, async () => {
  const { BlocksFile } = await import('../src/formats/blocksFile.js');
  const { layoutRmbBlock } = await import('../src/world/rmbLayout.js');
  const { getModelMatrix } = await import('../src/world/rdbLayout.js');
  const { jamesChaseBlocks, JAMES_CHASE_BLOCK } = await import('../src/world/jamesChase/jamesChaseLocation.js');
  const blocks = new BlocksFile();
  blocks.load(new Uint8Array(readFileSync(join(ARENA2, 'BLOCKS.BSA'))), 'BLOCKS.BSA');
  const made = jamesChaseBlocks(blocks);
  const objs = made.getBlock(made.getBlockIndex(JAMES_CHASE_BLOCK)).rdbBlock.objectRootList[0].rdbObjects;
  const models = objs.filter((o) => o.type === 1);
  const town = layoutRmbBlock(blocks.getBlock(blocks.getBlockIndex('TVRNAL01.RMB'))).models;
  assert.ok(town.length > 10);
  town.forEach((m, i) => { const M = getModelMatrix(models[i]); for (let k = 0; k < 16; k++) assert.ok(Math.abs(M[k] - m.matrix[k]) < 0.02, `model ${i} element ${k}`); });
  assert.equal(objs.filter((o) => o.type === 3 && o.resources.flatResource.textureArchive === 199).length, 1);
});
