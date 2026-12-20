// @ts-check
// R4 (fix plan R4.1-R4.2, 13 WP-21 defence half and C4, owner decision D2): THE DEFENCE NUMBERS - every bound R4 puts on the
// defending side, as one frozen table and the curves they use. A leaf like ./offence.js: its readers
// (src/combat/core/playerDoor.js, src/combat/pcaao.js, src/combat/glance.js) sit under modules balanceConfig.js imports.
import { hyperbolicAboveKnee } from './offence.js';

export const DEFENCE = Object.freeze({
  // R4.1 (D2, 13 A3/A5): the player's guards compose into one keep (percentage guard registries, shield-block share,
  // racial guard, Bulwark, evasions as expected value) and that keep passes a smooth floor: a keep down to `kneeKeep`
  // stays whole; below it the curve bends towards `floor` and reaches it only when nothing would get through.
  // The curve works on -ln(keep), where multiplying guards add, with the same hyperbola as the offence composite.
  GUARD: Object.freeze({ floor: 0.15, kneeKeep: 0.40 }),
  // A player's Shield spell takes a blow after armor and guards, but always at least this share of the unguarded blow.
  SPELL_SHIELD_LEAST_SHARE: 0.5,
  // R4.2 (13 A3, C4): PCAAO armour against a player. Today's rows keep 18-19% of a blow on end-game plate; the target is
  // ~35%. A keep down to `kneeKeep` (leather, chain, low plate) is whole; below it the keep bends towards `leastKeep`.
  ARMOUR: Object.freeze({ kneeKeep: 0.55, leastKeep: 0.25 }),
  // R4.2 (13 A5, C4, spec A RT-05; STA-02): Dodging and Agility turn a foe's landed blow into a glance (`share` of it
  // lands) instead of moving PCAAO's to-hit sum. Reflex = `dodgeWeight * Dodging / 100 + agilityWeight * (AGI - 50) / 50`,
  // whole up to 1 (Dodging 100, AGI 100) and bending towards 1 + `reflexSpan` past it (R3 already bounds Dodging's
  // to-hit part). Chance = `atFull * reflex * (1 - wornArmourKg / weightKg)`: 44% unarmoured, ~25% in a leather suit
  // (12.25 kg), ~5% in chain (24.75 kg), none in plate from 28 kg.
  GLANCE: Object.freeze({ share: 0.25, atFull: 0.44, dodgeWeight: 0.75, agilityWeight: 0.25, reflexSpan: 0.25, weightKg: 28 }),
  // F3 (D-3 b, docs/archive/renaissance/work/F3-active-defence.md): the held shield guard and its timed parry. `keep`: the share
  // of a foe's blow a raised shield lets through, by shield template. Poise: a guarded blow costs the damage that got
  // through as a share of maximum health times `poisePerHealth` (times the telegraph multiplier, iron blows `ironPoise`
  // more); at zero the guard breaks for `brokenS`. Fatigue in classic units (a swing costs 8). The parry window opens
  // for `parryS` on a raise after at least `rearmS` down, and a parried attacker is held for `holdS`.
  SHIELD_GUARD: Object.freeze({
    keep: Object.freeze({ 109: 0.55, 110: 0.45, 111: 0.35, 112: 0.25 }),
    poise: 100, poisePerHealth: 400, ironPoise: 2, regenPerS: 30, regenDelayS: 1, brokenS: 1.5,
    blockFatigue: 24, holdFatiguePerS: 16,
    parryS: 0.2, rearmS: 0.5, holdS: 1,
    // Phase 2 (2026-12-20): with no shield, a melee weapon or bare hands guard too, letting more through than a shield.
    // Placeholders for the owner's tuning; bows and crossbows have no guard.
    weaponKeep: Object.freeze({ twoHanded: 0.5, oneHanded: 0.6, unarmed: 0.75 }),
  }),
  // Phase 2 (owner, 2026-12-20): a dodge costs nothing but waits `cooldownS` from its start, and is untouchable for
  // `iframeSPerM` seconds per metre travelled, at most `iframeMaxS`. A 1.2 m dodge (speed 50) gets 0.16 s, a 2.4 m one
  // 0.31 s. Placeholders for the owner's tuning.
  DODGE: Object.freeze({ cooldownS: 0.8, iframeSPerM: 0.13, iframeMaxS: 0.35 }),
  // R5.5 (13 C11, GAP-04): the kind of harm at the player door and what each meets. `blow`: a foe's landed blow (its
  // mark) or a champion's thorns; `spell`: hostile magic and any other unmarked harm (the default); `env`: the world's
  // harm - falls, traps, poison and survival ticks, sun and holy ground. Every kind meets the guard registries (each
  // power reads the kind and keeps to its own words) and the guard floor; `cap`: the hit caps after the floor
  // (Unyielding: "no single hit"); `oneShot`: the full-health guard. Drowning and resting in water stay SetHealth-style
  // writes (bypassShield), as in classic.
  KINDS: Object.freeze({
    blow: Object.freeze({ cap: true, oneShot: true }),
    spell: Object.freeze({ cap: true, oneShot: false }),
    env: Object.freeze({ cap: false, oneShot: false }),
  }),
});

