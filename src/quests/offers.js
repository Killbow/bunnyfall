// @ts-check
// BUNNYFALL: how a player comes by a quest file. A file whose pickup is `{ by: 'giver', who }`, where that person stands
// `at` a fixed building, starts the first time the player walks into that building: the giver is there, and their
// conversation opens the story. Once per character (the quest lists' one-time record). Pure; the quest bridge's tick
// asks it about once a second.

import { castKind } from './questLaw.js';
import { parseBuildingAddress } from './buildingAddress.js';

/**
 * The building a file's giver waits in, or null.
 * @param {import('./questLaw.js').QuestFile} file
 * @returns {{ mapId: number, buildingKey: number }|null}
 */
export function giverBuilding(file) {
  if (file?.pickup?.by !== 'giver' || !file.pickup.who) return null;
  const giver = /** @type {any} */ (file.cast?.[file.pickup.who]);
  if (castKind(giver) !== 'person' || !giver.at) return null;
  const place = /** @type {any} */ (file.cast?.[giver.at]);
  const m = castKind(place) === 'place' ? /^building (\S+)$/.exec(String(place.place).trim()) : null;
  return m ? parseBuildingAddress(m[1]) : null;
}

/**
 * The quest file to start now, or null.
 * @param {{ files: readonly any[], isOn: (key: string) => boolean, mapId: number|null, buildingKey: number|null,
 *   held: (slug: string) => boolean }} o held: running now, or taken before by this character
 */
export function questFileOffer({ files, isOn, mapId, buildingKey, held }) {
  if (mapId == null || buildingKey == null) return null;
  for (const file of files) {
    if (file?.from || !isOn(file.switch)) continue;
    const at = giverBuilding(file);
    if (at && at.mapId === mapId && at.buildingKey === buildingKey && !held(file.slug)) return file;
  }
  return null;
}

/**
 * Whether a quest file's giver waits in this building for this player: the file is on, its giver stands there, and
 * the player has not taken it. Such a house opens at any hour, as a running quest's does (machine.isActiveQuestBuilding).
 * @param {{ files: readonly any[], isOn: (key: string) => boolean, mapId: number|null, buildingKey: number|null,
 *   taken: (slug: string) => boolean }} o
 */
export function giverWaitsAt({ files, isOn, mapId, buildingKey, taken }) {
  if (mapId == null || buildingKey == null) return false;
  return files.some((file) => {
    if (file?.from || !isOn(file.switch)) return false;
    const at = giverBuilding(file);
    return !!at && at.mapId === mapId && at.buildingKey === buildingKey && !taken(file.slug);
  });
}

/**
 * Whether this character has taken a quest file's quest: running now, or taken before (its one-time record).
 * @param {any} machine @param {any} questLists
 * @returns {(slug: string) => boolean}
 */
export const questTaken = (machine, questLists) => (slug) => !!questLists?.hasAcceptedOneTime?.(slug)
  || [...(machine?.quests?.values?.() ?? [])].some((q) => q.questName === slug && !q.questTombstoned);

/**
 * Starts the quest file the player's building offers, if any.
 * @param {{ machine: any, questLists: any, files: readonly any[], isOn: (key: string) => boolean }} o
 */
export function startOfferedQuest({ machine, questLists, files, isOn }) {
  const world = machine?.deps?.world;
  const inside = world?.playerInside?.()?.building ?? null;
  if (!inside) return null;
  const mapId = world.currentLocation?.()?.mapTableData?.mapId ?? null;
  const file = questFileOffer({
    files, isOn, mapId, buildingKey: inside.buildingKey ?? null,
    held: questTaken(machine, questLists),
  });
  if (!file) return null;
  questLists?.markOneTimeAccepted?.(file.slug);
  try { return machine.startQuestByName(file.slug); } catch (e) { console.warn(`[quests] ${file.slug} did not start: ${/** @type {any} */ (e)?.message ?? e}`); return null; }
}
