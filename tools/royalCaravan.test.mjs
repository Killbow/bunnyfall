import test from 'node:test';
import assert from 'node:assert/strict';
import { TEX, wagonArt, wagonLookArt, lookRecord, isGlowRecord } from '../src/world/wagonArt.js';
import { royalDomeUv, royalWheelUv } from '../src/world/wagonModels.js';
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
  let next = TEX.harness + 9; // 21..28 stay reserved for the first royal coach
  assert.ok(art.every(([rec]) => rec < 21 || rec > 28), 'records 21..28 are reserved and unpainted');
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

test('the dome picture is the Nowhere Tavern\'s night sky: deep blue, with stars', () => {
  const t = texels(pic('rcDome'));
  const mean = [0, 1, 2].map((k) => t.reduce((s, c) => s + c[k], 0) / t.length);
  assert.ok(lum(mean) < 70 && mean[2] > mean[0], `dark blue ${mean}`);
  const stars = t.filter((c) => lum(c) > 200).length;
  assert.ok(stars > 4 && stars < t.length * 0.05, `stars ${stars}`);
  const S = GALLEON_TEX_SIZE, img = pic('rcDome'), row = (y) => lum(texels({ data: img.data.slice(y * S * 4, (y + 1) * S * 4) }).reduce((s, c) => [s[0] + c[0] / S, s[1] + c[1] / S, s[2] + c[2] / S], [0, 0, 0]));
  assert.ok(row(S - 1) > row(0), 'lighter at the dome\'s foot than at its top');
});

test('the dome glass and the wheels are mapped along their shapes', () => {
  const dome = { y0: 3.25, y1: 4.6, z: 2.35, rx: 1.55, rz: 2.4 };
  // A face behind the dome, across the seam: its corners stay within one picture of each other.
  const corner = (t) => [1.55 * Math.sin(t), 3.5, 2.35 + 2.4 * Math.cos(t)];
  const us = [Math.PI - 0.1, Math.PI + 0.1].map((t) => royalDomeUv(corner(t), corner(Math.PI), dome)[0]);
  assert.ok(Math.abs(us[1] - us[0]) < 0.2, `seam ${us}`);
  assert.ok(royalDomeUv([0, 4.6, 0], [0, 4.6, 0], dome)[1] > royalDomeUv([0, 3.3, 0], [0, 3.3, 0], dome)[1], 'v rises up the dome');
  // The grain (u) runs out along a spoke, and round the felloe.
  const pivot = [2.05, 1, 0], a = 0.7, along = (r, x = 2.05) => [x, 1 + r * Math.sin(a), r * Math.cos(a)];
  const spoke = royalWheelUv(along(0.5), pivot, 1, 0.6);
  assert.ok(Math.abs(spoke(along(0.7))[0] - spoke(along(0.3))[0]) > 0.5, 'u along the spoke');
  assert.ok(Math.abs(spoke(along(0.7))[1] - spoke(along(0.3))[1]) < 1e-9, 'v across it');
  const round = (b, r = 0.92) => [2.05, 1 + r * Math.sin(b), r * Math.cos(b)];
  const rim = royalWheelUv(round(a), pivot, 1, 0.6);
  assert.ok(Math.abs(rim(round(a + 0.2))[0] - rim(round(a - 0.2))[0]) > 0.5, 'u round the felloe');
  assert.ok(Math.abs(rim(round(a + 0.2))[1] - rim(round(a - 0.2))[1]) < 1e-9, 'v across it');
  assert.equal(isGlowRecord(TEX.rcDome), true, 'the dome lights itself');
  assert.equal(isGlowRecord(TEX.rcGlass) || isGlowRecord(TEX.rcWheel), false);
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
import { readFileSync, existsSync } from 'node:fs';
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
  }
});

test('royal loads as a two-wheeled kind with its star-glass dome in its body', () => {
  assert.equal(isTwoWheel('royal'), true);
  assert.equal(isTwoWheel('cart'), true);
  assert.equal(isTwoWheel('caravan'), false);
  assert.equal(isTwoWheel('openWagon'), false);
  const g = wagonGeometry(bakeOf('royal'));
  assert.equal(g.wheels.length, 2);
  assert.equal(g.bogie, null);
  assert.equal('glass' in g, false, 'no glass apart: the dome is opaque');
  assert.ok(g.statics.slots.some((s) => s.record === TEX.rcDome), 'the dome glass is in the body');
  assert.ok(g.far.slots.some((s) => s.record === TEX.rcDome), 'and in the far body');
  const parts = buildBakedWagonParts(g, (m) => m);
  assert.equal(parts.bogie, null);
  assert.equal('glass' in parts, false);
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
  assert.equal(skin('domeGlass', [0, 1, 0], [0, 4, 2]), TEX.rcDome);
  assert.equal(skin('banner', [1, 0, 0], [1.7, 4, -1.5]), TEX.rcBanner);
  assert.equal(skin('lantern', [1, 0, 0], [2, 2.25, 6.6]), TEX.rcLantern);
  assert.equal(skin('wheelRearLeft', [-1, 0, 0], [-2.05, 1, 0]), TEX.rcWheel);
  const used = new Set(wagonGeometry(bakeOf('royal')).statics.slots.map((s) => s.record));
  for (let rec = 21; rec <= 28; rec++) assert.ok(!used.has(rec), `reserved record ${rec}`);
});

// ---- Task 4: the Star Reader ------------------------------------------------------------------------------------
import { starReaderParts, ringTurns, corePulse, RING_SPEEDS, RING_AXES, STAR_READER_BOX, STAR_READER_RECORDS } from '../src/world/starReaderModel.js';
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
  assert.ok([p.base, ...p.rings, p.core].every((m) => m.indices.length > 0) && Object.isFrozen(RING_AXES));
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

// ---- Task 5: the royal room -------------------------------------------------------------------------------------
import {
  ROYAL_ROOM, ROYAL_ZONES, ROYAL_READER_AT, ROYAL_WALKWAY, ROYAL_DOOR_CLEAR, ROYAL_DOME, ROYAL_WINDOWS, ROYAL_ENTER,
  royalRoomModel, royalRoomGlass, royalRoomRibs,
} from '../src/world/royalRoomModel.js';
import { CARAVAN_ROOM, WAGON_ROOM_DIMS, caravanRoomModel } from '../src/world/caravanRoomModel.js';
import { CARAVAN_SCENE_NAME, ROYAL_SCENE_NAME, roomSceneNameOf, CARAVAN_ROOM_MODEL_ID, STAR_READER_MODEL_ID } from '../src/travel/caravanRoom.js';
import { caravanRoomEntry, wagonDoorAt } from '../src/travel/caravanRoomHost.js';
import { RING_RADII } from '../src/world/starReaderModel.js';
import { LIFT } from '../src/world/wagonModels.js';
import { SIDE_WIN_Z, END_WIN, WIN, DOOR } from './bakeRoyalWagon.mjs';
import { quatAngleAxis, quatRotate } from '../src/world/quat.js';

// Does the vertical line through (x, z) cross any triangle of `m`, and at what heights?
const hitsUp = (m, x, z) => {
  const ys = [], P = m.positions;
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.indices[t + k] * 3);
    const d = (i, j) => (P[j] - P[i]) * (z - P[i + 2]) - (P[j + 2] - P[i + 2]) * (x - P[i]);
    const s = [d(a, b), d(b, c), d(c, a)];
    if (!(s.every((v) => v >= 0) || s.every((v) => v <= 0)) || s.every((v) => v === 0)) continue;
    ys.push((P[a + 1] + P[b + 1] + P[c + 1]) / 3);
  }
  return ys;
};
const rectsMeet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const circleMeetsRect = ([cx, cz], r, q) => Math.hypot(cx - Math.min(Math.max(cx, q.x0), q.x1), cz - Math.min(Math.max(cz, q.z0), q.z1)) < r;
const fixed = (m) => { let s = 0; for (const v of m.positions) s += Math.abs(v); for (const v of m.uvs) s += Math.abs(v); return s; };

