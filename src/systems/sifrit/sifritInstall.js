// @ts-check
import { ENEMY_BASICS, registerEnemyRows } from '../../characters/enemyBasics.js';
import { registerCustomCareerTemplate, registerCustomEnemyName } from '../../characters/customEnemies.js';
import { loadMonsterCareer } from '../../characters/enemyEntity.js';
import { addVendorTextures } from '../../render/textureReplacement.js';
import { APP_ROOT } from '../../platform/appRoot.js';
import { SIFRIT_ID, SIFRIT_NAME, SIFRIT_MUMMY, SIFRIT_ARCHIVE, SIFRIT_RECORDS } from './sifritLaw.js';

// BUNNYFALL: one picture per facing, as a monster's five records per animation (mobileUnit.js MOVE_ANIMS): 0 front,
// 1 front three-quarter, 2 side, 3 back three-quarter, 4 back, all turned to the viewer's left; 5-7 are 3-1 mirrored.
// isBackFacing (enemyMotor.js) counts facings 3 and 4 as behind her, so her back shows exactly where a backstab lands.
export const SIFRIT_FACING_ART = Object.freeze(['sifrit.png', 'sifrit-front-quarter.png', 'sifrit-side.png', 'sifrit-back-quarter.png', 'sifrit-back.png']);
export const sifritArtUrl = (root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/', facing = 0) => new URL(`art/bunnyfall-sifrit/${SIFRIT_FACING_ART[facing] ?? SIFRIT_FACING_ART[0]}`, root).href;

export function sifritRow(mummy = ENEMY_BASICS[SIFRIT_MUMMY]) {
  const row = { ...structuredClone(mummy) };
  delete /** @type {any} */ (row).id;
  return Object.assign(row, {
    maleTexture: SIFRIT_ARCHIVE, femaleTexture: SIFRIT_ARCHIVE,
    // A staff event's health multiplier reads this row; her real health is sifritHpFor(1), set by promoteStaffBoss.
    minHealth: 8400, maxHealth: 8400,
    level: 30, armorValue: 0,
    minDamage: 0, maxDamage: 0,   // she does not melee: her blows are the script's (sifritDirector.js)
    hasIdle: false, primaryAttackAnimFrames: [0, -1, 0],
    weight: 0, canOpenDoors: true, seesThroughInvisibility: true,
    soulPts: 30000, mapChance: 0,
  });
}

// Runs once, before the archives load.
let _installed = false;
export function installSifrit({ fetchBytes = null } = {}) {
  if (_installed) return false;
  _installed = true;
  registerEnemyRows([[SIFRIT_ID, sifritRow()]]);
  registerCustomCareerTemplate(SIFRIT_ID, { name: SIFRIT_NAME, load: (/** @type {any} */ fetch) => loadMonsterCareer(SIFRIT_MUMMY, fetch) });
  registerCustomEnemyName((id) => (id === SIFRIT_ID ? SIFRIT_NAME : null));
  const loadFacing = (/** @type {number} */ facing) => (fetchBytes ? () => fetchBytes(facing) : async () => {
    const r = await fetch(sifritArtUrl(undefined, facing));
    if (!r.ok) throw new Error(`[SIFRIT] ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const loads = SIFRIT_FACING_ART.map((_, facing) => loadFacing(facing));
  const entries = [];
  for (let record = 0; record < SIFRIT_RECORDS; record++) entries.push({ archive: SIFRIT_ARCHIVE, record, frame: 0, map: 'Albedo', standIn: true, readOnly: true, fileName: `${SIFRIT_ARCHIVE}_${record}-0`, load: loads[record % 5] });
  addVendorTextures(entries);
  return true;
}
