// @ts-check
// Moon Sugar: contraband from Elsweyr. Pickpocketed, mugged or paid as protection money by alchemists; sold to
// townsfolk or stirred into a tavern's keg (justice/street/streetCrimeHost.js). Its picture is in moonSugarArt.js.
import { registerCustomTemplates, setItemFields, mintCondition, registerItemUseHandler } from './itemTemplates.js';
import { addVendorTextures } from '../render/textureReplacement.js';
import { MOON_SUGAR_ART, registerMoonSugarArt } from './moonSugarArt.js';
import { t } from '../ui/textManager.js';
import { MOON_SUGAR_TEMPLATE, MOON_SUGAR_LAW_ROW } from './moonSugarRow.js';

export { MOON_SUGAR_TEMPLATE };
registerCustomTemplates([{ ...MOON_SUGAR_LAW_ROW, name: 'Moon Sugar', worldTextureArchive: MOON_SUGAR_ART.archive, worldTextureRecord: MOON_SUGAR_ART.record }]);
registerMoonSugarArt(addVendorTextures);

export const isMoonSugar = (/** @type {any} */ item) => item?.templateIndex === MOON_SUGAR_TEMPLATE && item?.group === 'UselessItems2';
export const mintMoonSugar = (n = 1) => Object.assign(mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: MOON_SUGAR_TEMPLATE })), { stackCount: Math.max(1, Math.floor(n)) });
export const moonSugarHeld = (/** @type {any[]} */ items) => (items ?? []).reduce((n, it) => n + (isMoonSugar(it) ? Math.max(1, it.stackCount ?? 1) : 0), 0);
/** Takes one twist of moon sugar from the pack. @param {any[]} items */
export function spendMoonSugar(items) {
  const i = (items ?? []).findIndex(isMoonSugar);
  if (i < 0) return false;
  const it = items[i], have = Math.max(1, it.stackCount ?? 1);
  if (have <= 1) items.splice(i, 1); else it.stackCount = have - 1;
  return true;
}

// Using it from the pack asks the street crime host what to do with it here. An empty line closes the pack.
/** @type {((item: any) => string) | null} */
let _user = null;
export function setMoonSugarUser(/** @type {((item: any) => string)|null} */ fn) { _user = typeof fn === 'function' ? fn : null; }
registerItemUseHandler(MOON_SUGAR_TEMPLATE, (item) => {
  const text = _user ? _user(item) : t('street.sugar.nowhere', 'You pocket the moon sugar again. Sell it to someone in a town, or stir it into a tavern\'s keg.');
  return { kind: 'text', text, closesWindow: text === '' };
});