test('the room fits the cabin and the dome opens over the reader', () => {
  const m = MEASURED.royal, R = ROYAL_ROOM, W = 0.06;
  assert.ok(Object.isFrozen(R));
  assert.deepEqual(Object.keys(R), ['halfX', 'floorY', 'eavesY', 'domeY', 'rearZ', 'frontZ']);
  near(R.halfX, m.sideX - W, 1e-9, 'halfX');
  near(R.rearZ, m.rearZ + W, 1e-9, 'rearZ');
  near(R.frontZ, m.frontZ - W, 1e-9, 'frontZ');
  assert.ok(R.floorY + LIFT >= m.floorY && R.floorY + LIFT < m.floorY + 0.05, 'floor');
  near(R.eavesY + LIFT, m.eavesY - W, 1e-9, 'eaves');
  near(R.domeY + LIFT, m.domeY - W, 1e-9, 'dome');
  assert.ok(R.floorY < R.eavesY && R.eavesY < R.domeY);
  // The reader stands in the middle of the floor, under the dome's centre.
  assert.deepEqual([...ROYAL_READER_AT], [0, R.floorY, (m.rearZ + m.frontZ) / 2]);
  near(ROYAL_DOME.z, ROYAL_READER_AT[2], 1e-9, 'dome centre');
  // Nothing of the room over the reader or its outer ring: the dome is open there, under its glass and brass cap.
  const room = royalRoomModel(), glass = royalRoomGlass(), ribs = royalRoomRibs();
  const [rx, , rz] = ROYAL_READER_AT;
  for (let k = 0; k <= 8; k++) {
    // k = 0 is just off the centre, where every cap triangle meets.
    const a = k ? (2 * Math.PI * k) / 8 : 0.8, r = k ? RING_RADII[0] : 0.03, x = rx + r * Math.sin(a), z = rz + r * Math.cos(a);
    assert.deepEqual(hitsUp(room, x, z).filter((y) => y > R.floorY + 0.01), [], `opaque over ${x}, ${z}`);
    assert.ok(hitsUp(glass, x, z).length + hitsUp(ribs, x, z).length > 0, `glass or the brass cap over ${x}, ${z}`);
  }
  // The ceiling closes the room round the opening: over each zone and at the door.
  for (const q of [ROYAL_ZONES.A, ROYAL_ZONES.B, ROYAL_DOOR_CLEAR]) {
    const ys = hitsUp(room, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2);
    assert.ok(ys.some((y) => Math.abs(y - R.eavesY) < 1e-6), JSON.stringify(q));
  }
  // Everything stays inside the cabin, and the meshes wear the royal pictures.
  for (const mesh of [room, glass, ribs]) {
    const b = boxOf([mesh]);
    assert.ok(b.lo[0] >= -m.sideX - 1e-6 && b.hi[0] <= m.sideX + 1e-6, `${mesh.name} x`);
    assert.ok(b.lo[2] >= m.rearZ - 1e-6 && b.hi[2] <= m.frontZ + 1e-6, `${mesh.name} z`);
    assert.ok(b.lo[1] >= R.floorY - 1e-6 && b.hi[1] <= R.domeY + 1e-6, `${mesh.name} y`);
    assert.ok(mesh.indices.length > 0 && mesh.subMeshes.every((s) => s.textureRecord >= TEX.rcWall && s.textureRecord <= TEX.rcDome), mesh.name);
  }
  assert.deepEqual(glass.subMeshes.map((s) => s.textureRecord), [TEX.rcDome]);
  assert.deepEqual(ribs.subMeshes.map((s) => s.textureRecord), [TEX.rcBrass]);
  const recs = new Set(room.subMeshes.map((s) => s.textureRecord));
  for (const k of ['rcFloor', 'rcRoomWall', 'rcPillar', 'rcTrim', 'rcWindow']) assert.ok(recs.has(TEX[k]), k);
  assert.equal(recs.has(TEX.rcGlass), false, 'the windows wear their own clear glass, not the opaque dome glass');
  assert.equal(royalRoomModel({ records: { rcFloor: 999 } }).subMeshes.some((s) => s.textureRecord === 999), true, 'records swap pictures');
});

test("the room's openings line up with the bake's windows and door", () => {
  assert.deepEqual([...ROYAL_WINDOWS.sideZ], [...SIDE_WIN_Z]);
  assert.deepEqual([...ROYAL_WINDOWS.endX], [...END_WIN.x]);
  assert.equal(ROYAL_WINDOWS.half, WIN.half);
  assert.equal(ROYAL_WINDOWS.endHalf, END_WIN.half);
  near(ROYAL_WINDOWS.sill + LIFT, WIN.sill, 1e-9, 'sill');
  near(ROYAL_WINDOWS.spring + LIFT, WIN.spring, 1e-9, 'spring');
  near(ROYAL_WINDOWS.doorSpring + LIFT, DOOR.spring, 1e-9, 'door spring');
  assert.deepEqual([ROYAL_DOOR_CLEAR.z0, ROYAL_DOOR_CLEAR.z1], [DOOR.z0, DOOR.z1]);
  // The wall is open at each window's middle and closed between them, on both sides.
  const room = royalRoomModel(), R = ROYAL_ROOM, y = (ROYAL_WINDOWS.sill + ROYAL_WINDOWS.spring) / 2;
  const wallAt = (x, z) => { // the inner wall face is the plane x = +-halfX: is there a wall triangle there?
    const P = room.positions;
    for (let t = 0; t < room.indices.length; t += 3) {
      const v = [0, 1, 2].map((k) => room.indices[t + k] * 3);
      if (!v.every((i) => Math.abs(P[i] - x) < 1e-6)) continue;
      const d = (i, j) => (P[j + 1] - P[i + 1]) * (z - P[i + 2]) - (P[j + 2] - P[i + 2]) * (y - P[i + 1]);
      const s = [d(v[0], v[1]), d(v[1], v[2]), d(v[2], v[0])];
      if (s.every((q) => q >= 0) || s.every((q) => q <= 0)) return true;
    }
    return false;
  };
  for (const x of [R.halfX, -R.halfX]) {
    for (const z of SIDE_WIN_Z) assert.equal(wallAt(x, z), false, `window at ${x}, ${z}`);
    for (const z of [1.2, 2.15, 5.6]) assert.equal(wallAt(x, z), true, `wall at ${x}, ${z}`);
  }
  assert.equal(wallAt(R.halfX, (DOOR.z0 + DOOR.z1) / 2), false, 'the door is open on the right');
  assert.equal(wallAt(-R.halfX, (DOOR.z0 + DOOR.z1) / 2), true, 'and walled on the left');
  // The room's entry mark stands in the door's clear area.
  const q = ROYAL_DOOR_CLEAR, [ex, ey, ez] = ROYAL_ENTER;
  assert.ok(ex > q.x0 && ex < q.x1 && ez > q.z0 && ez < q.z1 && ey === R.floorY, JSON.stringify(ROYAL_ENTER));
});

test('zones, walkway and door never overlap', () => {
  const R = ROYAL_ROOM, { A, B } = ROYAL_ZONES, at = [ROYAL_READER_AT[0], ROYAL_READER_AT[2]];
  assert.ok(Object.isFrozen(ROYAL_ZONES) && Object.isFrozen(A) && Object.isFrozen(B) && Object.isFrozen(ROYAL_DOOR_CLEAR));
  near(ROYAL_WALKWAY, RING_RADII[0] + 0.9, 1e-9, 'walkway');
  assert.ok(A.z0 > B.z1, 'A is at the front, B at the rear');
  assert.equal(rectsMeet(A, B), false);
  for (const [name, z] of [['A', A], ['B', B]]) {
    assert.ok(z.x0 < z.x1 && z.z0 < z.z1, name);
    assert.ok(z.x0 >= -R.halfX && z.x1 <= R.halfX && z.z0 >= R.rearZ && z.z1 <= R.frontZ, `${name} in the room`);
    assert.equal(circleMeetsRect(at, ROYAL_WALKWAY, z), false, `${name} and the walkway`);
    assert.equal(rectsMeet(z, ROYAL_DOOR_CLEAR), false, `${name} and the door`);
  }
  assert.ok(at[0] - ROYAL_WALKWAY >= -R.halfX && at[0] + ROYAL_WALKWAY <= R.halfX, 'walkway across');
  assert.ok(at[1] - ROYAL_WALKWAY >= R.rearZ && at[1] + ROYAL_WALKWAY <= R.frontZ, 'walkway along');
  const q = ROYAL_DOOR_CLEAR;
  assert.ok(q.x1 <= R.halfX + 1e-9 && q.x1 > R.halfX - 1e-6 && q.x0 > 0, 'inside the right wall');
});

