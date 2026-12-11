// @ts-check
// WEAPON KITS: every number of the five family kits (long blade, axe, blunt, archery, hand-to-hand) in one place.
// Every value here is a placeholder awaiting the owner's balance review (weapon identities pass, 2026-12-11).
// Seconds are wall-clock seconds; shares are fractions of the blow that triggered the effect.
export const KITS = Object.freeze({
  // Long blade, the Sword Saint (longBlade.js).
  edge: Object.freeze({
    max: 3, fadeS: 10,
    flowPerPip: 4,          // landed swings that change direction from the last one, per pip
    perPip: 0.2,            // ability power per pip spent
    light: Object.freeze({ share: 0.25, delayS: 0.8, lengthM: 4, halfWidthM: 0.7 }),   // Sword Light, per pip spent
    riposte: Object.freeze({ windowS: 0.7, keep: 0.3, staggerS: 0.6 }),
    saberRun: 3,            // saber: hits in a row on one foe for a pip
  }),
  // Axe, the Reaver (axe.js).
  rend: Object.freeze({ max: 5, fadeS: 10, markStacks: 2, bleedShare: 0.05, tickS: 1, finisherPerStack: 0.04 }),
  fury: Object.freeze({ takenScale: 4, dealtPerHit: 0.04, heal: 0.15, warAxeTaken: 2 }),
  bloodrush: Object.freeze({ max: 3, cooldownMs: 3000, speedPct: 8, seconds: 6, creditS: 1.5 }),
  headsman: Object.freeze({ below: 0.12 }),
  holdLine: Object.freeze({ keep: 0.75, hitWindowS: 3 }),
  // Blunt, the Juggernaut (blunt.js). Daze filled per hit by template; a hit in a wind-up fills double.
  daze: Object.freeze({
    fill: Object.freeze({ 124: 0.34, 126: 0.5, 125: 0.4, 514: 0.2, 115: 0.3 }), other: 0.3,
    windup: 2, seconds: 1.5, fadeS: 8, immuneS: 4,
  }),
  shatter: Object.freeze({ seconds: 6, maceSeconds: 10, pierce: 0.25 }),
  aftershock: Object.freeze({ radiusM: 3, share: 0.3, dazeShare: 0.5 }),
  unstoppable: Object.freeze({ keep: 0.8 }),
  earthshaker: Object.freeze({ radiusM: 4, chainMost: 6 }),
  // Archery, the Ranger (archery.js).
  focus: Object.freeze({ max: 3, farM: 20, stillS: 1.5, fadeS: 12, hitLoss: 1 }),
  quarry: Object.freeze({ seconds: 12, bonus: 0.1 }),
  tumble: Object.freeze({ nearM: 3, windowS: 1, along: 7, up: 3.2, cooldownS: 4 }),
  trick: Object.freeze({
    shadowS: 3,
    comet: Object.freeze({ lengthM: 40, halfWidthM: 0.9, share: 0.6 }),
    split: Object.freeze({ count: 3, radiusM: 10, share: 0.5 }),
    earth: Object.freeze({ radiusM: 5, knock: 30 }),
  }),
  // Hand-to-hand, the Monk (handToHand.js).
  momentum: Object.freeze({
    max: 10, dmgPer: 0.03, speedPer: 0.02, glanceGain: 2, hitLoss: 2, idleS: 5, drainPerS: 1,
    kiAt: 5, kiFatigue: 1 /* fatigue points */, flowS: 6, flowShare: 0.5, flowRadiusM: 3, ironBodyMost: 0.1,
  }),
  dragon: Object.freeze({ radiusM: 3, staggerS: 1, knock: 34 }),
});

/** War axe guards that Hold the Line instead of raising a shield (axe.js, rig.js). */
export const HOLD_LINE_IDS = Object.freeze(new Set(['weapon.war-axe.brace-and-hew', 'weapon.war-axe.iron-root', 'weapon.war-axe.mountainfall']));
