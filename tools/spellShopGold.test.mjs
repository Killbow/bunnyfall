// Spell shop gold: a stock spell sells as before the rebalance, and a made spell never above four times what it costs
// the buyer to cast, cost cuts included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spellBuyGold } from '../src/ui/spellbookWindow.js';
import { calculateCastCost, registerSpellCostMod } from '../src/magic/spellcost.js';

const effect = (mag) => ({ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: mag, magnitudeBaseHigh: mag, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 });
const bolt = (element, mag) => ({ name: 'Bolt', element, rangeType: 2, icon: 0, effects: [effect(mag)] });
const Fire = 0, Frost = 1;
test('shop gold never tops main\'s rule: four times what the spell costs this buyer to cast', () => {
  const buyer = { isPlayer: true, level: 30, skills: Array(35).fill(100), stats: {}, career: {}, activeEffects: [] };
  const made = { ...bolt(Frost, 100), custom: true };
  const stock = { ...bolt(Fire, 30), index: 20 };
  for (const cut of [1, 0.6]) {
    registerSpellCostMod('test-cut', (e, n) => n * cut);
    try {
      assert.equal(spellBuyGold(stock, buyer), calculateCastCost(stock, buyer, { classic: true }).sp * 4);
      assert.ok(spellBuyGold(made, buyer) <= calculateCastCost(made, buyer).sp * 4);
    } finally { registerSpellCostMod('test-cut', null); }
  }
});
