// @ts-check
import { ENEMY_BASICS, registerEnemyRows } from './enemyBasics.js';
import { MOBILE_TYPES } from './mobileTypes.js';
import { registerCustomCareerTemplate } from './customEnemies.js';
import { loadEnemyCareer } from './enemyEntity.js';
import { registerForcedGender } from './mobileUnit.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerBillboardXml } from '../world/billboardXml.js';
import { APP_ROOT } from '../platform/appRoot.js';
import {
  SPELLKNIFE, SPELLKNIFE_LEVEL, SPELLKNIFE_MAX_HEALTH,
  BLINK_READY_RECORD, BLINK_ARRIVAL_RECORD, SPELLKNIFE_DEFEAT_RECORD,
} from './spellknife.js';

const ARCHIVE = 9950;
let installed = false;

export function installSpellknife() {
  if (installed) return;
  installed = true;

  const base = MOBILE_TYPES.OrcSergeant;
  registerEnemyRows([[SPELLKNIFE, {
    ...ENEMY_BASICS[base],
    maleTexture: ARCHIVE,
    femaleTexture: ARCHIVE,
    corpseTexture: { archive: ARCHIVE, record: SPELLKNIFE_DEFEAT_RECORD },
    minHealth: 66,
    maxHealth: SPELLKNIFE_MAX_HEALTH,
    level: SPELLKNIFE_LEVEL,
    armorValue: 4,
    weight: 12,
    minDamage: 6,
    maxDamage: 14,
    hasIdle: true,
    lootTableKey: 'B',
    primaryAttackAnimFrames: [0, 0, -1, 1, 1],
  }]]);
  registerCustomCareerTemplate(SPELLKNIFE, { name: 'Spellknife Assassin', load: (fetchBytes) => loadEnemyCareer(MOBILE_TYPES.Assassin, fetchBytes) });
  registerForcedGender((type) => type === SPELLKNIFE ? 'female' : null);

  const entries = [];
  const scales = {};
  const images = new Map();
  const addFrame = (record, frame, name) => {
    const load = () => {
      if (!images.has(name)) {
        images.set(name, fetch(new URL(`art/bunnyfall-spellknife/${name}.png`, APP_ROOT)).then(async (response) => {
          if (!response.ok) throw new Error(`Spellknife Assassin sprite ${name}: ${response.status}`);
          return new Uint8Array(await response.arrayBuffer());
        }).catch((error) => { images.delete(name); throw error; }));
      }
      return images.get(name);
    };
    entries.push({ archive: ARCHIVE, record, frame, map: 'Albedo', standIn: true, readOnly: true,
      fileName: `${ARCHIVE}_${record}-${frame}`, load });
    scales[record] = [0.53, 0.53];
  };

  for (let facing = 0; facing < 5; facing++) {
    const side = facing < 3 ? 'front' : 'back';
    for (let frame = 0; frame < 3; frame++) addFrame(facing, frame, `walk-${side}-${frame}`);
    for (let frame = 0; frame < 2; frame++) addFrame(5 + facing, frame, `attack-${side}-${frame}`);
    addFrame(10 + facing, 0, `idle-${side}`);
    addFrame(15 + facing, 0, `idle-${side}`);
  }
  addFrame(BLINK_READY_RECORD, 0, 'blink-ready');
  addFrame(BLINK_ARRIVAL_RECORD, 0, 'blink-arrival');
  addFrame(SPELLKNIFE_DEFEAT_RECORD, 0, 'defeat-front');
  addFrame(SPELLKNIFE_DEFEAT_RECORD + 1, 0, 'defeat-back');
  addVendorTextures(entries);
  registerBillboardXml('bunnyfall-spellknife', { [ARCHIVE]: scales });
}
