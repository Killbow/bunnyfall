// @ts-check
// The Dusk Amulet: bought at a Mages Guild for Dusk Tokens, burned inside a dungeon to open a Dusk Dungeon
// (systems/dusk/duskWiring.js). The classic amulet's picture, in Star Glass blue.
import { registerCustomTemplates, setItemFields, mintCondition, registerItemUseHandler } from './itemTemplates.js';
import { DYE_COLORS } from '../characters/dyes.js';
import { t } from '../ui/textManager.js';
import { DUSK_AMULET_TEMPLATE, DUSK_AMULET_LAW_ROW } from './duskAmuletRow.js';

export { DUSK_AMULET_TEMPLATE };
export const duskAmuletName = () => t('dusk.amulet.name', 'Dusk Amulet');
registerCustomTemplates([{ ...DUSK_AMULET_LAW_ROW, name: 'Dusk Amulet', worldTextureArchive: 254, worldTextureRecord: 56, iconDye: DYE_COLORS.StarGlass }]);

export const isDuskAmulet = (/** @type {any} */ item) => item?.templateIndex === DUSK_AMULET_TEMPLATE && item?.group === 'UselessItems2';
export const mintDuskAmulet = () => Object.assign(mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: DUSK_AMULET_TEMPLATE })), { stackCount: 1 });
export const duskAmuletsHeld = (/** @type {any[]} */ items) => (items ?? []).reduce((n, it) => n + (isDuskAmulet(it) ? Math.max(1, it.stackCount ?? 1) : 0), 0);
/** Takes one amulet from the pack. @param {any[]} items */
export function spendDuskAmulet(items) {
  const i = (items ?? []).findIndex(isDuskAmulet);
  if (i < 0) return false;
  const it = items[i], have = Math.max(1, it.stackCount ?? 1);
  if (have <= 1) items.splice(i, 1); else it.stackCount = have - 1;
  return true;
}

// Using the amulet from the pack asks the wiring to burn it. An empty line closes the pack so the burn can show.
/** @type {((item: any) => string) | null} */
let _opener = null;
export function setDuskAmuletOpener(/** @type {((item: any) => string)|null} */ fn) { _opener = typeof fn === 'function' ? fn : null; }
registerItemUseHandler(DUSK_AMULET_TEMPLATE, (item) => {
  const text = _opener ? _opener(item) : t('dusk.amulet.cold', 'The amulet stays cold here. Burn it inside a dungeon, online.');
  return { kind: 'text', text, closesWindow: text === '' };
});
