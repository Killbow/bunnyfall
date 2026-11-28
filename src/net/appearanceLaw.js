// @ts-check
// The wardrobe's law, read by the client and the relay (validLookItem in src/net/wire.js). Its one import is a
// leaf, so the relay's import graph stays flat.
import { clampArmorVariant, ARMOR_MATERIAL } from '../items/armorMaterials.js';

export const APPEARANCE_KINDS = Object.freeze({
  102: 'chest', 103: 'hands', 104: 'legs', 105: 'leftArm', 106: 'rightArm', 107: 'head', 108: 'feet',
  109: 'shield', 110: 'shield', 111: 'shield', 112: 'shield',
  113: 'dagger', 114: 'shortBlade', 116: 'shortBlade', 117: 'shortBlade',
  118: 'longBlade', 119: 'longBlade', 120: 'longBlade', 121: 'longBlade', 122: 'greatBlade', 123: 'greatBlade',
  115: 'staff', 124: 'mace', 125: 'flail', 126: 'warhammer', 127: 'axe', 128: 'greatAxe', 129: 'bow', 130: 'bow',
  513: 'axe', 514: 'lightFlail', 515: 'chest', 516: 'legs', 517: 'leftArm', 518: 'rightArm', 519: 'feet',
  520: 'chest', 521: 'legs', 522: 'head', 523: 'feet', 524: 'hands', 525: 'leftArm', 526: 'rightArm',
});
export const LOOK_KIND_ORDER = Object.freeze(['head', 'rightArm', 'leftArm', 'chest', 'hands', 'legs', 'feet', 'shield',
  'dagger', 'shortBlade', 'longBlade', 'greatBlade', 'axe', 'greatAxe', 'mace', 'flail', 'warhammer', 'staff', 'bow']);
export const LOOK_TEMPLATES = Object.freeze(Object.keys(APPEARANCE_KINDS).map(Number).filter((t) => t >= 102 && t <= 130));
const ARMOR_TEMPLATES = new Set([102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 515, 516, 517, 518, 519, 520, 521, 522, 523, 524, 525, 526]);
export const groupOfTemplate = (t) => (!Object.hasOwn(APPEARANCE_KINDS, t) ? null : ARMOR_TEMPLATES.has(t) ? 'Armor' : 'Weapons');
export const pieceKind = (item) => (item && groupOfTemplate(item.templateIndex) === item.group ? APPEARANCE_KINDS[item.templateIndex] : null);

export const ARMOR_LOOK_MATERIALS = Object.freeze([ARMOR_MATERIAL.Leather, ARMOR_MATERIAL.Chain,
  ...Array.from({ length: 10 }, (_, i) => ARMOR_MATERIAL.Iron + i)]);
export const WEAPON_LOOK_MATERIALS = Object.freeze(Array.from({ length: 10 }, (_, i) => i));
export const LOOK_VARIANTS = Object.freeze({ 102: 5, 103: 2, 104: 7, 105: 5, 106: 5, 107: 6, 108: 3 });

const lookMaterial = (t, m) => (groupOfTemplate(t) === 'Armor' && m === ARMOR_MATERIAL.Chain2 ? ARMOR_MATERIAL.Chain : m);
export function lookVariant(t, m, v) {
  const n = LOOK_VARIANTS[/** @type {keyof typeof LOOK_VARIANTS} */ (t)] ?? 0;
  if (!n) return 0;
  return Math.max(0, Math.min(n - 1, clampArmorVariant(t, m, Number.isInteger(v) ? v : 0)));
}
// Shops roll a boots style for plate only, so chain boots (template 108) never mint any style but 1.
const neverMinted = (/** @type {number} */ t, /** @type {number} */ m, /** @type {number} */ v) => t === 108 && lookMaterial(t, m) === ARMOR_MATERIAL.Chain && v !== 1;
export const lookVariants = (t, m) => [...new Set(Array.from({ length: Math.max(1, LOOK_VARIANTS[/** @type {keyof typeof LOOK_VARIANTS} */ (t)] ?? 0) }, (_, v) => lookVariant(t, m, v)))].filter((v) => !neverMinted(t, m, v));

