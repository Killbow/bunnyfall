import { MARKER_NAMES } from '../maps/automapPick.js';
import { trs, multiply, quatToMat4 } from '../world/mat4.js';
import { USER_NOTE_MARKER_PREFIX } from '../maps/automap.js';

export const MARKER_TEX = Object.freeze({
  PLAYER: 'beaconPlayer',
  PIVOT: 'beaconPivot',
  ENTRANCE: 'beaconEntrance',
  NOTE: 'noteMarker',
  PORTAL_ENTRANCE: 'portalEntrance',
  PORTAL_EXIT: 'portalExit',
  CONNECTION: 'portalConnection',
});

export const BEACON_COLOURS = Object.freeze({
  player: Object.freeze([1.0, 0.0, 0.0, 0.5]),
  pivot: Object.freeze([0.0, 0.0, 1.0, 0.5]),
  entranceRay: Object.freeze([0.0, 1.0, 0.0, 0.75]),
  entranceCube: Object.freeze([0.0, 1.0, 0.0, 1.0]),
  note: Object.freeze([1.0, 0.55, 0.0, 1.0]),
  portalEntrance: Object.freeze([0.513, 0.4, 1.0, 1.0]),
  portalExit: Object.freeze([0.355, 0.279, 0.7, 1.0]),
  connection: Object.freeze([0.43, 0.34, 0.85, 1.0]),
});

export const MARKER_TEXELS = Object.freeze({
  [MARKER_TEX.PLAYER]: 0xff0000ff,
  [MARKER_TEX.PIVOT]: 0xffff0000,
  [MARKER_TEX.ENTRANCE]: 0xff00ff00,
  [MARKER_TEX.NOTE]: colour32(BEACON_COLOURS.note),
  [MARKER_TEX.PORTAL_ENTRANCE]: colour32(BEACON_COLOURS.portalEntrance),
  [MARKER_TEX.PORTAL_EXIT]: colour32(BEACON_COLOURS.portalExit),
  [MARKER_TEX.CONNECTION]: colour32(BEACON_COLOURS.connection),
});

export function colour32(c) {
  const b8 = (f) => Math.min(255, Math.max(0, Math.floor(f * 255)));
  return ((255 << 24) | (b8(c[2]) << 16) | (b8(c[1]) << 8) | b8(c[0])) >>> 0;
}

export const BEACON_SCALES = Object.freeze({
  player: Object.freeze([0.3, 50.0, 0.3]),
  pivot: Object.freeze([0.15, 50.2, 0.15]),
  rotateArrow: Object.freeze([0.15, 0.0005, 0.15]),
  entranceRay: Object.freeze([0.3, 50.0, 0.3]),
  entranceCube: Object.freeze([0.8, 0.8, 0.8]),
  note: Object.freeze([0.6, 0.6, 0.6]),
  portal: Object.freeze([2.0, 0.1, 1.0]),
});

export const PORTAL_MARKER_LOCAL_EULER = Object.freeze([0, 90, 90]);
export const PORTAL_PARENT_YAW_OFFSET = 90;

export const CONNECTION_RADIUS_SCALE = 0.2;

export const ROTATE_ARROW_LOCAL = Object.freeze([
  Object.freeze({ pos: Object.freeze([2.0, -0.02, -2.0]), yawDeg: 0 }),
  Object.freeze({ pos: Object.freeze([-2.0, -0.02, 2.0]), yawDeg: 180 }),
]);

export const RAY_PLAYER_POS_OFFSET = Object.freeze([0, 0, 0]);
export const RAY_ENTRANCE_POS_OFFSET = Object.freeze([0, 0, 0]);

export function buildCylinderModel(textureRecord, sides = 20) {
  const positions = [], normals = [], uvs = [], indices = [];
  const push = (x, y, z, nx, ny, nz) => {
    positions.push(x, y, z); normals.push(nx, ny, nz); uvs.push(0.5, 0.5);
    return positions.length / 3 - 1;
  };
  const bot = [], top = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5;
    bot.push(push(cx, -1, cz, Math.cos(a), 0, Math.sin(a)));
    top.push(push(cx, 1, cz, Math.cos(a), 0, Math.sin(a)));
  }
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    indices.push(bot[i], top[j], bot[j], bot[i], top[i], top[j]);
  }
  const capTop = [], capBot = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5;
    capTop.push(push(cx, 1, cz, 0, 1, 0));
    capBot.push(push(cx, -1, cz, 0, -1, 0));
  }
  for (let i = 1; i + 1 < sides; i++) {
    indices.push(capTop[0], capTop[i + 1], capTop[i]);
    indices.push(capBot[0], capBot[i], capBot[i + 1]);
  }
  return finish(positions, normals, uvs, indices, textureRecord);
}

