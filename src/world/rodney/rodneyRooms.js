// @ts-check
// THE THRONE ROOM's rebuilt rooms (Legend chapter 10): the places the player has already fought through, as Nyxaratah
// raises them round the throne. Each is one drawn model in the pictures of its own chapter (the inn's timber from
// chapter 1, Odile's hall from 2, the orrery's brass from 3, Hulda's rock from 4, Hale's Post from 6), standing in the
// ring between the middle of the hall and its walls, with the carpet to the throne and the throne itself left clear.
// systems/legend/rodneyHost.js stands them as movers and raises one as the last sinks.
import { createMeshKit } from '../eliteGates/meshKit.js';
import { JAMES_TIMBER_ART, TIMBER, jamesTimberPictures } from '../jamesChase/jamesChaseModel.js';
import { ODILE_HALL_ART, HALL, odileHallPictures } from '../odileStage/odileStageModel.js';
import { ORRERY_ART, ORRERY_PIC, orreryPictures } from '../orrery/orreryModel.js';
import { HULDA_ART, HULDA_PIC, huldaPictures } from '../hulda/huldaModel.js';
import { EDRIN_ART, EDRIN_PIC, edrinPictures } from '../edrin/edrinModel.js';
import { HALL_CENTRE, ALLIES } from '../../systems/legend/rodneyLaw.js';

const [CX, , CZ] = HALL_CENTRE;
const P = (/** @type {number} */ a, /** @type {number} */ r, y = 0) => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r];
const SOUTH = Math.PI / 2, NORTH = -Math.PI / 2;
const off = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Whether angle `a` is clear of the way in and the throne, by `g` radians. */
const clear = (/** @type {number} */ a, g = 0.22) => off(a, SOUTH) > g && off(a, NORTH) > g + 0.12;
const hash = (/** @type {number} */ x, /** @type {number} */ y) => { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) / 4294967296; };

/** A ring of wall panels at radius r, `n` of them, from y0 to y1, facing the middle; skips the way in and the throne. */
function panels(/** @type {any} */ kit, /** @type {number} */ pic, /** @type {number} */ r, /** @type {number} */ n, /** @type {number} */ y0, /** @type {number} */ y1, uw = 1, g = 0.22) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    if (!clear(am, g)) continue;
    kit.quad(pic, P(a0, r, y0), P(a1, r, y0), P(a1, r, y1), P(a0, r, y1), [-Math.cos(am), 0, -Math.sin(am)], true, [[0, 1], [uw, 1], [uw, 0], [0, 0]]);
  }
}
/** An axis-aligned box centred on (x, z), half sizes hx, hz, from y0 to y1. */
const boxAt = (/** @type {any} */ kit, /** @type {number} */ pic, /** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ hx, /** @type {number} */ hz, /** @type {number} */ y0, /** @type {number} */ y1, uvScale = 0.5) => kit.box(pic, [x - hx, y0, z - hz], [x + hx, y1, z + hz], { uvScale });

/** Chapter 1's coaching inn: plank walls, log beams overhead, tables and benches, hay and crates. */
export function buildInnRoom() {
  const kit = createMeshKit();
  panels(kit, TIMBER.planks, 13.8, 28, 0, 4.4, 1);
  panels(kit, TIMBER.thatch, 13.4, 28, 4.4, 5.6, 1);
  for (const dz of [-6, 0, 6]) boxAt(kit, TIMBER.logs, CX, CZ + dz, 13.2, 0.25, 4.6, 5.1);
  for (const dx of [-7, 7]) boxAt(kit, TIMBER.logs, CX + dx, CZ, 0.25, 13, 4.2, 4.6);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    if (!clear(a, 0.35)) continue;
    const [x, , z] = P(a, 10.2);
    // A table and two benches.
    boxAt(kit, TIMBER.planks, x, z, 0.9, 0.5, 0.72, 0.82, 1);
    for (const [dx, dz] of [[-0.75, -0.38], [0.75, -0.38], [-0.75, 0.38], [0.75, 0.38]]) boxAt(kit, TIMBER.logs, x + dx, z + dz, 0.06, 0.06, 0, 0.72, 1);
    for (const s of [-1, 1]) boxAt(kit, TIMBER.planks, x, z + s * 0.85, 0.9, 0.16, 0.38, 0.46, 1);
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.5;
    if (!clear(a, 0.3)) continue;
    const [x, , z] = P(a, 12.8);
    if (k % 2) boxAt(kit, TIMBER.hay, x, z, 0.7, 0.5, 0, 0.9, 1);
    else { boxAt(kit, TIMBER.crate, x, z, 0.45, 0.45, 0, 0.9, 1); boxAt(kit, TIMBER.crate, x + 0.1, z - 0.1, 0.3, 0.3, 0.9, 1.5, 1); }
  }
  return { art: JAMES_TIMBER_ART, pictures: jamesTimberPictures(), model: kit.pack(JAMES_TIMBER_ART) };
}