export const lookCode = (/** @type {{ t: number, m: number, v: number }} */ a) => `${a.t}.${a.m}.${a.v}`;
export const ALL_LOOKS = Object.freeze(LOOK_KIND_ORDER.flatMap((kind) => LOOK_TEMPLATES.filter((t) => APPEARANCE_KINDS[t] === kind)
  .flatMap((t) => (groupOfTemplate(t) === 'Armor' ? ARMOR_LOOK_MATERIALS : WEAPON_LOOK_MATERIALS)
    .flatMap((m) => lookVariants(t, m).map((v) => Object.freeze({ t, m, v, kind }))))));
const LOOK_BY_KEY = new Map(ALL_LOOKS.map((a) => [lookCode(a), a]));
export const lookOfKey = (/** @type {unknown} */ key) => (typeof key === 'string' ? LOOK_BY_KEY.get(key) ?? null : null);
export const isLook = (/** @type {any} */ a) => !!a && Number.isInteger(a.t) && Number.isInteger(a.m) && Number.isInteger(a.v) && LOOK_BY_KEY.has(lookCode(a));

export function lookOfPiece(item) {
  if (!item || typeof item !== 'object' || !LOOK_TEMPLATES.includes(item.templateIndex) || groupOfTemplate(item.templateIndex) !== item.group) return null;
  if (item.artifact === true || item.rarity === 'gilded') return null;
  const t = item.templateIndex, m = lookMaterial(t, item.material ?? 0);
  const a = { t, m, v: lookVariant(t, m, item.variant ?? 0) };
  return LOOK_BY_KEY.get(lookCode(a)) ?? null;
}

export function appearanceOf(item) {
  if (!item || typeof item !== 'object') return null;
  const raw = item.appearance ?? (Array.isArray(item.ap) ? { t: item.ap[0], m: item.ap[1], v: item.ap[2] } : null);
  if (!isLook(raw)) return null;
  const look = /** @type {{ t: number, m: number, v: number, kind: string }} */ (LOOK_BY_KEY.get(lookCode(raw)));
  const kind = pieceKind(item);
  return kind && kind === look.kind ? look : null;
}
export const validAppearanceField = (/** @type {any} */ a) => !!a && Object.keys(a).every((k) => k === 't' || k === 'm' || k === 'v') && isLook(a);
export const validWireAppearance = (/** @type {any} */ item, /** @type {unknown} */ ap) => {
  if (!Array.isArray(ap) || ap.length !== 3) return null;
  const a = appearanceOf({ templateIndex: item?.templateIndex, group: item?.group, ap });
  return a ? [a.t, a.m, a.v] : null;
};

const DRAWN_DROPS = Object.freeze(['appearance', 'ap', 'dyeColor', 'artifact', 'playerTextureArchive', 'playerTextureRecord', 'gilded']);
const DRAWN_WATCH = Object.freeze(['templateIndex', 'group', 'material', 'variant', 'equipSlot', 'rarity', 'artifact', 'enchantments', 'customEnchantments', 'glow']);
/** @type {WeakMap<object, { look: any, src: any[], drawn: any }>} */
const _drawn = new WeakMap();
/** @type {WeakSet<object>} */
const _copies = new WeakSet();
// One cached copy per piece and look: renderers compare a held weapon by identity, so a new copy each frame
// resets a swing.
export function drawnPiece(item) {
  const look = appearanceOf(item);
  if (!look) return item;
  const memo = _drawn.get(item);
  if (memo && memo.look === look && sameWatch(memo.src, item)) return memo.drawn;
  const drawn = { ...item, templateIndex: look.t, material: look.m, variant: look.v };
  for (const k of DRAWN_DROPS) delete drawn[k];
  if (drawn.rarity === 'gilded') delete drawn.rarity;
  _drawn.set(item, { look, src: DRAWN_WATCH.map((k) => item[k]), drawn });
  _copies.add(drawn);
  return drawn;
}
export const isLookCopy = (/** @type {unknown} */ item) => !!item && typeof item === 'object' && _copies.has(item);
function sameWatch(src, item) {
  for (let i = 0; i < DRAWN_WATCH.length; i++) if (src[i] !== item[DRAWN_WATCH[i]]) return false;
  return true;
}
export const appearanceSig = (item) => { const a = appearanceOf(item); return a ? lookCode(a) : ''; };
