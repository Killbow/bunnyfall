// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, a fort lord's head in a sack (FortHeads.cs). Item 42000 from the mod's
// ItemTemplates.json, named after the lord ("Cutterface's Head"), its icon Dungeon Systems' sack (head_sack_bandit,
// head_sack_orc, vanilla size) at archive 42000, records 100 and 101 as the mod draws them. The fort rides in the item's
// `message` (the C#'s Fort), the sack in `typeDependentData` (1 = orc); its bounty is fixed by the fort (headSeed).
// The Bounty Warden (bountyWarden.js) buys it; the quests phase will want it as proof (FortHeads.Carried).
import FORT_ITEMS from '../../../../vendor/fortsofdaggerfall/ItemTemplates.json' with { type: 'json' };
import { registerCustomTemplates, setItemFields, mintCondition } from '../../../items/itemTemplates.js';
import { addVendorTextures, decodePng } from '../../../render/textureReplacement.js';

export const HEAD_TEMPLATE = 42000, HEAD_ARCHIVE = 42000, HEAD_BANDIT_RECORD = 100, HEAD_ORC_RECORD = 101;
export const HEAD_GROUP = 'UselessItems2';

const ROWS = FORT_ITEMS.filter((t) => t.index === HEAD_TEMPLATE);

const sackUrl = (/** @type {string} */ name) => new URL(`../../../../vendor/dungeonsystems/Textures/${name}.png`, import.meta.url).href;
async function fetchSack(/** @type {string} */ name) {
  const r = await fetch(sackUrl(name));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

let iconsInstalled = false;
/** The head's template and the two sacks' icons (the inventory and the dropped item draw archive 42000). */
export function installHeadIcons({ fetchBytes = fetchSack, decode = decodePng } = {}) {
  if (iconsInstalled) return 0;
  iconsInstalled = true;
  registerCustomTemplates(ROWS);
  return addVendorTextures([[HEAD_BANDIT_RECORD, 'head_sack_bandit'], [HEAD_ORC_RECORD, 'head_sack_orc']].map(([record, name]) => ({
    archive: HEAD_ARCHIVE, record: /** @type {number} */ (record), frame: 0, standIn: true, readOnly: true, fileName: `${name}.png`,
    build: async () => decode(await fetchBytes(/** @type {string} */ (name))),
  })));
}

/**
 * A lord's head (FortHeads.Make).
 * @param {string} owner the lord's name ("Cutterface")
 * @param {boolean} orc the orc sack
 * @param {number} fort the fort's location id
 */
export function makeHead(owner, orc, fort) {
  const record = orc ? HEAD_ORC_RECORD : HEAD_BANDIT_RECORD;
  return mintCondition(setItemFields({
    group: HEAD_GROUP, templateIndex: HEAD_TEMPLATE, name: `${owner}'s Head`, material: 0, flags: 0,
    variant: 0, message: fort >>> 0, typeDependentData: orc ? 1 : 0, stackCount: 1,
    playerTextureArchive: HEAD_ARCHIVE, playerTextureRecord: record, worldTextureArchive: HEAD_ARCHIVE, worldTextureRecord: record,
  }));
}
export const isHead = (/** @type {any} */ it) => it?.templateIndex === HEAD_TEMPLATE;
/** The heads in a pack (FortHeads.Carried for every fort). */
export const headsIn = (/** @type {any[]} */ items) => (items ?? []).filter(isHead);
/** The head of one fort's lord in a pack, or null (FortHeads.Carried). */
export const carriedHead = (/** @type {any[]} */ items, /** @type {number} */ fort) => (fort ? headsIn(items).find((h) => (h.message >>> 0) === (fort >>> 0)) ?? null : null);
/** The seed of a head's bounty (headPrice): one per fort lord, the same for every player. */
export const headSeed = (/** @type {any} */ it) => Math.imul((it?.message >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0;
