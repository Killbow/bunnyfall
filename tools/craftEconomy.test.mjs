// Crafting economy guards from the 2026-12-22 crafting audit: metal upgrades, tempered found pieces, salvage without a
// realm record, farm product orders and the southern Orchard Tart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { weaponOfMaterial } from '../src/combat/enemyEquipment.js';
import { applyRarity, affixesWorth, craftedRarityWorth } from '../src/items/lootRarity.js';
import { itemBaseValue } from '../src/items/itemTemplates.js';
import { upgradeRecipeOf } from '../src/net/upgradeLaw.js';
import { upgradeMaterialItem, temperItem } from '../src/professions/smithItems.js';
import { counterValueOf } from '../src/trade/tradeModes.js';
import { salvagePieces } from '../server-account/src/salvage.js';
import { salvageDescriptor } from '../src/net/salvageLaw.js';
import { LOOSE_ORIGIN } from '../src/net/bagLaw.js';
import { PRODUCT_ORDERS, productOrder, ordersFor, orderFillable } from '../src/net/farm/workshopLaw.js';
import { COOKING_RECIPES } from '../src/net/recipeLaw.js';
import { HERB_TABLES } from '../src/net/nodeLaw.js';
import { CLIMATES } from '../src/formats/mapsTables.js';
import { WEAPON_MATERIALS } from '../src/characters/weapons.js';

const seeded = (s = 1) => () => ((s = (Math.imul(s, 48271) % 2147483647) >>> 0) / 2147483647);
const { Iron: IRON } = WEAPON_MATERIALS, DAGGER = 113;

test('a metal upgrade moves only the metal\'s own worth, never the rolled lines on top of it', () => {
  const it = weaponOfMaterial(DAGGER, IRON);
  applyRarity(it, 'magic', seeded(7));
  const rolled = it.value - itemBaseValue(it);
  assert.ok(rolled > 0, 'the piece carries rolled worth');
  let steps = 0;
  for (let next = upgradeRecipeOf(it); next; next = upgradeRecipeOf(it), steps++) assert.equal(upgradeMaterialItem(it, next), true);
  assert.ok(steps >= 5 && it.material > WEAPON_MATERIALS.Ebony, `upgraded ${steps} times to material ${it.material}`);
  assert.equal(it.value, itemBaseValue(it) + rolled, 'the top metal\'s base plus the same rolled worth');
  assert.equal(rolled, affixesWorth(it.affixes, it));
});

test('a tempered found piece sells for its own worth at a counter, as an imbued one does', () => {
  const it = weaponOfMaterial(DAGGER, IRON);
  const plain = counterValueOf({ ...it });
  it.quality = 2;
  assert.equal(temperItem(it, { quality: 3 }, seeded(3)), true);
  assert.equal(it.rarity, 'magic', 'Fine makes it Magic');
  assert.ok(it.imbueWorth > 0, 'the temper\'s rolled worth is held');
  assert.equal(craftedRarityWorth(it), it.imbueWorth);
  assert.equal(counterValueOf(it), plain, 'counters take the rolled worth off');
});

test('a found piece with rolled lines and no temper still sells for its lines', () => {
  const it = weaponOfMaterial(DAGGER, IRON);
  applyRarity(it, 'magic', seeded(5));
  assert.equal(craftedRarityWorth(it), 0);
  assert.equal(counterValueOf(it), it.value);
});

