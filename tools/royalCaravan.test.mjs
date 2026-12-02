import test from 'node:test';
import assert from 'node:assert/strict';
import { TEX, wagonArt, wagonLookArt, lookRecord } from '../src/world/wagonArt.js';
import { ROYAL_PALETTE } from '../src/world/royalCaravanArt.js';
import { GALLEON_TEX_SIZE } from '../src/world/galleonArt.js';

const NEW_KEYS = ['rcWall', 'rcLower', 'rcEnd', 'rcTrim', 'rcBrass', 'rcGlass', 'rcFloor', 'rcRoomWall', 'rcPillar', 'rcCaparison', 'rcBanner', 'rcWheel', 'rcLantern', 'rcCore'];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const texels = (img) => { const out = []; for (let i = 0; i < img.data.length; i += 4) out.push([img.data[i], img.data[i + 1], img.data[i + 2]]); return out; };
const pic = (key) => wagonArt().find(([rec]) => rec === TEX[key])[1];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test("the palette is the owner's five colours", () => {
  assert.deepEqual(Object.keys(ROYAL_PALETTE), ['purple', 'midnight', 'gold', 'walnut', 'astral']);
  assert.deepEqual(Object.values(ROYAL_PALETTE), [[0x29, 0x1C, 0x40], [0x18, 0x26, 0x3D], [0xC5, 0xA0, 0x5A], [0x49, 0x30, 0x25], [0xA3, 0xD9, 0xEF]]);
  assert.ok(Object.isFrozen(ROYAL_PALETTE));
});

test('every new record has a painter and a square picture', () => {
  const art = wagonArt();
  let next = TEX.jewel + 1;
  for (const key of NEW_KEYS) {
    assert.equal(TEX[key], next++, key);
    const held = art.filter(([rec]) => rec === TEX[key]);
    assert.equal(held.length, 1, key);
    assert.equal(held[0][1].width, GALLEON_TEX_SIZE, key);
    assert.equal(held[0][1].height, GALLEON_TEX_SIZE, key);
  }
});

test('the wall picture is mostly purple and midnight with gold trim', () => {
  const t = texels(pic('rcWall'));
  const dark = t.filter((c) => dist(c, ROYAL_PALETTE.purple) < 40 || dist(c, ROYAL_PALETTE.midnight) < 40).length / t.length;
  const gold = t.filter((c) => dist(c, ROYAL_PALETTE.gold) < 40).length / t.length;
  assert.ok(dark > 0.5, `dark ${dark}`);
  assert.ok(gold >= 0.03, `gold ${gold}`);
});

test('the glass picture is astral and has no star dots', () => {
  const t = texels(pic('rcGlass'));
  const mean = [0, 1, 2].map((k) => t.reduce((s, c) => s + c[k], 0) / t.length);
  assert.ok(dist(mean, ROYAL_PALETTE.astral) < 50);
  const ml = lum(mean);
  assert.ok(t.every((c) => lum(c) <= 1.25 * ml));
});

test('the royal looks repaint the same records and differ from look 0', () => {
  const names = ['crimson', 'royalBlue', 'purple', 'ivory', 'emerald', 'ebony'];
  const base = Buffer.from(pic('rcWall').data);
  for (let i = 1; i <= 5; i++) {
    const art = wagonLookArt('royal', i, names[i]);
    assert.deepEqual(art.map(([rec]) => rec), ['rcWall', 'rcEnd', 'rcCaparison', 'rcBanner'].map((k) => lookRecord(TEX[k], i)));
    assert.notDeepEqual(Buffer.from(art[0][1].data), base, names[i]);
  }
});

// Task 2: the bake at the reference sheet's size.
import { readFileSync } from 'node:fs';
import { bakeRoyalWagon, royalMeasures, SCALE } from './bakeRoyalWagon.mjs';
import { bakeJson } from './shipBake.mjs';

const royalAt = new URL('../src/assets/wagons/royal.json', import.meta.url);
const near = (got, want, tol = 0.15, what = '') => assert.ok(Math.abs(got - want) <= tol, `${what} ${got} not ${want} +-${tol}`);
const boxOfParts = (parts) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.positions[i + k]); hi[k] = Math.max(hi[k], p.positions[i + k]); }
  return { lo, hi };
};
const royal = () => { const bake = bakeRoyalWagon(); return { parts: bake.parts, m: royalMeasures(bake.parts), of: (role) => bake.parts.filter((p) => p.role === role) }; };

