// Cast When Held spells the Item Maker sells beyond the classic list: Jumping, Clairvoyance and Featherweight.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { applyEnchantments } from '../src/magic/enchanting.js';
import { enchantmentSettings, primaryPick } from '../src/magic/enchantmentCatalogue.js';
import { doItemEnchantmentPayloads, PAYLOAD } from '../src/magic/enchantments.js';
import { hasActiveEffect, tickActiveEffects } from '../src/magic/effects.js';
import { ITEM_SPELL_PARAM, itemOnlySpell, heldSpellRecord } from '../src/magic/itemSpells.js';
import { standardSpellsByIndex } from '../src/magic/standardSpells.js';
import { isEnhancedJumping } from '../src/characters/skills.js';
import { carriedWeight } from '../src/items/inventory.js';
import { itemFindings } from '../src/items/itemLaw.js';
import { magicPowersLines } from '../src/items/itemPowers.js';

const A = process.env.ARENA2_PATH;
const JUMPING = 38;
const sbi = A ? standardSpellsByIndex(new Uint8Array(fs.readFileSync(path.join(A, 'SPELLS.STD')))) : new Map();
const ctx = { spellsByIndex: () => sbi, heldEquipFree: true, say() {} };

function wear(param) {
  const item = { ...createWeapon(118, 9), isIdentified: true, equipSlot: 'RightHand' };
  applyEnchantments(item, [enchantmentSettings('CastWhenHeld', param)]);
  const entity = { isPlayer: true, level: 10, skills: Array(35).fill(50), career: {}, activeEffects: [], items: [item], goldPieces: 0 };
  doItemEnchantmentPayloads(PAYLOAD.Equipped, item, { entity, nowMinutes: 0, ctx });
  return { item, entity };
}
const rounds = (entity, n) => { for (let i = 0; i < n; i++) tickActiveEffects(entity, {}); };

test('the Item Maker offers the three new Cast When Held spells, and the item law takes them', () => {
  const pick = primaryPick('CastWhenHeld');
  const labels = pick.options.map((o) => o.label);
  for (const name of ['Jumping', 'Clairvoyance', 'Featherweight', 'Slowfalling']) assert.ok(labels.includes(name), name);
  for (const param of [JUMPING, ITEM_SPELL_PARAM.clairvoyance, ITEM_SPELL_PARAM.featherweight]) {
    const item = { ...createWeapon(118, 9), isIdentified: true };
    applyEnchantments(item, [enchantmentSettings('CastWhenHeld', param)]);
    assert.deepEqual(itemFindings(item), [], `param ${param}`);
  }
});

test('Jumping and Slowfalling can sit on the same piece', () => {
  const item = { ...createWeapon(118, 9), isIdentified: true };
  applyEnchantments(item, [enchantmentSettings('CastWhenHeld', 37), enchantmentSettings('CastWhenHeld', JUMPING)]);
  assert.deepEqual(itemFindings(item), []);
});

test('the Bunnyfall params fit a classic one-byte param and clash with no SPELLS.STD spell', () => {
  for (const p of Object.values(ITEM_SPELL_PARAM)) {
    assert.ok(p >= -128 && p < -1);
    assert.equal(sbi.has(p), false);
    assert.equal(heldSpellRecord(p, sbi).name, itemOnlySpell(p).name);
  }
});

test('a worn Jumping piece raises the jump until it is taken off', { skip: !A && 'set ARENA2_PATH' }, () => {
  const { item, entity } = wear(JUMPING);
  assert.equal(isEnhancedJumping(entity), true);
  rounds(entity, 500);
  assert.equal(isEnhancedJumping(entity), true, 'still on long after a cast spell would end');
  item.equipSlot = null;
  rounds(entity, 1);
  assert.equal(isEnhancedJumping(entity), false);
});

test('a worn Clairvoyance piece keeps the effect on while worn', () => {
  const { item, entity } = wear(ITEM_SPELL_PARAM.clairvoyance);
  assert.equal(hasActiveEffect(entity, 'clairvoyance'), true);
  rounds(entity, 500);
  assert.equal(hasActiveEffect(entity, 'clairvoyance'), true);
  item.equipSlot = null;
  rounds(entity, 1);
  assert.equal(hasActiveEffect(entity, 'clairvoyance'), false);
});

test('a worn Featherweight piece halves what the pack weighs', () => {
  const { item, entity } = wear(ITEM_SPELL_PARAM.featherweight);
  const load = { ...createWeapon(118, 9), weightInKg: 40 };
  entity.items.push(load);
  const halved = carriedWeight(entity);
  item.equipSlot = null;
  rounds(entity, 1);
  assert.ok(Math.abs(carriedWeight(entity) - 2 * halved) < 1e-9);
});

test('the item card names the new spells', () => {
  const item = { ...createWeapon(118, 9), isIdentified: true };
  applyEnchantments(item, [enchantmentSettings('CastWhenHeld', ITEM_SPELL_PARAM.featherweight), enchantmentSettings('CastWhenHeld', ITEM_SPELL_PARAM.clairvoyance), enchantmentSettings('CastWhenHeld', JUMPING)]);
  const lines = magicPowersLines(item).join(' | ');
  for (const name of ['Featherweight', 'Clairvoyance', 'Jumping']) assert.match(lines, new RegExp(name));
});
