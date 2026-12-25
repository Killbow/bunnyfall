// @ts-check
// BUNNYFALL: the built details of a Duty Finder hall, by its duty's look (dutyLooks.js): wall ribs and ceiling beams,
// timber frames, tomb slabs and carved keystones, sarcophagi, hung heraldry. Pure: boxes and wall panels in world
// metres, drawn by dutyHallModel.js with the hall's walls. Notes: docs/notes/duty-finder.md.
import { dutyLook, TOMB_SIZE } from './dutyLooks.js';
import { floorAt, insetAt, frameOf, hallOpening, tombSpots, pitParts } from './dutyHall.js';

/**
 * @typedef {import('./dutyLooks.js').LookMat} LookMat
 * @typedef {{ mat: LookMat, lo: number[], hi: number[], skip: string[], lid?: LookMat }} DressBox
 * @typedef {{ mat: LookMat, p: number[][], n: number[] }} DressPanel  one copy of a picture: bottom left, bottom right, top right, top left as seen
 */

const RIB_W = 0.6, RIB_D = 0.35, BEAM_H = 0.5, POST_W = 0.36, LINTEL_H = 0.35, GAP = 0.03;

/** A picture on a wall, centred at [x, z], seen by someone looking along `look` into the wall. */
function panel(/** @type {LookMat} */ mat, /** @type {number[]} */ c, /** @type {number[]} */ look, /** @type {number} */ w, /** @type {number} */ y0, /** @type {number} */ y1) {
  const x = c[0] - look[0] * GAP, z = c[1] - look[1] * GAP, r = [-look[1] * w / 2, look[0] * w / 2];
  return { mat, p: [[x - r[0], y0, z - r[1]], [x + r[0], y0, z + r[1]], [x + r[0], y1, z + r[1]], [x - r[0], y1, z - r[1]]], n: [-look[0], 0, -look[1]] };
}

