// BUNNYFALL (2026-12-03, deep caverns): standing a cavern waits for its build; a build that lands after the player left
// leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMineHost, MINE_BUCKET } from '../src/systems/mine/mineHost.js';
import { mineLocation } from '../src/world/mine/mineLocation.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { buildCavern } from '../src/world/mine/cavernBuild.js';
import { MINE_WALL_MARK_RECORD } from '../src/world/mine/mineDrillModel.js';
import { boxContains, rayAabb } from '../src/player/activate.js';
import { Collider } from '../src/player/collider.js';

const loc = () => mineLocation({ px: 100, py: 100, reset: MINE_CAVERN_FROM });
const fakeCtx = () => {
  const teardown = [], meshes = [];
  return { teardown, meshes, ctx: { dynamicDraws: [], exitDoors: [], addTeardown: (fn) => teardown.push(fn), collider: { addMesh: (...a) => meshes.push(a) } } };
};
const renderer = () => {
  const made = [], gone = [];
  return { made, gone, createMesh: (m) => (made.push(m), m), destroyMesh: (m) => gone.push(m) };
};

test('a cavern stands once its build lands: a draw per chunk and the collider', async () => {
  const r = renderer(), { ctx, meshes, teardown } = fakeCtx();
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }) });
  const p = host.stand(ctx, loc());
  assert.equal(typeof p?.then, 'function');
  assert.equal(ctx.dynamicDraws.length, 0);
  await p;
  assert.equal(host.layout().gen, 'cavern');
  const chunks = r.made.filter((m) => m.subMeshes?.every((s) => Number.isInteger(s.textureArchive)) && m.positions.length > 3000);
  assert.ok(chunks.length > 10);
  assert.ok(chunks.every((m) => ctx.dynamicDraws.some((d) => d.gpu === m)));
  assert.equal(meshes.filter((a) => a[0] === 'mine:cave').length, 1);
  assert.equal(ctx.exitDoors.length, 1);
  teardown.forEach((fn) => fn());
  for (const m of chunks) assert.ok(r.gone.includes(m));
});

test('leaving during the build: no mesh is made and nothing reaches the torn-down context', async () => {
  const r = renderer(), { ctx, meshes, teardown } = fakeCtx();
  let land;
  const host = createMineHost({ renderer: r, build: (L) => new Promise((ok) => { land = () => ok(buildCavern(L, { worker: false })); }) });
  const p = host.stand(ctx, loc());
  const before = r.made.length;
  teardown.forEach((fn) => fn());
  land();
  await p;
  assert.equal(r.made.length, before);
  assert.equal(ctx.dynamicDraws.length, 0);
  assert.equal(meshes.length, 0);
  assert.equal(ctx.exitDoors.length, 0);
  assert.equal(host.here(), null);
});

test('a dome mine still stands at once', () => {
  const r = renderer(), { ctx } = fakeCtx();
  const host = createMineHost({ renderer: r });
  assert.equal(host.stand(ctx, mineLocation({ px: 100, py: 100, reset: 3 })), undefined);
  assert.ok(ctx.dynamicDraws.length > 0);
});

test('a swing at a stood rock wall sends a smash with the weapon\'s material; the relay\'s word breaks it', async () => {
  const { mineRockCentre } = await import('../src/world/mine/mineRockModel.js');
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const r = renderer(), { ctx, teardown } = fakeCtx();
  const buckets = new Set();
  ctx.collider.removeBucket = (k) => buckets.delete(k);
  const add = ctx.collider.addMesh;
  ctx.collider.addMesh = (k, ...a) => { buckets.add(k); return add(k, ...a); };
  const sent = [];
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }), link: () => ({ send: (k, f) => { sent.push({ k, ...f }); return true; } }) });
  await host.stand(ctx, loc());
  const L = host.layout();
  if (!L.rocks.length) return;
  const rock = L.rocks[0], c = mineRockCentre(rock), eye = c.map((v, j) => v - rock.dir[j] * 1.5);
  assert.equal(host.smash(eye, rock.dir, { material: 4 }), true);
  assert.deepEqual(sent.filter((x) => x.k === 'smash'), [{ k: 'smash', r: 0, m: 4 }]);
  assert.equal(host.smash(eye, rock.dir.map((v) => -v), { material: 4 }), false);
  assert.equal(host.smash(eye, rock.dir, null), true);
  assert.deepEqual(sent.filter((x) => x.k === 'smash').at(-1), { k: 'smash', r: 0, m: 0 });
  assert.ok(buckets.has('mine:rock:0'));
  const st = createMineState(L, 1_800_000_000);
  st.rocks[0] = 0;
  host.heard({ t: 'mn', k: 'st', st });
  assert.ok(!buckets.has('mine:rock:0'));
  assert.equal(host.smash(eye, rock.dir, { material: 4 }), false);
  teardown.forEach((fn) => fn());
  assert.equal(host.smash(eye, rock.dir, { material: 4 }), false);
});

