// @ts-check
import { bossTraitsOf, bossTraitMask, bossTraitsOfMask, giveBossTraits, markBossWrath, bossWardShare, standBossWard,
  bossClockS, tickBossClock, bossTraitsTick, bossStrikeAt, bossTraitsTaught, bossWardBrokeLine, bossWrathLine, relayBossTraits, bossTraitWords,
  bossTraitsMetLine, hasWard } from './bossTraits.js';
import { innateWardOf, attuneWire, readAttuneWire, attuneCast, attuneShed } from '../combat/balance/spellArmor.js';
import { promoteEliteFoe } from './eliteFoes.js';
import { retellHit } from '../ui/hitNumbers.js';
import { t } from '../ui/textManager.js';

export function traitWire(entity, seeded = false) {
  const out = /** @type {Record<string, number>} */ ({});
  const traited = bossTraitsOf(entity).length > 0;
  if (!traited && !innateWardOf(entity) && !entity?.attune) return out;
  if (entity.bossWrath) out.bw = 1;
  if (entity.bossWard) out.bv = bossWardShare(entity, bossClockS());
  const at = attuneWire(entity, bossClockS());
  if (at) out.at = at;
  if (seeded && traited && entity.eliteFoe) { out.z = 1; out.bt = bossTraitMask(entity.bossTraits); }
  return out;
}
/** The owner's `at` field on a streamed record (spellArmor.js attuneWire), empty with no stacks. @param {any} entity */
export function attuneField(entity) { const at = attuneWire(entity, bossClockS()); return at ? { at } : {}; }
export const traitWireKey = (r) => `${r.bw ?? 0},${r.bv ?? -1},${r.at ?? 0}`;
export function readTraitWire(entity, r, say, nameOf) {
  if (!entity || !r) return;
  if (r.z === 1 && !entity.eliteFoe) promoteEliteFoe(entity, { own: false });
  if (entity.eliteFoe && Number.isInteger(r.bt) && !bossTraitsOf(entity).length) giveBossTraits(entity, bossTraitsOfMask(r.bt, entity.raidLeader ? 2 : 1), { own: false });
  if (r.bw === 1 && markBossWrath(entity)) say?.(bossWrathLine(nameOf()));
  if (r.bv !== undefined && hasWard(entity)) {
    if (entity.bossWardShown > 0 && r.bv === 0) say?.(bossWardBrokeLine(nameOf(), entity));
    entity.bossWardShown = r.bv / 100;
  }
  readAttuneWire(entity, r.at);
}
export function traitsAuthority(entity, on) {
  if (entity?.attune) entity.attune = on ? { ...entity.attune, t: bossClockS() } : { ...entity.attune, t: null, key: null, was: null };
  if (!entity || !hasWard(entity)) return;
  if (on) standBossWard(entity, bossClockS());
  else { if (entity.bossWard) entity.bossWardShown = bossWardShare(entity, bossClockS()) / 100; entity.bossWard = undefined; }
}
/** The enemy owner's Attunement word on a blow that landed: a direct cast adds a stack, a weapon strike sheds one.
 * @param {any} entity @param {{ kind?: string, element?: number|null, cast?: any, round?: boolean, keepStacks?: boolean }} o @param {any} by */
export function attuneBlow(entity, { kind, element = null, cast = null, round = false, keepStacks = false }, by) {
  if (kind === 'spell') { if (!round && !keepStacks) attuneCast(entity, /** @type {number} */ (element), by, cast, bossClockS()); }
  else if ((kind === 'melee' || kind === 'arrow') && entity?.attune) attuneShed(entity, bossClockS());
}
export function hostLordTraits(q, say) {
  if (!q?.lord || !q.entity || bossTraitsOf(q.entity).length) return;
  const name = q.name ?? q.entity.name ?? '';
  if (giveBossTraits(q.entity, relayBossTraits(name, q.mobile), { own: false })) say?.(bossTraitsMetLine(name, bossTraitWords(q.entity)));
}
export function strikeTraits(entity, damage, kind, weapon, element, whole, thorns, say, via = null) {
  const d = bossStrikeAt(entity, damage, kind, weapon, element, whole, thorns, via);
  if (d !== damage) retellHit(entity, d, t('bossTraits.tag.resisted', 'Resisted'));
  for (const l of bossTraitsTaught(entity)) say?.(l);
  return d;
}
export function traitsFrame(foes, authority, dt, say, nameOf) {
  const s = tickBossClock(performance.now(), !(dt > 0));
  if (!authority) return;
  for (const f of foes) if (!f?.dead && f.entity?.bossWrathFrom != null && bossTraitsTick(f.entity, s) === 'wrath') say?.(bossWrathLine(nameOf(f)));
}
