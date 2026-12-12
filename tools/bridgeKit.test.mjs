// WILD LANDS: the bridges and fords (src/world/bridgeKit.js): every kind's walkable top runs from bank to bank at the
// deck, ramps down to a lower bank, is never steeper than 15 degrees, and a high bridge's middle opening leaves every
// mast room beneath it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBridge, MAST_CLEAR_M, BRIDGE_KINDS, traceRamp, RAMP_SLOPE } from '../src/world/bridgeKit.js';
import { buildMountainBridge, findChordSpan, findValleySpan } from '../src/world/mountainBridge.js';

// The highest collider top over (x, z), or -Infinity: a ray down through every triangle.
function topAt(solid, x, z) {
  const P = solid.positions, I = solid.indices;
  let best = -Infinity;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const x0 = P[a], z0 = P[a + 2], x1 = P[b], z1 = P[b + 2], x2 = P[c], z2 = P[c + 2];
    const d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
    if (Math.abs(d) < 1e-9) continue;
    const l0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / d, l1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / d, l2 = 1 - l0 - l1;
    if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
    const y = l0 * P[a + 1] + l1 * P[b + 1] + l2 * P[c + 1];
    if (y > best) best = y;
  }
  return best;
}

const CASES = {
  'bridge-stone': { span: 40, width: 6, water: -4, banks: [0, -1.5] },
  'bridge-timber': { span: 22, width: 4, water: -2.5, banks: [0.2, -0.8] },
  'bridge-high': { span: 90, width: 6, water: -15, banks: [-10, -11] },
  footbridge: { span: 60, width: 2, water: -15, banks: [-12, -9] },
  ford: { span: 20, width: 2, water: 0, banks: [0.4, 0.6] },
};

test('every kind is built', () => assert.deepEqual([...BRIDGE_KINDS].sort(), Object.keys(CASES).sort()));

for (const [kind, c] of Object.entries(CASES)) {
  test(`${kind}: the walk joins both banks at the deck`, () => {
    const b = buildBridge(kind, c.span, c.width, 7, { water: c.water, banks: c.banks });
    assert.ok(b.mesh.positions.length > 0 && b.mesh.subMeshes.length > 0, 'drawn');
    const half = c.span / 2;
    if (kind === 'ford') {
      // stepping stones: never more than a stride (1.1 m) between the tops of two along the line, from bank to bank
      let last = -half - 0.2;
      for (let x = -half; x <= half; x += 0.05) if (topAt(b.colliders, x, 0) > -0.2) { assert.ok(x - last <= 1.1, `gap at ${x.toFixed(2)}`); last = x; }
      assert.ok(half - last <= 1.1, 'reaches the far bank');
      return;
    }
    for (let x = -half; x <= half; x += 0.25) {
      const y = topAt(b.colliders, x, 0);
      assert.ok(Math.abs(y) < 0.05, `deck at x=${x}: ${y}`);
    }
    // each end comes down to its bank (within a step) where the bank is lower
    for (const [s, bank] of [[-1, c.banks[0]], [1, c.banks[1]]]) {
      if (bank >= -0.3) continue;
      let x = s * half, y = 0;
      while (Math.abs(x) < half + 200) { const t = topAt(b.colliders, x + s * 0.25, 0); if (t === -Infinity) break; x += s * 0.25; y = t; }
      assert.ok(y - bank < 0.35, `${s < 0 ? 'near' : 'far'} ramp ends at ${y}, bank ${bank}`);
    }
  });

  test(`${kind}: nothing walkable is steeper than 15 degrees`, () => {
    const b = buildBridge(kind, c.span, c.width, 7, { water: c.water, banks: c.banks });
    const P = b.colliders.positions, I = b.colliders.indices, cos15 = Math.cos((15 * Math.PI) / 180);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, bb = I[t + 1] * 3, cc = I[t + 2] * 3;
      const ux = P[bb] - P[a], uy = P[bb + 1] - P[a + 1], uz = P[bb + 2] - P[a + 2], vx = P[cc] - P[a], vy = P[cc + 1] - P[a + 1], vz = P[cc + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
      if (!(L > 1e-9)) continue;
      const up = Math.abs(ny / L);
      assert.ok(up < 0.5 || up >= cos15 - 1e-6, `a face tilted ${((Math.acos(up) * 180) / Math.PI).toFixed(1)} degrees`);
    }
  });
}