/** Chapter 2's hall of the last verse: curtains round the walls, beams, and Odile's stage on the east side. */
export function buildStageRoom() {
  const kit = createMeshKit();
  panels(kit, HALL.wainscot, 13.8, 32, 0, 1.2, 1);
  panels(kit, HALL.curtain, 13.7, 32, 1.2, 6.4, 1);
  panels(kit, HALL.beam, 13.6, 32, 6.4, 6.9, 1);
  for (const dz of [-9, -3, 3, 9]) boxAt(kit, HALL.beam, CX, CZ + dz, 13, 0.22, 6.2, 6.6);
  // The stage: boards behind where Odile stands, a curtain behind it.
  const st = ALLIES.stage ?? [40.4, 0, 30.4];
  boxAt(kit, HALL.stage, st[0] + 1.4, st[2], 1.8, 3.2, 0, 0.22, 0.5);
  kit.quad(HALL.curtain, [st[0] + 3.3, 0.2, st[2] - 3.4], [st[0] + 3.3, 0.2, st[2] + 3.4], [st[0] + 3.3, 4.6, st[2] + 3.4], [st[0] + 3.3, 4.6, st[2] - 3.4], [-1, 0, 0], true, [[0, 1], [2, 1], [2, 0], [0, 0]]);
  for (const s of [-1, 1]) boxAt(kit, HALL.beam, st[0] + 3.1, st[2] + s * 3.4, 0.2, 0.2, 0, 4.8, 1);
  boxAt(kit, HALL.beam, st[0] + 3.1, st[2], 0.2, 3.6, 4.6, 4.9, 1);
  return { art: ODILE_HALL_ART, pictures: odileHallPictures(), model: kit.pack(ODILE_HALL_ART) };
}

/** Chapter 3's orrery: brass hoops and arms turning overhead, a ring of brass round the floor. */
export function buildOrreryRoom() {
  const kit = createMeshKit();
  panels(kit, ORRERY_PIC.darkBrass, 13.8, 32, 0, 0.6, 2, 0.16);
  // Hoops overhead at different heights and sizes (the host turns the whole room about the middle).
  for (const [r, y] of [[12.2, 7.4], [9.4, 8.6], [6.6, 9.6], [4, 10.4]]) {
    kit.lathe(ORRERY_PIC.brass, [[r, y], [r, y + 0.35], [r - 0.35, y + 0.35], [r - 0.35, y], [r, y]], 48, { centre: [CX, 0, CZ], uvScale: 0.5 });
  }
  // Arms from the middle out to the outer hoop, each with a world at its end.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), t = [-s * 0.12, 0, c * 0.12];
    const r0 = 1, r1 = 12, y = 8 + (k % 2) * 0.8;
    for (const d of [1, -1]) kit.quad(ORRERY_PIC.brass, [CX + c * r0 - t[0], y, CZ + s * r0 - t[2]], [CX + c * r1 - t[0], y, CZ + s * r1 - t[2]], [CX + c * r1 + t[0], y, CZ + s * r1 + t[2]], [CX + c * r0 + t[0], y, CZ + s * r0 + t[2]], [0, -d, 0], true);
    const w = [CX + c * (r1 - 1.4), y - 0.9, CZ + s * (r1 - 1.4)], k2 = 0.5 + hash(k, 3) * 0.4;
    kit.lathe(k % 2 ? ORRERY_PIC.hot : ORRERY_PIC.darkBrass, [[0.001, k2], [k2 * 0.7, k2 * 0.7], [k2, 0], [k2 * 0.7, -k2 * 0.7], [0.001, -k2]], 12, { centre: w, uvScale: 1 });
    kit.box(ORRERY_PIC.brass, [w[0] - 0.04, w[1] + k2, w[2] - 0.04], [w[0] + 0.04, y, w[2] + 0.04], { uvScale: 1 });
  }
  return { art: ORRERY_ART, pictures: orreryPictures(), model: kit.pack(ORRERY_ART) };
}

