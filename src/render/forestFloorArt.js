// @ts-check
// WILD FORESTS: the forest floor carpet's plants. Under a thick stand the meadow yields to the wood's own low plants:
// ferns, shrubs, a few flowers and mushrooms, read from the nature archive's roles (world/forest/forestRoles.js), with
// a little of the meadow tuft left between them. Built the way the jungle floor is (render/jungleFloorArt.js).
// Card: wild-forests-floor.
import { fitSprite, meadowSpriteBox, buildMeadowAtlas, buildMeadowMips, cardMeasures, MEADOW_SLOTS, MEADOW_GREEN, MEADOW_BLADES_PER_TUFT } from './grassMeadow.js';
import { MEADOW_SPRITES } from './meadowArt.js';
import { ladderPick, heightFloor, heightSpan, LAB_GRASS } from './labGrass.js';
import { rolesOf } from '../world/forest/forestRoles.js';

// Plants a square metre where the floor stands whole (the jungle floor stands 1.8 judged plants a m2 over its grass).
export const FOREST_FLOOR_JUDGED = 1.0;
const GRASS_M2 = LAB_GRASS.density / MEADOW_BLADES_PER_TUFT / (2 * LAB_GRASS.densitySpan) ** 2;
const MEAN_BLADE = heightFloor(LAB_GRASS.height) + heightSpan(LAB_GRASS.height) / 2;

// Each role: how many of its records, height in metres, stiffness, sway, and the share at the poor and the lush end.
const ROLES = [
  { role: 'fern', take: 2, height: 0.85, stiff: 0.6, sway: 0.8, judged: [0.22, 0.34] },
  { role: 'shrub', take: 1, height: 1.1, stiff: 0.4, sway: 0.6, judged: [0.12, 0.16] },
  { role: 'flower', take: 1, height: 0.6, stiff: 0.5, sway: 0.7, judged: [0.06, 0.06] },
  { role: 'mushroom', take: 1, height: 0.35, stiff: 1, sway: 0, judged: [0.04, 0.06] },
];

/** The plants of an archive's floor, in atlas order (the meadow tuft first), each with its share at both ends.
 * @param {number} archive a nature archive @returns {readonly any[] | null} */
export function forestFloorPlants(archive) {
  const roles = rolesOf(archive);
  if (!roles) return null;
  const judged = [{ name: 'grass', record: null, height: 0.5, stiff: 1, sway: 1, grass: true, judged: [0.4, 0.2] }];
  for (const r of ROLES) {
    const list = roles[r.role].slice(0, r.take);
    for (const record of list) judged.push({ name: `${r.role}${record}`, record, height: r.height, stiff: r.stiff, sway: r.sway, grass: false, judged: r.judged.map((v) => v / list.length) });
  }
  if (judged.length < 2) return null;
  const flora = (end) => judged.reduce((s, p) => s + (p.grass ? 0 : p.judged[end]), 0);
  const grass = (end) => judged.reduce((s, p) => s + (p.grass ? p.judged[end] : 0), 0);
  const m2 = GRASS_M2 + (FOREST_FLOOR_JUDGED * (flora(0) + flora(1))) / 2;
  M2.set(archive, m2);
  return Object.freeze(judged.map((p) => Object.freeze({
    name: p.name, record: p.record, height: p.height, stiff: p.stiff, sway: p.sway, grass: p.grass,
    share: Object.freeze([0, 1].map((end) => (p.grass
      ? (p.judged[end] / grass(end)) * (1 - (flora(end) * FOREST_FLOOR_JUDGED) / m2)
      : (p.judged[end] * FOREST_FLOOR_JUDGED) / m2))),
  })));
}

/** Plants a square metre, for the field's density. @param {number} archive */
export function forestFloorPlantsM2(archive) {
  if (!M2.has(archive)) forestFloorPlants(archive);
  return M2.get(archive) ?? 0;
}
const M2 = new Map();

/** @param {number} archive @param {(record: number) => ({ width: number, height: number, data: Uint8Array | Uint8ClampedArray } | null)} pictureOf */
export function forestFloorArt(archive, pictureOf) {
  const plants = forestFloorPlants(archive);
  if (!plants) return null;
  const sprites = [];
  for (const p of plants) {
    if (p.record == null) { sprites.push(MEADOW_SPRITES[0]); continue; }
    const pic = pictureOf(p.record);
    if (!pic?.width || !pic.height) return null;
    sprites.push(fitSprite(pic, p.name));
  }
  const boxes = sprites.map((s) => Object.freeze(meadowSpriteBox(s)));
  const variants = plants.map((p, i) => Object.freeze({ name: p.name, scale: p.height / (MEAN_BLADE * Math.max(boxes[i].v1, 1e-3)), stiff: p.stiff, sway: p.sway }));
  const atlas = buildMeadowAtlas({ sprites });
  return Object.freeze({
    name: `forest-floor-${archive}`, variants: Object.freeze(variants), boxes: Object.freeze(boxes), sprites,
    pick: ladderPick(plants.map((p, i) => [i, p.share[0], p.share[1]])),
    green: MEADOW_GREEN, hue: 0, ...cardMeasures(variants, boxes), mips: () => buildMeadowMips(atlas), slots: MEADOW_SLOTS,
  });
}
