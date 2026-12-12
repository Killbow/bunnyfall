// BUNNYFALL (2026-12-03, deep caverns): ROPE SHORTCUTS - reaching a hall lets a rope down to it from the mouth until the
// mine turns over; a rope in the hall goes back up.
import test from 'node:test';
import { mineDenShaft } from '../src/net/mine/mineTiers.js';
import assert from 'node:assert/strict';
import { cavernLayout } from '../src/net/mine/cavernLayout.js';
import { cavernField } from '../src/world/mine/cavernField.js';
import { meshCavern } from '../src/world/mine/cavernMesh.js';
import { createRayGrid } from './cavernRay.mjs';
import { createMineRopes } from '../src/systems/mine/mineRopes.js';
import { MINE_START_UP_M } from '../src/world/mine/mineLocation.js';

const L = (() => { for (let id = 101; ; id += 7) { const l = cavernLayout(id, 1000); if (l.halls.length >= 3) return l; } })();
const rig = () => {
  const sent = [], moved = [];
  const ropes = createMineRopes({ layout: L, send: (k, f) => { sent.push({ k, ...f }); return true; }, moveTo: (at) => { moved.push(at); return true; } });
  return { ropes, sent, moved };
};
const hallFeet = (h) => L.halls[h].at;

test('entering a hall sends one reach; standing there again sends nothing', () => {
  const { ropes, sent } = rig();
  ropes.frame(L.mouth.at);
  assert.equal(sent.length, 0);
  ropes.frame(hallFeet(1));
  assert.deepEqual(sent, [{ k: 'reach', h: 1 }]);
  ropes.frame(hallFeet(1));
  ropes.frame(L.mouth.at);
  ropes.frame(hallFeet(1));
  assert.equal(sent.length, 1);
  // a hall the relay already counts as reached is not sent again
  ropes.state([2]);
  ropes.frame(hallFeet(2));
  assert.equal(sent.length, 1);
  // far over a hall's floor (a cave above it) is not inside it
  const at = hallFeet(0);
  ropes.frame([at[0], at[1] + 10, at[2]]);
  assert.equal(sent.length, 1);
});

test('reached halls give one rope down at the mouth and one up in the hall each', () => {
  const { ropes } = rig();
  assert.deepEqual(ropes.shown(), []);
  assert.deepEqual(ropes.targets(), []);
  ropes.state([0, 2]);
  const shown = ropes.shown();
  assert.equal(shown.filter((r) => r.kind === 'down').length, 2);
  assert.equal(shown.filter((r) => r.kind === 'up').length, 2);
  // the old Society shaft into the den hangs too when its hall (the last Upper one) is reached (mineTiers.js)
  const shafts = shown.filter((r) => r.kind === 'shaft').length, sh = mineDenShaft(L);
  assert.equal(shafts, sh && [0, 2].includes(sh.from) ? 1 : 0);
  assert.equal(ropes.targets().length, 4 + shafts);
  for (const r of shown.filter((q) => q.kind !== 'shaft')) assert.ok(/Rope (down to cavern \d+ \(\d+ m down\)|up to the mouth)/.test(ropes.name(r.key).title), ropes.name(r.key).title);
  // the mouth's ropes stand in the mouth tunnel's first metres, apart
  const downs = shown.filter((r) => r.kind === 'down');
  for (const r of downs) assert.ok(Math.hypot(r.at[0] - L.mouth.at[0], r.at[2] - L.mouth.at[2]) <= 8);
  assert.ok(Math.hypot(downs[0].at[0] - downs[1].at[0], downs[0].at[2] - downs[1].at[2]) >= 0.7);
  ropes.state([]);
  assert.deepEqual(ropes.shown(), []);
});

test('pressing the mouth rope for hall 2 lands there; the hall\'s rope goes back to the start', () => {
  const { ropes, moved } = rig();
  ropes.state([0, 2]);
  const down = ropes.shown().find((r) => r.kind === 'down' && r.h === 2), up = ropes.shown().find((r) => r.kind === 'up' && r.h === 2);
  assert.equal(ropes.press(down.key), true);
  assert.deepEqual(moved.at(-1), L.halls[2].at);
  assert.equal(ropes.press(up.key), true);
  const second = L.tunnels.find((t) => t.from === 'mouth').pts[1];
  assert.deepEqual(moved.at(-1), [second[0], second[1] + MINE_START_UP_M, second[2]]);
  assert.equal(ropes.press('mine:rope:down:99'), false);
  assert.equal(ropes.press('mine:hole:0:0:0'), false);
});

test('every rope stands in open air on the floor', () => {
  const field = cavernField(L), rays = createRayGrid(meshCavern(field));
  const { ropes } = rig();
  ropes.state(L.halls.map((_, h) => h));
  for (const r of ropes.shown()) {
    const [x, y, z] = r.at;
    assert.ok(field.sample(x, y + 0.3, z) < 0, `${r.key} in the rock`);
    assert.ok(field.sample(x, y - 0.4, z) > 0, `${r.key} floats`);
    const { d } = rays.down([x, y + 1, z], 3);
    assert.ok(Math.abs(d - 1) <= 0.35, `${r.key} mesh floor ${d}`);
  }
});

