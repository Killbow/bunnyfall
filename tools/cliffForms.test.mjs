// WILD LANDS: cliff shapes and pass lanes (src/world/cliffForms.js). The module keeps the ground's determinism law,
// lanes cut every long line, terraces make walls away from lanes and none inside them, the knee is untouched, and bowls
// are listed the same however the area is split.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CLIFF_DIALS, CLIFF_LAND_ORDER, passLane, cliffShape, bowlsIn } from '../src/world/cliffForms.js';
import { LANDFORM_KNEE } from '../src/world/landforms.js';

const SAMPLE_M = 819.2 / 127, UNIT_M = 1.25;
const slopeDeg = (dh, run) => (Math.atan2(dh * UNIT_M, run * SAMPLE_M) * 180) / Math.PI;
const sharesOf = (name) => { const s = new Float64Array(CLIFF_LAND_ORDER.length); s[CLIFF_LAND_ORDER.indexOf(name)] = 1; return s; };

test('law: no engine transcendental in ground maths', () => {
  const src = fs.readFileSync(new URL('../src/world/cliffForms.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const bad of ['Math.cos', 'Math.sin', 'Math.exp', 'Math.pow', 'Math.atan', 'Math.log', '**']) assert.ok(!src.includes(bad), bad);
});

test('lanes: every straight line of twice the spacing crosses a lane', () => {
  const S = CLIFF_DIALS.mountain.lane.spacing, W = CLIFF_DIALS.mountain.lane.width;
  let seed = 7;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
  for (let n = 0; n < 2000; n++) {
    const x0 = 50000 + rnd() * 2 * S, y0 = 30000 + rnd() * 2 * S, k = n % 16;
    const dx = Math.cos((k * Math.PI) / 8), dy = Math.sin((k * Math.PI) / 8);
    let low = 1;
    for (let t = 0; t <= 2 * S; t += 0.25) low = Math.min(low, passLane(x0 + dx * t, y0 + dy * t, S, W));
    assert.ok(low < 0.05, `line ${n} from ${x0},${y0} dir ${k}: ${low}`);
  }
});

test('knee: land at or under the knee is untouched', () => {
  for (const name of ['mountain', 'desert', 'haunted', 'woodlands']) {
    for (const h of [LANDFORM_KNEE - 5, LANDFORM_KNEE]) assert.equal(cliffShape(12345.5, 6789.25, h, sharesOf(name), h, 1), h);
  }
});

test('deterministic: the same point gives the same float', () => {
  const s = sharesOf('mountain');
  for (let i = 0; i < 200; i++) {
    const gx = 127 * 300 + i * 3.7, gy = 127 * 200 + i * 1.3, h = LANDFORM_KNEE + 50 + i;
    assert.equal(cliffShape(gx, gy, h, s, h, 1), cliffShape(gx, gy, h, s, h, 1));
  }
});

test('terrace walls: walls on a mountain ramp away from lanes, none steeper than 55 degrees along a lane', () => {
  const S = CLIFF_DIALS.mountain.lane.spacing, W = CLIFF_DIALS.mountain.lane.width, s = sharesOf('mountain');
  const ramp = (gx) => LANDFORM_KNEE + 40 + 2 * (gx - 100000);
  // Away from lanes: a run of 34 samples whose lane value stays 1, at least one wall per 32 units (40 m) of rise.
  let row = -1, x0 = -1;
  for (let gy = 40000; gy < 40000 + S && row < 0; gy += 0.5) {
    for (let sx = 100000; sx < 100000 + S && row < 0; sx += 1) {
      let ok = true;
      for (let gx = sx; gx <= sx + 34 && ok; gx += 0.5) if (passLane(gx, gy, S, W) < 1) ok = false;
      if (ok) { row = gy; x0 = sx; }
    }
  }
  assert.ok(row >= 0, 'found a run clear of lanes');
  let walls = 0;
  for (let gx = x0; gx < x0 + 32; gx++) {
    const a = cliffShape(gx, row, ramp(gx), s, ramp(gx), 1), b = cliffShape(gx + 1, row, ramp(gx + 1), s, ramp(gx + 1), 1);
    if (slopeDeg(b - a, 1) > 70) walls++;
  }
  assert.ok(walls >= 2, `walls in 64 units of rise: ${walls}`);
  // Along a lane: follow the lane's centre across the same ramp.
  let gy = 40000, prev = null;
  for (let gx = 100000; gx < 100000 + 60; gx += 0.5) {
    let best = gy, bl = 2;
    for (let y = gy - 6; y <= gy + 6; y += 0.05) { const l = passLane(gx, y, S, W); if (l < bl) { bl = l; best = y; } }
    if (prev === null) { // start on a lane of the y family
      let y0 = gy, b0 = 2;
      for (let y = gy; y < gy + S; y += 0.1) { const l = passLane(gx, y, S, W); if (l < b0) { b0 = l; y0 = y; } }
      best = y0;
    }
    gy = best;
    const h = cliffShape(gx, gy, ramp(gx), s, ramp(gx), 1);
    if (prev) {
      const run = Math.hypot(gx - prev[0], gy - prev[1]);
      assert.ok(slopeDeg(Math.abs(h - prev[2]), run) < 55, `lane step at ${gx},${gy}: ${slopeDeg(Math.abs(h - prev[2]), run)}`);
    }
    prev = [gx, gy, h];
  }
});

test('bowls: the same bowls from a whole area and from its two halves', () => {
  const x0 = 127 * 400, y0 = 127 * 100, x1 = x0 + 127 * 4, y1 = y0 + 127 * 4, xm = x0 + 127 * 2;
  const key = (b) => `${b.kind}:${b.gx}:${b.gy}:${b.r}:${b.pool}`;
  const whole = bowlsIn(x0, y0, x1, y1).map(key).sort();
  const halves = [...bowlsIn(x0, y0, xm, y1), ...bowlsIn(xm, y0, x1, y1)].map(key).sort();
  assert.ok(whole.length > 0, 'some bowls');
  assert.deepEqual(halves, whole);
});