test('the bake is procedural and bakes the same again', () => {
  const text = readFileSync(royalAt, 'utf8'), bake = bakeRoyalWagon();
  assert.equal(SCALE, 1);
  assert.deepEqual(JSON.parse(text), JSON.parse(bakeJson(bake)));
  assert.ok(Buffer.byteLength(text) < 600000, `${Buffer.byteLength(text)} bytes`);
  const tris = bake.parts.reduce((s, p) => s + p.triangles.length / 3, 0);
  assert.ok(tris < 15000, `${tris} triangles`);
  const roles = new Set(bake.parts.map((p) => p.role));
  for (const r of ['body', 'lower', 'trim', 'dome', 'domeGlass', 'crown', 'driverBox', 'step', 'supportLeg', 'fender', 'axleRear', 'wheelRearRight', 'wheelRearLeft', 'banner', 'lantern']) assert.ok(roles.has(r), r);
  assert.ok(![...roles].some((r) => r.startsWith('wheelFront') || r === 'axleFront' || r === 'bogie'));
});

test("the cabin is the sheet's size", () => {
  const { parts, m, of } = royal();
  const body = boxOfParts(of('body'));
  near(body.hi[2] - body.lo[2], 8.3, 0.15, 'length');
  near(body.hi[0] - body.lo[0], 3.7, 0.15, 'width');
  near(body.lo[2], -1.8, 0.15, 'rear');
  const over = boxOfParts(parts.filter((p) => !['step', 'driverBox', 'banner', 'lantern'].includes(p.role)));
  near(over.hi[0] - over.lo[0], 4.5, 0.1, 'width over the wheels');
  near(m.eavesY, 3.1, 0.15, 'eaves');
  near(m.domeY, 4.6, 0.15, 'dome');
  near(boxOfParts(of('crown')).hi[1], 5.0, 0.15, 'crown');
  assert.equal(m.twoWheel, true);
});

test('two rear wheels 2 m across and nothing at the front', () => {
  const { parts } = royal();
  const wheels = parts.filter((p) => p.role.startsWith('wheel'));
  assert.deepEqual(wheels.map((p) => p.role).sort(), ['wheelRearLeft', 'wheelRearRight']);
  for (const w of wheels) {
    const b = boxOfParts([w]);
    near((b.hi[1] - b.lo[1]) / 2, 1.0, 0.05, `${w.role} radius`);
    near((b.hi[2] + b.lo[2]) / 2, 0, 0.05, `${w.role} centre`);
  }
  for (const p of parts.filter((q) => q.role !== 'supportLeg' && q.role !== 'step')) {
    for (let i = 0; i < p.positions.length; i += 3) {
      const y = p.positions[i + 1], z = p.positions[i + 2];
      assert.ok(!(z > 4.0 && y < 0.3), `${p.role} has a corner at y ${y}, z ${z}`);
    }
  }
});

test('the door and steps are on the right, 5 to 6 m from the rear', () => {
  const { m, of } = royal();
  assert.ok(m.door.x > m.sideX, `door x ${m.door.x}`);
  assert.ok(m.door.z0 >= 3.2 - 0.15 && m.door.z1 <= 4.2 + 0.15, JSON.stringify(m.door));
  const s = boxOfParts(of('step'));
  assert.ok(s.lo[0] > m.sideX, `steps from x ${s.lo[0]}`);
  assert.ok(s.lo[2] >= m.door.z0 && s.hi[2] <= m.door.z1, `steps z ${s.lo[2]}..${s.hi[2]}`);
});

test('the dome glass is its own part under the dome ribs', () => {
  const { of } = royal();
  assert.equal(of('domeGlass').length, 1);
  const g = boxOfParts(of('domeGlass')), d = boxOfParts(of('dome'));
  for (let k = 0; k < 3; k++) assert.ok(g.lo[k] >= d.lo[k] - 0.05 && g.hi[k] <= d.hi[k] + 0.05, `axis ${k}`);
});

test('six seats inside the cabin', () => {
  const { m } = royal();
  assert.equal(m.seats.length, 6);
  for (const [x, y, z, yaw] of m.seats) {
    assert.ok(Math.abs(x) < m.innerX && z > m.rearZ && z < m.frontZ && y === m.floorY, JSON.stringify([x, y, z, yaw]));
    assert.ok(Number.isFinite(yaw));
  }
});

