// @ts-check
// Hangs two banners, one each side of a hall's door, when the guild has chosen heraldry and the door was measured.
import { heraldryKey } from '../net/heraldryLaw.js';
import { BANNER_W_M, BANNER_H_M, BANNERS_MAX } from '../render/bannerPass.js';
import { doorFaceSign } from '../worldEvents/siegeField.js';
import { rayTriangle } from '../maps/automapPick.js';

export const BANNER_TOP_M = 3.5;
export const BANNER_SIDE_GAP_M = 0.35;
export const BANNER_OUT_M = 0.15;
export const BANNER_REFRESH_MS = 1000;

export function doorCornersOf(door, matrix) {
  const v0 = door?.vert0, v2 = door?.vert2;
  if (!v0 || !v2 || !matrix) return null;
  const m = matrix;
  const at = (v) => [m[0] * v.x + m[4] * v.y + m[8] * v.z + m[12], m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13], m[2] * v.x + m[6] * v.y + m[10] * v.z + m[14]];
  const a = at(v0), b = at(v2);
  return [...a, ...b].every(Number.isFinite) ? { a, b } : null;
}

export function doorNormalOf(door, matrix) {
  const n = door?.normal;
  if (!n || !matrix) return null;
  const m = matrix;
  const v = [m[0] * n.x + m[4] * n.y + m[8] * n.z, m[1] * n.x + m[5] * n.y + m[9] * n.z, m[2] * n.x + m[6] * n.y + m[10] * n.z];
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-9 ? v.map((c) => c / l) : null;
}

export const BANNER_WALL_PAD_M = 0.05;

export const BANNER_WALL_BEHIND_M = 1.2;
const WALL_RAY_FRONT_M = 0.3;
const WALLED = new WeakMap();

/**
 * @param {any[]} parts
 * @param {number[]} p
 * @param {number[]} out
 */
export function wallBehind(parts, p, out) {
  const o = [p[0] + out[0] * WALL_RAY_FRONT_M, p[1], p[2] + out[1] * WALL_RAY_FRONT_M], d = [-out[0], 0, -out[1]];
  const reach = WALL_RAY_FRONT_M + BANNER_WALL_BEHIND_M;
  for (const [cpu, m] of parts ?? []) {
    const P = cpu?.positions, I = cpu?.indices;
    if (!P || !I || !m) continue;
    const x = (i) => m[0] * P[i] + m[4] * P[i + 1] + m[8] * P[i + 2] + m[12];
    const y = (i) => m[1] * P[i] + m[5] * P[i + 1] + m[9] * P[i + 2] + m[13];
    const z = (i) => m[2] * P[i] + m[6] * P[i + 1] + m[10] * P[i + 2] + m[14];
    for (let t = 0; t + 2 < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const hit = rayTriangle(o, d, x(a), y(a), z(a), x(b), y(b), z(b), x(c), y(c), z(c));
      if (hit != null && hit <= reach) return true;
    }
  }
  return false;
}