test('a high bridge leaves every mast room under its middle opening', () => {
  for (const kind of ['bridge-high', 'footbridge']) {
    const c = CASES[kind], b = buildBridge(kind, c.span, c.width, 7, { water: c.water, banks: c.banks });
    assert.ok(b.channel >= 10, `${kind} opening ${b.channel}`);
    const P = b.mesh.positions, I = b.mesh.indices;
    for (let t = 0; t < I.length; t += 3) {
      const xs = [0, 1, 2].map((k) => P[I[t + k] * 3]), ys = [0, 1, 2].map((k) => P[I[t + k] * 3 + 1]);
      // a triangle wholly within the opening (piers' faces stand at its edges)
      if (xs.every((x) => Math.abs(x) < b.channel / 2 - 0.01)) for (const y of ys) assert.ok(y >= c.water + MAST_CLEAR_M - 1e-3, `${kind}: ${y} under the clearance`);
    }
  }
});

test('the same seed builds the same bridge', () => {
  const a = buildBridge('bridge-stone', 40, 6, 3, { water: -4, banks: [0, 0] }), b = buildBridge('bridge-stone', 40, 6, 3, { water: -4, banks: [0, 0] });
  assert.deepEqual([...a.mesh.positions], [...b.mesh.positions]);
});

test('a crossing is turned along its road, its deck at the record height, in its own pixel only', async () => {
  const { placedCrossing, crossingsOfPixel } = await import('../src/world/riverCrossings.js');
  const px = 100, py = 200, c = { gx: px * 128 + 10, gy: (500 - py) * 128 + 20, dirX: 0, dirY: 2, kind: 'bridge-stone', span: 6, deck: 40 };
  assert.deepEqual(crossingsOfPixel(px, py, [c, { ...c, gx: c.gx + 128 }]), [c]);
  const p = placedCrossing(c, px, py, () => 50);
  const m = p.matrix, at = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  assert.deepEqual(at(0, 0, 0), [64, 50, 128]);
  assert.deepEqual(at(1, 0, 0).map((v) => Math.round(v * 1000) / 1000), [64, 50, 129]);
  const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
  assert.ok(det > 0.999, 'not mirrored');
});

test('traceRamp stops when a rising valley bank meets the 12-degree ramp instead of building a kilometre-long ramp', async () => {
  // Ground drops 200 m at the abutment inside a carved slot, then rises back to deck height 40 m out.
  const groundRel = (d) => (d >= 40 ? 0 : -200 * (1 - d / 40));
  const r = traceRamp(groundRel);
  assert.ok(r && r.run > 30 && r.run < 41, `ramp stopped at rising bank: run=${r?.run}`);
  assert.ok(Math.abs(r.y1 - groundRel(r.run)) < 0.25, `meets terrain: y1=${r.y1}, g=${groundRel(r.run)}`);
  assert.ok(Math.abs(-r.y1 / r.run - RAMP_SLOPE) < 1e-6, 'keeps exact 12-degree slope');
  const { placedCrossing } = await import('../src/world/riverCrossings.js');
  const px = 100, py = 200, c = { gx: px * 128 + 10, gy: (500 - py) * 128 + 20, dirX: 1, dirY: 0, kind: 'bridge-stone', span: 4, deck: 80 };
  const p = placedCrossing(c, px, py, (x) => {
    const distFromCenter = Math.abs(x - 64);
    const d = distFromCenter - (4 * 6.4) / 2;
    return d <= 0 ? 0 : 100 + groundRel(d);
  });
  let maxX = 0;
  for (let i = 0; i < p.colliders.positions.length; i += 3) maxX = Math.max(maxX, Math.abs(p.colliders.positions[i]));
  assert.ok(maxX < 60, `no mega-ramp: maxX=${maxX.toFixed(1)} m`);
});

