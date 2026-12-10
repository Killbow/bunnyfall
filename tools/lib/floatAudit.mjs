// GRAND CITIES float audit: whether the town's own pieces stand on the ground the game draws (window.__groundDrawnAt:
// the terrain mesh's own triangles and the raised ground), not
// over it. Reads window.__streets() (cityStreetBuild.js `at`): each ground piece's foot (its mesh's lowest y and the rect
// its bottom takes, turned by its yaw), each outside stair's footprint down to its foot (outerStairs.js stairMesh: the
// stone runs STAIR_LAW.foot under the ground before the door), each person of the crowd as drawn (the foot of its
// batch's box, which is where the renderer stands the billboard: flatBatchAabb), and whether a person stands on a piece
// or a stair (within a body's half width of its foot), and each townhouse's ground floor (townhouse.js: its walls run
// TOWNHOUSE_LAW.footing on below its floor, so ground lower than that under any edge is a gap; ground over its door's
// sill buries the door).
// Used by tools/cityCompare.mjs (MODE=find); returns its lines and the count of pieces that float.
import { STAIR_LAW } from '../../src/world/city/outerStairs.js';
import { TOWNHOUSE_LAW } from '../../src/world/city/townhouse.js';

/** A gap this wide under a foot is a float; a person this far off the ground floats or sinks. */
export const FLOAT_LAW = Object.freeze({ gap: 0.05, person: 0.08, half: 0.35, sill: 0.18 });

/**
 * @param {(fn: Function, ...args: any[]) => Promise<any>} ev  page.evaluate
 * @param {any[]} towns  window.__streets()
 * @returns {Promise<{ lines: string[], floats: number }>}
 */