function salvageFixture() {
  const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => ({
    bind: (...v) => stmt(text, v),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
    runNow: () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const db = { prepare: stmt, batch: async (steps) => { sql.exec('BEGIN'); try { const r = steps.map((s) => s.runNow()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
  sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES ('p', 'Smith', 'smith', 'guest', 1, 1)").run();
  return { sql, ctx: { db, nowS: 1_800_000_000, rand: (a) => crypto.getRandomValues(a) }, player: { id: 'p', handle: 'Smith' } };
}

test('salvage without a realm record goes into the Stores as loose goods, never as the character\'s own', async () => {
  const { sql, ctx, player } = salvageFixture();
  const piece = salvageDescriptor(weaponOfMaterial(DAGGER, WEAPON_MATERIALS.Daedric));
  const r = await salvagePieces(ctx, player, { PROFESSIONS_OPEN: 'on', MARKS_OPEN: 'on' }, { character: 'local-char-1', rid: 'salvage-rid-1', pieces: Array(10).fill(piece) });
  assert.equal(r.ok, true, JSON.stringify(r));
  const rows = sql.prepare('SELECT origin, SUM(qty) AS n FROM prof_stores GROUP BY origin').all();
  assert.ok(rows.length > 0, 'something was credited');
  assert.deepEqual(rows.map((x) => x.origin), [LOOSE_ORIGIN]);
});

test('a farm\'s weekly product order is always one its climate can make', () => {
  assert.equal(orderFillable({ key: 'food:wine' }, CLIMATES.Desert), false);
  assert.equal(orderFillable({ key: 'food:cornmeal' }, CLIMATES.Swamp), false);
  assert.equal(orderFillable({ key: 'food:wine' }, CLIMATES.Swamp), true);
  assert.equal(orderFillable({ key: 'food:cornmeal' }, CLIMATES.Woodlands), true);
  for (const c of Object.values(CLIMATES)) {
    for (let week = 0; week < 200; week++) assert.ok(orderFillable(productOrder(1234 + week, week, c), c), `climate ${c} week ${week}`);
  }
  assert.equal(ordersFor(null), PRODUCT_ORDERS, 'an unknown climate keeps the full list');
  assert.equal(ordersFor(CLIMATES.Subtropical).length, PRODUCT_ORDERS.length - 1, 'only cornmeal drops out there');
});

test('every southern dish herb grows in a southern climate', () => {
  // Southern (Redguard) regions hold Desert, Mountain, Rainforest, Subtropical and Swamp land, and no Woodlands.
  const south = [CLIMATES.Desert, CLIMATES.Desert2, CLIMATES.Mountain, CLIMATES.Rainforest, CLIMATES.Subtropical, CLIMATES.Swamp];
  for (const r of COOKING_RECIPES.filter((x) => x.id.endsWith(':south'))) {
    const herb = r.inputs.map((i) => /^p2:(\d+)$/.exec(i.key)).find(Boolean);
    assert.ok(herb, r.id);
    assert.ok(south.some((c) => HERB_TABLES[c]?.flat().includes(Number(herb[1]))), `${r.id} needs ${herb[0]}`);
  }
  const tart = COOKING_RECIPES.find((x) => x.id === 'tart:south');
  assert.equal(tart.name, 'Orchard Tart (southern Fig)');
});

test('a dish writ takes only pot dishes of its kind', async () => {
  const { craftGoodsPick } = await import('../src/net/craftWritLaw.js');
  const pot = (name, templateIndex, party = false) => ({ group: 'UselessItems2', templateIndex, stackCount: 1, name, prov: { k: 'd', t: ['hearty'], m: 5, r: 0, min: 90, party, drink: false } });
  const items = [pot('Hearty Pottage', 685), pot('Clear Tea', 687)];
  assert.equal(craftGoodsPick(items, { product: 'dish:stew', qty: 1 }), null, 'a herb Pottage is not a stew');
  assert.equal(craftGoodsPick(items, { product: 'dish:tart', qty: 1 }), null, 'a Tea is not a tart');
  items.push(pot('Hearty Stew', 685), pot('Lucky Tart', 687));
  assert.deepEqual(craftGoodsPick(items, { product: 'dish:stew', qty: 1 }), [{ at: 2, n: 1 }]);
  assert.deepEqual(craftGoodsPick(items, { product: 'dish:tart', qty: 1 }), [{ at: 3, n: 1 }]);
});

test('the Item Maker names a Gilded refusal Gilded and refuses a legendary piece itself', async () => {
  const { enchantDecision, GILDED_TAKES_NO_ENCHANTMENT, POWERS_OWN_TAKES_NO_ENCHANTMENT } = await import('../src/magic/enchanting.js');
  const legend = { ...weaponOfMaterial(DAGGER, IRON), rarity: 'legendary', enchantments: [] };
  assert.equal(enchantDecision(legend, [{ type: 'Potent', param: 0 }]).text, POWERS_OWN_TAKES_NO_ENCHANTMENT);
  const { isGilded } = await import('../src/items/gilded.js');
  const gilded = { ...weaponOfMaterial(DAGGER, IRON), rarity: 'gilded' };
  assert.equal(isGilded(gilded), true);
  assert.equal(enchantDecision(gilded, []).text, GILDED_TAKES_NO_ENCHANTMENT);
});

test('a piece inflated by the old metal upgrade gets its rolled worth back, and no other piece moves', async () => {
  const { repairUpgradeWorth } = await import('../src/items/lootRarity.js');
  const it = weaponOfMaterial(DAGGER, IRON);
  applyRarity(it, 'magic', seeded(7));
  const rolled = it.value - itemBaseValue(it);
  for (let k = 0; k < 9; k++) it.value *= 2;   // the old upgrade doubled the whole value at each of nine metal steps
  it.material = WEAPON_MATERIALS.Daedric;
  assert.equal(repairUpgradeWorth([it]), 1);
  assert.equal(it.value, itemBaseValue(it) + rolled);
  assert.equal(repairUpgradeWorth([it]), 0, 'a repaired piece stays as it is');
  const untouched = [];
  for (let seed = 1; seed <= 400; seed++) {
    for (const tier of ['magic', 'rare']) {
      for (const [t, m, group] of [[DAGGER, seed % 10, 'Weapons'], [102, 0x200 + (seed % 10), 'Armor']]) {
        const piece = group === 'Weapons' ? weaponOfMaterial(t, m) : { group, templateIndex: t, material: m, value: 0 };
        if (group === 'Armor') piece.value = itemBaseValue(piece);
        applyRarity(piece, tier, seeded(seed));
        untouched.push(piece);
      }
    }
  }
  const before = untouched.map((x) => x.value);
  assert.equal(repairUpgradeWorth(untouched), 0);
  assert.deepEqual(untouched.map((x) => x.value), before);
});
