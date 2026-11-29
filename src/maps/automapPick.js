import { rayAabb } from '../player/activate.js';
import { invert4 } from '../player/tapRay.js';

export const MARKER_NAMES = Object.freeze({
  PLAYER_ARROW: 'PlayerMarkerArrow',
  PLAYER_BEACON: 'BeaconPlayerPosition',
  PIVOT_BEACON: 'BeaconRotationPivotAxis',
  ROTATE_ARROW: 'CurvedArrow',
  ENTRANCE_RAY: 'BeaconEntrancePositionMarker',
  ENTRANCE_CUBE: 'CubeEntrancePositionMarker',
  PORTAL: 'PortalMarker',
  NOTE_PREFIX: 'UserNoteMarker_',
});

// Marker names are classic's object names, and the hover text dispatches on them as classic does.
export function hoverKeyForHit(hit) {
  if (!hit) return null;
  switch (hit.name) {
    case MARKER_NAMES.PLAYER_BEACON: return 'automapPlayerPositionBeacon';
    case MARKER_NAMES.PIVOT_BEACON:
    case MARKER_NAMES.ROTATE_ARROW: return 'automapRotationPivotAxis';
    case MARKER_NAMES.ENTRANCE_RAY: return 'automapEntranceExitPositionBeacon';
    case MARKER_NAMES.ENTRANCE_CUBE: return 'automapEntranceExit';
    case MARKER_NAMES.PLAYER_ARROW: return 'automapPlayerMarker';
    case MARKER_NAMES.PORTAL:
      return hit.portal === 'exit' ? 'automapTeleporterExit'
        : hit.portal === 'entrance' ? 'automapTeleporterEntrance'
          : null;
    default: return null;
  }
}

export const invertMat4 = (m) => invert4(m, new Float64Array(16));

export function transformPoint4(m, x, y, z) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  const iw = w === 0 ? 1 : 1 / w;
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) * iw,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) * iw,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) * iw,
  ];
}

export function transformBounds(bounds, m) {
  if (!bounds) return null;
  const { min, max } = bounds;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity;
  let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = transformPoint4(m,
      (i & 1) ? max[0] : min[0],
      (i & 2) ? max[1] : min[1],
      (i & 4) ? max[2] : min[2]);
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    if (p[2] < z0) z0 = p[2]; if (p[2] > z1) z1 = p[2];
  }
  return { min: [x0, y0, z0], max: [x1, y1, z1] };
}

// Double sided, because classic's mesh colliders are and inward-facing walls must stay pickable.
export function rayTriangle(o, d, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
  const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
  const px = d[1] * e2z - d[2] * e2y;
  const py = d[2] * e2x - d[0] * e2z;
  const pz = d[0] * e2y - d[1] * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (det > -1e-12 && det < 1e-12) return null;
  const inv = 1 / det;
  const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az;
  const u = (tx * px + ty * py + tz * pz) * inv;
  if (u < 0 || u > 1) return null;
  const qx = ty * e1z - tz * e1y;
  const qy = tz * e1x - tx * e1z;
  const qz = tx * e1y - ty * e1x;
  const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
  if (v < 0 || u + v > 1) return null;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-9 ? t : null;
}

export function panelRay(proj, view, panel, px, py) {
  const vp = mulMat4(proj, view);
  const inv = invertMat4(vp);
  if (!inv) return null;
  const ndcX = (px / panel.w) * 2 - 1;
  const ndcY = 1 - (py / panel.h) * 2;
  const near = transformPoint4(inv, ndcX, ndcY, -1);
  const far = transformPoint4(inv, ndcX, ndcY, 1);
  const dx = far[0] - near[0], dy = far[1] - near[1], dz = far[2] - near[2];
  const len = Math.hypot(dx, dy, dz);
  if (!(len > 0)) return null;
  return { origin: near, dir: [dx / len, dy / len, dz / len] };
}

export function projectToPanel(proj, view, panel, point) {
  const vp = mulMat4(proj, view);
  const w = vp[3] * point[0] + vp[7] * point[1] + vp[11] * point[2] + vp[15];
  if (w <= 0) return null;
  const p = transformPoint4(vp, point[0], point[1], point[2]);
  return [(p[0] * 0.5 + 0.5) * panel.w, (0.5 - p[1] * 0.5) * panel.h];
}