test("the caravan's room is unchanged", () => {
  assert.equal(WAGON_ROOM_DIMS.caravan, CARAVAN_ROOM);
  assert.equal(WAGON_ROOM_DIMS.royal, ROYAL_ROOM);
  // Recorded before the royal room existed.
  assert.deepEqual(JSON.parse(JSON.stringify(CARAVAN_ROOM)), { halfX: 1.3, floorY: -0.047499999999999994, eavesY: 2.06, peakY: 2.4566, rearZ: -0.6476999999999999, frontZ: 5.0564 });
  const c = caravanRoomModel();
  assert.deepEqual([c.positions.length / 3, c.indices.length], [66, 120]);
  near(fixed(c), 502.4781, 1e-3, 'caravan room');
  assert.deepEqual(c.subMeshes.map((s) => s.textureRecord), [19, 15, 18, 17, 16]);
  assert.equal(CARAVAN_SCENE_NAME, 'Caravan [WAGONS1]');
  assert.notEqual(ROYAL_SCENE_NAME, CARAVAN_SCENE_NAME);
  const room = (kind) => ({ v: 2, kind, origin: [10, 0, 20], turn: 0, step: [10, 0, 18], yaw: 0 });
  assert.equal(roomSceneNameOf(room('caravan')), CARAVAN_SCENE_NAME);
  assert.equal(roomSceneNameOf(room('royal')), ROYAL_SCENE_NAME);
  // The caravan's entry serves the caravan's room alone; the royal one its own room and the reader's pedestal on its
  // spot (it collides there), the rings, core, glass and ribs drawn per frame (royalRoomDraw.js).
  const cv = caravanRoomEntry(room('caravan'), (p) => p).hit;
  assert.deepEqual([...cv.roomModels.keys()], [CARAVAN_ROOM_MODEL_ID]);
  assert.equal(fixed(cv.roomModels.get(CARAVAN_ROOM_MODEL_ID)) > 0, true);
  assert.equal(cv.roomModels.get(CARAVAN_ROOM_MODEL_ID).name, 'Caravan room');
  assert.equal(cv.dfBlock.rmbBlock.subRecords[0].interior.block3dObjectRecords.some((r) => r.modelIdNum === STAR_READER_MODEL_ID), false);
  const rv = caravanRoomEntry(room('royal'), (p) => p).hit;
  assert.deepEqual([...rv.roomModels.keys()], [CARAVAN_ROOM_MODEL_ID, STAR_READER_MODEL_ID]);
  assert.equal(rv.roomModels.get(CARAVAN_ROOM_MODEL_ID).name, royalRoomModel().name);
  assert.equal(rv.roomModels.get(STAR_READER_MODEL_ID).name, 'Star Reader base', 'the pedestal alone');
  const reader = rv.dfBlock.rmbBlock.subRecords[0].interior.block3dObjectRecords.find((r) => r.modelIdNum === STAR_READER_MODEL_ID);
  near(reader.zPos * 0.025, ROYAL_READER_AT[2], 1e-6, 'reader z');
  near(-reader.yPos * 0.025, ROYAL_READER_AT[1], 1e-6, 'reader y');
});

test('leaving by the door faces out of the door', () => {
  const yawOf = (d) => (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  const turn = quatAngleAxis(30, [0, 1, 0]);
  const caravan = { step: [0, -1, -1.8], yaw: 180 };
  // The caravan's way out is unchanged: its rear, through the wagon's turn.
  const was = (door, position, rotation) => {
    const off = quatRotate(rotation, door.step), out = quatRotate(rotation, [0, 0, -1]);
    return { kind: 'caravan', position: [...position], rotation: [...rotation], step: [position[0] + off[0], position[1] + off[1], position[2] + off[2]], yaw: Math.atan2(out[0], out[2]) };
  };
  for (const q of [[0, 0, 0, 1], turn, quatAngleAxis(-123, [0, 1, 0])]) assert.deepEqual(wagonDoorAt(caravan, 'caravan', [5, 1, 7], q), was(caravan, [5, 1, 7], q));
  // The royal caravan's door is on its right: the player leaves facing right of the wagon's heading.
  const royal = doorFor('royal');
  const a = wagonDoorAt(royal, 'royal', [0, 0, 0], [0, 0, 0, 1]);
  near((a.yaw * 180) / Math.PI, 90, 1e-9, 'unturned');
  const b = wagonDoorAt(royal, 'royal', [0, 0, 0], turn);
  near((b.yaw * 180) / Math.PI, yawOf(quatRotate(turn, [1, 0, 0])), 1e-9, 'turned');
  assert.equal(wagonDoorAt(null, 'royal', [0, 0, 0], turn), null);
});

// Task 6: the room drawn each frame - the sky through the dome, the ribs, the turning reader, the glass last.
import { createRoyalWagonHost, STAR_READER_KEY } from '../src/systems/royalWagon/royalWagonHost.js';
import { STAR_READER_CENTRE } from '../src/world/starReaderModel.js';
import { royalRoomMatrix } from '../src/travel/caravanRoomHost.js';
import { transformPoint, multiply } from '../src/world/mat4.js';
import { layoutInterior } from '../src/world/interiorLayout.js';
import { Collider } from '../src/player/collider.js';

function fakeRenderer() {
  const calls = [], uploads = [];
  let live = 0, made = 0, gone = 0;
  return {
    calls, uploads, live: () => live, made: () => made, gone: () => gone,
    createMesh(cpu) { live++; made++; return { name: cpu.name, vao: {}, subMeshes: cpu.subMeshes }; },
    destroyMesh(m) { if (m) { live--; gone++; } },
    drawMesh(mesh, m, remap = null, opts = {}) { calls.push({ name: mesh.name, matrix: Array.from(m), translucent: opts.translucent ?? 0, noShadow: !!opts.noShadow }); },
    uploadTexture(archive, record, c32, opts) { uploads.push({ archive, record, opts }); },
    heldTexture: () => false,
  };
}
const royalRoomAt = (kind = 'royal') => ({ v: 2, kind, origin: [10, 0, 20], turn: 30, step: [10, 0, 18], yaw: 0 });
function roomHost({ room = royalRoomAt(), visit = null, ...more } = {}) {
  const at = { room, visit };
  const host = createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) }, online: () => true, registered: () => true, runs: () => true, realm: null,
    player: () => ({ goldPieces: 0, items: [] }), character: () => 'r1', pay: () => {}, credit: () => {},
    room: () => at.room, visit: () => at.visit, fromNative: (p) => p.map((v) => v * 0.025), say: () => {}, show: () => {}, ...more,
  });
  return { host, at };
}

test('the sky and room draw in any royal room shown; the Star Reader answers owner and guest', () => {
  for (const o of [{ room: royalRoomAt('caravan') }, { room: null }]) {
    const { host } = roomHost(o), r = fakeRenderer();
    assert.equal(host.skyIndoors(), false, JSON.stringify(o));
    host.drawRoom({ renderer: r, nowMs: 1000 });
    assert.deepEqual([r.calls.length, r.made()], [0, 0], JSON.stringify(o));
    assert.deepEqual(host.roomLights(), []);
  }
  // A visitor in someone's Royal Caravan sees the dome, the sky and the lights, and presses the Star Reader too
  // (phase B: its menu has no upgrades for a guest).
  {
    const { host } = roomHost({ visit: { privateRoom: 'x' } }), r = fakeRenderer();
    assert.equal(host.skyIndoors(), true, 'visitor sky');
    host.drawRoom({ renderer: r, nowMs: 1000 });
    assert.ok(r.calls.length > 0 && r.made() > 0, 'visitor room draw');
    assert.ok(host.roomLights().length > 0, 'visitor lights');
    assert.equal(host.roomTargets().length, 1, 'a visitor can press the Star Reader');
    assert.deepEqual(host.roomHoverName('star:reader'), { title: 'Star Reader' });
    host.leaveRoom();
  }
  assert.ok(roomHost().host.roomTargets().length === 1, 'the owner can press the Star Reader');
  const { host } = roomHost();
  assert.equal(host.skyIndoors(), true);
  // With the switch off nothing draws.
  const off = createRoyalWagonHost({
    api: { read: async () => ({ ok: false }), buy: async () => ({ ok: false }) }, online: () => true, registered: () => true, runs: () => false, realm: null,
    player: () => ({ items: [] }), character: () => null, pay: () => {}, credit: () => {}, room: () => royalRoomAt(), visit: () => null, fromNative: (p) => p, say: () => {}, show: () => {},
  });
  assert.equal(off.skyIndoors(), false);
  // The interior frame asks the royal predicate once: the sky first, before the view out on the windows (setGlassView)
  // and the room, then the dome's pieces after the room's opaque block.
  const modes = readFileSync(new URL('../src/scenes/worldModes.js', import.meta.url), 'utf8');
  const ask = modes.indexOf('const _royalSky = !interiorCtx.bazaarBetwixt && !!host.royalWagon?.skyIndoors?.();');
  const sky = modes.indexOf('if (_royalSky) host.drawSky?.(', ask), glass = modes.indexOf('renderer.setGlassView(_rwView);', ask);
  const room = modes.indexOf('else if (_royalSky) host.royalWagon.drawRoom({ renderer, nowMs: now });', ask);
  assert.ok(ask > 0 && ask < sky && sky < glass && glass < room, 'ask, sky, view out, then the room');
  assert.match(modes.slice(sky, glass), /!!host\.royalWagon\.stargazing\?\.\(\)\)/, 'Stargazing asks for the night sky');
});

