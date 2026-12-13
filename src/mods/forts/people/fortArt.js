// @ts-check
// BUNNYFALL: Forts of Daggerfall's people in the enemy table (FortSoldierRegistry.Register, FortSoldiers.cs): one row,
// career and sprite archive per kind in fortKinds.js. Installed only while the setting `fortsofdaggerfall / Enabled` is on.
// The frames are cut from public/art/forts-of-daggerfall/<id>.png (tools/fortSoldierSprites.mjs) on first draw.
import { ENEMY_BASICS, registerEnemyRows } from '../../../characters/enemyBasics.js';
import { MOBILE_TYPES } from '../../../characters/mobileTypes.js';
import { registerCustomCareerTemplate } from '../../../characters/customEnemies.js';
import { loadClassCareer, loadMonsterCareer } from '../../../characters/enemyEntity.js';
import { registerForcedGender } from '../../../characters/mobileUnit.js';
import { addVendorTextures, decodePng } from '../../../render/textureReplacement.js';
import { APP_ROOT } from '../../../platform/appRoot.js';
import { FORT_CORPSE_RECORD, fortKind, fortKindIds, isArcher, leaderLook, HOUND, BODIUS } from './fortKinds.js';
import { fortRow } from './fortPeopleLaw.js';

const ART = 'art/forts-of-daggerfall/';

let installed = false;
/** @type {Promise<Record<string, { w: number, h: number, f: number[][] }>> | null} */
let indexLoad = null;
/** @type {Map<number, Promise<{ width: number, height: number, data: Uint8Array }>>} */
const sheets = new Map();

const fetchBytes = async (/** @type {string} */ path) => {
  const r = await fetch(new URL(path, APP_ROOT));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
const sheetOf = (/** @type {number} */ id) => {
  if (!sheets.has(id)) sheets.set(id, fetchBytes(`${ART}${id}.png`).then(decodePng).catch((e) => { sheets.delete(id); throw e; }));
  return /** @type {Promise<any>} */ (sheets.get(id));
};
/** A frame cut from its sheet, top-down RGBA as decodePng gives. */
async function frameOf(/** @type {number} */ id, /** @type {number[]} */ [, , x, y, w, h]) {
  const img = await sheetOf(id);
  const out = new Uint8Array(w * h * 4);
  for (let r = 0; r < h; r++) out.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  return { width: w, height: h, data: out };
}

/** The classic class (or monster) each kind's career is read from. */
function careerOf(/** @type {any} */ kind) {
  const base = MOBILE_TYPES[kind.base];
  return base >= 128
    ? { kind: 'class', load: (/** @type {Function} */ f) => loadClassCareer(base - 128, f) }
    : { kind: 'monster', load: (/** @type {Function} */ f) => loadMonsterCareer(base, f) };
}

/**
 * Registers every kind's row, career and frames. Safe to call again.
 * @param {{ index?: Record<string, { w: number, h: number, f: number[][] }> }} [o] the sheet index, when already read
 */
export function installFortPeople(o = {}) {
  if (installed) return;
  installed = true;
  const rows = [];
  for (const id of fortKindIds()) {
    const kind = fortKind(id);
    if (!kind) continue;
    const base = ENEMY_BASICS[String(MOBILE_TYPES[kind.base])];
    rows.push([id, fortRow(base, kind, { archer: isArcher(id), look: leaderLook(id), hound: id === HOUND, bodius: id === BODIUS, record: FORT_CORPSE_RECORD })]);
    const career = careerOf(kind);
    registerCustomCareerTemplate(id, { name: kind.name, kind: /** @type {'class'|'monster'} */ (career.kind), load: career.load });
  }
  registerEnemyRows(rows);
  registerForcedGender((type) => (fortKind(type) ? (fortKind(type)?.female ? 'female' : 'male') : null));
  indexLoad = o.index ? Promise.resolve(o.index) : fetchBytes(`${ART}index.json`).then((b) => JSON.parse(new TextDecoder().decode(b)));
  indexLoad.then((index) => {
    const entries = [];
    for (const id of fortKindIds()) {
      const kind = fortKind(id), sheet = index[String(kind?.role === 'outlaw' ? id - (1481 - 1269) : id)];
      if (!kind || !sheet) continue;
      for (const fr of sheet.f) {
        const sheetId = kind.role === 'outlaw' ? id - (1481 - 1269) : id;
        entries.push({ archive: kind.archive, record: fr[0], frame: fr[1], map: 'Albedo', standIn: true, readOnly: true,
          fileName: `fort-${id}_${fr[0]}-${fr[1]}`, build: () => frameOf(sheetId, fr) });
      }
    }
    addVendorTextures(entries);
  }).catch((e) => console.warn('[forts] the soldiers\' sprite index would not load:', e?.message ?? e));
}
/** Settles once the frames are registered (the probes wait on it). */
export const fortArtReady = () => indexLoad ?? Promise.resolve(null);
