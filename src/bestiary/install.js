// @ts-check
// Installs every enabled kit file into the client: its enemy row (borrowed from its base enemy, with its own body),
// its career, its forced gender and its pictures. Called once at boot (scenes/shared.js). A file whose pictures fail
// to load is re-rowed onto its base enemy's sprite. Card: tools/codex/cards/bestiary-kit-overview.md.
import { ENEMY_BASICS, registerEnemyRows } from '../characters/enemyBasics.js';
import { registerCustomCareerTemplate } from '../characters/customEnemies.js';
import { loadMonsterCareer, loadClassCareer } from '../characters/enemyEntity.js';
import { registerForcedGender } from '../characters/mobileUnit.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerBillboardXml } from '../world/billboardXml.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { registry } from './registry.js';
import { installPictures, kitArchiveOf, POSE_ATTACK_FRAMES, POSE_RECORDS } from './pictures.js';
import { kitEnemyName } from './kitNames.js';

/** The enemy row a kit file stands on: its base enemy's, with the file's body, archive and loot. @param {any} file */
export function kitRow(file) {
  if (file.pictures.mode === 'base') return fallbackRow(file);   // its base enemy's sprites, by design
  const base = ENEMY_BASICS[file.base];
  const archive = kitArchiveOf(file), p = file.pictures, b = file.body;
  const corpse = p.mode === 'frames' ? p.corpse?.record : POSE_RECORDS.dead;
  return {
    ...base,
    maleTexture: archive,
    femaleTexture: archive,
    corpseTexture: Number.isInteger(corpse) ? { archive, record: corpse } : base.corpseTexture,
    minHealth: b.health[0],
    maxHealth: b.health[1],
    level: b.level[0],
    armorValue: b.armor,
    weight: b.weight,
    minDamage: b.damage[0],
    maxDamage: b.damage[1],
    hasIdle: true,
    lootTableKey: file.drops.table,
    primaryAttackAnimFrames: [...POSE_ATTACK_FRAMES],
  };
}

/** The row a file falls back to when its pictures fail: its own body on its base enemy's sprite. @param {any} file */
export function fallbackRow(file) {
  const base = ENEMY_BASICS[file.base], b = file.body;
  const own = file.pictures.mode === 'base' ? {
    ...base, minHealth: b.health[0], maxHealth: b.health[1], level: b.level[0], armorValue: b.armor, weight: b.weight,
    minDamage: b.damage[0], maxDamage: b.damage[1], lootTableKey: file.drops.table,
  } : kitRow(file);
  return { ...own, maleTexture: base.maleTexture, femaleTexture: base.femaleTexture, corpseTexture: base.corpseTexture,
    hasIdle: base.hasIdle, primaryAttackAnimFrames: base.primaryAttackAnimFrames };
}

let installed = false;
export function installBestiary() {
  if (installed) return;
  installed = true;
  const files = registry.all().filter((f) => registry.on(f));
  registerEnemyRows(files.map((f) => [f.id, kitRow(f)]));
  for (const f of files) {
    const loadBase = f.base >= 128 ? (fetchBytes) => loadClassCareer(f.base - 128, fetchBytes) : (fetchBytes) => loadMonsterCareer(f.base, fetchBytes);
    // Its base's career under its own name (the foe bar reads a monster's name from its career); the base's stays as is.
    const load = async (fetchBytes) => { const c = await loadBase(fetchBytes); return c && { ...c, name: kitEnemyName(f) ?? f.name }; };
    registerCustomCareerTemplate(f.id, { name: f.name, load, kind: f.base >= 128 ? 'class' : 'monster' });   // the id's bit 128 says nothing
    installPictures(f, { addVendorTextures, registerBillboardXml, root: APP_ROOT, fallBack: (file) => registerEnemyRows([[file.id, fallbackRow(file)]]) });
  }
  const genders = new Map(files.filter((f) => f.gender).map((f) => [f.id, f.gender]));
  if (genders.size) registerForcedGender((type) => genders.get(type) ?? null);
}
