// @ts-check
import { bossTraitsOf, bossTraitMask, bossTraitsOfMask, giveBossTraits, markBossWrath, bossWardShare, standBossWard,
  bossClockS, tickBossClock, bossTraitsTick, bossStrikeAt, bossTraitsTaught, bossWardBrokeLine, bossWrathLine, relayBossTraits, bossTraitWords,
  bossTraitsMetLine, hasWard } from './bossTraits.js';
import { innateWardOf, attuneWire, readAttuneWire, attuneCast, attuneShed, attuneNow } from '../combat/balance/spellArmor.js';
import { promoteEliteFoe } from './eliteFoes.js';
import { retellHit } from '../ui/hitNumbers.js';
import { t } from '../ui/textManager.js';

/** @param {number} share the part of a blow resisted, 0..1 */
export const resistedTag = (share) => t('bossTraits.tag.resistedPct', 'Resisted {pct}%', { pct: Math.round(Math.max(0, Math.min(1, share)) * 100) });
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
 *  Returns the change: 'add', 'switch' (another element), or 'shed', with the stacks after it; null for none.
 * @param {any} entity @param {{ kind?: string, element?: number|null, cast?: any, round?: boolean, keepStacks?: boolean }} o @param {any} by */
export function attuneBlow(entity, { kind, element = null, cast = null, round = false, keepStacks = false }, by) {
  const now = bossClockS(), was = attuneNow(entity, now);
  if (kind === 'spell') { if (!round && !keepStacks) attuneCast(entity, /** @type {number} */ (element), by, cast, now); }
  else if ((kind === 'melee' || kind === 'arrow') && entity?.attune) attuneShed(entity, now);
  const is = attuneNow(entity, now);
  if (!is && !was) return null;
  if (!is) return { change: 'shed', el: /** @type {any} */ (was).el, n: 0 };
  if (!was || was.el !== is.el) return { change: was ? 'switch' : 'add', el: is.el, n: is.n };
  if (is.n > was.n) return { change: 'add', el: is.el, n: is.n };
  if (is.n < was.n) return { change: 'shed', el: is.el, n: is.n };
  return null;
}
export function hostLordTraits(q, say) {
  if (!q?.lord || !q.entity || bossTraitsOf(q.entity).length) return;
  const name = q.name ?? q.entity.name ?? '';
  if (giveBossTraits(q.entity, relayBossTraits(name, q.mobile), { own: false })) say?.(bossTraitsMetLine(name, bossTraitWords(q.entity)));
}
export function strikeTraits(entity, damage, kind, weapon, element, whole, thorns, say, via = null) {
  const d = bossStrikeAt(entity, damage, kind, weapon, element, whole, thorns, via);
  if (d !== damage && kind !== 'spell' && damage > 0) retellHit(entity, d, resistedTag(1 - d / damage));
  for (const l of bossTraitsTaught(entity)) say?.(l);
  return d;
}
export function traitsFrame(foes, authority, dt, say, nameOf) {
  const s = tickBossClock(performance.now(), !(dt > 0));
  if (!authority) return;
  for (const f of foes) if (!f?.dead && f.entity?.bossWrathFrom != null && bossTraitsTick(f.entity, s) === 'wrath') say?.(bossWrathLine(nameOf(f)));
}
