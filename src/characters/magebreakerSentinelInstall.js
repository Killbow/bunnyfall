// @ts-check
import { ENEMY_BASICS, registerEnemyRows } from './enemyBasics.js';
import { MOBILE_TYPES } from './mobileTypes.js';
import { registerCustomCareerTemplate } from './customEnemies.js';
import { loadMonsterCareer } from './enemyEntity.js';
import { registerForcedGender } from './mobileUnit.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerBillboardXml } from '../world/billboardXml.js';
import { APP_ROOT } from '../platform/appRoot.js';
import {
  MAGEBREAKER_SENTINEL, SENTINEL_LEVEL, SENTINEL_MAX_HEALTH,
  SENTINEL_CHARGE_READY_RECORD, SENTINEL_CHARGE_RECORD, SENTINEL_DEFEAT_RECORD,
} from './magebreakerSentinel.js';

const ARCHIVE = 9949;
let installed = false;

export function installMagebreakerSentinel() {
  if (installed) return;
  installed = true;

  const base = MOBILE_TYPES.OrcSergeant;
  registerEnemyRows([[MAGEBREAKER_SENTINEL, {
    ...ENEMY_BASICS[base],
    maleTexture: ARCHIVE,
    femaleTexture: ARCHIVE,
    corpseTexture: { archive: ARCHIVE, record: SENTINEL_DEFEAT_RECORD },
    minHealth: 85,
    maxHealth: SENTINEL_MAX_HEALTH,
    level: SENTINEL_LEVEL,
    armorValue: 2,
    weight: 40,
    minDamage: 7,
    maxDamage: 16,
    hasIdle: true,
    lootTableKey: 'B',
    primaryAttackAnimFrames: [0, 0, -1, 1, 1],
  }]]);
  registerCustomCareerTemplate(MAGEBREAKER_SENTINEL, { name: 'Magebreaker Sentinel', load: (fetchBytes) => loadMonsterCareer(base, fetchBytes) });
  registerForcedGender((type) => type === MAGEBREAKER_SENTINEL ? 'male' : null);

  const entries = [];
  const scales = {};
  const images = new Map();
  const addFrame = (record, frame, name) => {
    const load = () => {
      if (!images.has(name)) {
        images.set(name, fetch(new URL(`art/bunnyfall-magebreaker-sentinel/${name}.png`, APP_ROOT)).then(async (response) => {
          if (!response.ok) throw new Error(`Magebreaker Sentinel sprite ${name}: ${response.status}`);
          return new Uint8Array(await response.arrayBuffer());
        }).catch((error) => { images.delete(name); throw error; }));
      }
      return images.get(name);
    };
    entries.push({ archive: ARCHIVE, record, frame, map: 'Albedo', standIn: true, readOnly: true,
      fileName: `${ARCHIVE}_${record}-${frame}`, load });
    scales[record] = [0.69, 0.69];
  };

  for (let facing = 0; facing < 5; facing++) {
    const side = facing < 3 ? 'front' : 'back';
    for (let frame = 0; frame < 3; frame++) addFrame(facing, frame, `walk-${side}-${frame}`);
    for (let frame = 0; frame < 2; frame++) addFrame(5 + facing, frame, `attack-${side}-${frame}`);
    addFrame(10 + facing, 0, `idle-${side}`);
    addFrame(15 + facing, 0, `idle-${side}`);
  }
  addFrame(SENTINEL_CHARGE_READY_RECORD, 0, 'charge-ready');
  addFrame(SENTINEL_CHARGE_RECORD, 0, 'charge');
  addFrame(SENTINEL_DEFEAT_RECORD, 0, 'defeat-front');
  addFrame(SENTINEL_DEFEAT_RECORD + 1, 0, 'defeat-back');
  addVendorTextures(entries);
  registerBillboardXml('bunnyfall-magebreaker-sentinel', { [ARCHIVE]: scales });
}
