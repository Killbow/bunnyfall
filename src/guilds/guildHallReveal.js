// RevealGuildHallOnMap for the Thieves Guild and Dark Brotherhood, ported from Daggerfall Unity. Each building is
// discovered under the guild name, because a hideout is an unsigned House2 residence and the town map names a
// residence only under an override name.

import { GUILDS, hasJoined, activeMemberships, membershipsFor } from './guilds.js';
import { discoverBuilding } from '../maps/discovery.js';
import { bunnyGuildOfFaction } from './bunnyGuilds.js';

export const REVEALING_GUILDS = Object.freeze([GUILDS.ThievesGuild, GUILDS.DarkBrotherhood]);

// Daggerfall Unity keeps the reveal registered for a membership in the inactive book too, so both books count.
export function revealingMemberships(entity) {
  const out = { ...activeMemberships(entity) };
  for (const book of [membershipsFor(entity?.guildMemberships, false), membershipsFor(entity?.guildMemberships, true)]) {
    for (const g of REVEALING_GUILDS) if (!hasJoined(out, g) && hasJoined(book, g)) out[g.guildGroup] = book[g.guildGroup];
  }
  return out;
}

/**
 * @param memberships
 * @param locationId
 * @param buildings
 * @param factionName
 * @returns
 */
export function revealGuildHallsOnMap(memberships, locationId, buildings, {
  factionName = null, discover = discoverBuilding,
} = {}) {
  if (!memberships || locationId == null || !buildings?.length) return 0;
  let written = 0;
  for (const guild of REVEALING_GUILDS) {
    // The membership book stands in for event registration: a non-member never reveals.
    if (!hasJoined(memberships, guild)) continue;
    const name = factionName?.(guild.factionId) || 'unknown-guild';
    for (const b of buildings) {
      if (b?.factionId !== guild.factionId) continue;
      if (discover(locationId, b, name)) written++;
    }
  }
  return written;
}

// A house has no plate on the town map unless discovered under an override name, and these halls are public, so
// every player's map names them. Offline no building carries these factions, so nothing is written.
/**
 * @param locationId
 * @param buildings
 * @returns
 */
export function revealBunnyHallsOnMap(locationId, buildings, { discover = discoverBuilding } = {}) {
  if (locationId == null || !buildings?.length) return 0;
  let written = 0;
  for (const b of buildings) {
    const guild = bunnyGuildOfFaction(b?.factionId);
    if (guild && discover(locationId, b, guild.name)) written++;
  }
  return written;
}
