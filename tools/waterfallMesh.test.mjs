// WILD LANDS: waterfalls (src/world/waterfallMesh.js, src/audio/waterfallAudio.js): a fall's curtain spans its drop and
// its width and bows out from the lip by a tenth of its height; a pixel holds the falls whose lip stands in it; the roar
// carries five times the fall's height (150 m for a 30 m fall).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFallMesh, buildPixelFalls, FALL_BOW } from '../src/world/waterfallMesh.js';
import { roarReach, roarGain } from '../src/audio/waterfallAudio.js';

const Y = 1.25, S = 6.4;
const fall = (o = {}) => ({ reach: 0, at: 0, gx: 1000, gy: 2000, top: 100, foot: 80, width: 6, dirX: 1, dirY: 0, ...o });

test('a curtain spans its drop and its width, bowed out a tenth of its height', () => {
  const m = buildFallMesh(fall());
  const n = m.positions.length / 3;
  assert.equal(m.uv.length, 2 * n);
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, out = 0;
  for (let i = 0; i < n; i++) {
    const x = m.positions[3 * i], y = m.positions[3 * i + 1], z = m.positions[3 * i + 2];
    y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    out = Math.max(out, x - 1000 * S);
  }
  assert.ok(Math.abs(y1 - 100 * Y) < 1e-3, `top ${y1}`);
  assert.ok(y0 <= 80 * Y + 1e-3 && y0 >= 80 * Y - 1.5, `foot ${y0}`);
  assert.ok(Math.abs(z1 - z0 - 6 * S) < 1e-3, `width ${z1 - z0}`);
  assert.ok(Math.abs(out - FALL_BOW * 20 * Y) < 1e-3, `bow ${out} m`);
  for (const i of m.indices) assert.ok(i < n);
});

test('a pixel holds the falls whose lip stands in it, in its own frame', () => {
  const px = 7, py = 484, gx = px * 128 + 10, gy = (500 - py) * 128 + 20;
  const got = buildPixelFalls(px, py, [fall({ gx, gy }), fall({ gx: gx + 200, gy })]);
  assert.equal(got.falls.length, 1);
  const m = got.mesh;
  let minX = Infinity;
  for (let i = 0; i < m.positions.length; i += 3) minX = Math.min(minX, m.positions[i]);
  assert.ok(Math.abs(minX - 10 * S) < 1e-3, `lip at ${minX}`);
  assert.equal(buildPixelFalls(px + 3, py, [fall({ gx, gy })]), null);
});

test('the roar carries five times the height', () => {
  assert.equal(roarReach(30), 150);
  assert.ok(roarGain(0, 30) > 0.9);
  assert.ok(roarGain(149, 30) > 0);
  assert.equal(roarGain(151, 30), 0);
  assert.ok(roarGain(50, 10) < roarGain(50, 30));
});