function countOpenEdges(positions, indices) {
  const key = new Map(), vmap = [];
  for (let i = 0; i < positions.length / 3; i++) {
    const k = `${Math.round(positions[i * 3] * 2000)},${Math.round(positions[i * 3 + 1] * 2000)},${Math.round(positions[i * 3 + 2] * 2000)}`;
    if (!key.has(k)) key.set(k, key.size);
    vmap.push(key.get(k));
  }
  const undir = new Map();
  for (let t = 0; t < indices.length / 3; t++) {
    const a = vmap[indices[t * 3]], b = vmap[indices[t * 3 + 1]], c = vmap[indices[t * 3 + 2]];
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const uk = `${Math.min(u, v)}-${Math.max(u, v)}`;
      undir.set(uk, (undir.get(uk) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const cnt of undir.values()) if (cnt % 2 !== 0) open++;
  return open;
}

test('mountainBridge and standard stone bridges are closed watertight meshes with road-matched decks', () => {
  const canyonGround = (x) => (Math.abs(x) >= 95 ? 0.1 + (Math.abs(x) - 95) * 0.04 : -151 * Math.cos((Math.abs(x) / 95) * (Math.PI / 2)) ** 1.3);
  const span = findValleySpan(canyonGround, 16, 210);
  assert.ok(span && span.xLo < -90 && span.xHi > 90, 'finds rim-to-rim valley span');
  const arch = buildMountainBridge(13.6, { water: -145, ...span, groundAt: canyonGround, footAt: (x) => canyonGround(x) - 6, roadArchive: 102 });
  assert.equal(countOpenEdges(arch.mesh.positions, arch.mesh.indices), 0, 'mountain arch visual mesh is closed');
  assert.equal(countOpenEdges(arch.colliders.positions, arch.colliders.indices), 0, 'mountain arch collider mesh is closed');
  assert.ok(arch.mesh.subMeshes.some((s) => s.textureArchive === 102 && s.textureRecord === 46), 'mountain arch uses road tile 46');

  for (const kind of ['bridge-stone', 'bridge-high']) {
    const std = buildBridge(kind, 40, 13.6, 11, { water: -6, banks: [-2, -1], roadArchive: 302 });
    assert.equal(countOpenEdges(std.mesh.positions, std.mesh.indices), 0, `${kind} visual mesh is closed`);
    assert.ok(std.mesh.subMeshes.some((s) => s.textureArchive === 302 && s.textureRecord === 46), `${kind} uses road tile 46`);
  }
});

test('a gorge whose far lip sits under the deck gets a straight deck from lip to lip, not one in its floor', () => {
  // The near rim at the deck's height, a 400 m slot, the far lip 36 m lower, then the land falls away at 58 degrees.
  const g = (x) => (x <= -100 ? 4 + (-x - 100) * 0.2 : x < 0 ? 4 - 404 * (1 + x / 100) : x < 100 ? -400 + 3.64 * x : -36 - (x - 100) * 1.6);
  assert.equal(findValleySpan(g, 15, 210), null, 'no rim on the far side at the deck height');
  const chord = findChordSpan(g, 15, -400);
  assert.ok(chord, 'a chord is found');
  assert.ok(Math.abs(chord.xLo + 100) <= 2 && Math.abs(chord.xHi - 100) <= 2, `the chord ends on the two lips (${chord.xLo}, ${chord.xHi})`);
  assert.ok(Math.abs(chord.yHi - chord.yLo) / (chord.xHi - chord.xLo) <= Math.tan((12 * Math.PI) / 180) + 1e-9, 'no steeper than 12 degrees');
  const arch = buildMountainBridge(6.4, { water: -400, ...chord, groundAt: g, footAt: g });
  assert.equal(countOpenEdges(arch.mesh.positions, arch.mesh.indices), 0, 'the deck over the gorge is a closed mesh');
  assert.equal(countOpenEdges(arch.colliders.positions, arch.colliders.indices), 0, 'its colliders are closed');
  const cos15 = Math.cos((15 * Math.PI) / 180), CP = arch.colliders.positions, CI = arch.colliders.indices;
  for (let t = 0; t < CI.length; t += 3) {
    const a = CI[t] * 3, bb = CI[t + 1] * 3, cc = CI[t + 2] * 3;
    const ux = CP[bb] - CP[a], uy = CP[bb + 1] - CP[a + 1], uz = CP[bb + 2] - CP[a + 2];
    const vx = CP[cc] - CP[a], vy = CP[cc + 1] - CP[a + 1], vz = CP[cc + 2] - CP[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
    if (!(L > 1e-9)) continue;
    const up = Math.abs(ny / L);
    assert.ok(up < 0.5 || up >= cos15 - 1e-6, `chord collider tilted ${((Math.acos(up) * 180) / Math.PI).toFixed(1)} deg`);
  }
  assert.equal(findChordSpan(g, 15, -400, [100, -Infinity]), null, 'no chord when the near end must stay higher than any ground in reach');
});

test('a lowland high bridge keeps its mast-clearing arch instead of being hijacked into a deep valley arch', async () => {
  const { setRiverSource, indexRivers } = await import('../src/world/riverField.js');
  const { placedCrossing } = await import('../src/world/riverCrossings.js');
  const px = 287, py = 496, gx = px * 128 + 64, gy = (500 - py) * 128 + 64;
  const reach = { id: 0, cls: 2, down: -1, pts: Float32Array.from([gx - 60, gy, 24, 16, 18, gx + 60, gy, 24, 16, 18]) };
  const c = { gx, gy, dirX: 0, dirY: 1, kind: 'bridge-high', span: 18, deck: 28 };
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings: [c] }));
  const p = placedCrossing(c, px, py, () => 22, 302);
  assert.equal(p.mesh.name, 'bridge-high', 'lowland great river stays on standard high bridge');
  assert.ok(p.channel >= 12, `keeps mast channel (${p.channel})`);
  setRiverSource(null);
});