test('ropes: a hall stood in is told; reached halls hang ropes that move the body', async () => {
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const { MINE_ROPE_RECORD } = await import('../src/world/mine/mineRopeModel.js');
  const r = renderer(), { ctx, teardown } = fakeCtx();
  let targets = () => [], namer = [];
  ctx.addActivationTargets = (fn) => { targets = fn; };
  ctx.addActivationNamer = (fn) => namer.push(fn);
  const sent = [], moved = [];
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }), link: () => ({ send: (k, f) => { sent.push({ k, ...f }); return true; } }), moveTo: (at) => { moved.push(at); return true; } });
  await host.stand(ctx, loc());
  const L = host.layout();
  host.frame(L.halls[0].at);
  assert.deepEqual(sent.filter((x) => x.k === 'reach'), [{ k: 'reach', h: 0 }]);
  const st = createMineState(L, 1_800_000_000);
  st.reached = [0];
  host.heard({ t: 'mn', k: 'st', st });
  const ropes = targets().filter((t) => t.key.startsWith('mine:rope:'));
  assert.equal(ropes.length, 2);
  const ropeDraws = ctx.dynamicDraws.filter((d) => d.gpu?.subMeshes?.[0]?.textureRecord === MINE_ROPE_RECORD);
  // two ropes, and the hall's rope up drawn on to the roof (BUNNYFALL 2026-12-09)
  assert.equal(ropeDraws.length, 3);
  const line = ropeDraws.find((d) => d.object.matrix[5] > 1.5);
  assert.ok(line, 'the line up, stretched');
  const name = (key) => namer.map((fn) => fn(key)).find(Boolean);
  assert.match(name('mine:rope:down:0').title, /Rope down to cavern 1/);
  assert.equal(host.press('mine:rope:down:0'), true);
  assert.deepEqual(moved.at(-1), L.halls[0].at);
  st.reached = [];
  host.heard({ t: 'mn', k: 'st', st });
  assert.equal(targets().filter((t) => t.key.startsWith('mine:rope:')).length, 0);
  assert.equal(ctx.dynamicDraws.filter((d) => d.gpu?.subMeshes?.[0]?.textureRecord === MINE_ROPE_RECORD).length, 0);
  teardown.forEach((fn) => fn());
});

test('cavern shapes: the lamp stands at its spot and raised wall markers can be aimed at', async () => {
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const r = renderer(), { ctx, meshes, teardown } = fakeCtx();
  let targets = () => [];
  ctx.addActivationTargets = (fn) => { targets = fn; };
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }) });
  await host.stand(ctx, loc());
  const L = host.layout();
  const all = targets();
  const marks = ctx.dynamicDraws.filter((d) => d.gpu?.subMeshes?.[0]?.textureRecord === MINE_WALL_MARK_RECORD);
  const cave = new Collider();
  cave.addMesh(...meshes.find(([key]) => key === MINE_BUCKET));
  let lamps = 0, walls = 0;
  L.sections.forEach((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.forEach((/** @type {any} */ ch, /** @type {number} */ c) => {
    const t = all.find((x) => x.key === `mine:lamp:${s}:${c}:0`);
    const mid = [(t.aabb.min[0] + t.aabb.max[0]) / 2, t.aabb.min[1], (t.aabb.min[2] + t.aabb.max[2]) / 2];
    mid.forEach((v, a) => assert.ok(Math.abs(v - ch.lamp[a]) < 1e-6, `${ch.id}: lamp target at ${mid} not ${ch.lamp}`));
    lamps++;
    ch.walls.forEach((/** @type {any} */ w, /** @type {number} */ k) => {
      const wt = all.find((x) => x.key === `mine:wall:${s}:${c}:${k}`);
      assert.ok(Math.abs(wt.aabb.min[1] - (w.at[1] - 1 + 0.1)) < 1e-6, `${ch.id} wall ${k}: target foot ${wt.aabb.min[1]} for a slot at ${w.at[1]}`);
      const m = marks[walls].object.matrix;
      const mark = [m[12], m[13], m[14]];
      assert.ok(mark[1] >= w.at[1] && boxContains(wt.aabb, mark));
      const inward = [m[8], 0, m[10]];
      assert.ok(inward[0] * w.n[0] + inward[2] * w.n[2] > 0.98);
      const eye = [mark[0] + inward[0], mark[1], mark[2] + inward[2]];
      const aim = inward.map((v) => -v);
      const hit = rayAabb(eye, aim, wt.aabb);
      assert.ok(hit !== null && hit < 1, `${ch.id} wall ${k}: marker misses its target`);
      assert.ok(cave.raycast(eye, aim, 1) === Infinity, `${ch.id} wall ${k}: cavern mesh hides marker`);
      walls++;
    });
  }));
  assert.ok(lamps > 3 && walls > 10);
  assert.equal(marks.length, walls);
  // the light and the post, once the hall's lamp is lit
  const st = createMineState(L, 1_800_000_000);
  const lit = L.sections.flatMap((/** @type {any} */ sec, /** @type {number} */ s) => sec.chambers.map((/** @type {any} */ ch, /** @type {number} */ c) => ({ s, c, ch })));
  st.lamps = lit.map(({ s, c }) => ({ s, c }));
  host.heard({ t: 'mn', k: 'st', st });
  for (const { ch } of lit) {
    const near = host.lampLights(ch.lamp);
    assert.ok(near.some((l) => Math.hypot(l.x - ch.lamp[0], l.z - ch.lamp[2]) < 0.6 && Math.abs(l.y - ch.lamp[1] - 1.59) < 0.05), `${ch.id}: no lamp light over ${ch.lamp}`);
  }
  teardown.forEach((fn) => fn());
});

