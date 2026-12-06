import assert from 'node:assert/strict';
import test from 'node:test';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { buildMineModel, mineColliderTris, mineChamberTop } from '../src/world/mine/mineModel.js';
import { mineSurfacePictures, mineTextures } from '../src/world/mine/mineSurfaces.js';
import { Collider } from '../src/player/collider.js';
import { identity } from '../src/world/mat4.js';
import { CLIMATES } from '../src/formats/mapsTables.js';

/** The nearest hit along a ray (unit `d`) from `o` over a triangle soup, or Infinity. */
function rayHit(tris, o, d) {
  let best = Infinity;
  for (let i = 0; i < tris.length; i += 9) {
    const a = [tris[i], tris[i + 1], tris[i + 2]], b = [tris[i + 3], tris[i + 4], tris[i + 5]], c = [tris[i + 6], tris[i + 7], tris[i + 8]];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    if (Math.abs(det) < 1e-9) continue;
    const s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
    const u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
    if (t > 1e-6 && t < best) best = t;
  }
  return best;
}

const LAYOUTS = [[1, 0], [77, 3], [4242, 9], [12, 1], [90210, 0], [555, 7], [31337, 2], [8, 8], [600123, 4], [42, 5]].map(([m, r]) => mineLayout(m, r));

test('the collider is a triangle soup of a real size', () => {
  const tris = mineColliderTris(LAYOUTS[0]);
  assert.equal(tris.length % 9, 0);
  assert.ok(tris.length / 9 > 3000, `${tris.length / 9} triangles`);
});

test('there is floor under every chamber centre and every tunnel point', () => {
  for (const layout of LAYOUTS) {
    const tris = mineColliderTris(layout);
    for (const s of layout.sections) for (const ch of s.chambers) {
      assert.ok(rayHit(tris, [ch.c[0], ch.c[1] + 1, ch.c[2]], [0, -1, 0]) <= 1.5, `floor under ${ch.id}`);
    }
    for (const t of layout.tunnels) for (const p of t.pts) {
      assert.ok(rayHit(tris, [p[0], p[1] + 1, p[2]], [0, -1, 0]) <= 1.5, `floor under ${t.from}-${t.to} at ${p.map((x) => x.toFixed(1))}`);
    }
  }
});

test('every chamber is roofed within its height and a metre', () => {
  for (const layout of LAYOUTS) {
    const tris = mineColliderTris(layout);
    for (const s of layout.sections) for (const ch of s.chambers) {
      const up = rayHit(tris, [ch.c[0], ch.c[1] + 0.5, ch.c[2]], [0, 1, 0]);
      assert.ok(up + 0.5 <= ch.h + 1, `${ch.id}: ceiling at ${(up + 0.5).toFixed(2)} for h ${ch.h.toFixed(2)}`);
      assert.ok(mineChamberTop(layout, ch.id) <= ch.h + 1);
    }
  }
});

test('the model has a wall, a floor and a ceiling, and no NaN', () => {
  const tex = mineTextures(CLIMATES.Woodlands);
  const model = buildMineModel(LAYOUTS[1], tex);
  assert.equal(model.subMeshes.length, 3);
  for (const s of model.subMeshes) assert.equal(s.textureArchive, tex.archive);
  assert.ok(model.positions.every((x) => Number.isFinite(x)));
  assert.notEqual(mineTextures(CLIMATES.Mountain).wall, tex.wall);
});

test('floors face up and ceilings face down, so neither is culled from inside', () => {
  const tex = mineTextures(CLIMATES.Woodlands);
  for (const layout of LAYOUTS.slice(0, 4)) {
    const m = buildMineModel(layout, tex), P = m.positions;
    for (const s of m.subMeshes) {
      const kind = s.textureRecord === tex.floor ? 'floor' : null;
      const isCeiling = m.subMeshes.indexOf(s) === 2;
      if (!kind && !isCeiling) continue;
      for (let t = 0; t < s.primitiveCount; t++) {
        const i = (s.startIndex + t * 3) * 3;
        const a = [P[i], P[i + 1], P[i + 2]], b = [P[i + 3], P[i + 4], P[i + 5]], c = [P[i + 6], P[i + 7], P[i + 8]];
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const ny = e1[2] * e2[0] - e1[0] * e2[2];
        if (isCeiling) assert.ok(ny <= 1e-9, `a ceiling face looks up (${ny})`);
        else assert.ok(ny >= -1e-9, `a floor face looks down (${ny})`);
      }
    }
  }
});