// The rest pose: pitched forward about the axle until the support leg's foot meets the ground.
const restPitch = (m) => { const dy = m.axleY - m.leg[1], z = m.leg[2], R = Math.hypot(dy, z); return Math.atan2(z, dy) - Math.acos(m.axleY / R); };
const restedY = (m, t, y, z) => m.axleY + (y - m.axleY) * Math.cos(t) - z * Math.sin(t);

test('at rest on its leg the steps stand on the ground and nothing sinks under it', () => {
  const { parts, m, of } = royal();
  const t = restPitch(m);
  assert.ok(t > 0 && t < (12 * Math.PI) / 180, `pitch ${t}`);
  near(restedY(m, t, m.leg[1], m.leg[2]), 0, 1e-6, 'leg foot');
  const lowest = (ps) => Math.min(...ps.flatMap((p) => { const out = []; for (let i = 0; i < p.positions.length; i += 3) out.push(restedY(m, t, p.positions[i + 1], p.positions[i + 2])); return out; }));
  const step = lowest(of('step'));
  assert.ok(step >= -0.03 && step < 0.05, `steps' lowest y at rest ${step}`);
  for (const p of parts) assert.ok(lowest([p]) >= -0.03, `${p.role} sinks to ${lowest([p])} at rest`);
  for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) if (p.role !== 'supportLeg' && p.role !== 'step' && !p.role.startsWith('wheel')) assert.ok(p.positions[i + 1] >= -1e-9, p.role);
});

test('noseZ is the foremost corner, the driver\'s box front', () => {
  const { parts, m } = royal();
  assert.equal(m.noseZ, Math.max(...parts.flatMap((p) => p.positions.filter((_, i) => i % 3 === 2))));
  near(m.noseZ, 8.2, 0.1, 'nose');
});

// Task 3: the loader. Two-wheeled kinds, the royal measures, the four-horse layout and the side door.
import { wagonGeometry, isTwoWheel, restPitchOf, teamLayoutOf, teamSidesOf, doorFor, pitchedPoint, wagonFaceSkin, buildBakedWagonParts, MEASURED, TEAM, CART_REST_PITCH_DEG } from '../src/world/wagonModels.js';
import { WAGON_KINDS } from '../src/travel/wagonKinds.js';
import { REST_PITCH_DEG } from './bakeRoyalWagon.mjs';

const bakeOf = (kind) => JSON.parse(readFileSync(new URL(`../src/assets/wagons/${kind}.json`, import.meta.url), 'utf8'));
const geoSum = (g) => [g.statics, ...(g.bogie ? [g.bogie.geometry] : []), ...g.wheels.map((w) => w.geometry)]
  .reduce((a, x) => a + x.positions.reduce((p, v) => p + Math.abs(v), 0) + x.uvs.reduce((p, v) => p + Math.abs(v), 0), 0);
const counts = (x) => [x.positions.length / 3, x.indices.length];

test("the other kinds' geometry is unchanged", () => {
  // Recorded before the loader learnt two-wheeled kinds: [vertices, indices] per mesh, and a sum over positions and uvs.
  const was = {
    cart: { statics: [204, 204], bogie: null, wheels: [[84, 84], [84, 84]], sum: 1276.883 },
    openWagon: { statics: [270, 270], bogie: [408, 408], wheels: [[84, 84], [84, 84], [84, 84], [84, 84]], sum: 6689.119 },
    caravan: { statics: [180, 180], bogie: [408, 408], wheels: [[84, 84], [84, 84], [84, 84], [84, 84]], sum: 6104.502 },
  };
  for (const [kind, w] of Object.entries(was)) {
    const g = wagonGeometry(bakeOf(kind));
    assert.deepEqual(counts(g.statics), w.statics, kind);
    assert.deepEqual(g.bogie ? counts(g.bogie.geometry) : null, w.bogie, kind);
    assert.deepEqual(g.wheels.map((x) => counts(x.geometry)), w.wheels, kind);
    near(geoSum(g), w.sum, 0.01, kind);
    assert.equal(g.glass, null, kind);
  }
});

