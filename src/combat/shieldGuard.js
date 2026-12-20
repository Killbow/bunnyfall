// @ts-check
// F3 (D-3 b): the held guard and its timed parry, for the local player; a shield's, else (phase 2) the weapon's. The weapon rig steps the guard each
// frame from the held `Guard` action (stepGuard); the guard then answers a foe's blow in three places: its keep is a
// guard registrant at the blow-taken door, the struck listener spends poise and fatigue (or takes a parry and holds
// the attacker), and the parried blow is turned aside at the player door as an evasion.
// Numbers: balance/defence.js DEFENCE.SHIELD_GUARD. Design: docs/archive/renaissance/work/F3-active-defence.md.
// Card: tools/codex/cards/shield-guard-and-parry.md.
import { DEFENCE } from './balance/defence.js';
import { registerBlowTakenMod } from './blowTaken.js';
import { registerPlayerStruckListener } from './formulas.js';
import { registerPlayerBlowEvasion } from '../characters/playerEntity.js';
import { heldShield } from './meleeRework.js';
import { equipTableOf, EQUIP_SLOTS, getItemHands } from '../characters/equip.js';
import { ITEM_HANDS } from '../characters/equipTable.js';
import { weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import { foeOf, holdFoe, localPlayer, kitNow } from './kits/kitCore.js';
import { breakWindup } from '../ai/tactics.js';
import { tacticsNow } from '../ai/tacticsClock.js';
import { playerDoor } from '../player/playerDoor.js';
import { PARRY_1 } from './hostCombat.js';
import { t } from '../ui/textManager.js';
import { parryHoldFields } from './parryRelay.js';

const P = DEFENCE.SHIELD_GUARD;
// A struck listener's parry reaches the door's evasion within the same hit; this bounds how stale it may be.
const PARRY_HANDOFF_S = 0.25;
// A telegraph landing's effect (`ai._blowFx`) counts for the blow struck within this long of it.
const BLOW_FX_FRESH_S = 0.5;

/** @returns {any} */
const fresh = () => ({ up: false, upAt: -Infinity, downAt: -Infinity, poise: P.poise, hitAt: -Infinity, brokenUntil: -Infinity, parryUntil: -Infinity, parried: null, parryOpen: false, owed: 0, parries: 0, breaks: 0 });
let G = fresh();

/** The guard's live state, for the HUD and tests. */
export const guardState = () => G;
export function resetGuard() { G = fresh(); }

/** The guard a weapon gives without a shield: 'twoHanded', 'oneHanded', 'unarmed', or null for a bow. @param {any} item */
export function weaponGuardKind(item) {
  if (!item) return 'unarmed';
  if (item.currentCondition <= 0) return 'unarmed';
  if (weaponSkillUsed(item.templateIndex) === SKILLS.Archery) return null;
  return getItemHands(item) === ITEM_HANDS.Both ? 'twoHanded' : 'oneHanded';
}

/** The share of a blow the raised guard lets through: the shield's, else the weapon's; null for a bow. @param {any} entity */
export function guardKeepOf(entity) {
  const s = heldShield(entity);
  if (s) return /** @type {Record<number, number>} */ (P.keep)[s.templateIndex] ?? null;
  const kind = entity ? weaponGuardKind(equipTableOf(entity)?.[EQUIP_SLOTS.RightHand] ?? equipTableOf(entity)?.[EQUIP_SLOTS.LeftHand] ?? null) : null;
  return kind ? P.weaponKeep[kind] : null;
}

/** True while the raised guard is a weapon's or bare hands', not a shield's. @param {any} entity */
export const weaponGuarding = (entity) => G.up && !heldShield(entity);

/**
 * One frame of the guard. `want`: the Guard action is held; `able`: nothing else holds the hands.
 * @param {any} entity @param {{ want: boolean, able: boolean, dt: number, now?: number }} o
 */
export function stepGuard(entity, { want, able, dt, now = kitNow() }) {
  if (now >= G.hitAt + P.regenDelayS && now >= G.brokenUntil) G.poise = Math.min(P.poise, G.poise + P.regenPerS * Math.max(0, dt));
  const can = !!want && !!able && localPlayer(entity) && guardKeepOf(entity) != null && now >= G.brokenUntil && (entity.fatigue ?? 0) >= P.blockFatigue;
  if (can && !G.up) {
    G.up = true; G.upAt = now;
    G.parryUntil = now - G.downAt >= P.rearmS ? now + P.parryS : -Infinity;
  } else if (!can && G.up) lower(now);
  if (G.up && dt > 0) spendFatigue(entity, P.holdFatiguePerS * dt);
  G.parryOpen = G.up && now < G.parryUntil;
  return G;
}

function lower(now) { G.up = false; G.downAt = now; G.parryUntil = -Infinity; }

function spendFatigue(entity, n) {
  G.owed += n;
  const whole = Math.floor(G.owed);
  if (whole > 0) { G.owed -= whole; entity.fatigue = Math.max(0, (entity.fatigue ?? 0) - whole); }
}

/** The blow-taken guard: the shield's keep while the guard is up, for a foe's melee blow or arrow on the local player. */
export function guardTaken(attacker, target, _weapon, info) {
  if (!G.up || !localPlayer(target) || !attacker || attacker.isPlayer || info?.kind === 'spell') return 1;
  return guardKeepOf(target) ?? 1;
}

/** The telegraph effect of the blow a foe is landing, when fresh: `{ iron, mult }`. @param {any} foe */
function landingOf(foe) {
  const ai = foe?.ai, fx = ai?._blowFx;
  if (!fx || !(tacticsNow() - fx.at <= BLOW_FX_FRESH_S)) return { iron: false, mult: 1 };
  return { iron: !!fx.iron, mult: Number(ai._blowMult) > 0 ? ai._blowMult : 1 };
}

/**
 * A foe's blow struck the local player (damage after the guard): a parry inside the window, else poise and fatigue.
 * @param {any} attacker @param {any} target @param {number} damage @param {number} [now]
 */
export function guardStruck(attacker, target, damage, now = kitNow()) {
  if (!G.up || !localPlayer(target) || !attacker || attacker.isPlayer || !(damage > 0)) return null;
  const foe = foeOf(attacker);
  const land = landingOf(foe);
  if (now < G.parryUntil && !land.iron) {
    G.parryUntil = -Infinity; G.parried = { at: now }; G.parries++;
    if (foe) {
      breakWindup(foe.ai);
      // A puppet is held by its owner (parryRelay.js); the request names the parried blow.
      if (!holdFoe(foe, P.holdS)) { const ask = parryHoldFields(foe.ai); if (ask) playerDoor()?.toFoeOwner?.(foe, ask); }
    }
    const door = playerDoor(), feet = door?.feet?.();
    if (feet) door?.sfx?.(PARRY_1, feet);
    door?.say?.(t('combat.parried', 'Parried!'));
    return 'parry';
  }
  return spendGuard(target, damage, land, now);
}

/**
 * C2: a party mate behind my raised shield took a covered blow (`damage` after the cover): I pay for it as for a blow
 * on my own guard - poise and fatigue, and it can break the guard. No parry. False with the guard down.
 * @param {any} entity @param {number} damage @param {number} [now]
 */
export function guardCovered(entity, damage, now = kitNow()) {
  if (!G.up || !localPlayer(entity) || !(damage > 0)) return false;
  return spendGuard(entity, damage, { iron: false, mult: 1 }, now);
}

function spendGuard(target, damage, land, now) {
  const health = Math.max(1, Number(target.maxHealth) || 100);
  G.poise -= (damage * land.mult / health) * P.poisePerHealth * (land.iron ? P.ironPoise : 1);
  G.hitAt = now;
  spendFatigue(target, P.blockFatigue);
  if (G.poise > 0) return 'guard';
  G.poise = P.poise; G.brokenUntil = now + P.brokenS; G.breaks++;
  lower(now);
  playerDoor()?.say?.(t('combat.guardBroken', 'Your guard is broken!'));
  return 'broken';
}

/** The player door's evasion: the blow just parried does no harm. @param {any} entity */
export function parryEvades(entity, now = kitNow()) {
  if (!localPlayer(entity) || !G.parried || !(now - G.parried.at <= PARRY_HANDOFF_S)) return false;
  G.parried = null;
  return true;
}

registerBlowTakenMod('shield-guard', guardTaken, { guard: true });
registerPlayerStruckListener('shield-guard', (attacker, target, damage) => { guardStruck(attacker, target, damage); });
registerPlayerBlowEvasion('shield-parry', (entity) => parryEvades(entity));