test('a frame draws ribs, the lantern, four turning rings, the core, then the opaque star glass', () => {
  const { host, at } = roomHost(), r = fakeRenderer();
  host.drawRoom({ renderer: r, nowMs: 0 });
  const names = r.calls.map((c) => c.name);
  assert.deepEqual(names, ['Royal Caravan dome ribs', 'Royal Caravan lantern', 'Star Reader ring 0', 'Star Reader ring 1', 'Star Reader ring 2', 'Star Reader ring 3', 'Star Reader core', 'Royal Caravan dome glass']);
  assert.equal(names.filter((n) => n.includes('ring')).length, 4);
  assert.ok(r.calls.every((c) => c.translucent === 0), 'all opaque, the glass too');
  // The rings and core turn and pulse, so they keep out of the shadow record; the lantern holds its own light.
  for (const c of r.calls.filter((c) => /ring|core|lantern/.test(c.name))) assert.equal(c.noShadow, true, c.name);
  // The room's pieces stand where the room does: the glass and ribs in the room's frame, the reader on its spot.
  const M = royalRoomMatrix(at.room, (p) => p.map((v) => v * 0.025));
  assert.deepEqual(r.calls[0].matrix, Array.from(M));
  assert.deepEqual(r.calls.at(-1).matrix, Array.from(M));
  const core = r.calls[6].matrix, want = transformPoint(M, ...ROYAL_READER_AT);
  for (let k = 0; k < 3; k++) near(core[12 + k], want[k], 1e-4, `reader ${k}`);
  // Each ring turns about the sphere's centre: the centre stays put, the rest moves.
  const at0 = r.calls.slice(2, 6).map((c) => c.matrix);
  r.calls.length = 0;
  host.drawRoom({ renderer: r, nowMs: 3000 });
  const at3 = r.calls.slice(2, 6).map((c) => c.matrix);
  const centre = transformPoint(M, ROYAL_READER_AT[0] + STAR_READER_CENTRE[0], ROYAL_READER_AT[1] + STAR_READER_CENTRE[1], ROYAL_READER_AT[2] + STAR_READER_CENTRE[2]);
  for (let i = 0; i < 4; i++) {
    assert.notDeepEqual(at0[i], at3[i], `ring ${i} turned`);
    for (const m of [at0[i], at3[i]]) {
      const c = transformPoint(m, ...STAR_READER_CENTRE);
      for (let k = 0; k < 3; k++) near(c[k], centre[k], 1e-4, `ring ${i} centre ${k}`);
    }
  }
  assert.equal(r.made(), 8, 'one upload per piece, the pedestal in the block');
  assert.equal(names.includes('Star Reader base'), false, 'the pedestal is not drawn twice');
});

test("two lights at most, the core's following the pulse", () => {
  const { host, at } = roomHost(), r = fakeRenderer();
  assert.deepEqual(host.roomLights(), [], 'none before the room is drawn');
  for (const ms of [0, 1000, 2500, 3000]) {
    host.drawRoom({ renderer: r, nowMs: ms });
    const ls = host.roomLights();
    assert.ok(ls.length >= 1 && ls.length <= 2, `${ls.length} lights`);
    for (const l of ls) assert.ok([l.x, l.y, l.z, l.range, ...l.color].every(Number.isFinite));
    const core = ls.at(-1), lantern = ls[0];
    assert.ok(lantern.color[0] > lantern.color[2], 'the lantern is warm');
    const p = corePulse(ms / 1000), M = royalRoomMatrix(at.room, (q) => q.map((v) => v * 0.025));
    const want = transformPoint(M, ROYAL_READER_AT[0] + STAR_READER_CENTRE[0], ROYAL_READER_AT[1] + STAR_READER_CENTRE[1], ROYAL_READER_AT[2] + STAR_READER_CENTRE[2]);
    for (let k = 0; k < 3; k++) near([core.x, core.y, core.z][k], want[k], 1e-4, `core ${k}`);
    assert.ok(core.color[2] > core.color[0], 'the core glows astral blue');
    near(core.color[2], p * CORE_BLUE, 1e-9, `pulse at ${ms}`);
  }
  at.room = royalRoomAt('caravan');
  assert.deepEqual(host.roomLights(), [], 'none in the caravan');
});
const CORE_BLUE = 0xEF / 255;

test('entering twice keeps one set of meshes', () => {
  const { host, at } = roomHost(), r = fakeRenderer();
  host.drawRoom({ renderer: r, nowMs: 0 });
  host.drawRoom({ renderer: r, nowMs: 16 });
  const set = r.live();
  assert.equal(set, 8);
  // Leave (the world's onInteriorLeave), then enter again: one set, and the lights are the same two records.
  const lights = host.roomLights();
  at.room = null;
  host.leaveRoom();
  assert.equal(r.live(), 0, 'released on leaving');
  assert.deepEqual(host.roomLights(), []);
  at.room = royalRoomAt();
  host.drawRoom({ renderer: r, nowMs: 32 });
  assert.equal(r.live(), set);
  assert.equal(host.roomLights().length, lights.length);
  // A new room descriptor with no leave in between (a load straight into another visit) swaps, never adds.
  at.room = { ...royalRoomAt(), origin: [40, 0, 80] };
  host.drawRoom({ renderer: r, nowMs: 48 });
  assert.equal(r.live(), set);
  host.leaveRoom(); host.leaveRoom();
  assert.equal(r.live(), 0, 'a second leave releases nothing twice');
  assert.equal(r.made(), r.gone());
});

test("the reader's pedestal blocks the walk: the collider built from the royal entry's block", () => {
  // As buildInteriorContext does (interiorContext.js): the block's placements from layoutInterior, each served model
  // added to a Collider at the door's matrix times its placement's.
  const roomD = royalRoomAt(), fromNative = (p) => p.map((v) => v * 0.025);
  const { hit } = caravanRoomEntry(roomD, fromNative);
  const placed = layoutInterior(hit.dfBlock, 0, 0, (id) => hit.roomModels.get(id)).placements;
  const collider = new Collider(() => -Infinity);
  for (const p of placed) { const cpu = hit.roomModels.get(p.modelIdNum); if (cpu) collider.addMesh('interior', cpu.positions, cpu.indices, multiply(hit.door.matrix, p.matrix)); }
  assert.ok(placed.some((p) => p.modelIdNum === STAR_READER_MODEL_ID), 'the pedestal is placed');
  const M = royalRoomMatrix(roomD, fromNative), mid = transformPoint(M, ROYAL_READER_AT[0], ROYAL_READER_AT[1] + 0.35, ROYAL_READER_AT[2]);
  // From the walkway on four sides, a ray at knee height stops at the pedestal (0.4 to 0.66 m round), not the far wall.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const local = transformPoint(M, ROYAL_READER_AT[0] + 1.5 * dx, ROYAL_READER_AT[1] + 0.35, ROYAL_READER_AT[2] + 1.5 * dz);
    const dir = [mid[0] - local[0], 0, mid[2] - local[2]], l = Math.hypot(dir[0], dir[2]);
    const d = collider.raycast(local, [dir[0] / l, 0, dir[2] / l], 3);
    assert.ok(d >= 1.5 - 0.66 && d <= 1.5 - 0.4, `from ${dx},${dz}: ${d}`);
  }
  assert.equal(collider.insideSolid(mid), true, 'the pedestal is solid');
});

test('the ring axes are unit vectors', () => {
  for (const { axis, normal } of RING_AXES) for (const v of [axis, normal]) near(Math.hypot(...v), 1, 1e-12, 'unit');
});

test('the player reads Royal Caravan, never Royal Wagon', () => {
  const files = ['src/ui/starMenuWindow.js', 'src/systems/royalWagon/royalWagonHost.js', 'src/net/royalWagon/royalWagonLaw.js', 'src/party/partyTravelLaw.js'];
  for (const f of files) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    const said = src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).map((l) => l.replace(/\/\/.*$/, ''));
    assert.equal(said.filter((l) => /royal wagon/i.test(l) && /['`"]/.test(l)).length, 0, f);
  }
});

// ---- Final review: every wagon studio slot has a name -----------------------------------------------------------
import { STUDIO_SETS, studioSlots } from '../src/systems/studioArt/studioSlots.js';
test('no wagon studio slot is named undefined, and the reserved records have none', () => {
  const slots = studioSlots(STUDIO_SETS.find((s) => s.id === 'wagons'));
  for (const s of slots) assert.ok(!String(s.name).includes('undefined') && !s.fileName.includes('undefined'), `record ${s.record}: ${s.name}`);
  for (const key of NEW_KEYS) assert.ok(slots.some((s) => s.record === TEX[key]), key);
  assert.ok(slots.every((s) => s.record % 100 < 21 || s.record % 100 > 28), 'no slot for 21..28');
});

// The royal host's deps are wired in world.js, or in royalWiring.js once they move there.
function wiringSource() {
  return ['../src/scenes/world.js', '../src/systems/royalWagon/royalWiring.js']
    .map((f) => { try { return readFileSync(new URL(f, import.meta.url), 'utf8'); } catch { return ''; } }).join('\n');
}

test('leaving any room releases the royal room (world.js onInteriorLeave)', () => {
  const line = wiringSource().split('\n').find((l) => /^\s*onInteriorLeave:/.test(l));
  assert.ok(line, 'world.js or royalWiring.js wires onInteriorLeave');
  assert.match(line, /royalWagon\?\.leaveRoom\(\)/);
});

import { turnAbout } from '../src/systems/royalWagon/royalRoomDraw.js';
test('turnAbout keeps its centre fixed and turns about the axis', () => {
  const c = [1, 2, 3], m = turnAbout(new Float32Array(16), [0, 1, 0], Math.PI / 2, c);
  const at = (p) => [0, 1, 2].map((k) => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]);
  at(c).forEach((v, k) => near(v, c[k], 1e-6, `centre ${k}`));
  at([2, 2, 3]).forEach((v, k) => near(v, [1, 2, 2][k], 1e-6, `turned ${k}`));
});

