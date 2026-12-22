// @ts-check
// The opening's two steps in the world (src/quests/openingLaw.js decides who gets it): the new character is stood at
// the door of Daggerfall's Nowhere Tavern, and "A Name in the Ledger" starts with the game-start quests.
import { makeBuildingKey } from '../talk/talkTopics.js';
import { BUILDING_TYPES } from './buildingNames.js';
import { exteriorArrival, repositionFeetY } from '../player/enterExit.js';
import { magicTavernKeyIn } from '../scenes/magicTavernRoom.js';
import { questHeld } from '../systems/quest/mainSpine.js';
import { questFileFor } from '../quests/index.js';
import { OPENING_QUEST } from '../quests/openingLaw.js';

// The main quest's shipwreck page ("You wake and look around the room...") is told inside the Hold.
export const SHIPWRECK = Object.freeze({ quest: '_BRISIEN', message: 1025 });

/** Door entries of one built building in the start pixel. @param {any[]} doors @param {string} pixelKey */
const doorsByKey = (doors, pixelKey) => {
  /** @type {Map<number, any[]>} */
  const out = new Map();
  for (const d of doors) {
    if (d.pixelKey !== pixelKey || d.blockX == null || d.recordIndex == null) continue;
    const key = makeBuildingKey(d.blockX, d.blockY, d.recordIndex);
    out.set(key, [...(out.get(key) ?? []), d]);
  }
  return out;
};

/**
 * The tavern a new character arrives at: the town's Nowhere Tavern, else its tavern with the lowest key.
 * @param {Map<number, any[]>} byKey @param {number | null} magicKey
 */
export function arrivalTavern(byKey, magicKey) {
  if (magicKey != null && byKey.has(magicKey)) return magicKey;
  const taverns = [...byKey.entries()].filter(([, ds]) => ds[0]?.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[ds[0].recordIndex]?.buildingType === BUILDING_TYPES.Tavern);
  return taverns.length ? Math.min(...taverns.map(([k]) => k)) : null;
}

/**
 * Stands the player outside the tavern door, facing the street. False when the start pixel has no tavern door built.
 * @param {{ buildingDoors: any[], startPixel: { x: number, y: number }, shiftedDoor: (e: any) => any, player: any,
 *   collider: any, cam: any, mapId: number }} p
 */
export function arriveAtNowhereTavern({ buildingDoors, startPixel, shiftedDoor, player, collider, cam, mapId }) {
  const byKey = doorsByKey(buildingDoors, `${startPixel.x},${startPixel.y}`);
  const key = arrivalTavern(byKey, magicTavernKeyIn(mapId));
  const at = key == null ? null : exteriorArrival([0, 0, 0], [shiftedDoor(byKey.get(key)?.[0])]);
  if (!at) { console.warn('[opening] no tavern door in the start town; the first stand is the usual one'); return false; }
  const [x, y, z] = at.feet;
  player.spawn(x, repositionFeetY(collider.heightAt(x, z), y), z);
  cam.pos = player.eyeAt();
  cam.yaw = Math.atan2(at.normal[0], at.normal[2]);
  cam.pitch = 0;
  return true;
}

/**
 * Starts the opening quest once, after the game-start quests, and keeps the shipwreck page from opening over it.
 * @param {any} questBridge
 */
export function startOpening(questBridge) {
  const machine = questBridge?.machine;
  if (!machine || !questFileFor(OPENING_QUEST)) return null;
  for (const q of machine.quests?.values?.() ?? []) {
    if (q.questName === SHIPWRECK.quest && !q.questComplete) q.getMessage?.(SHIPWRECK.message)?.loadMessage(SHIPWRECK.message, []);
  }
  if (questHeld(machine, OPENING_QUEST)) return null;
  try { return machine.startQuestByName(OPENING_QUEST); } catch (e) { console.warn('[opening] the first quest did not start', e); return null; }
}
