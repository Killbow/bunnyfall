// @ts-check
import { WAGON_ARCHIVE, TEX, WAGON_TILE, BANDS, wagonArt, CARAVAN_SIDE_WINDOW_U } from './wagonArt.js';
import { dfLook, lookSeed } from './dfLook.js';
import { paintedReplacement, studioLanded } from '../systems/studioArt/studioArt.js';
import { toColor32 } from '../formats/color32Order.js';
import { MeshBench, prism, box, planarUv, sub, add, dot } from './galleonMesh.js';
import { benchPart } from './galleonModel.js';
import { pointsOf, boxOfPoints } from './shipKit.js';
import { quatAngleAxis, quatRotate, quatMultiply } from './quat.js';
import { NORMAL_GROUND_OFFSET } from '../travel/horseCartLaw.js';
import { CARGO_DEFINITIONS } from '../travel/wagon41214.js';
import { WAGON_KINDS, activeWagonKind, activeWagonItem, hasWagonRoom } from '../travel/wagonKinds.js';
import { wagonLookOf } from '../travel/wagonLooks.js';
import { riddenHorseLook } from '../travel/horseCoats.js';
import { mwViewHorseRig } from '../player/mwView.js';
import { SEATED_HIP_HEIGHT } from '../player/seatPose.js';

export const WAGON_MODEL_URLS = Object.freeze({
  cart: new URL('../assets/wagons/cart.json', import.meta.url).href,
  openWagon: new URL('../assets/wagons/openWagon.json', import.meta.url).href,
  caravan: new URL('../assets/wagons/caravan.json', import.meta.url).href,
  royal: new URL('../assets/wagons/royal.json', import.meta.url).href,
});

export const LIFT = NORMAL_GROUND_OFFSET;

export const MEASURED = Object.freeze({
  cart: Object.freeze({ twoWheel: true, axleY: 0.5445, floorY: 0.69, innerX: 1.0543, sideX: 1.1589, bedZ: Object.freeze([-0.37, 2.2]), frontZ: 3.14, bottomFront: Object.freeze([0.1452, 2.1778]), bottomBack: Object.freeze([0.6201, -0.4852]) }),
  openWagon: Object.freeze({ axleY: 0.7811, floorY: 1.0142, innerX: 1.2, sideX: 1.36, bedZ: Object.freeze([-0.6, 5.0]), frontZ: 5.65, frontAxle: Object.freeze([0, 0.824, 3.8659]), bench: Object.freeze({ y: 1.54, z: 5.28 }) }),
  caravan: Object.freeze({ axleY: 0.7811, floorY: 0.9425, innerX: 1.2, sideX: 1.36, bedZ: Object.freeze([-0.7077, 5.1164]), frontZ: 6.25, frontAxle: Object.freeze([0, 0.824, 3.8659]), rearZ: -0.7077, endTopY: 3.5166, bench: Object.freeze({ y: 2.476, z: 5.49 }) }),
  // Printed by tools/bakeRoyalWagon.mjs. Two wheels and a support leg (`leg`, its foot); `frontZ` is the cabin's front and
  // `noseZ` the driver's box front. `door` is on the right side; `seats` are [x, feet y, z, yaw] along the cabin's walls.
  royal: Object.freeze({
    twoWheel: true, axleY: 1, floorY: 0.62, innerX: 1.77, sideX: 1.85, overX: 2.25, bedZ: Object.freeze([-1.8, 6.5]), frontZ: 6.5, rearZ: -1.8, noseZ: 8.2,
    eavesY: 3.1, domeY: 4.6, crownY: 5, dome: Object.freeze({ y: 3.25, rx: 1.55, rz: 2.4 }), leg: Object.freeze([0, 0.25, 5.9]),
    door: Object.freeze({ x: 1.9, z0: 3.25, z1: 4.15, stepY: 0.2723 }), bench: Object.freeze({ y: 1.7, z: 7.15 }),
    seats: Object.freeze([[-1.35, 0.62, -1, 90], [-1.35, 0.62, 0.5, 90], [-1.35, 0.62, 5.7, 90], [1.35, 0.62, -1, -90], [1.35, 0.62, 0.5, -90], [1.35, 0.62, 5.7, -90]].map((x) => Object.freeze(x))),
  }),
});

export const CART_REST_PITCH_DEG = (() => {
  const { bottomFront: f, bottomBack: b } = MEASURED.cart;
  return (Math.atan2(b[0] - f[0], f[1] - b[1]) * 180) / Math.PI;
})();

/** Whether the kind runs on two wheels only, with no front axle or bogie. */
export const isTwoWheel = (kind) => MEASURED[kind]?.twoWheel === true;

/**
 * The pitch in degrees a two-wheeled kind rests at, nose down about its axle: the cart on its shafts; the royal caravan
 * until its support leg's foot meets the ground while the wheel stands on it. 0 for the four-wheeled kinds.
 * @param {string} kind
 */
