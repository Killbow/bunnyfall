import {
  FORAGING_TEMPLATES, FORAGING_VENDOR, FORAGING_GROUP, FORAGING_QUEST_LIST, FT, TOOL_TEMPLATES, FORAGING_TEXTURE_ARCHIVES,
  foragingRefusal, checksRefusal, woodAxeBundles, woodAxeMessage, pickAxeQuest, sickleQuest, fishingCount, fishingMessage, fishTemplate,
  spadeQuest, basketDraw, basketFind, TOOL_QUESTS, brokeMessage, FOODS, FORAGING_COMMAND,
  foragingLootItem, containerLootDraw, dungeonLootDraw, corpseLootDraw,
} from './foragingLaw.js';
import { registerCustomTemplates, registerItemUseHandler, registerCustomItemsForGroup, setItemFields, mintCondition, templateByIndex } from '../items/itemTemplates.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { registerQuestList } from '../systems/quest/questLists.js';
import { registerCommand, gateConsoleCommand } from '../ui/consoleCommands.js';
import { modSetting } from '../mods/modSettings.js';
import { hudText, popupMessage } from '../ui/notify.js';
import { addItem } from '../items/inventory.js';
import { lowerCondition } from '../characters/equip.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { liveStat, maxFatigue, FATIGUE_MULTIPLIER } from '../characters/statMods.js';
import { survivalOn } from '../systems/survival/switch.js';
import { createSurvivalItem } from '../systems/survival/items.js';
import { SKINNING_KNIFE } from '../net/professionLaw.js';
import { registerContainerLootHandler } from '../items/containerLoot.js';
import { registerTabledLootHandler } from '../items/loot.js';
import { registerEnemyDeathHandler } from '../characters/corpseMarker.js';
import { noteAct } from '../systems/questlines/qlActs.js';

// Templates register at import whatever the switch says, so a saved tool never vanishes; switched off it is inert.
registerCustomTemplates(FORAGING_TEMPLATES);

export const foragingOn = () => modSetting(FORAGING_VENDOR, 'Enabled') === true;

// Online the six tools shelve whatever the switch says; the foods and the Wood Bundle follow the switch.
export const foragingCustomItemsForGroup = (group) => {
  if (group !== FORAGING_GROUP) return [];
  if (foragingOn()) return FORAGING_TEMPLATES.map((t) => t.index);
  return isOnlinePage() ? [...TOOL_TEMPLATES] : [];
};
registerCustomItemsForGroup(foragingCustomItemsForGroup);

/**
 * @typedef {object} ForagingHost
 * @property {() => import('./foragingLaw.js').ForagingWorld} world
 * @property {() => number} monthValue
 * @property {() => object} [entity]
 * @property {(name: string) => boolean} startQuest
 * @property {() => boolean} [professionsOpen]
 * @property {(action: string) => (string|null)} [keyLabel]
 * @property {(templateIndex: number) => (false|'started'|'taken')} [professionUse]
 */
let _host = /** @type {ForagingHost|null} */ (null);
export function setForagingHost(h) { const prev = _host; _host = h ?? null; return prev; }
export const foragingHost = () => _host;

// With no host a use is inside, the one answer that never lets a tool work where it should not.
const INSIDE = Object.freeze({
  inside: true, insideDungeon: false, insideCastle: false, locationType: 0xffff, inLocationRect: false, hour: 12, climate: 0,
  region: 0, enemiesNear: false, carriedWeight: 0, maxEncumbrance: 1, swimming: false, exteriorWater: 'None',
});
const worldNow = () => _host?.world?.() ?? INSIDE;

let _random = Math.random;
export function _setForagingRandomForTests(fn) { _random = fn ?? Math.random; }

