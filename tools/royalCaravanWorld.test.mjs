// Royal Caravan phase D: the caravan in the world and online. The pool harness at the top builds the horse cart pool
// in node, with a recording renderer and a stub 3D horse rig, so later tasks can count what it draws and frees.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHorseCartPool, TEAM_MAX } from '../src/travel/horseCartPool.js';
import { HCC_WIRE_KIND } from '../src/travel/horseCartWire.js';
import { WAGON_KINDS, WAGON_KIND_ORDER, wagonHorsesOf, wagonTeamShort, WAGON_TEAM_TEXT, newWagonItem } from '../src/travel/wagonKinds.js';
import { TRANSPORT_HORSE } from '../src/items/itemTemplates.js';
import { teamLayoutOf, traceRootsOf, teamSidesOf, TEAM, ROYAL_LEADERS_AHEAD } from '../src/world/wagonModels.js';
import { quatAngleAxis, quatForward, quatRotate } from '../src/world/quat.js';

const bake = (kind) => JSON.parse(readFileSync(new URL(`../src/assets/wagons/${kind}.json`, import.meta.url), 'utf8'));

export function recordingRenderer() {
  const r = { created: 0, destroyed: 0, batchesCreated: 0, batchesDestroyed: 0, draws: [], updates: 0 };
  r.createMesh = (m) => { r.created++; return { id: r.created, model: m }; };
  r.destroyMesh = () => { r.destroyed++; };
  r.drawMesh = (gpu, matrix, opts = null) => { r.draws.push({ gpu, matrix, opts }); };
  r.createBillboardBatch = (archive, record, size, points) => { r.batchesCreated++; return { archive, record, size, points }; };
  r.destroyBillboardBatch = () => { r.batchesDestroyed++; };
  r.updateMeshVertices = () => { r.updates++; };
  return r;
}

export function stubHorseRig() {
  let next = 0;
  const live = new Set();
  const rig = {
    made: 0, released: 0, drawn: [],
    get live() { return live.size; },
    ready: () => true,
    horse: (seed) => { const h = { id: ++next, seed, feet: null, yaw: 0 }; live.add(h); rig.made++; return h; },
    step: (h, { feet, yaw }) => { h.feet = [feet[0], feet[1], feet[2]]; h.yaw = yaw; },
    place: (h, feet, yaw) => { h.feet = [feet[0], feet[1], feet[2]]; h.yaw = yaw; },
    release: (h) => { if (live.delete(h)) rig.released++; },
    seen: () => true,
    pose: () => {},
    draw: (h) => { rig.drawn.push(h); return true; },
  };
  return rig;
}

/**
 * The pool in node, with its wagon's bake loaded. `kind` is the player's own wagon, `horses` how many he owns.
 * Peers' anchors sit on their hitch: `anchors` maps a peer id to the point its rider pulls from.
 * @param {{ kind?: string, horses?: number }} [opts]
 */
export async function poolHarness({ kind = 'royal', horses = 4 } = {}) {
  const renderer = recordingRenderer();
  const rig = stubHorseRig();
  const anchors = new Map();
  const state = { kind, horses };
  const pool = createHorseCartPool({
    renderer,
    bakedWagon: async (k) => bake(k),
    horses3d: () => rig,
    peerAnchor: (id) => anchors.get(id) ?? null,
    collider: () => null,
    wagonKind: () => state.kind,
    horses: () => state.horses,
    log: { warn: () => {}, error: () => {}, info: () => {} },
  });
  for (const k of WAGON_KIND_ORDER) pool.partsOf(k);
  for (let i = 0; i < 20 && WAGON_KIND_ORDER.some((k) => !pool.partsOf(k)); i++) await new Promise((r) => setTimeout(r, 0));
  for (const k of WAGON_KIND_ORDER) assert.ok(pool.partsOf(k), `the ${k} bake loaded`);
  return { pool, renderer, rig, anchors, state };
}

const YAW = 30;
const ROT = quatAngleAxis(YAW, [0, 1, 0]);
const AT = [12, 0, -40];
/** A peer's record pulling its wagon of kind code `wk`, with its rider on the hitch. */
function pulledRecord(wk) {
  return { w: [HCC_WIRE_KIND.Trailing, AT[0], AT[1], AT[2], ROT[0], ROT[1], ROT[2], ROT[3], 0, 0], wk };
}
function hitchOfRecord(kind) {
  const f = quatForward(ROT), h = WAGON_KINDS[kind].hitch;
  return [AT[0] + f[0] * h, AT[1] + 0.9, AT[2] + f[2] * h];
}
const inv = [-ROT[0], -ROT[1], -ROT[2], ROT[3]];
const toWagon = (frame, q) => quatRotate(inv, [q[0] - frame.at[0], q[1] - frame.at[1], q[2] - frame.at[2]]);