export function restPitchOf(kind) {
  if (kind === 'cart') return CART_REST_PITCH_DEG;
  const m = MEASURED[kind];
  if (!isTwoWheel(kind) || !m?.leg) return 0;
  const dy = m.axleY - m.leg[1], z = m.leg[2], R = Math.hypot(dy, z);
  return ((Math.atan2(z, dy) - Math.acos(m.axleY / R)) * 180) / Math.PI;
}

const CART_LEVEL = quatAngleAxis(-CART_REST_PITCH_DEG, [1, 0, 0]);
/**
 * @param {number[]} p
 * @param {number} [about]
 */
export function cartLevel(p, about = MEASURED.cart.axleY) {
  const r = quatRotate(CART_LEVEL, [p[0], p[1] - about, p[2]]);
  return [r[0], r[1] + about, r[2]];
}

export function caravanSideU(p, n, tile = WAGON_TILE.caravanSide[0]) {
  const m = MEASURED.caravan, mid = (m.rearZ + m.bedZ[1]) / 2;
  return planarUv([p[0], p[1], p[2] - mid], n, [tile, 1])[0] + 0.5 + CARAVAN_SIDE_WINDOW_U;
}

const keyOf = (rec) => Object.keys(TEX).find((k) => TEX[k] === rec);
const wheelUv = (pivot, R) => (p) => [0.5 + (p[2] - pivot[2]) / (2 * R), 0.5 + (p[1] - pivot[1]) / (2 * R)];
const endUv = (sign) => (p) => {
  const m = MEASURED.caravan;
  return [0.5 + (sign * p[0]) / (2 * m.sideX), (p[1] - m.floorY) / (m.endTopY - m.floorY)];
};

export function wagonFaceSkin(kind, role, n, c, pivot = null, R = 1) {
  if (kind === 'cart' && !role.startsWith('wheel')) {
    const s = layFace(kind, role, cartLevel(n, 0), cartLevel(c));
    return 'uv' in s ? { rec: s.rec, uv: (p) => s.uv(cartLevel(p)) } : s;
  }
  return layFace(kind, role, n, c, pivot, R);
}

/** The dome's star picture repeats this many times round the dome. */
export const ROYAL_DOME_REPEAT = 3;
/**
 * A point on the dome's glass to its star picture (royalCaravanArt.js domeArt): u round the dome, v up from its foot
 * `y0` to its top `y1`. `c`, a face's middle, keeps the face's corners on one side of the seam behind the dome.
 * @param {number[]} p @param {number[]} c @param {{ y0: number, y1: number, z: number, rx: number, rz: number }} dome
 */
export function royalDomeUv(p, c, { y0, y1, z, rx, rz }) {
  const tc = Math.atan2(c[0] / rx, (c[2] - z) / rz);
  let t = Math.atan2(p[0] / rx, (p[2] - z) / rz) - tc;
  t -= 2 * Math.PI * Math.round(t / (2 * Math.PI));
  return [((tc + t) / (2 * Math.PI)) * ROYAL_DOME_REPEAT, (p[1] - y0) / (y1 - y0)];
}

// The wheel's pieces inside this share of its radius are the spokes and the hub; beyond it, the felloe and the tyre.
const ROYAL_SPOKE_REACH = 0.8;
/**
 * The wheel's wood grain (u) along each piece: out along a spoke, round the felloe. `pivot` is the wheel's centre and
 * `R` its radius; the wheel turns about x.
 * @param {number[]} c @param {number[]} pivot @param {number} R @param {number} tile
 * @returns {(p: number[]) => number[]}
 */
export function royalWheelUv(c, pivot, R, tile) {
  const cy = c[1] - pivot[1], cz = c[2] - pivot[2], rc = Math.hypot(cy, cz);
  if (rc < R * ROYAL_SPOKE_REACH) {
    const dy = rc > 1e-6 ? cy / rc : 0, dz = rc > 1e-6 ? cz / rc : 1;
    return (p) => { const y = p[1] - pivot[1], z = p[2] - pivot[2]; return [(y * dy + z * dz) / tile, (z * dy - y * dz + p[0]) / tile]; };
  }
  const ac = Math.atan2(cy, cz);
  return (p) => {
    const y = p[1] - pivot[1], z = p[2] - pivot[2];
    let a = Math.atan2(y, z) - ac;
    a -= 2 * Math.PI * Math.round(a / (2 * Math.PI));
    return [((ac + a) * R) / tile, (Math.hypot(y, z) + p[0]) / tile];
  };
}

