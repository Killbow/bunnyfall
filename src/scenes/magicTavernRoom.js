// @ts-check
// A tavern entry swaps in the shared hall, and the host keeps the original hit as the way back out.

import { BUILDING_TYPES } from '../world/buildingNames.js';
import { collectInteriorPeople } from '../characters/interiorPeople.js';
import { blockBuildingCount, makeBuildingKey } from '../talk/talkTopics.js';
import { magicTavernsOn, magicTavernKeyOf, MAGIC_ROOM, MAGIC_HALL_BLOCKS, MAGIC_KEEPER } from '../systems/magicTavern.js';
import { magicGlassRestyle } from '../render/magicTavernLook.js';
import { t } from '../ui/textManager.js';
import { fortSiteOfMapId } from '../mods/forts/fortSites.js';

export const magicHallGreeting = () => t('magictavern.enter', 'The portal closes behind you. Stars wheel beyond the windows, and Nyx polishes a glass at the bar.');

/** @type {Map<number, number | null>} */
const chosen = new Map();

/** @param {any[]} locBlocks */
export function tavernKeysOf(locBlocks) {
  const out = [];
  for (const b of locBlocks ?? []) {
    const list = b?.dfBlock?.rmbBlock?.fldHeader?.buildingDataList;
    const n = blockBuildingCount(b?.dfBlock) ?? list?.length ?? 0;
    for (let i = 0; i < n; i++) if (list?.[i]?.buildingType === BUILDING_TYPES.Tavern) out.push(makeBuildingKey(b.x ?? 0, b.y ?? 0, i));
  }
  return out;
}

/**
 * @param {number} mapId
 * @param {any[]} locBlocks
 */
export function noteTown(mapId, locBlocks) {
  if (!magicTavernsOn() || !mapId || fortSiteOfMapId(mapId)) return null;   // BUNNYFALL: never in a fort town
  const id = mapId >>> 0;
  if (!chosen.has(id)) chosen.set(id, magicTavernKeyOf(id, tavernKeysOf(locBlocks)));
  return chosen.get(id) ?? null;
}

/** The town's magical tavern as chosen when its pixel was built, or null (not built yet, or none). @param {number} mapId */
export const magicTavernKeyIn = (mapId) => (magicTavernsOn() && mapId ? chosen.get(mapId >>> 0) ?? null : null);

/**
 * @param {number} mapId
 * @param {number} buildingKey
 */
export const isMagic = (mapId, buildingKey) => magicTavernsOn() && !!mapId && chosen.get(mapId >>> 0) === buildingKey;

/**
 * @param {Array<{ buildingKey?: number, name?: string }>} rows
 * @param {number} mapId
 */
export function markMagicTavernRows(rows, mapId) {
  for (const r of rows) if (r.buildingKey != null && isMagic(mapId, r.buildingKey)) r.name = t('magictavern.name', 'The Nowhere Tavern');
  return rows;
}

/** @type {{ name: string, record: number } | null | undefined} */
let grandest;
/** @param {any} blocks */
export function grandestTavern(blocks) {
  if (grandest !== undefined) return grandest;
  grandest = null;
  try {
    let best = -1;
    const names = [];
    for (let i = 0; i < (blocks?.count ?? 0); i++) { const n = blocks.getBlockName(i); if (n && MAGIC_HALL_BLOCKS.test(n)) names.push(n); }
    for (const name of names.sort()) {
      const rmb = blocks.getBlockByName(name)?.rmbBlock;
      const list = rmb?.fldHeader?.buildingDataList;
      for (let r = 0; r < (rmb?.subRecords?.length ?? 0); r++) {
        const inside = rmb.subRecords[r]?.interior;
        if (!inside || list?.[r]?.buildingType !== BUILDING_TYPES.Tavern) continue;
        const size = (inside.block3dObjectRecords?.length ?? 0) + (inside.blockFlatObjectRecords?.length ?? 0);
        if (size > best) { best = size; grandest = { name, record: r }; }
      }
    }
    if (!grandest) console.warn('[magic tavern] no tavern interior found - magical taverns stay plain');
  } catch (e) { console.warn('[magic tavern] the grandest tavern could not be found', e?.message ?? e); }
  return grandest;
}

/** @param {{ hit: any, building: any, blocks: any, mapId: number }} p */
export function magicHallEntry({ hit, building, blocks, mapId }) {
  if (!building || building.buildingType !== BUILDING_TYPES.Tavern || !isMagic(mapId, building.buildingKey)) return null;
  try {
    const pick = grandestTavern(blocks);
    const dfBlock = pick ? blocks.getBlockByName(pick.name) : null;
    if (!pick || !dfBlock?.rmbBlock?.subRecords?.[pick.record]?.interior) return null;
    const origin = hit?.dfBlock?.rmbBlock?.subRecords?.[hit.recordIndex];
    const folk = origin?.interior ? collectInteriorPeople(origin) : [];
    // The hall takes the door's place but not its turn; the pose can take off a place, not a turn.
    const m = Array.from(hit.door.matrix);
    const door = { ...hit.door, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, m[12], m[13], m[14], 1] };
    return { hit: { ...hit, door, dfBlock, recordIndex: pick.record, season: 0, restyle: magicGlassRestyle(), roomModels: undefined }, folk };
  } catch (e) { console.warn('[magic tavern] the hall would not open', e?.message ?? e); return null; }
}

/**
 * @param {any[]} people
 * @param {Array<any>} folk
 * @param {Array<[number, number, number]>} spots
 * @param {(factionID: number) => boolean} isKeeper
 */
export function seatMagicFolk(people, folk, spots, isKeeper) {
  const seats = [...people.map((p) => /** @type {[number, number, number]} */ ([p.x, p.y, p.z])), ...spots];
  if (!seats.length || !folk.length) return;
  const keeper = folk.find((f) => isKeeper(f.factionID)) ?? folk[0];
  const order = [keeper, ...folk.filter((f) => f !== keeper)].slice(0, seats.length);
  people.length = 0;
  order.forEach((f, i) => {
    const [x, y, z] = seats[i];
    const nyx = f === keeper;
    people.push({
      ...f, x, y, z, active: true, questBehaviour: null,
      ...(nyx ? { guildClerkArt: MAGIC_KEEPER.art, _mwLook: null, editorPerson: { name: MAGIC_KEEPER.name, lines: [] }, magicKeeper: true } : {}),
    });
  });
}

// All magical taverns share one relay room, and sharedOrigin is the door's place, which the pose takes off.
/** @param {number[] | null} doorOrigin */
export const magicRoomIdentity = (doorOrigin) => ({
  buildingKey: MAGIC_ROOM.buildingKey, layout: null, sharedMapId: MAGIC_ROOM.mapId, sharedOrigin: doorOrigin ? [doorOrigin[0], doorOrigin[1], doorOrigin[2]] : [0, 0, 0],
});
