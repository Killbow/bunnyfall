// @ts-check
import { FISH_GROUP, fishIconArchive, DEEP_WATERS_FISH_TEMPLATES } from './deepWatersFishRows.js';
import { registerCustomTemplates, setItemFields, mintCondition, registerCustomItemGroup } from '../items/itemTemplates.js';
import { modSetting, modLatchedOn } from '../mods/modSettings.js';
import { addVendorTextures, decodePng } from '../render/textureReplacement.js';
import { PASSIVE_FISH_SPECIES, isFishTemplateIndex, speciesOfTemplate, restoreIconAspect } from '../world/passiveFish.js';

export { FISH_GROUP, fishIconArchive, DEEP_WATERS_FISH_TEMPLATES };
registerCustomTemplates(DEEP_WATERS_FISH_TEMPLATES);
for (const t of DEEP_WATERS_FISH_TEMPLATES) registerCustomItemGroup(t.index, FISH_GROUP, () => modLatchedOn('iliac-puddle-no-more') ?? modSetting('iliac-puddle-no-more', 'Enabled') === true);

export const fishPictureUrl = (name) => new URL(`../../vendor/iliac-puddle-no-more/Flats/${name}.png`, import.meta.url).href;

async function fetchPicture(name) {
  const r = await fetch(fishPictureUrl(name));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

let _iconsInstalled = false;
export function installDeepWatersFishIcons({ fetchBytes = fetchPicture, decode = decodePng } = {}) {
  if (_iconsInstalled) return 0;
  _iconsInstalled = true;
  return addVendorTextures(PASSIVE_FISH_SPECIES.map((s) => ({
    archive: fishIconArchive(s.templateIndex), record: 0, frame: 0, standIn: true, fileName: `${s.textureName}.png`,
    build: async () => restoreIconAspect(await decode(await fetchBytes(s.textureName)), s.billboardAspect),
  })));
}
export function _resetFishIconsForTests() { _iconsInstalled = false; }

export function createFishItem(species) {
  if (!species) return null;
  const item = mintCondition(setItemFields({ group: FISH_GROUP, templateIndex: species.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  return item?.templateIndex === species.templateIndex ? item : null;
}

const SET_ITEM_FIELDS = Object.freeze([
  'name', 'playerTextureArchive', 'playerTextureRecord', 'worldTextureArchive', 'worldTextureRecord', 'material', 'nativeMaterialValue',
  'dye', 'dyeColor', 'weightInKg', 'variant', 'rriVariant', 'value', 'flags', 'currentCondition', 'maxCondition', 'typeDependentData',
  'enchantmentPoints', 'message', 'stackCount',
]);

/**
 * @param {Array<any>} items
 * @returns {number}
 */
export function normalizeFishItems(items) {
  let n = 0;
  for (let i = 0; i < (items?.length ?? 0); i++) {
    const it = items[i];
    if (!it || it.group === FISH_GROUP || !isFishTemplateIndex(it.templateIndex)) continue;
    const { stackCount, currentCondition, maxCondition } = it;
    const fresh = createFishItem(speciesOfTemplate(it.templateIndex));
    for (const k of SET_ITEM_FIELDS) delete it[k];
    Object.assign(it, fresh, { stackCount, currentCondition, maxCondition });
    n++;
  }
  return n;
}

export const fishSpeciesOfItem = (item) => (item && isFishTemplateIndex(item.templateIndex) ? speciesOfTemplate(item.templateIndex) : null);