// The royal caravan's skin: the rc* pictures of src/world/royalCaravanArt.js. The cabin's foot and waist are the bake's
// BASE and WAIST (tools/bakeRoyalWagon.mjs); the wall and end pictures span foot to eaves, so their gold waist line lands
// on the lower panels' top, and a side carries four panels.
const ROYAL_SKIN = Object.freeze({ baseY: 0.5, waistY: 1.3, sidePanels: 4, recess: 0.07, banner: Object.freeze({ inset: 0.12, long: 0.6, y: Object.freeze([3.6, 4.4]) }) });
function royalFace(role, n, c, pivot = null, R = 1) {
  const m = MEASURED.royal, K = ROYAL_SKIN;
  const tiled = (rec, tile = [1, 1]) => ({ rec, uv: (p) => planarUv(p, n, tile) });
  const fit = (rec, y0, y1) => {
    if (Math.abs(n[0]) >= Math.abs(n[2])) {
      const tile = (m.frontZ - m.rearZ) / K.sidePanels;
      return { rec, uv: (p) => [(n[0] >= 0 ? p[2] - m.rearZ : m.frontZ - p[2]) / tile, (p[1] - y0) / (y1 - y0)] };
    }
    const sign = n[2] > 0 ? -1 : 1;
    return { rec, uv: (p) => [0.5 + (sign * p[0]) / (2 * m.sideX), (p[1] - y0) / (y1 - y0)] };
  };
  const side = Math.abs(n[0]) > 0.6, end = Math.abs(n[2]) > 0.6;
  if (role.startsWith('wheel')) return { rec: TEX.rcWheel, uv: royalWheelUv(c, pivot ?? c, R, WAGON_TILE.rcWheel[0]) };
  if (role === 'domeGlass') {
    const dome = { y0: m.dome.y, y1: m.domeY, z: (m.rearZ + m.frontZ) / 2, rx: m.dome.rx, rz: m.dome.rz };
    return { rec: TEX.rcDome, uv: (p) => royalDomeUv(p, c, dome) };
  }
  if (role === 'trim') return tiled(TEX.rcTrim, WAGON_TILE.rcTrim);
  if (role === 'dome' || role === 'crown' || role === 'supportLeg' || role.startsWith('axle')) return tiled(TEX.rcBrass, WAGON_TILE.rcBrass);
  if (role === 'step' || role === 'driverBox') return tiled(TEX.rcWheel, WAGON_TILE.rcWheel);
  if (role === 'fender') return tiled(TEX.rcLower, [1.2, 1.2]);
  if (role === 'lantern') return tiled(TEX.rcLantern, [0.3, 0.3]);
  if (role === 'banner') {
    const { inset, long, y: [y0, y1] } = K.banner, rear = c[2] < (m.rearZ + m.frontZ) / 2, pole = rear ? m.rearZ + inset : m.frontZ - inset;
    return { rec: TEX.rcBanner, uv: (p) => [Math.abs(p[2] - pole) / long, (p[1] - y0) / (y1 - y0)] };
  }
  if (role === 'lower') {
    if (side || end) return fit(TEX.rcLower, K.baseY, K.waistY);
    return tiled(TEX.rcLower, [1.6, 1.6]);
  }
  // The body: the walls, their windows' reveals and panes, the door's leaf, and the roof under the dome.
  const near = (v, at) => Math.abs(v - at) < K.recess + 0.01;
  const inSide = near(Math.abs(c[0]), m.sideX - K.recess / 2), inEnd = near(c[2], m.rearZ + K.recess / 2) || near(c[2], m.frontZ - K.recess / 2);
  if (inSide && side) {
    if (Math.abs(c[0]) >= m.sideX - 0.02) return fit(TEX.rcWall, K.baseY, m.eavesY);
    return c[0] > 0 && c[2] > m.door.z0 && c[2] < m.door.z1 ? fit(TEX.rcLower, m.floorY, m.eavesY) : tiled(TEX.rcGlass);
  }
  if (inEnd && end) return c[2] <= m.rearZ + 0.02 || c[2] >= m.frontZ - 0.02 ? fit(TEX.rcEnd, K.baseY, m.eavesY) : tiled(TEX.rcGlass);
  if (inSide || inEnd) return tiled(TEX.rcTrim, WAGON_TILE.rcTrim);
  return tiled(TEX.rcLower, [1.6, 1.6]);
}