// ---- The reading (constellations, moons, words) ----
import { CONSTELLATIONS } from '../src/world/constellations.js';
import { moonLit, skyReading } from '../src/systems/royalWagon/starReading.js';
import { birthSignNames, dateToClassicMinutes } from '../src/world/gameDate.js';

test('twelve original constellations, well formed', () => {
  assert.equal(CONSTELLATIONS.length, 12);
  for (const c of CONSTELLATIONS) {
    assert.ok(c.stars.length >= 4 && c.stars.length <= 9);
    for (const [x, y, mag] of c.stars) {
      assert.ok(Math.hypot(x, y) <= 0.9);
      assert.ok(mag >= 1 && mag <= 3);
    }
    const seen = new Set([0]);
    for (const [i, j] of c.lines) assert.ok(c.stars[i] && c.stars[j]);
    for (let pass = 0; pass < c.stars.length; pass++) for (const [i, j] of c.lines) { if (seen.has(i)) seen.add(j); if (seen.has(j)) seen.add(i); }
    assert.equal(seen.size, c.stars.length, 'one connected figure');
  }
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) assert.notDeepEqual(CONSTELLATIONS[a], CONSTELLATIONS[b]);
});

test('moon light follows its phase', () => {
  assert.ok(moonLit(0).lit < 0.05);
  assert.ok(moonLit(4).lit > 0.95);
  assert.equal(moonLit(2).side, 'right');
  assert.equal(moonLit(6).side, 'left');
  for (let f = 0; f < 4; f += 0.5) assert.ok(moonLit(f + 0.5).lit > moonLit(f).lit);
  for (let f = 4; f < 8; f += 0.5) assert.ok(moonLit(f + 0.5).lit < moonLit(f).lit);
});

test('a reading for every date, the same for everyone on a date', () => {
  const triples = new Set();
  for (let month = 0; month < 12; month++) for (let day = 0; day < 30; day++) for (const year of [0, 405]) {
    const m = dateToClassicMinutes({ year, month, day, hour: 12, minute: 0 });
    const r = skyReading(m);
    assert.equal(r.lines.length, 3);
    for (const l of r.lines) assert.ok(l && l.length > 0 && !l.includes('undefined'));
    assert.ok(!r.date.includes('undefined'));
    assert.equal(r.signName, birthSignNames()[month]);
    assert.deepEqual(r, skyReading(m));
    const late = skyReading(dateToClassicMinutes({ year, month, day, hour: 23, minute: 0 }));
    assert.deepEqual(late.lines, r.lines);
    if (year === 405) triples.add(r.lines.join('|'));
  }
  assert.ok(triples.size >= 20);
});

// ---- The windows (the root menu and the sky chart) ----
import { readerMenuRows, createStarReaderMenu } from '../src/ui/starReaderMenu.js';
import { chartLayout, chartPoint } from '../src/ui/starChartWindow.js';

test('the owner gets four rows, a guest three without upgrades', () => {
  assert.deepEqual(readerMenuRows({ owner: true }), ['read', 'gaze', 'upgrades', 'close']);
  assert.deepEqual(readerMenuRows({ owner: false }), ['read', 'gaze', 'close']);
  const w = createStarReaderMenu({ owner: false, gazing: true, onRead: () => {}, onGaze: () => {}, onUpgrades: () => {}, onClose: () => {} });
  assert.deepEqual(w.rows, ['read', 'gaze', 'close']);
  assert.equal(w.labels.gaze, 'Stop stargazing');
});

test('a guest presses the reader and never reaches the upgrades', () => {
  const shown = [], starMenus = [], charts = [];
  const spies = { starMenu: () => { starMenus.push(1); return { done: false }; }, chart: (o) => { charts.push(o); return { done: false }; } };
  const { host } = roomHost({ visit: { privateRoom: 'x' }, show: (w) => shown.push(w), minutes: () => 600_000, windows: spies });
  assert.equal(host.activateRoom(STAR_READER_KEY), true);
  assert.equal(shown.length, 1);
  assert.deepEqual(shown[0].rows, ['read', 'gaze', 'close']);
  shown[0].choose('upgrades');
  assert.equal(starMenus.length, 0, 'createStarMenu is never called for a guest');
  // Read the Stars opens tonight's chart for the game minutes.
  host.activateRoom(STAR_READER_KEY);
  shown.at(-1).choose('read');
  assert.equal(charts.length, 1);
  assert.deepEqual(charts[0].reading, skyReading(600_000));
  // The chart's Close returns to the menu.
  const before = shown.length;
  charts[0].onClose('back');
  assert.equal(shown.length, before + 1);
  assert.deepEqual(shown.at(-1).rows, ['read', 'gaze', 'close']);
  shown.at(-1).choose('close');
  for (const id of ['gaze', 'close']) { host.activateRoom(STAR_READER_KEY); shown.at(-1).choose(id); }
  assert.equal(starMenus.length, 0);
  // The owner reaches the upgrades from the same menu.
  const own = roomHost({ show: (w) => shown.push(w), minutes: () => 0, windows: spies, realm: { act: async () => ({ ok: false }) } });
  own.host.activateRoom(STAR_READER_KEY);
  assert.deepEqual(shown.at(-1).rows, ['read', 'gaze', 'upgrades', 'close']);
  shown.at(-1).choose('upgrades');
  assert.equal(starMenus.length, 1);
});

test('the chart layout stays inside the canvas', () => {
  for (const [w, h] of [[320, 240], [800, 600], [1920, 1200]]) {
    const L = chartLayout(w, h);
    const inside = (x, y, r) => x - r >= 0 && y - r >= 0 && x + r <= w && y + r <= h;
    assert.ok(inside(L.cx, L.cy, L.r), `circle ${w}x${h}`);
    assert.equal(L.moons.length, 2);
    for (const m of L.moons) assert.ok(inside(m.x, m.y, m.r) && m.r > 0, `moon ${w}x${h}`);
    assert.ok(L.textY > L.cy + L.r && L.textY < h, `text ${w}x${h}`);
  }
});

test('a window that takes the overlay from the chart is not pushed out by the menu', () => {
  // A show like townTalk.showOverlay: the new window becomes the overlay, then the outgoing one is disposed.
  let overlay = null;
  const shown = [];
  const show = (w) => { const out = overlay; overlay = w; shown.push(w); if (out && out !== w) out.dispose(); };
  const { host } = roomHost({ show, minutes: () => 0, realm: { act: async () => ({ ok: false }) } });
  host.activateRoom(STAR_READER_KEY);
  overlay.choose('read');
  const chart = overlay;
  assert.equal(chart.done, false);
  assert.ok(chart.reading, 'the chart is the overlay');
  const notice = { done: false, dispose() { this.done = true; } };
  show(notice);
  assert.equal(chart.done, true, 'the chart was disposed');
  assert.equal(overlay, notice, 'the notice stays the overlay');
  assert.equal(notice.done, false, 'the notice is not disposed');
  assert.equal(shown.filter((w) => w.rows).length, 1, 'the menu is not reshown');
});

// ---- Task 3: Stargazing ----
import { GAZE_DIM, GAZE_GLOW } from '../src/systems/royalWagon/royalRoomDraw.js';

