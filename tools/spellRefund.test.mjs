// R3 migration (fix plan section 6, owner decision D7): the scribe gold of every made spell whose price rose comes
// back once per character, on both lanes. Run: node --test tools/spellRefund.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomSpell } from '../src/magic/spellMaker.js';
import { refundRepricedSpells, legacyScribeGold, legacyCastSp, repricedCastSp, isScribedSpell, SPELL_REFUND_EPOCH } from '../src/magic/spellRefund.js';
import { SKILLS } from '../src/characters/skills.js';

const DH = (lo, hi, llo, lhi, per) => ({ type: 4, subType: 0, settings: { magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: llo, magnitudeLevelHigh: lhi, magnitudePerLevel: per } });
const made = (slots, index, rangeType = 2) => buildCustomSpell({ slots, rangeType, element: 0, name: `made ${index}`, index });
function hero(level, destr) {
  const skills = Array(35).fill(50);
  skills[SKILLS.Destruction] = destr;
  return { isPlayer: true, level, skills, career: {}, activeEffects: [], goldPieces: 100,
    spells: [
      made([DH(1, 2, 99, 100, 10)], -1),                              // the per-level trick: price rises at level 30
      made([DH(10, 20, 1, 1, 1)], -2),                                // mostly base: price about the same
      { ...made([DH(15, 30, 1, 3, 3)], -47001), name: 'Meteor' },     // a ready-made: not scribed
      { ...made([DH(1, 2, 3, 5, 1)], -1000), name: "Balyna's Healing Touch" },
      { ...made([DH(1, 2, 3, 5, 1)], -46101), path: 'soulbinder' },   // a signature spell: not scribed
    ] };
}

for (const online of [false, true]) {
  test(`refund once, scribed spells whose price rose only (${online ? 'online' : 'offline'} lane)`, () => {
    globalThis.location = { search: online ? '?online' : '' };
    const h = hero(30, online ? 100 : 100);
    const [trick, plain] = h.spells;
    assert.equal(isScribedSpell(trick), true);
    assert.equal(h.spells.slice(2).some(isScribedSpell), false);
    assert.ok(repricedCastSp(trick, h) > legacyCastSp(trick, h), 'the per-level trick costs more after R3.5');
    const rosePlain = repricedCastSp(plain, h) > legacyCastSp(plain, h);
    const want = legacyScribeGold(trick) + (rosePlain ? legacyScribeGold(plain) : 0);
    const r = refundRepricedSpells(h);
    assert.equal(r.gold, want);
    assert.equal(h.goldPieces, 100 + want);
    assert.equal(h.spellRefundEpoch, SPELL_REFUND_EPOCH);
    assert.equal(refundRepricedSpells(h).gold, 0, 'idempotent');
    assert.equal(h.goldPieces, 100 + want);
    assert.equal(h.spells.length, 5, 'nothing deleted');
  });
}

test('a character already at the epoch gets nothing', () => {
  const h = { ...hero(30, 100), spellRefundEpoch: SPELL_REFUND_EPOCH };
  assert.equal(refundRepricedSpells(h).gold, 0);
  assert.equal(h.goldPieces, 100);
});