function layFace(kind, role, n, c, pivot = null, R = 1) {
  if (kind === 'royal') return royalFace(role, n, c, pivot, R);
  const tiled = (rec, key = keyOf(rec)) => ({ rec, uv: (p) => planarUv(p, n, WAGON_TILE[key]) });
  const banded = (name) => ({ band: BANDS[name], u: name === 'caravanSide' ? (p) => caravanSideU(p, n) : (p) => planarUv(p, n, [WAGON_TILE[name][0], 1])[0] });
  const up = n[1] > 0.7, down = n[1] < -0.7, side = Math.abs(n[0]) > 0.7, end = Math.abs(n[2]) > 0.7;
  if (role.startsWith('wheel')) return side ? { rec: TEX.wheel, uv: wheelUv(pivot ?? c, R) } : tiled(TEX.tyre);
  if (role.startsWith('axle') || role.startsWith('shaft')) return tiled(TEX.beam);
  if (role === 'bench' || role === 'step') return tiled(up ? TEX.bench : TEX.beam);
  const m = MEASURED[kind];
  const inward = side && dot(n, sub([0, c[1], c[2]], c)) > 0;
  if (kind === 'cart') {
    if (down) return tiled(TEX.beam);
    if (up && c[1] < 1) return tiled(TEX.floor);
    if (up) return tiled(TEX.beam);
    return tiled(inward || (end && c[2] < 0 && n[2] > 0) ? TEX.inner : TEX.side);
  }
  if (kind === 'openWagon') {
    if (down && c[1] < m.floorY + 0.1) return tiled(TEX.beam);
    if (up && c[1] < m.floorY + 0.1) return tiled(TEX.floor);
    if (Math.abs(n[0]) > 0.95 && !inward && c[1] < 2.6) return banded('openSide');
    if (inward || down || (side && c[1] >= 2.6)) return tiled(c[1] < 1.62 && inward ? TEX.inner : TEX.tiltInner);
    if (end) return tiled(c[1] < 2.6 ? TEX.side : TEX.tilt);
    return tiled(TEX.tilt);
  }
  if (down) return tiled(TEX.beam);
  if (end && c[1] > m.floorY) return { rec: n[2] > 0 ? TEX.caravanFront : TEX.caravanRear, uv: endUv(n[2] > 0 ? -1 : 1) };
  if (Math.abs(n[0]) > 0.95) return banded('caravanSide');
  return tiled(TEX.caravanRoof);
}

export function rendererModelOf(g, name = 'Wagon') {
  if (!g) return null;
  const subMeshes = g.subMeshes.map((sm, k) => ({ textureArchive: g.slots[k].archive, textureRecord: g.slots[k].record, startIndex: sm.startIndex, primitiveCount: sm.primitiveCount }));
  return { name, positions: g.positions, normals: g.normals, uvs: g.uvs, indices: g.indices, subMeshes, doors: [] };
}
function lifted(g, dy = -LIFT) {
  if (!g) return g;
  for (let i = 1; i < g.positions.length; i += 3) g.positions[i] += dy;
  g.aabb.center[1] += dy;
  return g;
}

// The pole and the swingletrees. A four-wheeled kind's pole rides its bogie from the front axle; the royal caravan's runs
// from under the cabin's front to the leaders' collars, with a yoke and a swingletree for each pair of `teamLayoutOf`.
const ROYAL_POLE_Y = 0.78;
// The pole's tip rests this high over the ground (the bake's frame) while the caravan stands on its leg.
const POLE_REST_TIP_Y = 0.06;
const hasOwnPole = (kind) => isTwoWheel(kind) && teamLayoutOf(kind).length >= 2;
const poleTipOf = (kind) => [0, TEAM.yokeY, WAGON_KINDS[kind].hitch - Math.min(...teamLayoutOf(kind).map((t) => t.back)) + TEAM.poleTip];
function poleGeometry(bench, kind) {
  const hitch = WAGON_KINDS[kind].hitch, tree = TEAM.tree, beam = { tile: WAGON_TILE.beam };
  const pairs = [...new Set(teamLayoutOf(kind).map((t) => t.back))];
  const tip = poleTipOf(kind);
  const ax = isTwoWheel(kind) ? [0, ROYAL_POLE_Y, MEASURED[kind].frontZ] : MEASURED[kind].frontAxle;
  prism(bench, TEX.beam, [0, ax[1], ax[2]], tip, 0.07, 0.05, 6, { tileV: WAGON_TILE.beam[1] });
  for (const back of pairs) {
    const at = hitch - back, tz = at - tree.back;
    box(bench, TEX.beam, [0, TEAM.yokeY, at + TEAM.poleTip], [TEAM.side - TEAM.collar[0] - 0.05, 0.025, 0.025], beam);
    box(bench, TEX.beam, [0, tree.y, tz], [TEAM.side, 0.03, 0.03], beam);
    for (const s of [-1, 1]) box(bench, TEX.beam, [s * TEAM.side, tree.y, tz - 0.04], [tree.half, 0.025, 0.025], beam);
  }
  if (!isTwoWheel(kind)) for (const s of [-1, 1]) prism(bench, TEX.beam, [s * 0.7, ax[1], ax[2] - 0.05], [0, 0.88, ax[2] + 1.0], 0.035, 0.035, 5, { tileV: WAGON_TILE.beam[1] });
  prism(bench, TEX.iron, [0, tip[1], tip[2]], [0, tip[1], tip[2] + 0.2], 0.04, 0.025, 6);
}

