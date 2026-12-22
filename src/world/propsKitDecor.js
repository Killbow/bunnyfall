// @ts-check
// Home pieces from Quaternius's Fantasy Props MegaKit (CC0, the kit's free part): an anvil, a workbench, a whetstone,
// a cauldron, barrels, crates, a cabinet, a bottle shelf, coins, a cage, a training dummy, a market stall and a narrow
// bed. tools/propsDecorBake.mjs bakes them into public/art/bunnyfall-props/props.{json,bin}; this module reads that
// once a page, serves each piece as a custom model and its pictures on PROPS_KIT_ARCHIVE, fitted to Daggerfall's
// palette and grain (dfLook) like the home pieces. Metres, y up, standing on the floor, front towards -z.
import { registerCustomModel } from './customModels.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { dfLook, lookSeed } from './dfLook.js';
import { decorKey } from '../homes/decorCatalogue.js';
import { decorNaming } from '../homes/decorNames.js';
import { t } from '../ui/textManager.js';
import { APP_ROOT } from '../platform/appRoot.js';

/** The kit pieces' picture archive. */
export const PROPS_KIT_ARCHIVE = 99194;
/** The kit's four trim sheets, records 0-3 in this order; tinted copies follow (the manifest's `tints`). */
export const PROPS_KIT_SHEETS = Object.freeze(/** @type {const} */ (['furniture', 'metal', 'props', 'cloth']));
export const PROPS_KIT_FILES = Object.freeze({ manifest: 'art/bunnyfall-props/props.json', bin: 'art/bunnyfall-props/props.bin' });
/** Records reserved for the tinted copies (the bake writes fewer). */
export const PROPS_KIT_RECORDS = 64;

/** The pieces in catalogue order: id, the kit's file, the English name. */
export const PROPS_KIT_PIECES = Object.freeze([
  ['anvil', 'Anvil_Log', 'Anvil on a log'], ['workbench', 'Workbench', 'Workbench'], ['whetstone', 'Whetstone', 'Whetstone wheel'],
  ['cauldron', 'Cauldron', 'Iron cauldron'], ['applebarrel', 'Barrel_Apples', 'Barrel of apples'], ['carrotcrate', 'FarmCrate_Carrot', 'Crate of carrots'],
  ['barrel', 'Barrel', 'Oak barrel'], ['crate', 'Crate_Wooden', 'Wooden crate'], ['cabinet', 'Cabinet', 'Tall cabinet'],
  ['bottleshelf', 'Shelf_Small_Bottles', 'Shelf of bottles'], ['coinpile', 'Coin_Pile_2', 'Pile of coins'], ['cage', 'Cage_Small', 'Small iron cage'],
  ['dummy', 'Dummy', 'Training dummy'], ['stall', 'Stall_Empty', 'Market stall'], ['narrowbed', 'Bed_Twin1', 'Narrow bed'],
].map(([id, file, name], i) => Object.freeze({ id, file, name, model: 991920 + i, nameKey: `home.decor.${id}` })));
// Literal t() calls, so tools/l10nExtract.mjs finds each name.
const NAMES = Object.freeze({
  anvil: () => t('home.decor.anvil', 'Anvil on a log'), workbench: () => t('home.decor.workbench', 'Workbench'),
  whetstone: () => t('home.decor.whetstone', 'Whetstone wheel'), cauldron: () => t('home.decor.cauldron', 'Iron cauldron'),
  applebarrel: () => t('home.decor.applebarrel', 'Barrel of apples'), carrotcrate: () => t('home.decor.carrotcrate', 'Crate of carrots'),
  barrel: () => t('home.decor.barrel', 'Oak barrel'), crate: () => t('home.decor.crate', 'Wooden crate'),
  cabinet: () => t('home.decor.cabinet', 'Tall cabinet'), bottleshelf: () => t('home.decor.bottleshelf', 'Shelf of bottles'),
  coinpile: () => t('home.decor.coinpile', 'Pile of coins'), cage: () => t('home.decor.cage', 'Small iron cage'),
  dummy: () => t('home.decor.dummy', 'Training dummy'), stall: () => t('home.decor.stall', 'Market stall'),
  narrowbed: () => t('home.decor.narrowbed', 'Narrow bed'),
});
const modelOf = (/** @type {string} */ id) => /** @type {number} */ (PROPS_KIT_PIECES.find((p) => p.id === id)?.model);
/** The pieces slept in when used, as a room's beds are (decorUse.js decorBed). */
export const PROPS_KIT_BED_MODELS = Object.freeze(new Set([modelOf('narrowbed')]));

/** A baked piece as the renderer's model (positions 16 bits across its box, normals 8, as the bake packs them). @param {any} m @param {ArrayBuffer} bin @param {string} name */
export function unpackPropsKitPiece(m, bin, name) {
  const q = new Int16Array(bin, m.positions.at, m.vertices * 3), positions = new Float32Array(m.vertices * 3);
  for (let i = 0; i < positions.length; i++) { const k = i % 3; positions[i] = m.box[k] + ((q[i] + 32768) / 65535) * (m.box[k + 3] - m.box[k]); }
  const n8 = new Int8Array(bin, m.normals.at, m.vertices * 3), normals = new Float32Array(m.vertices * 3);
  for (let i = 0; i < normals.length; i++) normals[i] = n8[i] / 127;
  const uvs = new Float32Array(bin.slice(m.uvs.at, m.uvs.at + m.uvs.bytes));
  const indices = new Uint32Array(bin.slice(m.index.at, m.index.at + m.index.bytes));
  const subMeshes = m.subMeshes.map((/** @type {any} */ s) => ({ textureArchive: PROPS_KIT_ARCHIVE, textureRecord: s.record, startIndex: s.start, primitiveCount: s.count }));
  return { name, positions, normals, uvs, indices, subMeshes, doors: [] };
}

