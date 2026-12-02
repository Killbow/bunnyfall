// @ts-check
// The World Map's camera: an orbit over a target on the ground. World axes: x east, y up, z south (map y), one unit
// per map pixel. Plain right-handed GL matrices, column-major; nothing here touches the game renderer's frame.

export const FOV = 38 * Math.PI / 180;
export const PITCH_MIN = 25 * Math.PI / 180, PITCH_MAX = 80 * Math.PI / 180, PITCH_FLAT = 89.4 * Math.PI / 180;
export const DIST_MIN = 22;

/** @typedef {{ tx: number, tz: number, dist: number, yaw: number, pitch: number }} Cam */
/** @returns {Cam} */
export const createCamera = () => ({ tx: 0, tz: 0, dist: 900, yaw: 0, pitch: 48 * Math.PI / 180 });

/** @param {Cam} c @returns {number[]} */
export function eyeOf(c) {
  const hd = c.dist * Math.cos(c.pitch);
  return [c.tx + Math.sin(c.yaw) * hd, c.dist * Math.sin(c.pitch), c.tz + Math.cos(c.yaw) * hd];
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Forward, right and up of the camera. @param {Cam} c */
export function basisOf(c) {
  const f = norm(sub([c.tx, 0, c.tz], eyeOf(c))), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return { f, r, u };
}

/** @param {Cam} c @param {number} aspect @returns {Float32Array} projection times view */
export function viewProj(c, aspect, near = 1, far = 8000) {
  const e = eyeOf(c), { f, r, u } = basisOf(c);
  const v = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1];
  const k = 1 / Math.tan(FOV / 2), nf = 1 / (near - far);
  const p = [k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  const m = new Float32Array(16);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
    let s = 0; for (let k2 = 0; k2 < 4; k2++) s += p[k2 * 4 + row] * v[col * 4 + k2]; m[col * 4 + row] = s;
  }
  return m;
}

/** Screen point of a world point: [x, y, ndcDepth]; depth outside -1..1 (or w <= 0) is off the view. @param {Float32Array} m */
export function projectPoint(m, x, y, z, w, h) {
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const cz = m[2] * x + m[6] * y + m[10] * z + m[14], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw <= 1e-6) return [NaN, NaN, 2];
  return [(cx / cw + 1) / 2 * w, (1 - cy / cw) / 2 * h, cz / cw];
}

/** The ground point (on the plane y = y0) under a screen point, or null. @param {Cam} c */
export function rayGround(c, aspect, sx, sy, w, h, y0 = 0) {
  const e = eyeOf(c), { f, r, u } = basisOf(c), k = Math.tan(FOV / 2);
  const nx = sx / w * 2 - 1, ny = 1 - sy / h * 2;
  const d = [f[0] + r[0] * nx * k * aspect + u[0] * ny * k, f[1] + r[1] * nx * k * aspect + u[1] * ny * k, f[2] + r[2] * nx * k * aspect + u[2] * ny * k];
  if (d[1] > -1e-6) return null;
  const s = (y0 - e[1]) / d[1];
  return [e[0] + d[0] * s, e[2] + d[2] * s];
}

/** Moves the target so the ground follows a drag of (dx, dy) pixels. @param {Cam} c */
export function panBy(c, dx, dy, viewH) {
  const k = 2 * c.dist * Math.tan(FOV / 2) / Math.max(1, viewH), fy = 1 / Math.max(0.45, Math.sin(c.pitch));
  const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  c.tx += -rx * dx * k + fx * dy * k * fy; c.tz += -rz * dx * k + fz * dy * k * fy;
}

/** Zooms by `factor`, keeping the ground point under (sx, sy) fixed. @param {Cam} c */
export function zoomAt(c, factor, sx, sy, w, h, min = DIST_MIN, max = 4000) {
  const aspect = w / Math.max(1, h), before = rayGround(c, aspect, sx, sy, w, h);
  c.dist = Math.max(min, Math.min(max, c.dist * factor));
  const after = rayGround(c, aspect, sx, sy, w, h);
  if (before && after) { c.tx += before[0] - after[0]; c.tz += before[1] - after[1]; }
}

/** The distance that fits a span top-down. */
export function fitDist(spanX, spanZ, aspect) {
  const vh = 2 * Math.tan(FOV / 2);
  return Math.max(spanZ / vh, spanX / (vh * Math.max(0.1, aspect)));
}

/** Keeps the target on the map. @param {Cam} c */
export function clampTarget(c, spanX, spanZ) { c.tx = Math.max(-spanX / 2, Math.min(spanX / 2, c.tx)); c.tz = Math.max(-spanZ / 2, Math.min(spanZ / 2, c.tz)); }
