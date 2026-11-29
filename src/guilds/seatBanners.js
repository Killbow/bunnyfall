// @ts-check
import { BANNER_W_M, BANNERS_MAX } from '../render/bannerPass.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { hallBannerAnchors, bannerKeyOf, BANNER_REFRESH_MS } from './hallBanners.js';
import { SEAT_BANNERS_MAX, seatBannerOf, festivalRules } from '../net/townSeatLaw.js';

export const GATE_BANNER_DROP_M = 0.6;
export const BOARD_PENNANT_RISE_M = 3.2;
export const SEAT_BANNER_OUT_M = 0.2;

export function palaceKeysOf(blocks, makeKey) {
  const out = [];
  for (const b of blocks ?? []) {
    const list = b?.dfBlock?.rmbBlock?.fldHeader?.buildingDataList ?? [];
    const count = Math.min(list.length, b?.dfBlock?.rmbBlock?.subRecords?.length ?? list.length);
    for (let i = 0; i < count; i++) if (list[i]?.buildingType === BUILDING_TYPES.Palace) out.push(makeKey(b.x ?? 0, b.y ?? 0, i));
  }
  return out;
}

function groundAxes(m) {
  const xl = Math.hypot(m[0], m[2]), zl = Math.hypot(m[8], m[10]);
  if (!(xl > 1e-6) || !(zl > 1e-6)) return null;
  return { rx: m[0] / xl, rz: m[2] / xl, fx: m[8] / zl, fz: m[10] / zl };
}
const halfAlong = (box, dx, dz) => (Math.abs(dx) * (box[3] - box[0]) + Math.abs(dz) * (box[5] - box[2])) / 2;

export function gateBannerAnchor(gate, centre) {
  const ax = groundAxes(gate?.local ?? []);
  const box = gate?.box;
  if (!ax || !Array.isArray(box) || box.length < 6) return null;
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  let ox = ax.fx, oz = ax.fz;
  if ((centre[0] - cx) * ox + (centre[1] - cz) * oz < 0) { ox = 0 - ox; oz = 0 - oz; }
  const rx = 0 - oz, rz = ox + 0;
  const side = Math.max(0, halfAlong(box, rx, rz) - BANNER_W_M / 2);
  const out = halfAlong(box, ox, oz) + SEAT_BANNER_OUT_M;
  return { top: [cx + rx * side + ox * out, box[4] - GATE_BANNER_DROP_M, cz + rz * side + oz * out], right: [rx, 0, rz], out: [ox, 0, oz] };
}

export function boardPennantAnchor(board) {
  const ax = groundAxes(board?.local ?? []);
  const box = board?.box;
  if (!ax || !Array.isArray(box) || box.length < 6) return null;
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  return { top: [cx, box[4] + BOARD_PENNANT_RISE_M, cz], right: [ax.rx, 0, ax.rz], out: [ax.fx, 0, ax.fz] };
}

export function townCentreOf(frames) {
  let x = 0, z = 0, n = 0;
  for (const f of frames?.values?.() ?? []) if (Array.isArray(f?.at)) { x += f.at[0]; z += f.at[2]; n++; }
  return n ? [x / n, z / n] : [0, 0];
}

// Anchors in order, at most SEAT_BANNERS_MAX: palace door pairs, the castle entrance pair, city gates, then rumor
// boards.
export function seatBannerAnchors({ frames = null, palaceKeys = [], castle = null, gates = [], boards = [], bounty = new Set(), centre = [0, 0] } = {}) {
  const out = [];
  const add = (a) => { if (a && out.length < SEAT_BANNERS_MAX) out.push(a); };
  const pair = (frame) => { const two = hallBannerAnchors(frame); if (two && out.length + 2 <= SEAT_BANNERS_MAX) two.forEach(add); };
  for (const k of palaceKeys) pair(frames?.get?.(k));
  pair(castle);
  for (const g of gates) add(gateBannerAnchor(g, centre));
  boards.forEach((b, i) => { if (!bounty.has(i)) add(boardPennantAnchor(b)); });
  return out;
}

export function createSeatBanners({ built, seatAt, translation, eye = () => null, now = () => Date.now(), version = () => 0 }) {
  /** @type {{px: number, py: number, a: any, key: string, heraldry: any, phase: number}[]} */
  let held = [];
  let at = -Infinity;
  let seen = -1;
  // The returned list is reused: one banner object per anchor, refilled in place each frame because the pixel
  // position moves with the floating origin.
  /** @type {any[]} */
  let outs = [];
  /** @type {any[]} */
  const nearest = [];
  let eyeAt = null;
  const byEye = (x, y) => Math.hypot(x.top[0] - eyeAt[0], x.top[2] - eyeAt[2]) - Math.hypot(y.top[0] - eyeAt[0], y.top[2] - eyeAt[2]);
  function read() {
    const out = [];
    for (const [, p] of built?.() ?? []) {
      if (!p?.homeTown || !p.seatAnchors?.length) continue;
      const seat = seatAt(p.homeTown);
      const h = seat ? seatBannerOf(seat) : null;
      if (!h) continue;
      p.seatAnchors.forEach((a, i) => out.push({ px: p.px, py: p.py, a, key: bannerKeyOf(h), heraldry: h, phase: ((p.homeTown % 11) * 0.9) + i * 1.7 }));
      if (festivalRules(seat)) (p.festivalAnchors ?? []).forEach((a, i) => out.push({ px: p.px, py: p.py, a, key: bannerKeyOf(h), heraldry: h, phase: ((p.homeTown % 11) * 0.9) + (p.seatAnchors.length + i) * 1.7 }));
    }
    held = out;
    outs = held.map((b) => ({ key: b.key, heraldry: b.heraldry, phase: b.phase, top: [0, 0, 0], right: b.a.right, out: b.a.out }));
  }
  return {
    list() {
      const v = version();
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