async function pulledPeer(kind) {
  const H = await poolHarness({ kind: 'cart', horses: 1 });
  H.anchors.set('p1', hitchOfRecord(kind));
  assert.ok(H.pool.applyOwner('p1', pulledRecord(WAGON_KIND_ORDER.indexOf(kind))));
  H.pool.frame(1 / 60, [0, 2, 0]);
  H.pool.frame(1 / 60, [0, 2, 0]);
  const drawn = H.pool.draw3d({}, { proj: new Float32Array(16), view: new Float32Array(16), eye: [0, 2, 0] });
  const frame = H.pool.drawnFrameOf('p1');
  const feet = H.rig.drawn.map((h) => toWagon(frame, h.feet));
  const ropes = H.pool.harness.get('p1')?.ropes ?? [];
  return { H, drawn, feet, traces: ropes.filter((r) => r.kind === 'trace').length, reins: ropes.filter((r) => r.kind === 'rein').length };
}

const horsesItems = (kind, n) => [newWagonItem(kind), ...Array.from({ length: n }, () => ({ templateIndex: TRANSPORT_HORSE }))];
const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} vs ${b}`);

// Recorded before the royal caravan took four horses.
const SHORT_BEFORE = {
  cart: "Your Small Cart needs a horse to pull it. Buy another at a town's Stable.",
  openWagon: "Your Open Wagon needs two horses to pull it. Buy another at a town's Stable.",
  caravan: "Your Caravan needs two horses to pull it. Buy another at a town's Stable.",
};
const TRACES_BEFORE = {
  caravan: [[0, -1, [-0.95, -0.07999999999999996, 6.11], true], [0, 1, [-0.35000000000000003, -0.07999999999999996, 6.11], true], [1, -1, [0.35000000000000003, -0.07999999999999996, 6.11], true], [1, 1, [0.95, -0.07999999999999996, 6.11], true]],
  openWagon: [[0, -1, [-0.95, -0.07999999999999996, 5.51], true], [0, 1, [-0.35000000000000003, -0.07999999999999996, 5.51], true], [1, -1, [0.35000000000000003, -0.07999999999999996, 5.51], true], [1, 1, [0.95, -0.07999999999999996, 5.51], true]],
};
const CARAVAN_FEET_BEFORE = [[-0.65, 7.7], [0.65, 7.7]];

test('the royal needs four horses, the others as before', () => {
  assert.equal(wagonHorsesOf('royal'), 4);
  const four = "Your Royal Caravan needs four horses to pull it. Buy more at a town's Stable.";
  assert.equal(WAGON_TEAM_TEXT.short('royal'), four);
  for (const n of [2, 3]) assert.equal(wagonTeamShort(horsesItems('royal', n)), four, `${n} horses`);
  for (const n of [0, 4]) assert.equal(wagonTeamShort(horsesItems('royal', n)), null, `${n} horses`);
  for (const [kind, words] of Object.entries(SHORT_BEFORE)) assert.equal(WAGON_TEAM_TEXT.short(kind), words, kind);
  assert.equal(wagonTeamShort(horsesItems('caravan', 1)), SHORT_BEFORE.caravan);
  assert.equal(wagonTeamShort(horsesItems('caravan', 2)), null);
  assert.equal(wagonTeamShort(horsesItems('cart', 1)), null);
});

test('traces: two roots for each horse, on its own pair\'s tree', () => {
  const roots = traceRootsOf('royal');
  assert.equal(roots.length, 8);
  assert.deepEqual([...new Set(roots.map((r) => r[0]))].sort(), [0, 1, 2, 3]);
  const layout = teamLayoutOf('royal');
  for (const [slot, side, q] of roots) {
    const l = layout[slot];
    near(q[0], l.x + side * TEAM.tree.half, 1e-9, `slot ${slot} x`);
  }
  const zOf = (slots) => roots.filter((r) => slots.includes(r[0])).map((r) => r[2][2]);
  const rear = zOf([0, 1]), lead = zOf([2, 3]);
  for (const z of lead) near(z - rear[0], ROYAL_LEADERS_AHEAD, 0.01, 'leaders ahead');
  near(lead[0], WAGON_KINDS.royal.hitch + ROYAL_LEADERS_AHEAD - TEAM.tree.back - 0.04, 1e-9, 'leaders\' tree');
  assert.deepEqual(traceRootsOf('caravan'), TRACES_BEFORE.caravan);
  assert.deepEqual(traceRootsOf('openWagon'), TRACES_BEFORE.openWagon);
  assert.equal(teamSidesOf('royal').length, 2);
});

test('a pulled royal team is four horses on the pole, seen by a peer too', async () => {
  const { drawn, feet, traces, reins } = await pulledPeer('royal');
  assert.equal(drawn, 4);
  const hitch = WAGON_KINDS.royal.hitch;
  const want = teamLayoutOf('royal').map((l) => [l.x, hitch - l.back]);
  const got = feet.map((q) => [q[0], q[2]]);
  for (const w of want) assert.ok(got.some((g) => Math.abs(g[0] - w[0]) <= 0.05 && Math.abs(g[1] - w[1]) <= 0.05), `a horse at ${w} (have ${JSON.stringify(got)})`);
  assert.equal(traces, 8);
  assert.equal(reins, 4);
});

test('the Caravan\'s pair is untouched', async () => {
  const { drawn, feet, traces, reins } = await pulledPeer('caravan');
  assert.equal(drawn, 2);
  assert.equal(traces, 4);
  assert.equal(reins, 2);
  const got = feet.map((q) => [q[0], q[2]]).sort((a, b) => a[0] - b[0]);
  got.forEach((g, i) => { near(g[0], CARAVAN_FEET_BEFORE[i][0], 0.01, 'x'); near(g[1], CARAVAN_FEET_BEFORE[i][1], 0.01, 'z'); });
});

test('TEAM_MAX covers the longest team', async () => {
  assert.equal(TEAM_MAX, 5);
  const H = await poolHarness({ kind: 'royal', horses: 4 });
  const lone = { position: [0, 0, 0], forward: [0, 0, 1], frame: 0, walking: false, isInteractive: true };
  const wagonAt = (kind, w) => ({ position: [0, 0, 0], rotation: [0, 0, 0, 1], tier: 0, angle: 0, model: kind, look: null, passengers: [], turn: null, hitch: [0, 0, WAGON_KINDS[kind].hitch], axle: [0, 0, 0], ...w });
  let longest = 0;
  for (const kind of WAGON_KIND_ORDER) {
    H.state.kind = kind;
    const branches = [
      { wagon: wagonAt(kind, { kind: HCC_WIRE_KIND.Trailing, hitched: true }), horse: null },
      { wagon: wagonAt(kind, { kind: HCC_WIRE_KIND.Following, hitched: true }), horse: lone },
      { wagon: wagonAt(kind, { kind: HCC_WIRE_KIND.Deployed, hitched: true }), horse: lone },
      { wagon: wagonAt(kind, { kind: HCC_WIRE_KIND.Deployed, hitched: false }), horse: lone },
      { wagon: wagonAt(kind, { kind: HCC_WIRE_KIND.Deployed, hitched: false }), horse: null },
    ];
    for (const s of branches) for (let n = 1; n <= 6; n++) {
      H.state.horses = n;
      const team = H.pool.teamOf('', { ...s, deployed: s.wagon.kind === HCC_WIRE_KIND.Deployed }, 0, {});
      assert.ok(team.length <= TEAM_MAX, `${kind} ${s.wagon.kind}/${s.wagon.hitched} with ${n}: ${team.length}`);
      longest = Math.max(longest, team.length);
    }
  }
  assert.equal(longest, 4, 'the royal in harness or parked with its lone horse shows four');
  // A team drawn on billboards (the 3D rig not ready) frees every batch it made.
  const P = await poolHarness({ kind: 'cart', horses: 1 });
  P.renderer.uploadTexture = () => {};
  const flat = createHorseCartPool({
    renderer: P.renderer, bakedWagon: async (k) => bake(k), collider: () => null, peerAnchor: (id) => P.anchors.get(id) ?? null, horses3d: () => null,
    fetchFn: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }), decode: () => ({ width: 1, height: 1, data: new Uint8Array(4) }),
    log: { warn() {}, error() {} },
  });
  for (const k of WAGON_KIND_ORDER) flat.partsOf(k);
  for (let i = 0; i < 20 && (!flat.presentation.horseArt.ensureStationary() || WAGON_KIND_ORDER.some((k) => !flat.partsOf(k))); i++) await new Promise((r) => setTimeout(r, 0));
  assert.ok(flat.presentation.horseArt.ensureStationary(), 'the still horse pictures loaded');
  P.anchors.set('p1', hitchOfRecord('royal'));
  const made = P.renderer.batchesCreated;
  flat.applyOwner('p1', pulledRecord(3));
  flat.frame(1 / 60, [0, 2, 0]);
  flat.frame(1 / 60, [0, 2, 0]);
  assert.equal(P.renderer.batchesCreated - made, 4, 'a batch for each royal horse');
  flat.destroyAll();
  assert.equal(P.renderer.batchesCreated - P.renderer.batchesDestroyed, 0);
  H.pool.destroyAll();
  assert.equal(H.renderer.batchesCreated - H.renderer.batchesDestroyed, 0);
});
