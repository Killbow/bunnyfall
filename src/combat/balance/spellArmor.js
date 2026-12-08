// @ts-check
// Enemy spell defenses after the classic saving throw: typed Spell Armor by mobile type, Adaptive Attunement, and
// innate Arcane Wards and Elemental Barriers. Element indexes follow magic/spellcast.js ELEMENTS.

export const SPELL_ARMOR_CAP = 70;
export const ELITE_SPELL_ARMOR = 10;
export const ATTUNE_STEP = 15;
export const ATTUNE_MOST = 3;
export const ATTUNE_DECAY_S = 10;
export const ATTUNE_WIRE_MAX = 19;
export const WARD_SHARE_NORMAL = 0.25;
export const WARD_SHARE_ELITE = 0.3;
export const WARD_WEAPON_X = 2;
export const WARD_SHATTER_X = 2;
export const WARD_SPELL_X = 0.5;
export const WARD_KINDS = Object.freeze(['arcane', 'flame', 'frost', 'iron']);

const A = (/** @type {number[]} */ ...pct) => Object.freeze(pct);
const NONE = A(0, 0, 0, 0, 0);
const DAYLIGHT = A(0, 15, 20, 15, 15);
const ROGUE = A(0, 15, 15, 10, 10);
const METAL = A(25, 25, 15, 0, 15);
const UNDEAD = A(0, 40, 45, 15, 20);
const SHAPESHIFTER = A(0, 15, 35, 10, 10);
const VENOM = A(0, 0, 35, 0, 0);
const DAEDRA_FIRE = A(0, 0, 25, 20, 20);
const LICH = A(0, 40, 45, 15, 30);
const VAMPIRE = A(0, 15, 0, 10, 15);
const ATRONACH = A(0, 0, 0, 20, 20);
const SEA = A(25, 25, 0, 0, 10);
const CASTER = A(20, 20, 20, 20, 35);

/** [fire, frost, poison, shock, magic] percent by mobile type. @type {Readonly<Record<number, readonly number[]>>} */
const ARMOR = Object.freeze({
  0: NONE, 1: A(0, 15, 15, 10, 15), 2: DAYLIGHT, 3: NONE, 4: NONE, 5: NONE, 6: VENOM, 7: ROGUE, 8: DAYLIGHT,
  9: SHAPESHIFTER, 10: DAYLIGHT, 11: A(25, 25, 10, 0, 10), 12: ROGUE, 13: DAYLIGHT, 14: SHAPESHIFTER, 15: UNDEAD,
  16: DAYLIGHT, 17: UNDEAD, 18: UNDEAD, 19: UNDEAD, 20: VENOM, 21: A(0, 15, 15, 10, 15), 22: METAL, 23: UNDEAD,
  24: METAL, 25: DAEDRA_FIRE, 26: DAEDRA_FIRE, 27: A(20, 20, 30, 20, 35), 28: VAMPIRE, 29: A(20, 20, 25, 20, 35),
  30: VAMPIRE, 31: A(20, 20, 0, 20, 35), 32: LICH, 33: LICH, 34: A(35, 0, 20, 15, 20), 35: ATRONACH,
  36: A(30, 30, 0, 0, 0), 37: A(20, 20, 0, 20, 25), 38: ATRONACH, 39: NONE, 40: A(35, 0, 0, 15, 20), 41: SEA, 42: SEA,
  128: CASTER, 129: CASTER, 130: CASTER, 131: CASTER, 132: CASTER,
  133: ROGUE, 134: ROGUE, 135: ROGUE, 136: ROGUE, 137: ROGUE, 138: ROGUE, 139: ROGUE, 140: ROGUE, 141: ROGUE,
  142: ROGUE, 143: ROGUE, 144: METAL, 145: METAL, 146: METAL,
});
/** Kit enemies by file slug (bestiary/enemies). */
const KIT_ARMOR = Object.freeze({ 'magebreaker-sentinel': A(50, 50, 50, 50, 50) });

/** @type {Readonly<Record<number, string>>} */
const WARDS = Object.freeze({
  25: 'frost', 26: 'flame', 29: 'arcane', 31: 'arcane', 32: 'arcane', 33: 'arcane', 35: 'flame', 36: 'iron',
  38: 'frost', 128: 'arcane', 129: 'arcane', 130: 'arcane', 131: 'arcane', 132: 'arcane',
});
/** The element that breaks each Barrier at double rate. */
const SHATTER = Object.freeze({ flame: 1, frost: 0, iron: 4 });
const ATTUNE_ALWAYS = new Set([25, 26, 27, 29, 31]);
const ATTUNE_ELITE = new Set([32, 33, 128, 129, 130, 131, 132]);

// A relay-run boss's stand-in (world/gateBoss.js) keeps the relay's own rules, and a player's ally takes none of these.
const ownRules = (/** @type {any} */ e) => !!e && !e.relayHealth && Number.isInteger(e.mobileType)
  && e.team !== 'PlayerAlly' && e.mobileTeam !== 'PlayerAlly';