export function createForagingItem(templateIndex) {
  if (!(templateIndex >= FT.WoodAxe && templateIndex <= FT.Egg)) return createSurvivalItem(templateIndex);
  return mintCondition(setItemFields({ group: FORAGING_GROUP, templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
}
function give(entity, templateIndex, n) {
  if (!entity || !templateIndex) return;
  if (!Array.isArray(entity.items)) entity.items = [];
  for (let i = 0; i < n; i++) {
    const item = createForagingItem(templateIndex);
    if (item) addItem(entity.items, item, 'back');
  }
}
// A missing quest returns false: DFU's StartQuest(null) throws, which ends the use before its wear.
const startQuest = (name) => !!_host?.startQuest?.(name);

const stats = (entity) => ({
  intelligence: liveStat(entity, 'intelligence'), strength: liveStat(entity, 'strength'),
  agility: liveStat(entity, 'agility'), endurance: liveStat(entity, 'endurance'),
});

function wear(item, collection, entity) {
  lowerCondition(item, 1, entity, (line) => popupMessage(line), collection);
  if ((item.currentCondition ?? 0) > 0) return;
  hudText(brokeMessage(item.templateIndex, item.name));
  if (collection) { const i = collection.indexOf(item); if (i >= 0) collection.splice(i, 1); }
}

// A profession's act keeps no daylight hours, by night as by day.
const ACT_KEEPS_NO_HOURS = Object.freeze(['daylight']);
export const foragingActRefusal = (templateIndex, skip = null) => foragingRefusal(templateIndex, worldNow(), skip ? [...skip, ...ACT_KEEPS_NO_HOURS] : ACT_KEEPS_NO_HOURS);
export const actChecksRefusal = (order, lines) => checksRefusal(order, lines, worldNow());
export const foragingToolIn = (entity, templateIndex) =>
  (Array.isArray(entity?.items) ? entity.items.find((it) => it?.templateIndex === templateIndex && (it.currentCondition ?? 1) > 0) : null) ?? null;
export const wearForagingTool = (item, entity) => { if (item && entity) wear(item, entity.items ?? null, entity); };

export const PROFESSION_TOOL_HOW = Object.freeze({
  [FT.WoodAxe]: (k) => `Logging is done at a tree in the wilderness: walk up to one until its acts show, then press ${k} (or use the Wood-Axe). Only some trees can be felled each day.`,
  [FT.PickAxe]: (k) => `Mining is done at an ore vein or a boulder in the wilderness, or a vein in a dungeon: walk up to one until its acts show, then press ${k} (or use the Pick-Axe).`,
  [FT.Sickle]: (k) => `Herbalism is done at an herb patch in the wilderness: walk up to one until its acts show, then press ${k} (or use the Sickle).`,
  [FT.Basket]: (k) => `The Basket searches an herb patch in the wilderness for food: walk up to one until its list shows, then use the Basket (or choose Search with the Basket on the list and press ${k}).`,   // PROF-MENU: the node's list, not the act choice key
  [FT.FishingNet]: (k) => `Fishing is done in water: stand or swim in it, or be at sea, until its acts show, then press ${k} (or use the Fishing-Net).`,
  [SKINNING_KNIFE.templateIndex]: (k) => `Hunting is done at a body you killed: walk up to it until its acts show, then press ${k} (or use the Skinning Knife).`,
});
export function professionToolLine(templateIndex) {
  const how = PROFESSION_TOOL_HOW[templateIndex];
  if (!how || !isOnlinePage() || _host?.professionsOpen?.() !== true) return null;
  return how(_host.keyLabel?.('Interact') || 'E', _host.keyLabel?.('ActChoice') || 'the act choice key');
}

export function useForagingTool(item, collection, { entity } = {}) {
  const how = professionToolLine(item?.templateIndex);
  if (how) {
    const took = _host?.professionUse?.(item.templateIndex) ?? false;
    if (took === 'started') return { kind: 'foraging' };
    if (took) return { kind: 'foraging', refused: true };
    hudText(how);
    return { kind: 'foraging', refused: true, text: how, said: true };
  }
  if (!foragingOn() || !entity) return null;
  const w = worldNow();
  const refusal = foragingRefusal(item.templateIndex, w);
  if (refusal) {
    hudText(refusal);
    return { kind: 'foraging', refused: true };
  }
  const s = stats(entity);
  const cc = survivalOn();
  let text = null;
  let started = false;
  switch (item.templateIndex) {
    case FT.WoodAxe: {
      const n = woodAxeBundles({ ...s, climate: w.climate }, _random);
      give(entity, FT.WoodBundle, n);
      if (n > 0) noteAct('wood-chopped');
      text = woodAxeMessage(n);
      started = startQuest(TOOL_QUESTS[FT.WoodAxe]);
      break;
    }
    case FT.PickAxe: started = startQuest(pickAxeQuest(s)); break;
    case FT.Sickle: started = startQuest(sickleQuest(w.climate, _host?.monthValue?.() ?? 0)); break;
    case FT.FishingNet: {
      const n = fishingCount(s, _random);
      give(entity, fishTemplate(cc), n);
      if (n > 0) noteAct('fish-caught');
      text = fishingMessage(n);
      started = startQuest(TOOL_QUESTS[FT.FishingNet]);
      break;
    }
    case FT.Spade: started = startQuest(spadeQuest(s, false)); break;
    case FT.Basket: {
      const find = basketFind(basketDraw({ intelligence: s.intelligence, climate: w.climate, monthValue: _host?.monthValue?.() ?? 0 }, _random), cc);
      give(entity, find.templateIndex, find.count);
      if (find.count > 0 && find.templateIndex !== FT.Egg) noteAct('herb-gathered');
      text = find.message;
      started = startQuest(TOOL_QUESTS[FT.Basket]);
      break;
    }
    default: return null;
  }
  if (started) wear(item, collection, entity);
  return { kind: 'foraging', text };
}

export function eatForagingFood(item, collection, { entity } = {}) {
  if (!foragingOn() || !entity) return null;
  const f = FOODS[item.templateIndex];
  if (!f) return null;
  hudText(f.text);
  entity.fatigue = Math.min(maxFatigue(entity), (entity.fatigue ?? 0) + f.fatigue * FATIGUE_MULTIPLIER);
  if (f.health) entity.health = Math.min(entity.maxHealth ?? Infinity, (entity.health ?? 0) + f.health);
  if (f.magicka) entity.magicka = Math.min(entity.maxMagicka ?? Infinity, (entity.magicka ?? 0) + f.magicka);
  if (collection) { const i = collection.indexOf(item); if (i >= 0) collection.splice(i, 1); }
  return { kind: 'foraging' };
}

export function foragingToolsCommand() {
  if (!foragingOn()) return `Command ${FORAGING_COMMAND.name.toUpperCase()} not found.`;
  if (isOnlinePage()) return FORAGING_COMMAND.refusedOnline;
  const entity = _host?.entity?.();
  if (!entity) return FORAGING_COMMAND.answer;
  for (const t of TOOL_TEMPLATES) give(entity, t, 1);
  return FORAGING_COMMAND.answer;
}

function addLootItems(items, { table, count }, luck, quality, rolls = _random) {
  let added = 0;
  for (let i = 0; i < count; i++) {
    const t = foragingLootItem(table, luck, quality, rolls);
    if (!t) continue;
    const item = createForagingItem(t);
    if (item) { addItem(items, item, 'back'); added++; }
  }
  return added;
}
export function onForagingContainerLoot(args) {
  if (!foragingOn() || !Array.isArray(args?.items) || args.buildingType == null) return 0;
  return addLootItems(args.items, containerLootDraw(args, _random), args.luck ?? 50, args.quality ?? 0);
}
export function onForagingPileLoot(args) {
  if (!foragingOn() || !Array.isArray(args?.items)) return 0;
  return addLootItems(args.items, dungeonLootDraw(args.locationIndex, args.rolls ?? _random), args.luck ?? 50, -1, args.rolls ?? _random);
}
export function onForagingEnemyDeath(entity, opts = {}) {
  if (!foragingOn() || !entity || entity.isPlayer || !Array.isArray(entity.items)) return 0;
  return addLootItems(entity.items, corpseLootDraw(entity, opts.rolls ?? _random), opts.luck ?? 50, -1, opts.rolls ?? _random);
}

export const foragingTextureUrl = (archive) => new URL(`../../vendor/foraging/Textures/${archive}_0-0.png`, import.meta.url).href;

let _installed = false;
export function installForaging({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  registerQuestList(FORAGING_QUEST_LIST, foragingOn);
  const toolUse = (item, collection, ctx) => useForagingTool(item, collection, ctx);
  toolUse.usable = (item) => foragingOn() || !!professionToolLine(item?.templateIndex);
  for (const t of TOOL_TEMPLATES) registerItemUseHandler(t, toolUse);
  const knifeUse = (item, collection, ctx) => (professionToolLine(item?.templateIndex) ? useForagingTool(item, collection, ctx) : null);
  knifeUse.usable = (item) => !!professionToolLine(item?.templateIndex);
  registerItemUseHandler(SKINNING_KNIFE.templateIndex, knifeUse);
  const eat = (item, collection, ctx) => eatForagingFood(item, collection, ctx);
  eat.usable = () => foragingOn();
  for (const t of Object.keys(FOODS)) registerItemUseHandler(Number(t), eat);
  registerCommand(FORAGING_COMMAND.name, FORAGING_COMMAND.description, FORAGING_COMMAND.usage, () => foragingToolsCommand());
  gateConsoleCommand(FORAGING_COMMAND.name, foragingOn);
  // Loot handlers register in the mod's own order, after any mod that loaded earlier.
  registerContainerLootHandler(FORAGING_VENDOR, onForagingContainerLoot);
  registerTabledLootHandler(FORAGING_VENDOR, onForagingPileLoot);
  registerEnemyDeathHandler(FORAGING_VENDOR, onForagingEnemyDeath);
  const load = fetchBytes ?? (async (archive) => {
    const r = await fetch(foragingTextureUrl(archive));
    if (!r.ok) throw new Error(`foraging ${archive}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return addVendorTextures(FORAGING_TEXTURE_ARCHIVES.map((archive) => ({
    archive, record: 0, frame: 0, standIn: true, lazy: true, fileName: `${archive}_0-0`, load: () => load(archive),
  })));
}
export function _resetForagingInstall() {
  _installed = false;
  registerContainerLootHandler(FORAGING_VENDOR, null);
  registerTabledLootHandler(FORAGING_VENDOR, null);
  registerEnemyDeathHandler(FORAGING_VENDOR, null);
}

export const isForagingItem = (item) => !!item && !!templateByIndex(item.templateIndex) && item.templateIndex >= FT.WoodAxe && item.templateIndex <= FT.Egg;