test('stargazing dims the lantern and brightens the core, rings untouched', () => {
  assert.equal(GAZE_DIM, 0.2);
  assert.equal(GAZE_GLOW, 1.8);
  const { host } = roomHost(), r = fakeRenderer();
  const frame = (ms) => { r.calls.length = 0; host.drawRoom({ renderer: r, nowMs: ms }); return { rings: r.calls.filter((c) => /ring/i.test(c.name)).map((c) => c.matrix), lights: host.roomLights().map((l) => [...l.color]) }; };
  for (const ms of [0, 1234, 5000]) {
    host.setStargazing(false);
    const off = frame(ms);
    assert.equal(host.roomDim(), 1);
    host.setStargazing(true);
    assert.equal(host.stargazing(), true);
    const on = frame(ms);
    assert.equal(host.roomDim(), GAZE_DIM);
    assert.equal(on.rings.length, 4);
    assert.deepEqual(on.rings, off.rings, `rings at ${ms}`);
    for (let k = 0; k < 3; k++) {
      near(on.lights[0][k], off.lights[0][k] * GAZE_DIM, 1e-9, `lantern ${k}`);
      near(on.lights[1][k], off.lights[1][k] * GAZE_GLOW, 1e-9, `core ${k}`);
    }
  }
  host.setStargazing(false);
  const back = frame(5000), ref = roomHost().host;
  ref.drawRoom({ renderer: fakeRenderer(), nowMs: 5000 });
  assert.deepEqual(back.lights, ref.roomLights().map((l) => [...l.color]), 'off restores the normal lights');
});

test('stargazing ends on leaving the room and never carries over', () => {
  const { host, at } = roomHost(), r = fakeRenderer();
  host.drawRoom({ renderer: r, nowMs: 0 });
  host.setStargazing(true);
  assert.equal(host.stargazing(), true);
  at.room = null;
  host.leaveRoom();
  assert.equal(host.stargazing(), false);
  assert.equal(host.roomDim(), 1);
  at.room = { ...royalRoomAt(), origin: [40, 0, 80] };
  host.drawRoom({ renderer: r, nowMs: 16 });
  assert.equal(host.stargazing(), false, 'not in the next royal room');
  assert.equal(host.roomDim(), 1);
  // A room swapped with no leave in between (a load straight into another visit) does not carry it either.
  host.setStargazing(true);
  at.room = { ...royalRoomAt(), origin: [80, 0, 160] };
  assert.equal(host.stargazing(), false, 'not across a room swap');
});

test('stargazing only starts in a shown royal room', () => {
  for (const room of [royalRoomAt('caravan'), null]) {
    const { host } = roomHost({ room });
    host.setStargazing(true);
    assert.equal(host.stargazing(), false, JSON.stringify(room));
    assert.equal(host.roomDim(), 1);
  }
  const guest = roomHost({ visit: { privateRoom: 'x' } }).host;
  guest.setStargazing(true);
  assert.equal(guest.stargazing(), true, 'a guest may stargaze');
});

test('toggling twice and opening the chart leave one state', () => {
  let overlay = null;
  const shown = [], said = [];
  const show = (w) => { const out = overlay; overlay = w; shown.push(w); if (out && out !== w) out.dispose?.(); };
  const { host } = roomHost({ show, overlay: () => overlay, say: (s) => said.push(s), minutes: () => 0, realm: { act: async () => ({ ok: false }) } });
  const menu = () => { host.activateRoom(STAR_READER_KEY); return overlay; };
  menu().choose('gaze');
  assert.equal(host.stargazing(), true);
  assert.equal(said.filter((s) => /Stargazing: press the Star Reader again to stop\./.test(s)).length, 1, 'the hint, once');
  // Opening the menu while gazing keeps it on, and the menu says so.
  const m = menu();
  assert.equal(host.stargazing(), true, 'the menu itself does not end it');
  assert.equal(m.labels.gaze, 'Stop stargazing');
  m.choose('gaze');
  assert.equal(host.stargazing(), false, 'toggle twice is off');
  menu().choose('gaze');
  assert.equal(host.stargazing(), true);
  menu().choose('read');
  assert.ok(overlay.reading, 'the chart is shown');
  assert.equal(host.stargazing(), false, 'reading the stars ends it');
  overlay.dispose();
  // Another window taking the overlay ends it.
  host.activateRoom(STAR_READER_KEY);
  overlay.choose('gaze');
  assert.equal(host.stargazing(), true);
  show({ done: false, dispose() { this.done = true; } });
  assert.equal(host.stargazing(), false, 'another window ends it');
  assert.equal(host.roomDim(), 1);
  assert.equal(said.filter((s) => /Stargazing:/.test(s)).length, 3, 'one hint per start');
});

test("an interior window (pause, automap, sheet) ends Stargazing; the reader's own windows do not", () => {
  // Two slots, as the world passes them: townTalk's overlay and worldModes' interior window.
  let talk = null, interior = null;
  const show = (w) => { const out = talk; talk = w; if (out && out !== w) out.dispose?.(); };
  const { host } = roomHost({ show, overlay: () => [talk, interior], minutes: () => 0 });
  host.activateRoom(STAR_READER_KEY);
  talk.choose('gaze');
  assert.equal(host.stargazing(), true);
  host.activateRoom(STAR_READER_KEY);
  assert.ok(talk.rows && !talk.done, "the reader's menu is open");
  assert.equal(host.stargazing(), true, "the reader's menu does not end it");
  talk.choose('close');
  assert.equal(host.stargazing(), true);
  // The pause menu opens in the interior's slot, then closes: the room stays lit.
  interior = { done: false };
  assert.equal(host.stargazing(), false, 'the interior window ends it');
  interior = null;
  assert.equal(host.stargazing(), false, 'and it stays off after the window closes');
  assert.equal(host.roomDim(), 1);
  // A done window left in a slot does not end a new gaze.
  host.setStargazing(true);
  interior = { done: true };
  assert.equal(host.stargazing(), true);
});

test('the chart keeps constellation y downward: a negative y lands above the centre', () => {
  const L = chartLayout(400, 500);
  const [, up] = chartPoint(L.cx, L.cy, 100, [0, -0.7]);
  const [, down] = chartPoint(L.cx, L.cy, 100, [0, 0.8]);
  assert.ok(up < L.cy && down > L.cy);
});

// Phase C, Task 1: the door lane meets the walkway; the zones keep clear of both.
test('the door lane runs from the wall to the walkway', () => {
  const q = ROYAL_DOOR_CLEAR, { A, B } = ROYAL_ZONES, at = [ROYAL_READER_AT[0], ROYAL_READER_AT[2]];
  assert.equal(q.x1, ROYAL_ROOM.halfX);
  near(Math.hypot(q.x0 - at[0], (q.z0 + q.z1) / 2 - at[1]), ROYAL_WALKWAY, 0.01, 'lane meets the walkway');
  assert.ok(q.x0 > 0.79, `narrower than phase A's: ${q.x0}`);
  const [ex, , ez] = ROYAL_ENTER;
  assert.ok(ex > q.x0 && ex < q.x1 && ez > q.z0 && ez < q.z1, 'the entry mark is in the lane');
  for (const [name, z] of [['A', A], ['B', B]]) {
    assert.equal(rectsMeet(z, q), false, `${name} and the lane`);
    assert.equal(circleMeetsRect(at, ROYAL_WALKWAY, z), false, `${name} and the walkway`);
  }
});

// The owner (2026-12-02): furniture anywhere in the royal room, as in a house. The room has no rule of its own.
test('the royal room has no furnishing rule of its own', () => {
  const { host } = roomHost({ room: { ...royalRoomAt(), turn: 0 } });
  assert.equal(host.placeOk, undefined);
  assert.equal(existsSync(new URL('../src/systems/royalWagon/royalFurnish.js', import.meta.url)), false);
  const modes = readFileSync(new URL('../src/scenes/worldModes.js', import.meta.url), 'utf8');
  assert.doesNotMatch(modes, /royalWagon\?\.placeOk/);
});

// --- Phase C, Task 2: the room's own name and menus ---
import { wagonRoomText, CARAVAN_TEXT, roomSceneNameOf as sceneOf, turnCaravanScene } from '../src/travel/caravanRoom.js';
import { caravanRoomEntry as entryOf, createCaravanAccess } from '../src/travel/caravanRoomHost.js';
import { createDecoratorHome } from '../src/homes/decoratorHome.js';

test('the royal room has its own words, the caravan keeps its own', () => {
  assert.equal(wagonRoomText({ kind: 'caravan' }), CARAVAN_TEXT);
  const r = wagonRoomText({ kind: 'royal' });
  assert.ok(Object.isFrozen(r));
  assert.deepEqual(Object.keys(r).sort(), Object.keys(CARAVAN_TEXT).sort());
  for (const [k, v] of Object.entries(r)) if (k !== 'enter' && k !== 'exit') assert.match(v, /Royal Caravan/, k);
  assert.equal(r.enter, CARAVAN_TEXT.enter);
  assert.equal(r.exit, CARAVAN_TEXT.exit);
});

