// @ts-check
import { registerCustomTemplates, setItemFields, mintCondition, registerOwnItemImage } from '../../items/itemTemplates.js';
import { installCurrencyArt, CURRENCY_ARCHIVE, DUSK_TOKEN_RECORD } from '../../trade/currencyArt.js';
import { applyRarity, legendaryById } from '../../items/lootRarity.js';
import { createWeapon } from '../../combat/enemyEquipment.js';
import { NYX_COIN_TEMPLATE, NYX_COIN, NYX_COIN_LAW_ROW, NYX_GEAR } from '../../items/lawShopRows.js';
import { DYE_COLORS } from '../../characters/dyes.js';
import { addItem } from '../../items/inventory.js';
import { t } from '../../ui/textManager.js';
import { mintHoodedLantern, HOODED_LANTERN_NAME } from '../../items/hoodedLantern.js';

export { NYX_COIN_TEMPLATE, NYX_COIN };
registerCustomTemplates([{ ...NYX_COIN_LAW_ROW, worldTextureArchive: CURRENCY_ARCHIVE, worldTextureRecord: DUSK_TOKEN_RECORD }]);
installCurrencyArt();
registerOwnItemImage(NYX_COIN_TEMPLATE, () => ({ archive: CURRENCY_ARCHIVE, record: DUSK_TOKEN_RECORD }));
export const isNyxCoin = (/** @type {any} */ item) => item?.templateIndex === NYX_COIN_TEMPLATE;
export const nyxCoins = (n = 1) => Object.assign(mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: NYX_COIN_TEMPLATE })), { stackCount: Math.max(1, Math.trunc(Number(n) || 1)) });
export const nyxCoinsHeld = (/** @type {any[]} */ items) => (items ?? []).reduce((n, it) => n + (isNyxCoin(it) ? Math.max(1, it.stackCount ?? 1) : 0), 0);
export function spendNyxCoins(/** @type {any[]} */ items, /** @type {number} */ n) {
  if (!(n > 0)) return true;
  if (nyxCoinsHeld(items) < n) return false;
  let owed = n;
  for (let i = items.length - 1; i >= 0 && owed > 0; i--) {
    const it = items[i];
    if (!isNyxCoin(it)) continue;
    const have = Math.max(1, it.stackCount ?? 1);
    if (have <= owed) { items.splice(i, 1); owed -= have; } else { it.stackCount = have - owed; owed = 0; }
  }
  return true;
}
export const giveNyxCoins = (/** @type {any[]} */ items, n = 1) => addItem(items, nyxCoins(n));
export const nyxCoinsText = (/** @type {number} */ n) => t('nyx.coins', '{n, plural, one {# Dusk Token} other {# Dusk Tokens}}', { n });

// The gear's records register in lawShopRows.js, so the account service's item law knows them too.
export { NYX_GEAR };

export function mintNyxGear(/** @type {any} */ g) {
  const m = g.make;
  const base = m.kind === 'weapon' ? { group: 'Weapons', ...createWeapon(m.templateIndex, m.material) }
    : m.kind === 'armor' ? mintCondition(setItemFields({ group: 'Armor', templateIndex: m.templateIndex, material: m.material }))
      : mintCondition(setItemFields({ group: 'Jewellery', templateIndex: m.templateIndex }));
  const rec = legendaryById(g.id);
  const item = applyRarity(base, 'legendary', Math.random, rec ? [rec] : []);
  item.isIdentified = true;
  item.bound = true;
  return item;
}

export const NYX_GARMENTS = Object.freeze([
  Object.freeze({ id: 'nyx-cloak', name: 'Nyx-dyed Cloak', templates: [155, 192], price: 20 }),
  Object.freeze({ id: 'nyx-robes', name: 'Nyx-dyed Robes', templates: [163, 200], price: 20 }),
]);
// BUNNYFALL: what the shadow hunts need (systems/shadowHunts/): the Hooded Lantern, the one lure. Price for the owner's review.
export const NYX_HUNT = Object.freeze([
  Object.freeze({ id: 'hooded-lantern', kind: 'lantern', name: HOODED_LANTERN_NAME, price: 5 }),
]);
export function mintNyxGarment(/** @type {any} */ g, /** @type {string} */ gender) {
  const female = gender === 'female';
  const item = mintCondition(setItemFields({ group: female ? 'WomensClothing' : 'MensClothing', templateIndex: g.templates[female ? 1 : 0], dye: DYE_COLORS.Purple, variant: 0 }));
  item.bound = true;
  return item;
}

export const HEART_WARDEN_S = 600;

export function nyxSale(/** @type {any} */ offer, /** @type {{ items: any[], gender?: string, canCarry?: (item: any) => boolean }} */ { items, gender = 'male', canCarry = () => true }) {
  if (!offer) return { ok: false, text: t('nyx.gone', 'Nyx does not sell that.') };
  const piece = offer.kind === 'lantern' ? mintHoodedLantern() : offer.make ? mintNyxGear(offer) : mintNyxGarment(offer, gender);
  if (nyxCoinsHeld(items) < offer.price) return { ok: false, text: t('nyx.short', 'You need {coins}.', { coins: nyxCoinsText(offer.price) }) };
  if (!canCarry(piece)) return { ok: false, reason: 'heavy' };
  spendNyxCoins(items, offer.price);
  addItem(items, piece);
  return { ok: true, item: piece, text: t('nyx.sold', 'Bought: {name}, for {coins}.', { name: offer.name, coins: nyxCoinsText(offer.price) }) };
}