/** Every built detail of a duty's hall. @param {string} key @param {import('./dutyHall.js').HallSpace[]} spaces */
export function hallDress(key, spaces) {
  const look = /** @type {any} */ (dutyLook(key));
  /** @type {DressBox[]} */ const boxes = [];
  /** @type {DressPanel[]} */ const panels = [];
  let n = 0;
  spaces.forEach((s, i) => {
    const f = frameOf(s), ax = s.axis === 'x';
    const P = (/** @type {number} */ u, /** @type {number} */ v) => f.at(u, v);
    const fl = (/** @type {number} */ u, /** @type {number} */ v) => { const [x, z] = P(u, v); return floorAt(s, x, z); };
    const ce = (/** @type {number} */ u, /** @type {number} */ v) => fl(u, v) + s.h;
    // A box from (u0, v0) to (u1, v1) in the frame; `walls` names the faces that touch the side walls, left out.
    const box = (/** @type {LookMat} */ mat, /** @type {number} */ u0, /** @type {number} */ u1, /** @type {number} */ v0, /** @type {number} */ v1, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {string[]} */ skip) => {
      const [ax0, az0] = P(u0, v0), [ax1, az1] = P(u1, v1);
      const name = (/** @type {string} */ k) => (k === 'v0' ? (ax ? 'nz' : 'nx') : k === 'v1' ? (ax ? 'pz' : 'px') : k);
      boxes.push({ mat, lo: [Math.min(ax0, ax1), y0, Math.min(az0, az1)], hi: [Math.max(ax0, ax1), y1, Math.max(az0, az1)], skip: skip.map(name) });
    };
    const vhat = ax ? [0, 1] : [1, 0];
    const sidePanel = (/** @type {LookMat} */ mat, /** @type {number} */ u, /** @type {number} */ side, /** @type {number} */ w, /** @type {number} */ y0, /** @type {number} */ y1) =>
      panels.push(panel(mat, P(u, side > 0 ? f.v0 : f.v1), [-side * vhat[0], -side * vhat[1]], w, y0, y1));
    if (s.kind === 'corridor') {
      if (look.frames) {
        // Timber frames: two posts and a lintel every four metres.
        for (let u = f.u0 + 2; u < f.u1 - 1; u += 4) {
          const y = fl(u, (f.v0 + f.v1) / 2), top = y + s.h;
          box(look.mat.rib, u - POST_W / 2, u + POST_W / 2, f.v0, f.v0 + POST_W, y, top, ['top', 'bottom', 'v0']);
          box(look.mat.rib, u - POST_W / 2, u + POST_W / 2, f.v1 - POST_W, f.v1, y, top, ['top', 'bottom', 'v1']);
          box(look.mat.rib, u - POST_W / 2, u + POST_W / 2, f.v0 + POST_W, f.v1 - POST_W, top - LINTEL_H, top, ['top', 'v0', 'v1']);
        }
      }
      if (look.loculi) {
        // Tomb slabs set into both walls, one every 3.2 metres.
        for (let u = f.u0 + 1.6; u < f.u1 - 0.8; u += 3.2) {
          const y = fl(u, (f.v0 + f.v1) / 2) + 0.95;
          sidePanel(look.loculi[n++ % look.loculi.length], u, 1, 1.1, y, y + 1.1);
          sidePanel(look.loculi[n++ % look.loculi.length], u, -1, 1.1, y, y + 1.1);
        }
      }
      return;
    }
    const y = s.y0;
    // Rooms and arenas: ribs up the side walls, beams across the ceiling.
    if (s.id !== 'start' && look.ribEvery) {
      for (let u = f.u0 + look.ribEvery; u < f.u1 - 1; u += look.ribEvery) {
        if (insetAt(s, u - RIB_W) > 0 || insetAt(s, u + RIB_W) > 0) continue;
        box(look.mat.rib, u - RIB_W / 2, u + RIB_W / 2, f.v0, f.v0 + RIB_D, y, y + s.h, ['top', 'bottom', 'v0']);
        box(look.mat.rib, u - RIB_W / 2, u + RIB_W / 2, f.v1 - RIB_D, f.v1, y, y + s.h, ['top', 'bottom', 'v1']);
        if (look.beams) box(look.mat.rib, u - RIB_W / 2, u + RIB_W / 2, f.v0 + RIB_D, f.v1 - RIB_D, y + s.h - BEAM_H, y + s.h, ['top', 'v0', 'v1']);
      }
    }
    // The middles between ribs, on the straight part of the side walls.
    const every = look.ribEvery || 4, bays = [];
    for (let u = f.u0 + every / 2; u < f.u1 - 1; u += every) if (insetAt(s, u - 1.4) === 0 && insetAt(s, u + 1.4) === 0) bays.push(u);
    if (look.loculi && s.kind === 'room' && s.id !== 'start') {
      for (const u of bays) for (const h of [1.3, 2.7]) {
        if (h + 1.1 > s.h - 0.6) continue;
        sidePanel(look.loculi[n++ % look.loculi.length], u, 1, 1.1, y + h, y + h + 1.1);
        sidePanel(look.loculi[n++ % look.loculi.length], u, -1, 1.1, y + h, y + h + 1.1);
      }
    }
    if (look.banners?.[0] && !('archive' in look.banners[0]) && s.id !== 'start') {
      // Heraldry in every other bay, high on the wall.
      bays.forEach((u, k) => {
        if (k % 2) return;
        const y0 = y + 2.2, y1 = Math.min(y0 + 2.4, y + s.h - 0.6);
        sidePanel(look.banners[n++ % look.banners.length], u, 1, y1 - y0, y0, y1);
        sidePanel(look.banners[n++ % look.banners.length], u, -1, y1 - y0, y0, y1);
      });
    }
    if (look.keystones) {
      // A carved stone over each doorway, on this space's side of the wall.
      const prev = spaces[i - 1], next = spaces[i + 1];
      for (const [o, into] of /** @type {Array<[any, number]>} */ ([[prev && hallOpening(prev, s), -1], [next && hallOpening(s, next), 1]])) {
        if (!o || o.y + o.h + 1.5 > y + s.h) continue;
        const m = (o.lo + o.hi) / 2, c = o.axis === 'x' ? [o.at, m] : [m, o.at], lookDir = o.axis === 'x' ? [into * o.dir, 0] : [0, into * o.dir];
        const y0 = o.y + o.h + 0.2;
        panels.push(panel(look.keystones[n++ % look.keystones.length], c, lookDir, 1.2, y0, y0 + 1.25));
      }
    }
    for (const [x, z] of tombSpots(look, s)) {
      // In a flooded hall the sarcophagi stand on the drowned floor.
      const [l, w, h] = TOMB_SIZE, hx = ax ? l / 2 : w / 2, hz = ax ? w / 2 : l / 2, base = s.pit?.kind === 'water' ? y - (s.pit.depth ?? 0) : y;
      boxes.push({ mat: look.tombs.side, lid: look.tombs.lid[n++ % look.tombs.lid.length], lo: [x - hx, base, z - hz], hi: [x + hx, base + h, z + hz], skip: ['bottom'] });
    }
    if (s.gallery) {
      // A walk round the side walls: a ledge with a rail, held up by posts.
      const g = s.gallery, a = f.u0 + Math.max(s.chamfer, 0.5), b = f.u1 - Math.max(s.chamfer, 0.5);
      for (const [vw, sg] of /** @type {Array<[number, number]>} */ ([[f.v0, 1], [f.v1, -1]])) {
        const vIn = vw + sg * g.depth, lo = Math.min(vw, vIn), hi = Math.max(vw, vIn), wall = sg > 0 ? 'v0' : 'v1';
        box(look.mat.rib, a, b, lo, hi, y + g.y, y + g.y + 0.4, [wall]);
        if (g.rail) box(look.mat.rib, a, b, Math.min(vIn, vIn - sg * 0.15), Math.max(vIn, vIn - sg * 0.15), y + g.y + 0.4, y + g.y + 1.3, []);
        for (let u = a + 1.5; u < b - 1; u += 6) if (Math.abs(u - (f.u0 + f.u1) / 2) > 3.2) box(look.mat.rib, u - 0.2, u + 0.2, Math.min(vIn - sg * 0.5, vIn - sg * 0.1), Math.max(vIn - sg * 0.5, vIn - sg * 0.1), y, y + g.y, ['top']);
      }
    }
    if (s.pit?.kind === 'lava') {
      // Two steps out of the lava at each end of each trench.
      const parts = /** @type {any} */ (pitParts(s)), bot = y - (s.pit.depth ?? 0.9);
      for (const [u0, u1, v0, v1] of parts.sunk) {
        box(look.mat.pillar, u0, u0 + 1.2, v0, v1, bot, bot + 0.45, ['bottom']);
        box(look.mat.pillar, u1 - 1.2, u1, v0, v1, bot, bot + 0.45, ['bottom']);
      }
    }
    void ce;
  });
  return { boxes, panels };
}