/** Chapter 4's deep hall: rock round the walls, Hulda's crew's names, timber braces, rubble. */
export function buildMineRoom() {
  const kit = createMeshKit(), n = 30;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    if (!clear(am, 0.2)) continue;
    const r0 = 13.4 + hash(i, 1) * 0.8, r1 = 13.4 + hash(i + 1, 1) * 0.8, h = 7 + hash(i, 2) * 2;
    kit.quad(HULDA_PIC.rock, P(a0, r0), P(a1, r1), P(a1, r1 - 1.2, h), P(a0, r0 - 1.2, h), [-Math.cos(am), 0.2, -Math.sin(am)], true, [[0, 2], [1, 2], [1, 0], [0, 0]]);
  }
  // The names of her crew, cut into the rock to the north-east.
  const nm = -Math.PI / 4;
  kit.quad(HULDA_PIC.names, P(nm - 0.12, 13.1, 1), P(nm + 0.12, 13.1, 1), P(nm + 0.12, 13.1, 3.2), P(nm - 0.12, 13.1, 3.2), [-Math.cos(nm), 0, -Math.sin(nm)], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  // Braces: two posts and a lintel, standing round the hall.
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.31;
    if (!clear(a, 0.3)) continue;
    const c = Math.cos(a), s = Math.sin(a), t = [-s, 0, c], r = 11.6;
    for (const d of [-1.2, 1.2]) { const p = [CX + c * r + t[0] * d, 0, CZ + s * r + t[2] * d]; boxAt(kit, HULDA_PIC.timber, p[0], p[2], 0.16, 0.16, 0, 3.4, 1); }
    const l0 = [CX + c * r - t[0] * 1.45, 3.4, CZ + s * r - t[2] * 1.45], l1 = [CX + c * r + t[0] * 1.45, 3.4, CZ + s * r + t[2] * 1.45];
    for (const dd of [1, -1]) kit.quad(HULDA_PIC.plank, [l0[0] - c * 0.2 * dd, 3.4, l0[2] - s * 0.2 * dd], [l1[0] - c * 0.2 * dd, 3.4, l1[2] - s * 0.2 * dd], [l1[0] - c * 0.2 * dd, 3.75, l1[2] - s * 0.2 * dd], [l0[0] - c * 0.2 * dd, 3.75, l0[2] - s * 0.2 * dd], [-c * dd, 0, -s * dd], true);
    kit.quad(HULDA_PIC.plank, [l0[0] - c * 0.2, 3.75, l0[2] - s * 0.2], [l1[0] - c * 0.2, 3.75, l1[2] - s * 0.2], [l1[0] + c * 0.2, 3.75, l1[2] + s * 0.2], [l0[0] + c * 0.2, 3.75, l0[2] + s * 0.2], [0, 1, 0], true);
  }
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.11;
    if (!clear(a, 0.3)) continue;
    const [x, , z] = P(a, 12.6 + hash(k, 4) * 0.8), w = 0.4 + hash(k, 5) * 0.5;
    boxAt(kit, HULDA_PIC.rubble, x, z, w, w * 0.8, 0, w * 1.2, 1);
  }
  return { art: HULDA_ART, pictures: huldaPictures(), model: kit.pack(HULDA_ART) };
}

/** Chapter 6's Hale's Post: a palisade round the hall, snow on the ground, the garrison's banners and braziers. */
export function buildGateRoom() {
  const kit = createMeshKit();
  panels(kit, EDRIN_PIC.palisade, 13.8, 40, 0, 4.6, 1, 0.16);
  // A walk along the palisade's inside.
  panels(kit, EDRIN_PIC.wood, 13.2, 40, 2.6, 2.75, 1, 0.16);
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
    if (!clear((a0 + a1) / 2, 0.16)) continue;
    kit.quad(EDRIN_PIC.snow, P(a0, 10.5, 0.02), P(a1, 10.5, 0.02), P(a1, 13.8, 0.02), P(a0, 13.8, 0.02), [0, 1, 0], true);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    if (!clear(a, 0.35)) continue;
    const [x, , z] = P(a, 12.2);
    boxAt(kit, EDRIN_PIC.wood, x, z, 0.06, 0.06, 0, 4.6, 1);
    const c = Math.cos(a), s = Math.sin(a), t = [-s * 0.5, 0, c * 0.5];
    kit.quad(EDRIN_PIC.banner, [x - t[0], 2.3, z - t[2]], [x + t[0], 2.3, z + t[2]], [x + t[0], 4.4, z + t[2]], [x - t[0], 4.4, z - t[2]], [-c, 0, -s], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    kit.quad(EDRIN_PIC.banner, [x - t[0], 2.3, z - t[2]], [x + t[0], 2.3, z + t[2]], [x + t[0], 4.4, z + t[2]], [x - t[0], 4.4, z - t[2]], [c, 0, s], true, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const [x, , z] = P(a, 9.6);
    boxAt(kit, EDRIN_PIC.iron, x, z, 0.08, 0.08, 0, 0.8, 1);
    boxAt(kit, EDRIN_PIC.iron, x, z, 0.4, 0.4, 0.8, 1.05, 1);
    boxAt(kit, EDRIN_PIC.flame, x, z, 0.3, 0.3, 1.05, 1.45, 1);
  }
  return { art: EDRIN_ART, pictures: edrinPictures(), model: kit.pack(EDRIN_ART) };
}

/** Every room, by its name in rodneyLaw.js ROOMS. */
export const ROOM_BUILDERS = Object.freeze({ inn: buildInnRoom, stage: buildStageRoom, orrery: buildOrreryRoom, mine: buildMineRoom, gate: buildGateRoom });