export function buildCubeModel(textureRecord) {
  const positions = [], normals = [], uvs = [], indices = [];
  const faces = [
    [[1, 0, 0], [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]]],
    [[-1, 0, 0], [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]]],
    [[0, 1, 0], [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]]],
    [[0, -1, 0], [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]]],
    [[0, 0, 1], [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]]],
    [[0, 0, -1], [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]]],
  ];
  for (const [n, quad] of faces) {
    const base = positions.length / 3;
    for (const v of quad) { positions.push(v[0], v[1], v[2]); normals.push(n[0], n[1], n[2]); uvs.push(0.5, 0.5); }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return finish(positions, normals, uvs, indices, textureRecord);
}

export function buildCurvedArrowModel(textureRecord, segments = 12) {
  const positions = [], normals = [], uvs = [], indices = [];
  const R_OUT = 0.45, R_IN = 0.30;
  const A0 = 25 * Math.PI / 180, A1 = 145 * Math.PI / 180;
  const at = (r, a) => [Math.cos(a) * r, 0, Math.sin(a) * r];
  const ring = [];
  for (let i = 0; i <= segments; i++) {
    const a = A0 + (A1 - A0) * (i / segments);
    ring.push([at(R_IN, a), at(R_OUT, a)]);
  }
  const aHead = A1 + 22 * Math.PI / 180;
  const head = [at(R_IN - 0.09, A1), at(R_OUT + 0.09, A1), at((R_IN + R_OUT) / 2, aHead)];
  const tris = [];
  for (let i = 0; i < segments; i++) {
    const [i0, o0] = ring[i], [i1, o1] = ring[i + 1];
    tris.push([i0, o0, o1], [i0, o1, i1]);
  }
  tris.push(head);
  for (const [a, b, c] of tris) {
    const base = positions.length / 3;
    for (const v of [a, b, c]) { positions.push(v[0], v[1], v[2]); normals.push(0, 1, 0); uvs.push(0.5, 0.5); }
    for (const v of [a, c, b]) { positions.push(v[0], v[1], v[2]); normals.push(0, -1, 0); uvs.push(0.5, 0.5); }
    indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
  }
  return finish(positions, normals, uvs, indices, textureRecord);
}

export function buildDiamondModel(textureRecord) {
  const p0 = [+0.5, 0, -0.5], p1 = [-0.5, 0, -0.5], p2 = [-0.5, 0, +0.5], p3 = [+0.5, 0, +0.5];
  const s1 = [0, +1.0, 0], s2 = [0, -1.0, 0];
  const tris = [
    [p0, p1, s1], [p1, p2, s1], [p2, p3, s1], [p3, p0, s1],
    [p1, p0, s2], [p2, p1, s2], [p3, p2, s2], [p0, p3, s2],
  ];
  const positions = [], normals = [], uvs = [], indices = [];
  for (const [a, b, c] of tris) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uz * vy - uy * vz, ny = ux * vz - uz * vx, nz = uy * vx - ux * vy;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const base = positions.length / 3;
    for (const v of [a, b, c]) { positions.push(v[0], v[1], v[2]); normals.push(nx, ny, nz); uvs.push(0.5, 0.5); }
    indices.push(base, base + 1, base + 2);
  }
  return finish(positions, normals, uvs, indices, textureRecord);
}

function finish(positions, normals, uvs, indices, textureRecord) {
  const p = new Float32Array(positions);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
    if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
    if (p[i + 2] < z0) z0 = p[i + 2]; if (p[i + 2] > z1) z1 = p[i + 2];
  }
  return {
    positions: p,
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
    subMeshes: [{ textureArchive: 'amap', textureRecord, startIndex: 0, primitiveCount: indices.length / 3 }],
    bounds: { min: [x0, y0, z0], max: [x1, y1, z1] },
  };
}

let _models = null;
export function markerModels() {
  if (_models) return _models;
  _models = {
    cylinderPlayer: buildCylinderModel(MARKER_TEX.PLAYER),
    cylinderPivot: buildCylinderModel(MARKER_TEX.PIVOT),
    cylinderEntrance: buildCylinderModel(MARKER_TEX.ENTRANCE),
    cubeEntrance: buildCubeModel(MARKER_TEX.ENTRANCE),
    curvedArrow: buildCurvedArrowModel(MARKER_TEX.PIVOT),
    diamondNote: buildDiamondModel(MARKER_TEX.NOTE),
    cylinderPortalEntrance: buildCylinderModel(MARKER_TEX.PORTAL_ENTRANCE),
    cylinderPortalExit: buildCylinderModel(MARKER_TEX.PORTAL_EXIT),
    cylinderConnection: buildCylinderModel(MARKER_TEX.CONNECTION),
  };
  return _models;
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function fromToRotationUp(d) {
  const len = Math.hypot(d[0], d[1], d[2]);
  if (!(len > 0)) return [0, 0, 0, 1];
  const ax = d[2], ay = 0, az = -d[0];
  const w = len + d[1];
  const n = Math.hypot(ax, ay, az, w);
  if (!(n > 1e-9)) return [1, 0, 0, 0];
  return [ax / n, ay / n, az / n, w / n];
}

export function trsQuat(pos, quat, scale) {
  const r = quatToMat4(quat);
  const m = new Float32Array(16);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) m[col * 4 + row] = r[col * 4 + row] * scale[col];
  }
  m[12] = pos[0]; m[13] = pos[1]; m[14] = pos[2]; m[15] = 1;
  return m;
}

