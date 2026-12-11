// Objective line (src/player/objectiveLine.js) and the groundRoute `nearest` option it relies on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aimToward, objectiveTargetOf, smoothRoute, createObjectiveLine, OBJECTIVE_LOOK_M, OBJECTIVE_REROUTE_MS } from '../src/player/objectiveLine.js';
import { groundRoute } from '../src/party/partyPing.js';
import { questMarkPick, questCompassPick } from '../src/systems/quest/questGuidance.js';
import { FEATURE_PREF_DEFAULTS } from '../src/mods/features.js';

const flat = () => 0;
// A 10 m square "building" centred on (40, 0): every step that enters it is blocked.
const inBox = (p) => Math.abs(p[0] - 40) < 5 && Math.abs(p[2]) < 5;
const wallClear = (a, b) => !inBox(b);

test('aimToward keeps a near objective and cuts a far one to the look distance along its bearing', () => {
  assert.deepEqual(aimToward([0, 0, 0], [30, 5, 40]), [30, 5, 40]);
  const far = aimToward([0, 0, 0], [3000, 0, 4000]);
  assert.ok(Math.abs(Math.hypot(far[0], far[2]) - OBJECTIVE_LOOK_M) < 1e-6);
  assert.ok(Math.abs(far[0] / far[2] - 0.75) < 1e-9);
});

test('groundRoute without nearest still gives up on a goal inside a wall; with nearest it stops beside it', () => {
  assert.equal(groundRoute([0, 0, 0], [40, 0, 0], flat, wallClear), null);
  const pts = groundRoute([0, 0, 0], [40, 0, 0], flat, wallClear, { nearest: true });
  assert.ok(pts && pts.length > 1);
  const end = pts[pts.length - 1];
  assert.ok(!inBox(end));
  assert.ok(Math.hypot(end[0] - 40, end[2]) < 10, `ends next to the building, got ${end}`);
  // An open goal is reached as before.
  const open = groundRoute([0, 0, 0], [20, 0, 0], flat, wallClear, { nearest: true });
  assert.deepEqual(open[open.length - 1], [20, 0, 0]);
});

test('objectiveTargetOf: the compass mark outdoors, the Exact mark in a dungeon, nothing in a building', () => {
  const marks = { outdoors: () => [10, 20], dungeon: () => [1, 2, 3] };
  assert.deepEqual(objectiveTargetOf('exterior', marks), { space: 'world', at: [10, 0, 20] });
  assert.deepEqual(objectiveTargetOf('dungeon', marks), { space: 'dungeon', at: [1, 2, 3] });
  assert.equal(objectiveTargetOf('interior', marks), null);
  assert.equal(objectiveTargetOf('exterior', { outdoors: () => null, dungeon: () => null }), null);
});

test('questMarkPick prefers the followed quest, as the compass does', () => {
  const marks = [{ at: [1, 0, 0], name: 'near', followed: false }, { at: [9, 0, 0], name: 'far', followed: true }];
  assert.equal(questMarkPick(marks, [0, 0, 0])?.name, 'far');
  assert.deepEqual(questCompassPick(marks, [0, 0, 0]), [9, 0]);
  assert.equal(questMarkPick([], [0, 0, 0]), null);
});

test('the setting starts off', () => {
  assert.equal(FEATURE_PREF_DEFAULTS.questObjectiveLine, false);
});

test('the line hides near the objective, and re-routes only after moving', () => {
  let t = 0, feet = [0, 0, 0], on = true, routes = 0;
  const line = createObjectiveLine({
    on: () => on, hidden: () => false, feet: () => feet, now: () => t,
    target: () => ({ space: 'world', at: [30, 0, 0] }),
    ground: flat, navMesh: () => null,
    route: (...a) => { routes++; return groundRoute(...a); },
  });
  assert.ok(line.points().length > 1);
  assert.equal(routes, 1);
  t += 50; feet = [1, 0, 0];
  line.points();
  assert.equal(routes, 1, 'a small step keeps the route');
  t += OBJECTIVE_REROUTE_MS; feet = [5, 0, 0];
  line.points();
  assert.equal(routes, 2, 'a longer walk re-routes');
  feet = [28, 0, 0];
  assert.deepEqual(line.points(), [], 'none when arrived');
  on = false; feet = [0, 0, 0];
  assert.deepEqual(line.points(), [], 'none when switched off');
});

test('in a dungeon the route walks the navigation mesh, and waits for one', () => {
  let mesh = null, t = 0;
  const line = createObjectiveLine({
    on: () => true, hidden: () => false, feet: () => [0, 0, 0], now: () => t,
    target: () => ({ space: 'dungeon', at: [0, -4, 20] }),
    ground: flat, navMesh: () => mesh,
    meshRoute: (_m, from, to) => [[from[0], from[1], from[2]], [0, 0, 10], to],
  });
  assert.deepEqual(line.points(), []);
  mesh = {}; t += 2000;
  assert.equal(line.points().length, 3);
});

test('smoothRoute straightens grid steps on open ground but keeps a wall between', () => {
  const stairs = [[0, 0, 0], [2, 0, 2], [4, 0, 2], [6, 0, 4], [8, 0, 4], [10, 0, 6]];
  const out = smoothRoute(stairs, flat, () => true);
  // one straight run from the first point to the last, sampled every 1.5 m or less
  for (const p of out.slice(1, -1)) assert.ok(Math.abs(p[2] / p[0] - 0.6) < 1e-6, `${p} lies on the straight run`);
  assert.deepEqual(out[out.length - 1], [10, 0, 6]);
  // a wall along x = 5 for z < 3 keeps the route's detour round it
  const wall = (a, b) => !((a[0] - 5) * (b[0] - 5) < 0 && Math.min(a[2], b[2]) < 3);
  const round = [[0, 0, 0], [0, 0, 4], [10, 0, 4], [10, 0, 0]];
  const kept = smoothRoute(round, flat, wall);
  for (let i = 1; i < kept.length; i++) assert.ok(wall(kept[i - 1], kept[i]), `step ${i} crosses the wall`);
});
