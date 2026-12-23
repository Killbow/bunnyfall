// @ts-check
// Which relay room a hidden boss's site stands in: its dungeon's (any of its sizes), or the cell room over a wild
// site. The relay wakes a boss only from that room (server/src/world/bossSite.js), and the client speaks of it only
// from there (bestiary/bossWiring.js). A roaming boss (bestiary/roams.js) is in today's room, or yesterday's, so a
// fight across the day's turn still ends where it began. Card: tools/codex/cards/bestiary-boss-receipts.md.
import { isCellRoom, cellRoomOfWire, DUNGEON_TAG_SRC } from '../wire.js';
import { bossSiteOnDay, roamDay, ROAM_DAY_MS } from '../../bestiary/roams.js';

const wildRoom = (site, key) => !!site?.wild && cellRoomOfWire(site.wild.at[0], site.wild.at[1]) === key;

/** Whether a boss's site stands in this room. @param {any} file a kit file @param {unknown} key a room key @param {number} [nowMs] */
export function bossRoomOk(file, key, nowMs = Date.now()) {
  const site = file?.boss?.site;
  if (site?.dungeon) return new RegExp(`^dungeon:m${site.dungeon.mapId}${DUNGEON_TAG_SRC}?$`).test(String(key ?? ''));
  if (!site?.wild || !isCellRoom(key)) return false;
  if (!file.boss.roams) return wildRoom(site, key);
  const day = roamDay(nowMs);
  return wildRoom(bossSiteOnDay(file, day), key) || wildRoom(bossSiteOnDay(file, roamDay(nowMs - ROAM_DAY_MS)), key);
}