/** @param {any} entity @param {string|null} [kitSlug] */
export function spellArmorRow(entity, kitSlug = null) {
  if (!ownRules(entity)) return NONE;
  return (kitSlug && KIT_ARMOR[/** @type {keyof typeof KIT_ARMOR} */ (kitSlug)]) || ARMOR[entity.mobileType] || NONE;
}
/** @param {any} entity @param {number|null} element @param {string|null} [kitSlug] */
export function spellArmorPct(entity, element, kitSlug = null) {
  if (!Number.isInteger(element) || /** @type {number} */ (element) < 0 || /** @type {number} */ (element) > 4) return 0;
  if (!ownRules(entity)) return 0;
  const listed = (kitSlug && KIT_ARMOR[/** @type {keyof typeof KIT_ARMOR} */ (kitSlug)]) || ARMOR[entity.mobileType];
  if (!listed) return 0;
  return listed[/** @type {number} */ (element)] + (entity.eliteFoe ? ELITE_SPELL_ARMOR : 0);
}
/** The share of a spell that lands after every reduction, never under 100 - SPELL_ARMOR_CAP percent.
 *  @param {number} armorPct @param {number} stacks @param {number} [otherShare] traits and kit share, multiplied */
export function spellLandShare(armorPct, stacks, otherShare = 1) {
  const cut = Math.min(100, Math.max(0, armorPct) + ATTUNE_STEP * Math.max(0, stacks));
  return Math.max(1 - SPELL_ARMOR_CAP / 100, (1 - cut / 100) * otherShare);
}
/** @param {any} entity */
export const innateWardOf = (entity) => (ownRules(entity) ? WARDS[entity.mobileType] ?? null : null);
/** @param {any} entity */
export const innateWardShare = (entity) => (entity?.eliteFoe ? WARD_SHARE_ELITE : WARD_SHARE_NORMAL);
/** Normal enemies' innate wards break for the encounter; elites' grow back. @param {any} entity */
export const innateWardRegrows = (entity) => !!entity?.eliteFoe;
/** How hard a blow of `kind` and `element` hits an innate ward of `ward`.
 *  @param {string|null} ward @param {string} kind @param {number|null} element */
export function wardHitX(ward, kind, element) {
  if (!ward) return 1;
  if (kind === 'melee' || kind === 'arrow') return WARD_WEAPON_X;
  if (kind !== 'spell' || !Number.isInteger(element)) return 1;
  if (ward === 'arcane') return WARD_SPELL_X;
  return SHATTER[/** @type {'flame'|'frost'|'iron'} */ (ward)] === element ? WARD_SHATTER_X : WARD_SPELL_X;
}

const castKey = (/** @type {any} */ by, /** @type {any} */ cast) => `${typeof by === 'symbol' ? 'self' : by}:${cast}`;
/** @param {any} entity */
export function attunes(entity) {
  if (!ownRules(entity)) return false;
  return ATTUNE_ALWAYS.has(entity.mobileType) || (!!entity.eliteFoe && ATTUNE_ELITE.has(entity.mobileType));
}
/** The stacks in force after decay on the owner's clock. A copy's have `t` null and keep the owner's word.
 * @param {any} entity @param {number} nowS */
export function attuneNow(entity, nowS) {
  const s = entity?.attune;
  if (!s || !(s.n > 0)) return null;
  if (s.t != null && nowS - s.t > ATTUNE_DECAY_S) return null;
  return { el: s.el, n: s.n };
}
/** Stacks against `element` for a blow; a later effect of the cast that set them reads the stacks from before it.
 *  @param {any} entity @param {number|null} element @param {any} by @param {any} cast @param {number} nowS */
export function attuneStacksFor(entity, element, by, cast, nowS) {
  if (!Number.isInteger(element) || !attunes(entity)) return 0;
  const s = entity.attune;
  const view = s && cast != null && s.key === castKey(by, cast) ? s.was : attuneNow(entity, nowS);
  return view && view.el === element ? view.n : 0;
}
/** A direct cast counts once per (caster, cast) on this enemy.
 * @param {any} entity @param {number} element @param {any} by @param {any} cast @param {number} nowS */
export function attuneCast(entity, element, by, cast, nowS) {
  if (!Number.isInteger(element) || cast == null || !attunes(entity)) return;
  const key = castKey(by, cast);
  if (entity.attune?.key === key) return;
  const cur = attuneNow(entity, nowS);
  const n = cur && cur.el === element ? Math.min(ATTUNE_MOST, cur.n + 1) : 1;
  entity.attune = { el: element, n, t: nowS, key, was: cur };
}
/** A weapon strike sheds one stack. @param {any} entity @param {number} nowS */
export function attuneShed(entity, nowS) {
  const cur = attuneNow(entity, nowS);
  if (!cur) { if (entity?.attune) entity.attune = undefined; return; }
  entity.attune = cur.n > 1 ? { ...entity.attune, n: cur.n - 1, key: null, was: null } : undefined;
}
/** @param {any} entity @param {number} nowS */
export function attuneWire(entity, nowS) {
  const cur = attuneNow(entity, nowS);
  return cur ? cur.el * 4 + cur.n : 0;
}
/** @param {any} entity @param {unknown} at */
export function readAttuneWire(entity, at) {
  if (!entity) return;
  const n = Number.isInteger(at) ? /** @type {number} */ (at) & 3 : 0;
  entity.attune = n > 0 ? { el: /** @type {number} */ (at) >> 2, n, t: null, key: null, was: null } : undefined;
}
