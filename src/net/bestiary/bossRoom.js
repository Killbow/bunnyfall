// @ts-check
// Which relay room a hidden boss's site stands in: its dungeon's (any of its sizes), or the cell room over a wild
// site. The relay wakes a boss only from that room (server/src/world/bossSite.js), and the client speaks of it only
// from there (bestiary/bossWiring.js). Card: tools/codex/cards/bestiary-boss-receipts.md.
import { isCellRoom, cellRoomOfWire } from '../wire.js';

/** Whether a boss's site stands in this room. @param {any} file a kit file @param {unknown} key a room key */
export function bossRoomOk(file, key) {
  const site = file?.boss?.site;
  if (site?.dungeon) return new RegExp(`^dungeon:m${site.dungeon.mapId}(?:\\.[ms])?$`).test(String(key ?? ''));
  return !!site?.wild && isCellRoom(key) && cellRoomOfWire(site.wild.at[0], site.wild.at[1]) === key;
}