export const TEAM = Object.freeze({
  side: 0.65,
  collar: Object.freeze([0.24, 1.35, 0.75]),
  bit: Object.freeze([0, 1.7, 1.3]),
  tree: Object.freeze({ back: 1.55, y: 0.92, half: 0.3 }),
  cartTrace: Object.freeze([0.57, 0.62, 2.2]),
  poleTip: 0.5, yokeY: 1.15,
});
// The rear pair's sides, for any kind with two horses or more.
export const teamSidesOf = (kind) => (WAGON_KINDS[kind]?.horses >= 2 ? [-TEAM.side, TEAM.side] : [0]);
// The royal caravan's leaders stand this far ahead of its rear pair, along the one pole.
export const ROYAL_LEADERS_AHEAD = 5;
const ROYAL_TEAM = Object.freeze([0, -ROYAL_LEADERS_AHEAD].flatMap((back) => [-TEAM.side, TEAM.side].map((x) => Object.freeze({ x, back }))));
/**
 * Every horse's place in the team: `x` across and `back` metres behind the hitch (negative is ahead of it). The royal
 * caravan has two pairs on its pole, the rear pair first; `teamSidesOf` gives the rear pair.
 * @param {string} kind
 */
export const teamLayoutOf = (kind) => (kind === 'royal' ? ROYAL_TEAM : Object.freeze(teamSidesOf(kind).map((x) => Object.freeze({ x, back: 0 }))));
export function driverSeatFor(kind) {
  const b = MEASURED[kind]?.bench;
  if (!b) return null;
  return Object.freeze({ feet: Object.freeze([0, b.y - SEATED_HIP_HEIGHT - LIFT, b.z]), yaw: 0, top: DRIVER_HANDS_TOP });
}
export const DRIVER_HANDS_TOP = SEATED_HIP_HEIGHT + 0.11;
export const SHELL_CLEAR_M = 0.35;
export function traceRootsOf(kind) {
  if (!WAGON_KINDS[kind]) return [];
  const out = [];
  if (kind === 'cart') {
    const [x, y, z] = TEAM.cartTrace;
    for (const s of [-1, 1]) out.push(Object.freeze([0, s, Object.freeze(fromLevel(kind, [s * x, y - LIFT, z])), false]));
    return out;
  }
  // Two roots for each horse, `[slot, side, point, onBogie]`, on its own pair's swingletree.
  const hitch = WAGON_KINDS[kind].hitch, t = TEAM.tree;
  teamLayoutOf(kind).forEach(({ x, back }, i) => { for (const s of [-1, 1]) out.push(Object.freeze([i, s, Object.freeze([x + s * t.half, t.y - LIFT, hitch - back - t.back - 0.04]), true])); });
  return out;
}

const rollRadius = (part, pivot) => { let lo = Infinity; for (let i = 1; i < part.positions.length; i += 3) lo = Math.min(lo, part.positions[i]); return pivot[1] - lo; };

export const BOGIE_ROLES = Object.freeze(['axleFront']);

/**
 * @param {any} bake
 * @param {number[]} kingpin
 */
export function steerLimitOf(bake, kingpin) {
  const walls = bake.parts.filter((p) => !p.role.startsWith('wheel') && !BOGIE_ROLES.includes(p.role)).map((p) => boxOfPoints(pointsOf(p)));
  let lock = 90;
  for (const wheel of bake.parts.filter((p) => p.role.startsWith('wheelFront'))) {
    const pivot = wheel.origin, R = rollRadius(wheel, pivot), dz = pivot[2] - kingpin[2];
    const inner = Math.min(...pointsOf(wheel).map((q) => Math.abs(q[0])));
    for (const { min: lo, max: hi } of walls) {
      const wall = Math.max(Math.abs(lo[0]), Math.abs(hi[0]));
      if (wall >= inner || lo[1] >= pivot[1] + R) continue;
      const c = lo[1] > pivot[1] ? Math.sqrt(R * R - (lo[1] - pivot[1]) ** 2) : R;
      for (const [reach, side] of [[c + dz, 1], [c - dz, -1]]) {
        const a = Math.acos(wall / Math.hypot(inner, reach)) - Math.atan2(reach, inner);
        const z = kingpin[2] + side * (inner * Math.sin(a) + reach * Math.cos(a));
        if (z >= lo[2] && z <= hi[2]) lock = Math.min(lock, (a * 180) / Math.PI);
      }
    }
  }
  return lock;
}

// The royal caravan seen far off (`far`): its statics without these small parts. Its dome's glass is opaque star glass
// (royalCaravanArt.js domeArt), part of the body near and far.
export const FAR_DROP_ROLES = Object.freeze(['trim', 'lantern', 'banner', 'step']);

/**
 * @param {any} bake
 */