test('cavern shapes: a wave\'s foe that cannot reach the player backs off; the left mine touches it no more', async () => {
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const r = renderer(), { ctx, teardown } = fakeCtx();
  let clock = 0;
  /** @type {any[]} */
  const foes = [];
  ctx.spawnFoeNear = (t, feet) => {
    const f = { dead: false, fled: 0, ai: { feet: [feet[0] + 8, feet[1] - 6, feet[2]], flies: false, fleeLeft: 0, flee() { f.fled++; f.ai.fleeLeft = 7; } } };
    foes.push(f);
    return Promise.resolve(f);
  };
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }), clock: () => clock });
  // a mine whose waves come at once (an Echoing mine's are heard seconds early, on a real timer)
  const { mineTraitKOf } = await import('../src/net/mine/mineTraits.js');
  let py = 100;
  while (mineTraitKOf(mineLocation({ px: 100, py, reset: MINE_CAVERN_FROM }).mine.id, MINE_CAVERN_FROM).warnS > 0) py++;
  await host.stand(ctx, mineLocation({ px: 100, py, reset: MINE_CAVERN_FROM }));
  const L = host.layout(), ch = L.sections[0].chambers[0];
  host.heard({ t: 'mn', k: 'st', st: createMineState(L, 1_800_000_000), ev: ['wave:0:0:1'] });
  await new Promise((ok) => setTimeout(ok, 0));
  assert.equal(foes.length, 1);
  const feet = [ch.spawn[0], ch.spawn[1], ch.spawn[2]];
  for (let i = 0; i < 50; i++) { clock += 100; host.frame(feet); }
  assert.equal(foes[0].fled, 1);
  foes[0].ai.fleeLeft = 0;
  teardown.forEach((fn) => fn());
  for (let i = 0; i < 100; i++) { clock += 100; host.frame(feet); }
  assert.equal(foes[0].fled, 1);
});

test('review C1: a stood cavern tells the enhanced-AI bake to leave its rock walls out and to keep every hall', async () => {
  const r = renderer(), { ctx, teardown } = fakeCtx();
  let hint = null;
  ctx.addNavHints = (fn) => { hint = fn; };
  const host = createMineHost({ renderer: r, build: (L) => buildCavern(L, { worker: false }) });
  await host.stand(ctx, loc());
  const L = host.layout();
  assert.equal(typeof hint, 'function');
  const h = hint();
  assert.ok(L.rocks.length > 0);
  for (const rock of L.rocks) assert.ok(h.skip(`mine:rock:${rock.i}`));
  assert.ok(!h.skip('mine:cave'));
  const rooms = L.sections.flatMap((/** @type {any} */ s) => s.chambers);
  assert.equal(h.anchors.length, rooms.length);
  rooms.forEach((/** @type {any} */ ch, /** @type {number} */ i) => assert.deepEqual(h.anchors[i], [...(ch.spawn ?? ch.c)]));
  teardown.forEach((fn) => fn());
  assert.equal(hint(), null);
});

