// @ts-check
// R4 (fix plan R4.3-R4.5, 13 C5/C6/C10, owner decisions D13, D17, D20, D21): THE FOE NUMBERS - how a monster grows past
// its row's level, which table slots a low encounter may draw, how far place multipliers stack, what a boss lets each
// fighter take from it a second, and what an ally may deal. They live in this leaf because enemyEntity.js,
// encounterTableDoor.js, wildZone.js, the foe door and the relay's foeBounds.js read them, and the relay must not pull
// the client's modules in. balanceConfig.js re-exports FOES.

/** The smooth bound (D2), as offence.js has it: identity up to the knee, then bending towards `knee + span`. */
const bend = (x, knee, span) => (x > knee ? knee + (span * (x - knee)) / (span + (x - knee)) : x);

export const FOES = Object.freeze({
  // R4.3 (13 C5, ENM-02): a monster met at an encounter level above its row's level grows to that level: its level (so
  // its skills, spells and swing timer), and its health and blows by a share per level it grew. Class enemies already
  // take the encounter level; their blows stop growing where their skills reach 100 (level 14, ENM-13), so past
  // `classKnee` they take the same damage share per level. `levelMost` is the level cap (levelCap.js).
  CURVE: Object.freeze({ health: 0.18, damage: 0.1, classKnee: 14, levelMost: 45 }),
  // R4.3 (13 C5, ENM-03, D21): a drawn monster whose row level is past `encounter level + slack` gives its slot to the
  // nearest lower slot of the same table within the bound (else the classic table's). Replaces R1's interim S2.8.
  EARLY_SLOT: Object.freeze({ slack: 1 }),
  // R4.3 (13 C5, ENM-05): place multipliers (elite, champion, revenant, place threat, wild ring) stack as they did up to
  // the knee, then bend towards the most: health x8 -> x10 (a wild ring alone keeps its x5..x8), blows x5 -> x8 (ring 1
  // keeps x5, ring 4 x8 -> x6.5; an elite in ring 4, x24 before, x7.6). 13 C5 asked blows x4: that would put every ring
  // on one step, so the bound keeps them ordered under the wild's own top.
  PLACE: Object.freeze({ healthKnee: 8, healthMost: 10, damageKnee: 5, damageMost: 8 }),
  // R4.3 (D20 revisited): the enemy melee timer's level term reads the foe's own level (its grown level for a monster,
  // the encounter level for a class enemy), not the level of the player whose client runs it, and stops at 30.
  MELEE_TIMER_LEVEL_CAP: 30,
});

/**
 * What a monster of row level `rowLevel` becomes at encounter level `encounterLevel` (13 C5): its level, and its
 * health and blow factors. A class enemy (`isClass`) keeps its level (the encounter level already) and health; its
 * blows grow past the class knee. Depends on the encounter level only through max(rowLevel, encounterLevel), so a
 * puppet built at its owner's grown level gets the same factors.
 * @param {number} rowLevel @param {number} encounterLevel @param {boolean} [isClass]
 * @returns {{ level: number, health: number, damage: number }}
 */
export function foeCurve(rowLevel, encounterLevel, isClass = false) {
  const C = FOES.CURVE;
  const enc = Math.min(C.levelMost, Number.isFinite(encounterLevel) ? Math.trunc(encounterLevel) : 0);
  if (isClass) {
    const over = Math.max(0, enc - C.classKnee);
    return { level: Math.trunc(rowLevel) || 1, health: 1, damage: 1 + C.damage * over };
  }
  const row = Number.isFinite(rowLevel) ? Math.trunc(rowLevel) : 0;
  const grew = Math.max(0, enc - row);
  return { level: row + grew, health: 1 + C.health * grew, damage: 1 + C.damage * grew };
}

/** R4.3: the highest row level a draw at this encounter level may keep (ENM-03). @param {number} level */
export const earlySlotTop = (level) => Math.max(1, Math.trunc(level) || 1) + FOES.EARLY_SLOT.slack;

/**
 * R4.3 (ENM-05): the factor a place step `step` may still add to a foe whose place multipliers already make `prior`,
 * so the product bends towards the most. Never below 1 (a step never weakens a foe).
 * @param {number} prior @param {number} step @param {'health'|'damage'} kind
 */
export function placeStep(prior, step, kind) {
  const P = FOES.PLACE;
  const knee = kind === 'health' ? P.healthKnee : P.damageKnee, most = kind === 'health' ? P.healthMost : P.damageMost;
  const p = prior > 0 && Number.isFinite(prior) ? prior : 1;
  return Math.max(1, bend(p * step, knee, most - knee) / p);
}

/** R4.3 (D20): the level the enemy melee timer reads for a foe. @param {any} entity */
export const foeTimerLevel = (entity) => Math.min(FOES.MELEE_TIMER_LEVEL_CAP, Math.max(1, Number(entity?.level) || 1));
