// BUNNYFALL (2026-12-03, cavern shapes): the rock the hall kit makes (docs/archive/superpowers/specs/
// 2026-12-03-cavern-shapes-design.md) - climb faces calm and never overhanging, floors where the plan stands things,
// lips, stalactites, wall slots and shafts where the plan puts them, under the rough noise of walls and roofs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cavernLayout, CAVERN_RAMP_R } from '../src/net/mine/cavernLayout.js';
import { cavernField, cavernFloorAt, CAVERN_ROUGH_M, CAVERN_CALM_M, CAVERN_NOISE_M } from '../src/world/mine/cavernField.js';

const IDS = Array.from({ length: 12 }, (_, i) => (i * 104729 + 7) % 1000000);
const built = IDS.map((id) => { const L = cavernLayout(id, 1000); return { L, field: cavernField(L), chambers: L.sections.flatMap((/** @type {any} */ s) => s.chambers) }; });
const h2 = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const tag = (/** @type {any} */ L, /** @type {any} */ ch) => `${L.mineId} ${ch.id} (${ch.shape})`;
const segXZ = (/** @type {number[]} */ p, /** @type {number[]} */ a, /** @type {number[]} */ b) => {
  const dx = b[0] - a[0], dz = b[2] - a[2], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1e-9)));
  return Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t);
};

test('the seeds cover every hall kind, and the noise constants are the spec\'s', () => {
  const kinds = new Set(built.flatMap((b) => b.chambers.map((/** @type {any} */ c) => c.shape)));
  assert.deepEqual([...kinds].sort(), ['bubble', 'chimney', 'ravine', 'sinkhole', 'terrace']);
  assert.equal(CAVERN_ROUGH_M, 2.2);
  assert.equal(CAVERN_CALM_M, 3);
  assert.ok(CAVERN_NOISE_M < CAVERN_ROUGH_M);
});

test('climb faces are steep and never overhang', () => {
  let faces = 0;
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const c of ch.climbs) {
    const len = c.b[1] - c.a[1];
    /** @type {number[]} */
    const depth = [];
    for (let y = c.a[1] + 0.5; y <= c.b[1] - 0.5; y += 0.5) {
      const t = (y - c.a[1]) / len, x0 = c.a[0] + (c.b[0] - c.a[0]) * t, z0 = c.a[2] + (c.b[2] - c.a[2]) * t;
      // where a ledge stands over the line, the climber goes round it (rest ledges are meant to stick out)
      if (ch.slabs.some((/** @type {any} */ s) => Math.hypot(s.c[0] - x0, s.c[2] - z0) <= s.r + 0.5 && y <= s.c[1] + 0.5 && y >= s.c[1] - s.t - 0.5)) { depth.length = 0; continue; }
      const sx = x0 + c.n[0] * 1.5, sz = z0 + c.n[2] * 1.5;
      assert.ok(field.sample(sx, y, sz) < 0, `${tag(L, ch)}: 1.5 m out from the climb is rock at ${y.toFixed(1)}`);
      let d = 0;
      while (d < 6 && field.sample(sx - c.n[0] * d, y, sz - c.n[2] * d) < 0) d += 0.05;
      assert.ok(d < 6, `${tag(L, ch)}: no face behind the climb at ${y.toFixed(1)}`);
      const px = sx - c.n[0] * d, pz = sz - c.n[2] * d, e = 0.1;
      const g = [field.sample(px + e, y, pz) - field.sample(px - e, y, pz), field.sample(px, y + e, pz) - field.sample(px, y - e, pz), field.sample(px, y, pz + e) - field.sample(px, y, pz - e)];
      const ny = Math.abs(g[1]) / Math.hypot(...g);
      assert.ok(ny <= 0.64, `${tag(L, ch)}: face slope |n.y| ${ny.toFixed(2)} at ${y.toFixed(1)}`);
      // a face higher up never stands more than 0.3 m further out than the face half a metre below it
      if (depth.length) assert.ok(d >= depth[depth.length - 1] - 0.3, `${tag(L, ch)}: overhang at ${y.toFixed(1)} (${depth[depth.length - 1].toFixed(2)} -> ${d.toFixed(2)})`);
      depth.push(d);
      faces++;
    }
  }
  assert.ok(faces >= 100, `${faces} face points`);
});

test('floors stand where the plan says: holes, lamps, spawns, floor middles and ledge tops', () => {
  for (const { L, field, chambers } of built) for (const ch of chambers) {
    const at = (/** @type {number[]} */ p, /** @type {string} */ what) => {
      const y = cavernFloorAt(field, p[0], p[1] + 1.5, p[2]);
      assert.ok(y !== null && Math.abs(y - p[1]) <= 0.15, `${tag(L, ch)} ${what}: floor ${y === null ? 'none' : (y - p[1]).toFixed(2)} at ${p.map((v) => v.toFixed(1))}`);
    };
    for (const h of ch.holes) at(h.at, `hole ${h.k}`);
    at(ch.lamp, 'lamp');
    at(ch.spawn, 'spawn');
    // a floor whose middle is the open mouth of a shaft (a sinkhole's main floor), the start of a ramp or under a lip has
    // the shaft's, the ramp's or the lip's floor there, by design
    const free = (/** @type {number[]} */ p) => !ch.shafts.some((/** @type {any} */ s) => h2(s.b, p) <= s.r + 1)
      && !ch.ramps.some((/** @type {number[][]} */ r) => r.some((q) => h2(q, p) <= CAVERN_RAMP_R + 1 && Math.abs(q[1] - p[1]) <= 3))
      && !ch.lips.some((/** @type {any} */ l) => Math.abs(l.a[1] - p[1]) <= 1 && segXZ(p, l.a, l.b) <= 1.5);
    ch.floors.forEach((/** @type {any} */ f, /** @type {number} */ k) => { if (free(f.at)) at(f.at, `floor ${k}`); });
    for (const s of ch.slabs) at(s.c, 'ledge');
  }
});