test('cavern boss: a state with her stands her in the den, the den word goes while the player stands there, a swing glances off her', async () => {
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const { WIDOW_RECORDS } = await import('../src/world/mine/widowModel.js');
  const r = renderer(), { ctx, teardown } = fakeCtx();
  let targets = () => [];
  ctx.addActivationTargets = (fn) => { targets = fn; };
  const sent = [], said = [];
  let now = 5000;
  const host = createMineHost({
    renderer: r, build: (L) => buildCavern(L, { worker: false }), say: (x) => said.push(x), clock: () => now,
    link: () => ({ send: (k, f) => { sent.push({ k, ...f }); return true; } }), widow: { hurt() {}, pickHeld: () => true, input: () => null },
  });
  await host.stand(ctx, loc());
  const L = host.layout(), den = L.sections[L.den.s].chambers[L.den.c];
  const st = createMineState(L, 1_800_000_000);
  assert.equal(st.boss?.ph, 'sleep');
  host.heard({ t: 'mn', k: 'st', st: { ...st, boss: { ...st.boss, now: 1_800_000_000_000 } }, ev: [] });
  host.frame([den.c[0], den.c[1], den.c[2] + 6]);
  assert.ok(ctx.dynamicDraws.some((d) => d.gpu?.subMeshes?.[0]?.textureRecord === WIDOW_RECORDS.body && !d.hidden), 'her body draws');
  assert.deepEqual(sent.filter((x) => x.k === 'den'), [{ k: 'den', x: den.c[0], z: den.c[2] + 6 }]);
  now += 300; host.frame([den.c[0], den.c[1], den.c[2] + 6]);
  assert.equal(sent.filter((x) => x.k === 'den').length, 1, 'about once a second');
  now += 1000; host.frame([den.c[0], den.c[1], den.c[2] + 6]);
  assert.equal(sent.filter((x) => x.k === 'den').length, 2);
  // she sleeps at the den's middle: a swing at her from in front glances off, and no rock is smashed
  const eye = [den.c[0], den.c[1] + 1.6, den.c[2] - 3.5];
  assert.equal(host.smash(eye, [0, 0, 1], { material: 4 }), true);
  assert.ok(said.some((s) => /pick/i.test(s)));
  assert.equal(sent.filter((x) => x.k === 'smash').length, 0);
  // her parts are no targets while she sleeps
  assert.equal(targets().filter((t) => t.key.startsWith('mine:widow:')).length, 0);
  // stuck, her whole parts are activation targets, boxes the activation ray reads
  host.heard({ t: 'mn', k: 'st', st: { ...st, boss: { ...st.boss, ph: 'stuck', a: 1_800_000_000_000, u: 1_800_000_007_000, now: 1_800_000_001_000 } }, ev: ['w:stuck'] });
  const parts = targets().filter((t) => t.key.startsWith('mine:widow:'));
  assert.deepEqual(parts.map((t) => t.key), ['mine:widow:0', 'mine:widow:1', 'mine:widow:2', 'mine:widow:3']);
  const { rayAabb } = await import('../src/player/activate.js');
  for (const t of parts) {
    assert.ok(t.aabb.min.every(Number.isFinite) && t.aabb.max.every((v, i) => v > t.aabb.min[i]));
    const mid = t.aabb.min.map((v, i) => (v + t.aabb.max[i]) / 2);
    assert.ok(rayAabb([mid[0], mid[1], mid[2] - 2], [0, 0, 1], t.aabb) != null);
  }
  teardown.forEach((fn) => fn());
  assert.ok(!ctx.dynamicDraws.some((d) => d.gpu?.subMeshes?.[0]?.textureRecord === WIDOW_RECORDS.body), 'gone with the mine');
});

// BUNNYFALL (2026-12-03, cavern boss, final review): switched off, a page leaves a state's boss alone (a relay that still
// carries her until its next tick).
test('cavern boss: switched off, a state with her stands nothing and sends no den word', async () => {
  const { createMineState } = await import('../src/net/mine/mineBrain.js');
  const { WIDOW_RECORDS } = await import('../src/world/mine/widowModel.js');
  const r = renderer(), { ctx, teardown } = fakeCtx();
  const sent = [];
  const host = createMineHost({
    renderer: r, build: (L) => buildCavern(L, { worker: false }), clock: () => 5000, bossOn: false,
    link: () => ({ send: (k, f) => { sent.push({ k, ...f }); return true; } }), widow: { hurt() {}, pickHeld: () => true, input: () => null },
  });
  await host.stand(ctx, loc());
  const L = host.layout(), den = L.sections[L.den.s].chambers[L.den.c];
  const st = createMineState(L, 1_800_000_000);
  host.heard({ t: 'mn', k: 'st', st: { ...st, boss: { ...st.boss, now: 1_800_000_000_000 } }, ev: [] });
  host.frame([den.c[0], den.c[1], den.c[2] + 6]);
  assert.ok(!ctx.dynamicDraws.some((d) => d.gpu?.subMeshes?.[0]?.textureRecord === WIDOW_RECORDS.body), 'no body');
  assert.equal(sent.filter((x) => x.k === 'den').length, 0);
  assert.deepEqual(host.batches(), []);
  teardown.forEach((fn) => fn());
});