function mulMat4(a, b) {
  const out = new Float64Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

// Ties go to the marker, so a beacon sitting on a floor stays clickable.
const TIE = 1e-6;

export function pickAutomap({ ray, model, rec, markers = null, stats = null }) {
  if (!ray) return null;
  const { origin: o, dir: d } = ray;
  let best = null;

  for (const mk of markers ?? []) {
    const box = mk.aabb ?? transformBounds(mk.bounds, mk.matrix);
    if (!box) continue;
    const t = rayAabb(o, d, box);
    if (t === null) continue;
    if (best && t >= best.distance) continue;
    best = {
      kind: 'marker', name: mk.name, portal: mk.portal ?? null, id: mk.id ?? null,
      note: mk.note ?? null, teleporterKey: mk.teleporterKey ?? null,
      key: null, distance: t,
      point: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t],
      normal: aabbNormalAt(box, [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]),
    };
  }
  const markerDistance = best ? best.distance : Infinity;

  let geo = null;
  for (const row of model?.rows ?? []) {
    // Only revealed geometry is pickable, or hovering would name rooms the player has not seen.
    if (!rec?.revealed?.has(row.key)) continue;
    const box = rayAabb(o, d, row.aabb);
    if (box === null) continue;
    if (geo && box >= geo.distance) continue;
    const tri = triangleHit(o, d, row, geo ? geo.distance : Infinity, stats);
    if (tri) { geo = { ...tri, kind: 'geometry', name: null, key: row.key, row }; continue; }
    // A row with triangle data that all miss is a miss; only a row with no triangle data answers its box.
    if (row.positions && row.indices) continue;
    const p = [o[0] + d[0] * box, o[1] + d[1] * box, o[2] + d[2] * box];
    geo = { kind: 'geometry', name: null, key: row.key, row, distance: box, point: p, normal: aabbNormalAt(row.aabb, p) };
  }

  if (geo && geo.distance + TIE < markerDistance) return geo;
  return best ?? geo;
}

function triangleHit(o, d, row, limit, stats) {
  const pos = row.positions, idx = row.indices, m = row.matrix;
  if (!pos || !idx || !m) return null;
  // The ray is moved into the row's model space once, which leaves the ray parameter unchanged.
  const inv = invertMat4(m);
  if (!inv) return null;
  const lo = transformPoint4(inv, o[0], o[1], o[2]);
  const ld = [
    inv[0] * d[0] + inv[4] * d[1] + inv[8] * d[2],
    inv[1] * d[0] + inv[5] * d[1] + inv[9] * d[2],
    inv[2] * d[0] + inv[6] * d[1] + inv[10] * d[2],
  ];
  let bestT = limit;
  let bi = -1;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const t = rayTriangle(lo, ld,
      pos[a], pos[a + 1], pos[a + 2],
      pos[b], pos[b + 1], pos[b + 2],
      pos[c], pos[c + 1], pos[c + 2]);
    if (t !== null && t < bestT) { bestT = t; bi = i; }
  }
  if (stats) stats.triangleTests += idx.length / 3;
  if (bi < 0) return null;
  const a = idx[bi] * 3, b = idx[bi + 1] * 3, c = idx[bi + 2] * 3;
  const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
  const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const wx = m[0] * nx + m[4] * ny + m[8] * nz;
  const wy = m[1] * nx + m[5] * ny + m[9] * nz;
  const wz = m[2] * nx + m[6] * ny + m[10] * nz;
  const len = Math.hypot(wx, wy, wz) || 1;
  nx = wx / len; ny = wy / len; nz = wz / len;
  if (nx * d[0] + ny * d[1] + nz * d[2] > 0) { nx = -nx; ny = -ny; nz = -nz; }
  return {
    distance: bestT,
    point: [o[0] + d[0] * bestT, o[1] + d[1] * bestT, o[2] + d[2] * bestT],
    normal: [nx, ny, nz],
  };
}

function aabbNormalAt(box, p) {
  const { min, max } = box;
  let bestD = Infinity;
  let n = [0, 1, 0];
  const faces = [
    [Math.abs(p[0] - min[0]), [-1, 0, 0]], [Math.abs(p[0] - max[0]), [1, 0, 0]],
    [Math.abs(p[1] - min[1]), [0, -1, 0]], [Math.abs(p[1] - max[1]), [0, 1, 0]],
    [Math.abs(p[2] - min[2]), [0, 0, -1]], [Math.abs(p[2] - max[2]), [0, 0, 1]],
  ];
  for (const [dist, v] of faces) if (dist < bestD) { bestD = dist; n = v; }
  return n;
}

export function createAutomapPicker() {
  let cached = null;
  const stats = { picks: 0, triangleTests: 0 };
  return {
    stats,
    invalidate() { cached = null; },
    pick({ proj, view, panel, px, py, model, rec, markers, stamp = '' }) {
      // The cache key is the mouse position plus a stamp covering the camera and the revealed set.
      if (cached && cached.px === px && cached.py === py && cached.stamp === stamp) return cached.hit;
      stats.picks++;
      const ray = panelRay(proj, view, panel, px, py);
      const hit = pickAutomap({ ray, model, rec, markers, stats });
      cached = { px, py, stamp, hit };
      return hit;
    },
  };
}