export function wagonGeometry(bake) {
  const kind = bake?.wagon;
  if (!WAGON_KINDS[kind] || !Array.isArray(bake.parts)) throw new Error(`no wagon's bake (${kind})`);
  const statics = new MeshBench(WAGON_ARCHIVE);
  const front = !isTwoWheel(kind) ? new MeshBench(WAGON_ARCHIVE) : null;
  const far = kind === 'royal' ? new MeshBench(WAGON_ARCHIVE) : null;
  const wheels = [];
  let radius = 0, rear = 0, rearZ = 0, kingpin = null, axleBox = null, shellBox = null;
  for (const part of bake.parts) {
    if (part.role.startsWith('wheel')) {
      const pivot = part.origin;
      const R = rollRadius(part, pivot);
      const bench = new MeshBench(WAGON_ARCHIVE);
      benchPart(bench, part, { offset: pivot, role: part.role, keep: null, skin: (role, n, c) => wagonFaceSkin(kind, role, n, c, pivot, R) });
      wheels.push({ role: part.role, geometry: bench.finish(), pivot: [pivot[0], pivot[1] - LIFT, pivot[2]], radius: R });
      if (part.role.startsWith('wheelRear')) { radius += R; rear++; rearZ += pivot[2] / 2; }
    } else if (front && BOGIE_ROLES.includes(part.role)) {
      benchPart(front, part, { offset: [0, 0, 0], role: part.role, keep: null, skin: (role, n, c) => wagonFaceSkin(kind, role, n, c) });
      kingpin = part.origin;
      axleBox = boxOfPoints(pointsOf(part));
    } else {
      const skin = { offset: [0, 0, 0], role: part.role, keep: null, skin: (role, n, c) => wagonFaceSkin(kind, role, n, c) };
      if (far && !FAR_DROP_ROLES.includes(part.role)) benchPart(far, part, skin);
      benchPart(statics, part, skin);
      if (part.role === 'body' && MEASURED[kind]?.bench) shellBox = boxOfPoints(pointsOf(part));
    }
  }
  if (rear !== 2) throw new Error(`the ${kind} has ${rear} rear wheels`);
  if (front && !kingpin) throw new Error(`the ${kind} has no front axle`);
  if (front) poleGeometry(front, kind);
  let pole = null;
  if (!front && hasOwnPole(kind)) {
    const bench = new MeshBench(WAGON_ARCHIVE);
    poleGeometry(bench, kind);
    pole = { geometry: lifted(bench.finish()), root: [0, ROYAL_POLE_Y - LIFT, MEASURED[kind].frontZ] };
  }
  const reach = axleBox ? { min: [axleBox.min[0], axleBox.min[1] - LIFT, axleBox.min[2]], max: [axleBox.max[0], axleBox.max[1] - LIFT, axleBox.max[2]] } : null;
  const bogie = front ? { geometry: lifted(front.finish()), kingpin: [kingpin[0], kingpin[1] - LIFT, kingpin[2]], wheelbase: kingpin[2] - rearZ, steerLimit: steerLimitOf(bake, kingpin), reach } : null;
  const shell = shellBox ? { min: [shellBox.min[0], shellBox.min[1] - LIFT, shellBox.min[2]], max: [shellBox.max[0], shellBox.max[1] - LIFT, shellBox.max[2]] } : null;
  return { kind, statics: lifted(statics.finish()), far: far ? lifted(far.finish()) : null, pole, wheels, wheelRadius: radius / 2, bogie, shell };
}

function boundsOf(geo) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const take = (p, at) => { for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k] + at[k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; } };
  take(geo.statics.positions, [0, 0, 0]);
  if (geo.bogie?.reach) take([...geo.bogie.reach.min, ...geo.bogie.reach.max], [0, 0, 0]);
  for (const w of geo.wheels) take(w.geometry.positions, w.pivot);
  return { min, max, center: [0, 1, 2].map((k) => (min[k] + max[k]) / 2), size: [0, 1, 2].map((k) => max[k] - min[k]) };
}

function fromLevel(kind, p) {
  if (kind !== 'cart') return p;
  const pivotY = MEASURED.cart.axleY - LIFT;
  const q = quatAngleAxis(CART_REST_PITCH_DEG, [1, 0, 0]);
  const r = quatRotate(q, [p[0], p[1] - pivotY, p[2]]);
  return [r[0], r[1] + pivotY, r[2]];
}

export function cargoFor(kind) {
  if (hasWagonRoom(kind)) return [];
  const m = MEASURED[kind];
  const floor = m.floorY - LIFT, classicMid = -0.79, classicFloor = -0.0175;
  const [z0, z1] = kind === 'openWagon' ? [2.1, 4.6] : m.bedZ;
  const mid = (z0 + z1) / 2, stretch = kind === 'openWagon' ? 1.6 : 1.3;
  const tilt = kind === 'cart' ? quatAngleAxis(CART_REST_PITCH_DEG, [1, 0, 0]) : null;
  return CARGO_DEFINITIONS.map((d) => Object.freeze({
    threshold: d.threshold, modelId: d.modelId, scale: d.scale,
    position: fromLevel(kind, [d.position[0] * (m.innerX / 0.95), floor + (d.position[1] - classicFloor), mid + (d.position[2] - classicMid) * stretch]),
    rotation: tilt ? quatMultiply(tilt, d.rotation) : d.rotation,
  }));
}

