// @ts-check
import { bossTraitsOf, bossTraitMask, bossTraitsOfMask, giveBossTraits, markBossWrath, bossWardShare, standBossWard,
  bossClockS, tickBossClock, bossTraitsTick, bossStrikeAt, bossTraitsTaught, bossWardBrokeLine, bossWrathLine, relayBossTraits, bossTraitWords,
  bossTraitsMetLine, hasWard } from './bossTraits.js';
import { innateWardOf, attuneWire, readAttuneWire, attuneCast, attuneShed, attuneNow } from '../combat/balance/spellArmor.js';
import { promoteEliteFoe } from './eliteFoes.js';
import { retellHit } from '../ui/hitNumbers.js';
import { t } from '../ui/textManager.js';

/** A spell blow's fields on a hit frame to the enemy's owner: its element, and a DoT round or Transfer Health (`ks`)
 *  that keeps Attunement. Like the blow's number, they are the striker's word. @param {any} o */
export function hitDefenseFields({ kind, element = null, round = false, keepStacks = false }) {
  if (kind !== 'spell' || !Number.isInteger(element) || element < 0 || element > 4) return {};
  return { el: element, ...(round ? { rd: 1 } : {}), ...(keepStacks ? { ks: 1 } : {}) };
}
/** @param {any} data */
export function hitDefenseOf(data) {
  const el = Number.isInteger(data?.el) && data.el >= 0 && data.el <= 4 ? data.el : null;
  return { element: el, round: el != null && data.rd === 1, keepStacks: el != null && data.ks === 1 };
}
/** A proc rides its swing's blow sequence and reaches the owner just before that swing. The owner keeps a peer's
 *  `pr` blow's stacks while it waits for the swing; a proc with no swing in PROC_SWING_S counts as a direct cast. */
export const PROC_SWING_S = 3;
/** @param {any} entity @param {any} from @param {unknown} q @param {number|null} element */
export function peerProcClaim(entity, from, q, element) {
  if (!entity || !Number.isSafeInteger(q)) return;
  const seen = entity._swingsSeen?.get(String(from));
  if (seen && seen.q === q && bossClockS() - seen.at <= PROC_SWING_S) return;
  const m = (entity._procsDue ??= new Map());
  m.set(`${from}|${q}`, { from, q, element, at: bossClockS() });
  if (m.size > 32) m.delete(m.keys().next().value);
}
/** A peer's weapon blow: it answers its own proc. @param {any} entity @param {any} from @param {unknown} q */
export function peerSwingSeen(entity, from, q) {
  if (!entity || !Number.isSafeInteger(q)) return;
  entity._procsDue?.delete(`${from}|${q}`);
  const m = (entity._swingsSeen ??= new Map());
  m.set(String(from), { q, at: bossClockS() });
  if (m.size > 16) m.delete(m.keys().next().value);
}
/** Procs that waited too long for their swing count now. @param {any} entity */
export function settlePeerProcs(entity) {
  const m = entity?._procsDue;
  if (!m?.size) return;
  const now = bossClockS();
  for (const [k, p] of m) {
    if (now - p.at <= PROC_SWING_S) continue;
    m.delete(k);
    attuneCast(entity, /** @type {number} */ (p.element), p.from, `pr${p.q}`, now);
  }
}
/** @param {number} share the part of a blow resisted, 0..1 */
export const resistedTag = (share) => t('bossTraits.tag.resistedPct', 'Resisted {pct}%', { pct: Math.round(Math.max(0, Math.min(1, share)) * 100) });
export function traitWire(entity, seeded = false) {
  const out = /** @type {Record<string, number>} */ ({});
  const traited = bossTraitsOf(entity).length > 0;
  settlePeerProcs(entity);
  if (!traited && !innateWardOf(entity) && !entity?.attune) return out;
  if (entity.bossWrath) out.bw = 1;
  if (entity.bossWard) out.bv = bossWardShare(entity, bossClockS());
  const at = attuneWire(entity, bossClockS());
  if (at) out.at = at;
  if (seeded && traited && entity.eliteFoe) { out.z = 1; out.bt = bossTraitMask(entity.bossTraits); }
  return out;
}
/** The owner's `at` field on a streamed record (spellArmor.js attuneWire), empty with no stacks. @param {any} entity */
export function attuneField(entity) { settlePeerProcs(entity); const at = attuneWire(entity, bossClockS()); return at ? { at } : {}; }
/** What a copy showed of a ward before this record: an untouched ward sends no `bv`, so it was full.
 * @param {any} entity */
export const wardShownBefore = (entity) => (Number.isFinite(entity?.bossWardShown) ? entity.bossWardShown : 1);
export const traitWireKey = (r) => `${r.bw ?? 0},${r.bv ?? -1},${r.at ?? 0}`;
export function readTraitWire(entity, r, say, nameOf) {
  if (!entity || !r) return;
  if (r.z === 1 && !entity.eliteFoe) promoteEliteFoe(entity, { own: false });
  if (entity.eliteFoe && Number.isInteger(r.bt) && !bossTraitsOf(entity).length) giveBossTraits(entity, bossTraitsOfMask(r.bt, entity.raidLeader ? 2 : 1), { own: false });
  if (r.bw === 1 && markBossWrath(entity)) say?.(bossWrathLine(nameOf()));
  if (r.bv !== undefined && hasWard(entity)) {
    if (wardShownBefore(entity) > 0 && r.bv === 0) say?.(bossWardBrokeLine(nameOf(), entity));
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
  settlePeerProcs(entity);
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
