// Removing one enchantment a piece already holds at the Item Maker: price, refusals, what it takes and the item law.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { applyEnchantments, keptEnchantments, itemEnchantmentPower } from '../src/magic/enchanting.js';
import { enchantmentSettings, forcedEnchantments } from '../src/magic/enchantmentCatalogue.js';
import { removalDecision, removeEnchantmentRow, removalPrice, REMOVE_ARGENTS, REMOVE_ARGENTS_MASTER } from '../src/magic/enchantRemoval.js';
import { itemFindings } from '../src/items/itemLaw.js';
import { ENCHANTMENT_TYPES as T } from '../src/formats/magicDef.js';
import { rareEnchantWorth, holdsRareFlavour, craftedRarityWorth } from '../src/items/lootRarity.js';
import { itemBaseValue } from '../src/items/itemTemplates.js';
import { ItemMakerWindow } from '../src/ui/itemMakerWindow.js';
import { totalGoldAmount } from '../src/justice/court.js';
import { unitWeightInKg } from '../src/items/inventory.js';

const AFFIXES = [{ id: 'damage', value: 25 }, { id: 'stat', param: 'strength', value: 10 }, { id: 'stat', param: 'agility', value: 10 }, { id: 'skill', param: 29, value: 20 }];
const rare = (t = 118) => {
  const it = { ...createWeapon(t, 9), rarity: 'rare', isIdentified: true, enchantments: [{ type: T.CastWhenStrikes, param: 7 }], affixes: AFFIXES };
  it.value = itemBaseValue(it) + 5000 + rareEnchantWorth(it);
  return it;
};
const owner = (items, n = 1000) => ({ items: [...items], goldPieces: n });

test('the price is 200 Argents, 100 for a Master Enchanter', () => {
  assert.equal(REMOVE_ARGENTS, 200);
  assert.equal(REMOVE_ARGENTS_MASTER, 100);
  assert.equal(removalPrice(false), 200);
  assert.equal(removalPrice(true), 100);
});

test('a Rare loses its random flavour and stays lawful, cheaper by the flavour worth', () => {
  const it = rare();
  assert.deepEqual(itemFindings(it), []);
  const was = it.value;
  const d = removeEnchantmentRow(it, 0, { funds: 500 });
  assert.equal(d.kind, 'remove');
  assert.equal(d.price, 200);
  assert.deepEqual(it.enchantments, []);
  assert.equal(it.value, was - rareEnchantWorth(it));
  assert.equal(holdsRareFlavour(it), false);
  assert.deepEqual(itemFindings(it), []);
  // The Item Maker still takes it, and the rows laid after it are judged as before.
  assert.deepEqual(keptEnchantments(it), []);
  applyEnchantments(it, [enchantmentSettings('PotentVs', 2)]);
  assert.deepEqual(itemFindings(it), []);
});

test('a crafted Rare without its flavour is not stripped of the flavour worth twice at the counter', () => {
  const it = { ...rare(), provenance: '0123456789abcdef' };
  const before = craftedRarityWorth(it);
  removeEnchantmentRow(it, 0, { funds: 500 });
  assert.equal(craftedRarityWorth(it), before - rareEnchantWorth(it));
});

test('the law still refuses a Rare whose own row is not a flavour', () => {
  const it = rare();
  it.enchantments = [{ type: T.CastWhenStrikes, param: 99 }];
  assert.ok(itemFindings(it).includes('enchantments'));
});

test('a row the Item Maker laid is removed and its points come back', () => {
  const it = applyEnchantments(rare(), [enchantmentSettings('PotentVs', 2)]);
  const kept = keptEnchantments(it);
  assert.equal(kept.length, 2);
  assert.equal(kept[1].at, 1);
  removeEnchantmentRow(it, 1, { funds: 500 });
  assert.equal(it.enchantments.length, 1);
  assert.equal(it.enchantments[0].type, T.CastWhenStrikes);
  assert.deepEqual(itemFindings(it), []);
});

test('the funds are checked; gold is charged only on a page with no Argent account', () => {
  const it = rare();
  assert.equal(removalDecision(it, 0, { funds: 199 }).kind, 'noFunds');
  assert.match(removalDecision(it, 0, { funds: 199, argents: true }).text, /Argents/);
  assert.equal(removalDecision(it, 0, { funds: 100, master: true }).kind, 'remove');
  const paid = owner([rare()], 300);
  removeEnchantmentRow(paid.items[0], 0, { owner: paid });
  assert.equal(totalGoldAmount(paid), 300);
  const p = owner([it], 300);
  removeEnchantmentRow(it, 0, { owner: p, funds: totalGoldAmount(p), payGold: true });
  assert.equal(totalGoldAmount(p), 100);
});

test('a curse row is left to Lift Curse', () => {
  const it = rare();
  it.cursed = { type: T.UserTakesDamage, param: 1 };
  it.enchantments.push({ type: T.UserTakesDamage, param: 1 });
  assert.deepEqual(itemFindings(it), []);
  assert.equal(removalDecision(it, 1, { funds: 500 }).kind, 'curse');
  // The flavour can go; the cursed piece stays lawful and in the Item Maker.
  assert.equal(removeEnchantmentRow(it, 0, { funds: 500 }).kind, 'remove');
  assert.equal(it.enchantments.length, 1);
  assert.deepEqual(itemFindings(it), []);
  assert.ok(keptEnchantments(it));
});