export function seatsFor(kind) {
  const n = WAGON_KINDS[kind]?.seats ?? 0;
  if (!n) return [];
  const m = MEASURED[kind], y = m.floorY - LIFT, x = m.innerX - 0.38;
  if (m.seats) return m.seats.slice(0, n).map(([sx, sy, z, yaw]) => Object.freeze({ feet: Object.freeze([sx, sy - LIFT, z]), yaw }));
  const at = [[-x, 0.1, 90], [x, 0.1, -90], [-x, 1.2, 90], [x, 1.2, -90]];
  return at.slice(0, n).map(([sx, z, yaw]) => Object.freeze({ feet: Object.freeze([sx, y, z]), yaw }));
}

export function doorFor(kind) {
  if (!hasWagonRoom(kind)) return null;
  const m = MEASURED[kind];
  if (m.door) return Object.freeze({ step: Object.freeze([m.door.x + 0.9, -LIFT, (m.door.z0 + m.door.z1) / 2]), yaw: 90 });
  return Object.freeze({ step: Object.freeze([0, -LIFT, m.rearZ - 1.1]), yaw: 180 });
}

export const RIG_READ_M = 4;
// The 3D horse's nose ahead of where it stands: the forward bound of src/assets/horse/courser.json.
export const HORSE_NOSE_REACH = 1.5461;
/**
 * The rig's length in metres. A team with leaders (the royal caravan) runs from the cabin's rear to the leaders' noses;
 * the other kinds keep their classic reach.
 * @param {string} kind
 * @param {number | null} [hitch]
 */
export const rigLengthOf = (kind, hitch = null) => {
  const k = WAGON_KINDS[kind] ? kind : 'cart', h = Number.isFinite(hitch) && hitch > 0 ? hitch : WAGON_KINDS[k].hitch;
  const ahead = -Math.min(...teamLayoutOf(k).map((t) => t.back));
  if (ahead > 0) return -MEASURED[k].rearZ + h + ahead + HORSE_NOSE_REACH;
  return h + 1.3 + (k === 'cart' ? 0.57 : 0.8);
};
export const rigGrowOf = (g, kind, hitch = null) => (g > 1 ? Math.max(1, g * Math.min(1, RIG_READ_M / rigLengthOf(kind, hitch))) : 1);

/**
 * The pole's own pitch in degrees about its root while the body rests on its leg (`pitchedPoint`'s sense: positive
 * lifts its tip), so the tip lies on the ground. 0 for kinds whose pole isn't apart from the body.
 * @param {string} kind
 */
export function poleRestPitchOf(kind) {
  if (!WAGON_KINDS[kind] || !hasOwnPole(kind)) return 0;
  const m = MEASURED[kind], body = -restPitchOf(kind), axle = { axlePivot: [0, m.axleY, 0] };
  const root = pitchedPoint(axle, [0, ROYAL_POLE_Y, m.frontZ], body), tip = poleTipOf(kind);
  // The tip's height after a pitch t about the root is dy cos t + dz sin t over the root.
  const dy = tip[1] - ROYAL_POLE_Y, dz = tip[2] - m.frontZ, R = Math.hypot(dy, dz);
  const t = Math.asin((POLE_REST_TIP_Y - root[1]) / R) - Math.atan2(dy, dz);
  return (t * 180) / Math.PI - body;
}

/**
 * The body's pitch in degrees about its axle: the cart levels in harness, a caravan on a leg rests on it out of
 * harness. The body, its seats, the driver and the harness ends all take this one pitch.
 * @param {any} parts
 * @param {boolean} hitched
 */
export const bodyPitchOf = (parts, hitched) => (hitched ? parts.hitchPitch ?? 0 : parts.restPitch ?? 0);