test('the royal room is named Royal Caravan', () => {
  const desc = (kind) => ({ v: 2, kind, origin: [10, 0, 20], turn: 0, step: [10, 0, 18], yaw: 0 });
  assert.equal(entryOf(desc('royal'), (p) => p).building.name, 'Royal Caravan');
  assert.equal(entryOf(desc('caravan'), (p) => p).building.name, 'Caravan');
});

test('a royal caravan unavailable says so in its own words', async () => {
  const saidFor = async (kind) => {
    const said = [];
    const access = createCaravanAccess({ mode: () => 'exterior', busy: () => false, available: () => false, say: (s) => said.push(s),
      parked: () => ({ kind, position: [0, 0, 0], rotation: [0, 0, 0, 1], step: [0, 0, 1], yaw: 0 }), toNative: (p) => p, fromNative: (p) => p });
    assert.equal(await access.enter(), false);
    return said;
  };
  assert.deepEqual(await saidFor('royal'), [wagonRoomText({ kind: 'royal' }).unavailable]);
  assert.deepEqual(await saidFor('caravan'), [CARAVAN_TEXT.unavailable]);
});

test('the royal scene is its own and keeps pieces unturned', () => {
  assert.notEqual(sceneOf({ kind: 'royal' }), sceneOf({ kind: 'caravan' }));
  const piece = { id: 'p', pos: [1.5, 0.2, -2.25], rot: [33, 0, 0] };
  const back = turnCaravanScene(turnCaravanScene({ decor: [piece] }, 90), -90).decor[0];
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(back.pos[i] - piece.pos[i]) < 1e-9, `pos ${i}`);
  assert.ok(Math.abs(back.rot[0] - piece.rot[0]) < 1e-9);
});

test('no decorators and no templates in the royal room', async () => {
  let here = { caravan: true, royal: true };
  const dh = createDecoratorHome({ here: () => here, visit: () => 1, homes: () => ({ caravanTemplates: async () => ({ ok: true, data: { may: true } }) }) });
  assert.equal(dh.openerHere(), null);
  here = { caravan: true };
  assert.equal(typeof dh.openerHere(), 'function', 'the Caravan keeps its Decorators');
  await dh.caravanStood('owner', null, []);
  assert.notEqual(dh.caravanRoomHere(), undefined, 'a Caravan guest who may still gets a template');
  here = { caravan: true, royal: true };
  assert.equal(dh.caravanRoomHere(), undefined);
});

test('the host lines carry the royal guards', () => {
  const src = readFileSync(new URL('../src/scenes/worldModes.js', import.meta.url), 'utf8');
  const lines = src.split('\n');
  const paint = lines[lines.findIndex((l) => l.includes('function caravanPaintDoor()')) + 1];
  assert.match(paint, /'royal'/);
  assert.ok(lines.some((l) => /return \{ kind: 'caravan', where: wagonRoomText\(interiorCabin\)\.where, royal: /.test(l)));
});

// Phase C, Task 3: the royal pieces and the zone B lantern.
import { ROYAL_DECOR_ARCHIVE, royalDecorPictures } from '../src/world/royalDecorArt.js';
import { ROYAL_DECOR_PIECES, royalDecorModel, royalLanternModel, royalDecorEntries, registerRoyalDecor, ROYAL_LANTERN_HANG } from '../src/world/royalDecorModels.js';
import { decorRoomEntries, decorKey, decorCatalogue, collectDecor, HALL_BOARD_ENTRY } from '../src/homes/decorCatalogue.js';
import { createDecorScan, standInRadius } from '../src/homes/decorScan.js';
import { createDecorPlacer } from '../src/homes/decorPlacer.js';
import { decorPrice } from '../src/net/decorLaw.js';
import { customModelFor } from '../src/world/customModels.js';
import { vendorTextureCount } from '../src/render/textureReplacement.js';
import { PROP_MODEL_TYPE } from '../src/world/interiorLayout.js';
import { BLOCK_TYPES } from '../src/formats/blocksFile.js';

const boundsOf = (p) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[i + k]); max[k] = Math.max(max[k], p[i + k]); }
  return { min, max, size: [0, 1, 2].map((k) => max[k] - min[k]) };
};
const pieceOf = (name) => ROYAL_DECOR_PIECES.find((p) => p.model === name || p.id === name);

test('five royal pieces, procedural and in the palette', () => {
  assert.ok(Object.isFrozen(ROYAL_DECOR_PIECES));
  assert.deepEqual(ROYAL_DECOR_PIECES.map((p) => p.model), [991840, 991841, 991842, 991843, 991844]);
  assert.deepEqual(ROYAL_DECOR_PIECES.map((p) => p.id), ['desk', 'bookcase', 'telescope', 'tapestry', 'chaise']);
  assert.equal(new Set(ROYAL_DECOR_PIECES.map((p) => p.model)).size, 5);
  assert.equal(ROYAL_DECOR_ARCHIVE, 99184);
  const pics = new Map(royalDecorPictures());
  for (const { model } of ROYAL_DECOR_PIECES) {
    const m = royalDecorModel(model);
    assert.ok(m.positions.length > 0 && Array.from(m.positions).every(Number.isFinite), `${model} positions`);
    const tris = m.subMeshes.reduce((s, sm) => s + sm.primitiveCount, 0);
    assert.ok(tris >= 12, `${model} has ${tris} triangles`);
    for (const sm of m.subMeshes) {
      assert.equal(sm.textureArchive, ROYAL_DECOR_ARCHIVE, `${model} archive`);
      assert.ok(pics.has(sm.textureRecord), `${model} record ${sm.textureRecord} painted`);
    }
  }
  for (const sm of royalLanternModel().subMeshes) {
    assert.equal(sm.textureArchive, ROYAL_DECOR_ARCHIVE);
    assert.ok(pics.has(sm.textureRecord), `lantern record ${sm.textureRecord}`);
  }
  const P = Object.values(ROYAL_PALETTE), near2 = [...P];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) near2.push([0, 1, 2].map((k) => (P[i][k] + P[j][k]) / 2));
  let inside = 0, all = 0;
  for (const [rec, img] of pics) {
    assert.equal(img.width, img.height, `record ${rec} square`);
    for (const c of texels(img)) { all++; if (near2.some((q) => dist(c, q) <= 48)) inside++; }
  }
  assert.ok(inside / all >= 0.6, `in the palette ${inside / all}`);
});

test('each piece fits a zone and the room', () => {
  const height = {};
  for (const { id, model } of ROYAL_DECOR_PIECES) {
    const b = boundsOf(royalDecorModel(model).positions);
    height[id] = b.size[1];
    for (const z of [ROYAL_ZONES.A, ROYAL_ZONES.B]) {
      assert.ok(b.size[0] / 2 <= (z.x1 - z.x0) / 2 && b.size[2] / 2 <= (z.z1 - z.z0) / 2, `${id} fits a zone`);
    }
    if (id === 'tapestry') assert.ok(b.size[2] <= 0.08, `tapestry depth ${b.size[2]}`);
  }
  assert.ok(height.desk >= 0.75 && height.desk <= 0.85, `desk ${height.desk}`);
  assert.ok(height.bookcase < ROYAL_ROOM.eavesY - ROYAL_ROOM.floorY - 0.1, `bookcase ${height.bookcase}`);
  assert.ok(height.telescope <= 2.0, `telescope ${height.telescope}`);
  assert.ok(height.chaise <= 1.0, `chaise ${height.chaise}`);
  assert.ok(boundsOf(royalLanternModel().positions).size[1] < 0.6, 'lantern');
});

test('royal pieces are offered wherever furniture is, grouped, at the size price', () => {
  const list = [...decorCatalogue(collectDecor([oneBlock()])), HALL_BOARD_ENTRY, ...royalDecorEntries()];
  const keys = new Set(ROYAL_DECOR_PIECES.map((p) => `m${p.model}`));
  const royalKeys = (room) => decorRoomEntries(list, room, true, new Set()).filter((e) => keys.has(e.key)).map((e) => e.key);
  const chairHere = (room) => decorRoomEntries(list, room, true, new Set()).some((e) => e.key === 'm41000');
  for (const room of [{ kind: 'caravan', royal: true }, { kind: 'caravan' }, { kind: 'home' }, { kind: 'ship' }, { kind: 'home', yard: true }]) {
    assert.deepEqual(royalKeys(room), chairHere(room) ? [...keys] : [], JSON.stringify(room));
  }
  assert.ok(chairHere({ kind: 'home' }));
  const groups = { desk: 'tables', bookcase: 'shelves', telescope: 'misc', tapestry: 'wall', chaise: 'seating' };
  for (const e of royalDecorEntries()) {
    const id = ROYAL_DECOR_PIECES.find((p) => p.model === e.model).id;
    assert.equal(e.key, decorKey({ model: e.model }));
    assert.deepEqual({ ...e, key: 0, model: 0, name: 0, also: 0 }, { key: 0, model: 0, flat: null, kind: 'furniture', name: 0, count: 0, storage: false, light: null, from: 'room', outside: false, nude: false, group: groups[id], also: 0 });
    assert.match(e.also, /royal/);
    assert.equal(e.name, pieceOf(e.model).name);
    assert.ok(Object.isFrozen(e));
    const placer = createDecorPlacer(e, { radius: 0.8 });
    assert.equal(placer.price(), decorPrice(0.8, 1), 'a royal piece costs the size price, in the royal room as in a home');
  }
  assert.ok(Object.isFrozen(royalDecorEntries()));
});