/**
 * A sheet multiplied by a tint (sRGB 0-255). The kit's vertex colours are the colour itself and the sheet only its
 * shading, so the sheet is first scaled to make `ref` (its light level) white: gold coins on the grey metal sheet stay
 * gold instead of going brown. @param {Uint8Array} src @param {number[]} tint @param {number} [ref]
 */
export function tintSheet(src, tint, ref = 255) {
  const out = new Uint8Array(src.length), r = Math.max(1, ref);
  for (let i = 0; i < src.length; i += 4) {
    for (let k = 0; k < 3; k++) out[i + k] = Math.min(255, Math.round((src[i + k] * tint[k]) / r));
    out[i + 3] = src[i + 3];
  }
  return out;
}

/** A sheet's light level: the 80th percentile of its texels' brightness. @param {Uint8Array} src */
export function lightLevel(src) {
  const l = [];
  for (let i = 0; i < src.length; i += 4) l.push(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
  l.sort((a, b) => a - b);
  return l.length ? l[Math.floor(l.length * 0.8)] : 255;
}

/** The pictures read from a manifest: record -> RGBA top row first. @param {any} manifest @param {ArrayBuffer} bin */
export function propsKitPictures(manifest, bin) {
  const n = manifest.texels, base = PROPS_KIT_SHEETS.map((s) => new Uint8Array(bin, manifest.sheets[s].at, manifest.sheets[s].bytes));
  const pics = new Map();
  base.forEach((data, record) => pics.set(record, { width: n, height: n, data }));
  // a tint starts from the sheet as painted (tintBases), not the graded one, so gold coins stay gold
  const plain = (/** @type {string} */ s) => { const r = manifest.tintBases?.[s]; return r ? new Uint8Array(bin, r.at, r.bytes) : base[PROPS_KIT_SHEETS.indexOf(/** @type {any} */ (s))]; };
  manifest.tints.forEach((/** @type {any} */ tt, i) => { const src = plain(tt.sheet); pics.set(PROPS_KIT_SHEETS.length + i, { width: n, height: n, data: tintSheet(src, tt.tint, lightLevel(src)) }); });
  return pics;
}

const url = (/** @type {string} */ file) => new URL(file, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;
/** @type {Map<number, any>} */
const _models = new Map();
/** @type {Map<number, any>} */
let _pictures = new Map();
/** @type {Promise<boolean>|null} */
let _loading = null;

/**
 * Reads the baked file once; resolves true when every piece and picture is served.
 * @param {{ fetchBytes?: ((file: string) => Promise<ArrayBuffer>) | null }} [o]
 */
export function loadPropsKit({ fetchBytes = null } = {}) {
  _loading ??= (async () => {
    const get = fetchBytes ?? (async (/** @type {string} */ file) => { const r = await fetch(url(file)); if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); });
    const manifest = JSON.parse(new TextDecoder().decode(await get(PROPS_KIT_FILES.manifest)));
    const bin = await get(PROPS_KIT_FILES.bin);
    for (const p of PROPS_KIT_PIECES) if (manifest.pieces[p.id]) _models.set(p.model, unpackPropsKitPiece(manifest.pieces[p.id], bin, p.name));
    _pictures = propsKitPictures(manifest, bin);
    return true;
  })().catch((e) => { console.warn('[decor] the kit pieces', e?.message ?? e); return false; });
  return _loading;
}
/** A kit piece's model once loaded, else null (asked again later, never cached as missing). @param {number} id */
export const propsKitModel = (id) => _models.get(Number(id)) ?? null;

/** Their catalogue entries: offered wherever furniture is, at the size price. */
export function propsKitEntries() {
  return Object.freeze(PROPS_KIT_PIECES.map(({ id, model }) => {
    const key = decorKey({ model }), kind = id === 'narrowbed' ? 'bed' : 'furniture';
    const { group, also } = decorNaming(key, kind);
    return Object.freeze({ key, model, flat: null, kind, name: NAMES[id](), count: 0, storage: false, light: null, from: 'room', outside: false, nude: false, group, also });
  }));
}

let registered = false;
/**
 * Registers the pieces and their pictures once, and starts reading the baked file in a page (or with `fetchBytes`);
 * later calls return 0. A piece asked for before the file is read waits for it (customModels.js `ready`).
 * @param {{ fetchBytes?: ((file: string) => Promise<ArrayBuffer>) | null }} [o]
 */
export function registerPropsKit({ fetchBytes = null } = {}) {
  if (registered) return 0;
  registered = true;
  const ready = fetchBytes || globalThis.document ? loadPropsKit({ fetchBytes }) : null;
  for (const { model } of PROPS_KIT_PIECES) registerCustomModel(model, () => propsKitModel(model), () => true, { climateFree: true, ready });
  const entries = [];
  for (let record = 0; record < PROPS_KIT_SHEETS.length + PROPS_KIT_RECORDS; record++) {
    entries.push({
      archive: PROPS_KIT_ARCHIVE, record, frame: 0, standIn: true, fileName: `props-kit-${PROPS_KIT_ARCHIVE}_${record}`,
      build: async () => { await ready; const p = _pictures.get(record); return p ? dfLook({ ...p, data: new Uint8Array(p.data) }, lookSeed(PROPS_KIT_ARCHIVE, record)) : null; },
    });
  }
  addVendorTextures(entries);
  return PROPS_KIT_PIECES.length;
}
/** For tests. */
export function _resetPropsKit() { registered = false; _loading = null; _models.clear(); _pictures = new Map(); }
