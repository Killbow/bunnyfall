// The navmesh bakes from the collider's own triangles and nothing else, so the nav ground and the game ground are
// one source.
import { trianglesToColliders } from './triRaster.js';
import {
  AGENT, buildNav, buildCompact, buildRegions, buildContours,
  buildPolyMesh, buildPolyMeshDetail, findPath,
} from './navmesh.js';

// One ring of erosion (radius = cell size) replaces the full agent radius, so narrow dungeon doorways stay open.
export const SOUP_AGENT = Object.freeze({ ...AGENT, radius: AGENT.cs });

export const ANCHOR_Y_TOLERANCE = 0.6;

export function navInputFromCollider(collider, { buckets = null, exclude = null } = {}) {
  const use = [];
  let tris = 0;
  for (const [key, bucket] of collider._buckets) {
    if (buckets && !buckets.includes(key)) continue;
    if (exclude && exclude.has(key)) continue;
    use.push(bucket); tris += bucket.tris.length;
  }
  const positions = new Float32Array(tris * 9), indices = new Uint32Array(tris * 3);
  let minY = Infinity, maxY = -Infinity, p = 0;
  for (const bucket of use) {
    const t = bucket.t ? bucket.t() : [0, 0, 0];
    const R = bucket.r ? bucket.r() : null;
    for (const tri of bucket.tris) {
      for (let k = 0; k < 3; k++) {
        const v = tri[k];
        const x = R ? R[0] * v[0] + R[3] * v[1] + R[6] * v[2] : v[0], y = (R ? R[1] * v[0] + R[4] * v[1] + R[7] * v[2] : v[1]) + t[1], z = R ? R[2] * v[0] + R[5] * v[1] + R[8] * v[2] : v[2];
        indices[p / 3] = p / 3;
        positions[p++] = x + t[0]; positions[p++] = y; positions[p++] = z + t[2];
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  return { positions, indices, minY, maxY, tris };
}

// Anchors carry their y: the kept component is the span nearest the anchor's height, and buildRegions defaults a
// missing y to 0.
export function regionAnchor(anchor) {
  return { x: anchor[0], y: anchor[1], z: anchor[2] };
}

// An anchor lands on a walkable span within the tolerance of its feet, in its own column or a neighbor.
// Otherwise it is dropped, since the nearest span of any height can be a roof or the ground fallback.
export function landAnchors(chf, anchors, tol = ANCHOR_Y_TOLERANCE) {
  const out = [];
  for (const a of anchors) {
    if (!a) continue;
    const ax = Math.floor((a[0] - chf.xmin) / chf.cs), az = Math.floor((a[2] - chf.zmin) / chf.cs);
    let best = null;
    for (let r = 0; r <= 1 && !best; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const ix = ax + dx, iz = az + dz;
      if (ix < 0 || iz < 0 || ix >= chf.nx || iz >= chf.nz) continue;
      for (const s of chf.spans[ix + iz * chf.nx]) {
        if (!s.walkable) continue;
        const y = chf.ymin + s.floor * chf.ch, dy = Math.abs(y - a[1]);
        if (dy <= tol && (!best || dy < best.dy)) best = { x: chf.xmin + (ix + 0.5) * chf.cs, y, z: chf.zmin + (iz + 0.5) * chf.cs, dy };
      }
    }
    if (best) out.push({ x: best.x, y: best.y, z: best.z });
  }
  return out;
}

/** @returns {{ chf, cols, agent, stats: { tris, boxes, cs, cells, polys, ms } }} */
export function bakeSoup(positions, indices, { floor, anchor, anchors = null, agent = SOUP_AGENT }) {
  const t0 = (globalThis.performance ?? Date).now();
  const ag = agent;
  // A soup bake keeps the agent's own cell size, because cell size decides whether a narrow doorway survives
  // erosion.
  const cols = trianglesToColliders(positions, indices, { cs: ag.cs, maxSlope: ag.maxSlope });
  // No implicit floor is laid: an `at` that returns -Infinity adds no span, and the ground fallback sits ten meters
  // under the lowest triangle.
  let nav = buildNav(cols, ag, [], { at: () => -Infinity, min: floor });
  const cells = nav.nx * nav.nz;
  const chf = buildCompact(nav, ag);
  nav = null;
  chf.ground = { at: () => floor, min: floor };
  const feet = landAnchors(chf, [anchor]);
  // The player's feet and every enemy's anchor all count, so enemies in a segmented level get a mesh.
  const landed = [...(feet.length ? feet : [regionAnchor(anchor)]), ...landAnchors(chf, anchors ?? [])];
  buildRegions(chf, { anchor: regionAnchor(anchor), anchors: landed });
  buildContours(chf);
  buildPolyMesh(chf);
  buildPolyMeshDetail(chf, cols);
  const ms = Math.round((globalThis.performance ?? Date).now() - t0);
  return { chf, cols, agent: ag, stats: { tris: Math.floor(indices.length / 3), boxes: cols.length, cs: ag.cs, cells, polys: chf.mesh?.polys?.length ?? 0, ms } };
}

/** @returns {{ chf, cols, agent, stats }} */
export function bakeNavFromCollider(collider, { anchor, anchors = null, agent = SOUP_AGENT, buckets = null, exclude = null } = {}) {
  if (!anchor) throw new Error('bakeNavFromCollider: an anchor is required - the navmesh serves the component the agents live in');
  const input = navInputFromCollider(collider, { buckets, exclude });
  if (!input.tris) return null;
  return bakeSoup(input.positions, input.indices, { floor: input.minY - 10, anchor, anchors, agent });
}

export function navPath(bake, from, to, opts) {
  return bake && bake.chf ? findPath(bake.chf, from, to, opts) : null;
}
