// @ts-check
// Phase 2: whether the local player is in a fight. A fight starts on a blow landed or taken, a parry or a dodged
// blow, and ends `calmS` after the last one, or `calmAfterKillS` after a kill once no live foe is near. Readers: the
// fight music (audio/combatScore.js), the calm HUD (ui/enhancedHud.js) and the view (player/moveFeel.js). Off with
// the combatMusic preference, which turns all three back to how they were.
import { registerAttackResolutionListener, registerPlayerStruckListener } from './formulas.js';
import { playerDoor } from '../player/playerDoor.js';
import { getPref } from '../ui/uiPrefs.js';

export const COMBAT_STATE = Object.freeze({ calmS: 8, calmAfterKillS: 2.5, nearM: 25 });
export const COMBAT_STATE_PREF = 'combatMusic';

const nowS = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

let _last = -Infinity, _since = -Infinity, _killAt = -Infinity, _onAt = -Infinity, _on = true;

const prefOn = (now) => {
  if (now - _onAt > 0.5) { _onAt = now; _on = getPref(COMBAT_STATE_PREF) !== false; }
  return _on;
};

/** A fight beat: a blow landed or taken, a parry, a dodge that saved the player. */
export function noteFight(now = nowS()) {
  if (!(now - _last < COMBAT_STATE.calmS)) _since = now;
  _last = now;
}

/** A foe the player struck died. */
export function noteKill(now = nowS()) { noteFight(now); _killAt = now; }

/** True when a live hostile foe stands within `nearM` of the player. */
function foeNear() {
  const door = playerDoor(), feet = door?.feet?.();
  if (!feet) return false;
  for (const f of door?.foes?.() ?? []) {
    if (!f || f.dead || f.entity?.health <= 0 || f.ai?.isHostile === false) continue;
    const at = f.ai?.feet;
    if (at && Math.hypot(at[0] - feet[0], at[2] - feet[2]) <= COMBAT_STATE.nearM) return true;
  }
  return false;
}

/** True while the player is in a fight. */
export function combatEngaged(now = nowS()) {
  if (!prefOn(now) || !(now - _last < COMBAT_STATE.calmS)) return false;
  if (_killAt >= _last && now - _killAt >= COMBAT_STATE.calmAfterKillS && !foeNear()) { _last = -Infinity; return false; }
  return true;
}

/** Seconds since this fight began, or 0 out of one. */
export const fightSeconds = (now = nowS()) => (combatEngaged(now) ? now - _since : 0);

export function resetCombatState() { _last = -Infinity; _since = -Infinity; _killAt = -Infinity; _onAt = -Infinity; }

registerAttackResolutionListener('combat-state', (r) => {
  const att = r?.attacker, tgt = r?.target;
  if (!att?.isPlayer || att.peer || !tgt || tgt.isPlayer) return;
  if (r.hit && r.damage > 0 && Number.isFinite(tgt.health) && tgt.health - r.damage <= 0) noteKill();
  else noteFight();
});
registerPlayerStruckListener('combat-state', (attacker, target) => {
  if (target?.peer || !attacker || attacker.isPlayer) return;
  noteFight();
});