// A cloth hangs on its wall or not at all: one whose end falls past the building's box, or with no building face
// behind both ends, is not hung.
export function hallBannerAnchors(frame) {
  const d = frame?.door;
  const box = frame?.box;
  if (!d || !Array.isArray(box) || box.length < 6) return null;
  let rx = d.b[0] - d.a[0], rz = d.b[2] - d.a[2];
  const w = Math.hypot(rx, rz);
  if (!(w >= 0.3)) return null;
  rx /= w; rz /= w;
  const cx = (d.a[0] + d.b[0]) / 2, cz = (d.a[2] + d.b[2]) / 2;
  const foot = Math.min(d.a[1], d.b[1]);
  const [ox, oz] = doorFaceSign(-rz, rx, cx, cz, box, frame.normal);
  // The cloth width runs from its face, never from the order of the door record vertices: under the mirrored
  // projection one order drew the device mirror-imaged.
  rx = 0 - oz; rz = ox + 0;
  const side = w / 2 + BANNER_SIDE_GAP_M + BANNER_W_M / 2;
  const onWall = (x, z) => x >= box[0] - BANNER_WALL_PAD_M && x <= box[3] + BANNER_WALL_PAD_M && z >= box[2] - BANNER_WALL_PAD_M && z <= box[5] + BANNER_WALL_PAD_M;
  const parts = Array.isArray(frame.parts) && frame.parts.length ? frame.parts : null;
  const walled = (s) => {
    if (!parts) return true;
    let memo = WALLED.get(frame);
    if (!memo) WALLED.set(frame, memo = new Map());
    if (!memo.has(s)) {
      const bottom = foot + BANNER_TOP_M - BANNER_H_M;
      memo.set(s, [-1, 1].every((e) => [bottom + 0.1, bottom + BANNER_H_M / 2].every((y) =>
        wallBehind(parts, [cx + rx * (side * s + e * BANNER_W_M / 2), y, cz + rz * (side * s + e * BANNER_W_M / 2)], [ox, oz]))));
    }
    return memo.get(s);
  };
  return [-1, 1].filter((s) => [-1, 1].every((e) => onWall(cx + rx * (side * s + e * BANNER_W_M / 2), cz + rz * (side * s + e * BANNER_W_M / 2))) && walled(s)).map((s) => ({
    top: [cx + rx * side * s + ox * BANNER_OUT_M, foot + BANNER_TOP_M, cz + rz * side * s + oz * BANNER_OUT_M],
    right: [rx, 0, rz], out: [ox, 0, oz],
  }));
}

// A divided or recolored banner keys by its whole arms; a plain banner keeps the old key, so cached textures keep
// their names.
export const bannerKeyOf = (h) => (h?.division || h?.charge ? heraldryKey(h) : `${h.field}|${h.border}|${h.device}`);

export function createHallBanners({ built, homes, translation, eye = () => null, now = () => Date.now() }) {
  /** @type {{px: number, py: number, a: any, key: string, heraldry: any, phase: number}[]} */
  let held = [];
  let at = -Infinity;
  let seen = -1;
  // The returned list and its banner objects are reused across frames and refilled in place; callers must not keep
  // them.
  /** @type {any[]} */
  let outs = [];
  /** @type {any[]} */
  const nearest = [];
  let eyeAt = null;
  const byEye = (x, y) => Math.hypot(x.top[0] - eyeAt[0], x.top[2] - eyeAt[2]) - Math.hypot(y.top[0] - eyeAt[0], y.top[2] - eyeAt[2]);
  function read() {
    const out = [];
    for (const [, p] of built?.() ?? []) {
      if (!p?.homeTown || !p.homeFrames) continue;
      for (const [bk, frame] of p.homeFrames) {
        const h = homes?.homeAt?.(p.homeTown, bk)?.hall?.heraldry ?? null;
        if (!h) continue;
        const anchors = hallBannerAnchors(frame);
        if (!anchors) continue;
        anchors.forEach((a, i) => out.push({ px: p.px, py: p.py, a, key: bannerKeyOf(h), heraldry: h, phase: (bk % 13) * 0.7 + i * 1.9 }));
      }
    }
    held = out;
    outs = held.map((b) => ({ key: b.key, heraldry: b.heraldry, phase: b.phase, top: [0, 0, 0], right: b.a.right, out: b.a.out }));
  }
  return {
    list() {
      const v = homes?.version?.() ?? 0;
      if (v !== seen || now() - at >= BANNER_REFRESH_MS) { read(); seen = v; at = now(); }
      if (!held.length) return outs;
      for (let i = 0; i < held.length; i++) {
        const b = held[i], t = translation(b.px, b.py), top = outs[i].top;
        top[0] = t[0] + b.a.top[0]; top[1] = t[1] + b.a.top[1]; top[2] = t[2] + b.a.top[2];
      }
      if (outs.length <= BANNERS_MAX) return outs;
      const e = eye();
      nearest.length = 0;
      for (const o of outs) nearest.push(o);
      if (e) { eyeAt = e; nearest.sort(byEye); }
      nearest.length = BANNERS_MAX;
      return nearest;
    },
  };
}