export async function floatAudit(ev, towns) {
  const L = FLOAT_LAW, S = STAIR_LAW, samples = [], owners = [];
  const add = (x, z, who) => { samples.push([x, z]); owners.push(who); };
  for (const t of towns) {
    for (const [x, y, z, yaw, name, lo, x0, z0, x1, z1] of t.pieces ?? []) {
      // The turned() frame: world x = c lx + s lz, world z = -s lx + c lz (cityStreetBuild.js).
      // Its floor: the mesh's y 0, or its foot where that is higher (the hall's plinth runs on below 0, into the ground).
      const c = Math.cos(yaw), s = Math.sin(yaw), base = y + Math.max(lo, 0), who = { kind: 'piece', name, at: [x, z], base, worst: -Infinity };
      for (const fx of [0, 0.5, 1]) for (const fz of [0, 0.5, 1]) {
        const lx = x0 + (x1 - x0) * fx, lz = z0 + (z1 - z0) * fz;
        add(x + c * lx + s * lz, z - s * lx + c * lz, who);
      }
    }
    for (const [x, , z, nx, nz, dx, dz, ground, half, run] of t.stairs ?? []) {
      if (ground == null) continue;
      const ub = half + S.pad, who = { kind: 'stair', name: 'stair', at: [x, z], base: ground - S.foot, worst: -Infinity };
      for (const fu of [0, 0.25, 0.5, 0.75, 1]) for (const w of [S.gap, S.gap + S.width]) {
        const u = -ub + (2 * ub + run) * fu;
        add(x + dx * u + nx * w, z + dz * u + nz * w, who);
      }
    }
    for (const [x, y, z] of t.crowdDrawn ?? []) add(x, z, { kind: 'person', name: 'person', at: [x, z], base: y, worst: -Infinity });
    for (const [x, z, yaw, y, w, d] of t.houses ?? []) {
      if (!Number.isFinite(y) || !(w > 0)) continue;
      const c = Math.cos(yaw), s = Math.sin(yaw), who = { kind: 'house', name: 'townhouse', at: [x, z], base: y - TOWNHOUSE_LAW.footing, floor: y, worst: -Infinity, above: -Infinity };
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        if (i > 0 && i < 4 && j > 0 && j < 4) continue;   // the edges, where the walls stand
        const lx = (i / 4 - 0.5) * w, lz = (j / 4 - 0.5) * d;
        add(x + c * lx + s * lz, z - s * lx + c * lz, who);
      }
    }
  }
  // A person on a piece or a stair: their feet within half a body of its foot's rect.
  const on = [];
  for (const t of towns) for (const [px, , pz] of t.crowdDrawn ?? []) {
    for (const [x, , z, yaw, name, , x0, z0, x1, z1] of t.pieces ?? []) {
      const c = Math.cos(yaw), s = Math.sin(yaw), dx = px - x, dz = pz - z, lx = c * dx - s * dz, lz = s * dx + c * dz;
      if (Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(z0 - lz, 0, lz - z1)) < L.half) on.push(`${name} at ${[px, pz].map((v) => v.toFixed(1))}`);
    }
    for (const [x, , z, nx, nz, dx, dz, , half, run] of t.stairs ?? []) {
      const ub = half + S.pad, u = (px - x) * dx + (pz - z) * dz, w = (px - x) * nx + (pz - z) * nz;
      if (Math.hypot(Math.max(-ub - u, 0, u - ub - run), Math.max(-w, 0, w - S.gap - S.width)) < L.half) on.push(`stair at ${[px, pz].map((v) => v.toFixed(1))}`);
    }
  }
  const ground = await ev((pts) => pts.map(([x, z]) => window.__groundDrawnAt(x, z)), samples);
  const people = owners.filter((o) => o.kind === 'person');
  for (let i = 0; i < samples.length; i++) {
    const o = owners[i], g = ground[i];
    if (!Number.isFinite(g)) continue;
    // A piece or stair floats by how far its foot stands over the ground; a person by how far off it either way.
    const gap = o.kind === 'person' ? Math.abs(o.base - g) : o.base - g;
    o.worst = Math.max(o.worst, gap);
    if (o.kind === 'house') o.above = Math.max(o.above, g - o.floor);
  }
  // A townhouse whose ground stands over its floor by more than the door's step buries its door's foot.
  const houses = [...new Set(owners)].filter((o) => o.kind === 'house'), buried = houses.filter((o) => o.above > L.sill);
  const shown = houses.reduce((m, o) => Math.max(m, o.worst + TOWNHOUSE_LAW.footing), -Infinity);
  const lines = [], byName = new Map();
  for (const o of new Set(owners)) {
    if (!byName.has(o.name)) byName.set(o.name, { n: 0, floats: 0, worst: -Infinity, where: null });
    const r = byName.get(o.name), limit = o.kind === 'person' ? L.person : L.gap;
    r.n++;
    if (o.worst > limit) r.floats++;
    if (o.worst > r.worst) { r.worst = o.worst; r.where = o.at; }
  }
  let floats = 0;
  for (const [name, r] of [...byName].sort((a, b) => b[1].worst - a[1].worst)) {
    floats += r.floats;
    lines.push(`${r.floats ? 'FLOAT' : 'ok   '} ${name}: ${r.n} placed, ${r.floats} over the ground, worst ${r.worst.toFixed(3)} m at ${r.where?.map((v) => v.toFixed(1))}`);
  }
  lines.push(`${on.length ? 'FLOAT' : 'ok   '} people on a piece or a stair: ${on.length}${on.length ? ` (${on.slice(0, 8).join('; ')})` : ''}`);
  if (houses.length) lines.push(`${buried.length ? 'BURY ' : 'ok   '} townhouses: ${houses.length}, footing shown at most ${shown.toFixed(3)} m of ${TOWNHOUSE_LAW.footing}, ground over the floor at most ${Math.max(...houses.map((o) => o.above)).toFixed(3)} m${buried.length ? ` (${buried.length} over the step)` : ''}`);
  lines.push(`${people.length} people drawn of ${towns.reduce((n, t) => n + (t.people?.length ?? 0), 0)} planned, ${samples.length} samples`);
  return { lines, floats: floats + on.length };
}
