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
