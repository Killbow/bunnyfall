// Enemy fall damage and animation speed divisor for outdoor enemies, city guards, and dungeons.

import { FALL_DAMAGE_THRESHOLD, FALL_HP_PER_METRE } from '../player/motor.js';
import { SOUND } from '../audio/soundClips.js';
import { bloodHit } from '../combat/bloodDecals.js';
import { ENEMY_BASICS } from './enemyBasics.js';
import { liveStat } from './statMods.js';

/**
 * @param {any} entity
 * @returns {number}
 */
export function foeFrameSpeedDivisor(entity) {
  return Math.max(1, Math.trunc((entity.stats?.speed ?? 50) / Math.max(8, liveStat(entity, 'speed'))));
}

/**
 * @param {any} foe
 * @param {{ audio: any, hitEffects: any, damage: Function, mark?: boolean, strictAudio?: boolean }} opts
 * @returns {boolean}
 */
export function applyFoeFallDamage(foe, { audio, hitEffects, damage, mark = false, strictAudio = false }) {
  if (foe.ai.landedFall > 0 && !foe.dead) {
    const dmg = Math.trunc(FALL_HP_PER_METRE * (foe.ai.landedFall - FALL_DAMAGE_THRESHOLD));
    foe.ai.landedFall = 0;
    if (dmg > 0) {
      if (strictAudio) audio.play3d(SOUND.FallDamage, [foe.ai.feet[0], foe.ai.feet[1], foe.ai.feet[2]], 1, { maxDistance: 16 });
      else audio?.play3d?.(SOUND.FallDamage, [foe.ai.feet[0], foe.ai.feet[1], foe.ai.feet[2]], 1, { maxDistance: 16 });
      hitEffects?.showBloodSplash(0, foe.ai._centre(), null, mark ? { ...bloodHit(dmg, foe.entity), markIndex: foe.bloodIndex ?? ENEMY_BASICS[foe.mobileType]?.bloodIndex ?? 0 } : bloodHit(dmg, foe.entity));
      damage(foe, dmg, null, null, { fromPlayer: false });
      return !!foe.dead;
    }
  }
  return false;
}