export function buildBakedWagonParts(geo, make = rendererModelOf) {
  const wheels = geo.wheels.map((w) => ({ role: w.role, model: make(w.geometry, `Wagon_${w.role}`), pivot: w.pivot, radius: w.radius, front: !!geo.bogie && w.role.startsWith('wheelFront') }));
  const rearLeft = wheels.find((w) => w.role === 'wheelRearLeft'), rearRight = wheels.find((w) => w.role === 'wheelRearRight');
  return {
    kind: geo.kind,
    body: make(geo.statics, `Wagon_${geo.kind}`), far: geo.far ? make(geo.far, `Wagon_${geo.kind}_far`) : null, shaftLeft: null, shaftRight: null,
    wheelLeft: rearLeft.model, wheelRight: rearRight.model,
    wheelLeftPivot: rearLeft.pivot, wheelRightPivot: rearRight.pivot,
    wheels, wheelRadius: geo.wheelRadius,
    bounds: boundsOf(geo),
    hitchPitch: geo.kind === 'cart' ? CART_REST_PITCH_DEG : 0,
    // The cart's bake already rests on its shafts; a caravan on a leg is baked level and rests nose down.
    restPitch: geo.kind === 'cart' ? 0 : -restPitchOf(geo.kind) || 0,
    pole: geo.pole ? { model: make(geo.pole.geometry, `Wagon_${geo.kind}_pole`), root: geo.pole.root } : null,
    poleRest: geo.pole ? poleRestPitchOf(geo.kind) : 0,
    // Task 3's pole-held pitch: the collars' height over the ground that holds the pole's end.
    poleHeld: geo.pole ? { yokeY: TEAM.yokeY } : null,
    axlePivot: [0, (rearLeft.pivot[1] + rearRight.pivot[1]) / 2, (rearLeft.pivot[2] + rearRight.pivot[2]) / 2],
    cargo: cargoFor(geo.kind), seats: seatsFor(geo.kind), door: doorFor(geo.kind), driver: driverSeatFor(geo.kind), traces: traceRootsOf(geo.kind), shell: geo.shell ?? null,
    bogie: geo.bogie ? { model: make(geo.bogie.geometry, `Wagon_${geo.kind}_bogie`), kingpin: geo.bogie.kingpin, wheelbase: geo.bogie.wheelbase, steerLimit: geo.bogie.steerLimit } : null,
  };
}

export function wagonIconModel(geo) {
  const parts = [geo.statics, ...(geo.pole ? [geo.pole.geometry] : []), ...(geo.bogie ? [geo.bogie.geometry] : []), ...geo.wheels.map((w) => ({ ...w.geometry, positions: w.geometry.positions.map((v, i) => v + w.pivot[i % 3]) }))];
  const groups = new Map();
  for (const g of parts) g.subMeshes.forEach((sm, k) => {
    const rec = g.slots[k].record;
    const out = groups.get(rec) ?? { p: [], n: [], uv: [] };
    for (let i = sm.startIndex; i < sm.startIndex + sm.primitiveCount * 3; i++) {
      const v = g.indices[i];
      out.p.push(g.positions[v * 3], g.positions[v * 3 + 1], g.positions[v * 3 + 2]);
      out.n.push(g.normals[v * 3], g.normals[v * 3 + 1], g.normals[v * 3 + 2]);
      out.uv.push(g.uvs[v * 2], g.uvs[v * 2 + 1]);
    }
    groups.set(rec, out);
  });
  const recs = [...groups.keys()].sort((a, b) => a - b);
  const positions = [], normals = [], uvs = [], indices = [], subMeshes = [];
  for (const rec of recs) {
    const g = groups.get(rec), start = indices.length, base = positions.length / 3;
    positions.push(...g.p); normals.push(...g.n); uvs.push(...g.uv);
    for (let i = 0; i < g.p.length / 3; i++) indices.push(base + i);
    subMeshes.push({ textureArchive: WAGON_ARCHIVE, textureRecord: rec, startIndex: start, primitiveCount: (indices.length - start) / 3 });
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices), subMeshes, doors: [] };
}

export function pitchedPoint(parts, p, pitch) {
  if (!pitch) return p;
  const a = parts.axlePivot, q = quatAngleAxis(-pitch, [1, 0, 0]);
  const r = quatRotate(q, sub(p, a));
  return add(r, a);
}

export function wagonPoolDeps(items, fetchFn = (u) => globalThis.fetch(u)) {
  const loads = new Map();
  return {
    wagonKind: () => activeWagonKind(items()) ?? 'cart',
    wagonLook: () => wagonLookOf(activeWagonItem(items())),
    horseLook: () => riddenHorseLook(items()),
    horses3d: () => mwViewHorseRig(),
    bakedWagon: (kind) => {
      if (!loads.has(kind)) loads.set(kind, Promise.resolve(fetchFn(WAGON_MODEL_URLS[kind])).then((r) => { if (!r?.ok) throw new Error(`HTTP ${r?.status}`); return r.json(); }));
      return loads.get(kind);
    },
  };
}

export async function wagonIconSource(kind, fetchFn = (u) => globalThis.fetch(u)) {
  const r = await fetchFn(WAGON_MODEL_URLS[kind]);
  if (!r?.ok) throw new Error(`the ${kind}'s model: HTTP ${r?.status}`);
  const model = wagonIconModel(wagonGeometry(await r.json()));
  await studioLanded();
  const pics = new Map(wagonArt().map(([rec, pic]) => [rec, paintedReplacement(WAGON_ARCHIVE, rec) ?? toColor32(dfLook(pic, lookSeed(WAGON_ARCHIVE, rec)))]));
  return { model, texels: (arc, rec) => (arc === WAGON_ARCHIVE ? pics.get(rec) ?? null : null) };
}