const GUARD_KNEE_X = -Math.log(DEFENCE.GUARD.kneeKeep);
const GUARD_SPAN_X = Math.log(DEFENCE.GUARD.kneeKeep / DEFENCE.GUARD.floor);
const ARMOUR_KNEE_X = -Math.log(DEFENCE.ARMOUR.kneeKeep);
const ARMOUR_SPAN_X = Math.log(DEFENCE.ARMOUR.kneeKeep / DEFENCE.ARMOUR.leastKeep);

/** A keep through the log-space curve: whole down to the knee, then bending towards the knee's keep x e^-span. */
const bentKeep = (/** @type {number} */ keep, /** @type {number} */ kneeX, /** @type {number} */ spanX) => {
  if (!(keep < 1)) return Number.isFinite(keep) ? keep : 1;
  if (!(keep > 0)) return Math.exp(-(kneeX + spanX));
  return Math.exp(-hyperbolicAboveKnee(-Math.log(keep), kneeX, spanX));
};

/**
 * R4.1: the composite guard keep after the floor. Monotone, whole down to 0.40, never under 0.15 (0.15 only for a keep
 * of 0). A keep above 1 (a penalty such as Atronach's Pact) passes unchanged.
 * @param {number} rawKeep  the product of every guard's keep, evasion as expected value
 */
export const guardComposite = (rawKeep) => bentKeep(rawKeep, GUARD_KNEE_X, GUARD_SPAN_X);

/**
 * R4.2: the share of a blow PCAAO armour lets through to a player, after the curve: whole down to 0.55, then bending
 * towards 0.25 (end-game plate 0.19 -> ~0.35).
 * @param {number} keep  reduced / unreduced from the PCAAO rows (natural resistance included)
 */
export const armourKeepCurve = (keep) => bentKeep(keep, ARMOUR_KNEE_X, ARMOUR_SPAN_X);

/**
 * R4.2: the chance a landed blow glances off a player, from effective Dodging, live Agility and worn armour weight.
 * @param {number} dodging @param {number} agility @param {number} wornKg
 */
export function glanceChance(dodging, agility, wornKg) {
  const G = DEFENCE.GLANCE;
  const gate = 1 - Math.max(0, Number(wornKg) || 0) / G.weightKg;
  if (!(gate > 0)) return 0;
  const reflex = (G.dodgeWeight * Math.max(0, Number(dodging) || 0)) / 100 + (G.agilityWeight * ((Number(agility) || 0) - 50)) / 50;
  if (!(reflex > 0)) return 0;
  return G.atFull * hyperbolicAboveKnee(reflex, 1, G.reflexSpan) * Math.min(1, gate);
}

/** The asymptotes, for readers that show or check them. */
export const GUARD_FLOOR = DEFENCE.GUARD.floor;
export const ARMOUR_LEAST = DEFENCE.ARMOUR.leastKeep;
/** The most a glance chance can be (unarmoured, every reflex past the bend). */
export const GLANCE_MOST = DEFENCE.GLANCE.atFull * (1 + DEFENCE.GLANCE.reflexSpan);