export function teleporterMarkerRows(key, conn) {
  if (!conn) return [];
  const M = markerModels();
  const child = trs(0, 0, 0, ...PORTAL_MARKER_LOCAL_EULER, ...BEACON_SCALES.portal);
  const yaw = (conn.entrance.yawDeg ?? 0) + PORTAL_PARENT_YAW_OFFSET;
  const row = (pos, model, portal) => ({
    name: MARKER_NAMES.PORTAL,
    portal,
    teleporterKey: key,
    model,
    matrix: multiply(trs(pos[0], pos[1], pos[2], 0, yaw, 0), child),
    bounds: M[model].bounds,
  });
  return [
    row(conn.entrance.pos, 'cylinderPortalEntrance', 'entrance'),
    row(conn.exit.pos, 'cylinderPortalExit', 'exit'),
  ];
}

export function teleporterConnectionTransform(conn) {
  if (!conn) return null;
  const a = conn.entrance.pos, b = conn.exit.pos;
  const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
  const half = Math.hypot(d[0], d[1], d[2]) * 0.5;
  return trsQuat(mid, fromToRotationUp(d), [CONNECTION_RADIUS_SCALE, half, CONNECTION_RADIUS_SCALE]);
}

export function userNoteMarkerRows(notes) {
  const M = markerModels();
  const out = [];
  for (const [id, marker] of notes ?? []) {
    const p = marker.position;
    out.push({
      name: `${USER_NOTE_MARKER_PREFIX}${id}`,
      id,
      note: marker.note ?? '',
      model: 'diamondNote',
      matrix: trs(p[0], p[1], p[2], 0, 0, 0, ...BEACON_SCALES.note),
      bounds: M.diamondNote.bounds,
    });
  }
  return out;
}

export function automapMarkerSet({
  playerPos = null, playerYawDeg = 0, pivotPos = null, cameraYawDeg = 0,
  entrancePos = null, entranceDiscovered = false, arrowBounds = null,
  notes = null, teleporters = null,
} = {}) {
  const M = markerModels();
  const out = [];
  if (playerPos) {
    out.push({
      name: MARKER_NAMES.PLAYER_ARROW,
      model: 'playerArrow',
      matrix: trs(playerPos[0], playerPos[1], playerPos[2], 0, playerYawDeg, 0),
      bounds: arrowBounds,
    });
    const p = add(playerPos, RAY_PLAYER_POS_OFFSET);
    out.push({
      name: MARKER_NAMES.PLAYER_BEACON,
      model: 'cylinderPlayer',
      matrix: trs(p[0], p[1], p[2], 0, 0, 0, ...BEACON_SCALES.player),
      bounds: M.cylinderPlayer.bounds,
    });
  }
  if (pivotPos) {
    const pivot = trs(pivotPos[0], pivotPos[1], pivotPos[2], 0, cameraYawDeg, 0, ...BEACON_SCALES.pivot);
    out.push({ name: MARKER_NAMES.PIVOT_BEACON, model: 'cylinderPivot', matrix: pivot, bounds: M.cylinderPivot.bounds });
    for (const a of ROTATE_ARROW_LOCAL) {
      const local = trs(a.pos[0], a.pos[1], a.pos[2], 0, a.yawDeg, 0, ...BEACON_SCALES.rotateArrow);
      out.push({
        name: MARKER_NAMES.ROTATE_ARROW,
        model: 'curvedArrow',
        matrix: multiply(pivot, local),
        bounds: M.curvedArrow.bounds,
      });
    }
  }
  if (entrancePos && entranceDiscovered) {
    const e = add(entrancePos, RAY_ENTRANCE_POS_OFFSET);
    out.push({
      name: MARKER_NAMES.ENTRANCE_RAY,
      model: 'cylinderEntrance',
      matrix: trs(e[0], e[1], e[2], 0, 0, 0, ...BEACON_SCALES.entranceRay),
      bounds: M.cylinderEntrance.bounds,
    });
    out.push({
      name: MARKER_NAMES.ENTRANCE_CUBE,
      model: 'cubeEntrance',
      matrix: trs(e[0], e[1], e[2], 0, 0, 0, ...BEACON_SCALES.entranceCube),
      bounds: M.cubeEntrance.bounds,
    });
  }
  out.push(...userNoteMarkerRows(notes));
  for (const [key, conn] of teleporters ?? []) out.push(...teleporterMarkerRows(key, conn));
  return out;
}