test('royal loads as a two-wheeled kind with its glass apart', () => {
  assert.equal(isTwoWheel('royal'), true);
  assert.equal(isTwoWheel('cart'), true);
  assert.equal(isTwoWheel('caravan'), false);
  assert.equal(isTwoWheel('openWagon'), false);
  const g = wagonGeometry(bakeOf('royal'));
  assert.equal(g.wheels.length, 2);
  assert.equal(g.bogie, null);
  assert.ok(g.glass && g.glass.indices.length > 0, 'glass');
  assert.ok(g.glass.slots.every((s) => s.record === TEX.rcGlass));
  assert.equal(g.glass.indices.length, bakeOf('royal').parts.find((p) => p.role === 'domeGlass').triangles.length, 'the glass is the dome glass');
  const parts = buildBakedWagonParts(g, (m) => m);
  assert.equal(parts.bogie, null);
  assert.ok(parts.glass, 'the parts carry the glass');
});

test('royal rests forward on its leg', () => {
  const p = restPitchOf('royal');
  assert.ok(p > 0 && p < 12, `pitch ${p}`);
  near(p, REST_PITCH_DEG, 0.01, 'the bake\'s rest pitch');
  const m = MEASURED.royal;
  // pitchedPoint lifts the nose for a positive pitch (the cart's hitchPitch levels it), so the rest is its negative.
  const foot = pitchedPoint({ axlePivot: [0, m.axleY, 0] }, m.leg, -p);
  near(foot[1], 0, 0.03, 'leg foot');
  assert.equal(restPitchOf('cart'), CART_REST_PITCH_DEG);
  assert.equal(restPitchOf('caravan'), 0);
});

test('four horses in two pairs, the rig about 19 m', () => {
  const team = teamLayoutOf('royal');
  assert.ok(Object.isFrozen(team));
  assert.equal(team.length, 4);
  assert.deepEqual(team.map((t) => t.back), [0, 0, -5, -5]);
  for (const t of team) assert.equal(Math.abs(t.x), TEAM.side);
  // A horse stands on its hitch point; its nose is the model's forward bound ahead of it.
  const nose = JSON.parse(readFileSync(new URL('../src/assets/horse/courser.json', import.meta.url), 'utf8')).frame.bounds.max[1];
  const hitch = WAGON_KINDS.royal.hitch, front = hitch - Math.min(...team.map((t) => t.back)) + nose;
  near(front, 17.2, 0.8, 'leaders\' front');
  const rump = JSON.parse(readFileSync(new URL('../src/assets/horse/courser.json', import.meta.url), 'utf8')).frame.bounds.min[1];
  assert.ok(hitch + rump > MEASURED.royal.noseZ, 'the rear pair stands clear of the driver\'s box');
  assert.equal(teamSidesOf('royal').length, 2);
  assert.deepEqual(teamLayoutOf('caravan').map((t) => [t.x, t.back]), [[-TEAM.side, 0], [TEAM.side, 0]]);
  assert.deepEqual(teamLayoutOf('cart').map((t) => [t.x, t.back]), [[0, 0]]);
});

test('the royal door is on the right', () => {
  const d = doorFor('royal'), m = MEASURED.royal;
  assert.equal(d.yaw, 90);
  assert.ok(d.step[0] > m.sideX);
  assert.ok(d.step[2] > m.door.z0 && d.step[2] < m.door.z1);
  assert.deepEqual(doorFor('caravan').yaw, 180);
});

test('the name is Royal Caravan', () => {
  assert.equal(WAGON_KINDS.royal.name, 'Royal Caravan');
});

