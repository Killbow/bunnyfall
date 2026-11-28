// @ts-check
import { bunnyLawOf } from '../net/bunnyGuildLaw.js';
import { bookCappedLine, ROLL_FACTIONS, rollFactionOfGuild } from '../net/npcChapterLaw.js';
import { t, intlLocale } from '../ui/textManager.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { activeMemberships } from './guilds.js';
import { bunnyRollMembers } from './bunnyMembership.js';
import { GUILD_FACTION_IDS as G, DIVINES as D, ORDERS as O, MAX_REPUTATION } from './guildFactions.js';
import { standingOwedOf } from '../justice/standingOwed.js';

const ROLL_NAMES = Object.freeze({
  [G.FightersGuild]: () => t('chapters.guild.fighters', 'Fighters Guild'),
  [G.MagesGuild]: () => t('chapters.guild.mages', 'Mages Guild'),
  [G.ThievesGuild]: () => t('chapters.guild.thieves', 'Thieves Guild'),
  [G.DarkBrotherhood]: () => t('chapters.guild.brotherhood', 'Dark Brotherhood'),
  [D.Akatosh]: () => t('chapters.guild.akatosh', 'Temple of Akatosh'),
  [D.Arkay]: () => t('chapters.guild.arkay', 'Temple of Arkay'),
  [D.Dibella]: () => t('chapters.guild.dibella', 'Temple of Dibella'),
  [D.Julianos]: () => t('chapters.guild.julianos', 'Temple of Julianos'),
  [D.Kynareth]: () => t('chapters.guild.kynareth', 'Temple of Kynareth'),
  [D.Mara]: () => t('chapters.guild.mara', 'Temple of Mara'),
  [D.Stendarr]: () => t('chapters.guild.stendarr', 'Temple of Stendarr'),
  [D.Zenithar]: () => t('chapters.guild.zenithar', 'Temple of Zenithar'),
  [O.Horn]: () => t('chapters.guild.horn', 'Host of the Horn'),
  [O.Dragon]: () => t('chapters.guild.dragon', 'Knights of the Dragon'),
  [O.Flame]: () => t('chapters.guild.flame', 'Knights of the Flame'),
  [O.Hawk]: () => t('chapters.guild.hawk', 'Knights of the Hawk'),
  [O.Owl]: () => t('chapters.guild.owl', 'Knights of the Owl'),
  [O.Rose]: () => t('chapters.guild.rose', 'Knights of the Rose'),
  [O.Wheel]: () => t('chapters.guild.wheel', 'Knights of the Wheel'),
  [O.Candle]: () => t('chapters.guild.candle', 'Order of the Candle'),
  [O.Raven]: () => t('chapters.guild.raven', 'Order of the Raven'),
  [O.Scarab]: () => t('chapters.guild.scarab', 'Order of the Scarab'),
});

export function standingName(/** @type {number} */ f) {
  const own = /** @type {Record<number, () => string>} */ (ROLL_NAMES)[f];
  return own ? own() : bunnyLawOf(f)?.name ?? String(f);
}

const listOf = (/** @type {string[]} */ items) => {
  try { return new Intl.ListFormat(intlLocale(), { type: 'conjunction' }).format(items); } catch { return items.join(', '); }
};

// Daggerfall guilds come from the active book, so a vampire's mortal guilds do not count; Bunnyfall guilds always
// do.
export const rollMembershipsOf = (/** @type {any} */ entity) => new Set([...Object.values(activeMemberships(entity) ?? {})
  .map((m) => rollFactionOfGuild(m?.guild)).filter((f) => /** @type {readonly unknown[]} */ (ROLL_FACTIONS).includes(f)),
  ...bunnyRollMembers().map((m) => m.f)]);

export const holdsRollMembership = (/** @type {any} */ entity) => rollMembershipsOf(entity).size > 0;

function standingItem(/** @type {any} */ entity, /** @type {{ f: number, delta?: number, paid?: number, now: number, owed: number }} */ c) {
  const args = { name: standingName(c.f), now: c.now, owed: c.owed, paid: c.paid ?? 0,
    delta: Number(c.delta) > 0 ? `+${c.delta}` : String(c.delta ?? 0) };
  if (c.delta && c.paid) {
    return c.owed > 0 ? t('chapters.standing.bothOwed', '{name} {delta}, and {paid} of what was owed arrived (now {now}, {owed} more to come)', args)
      : t('chapters.standing.both', '{name} {delta}, and {paid} of what was owed arrived (now {now})', args);
  }
  if (c.delta) {
    return c.owed > 0 ? t('chapters.standing.itemOwed', '{name} {delta} (now {now}, {owed} more to come)', args)
      : t('chapters.standing.item', '{name} {delta} (now {now})', args);
  }
  return c.owed > 0 ? t('chapters.standing.paidOwed', '{name}: {paid} of what was owed arrived (now {now}, {owed} more to come)', args)
    : t('chapters.standing.paid', '{name}: {paid} of what was owed arrived (now {now})', args);
}

export function standingLine(/** @type {any} */ entity, /** @type {{ f: number, delta?: number, paid?: number, now: number, owed: number }[]} */ changes) {
  const moved = (changes ?? []).filter((c) => (Number.isSafeInteger(c?.delta) && c.delta !== 0) || (Number.isSafeInteger(c?.paid) && c.paid !== 0));
  if (!moved.length) return null;
  const mine = rollMembershipsOf(entity);
  const ordered = [...moved.filter((c) => mine.has(c.f)), ...moved.filter((c) => !mine.has(c.f))];
  return t('chapters.standing.line', 'Standing: {list}', { list: listOf(ordered.map((c) => standingItem(entity, c))) });
}

/** @param {{ entityOf: () => any, say: (text: string) => void }} o */
export function rollNoticeDoors({ entityOf, say }) {
  return {
    onCapped: (/** @type {number[]} */ factions) => {
      const line = bookCappedLine(factions);
      if (line) say(line);
      noteFirstUse('chapters');
    },
    onStanding: (/** @type {{ f: number, delta?: number, paid?: number, now: number, owed: number }[]} */ changes, /** @type {boolean} */ first) => {
      if (first && holdsRollMembership(entityOf())) noteFirstUse('chapters');
      const line = standingLine(entityOf(), changes);
      if (line) say(line);
    },
    onCeiling: (/** @type {number[]} */ factions) => {
      for (const f of factions) {
        say(t('chapters.standing.ceiling', '{name}: quests cannot raise your standing any further today. {owed} more is owed and arrives over the coming days.',
          { name: standingName(f), owed: standingOwedOf(f) }));
      }
    },
    onFull: (/** @type {number[]} */ factions) => {
      for (const f of factions) {
        say(t('chapters.standing.full', '{name}: your standing and what is owed already reach {max}, so the rest of that reward is lost.',
          { name: standingName(f), max: MAX_REPUTATION }));
      }
    },
  };
}
