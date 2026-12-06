// @ts-check
// GRAND CITIES, Part 1: what the tower law (towerLaw.js) needs to know of a building beyond its box and footprint.
// The roof's height over a point: a tower that rises through a roof needs the roof where it stands, not the box's
// top (a palace's box top is its tallest spire, a temple's its belfry); the probe keeps each building's faces in
// the town's frame and casts a ray straight down through them. And its walls' picture: the classic texture that
// covers the most of its upright faces, with the metres one repeat of it spans there, so a tower can be dressed in
// the very stone of the building it grows from.

/**
 * @typedef {{ archive: number, record: number, tileU: number, tileV: number, up?: number }} WallPicture `tileU`, `tileV`:
 *   metres one repeat spans, across and up (for a roof, across and up the slope); `up` +1 when v grows upward, else -1
 */

/** A probe over many buildings: `add` their placed meshes, then `at(key, x, z)` and `wallOf(key)`. */
export function buildingProbe() {
  /** @type {Map<number, number[]>} triangles flat, [x0,y0,z0, x1,y1,z1, x2,y2,z2] each */
  const faces = new Map();
  /** @type {Map<number, Map<string, { area: number, u: number, v: number, up: number }>>} upright faces by picture: area, area-weighted metres per u and per v, which way v runs */
  const walls = new Map();
  /** @type {Map<number, Map<string, { area: number, u: number, v: number, up: number }>>} sloped faces facing up (roofs), the same tally */
  const roofs = new Map();
  /** @param {Map<number, Map<string, any>>} from @param {number} key @returns {WallPicture|null} */
  const most = (from, key) => {
    let best = null, area = 0;
    for (const [pic, t] of from.get(key) ?? []) if (t.area > area) { area = t.area; best = [pic, t]; }
    if (!best) return null;
    const [archive, record] = best[0].split(':').map(Number);
    return { archive, record, tileU: best[1].u / area, tileV: best[1].v / area, up: best[1].up >= 0 ? 1 : -1 };
  };
  return {
    /**
     * Adds a placed mesh's faces to a building.
     * @param {number} key the building's key
     * @param {{ positions: ArrayLike<number>, indices: ArrayLike<number>, uvs?: ArrayLike<number>,
     *   subMeshes?: { textureArchive: number, textureRecord: number, startIndex: number, primitiveCount: number }[] }} mesh
     * @param {ArrayLike<number>} M column-major 4x4, model to town frame
     */
    add(key, mesh, M) {
      const P = mesh.positions, I = mesh.indices, UV = mesh.uvs;
      let list = faces.get(key);
      if (!list) faces.set(key, (list = []));
      let tally = walls.get(key), roofTally = roofs.get(key);
      if (!tally) walls.set(key, (tally = new Map()));
      if (!roofTally) roofs.set(key, (roofTally = new Map()));
      const world = (i) => { const k = i * 3, x = P[k], y = P[k + 1], z = P[k + 2]; return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; };
      for (const sm of mesh.subMeshes ?? [{ textureArchive: -1, textureRecord: -1, startIndex: 0, primitiveCount: I.length / 3 }]) {
        const pic = `${sm.textureArchive}:${sm.textureRecord}`;
        for (let q = sm.startIndex; q < sm.startIndex + sm.primitiveCount * 3; q += 3) {
          const a = world(I[q]), b = world(I[q + 1]), c = world(I[q + 2]);
          list.push(...a, ...b, ...c);
          if (!UV || sm.textureArchive < 0) continue;
          const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], area2 = Math.hypot(...n);
          if (area2 < 1e-6) continue;
          // Upright faces are walls; faces sloped up between 17 and 76 degrees from flat are roofs.
          const ny = Math.abs(n[1]) / area2, into = ny <= 0.3 ? tally : ny >= 0.25 && ny <= 0.96 ? roofTally : null;
          if (!into) continue;
          // Metres per repeat across and up: the world's change along u and along v, [e1 e2] = [dP/du dP/dv] [uv1 uv2].
          const du1 = UV[I[q + 1] * 2] - UV[I[q] * 2], dv1 = UV[I[q + 1] * 2 + 1] - UV[I[q] * 2 + 1];
          const du2 = UV[I[q + 2] * 2] - UV[I[q] * 2], dv2 = UV[I[q + 2] * 2 + 1] - UV[I[q] * 2 + 1], det = du1 * dv2 - du2 * dv1;
          if (Math.abs(det) < 1e-9) continue;
          const pu = e1.map((x, i) => (x * dv2 - e2[i] * dv1) / det), pv = e1.map((x, i) => (e2[i] * du1 - x * du2) / det);
          let t = into.get(pic);
          if (!t) into.set(pic, (t = { area: 0, u: 0, v: 0, up: 0 }));
          t.area += area2 / 2; t.u += (Math.hypot(...pu) * area2) / 2; t.v += (Math.hypot(...pv) * area2) / 2; t.up += Math.sign(pv[1]) * area2;
        }
      }
    },
    /**
     * The picture on most of a building's upright faces, and the metres one repeat of it spans there.
     * @param {number} key @returns {WallPicture|null}
     */
    wallOf: (key) => most(walls, key),
    /** The picture on most of a building's roof (sloped faces), and the metres one repeat spans across and up the slope. @param {number} key */
    roofOf: (key) => most(roofs, key),
    /** The highest face of a building over (x, z), or null when none covers it. @param {number} key @param {number} x @param {number} z */
    at(key, x, z) {
      const t = faces.get(key);
      if (!t) return null;
      let best = -Infinity;
      for (let i = 0; i < t.length; i += 9) {
        const ax = t[i], az = t[i + 2], bx = t[i + 3], bz = t[i + 5], cx = t[i + 6], cz = t[i + 8];
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-9) continue;   // a wall, seen edge-on from above
        const w0 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const y = w0 * t[i + 1] + w1 * t[i + 4] + w2 * t[i + 7];
        if (y > best) best = y;
      }
      return best === -Infinity ? null : best;
    },
  };
}
