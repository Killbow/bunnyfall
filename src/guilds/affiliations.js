// @ts-check
import { activeMemberships, GUILDS, getTitle } from './guilds.js';
import { reviewWarnings } from './guildServiceFlow.js';
import { standingOwedOf } from '../justice/standingOwed.js';
import { templeOf, orderOf } from './guildVariants.js';
import { BUNNY_GUILDS } from './bunnyGuilds.js';
import { bunnyMembershipOf, bunnyRepOf } from './bunnyMembership.js';
import { getReputation } from './factionRep.js';
import { getLocalizedFactionName } from '../ui/textManager.js';

export function guildForMembership(membership) {
  const name = membership?.guild;
  if (!name) return null;
  for (const guild of Object.values(GUILDS)) if (guild.name === name) return guild;
  if (name.startsWith('Temple:')) return templeOf(name.slice('Temple:'.length));
  if (name.startsWith('Order:')) return orderOf(name.slice('Order:'.length));
  return null;
}

/**
 * @param {any} entity
 * @param {{ now?: any, online?: boolean }} [o]
 * @returns {{ affiliation: string, title: string, rep: number, factionId: number, probation: boolean, owed: number, warnings: string[] }[]}
 */
export function affiliations(entity, { now = null, online = false } = {}) {
  const out = [];
  // One row a membership: the affiliation name, the rank title, and the live reputation.
  for (const membership of Object.values(activeMemberships(entity) ?? {})) {
    const guild = guildForMembership(membership);
    if (!guild) continue;
    const name = entity?.factionRep?.dict?.get?.(guild.factionId)?.name;
    out.push({
      affiliation: name != null ? getLocalizedFactionName(guild.factionId, name) : guild.name,
      title: getTitle(membership, entity, guild),
      rep: entity?.factionRep ? getReputation(entity.factionRep, guild.factionId) : 0,
      factionId: guild.factionId,
      probation: !!membership.probation,
      owed: standingOwedOf(guild.factionId),
      warnings: entity?.factionRep ? reviewWarnings(entity, guild, activeMemberships(entity), entity.factionRep, { now, online }) : [],
    });
  }
  // Bunnyfall's own guilds are stored in their own book, which the vanilla walk above never reads.
  for (const g of BUNNY_GUILDS) {
    const m = bunnyMembershipOf(g.key);
    if (!m) continue;
    out.push({
      affiliation: g.name,
      title: g.ranks[Math.min(g.ranks.length - 1, Math.max(0, m.rank))] ?? '',
      rep: bunnyRepOf(entity, g.key),
      factionId: g.factionId,
      probation: false,
      owed: standingOwedOf(g.factionId),
      warnings: [],
    });
  }
  return out;
}
