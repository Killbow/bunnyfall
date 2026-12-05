// WILD LANDS: the bridges and fords (src/world/bridgeKit.js): every kind's walkable top runs from bank to bank at the
// deck, ramps down to a lower bank, is never steeper than 15 degrees, and a high bridge's middle opening leaves every
// mast room beneath it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBridge, MAST_CLEAR_M, BRIDGE_KINDS } from '../src/world/bridgeKit.js';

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