test('lips are low rock rails along their edges', () => {
  let n = 0;
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const l of ch.lips) {
    const m = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2, (l.a[2] + l.b[2]) / 2];
    assert.ok(field.sample(m[0], m[1] + 0.05, m[2]) > 0 && field.sample(m[0], m[1] + 0.45, m[2]) > 0, `${tag(L, ch)}: no lip at ${m.map((v) => v.toFixed(1))}`);
    let top = m[1] + 0.45;
    while (top < m[1] + 0.8 && field.sample(m[0], top, m[2]) > 0) top += 0.01;
    assert.ok(top <= m[1] + 0.7, `${tag(L, ch)}: lip ${(top - m[1]).toFixed(2)} m tall`);
    assert.ok(field.sample(m[0], m[1] + 1.2, m[2]) < 0, `${tag(L, ch)}: no open air over a lip`);
    n++;
  }
  assert.ok(n >= 100, `${n} lips`);
});

test('stalactites hang from the roof, open air under their tips', () => {
  let n = 0;
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const d of ch.drips) {
    const tip = d.at[1] - d.len;
    assert.ok(field.sample(d.at[0], tip + 0.2, d.at[2]) > 0, `${tag(L, ch)}: no rock over a stalactite's tip`);
    for (let y = tip - 0.2; y >= tip - 3; y -= 0.2) assert.ok(field.sample(d.at[0], y, d.at[2]) < 0, `${tag(L, ch)}: rock ${(tip - y).toFixed(1)} m under a tip`);
    // rooted: rock all the way up from the tip into the roof
    let y = tip + 0.2;
    while (y < d.at[1] + CAVERN_ROUGH_M + 1 && field.sample(d.at[0], y, d.at[2]) > 0) y += 0.1;
    assert.ok(y >= d.at[1] + CAVERN_ROUGH_M + 1 - 1e-9, `${tag(L, ch)}: a stalactite floats (open air ${(y - tip).toFixed(1)} m over its tip)`);
    n++;
  }
  assert.ok(n >= 20, `${n} stalactites`);
});

test('wall slots face rock within a metre and a half', () => {
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const w of ch.walls) {
    let hit = false;
    for (let d = 0; d <= 1.5 && !hit; d += 0.05) hit = field.sample(w.at[0] - w.n[0] * d, w.at[1], w.at[2] - w.n[2] * d) > 0;
    assert.ok(hit, `${tag(L, ch)} slot ${w.k}`);
  }
});

test('shafts are open from foot to top', () => {
  let n = 0;
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const s of ch.shafts) {
    for (let y = s.a[1] + 0.5; y <= s.b[1]; y += 0.25) assert.ok(field.sample(s.a[0], y, s.a[2]) < 0, `${tag(L, ch)}: shaft shut at ${(y - s.a[1]).toFixed(1)}`);
    n++;
  }
  assert.ok(n >= 3, `${n} shafts`);
});

test('the climb faces are calmer than the walls around them', () => {
  // the same probe a metre into the rock beside a climb and away from it: noise widens open space less by the climb
  for (const { L, field, chambers } of built) for (const ch of chambers) for (const c of ch.climbs) {
    const y = (c.a[1] + c.b[1]) / 2, x0 = (c.a[0] + c.b[0]) / 2, z0 = (c.a[2] + c.b[2]) / 2;
    if (ch.slabs.some((/** @type {any} */ s) => Math.hypot(s.c[0] - x0, s.c[2] - z0) <= s.r + 0.5 && Math.abs(y - s.c[1]) <= s.t + 0.5)) continue;
    let d = 0;
    while (d < 6 && field.sample(x0 + c.n[0] * (1.5 - d), y, z0 + c.n[2] * (1.5 - d)) < 0) d += 0.05;
    assert.ok(d - 1.5 <= 0.4 * CAVERN_ROUGH_M + 0.5, `${tag(L, ch)}: the face stands ${(d - 1.5).toFixed(2)} m behind its climb line`);
  }
});

// BUNNYFALL (2026-12-03, cavern boss): Vaskarra stops against the den's wall where the plan says it is
// (src/net/mine/mineWidowLaw.js), so the rock must stand there too, calm from the floor to her height.
test('the den wall stands where the plan says from the floor to 3 m up', () => {
  for (const { L, field } of built) {
    const ch = L.sections[L.den.s].chambers[L.den.c], doors = L.tunnels.filter((/** @type {any} */ t) => t.to === ch.id)
      .map((/** @type {any} */ t) => { const p = t.pts[t.pts.length - 1]; return Math.atan2(p[2] - ch.c[2], p[0] - ch.c[0]); });
    for (let a = 0; a < 36; a++) {
      const ang = a * Math.PI / 18;
      if (doors.some((/** @type {number} */ d) => Math.abs(Math.atan2(Math.sin(ang - d), Math.cos(ang - d))) < 0.6)) continue;
      for (const up of [0.5, 1, 2, 3]) {
        const y = ch.c[1] + up;
        let r = 0;
        while (r < ch.rx + 6 && field.sample(ch.c[0] + Math.cos(ang) * r, y, ch.c[2] + Math.sin(ang) * r) < 0) r += 0.05;
        assert.ok(Math.abs(r - ch.rx) < 0.6, `${L.mineId} den at ${a * 10} deg, ${up} m up: wall at ${r.toFixed(2)} of ${ch.rx}`);
      }
    }
  }
});