test('road paint clears only under the planned span and ramp, the built bridge ends where it was planned, and towns keep their tiles', async () => {
  const { setRiverSource, indexRivers } = await import('../src/world/riverField.js');
  const { generatePixelTerrain } = await import('../src/world/terrainGen.js');
  const { planCrossing, crossingGroundAt, planGroundAt } = await import('../src/world/crossingPlan.js');
  const { placedCrossing } = await import('../src/world/riverCrossings.js');
  const { DIR } = await import('../src/world/roadNetwork.js');
  const px = 200, py = 200, gx0 = px * 128, gy0 = (500 - py) * 128;
  const flatWoods = {
    getHeightMapValue: () => 20,
    getHeightMapValuesRange1Dim: (_x, _y, d) => new Float32Array(d * d).fill(20),
    getLargeHeightMapValuesRange: () => new Float32Array(81).fill(0),
  };
  const roadNet = { roads: new Uint8Array(1000 * 500), tracks: new Uint8Array(1000 * 500), smooth: true };
  roadNet.roads[py * 1000 + px] = DIR.N | DIR.S;

  // A lowland stone bridge: the ground is at 200-202 m, the deck at 203.75 m and the water at 197.5 m. Each ramp
  // lands within about 20 m, and the road beyond stays paved.
  const reach = { id: 0, cls: 1, down: -1, pts: Float32Array.from([gx0, gy0 + 64, 8, 154, 158, gx0 + 128, gy0 + 64, 8, 154, 158]) };
  const c = { gx: gx0 + 64, gy: gy0 + 64, dirX: 0, dirY: 1, kind: 'bridge-stone', span: 6, deck: 163 };
  setRiverSource(indexRivers({ reaches: [reach], falls: [], lakes: [], crossings: [c] }));
  const bare = generatePixelTerrain({ woods: flatWoods, px, py, tilemap: new Uint8Array(128 * 128), climateType: 1, roads: roadNet });
  const plan = planCrossing(c, px, py, crossingGroundAt(px, py, bare.samples));
  assert.equal(plan.valley, null, 'lowland crossing stays on standard bridge');
  assert.ok(plan.ramps[1] && plan.xHi < 60, `a ramp that lands near the span (${plan.xHi.toFixed(1)} m)`);
  // Road tiles past the ramp's foot keep their paving (46): 24 samples (154 m) out, inside the old 36-sample reach,
  // and 46 samples (294 m) out.
  assert.equal(bare.tilemap[88 * 128 + 63] & 0x3f, 46, 'road 154 m past the bridge keeps its paving');
  assert.equal(bare.tilemap[110 * 128 + 63] & 0x3f, 46, 'road 294 m past the bridge keeps its paving');
  // The bridge built on the final ground ends where the road clearing planned it.
  const planned = planCrossing(c, px, py, planGroundAt(px, py, bare.samples, flatWoods));
  const built = placedCrossing(c, px, py, crossingGroundAt(px, py, bare.samples, flatWoods), null, planGroundAt(px, py, bare.samples, flatWoods));
  let hi = -Infinity;
  for (let i = 0; i < built.colliders.positions.length; i += 3) hi = Math.max(hi, built.colliders.positions[i]);
  assert.ok(Math.abs(hi - planned.xHi) < 0.5, `built end ${hi.toFixed(1)} m, planned ${planned.xHi.toFixed(1)} m`);
  // Town locationRect preserves pre-set town tiles even under the crossing.
  const withTown = new Uint8Array(128 * 128);
  const rect = { xMin: 56, xMax: 72, yMin: 56, yMax: 72 };
  for (let y = rect.yMin; y < rect.yMax; y++) for (let x = rect.xMin; x < rect.xMax; x++) withTown[y * 128 + x] = 46;
  const townOut = generatePixelTerrain({ woods: flatWoods, px, py, tilemap: withTown, hasLocation: true, locationRect: rect, climateType: 1, roads: roadNet });
  assert.equal(townOut.tilemap[64 * 128 + 64] & 0x3f, 46, 'locationRect tiles are not cleared');
  setRiverSource(null);
});
