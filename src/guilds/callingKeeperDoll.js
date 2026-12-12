// @ts-check
// BUNNYFALL: the people of the calling rooms (net/callingLaw.js), dressed and drawn by the game's own paperdoll as a
// peer's figure is (net/remotePlayers.js _composeDoll): the composed front picture, cropped to the figure, uploaded
// bottom-up and stood as a billboard. Each look is a peer look (remotePlayers.js peerStubEntity): race, face and
// clothes from the item templates, so every keeper is drawn from the same art as the players.
import { composePaperDollPixels } from '../ui/paperDoll.js';
import { PEER_ARCHIVE, peerStubEntity, alphaBounds, cropRgba } from '../net/remotePlayers.js';
import { DYE_COLORS as D } from '../characters/dyes.js';
import { ARMOR_MATERIAL as M } from '../items/armorMaterials.js';
import { FEMALE_FIRST } from '../net/callingWorkLaw.js';

// Equip slots (characters/paperdoll.js EQUIP_SLOTS) as the templates below take them.
const CHEST = 17, CHEST_ARMOR = 18, CLOAK = 16, LEGS = 24, LEGS_ARMOR = 23, FEET = 26;
const w = (templateIndex, equipSlot, dye, variant = 0) => Object.freeze({ templateIndex, group: 'WomensClothing', equipSlot, dye, variant });
const m = (templateIndex, equipSlot, dye, variant = 0) => Object.freeze({ templateIndex, group: 'MensClothing', equipSlot, dye, variant });
const armor = (templateIndex, equipSlot, material, variant = 0) => Object.freeze({ templateIndex, group: 'Armor', equipSlot, material, variant });

/**
 * Each calling's keeper: their name and their look. Template indices are classic item templates (201 priestess
 * robes, 204 long shirt, 212 long skirt, 163 plain robes, 167 long shirt, 154/192 cloaks, 102 cuirass, 104 greaves...).
 * @type {Readonly<Record<string, { name: string, look: any }>>}
 */
export const KEEPERS = Object.freeze({
  HOS: Object.freeze({ name: 'Rena Telvayn', look: Object.freeze({ race: 'DarkElf', gender: 'female', faceIndex: 2,
    items: Object.freeze([w(201, CHEST, D.Red), w(192, CLOAK, D.Grey, 1), w(188, FEET, D.DarkBrown)]) }) }),
  TACC: Object.freeze({ name: 'Hessa Varn', look: Object.freeze({ race: 'Redguard', gender: 'female', faceIndex: 4,
    items: Object.freeze([w(204, CHEST, D.Red, 1), w(212, LEGS, D.DarkBrown, 1), w(192, CLOAK, D.Red, 1), w(187, FEET, D.DarkBrown)]) }) }),
  TWC: Object.freeze({ name: 'Corvane Ilith', look: Object.freeze({ race: 'Breton', gender: 'male', faceIndex: 6,
    items: Object.freeze([m(163, CHEST, D.Purple, 1), m(155, CLOAK, D.Purple, 1), m(147, FEET, D.DarkBrown)]) }) }),
  FRAT: Object.freeze({ name: 'Saren Vey', look: Object.freeze({ race: 'Redguard', gender: 'male', faceIndex: 1,
    items: Object.freeze([m(167, CHEST, D.Grey, 2), m(154, CLOAK, D.Grey, 3), m(151, LEGS, D.DarkBrown, 1), m(148, FEET, D.DarkBrown)]) }) }),
  STAR: Object.freeze({ name: 'Mother Ilyse', look: Object.freeze({ race: 'Breton', gender: 'female', faceIndex: 5,
    items: Object.freeze([w(201, CHEST, D.White), w(192, CLOAK, D.Yellow, 1), w(189, FEET, D.LightBrown)]) }) }),
  ORC: Object.freeze({ name: 'Councilor Ura Magog', look: Object.freeze({ race: 'Orc', gender: 'female', faceIndex: 3,
    items: Object.freeze([armor(102, CHEST_ARMOR, M.Orcish), armor(104, LEGS_ARMOR, M.Orcish), w(190, LEGS, D.DarkBrown), armor(108, FEET, M.Iron)]) }) }),
});

/** A House Dioran resident's look, by their name's seed and role. */
export function residentLook(/** @type {string} */ name, /** @type {string} */ role) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const female = FEMALE_FIRST.has(name.split(' ')[0]), races = ['Breton', 'Redguard', 'Nord', 'HighElf', 'WoodElf'];
  const race = races[(h >>> 3) % races.length], faceIndex = (h >>> 7) % 8;
  const dye = role === 'healer' ? D.White : role === 'priest' ? D.Yellow : D.LightBrown;
  const items = female
    ? (role === 'cook' ? [w(184, CHEST, dye), w(212, LEGS, D.DarkBrown), w(186, FEET, D.DarkBrown)] : [w(200, CHEST, dye), w(186, FEET, D.DarkBrown)])
    : (role === 'cook' ? [m(180, CHEST, dye), m(151, LEGS, D.DarkBrown), m(147, FEET, D.DarkBrown)] : [m(163, CHEST, dye), m(147, FEET, D.DarkBrown)]);
  return { race, gender: female ? 'female' : 'male', faceIndex, items };
}

/**
 * Composes, crops and uploads a figure in `look`, `height` metres tall, under `rec`; null when the doll will not draw.
 * @param {any} deps the paperdoll's deps (fetchBytes, palette, getTexture)
 * @param {{ uploadTexture: Function }} renderer @param {any} look @param {string} rec @param {number} height
 * @param {Function} [compose]
 * @returns {Promise<{ archive: number, rec: string, w: number, h: number } | null>}
 */
export async function lookDollTexture(deps, renderer, look, rec, height, compose = composePaperDollPixels) {
  if (!deps || !renderer?.uploadTexture) return null;
  const px = await compose(deps, peerStubEntity(look), { context: 'town', background: false });
  if (!px?.rgba) return null;
  const r = alphaBounds(px.rgba, px.width, px.height);
  if (!r) return null;
  const crop = cropRgba(px.rgba, px.width, r, { bottomUp: true });
  renderer.uploadTexture(PEER_ARCHIVE, rec, { width: r.w, height: r.h, colors: new Uint32Array(crop.buffer) });
  return { archive: PEER_ARCHIVE, rec, w: height * (r.w / r.h), h: height };
}