function oneBlock() {
  return { rmbBlock: { subRecords: [{ interior: {
    block3dObjectRecords: [{ objectType: PROP_MODEL_TYPE, modelIdNum: 41000 }, { objectType: PROP_MODEL_TYPE, modelIdNum: 41001 }, { objectType: PROP_MODEL_TYPE, modelIdNum: 41000 }],
    blockFlatObjectRecords: [{ textureArchive: 210, textureRecord: 1 }],
  } }] } };
}

test('the scan lists the royal pieces after the catalogue, sized, without renaming anything', async () => {
  const blocks = { count: 1, getBlockType: () => BLOCK_TYPES.Rmb, getBlock: () => oneBlock() };
  const scan = createDecorScan({ blocks, isTownBlock: (t) => t === BLOCK_TYPES.Rmb, modelRadius: (id) => standInRadius(id) ?? 1, flatRadius: async () => 0.5 });
  for (let i = 0; i < 100 && !scan.step(); i++) await new Promise((r) => setImmediate(r));
  assert.equal(scan.phase(), 'done');
  const got = scan.entries(), want = [...decorCatalogue(collectDecor([oneBlock()])), HALL_BOARD_ENTRY];
  assert.deepEqual(got.slice(0, want.length).map((e) => e.name), want.map((e) => e.name));
  assert.deepEqual(got.slice(0, want.length).map((e) => e.key), want.map((e) => e.key));
  assert.equal(got.length, want.length + 5 + 13 + 24 + 6 + 15, 'then the royal five, the home pieces, the Red Lantern six and the fifteen kit pieces');
  const royal = got.slice(want.length, want.length + 5);
  assert.deepEqual(royal.map((e) => e.model), ROYAL_DECOR_PIECES.map((p) => p.model));
  for (const e of royal) {
    assert.ok(e.group, `${e.name} is grouped`);
    const r = scan.radiusOf(e);
    assert.ok(Number.isFinite(r) && r >= 0.2 && r <= 2, `${e.name} radius ${r}`);
  }
});

test('registering the royal pieces twice is harmless', () => {
  registerRoyalDecor();
  const model = customModelFor(991840), count = vendorTextureCount();
  assert.ok(model);
  assert.equal(registerRoyalDecor(), 0, 'nothing added again');
  assert.equal(customModelFor(991840), model);
  assert.equal(vendorTextureCount(), count);
  for (const { model: id } of ROYAL_DECOR_PIECES) assert.ok(customModelFor(id), `${id} registered`);
});

test('the lantern over zone B is drawn and lit at the same spot', () => {
  const { host, at } = roomHost(), r = fakeRenderer();
  host.drawRoom({ renderer: r, nowMs: 0 });
  const names = r.calls.map((c) => c.name), li = names.indexOf('Royal Caravan lantern'), gi = names.indexOf('Royal Caravan dome glass');
  assert.ok(li >= 0, 'a lantern is drawn');
  assert.ok(li < gi, 'before the glass');
  const lantern = r.calls[li];
  assert.equal(lantern.translucent, 0, 'opaque');
  assert.equal(lantern.noShadow, true, 'it never shadows its own light');
  const light = host.roomLights()[0];
  for (let k = 0; k < 3; k++) near(lantern.matrix[12 + k] + ROYAL_LANTERN_HANG[k], [light.x, light.y, light.z][k], 1e-6, `lantern ${k}`);
  // Over zone B, in the room's own frame.
  const M = royalRoomMatrix(at.room, (p) => p.map((v) => v * 0.025)), o = [M[12], M[13], M[14]];
  const d = [light.x - o[0], light.z - o[2]], a = (at.room.turn * Math.PI) / 180;
  // trs turns local x to (cos, -sin) and local z to (sin, cos): undo it.
  const lx = Math.cos(a) * d[0] - Math.sin(a) * d[1], lz = Math.sin(a) * d[0] + Math.cos(a) * d[1];
  const B = ROYAL_ZONES.B;
  assert.ok(lx >= B.x0 && lx <= B.x1 && lz >= B.z0 && lz <= B.z1, `over zone B: ${lx}, ${lz}`);
  assert.ok(light.y < M[13] + ROYAL_ROOM.eavesY && light.y > M[13] + ROYAL_ROOM.eavesY - 0.6, 'under the ceiling');
  assert.ok(r.uploads.some((u) => u.archive === ROYAL_DECOR_ARCHIVE), "the lantern's pictures go up with it");
  host.leaveRoom();
});

// --- Phase C, Task 4: the live room's chain, from the door's entry to the royal host ---
test("the room the host is handed is the entry's own, turned", () => {
  // worldModes.js keeps the entry's `sailingCabin` as interiorCabin, `modes.caravanRoom` returns it, and world.js hands
  // that to the royal host as `room`.
  const modes = readFileSync(new URL('../src/scenes/worldModes.js', import.meta.url), 'utf8');
  assert.ok(modes.includes('interiorCabin = hit.sailingCabin ?? null;'));
  assert.ok(modes.includes("get caravanRoom() { return mode === 'interior' && isCaravanRoom(interiorCabin) ? interiorCabin : null; }"));
  assert.match(wiringSource(), /room: \(\) => (?:w\.)?modes\?\.caravanRoom \?\? null/, 'the royal host is handed the modes room');
  for (const turn of [0, 90, -135, 180]) {
    const entry = caravanRoomEntry({ v: 2, kind: 'royal', origin: [10, 0, 20], turn, step: [10, 0, 18], yaw: 0 }, (p) => p.map((v) => v * 0.025));
    assert.equal(entry.hit.sailingCabin.turn, turn, 'the room kept is the turned descriptor');
  }
});

test("a piece from the player's own pack meets the placement rule too (decorTool.js commit)", () => {
  const src = readFileSync(new URL('../src/homes/decorTool.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('async function commit() {'));
  const zone = body.indexOf('if (whyNotHere(p)) return false;'), own = body.indexOf("p.entry.kind === 'own'");
  assert.ok(zone > 0 && own > 0 && zone < own, 'whyNotHere is asked before an own entry goes to commitOwn');
});

// The owner (2026-12-02): the windows look outside, and Stargazing shows stars by day.
import { gazeSkyMinute } from '../src/systems/royalWagon/royalRoomDraw.js';
import { ROYAL_ROOM_RECORDS } from '../src/world/royalRoomModel.js';
import { wagonArt as wagonPictures, isGlassRecord as glassRecord } from '../src/world/wagonArt.js';

test('the room windows are clear cutout glass but for a cross of gilt leading', () => {
  assert.equal(glassRecord(TEX.rcWindow), true, 'uploaded as a cutout, so the view out shows through');
  assert.equal(glassRecord(TEX.rcGlass), false, 'the dome glass stays opaque art');
  assert.ok(ROYAL_ROOM_RECORDS.includes(TEX.rcWindow));
  const pic = new Map(wagonPictures()).get(TEX.rcWindow), n = pic.width * pic.height;
  let clear = 0;
  for (let i = 0; i < n; i++) if (pic.data[i * 4 + 3] === 0) clear++;
  assert.ok(clear / n > 0.85, `mostly clear: ${clear}/${n}`);
  const mid = (pic.width / 2) * 4 + (pic.height / 2) * pic.width * 4;
  assert.equal(pic.data[mid + 3], 255, 'the leading crosses the middle');
});

test('Stargazing draws the dome at midnight outside the deep night', () => {
  for (const m of [0, 120, 22 * 60, 23 * 60 + 59, 3 * 60 + 59]) assert.equal(gazeSkyMinute(m, true), m, `deep night ${m}`);
  for (const m of [4 * 60, 12 * 60, 18 * 60, 21 * 60 + 59]) assert.equal(gazeSkyMinute(m, true), 0, `day or dusk ${m}`);
  for (const m of [0, 12 * 60, 18 * 60]) assert.equal(gazeSkyMinute(m, false), m, 'not gazing: the real hour');
  const world = readFileSync(new URL('../src/scenes/world.js', import.meta.url), 'utf8');
  assert.ok(world.includes('drawSky: (yaw, pitch, fov, aspect, vp, gazing = false) => { sky.draw(yaw, pitch, fov, aspect, vp, gazeSkyMinute(minuteNow(), gazing),'));
});
