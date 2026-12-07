// @ts-check
// R3 migration (fix plan section 6, owner decision D7): spells made at the Spell Maker reprice at cast (R3.5), so none
// is deleted; the gold paid to scribe each one whose price rose comes back once per character, on its first load
// after R3, online and offline. `spellRefundEpoch` in the save marks it done; a new character starts at the epoch.
import { skillValue } from '../characters/skills.js';
import { pathCastSchool } from '../characters/arcanePaths.js';
import { effectCost, effectSchool, skillScaledCost, rawCastCost, TARGET_COST_MULT, CAST_COST_FLOOR } from './spellcost.js';
import { isReadyMadeSpellIndex } from './spellMaker.js';
import { addGoldPieces } from '../items/inventory.js';
import { isOnlinePage } from '../platform/onlineLane.js';

export const SPELL_REFUND_EPOCH = 1;
// Balyna's Healing Touch, the Healer's starting spell (chargen.js HEAL_OTHER_INDEX), is a custom record no one scribed.
const NOT_SCRIBED_INDICES = Object.freeze(new Set([-1000]));

/** A record the player scribed at a Spell Maker (not a ready-made, signature, starting, beast or blood power). @param {any} sp */
export function isScribedSpell(sp) {
  return !!sp && sp.custom === true && !sp.minimumCastingCost && !sp.tag && !sp.path && !sp.discipline && !sp.builtIn && !sp.rri
    && Number.isInteger(sp.index) && sp.index < 0 && !isReadyMadeSpellIndex(sp.index) && !NOT_SCRIBED_INDICES.has(sp.index);
}

/** The Spell Maker's gold before R3.5 (DFU's per-effect gold, truncated, times the range multiplier). @param {any} spell */
export function legacyScribeGold(spell) {
  let gold = 0;
  for (const e of spell?.effects ?? []) if (e && e.type > -1) gold += effectCost(e, () => 100).gold;
  return Math.trunc(gold * (TARGET_COST_MULT[spell.rangeType] ?? 1));
}

/** The cast's sp before R3.5 for this caster, no cost modifiers (DFU's per-effect skill term, floor 5). @param {any} spell @param {any} entity */
export function legacyCastSp(spell, entity, { online = isOnlinePage() } = {}) {
  let sp = 0;
  for (const e of spell?.effects ?? []) {
    if (!e || e.type <= -1) continue;
    const skill = skillValue(entity, pathCastSchool(entity, spell, effectSchool(e)));
    sp += skillScaledCost(effectCost(e, () => 100).gold, skill, 400, { online });
  }
  return Math.max(CAST_COST_FLOOR, Math.trunc(sp * (TARGET_COST_MULT[spell.rangeType] ?? 1)));
}

/** The cast's sp after R3.5, no cost modifiers. @param {any} spell @param {any} entity */
export const repricedCastSp = (spell, entity) => Math.max(CAST_COST_FLOOR, rawCastCost(spell, entity).sp);

/**
 * Pays back the scribe gold of every made spell whose price rose, once (idempotent: `spellRefundEpoch`).
 * @param {any} entity
 * @returns {{ gold: number, spells: string[] }}
 */
export function refundRepricedSpells(entity) {
  const none = { gold: 0, spells: [] };
  if (!entity || typeof entity !== 'object') return none;
  const seen = Number.isSafeInteger(entity.spellRefundEpoch) ? entity.spellRefundEpoch : 0;
  if (seen >= SPELL_REFUND_EPOCH) return none;
  const out = { gold: 0, spells: /** @type {string[]} */ ([]) };
  for (const sp of entity.spells ?? []) {
    if (!isScribedSpell(sp)) continue;
    let rose = false;
    try { rose = repricedCastSp(sp, entity) > legacyCastSp(sp, entity); } catch { rose = false; }
    if (!rose) continue;
    const gold = legacyScribeGold(sp);
    if (gold > 0) { out.gold += gold; out.spells.push(String(sp.name ?? '')); }
  }
  if (out.gold > 0) addGoldPieces(entity, out.gold);
  entity.spellRefundEpoch = SPELL_REFUND_EPOCH;
  return out;
}