test('the royal roles dress in the rc records', () => {
  const m = MEASURED.royal, skin = (role, n, c) => wagonFaceSkin('royal', role, n, c).rec;
  assert.equal(skin('body', [1, 0, 0], [m.sideX, 2, 2]), TEX.rcWall);
  assert.equal(skin('body', [0, 0, 1], [0, 2, m.frontZ]), TEX.rcEnd);
  assert.equal(skin('body', [0, 0, -1], [0, 2, m.rearZ]), TEX.rcEnd);
  assert.equal(skin('lower', [1, 0, 0], [m.sideX, 0.9, 0]), TEX.rcLower);
  assert.equal(skin('trim', [0, 1, 0], [0, 3, 0]), TEX.rcTrim);
  for (const r of ['dome', 'crown', 'supportLeg', 'axleRear']) assert.equal(skin(r, [0, 1, 0], [0, 3, 0]), TEX.rcBrass, r);
  for (const r of ['step', 'driverBox']) assert.equal(skin(r, [0, 1, 0], [0, 1, 7]), TEX.rcWheel, r);
  assert.equal(skin('fender', [0, 1, 0], [2.05, 2.1, 0]), TEX.rcLower);
  assert.equal(skin('domeGlass', [0, 1, 0], [0, 4, 2]), TEX.rcGlass);
  assert.equal(skin('banner', [1, 0, 0], [1.7, 4, -1.5]), TEX.rcBanner);
  assert.equal(skin('lantern', [1, 0, 0], [2, 2.25, 6.6]), TEX.rcLantern);
  assert.equal(skin('wheelRearLeft', [-1, 0, 0], [-2.05, 1, 0]), TEX.rcWheel);
  const used = new Set(wagonGeometry(bakeOf('royal')).statics.slots.map((s) => s.record));
  for (const k of ['royalSide', 'royalFront', 'royalRear', 'royalRoof', 'royalBanner', 'royalWheel', 'gilt', 'jewel']) assert.ok(!used.has(TEX[k]), k);
});

// ---- Task 4: the Star Reader ------------------------------------------------------------------------------------
import { starReaderParts, starReaderModel, ringTurns, corePulse, RING_SPEEDS, RING_AXES, STAR_READER_BOX, STAR_READER_RECORDS } from '../src/world/starReaderModel.js';
const boxOf = (ms) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const m of ms) for (let i = 0; i < m.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.positions[i]); hi[i % 3] = Math.max(hi[i % 3], m.positions[i]); } return { lo, hi }; };

test('the reader is 2.4 m tall, its pedestal 1.3 m across, its outer ring 1.6 m', () => {
  const p = starReaderParts();
  const all = boxOf([p.base, ...p.rings, p.core]);
  assert.ok(Math.abs(all.lo[1]) < 1e-6 && Math.abs(all.hi[1] - 2.4) < 0.04, JSON.stringify(all));
  const b = boxOf([p.base]);
  assert.ok(Math.abs(b.hi[0] - b.lo[0] - 1.3) < 0.02 && Math.abs(b.hi[2] - b.lo[2] - 1.3) < 0.02);
  const r0 = boxOf([p.rings[0]]);
  assert.ok(Math.abs(r0.hi[1] - r0.lo[1] - 1.6) < 0.08 && Math.abs(r0.hi[0] - r0.lo[0] - 1.6) < 0.08 && r0.hi[2] - r0.lo[2] < 0.1);
  assert.equal(p.rings.length, 4);
  for (const rec of [TEX.rcBrass, TEX.rcCore, TEX.rcLower]) assert.ok(STAR_READER_RECORDS.includes(rec));
  const used = new Set([p.base, ...p.rings, p.core].flatMap((m) => m.subMeshes.map((s) => s.textureRecord)));
  for (const rec of used) assert.ok(STAR_READER_RECORDS.includes(rec));
  assert.ok(STAR_READER_BOX.max[1] >= 2.4 && STAR_READER_BOX.max[0] >= 0.8);
  assert.ok(starReaderModel().indices.length > 0 && Object.isFrozen(RING_AXES));
});

test('ring angles depend only on time and differ per ring', () => {
  assert.deepEqual(ringTurns(10), ringTurns(10));
  assert.equal(new Set(RING_SPEEDS).size, 4);
  const TAU = 2 * Math.PI;
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(RING_SPEEDS[i]) >= 0.05 && Math.abs(RING_SPEEDS[i]) <= 0.4);
    if (i) assert.ok(RING_SPEEDS[i] * RING_SPEEDS[i - 1] < 0);
    const d = (((ringTurns(3)[i] - ringTurns(0)[i] - 3 * RING_SPEEDS[i]) % TAU) + TAU) % TAU;
    assert.ok(Math.min(d, TAU - d) < 1e-9);
  }
});

test('motion stays finite after a very long session', () => {
  for (const a of ringTurns(1e7)) assert.ok(Number.isFinite(a) && a >= 0 && a < 2 * Math.PI);
  const c = corePulse(1e7);
  assert.ok(Number.isFinite(c) && c >= 0.6 && c <= 1);
  assert.ok(Math.abs(corePulse(1) - corePulse(5)) < 1e-9);
});