test('a side effect stays when the powers need its points', () => {
  const it = createWeapon(118, 9);
  it.isIdentified = true;
  const power = itemEnchantmentPower(it);
  const side = enchantmentSettings('UserTakesDamage', 0);
  const powers = [];
  for (const p of [0, 1, 2, 3]) if (powers.reduce((n, e) => n + e.enchantCost, 0) <= power) powers.push(enchantmentSettings('PotentVs', p));
  const need = powers.reduce((n, e) => n + e.enchantCost, 0);
  assert.ok(need > power && need <= power - side.enchantCost, `powers ${need} against ${power}`);
  applyEnchantments(it, [...powers, side]);
  assert.deepEqual(itemFindings(it), []);
  const sideAt = it.enchantments.length - 1;
  assert.equal(removalDecision(it, sideAt, { funds: 500 }).kind, 'overLimit');
  // With a power gone first, the side effect can go.
  removeEnchantmentRow(it, 0, { funds: 500 });
  const d = removalDecision(it, it.enchantments.length - 1, { funds: 500 });
  assert.equal(d.kind, powers.slice(1).reduce((n, e) => n + e.enchantCost, 0) <= power ? 'remove' : 'overLimit');
});

test('a power forced by a bound soul goes only with the soul', () => {
  const it = createWeapon(118, 9);
  it.isIdentified = true;
  const soul = 31; // a Daedra Lord
  const want = forcedEnchantments('SoulBound', soul);
  assert.ok(want);
  const bind = { ...enchantmentSettings('SoulBound', soul) };
  const forced = [...want.powers, ...want.sideEffects];
  applyEnchantments(it, [bind, ...forced]);
  const childAt = it.enchantments.findIndex((e) => typeof e.parentEnchantment === 'string');
  assert.ok(childAt > 0);
  assert.equal(removalDecision(it, childAt, { funds: 500 }).kind, 'forced');
  const weighed = it.weightInKg;
  assert.equal(removeEnchantmentRow(it, 0, { funds: 500 }).kind, 'remove');
  assert.deepEqual(it.enchantments, []);
  // The Daedra Lord's Extra Weight went with it, so the weight is back to a quarter.
  if (forced.some((f) => f.type === 'ExtraWeight')) assert.ok(it.weightInKg < weighed);
});

test('Feather Weight taken away gives the piece its weight back', () => {
  const it = createWeapon(118, 9);
  it.isIdentified = true;
  const stock = unitWeightInKg(it);
  applyEnchantments(it, [enchantmentSettings('FeatherWeight')]);
  assert.equal(it.weightInKg, 0.25);
  removeEnchantmentRow(it, 0, { funds: 500 });
  assert.ok(it.weightInKg > 0.25);
  assert.equal(it.weightInKg, Math.round(stock * 100) / 100);
});

test('the window asks once, then removes on the second press', () => {
  const it = rare();
  const p = owner([it], 1000);
  const win = new ItemMakerWindow({ packItems: () => p.items, player: p, entity: p, icons: {}, masterEnchanter: () => true });
  win._selectItem(it);
  const [row] = win._lists().powers;
  win._pressKept(row);
  assert.equal(it.enchantments.length, 1);
  assert.equal(win.armed, 0);
  assert.equal(win.box, null);
  win._pressKept(row);
  assert.equal(it.enchantments.length, 0);
  assert.equal(win.armed, null);
  assert.equal(totalGoldAmount(p), 900);
  assert.match(win.box.rows[0].text, /100 gold/);
});

test('online, the window burns Argents first and removes the row only when paid', async () => {
  const it = rare();
  const p = owner([it], 1000);
  const asked = [];
  let answer = { ok: false, text: 'short' };
  const removal = { balance: () => 500, pay: async (item, tier, at, apply) => { asked.push(tier); return answer.ok ? apply(item, p) : answer; } };
  const win = new ItemMakerWindow({ packItems: () => p.items, player: p, entity: p, icons: {}, masterEnchanter: () => false, removal });
  win._selectItem(it);
  const [row] = win._lists().powers;
  win._pressKept(row); win._pressKept(row);
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(asked, ['plain']);
  assert.equal(it.enchantments.length, 1);
  assert.equal(win.box.rows[0].text, 'short');
  answer = { ok: true };
  win._pressKept(row); win._pressKept(row);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(it.enchantments.length, 0);
  assert.equal(totalGoldAmount(p), 1000);
  assert.match(win.box.rows[0].text, /200 Argents/);
});

test('a piece the Item Maker enchanted comes back to it; a found magic item does not', async () => {
  const { itemMakerFilter } = await import('../src/ui/itemMakerWindow.js');
  const it = createWeapon(118, 9);
  it.isIdentified = true;
  applyEnchantments(it, [enchantmentSettings('PotentVs', 2)]);
  assert.ok(itemMakerFilter(it, 'WeaponsAndArmor'));
  applyEnchantments(it, [enchantmentSettings('FeatherWeight')]);
  assert.equal(it.enchantments.length, 2);
  assert.deepEqual(itemFindings(it), []);
  const found = { ...createWeapon(118, 9), magic: true, isIdentified: true, enchantments: [{ type: T.CastWhenStrikes, param: 7 }] };
  assert.equal(keptEnchantments(found), null);
  assert.equal(itemMakerFilter(found, 'WeaponsAndArmor'), false);
});