test('a rope\'s model: a coil on the floor and a line up, on its own record', async () => {
  const { mineRopeModel, mineRopePicture, MINE_ROPE_RECORD } = await import('../src/world/mine/mineRopeModel.js');
  const { MINE_ROCK_CRACK_RECORDS } = await import('../src/world/mine/mineRockModel.js');
  assert.ok(MINE_ROPE_RECORD > Math.max(...MINE_ROCK_CRACK_RECORDS));
  const m = mineRopeModel();
  assert.deepEqual(m.subMeshes.map((s) => s.textureRecord), [MINE_ROPE_RECORD]);
  let lo = Infinity, hi = -Infinity, wide = 0;
  for (let i = 0; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i + 1]); hi = Math.max(hi, m.positions[i + 1]); wide = Math.max(wide, Math.hypot(m.positions[i], m.positions[i + 2])); }
  assert.ok(lo >= 0 && lo < 0.05 && hi >= 2.4 && wide <= 0.5);
  const p = mineRopePicture();
  assert.equal(p.colors.length, p.width * p.height * 4);
});

test('cavern shapes: feet on a hall\'s high shelf reach it; feet 5 m over a floor do not', () => {
  const h = L.halls.findIndex((x) => L.sections[x.s].chambers[x.c].floors.some((f, k) => k && f.at[1] - L.sections[x.s].chambers[x.c].c[1] > 8));
  assert.ok(h >= 0, 'a hall with a shelf over 8 m up');
  const ch = L.sections[L.halls[h].s].chambers[L.halls[h].c];
  const shelf = ch.floors.find((f, k) => k && f.at[1] - ch.c[1] > 8);
  const { ropes, sent } = rig();
  ropes.frame(shelf.at);
  assert.deepEqual(sent, [{ k: 'reach', h }]);
  // 5 m over the main floor of another hall, clear of its other floors
  const o = L.halls.findIndex((x, i) => i !== h && L.sections[x.s].chambers[x.c].floors.every((f, k) => !k || Math.abs(f.at[1] - L.sections[x.s].chambers[x.c].c[1] - 5) > 3.5));
  const oc = L.sections[L.halls[o].s].chambers[L.halls[o].c];
  ropes.frame([oc.c[0], oc.c[1] + 5, oc.c[2]]);
  assert.equal(sent.length, 1);
  ropes.frame(oc.c);
  assert.deepEqual(sent.at(-1), { k: 'reach', h: o });
});

test('cavern shapes: a disposed rope set sends nothing', () => {
  const { ropes, sent } = rig();
  ropes.dispose();
  ropes.frame(hallFeet(0));
  assert.equal(sent.length, 0);
});

// BUNNYFALL (2026-12-03, cavern boss): the den is the last hall, and its rope is named for Vaskarra.
test('the den rope is named for her, and says so once she has fallen', () => {
  let dead = false;
  const ropes = createMineRopes({ layout: L, send: () => true, moveTo: () => true, widowDead: () => dead });
  const d = L.halls.length - 1;
  assert.equal(L.halls[d].den, true);
  ropes.state([d]);
  const depth = Math.round(L.mouth.at[1] - L.halls[d].at[1]);
  assert.equal(ropes.name(`mine:rope:down:${d}`).title, `Rope down to Vaskarra's den (${depth} m down)`);
  dead = true;
  assert.equal(ropes.name(`mine:rope:down:${d}`).title, 'Rope down to the den (Vaskarra has fallen)');
  assert.equal(ropes.name('mine:rope:up:' + d).title, 'Rope up to the mouth');
});

// BUNNYFALL (2026-12-09): a hall's rope up hangs from the roof over it; the den's included.
test('a hall\'s rope up runs through open air to the roof over it', async () => {
  const { MINE_ROPE_LINE_UP_M } = await import('../src/world/mine/mineRopeModel.js');
  const { MINE_ROPE_ROOF } = await import('../src/systems/mine/mineRopes.js');
  const field = cavernField(L);
  const { ropes } = rig();
  ropes.state(L.halls.map((_, h) => h));
  const ups = ropes.shown().filter((r) => r.kind === 'up');
  assert.equal(ups.length, L.halls.length);
  for (const r of ups) {
    const [x, y, z] = r.at;
    assert.ok(r.up > MINE_ROPE_LINE_UP_M, `${r.key} roof ${r.up} m up`);
    for (let d = 0.5; d < r.up - MINE_ROPE_ROOF.step; d += 0.25) assert.ok(field.sample(x, y + d, z) < 0, `${r.key} meets rock ${d} m up`);
    assert.ok(field.sample(x, y + r.up + MINE_ROPE_ROOF.step, z) >= 0, `${r.key} ends short of the roof`);
  }
  const den = ups.find((r) => L.halls[r.h].den);
  assert.ok(den, 'the den has its rope up');
});

test('the rope line\'s own model is 1 m up, to be stretched', async () => {
  const { mineRopeLineModel, MINE_ROPE_RECORD } = await import('../src/world/mine/mineRopeModel.js');
  const m = mineRopeLineModel();
  assert.deepEqual(m.subMeshes.map((s) => s.textureRecord), [MINE_ROPE_RECORD]);
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
  assert.equal(lo, 0); assert.equal(hi, 1);
});