test("a body walks through every doorway: from the room's middle to where its tunnel starts, then along the tunnel", () => {
  const clear = (tris, a, b, up) => {
    const o = [a[0], a[1] + up, a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);   // level with the body: a to b, both at `up`
    return len < 1e-6 || rayHit(tris, o, d.map((v) => v / len)) >= len;
  };
  for (const layout of LAYOUTS) {
    const tris = mineColliderTris(layout);
    const chambers = new Map(layout.sections.flatMap((s) => s.chambers).map((c) => [c.id, c]));
    for (const t of layout.tunnels) for (const end of [t.from, t.to]) {
      const ch = chambers.get(end);
      if (!ch) continue;
      const seq = end === t.from ? t.pts : [...t.pts].reverse();
      const inside = (p) => ((p[0] - ch.c[0]) / ch.rx) ** 2 + ((p[2] - ch.c[2]) / ch.rz) ** 2 < 0.8;
      const start = seq.filter(inside).pop() ?? seq[0];   // the last point well inside the room
      for (const up of [0.6, 1.8]) {
        assert.ok(clear(tris, [ch.c[0], ch.c[1], ch.c[2]], start, up), `${ch.id}: the room to its ${t.from}-${t.to} doorway at ${up} m`);
        const k = seq.indexOf(start);
        for (let q = k; q < Math.min(seq.length - 1, k + 6); q++) assert.ok(clear(tris, seq[q], seq[q + 1], up), `${t.from}-${t.to} step ${q} at ${up} m`);
      }
    }
  }
});

test('doorway sightlines stay inside the cave shell', () => {
  for (const layout of LAYOUTS) {
    const tris = mineColliderTris(layout);
    const collider = new Collider(() => -Infinity);
    collider.addMesh('cave', tris, Uint32Array.from({ length: tris.length / 3 }, (_, i) => i), identity());
    const chambers = new Map(layout.sections.flatMap((s) => s.chambers).map((ch) => [ch.id, ch]));
    for (const tunnel of layout.tunnels) {
      for (const id of [tunnel.from, tunnel.to]) {
        const ch = chambers.get(id);
        if (!ch) continue;
        const points = id === tunnel.from ? tunnel.pts : [...tunnel.pts].reverse();
        const p = points.find((p) => ((p[0] - ch.c[0]) / ch.rx) ** 2 + ((p[2] - ch.c[2]) / ch.rz) ** 2 > 1);
        if (!p) continue;
        const aim = Math.atan2(p[2] - ch.c[2], p[0] - ch.c[0]);
        for (let step = -16; step <= 16; step++) for (const height of [0.4, 0.9, 1.4, 1.8, 2.3, 2.8, 3.3]) {
          const offset = step * 0.025;
          const start = [ch.c[0], ch.c[1] + height, ch.c[2]];
          const hit = collider.raycast(start, [Math.cos(aim + offset), 0, Math.sin(aim + offset)], 5000);
          assert.ok(hit < 5000, `${layout.mineId} ${id}, offset ${offset}, height ${height}`);
        }
      }
    }
  }
});

test('stone textures are opaque and give the floor its own palette', () => {
  const tex = mineTextures(CLIMATES.Mountain);
  const [wall, floor, ceiling] = mineSurfacePictures(tex);
  assert.deepEqual([wall.record, floor.record, ceiling.record], [tex.wall, tex.floor, tex.ceiling]);
  for (const picture of [wall, floor, ceiling]) assert.ok(picture.colors.every((n, i) => i % 4 !== 3 || n === 255));
  assert.ok(floor.colors[0] > wall.colors[0]);
  assert.notDeepEqual(wall.colors, floor.colors);
});

test('tunnel sides do not protrude into the chamber at the portal', () => {
  const layout = {
    mineId: 1, reset: 0,
    sections: [{ chambers: [{ id: 'room', c: [0, 0, 0], rx: 10, rz: 10, h: 6 }] }],
    tunnels: [{ from: 'room', to: 'outside', r: 2, pts: [[0, 0, 0], [6, 0, 0], [8, 0, 0], [10, 0, 0], [12, 0, 0], [14, 0, 0]] }],
  };
  const tris = mineColliderTris(layout);
  for (const direction of [-1, 1]) {
    const inside = rayHit(tris, [8, 1.2, 0], [0, 0, direction]);
    assert.ok(inside > 4 && inside < 8, `chamber wall at ${inside}`);
    const outside = rayHit(tris, [12, 1.2, 0], [0, 0, direction]);
    assert.ok(outside > 1 && outside < 3, `tunnel wall at ${outside}`);
  }
});

// BUNNYFALL (2026-12-03, deep caverns): a cavern's chamber top is its plan's - the dome model's doorways don't apply.
test('a cavern chamber\'s top is its floor plus its height', async () => {
  const { cavernLayout } = await import('../src/net/mine/cavernLayout.js');
  const L = cavernLayout(101, 1000);
  for (const s of L.sections) for (const ch of s.chambers) assert.equal(mineChamberTop(L, ch.id), ch.c[1] + ch.h);
  assert.equal(mineChamberTop(L, 'nowhere'), 0);
});
