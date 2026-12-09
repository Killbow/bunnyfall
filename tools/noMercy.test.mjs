// BUNNYFALL (2026-12-09): No Mercy (src/combat/noMercy.js) suspends the language skills' pacification of enemies met
// while it is on, keeps the save per character, and leaves the ability rule (abilityMayStrike) able to reach them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tryLanguagePacification } from '../src/combat/hostCombat.js';
import { noMercyOn, setNoMercy, toggleNoMercy, NO_MERCY_SAVE_VENDOR, NO_MERCY_ACTION } from '../src/combat/noMercy.js';
import { modSaveRecords, restoreModSaveRecords, newGameModSaveRecords } from '../src/saves/modSaveData.js';
import { abilityMayStrike } from '../src/combat/abilities/previewHits.js';
import { ACTIONS, ACTION_GROUPS, PORT_ACTIONS, DEFAULT_BINDINGS } from '../src/ui/inputActions.js';
import { statusTiles } from '../src/ui/hudStatus.js';
import { statusTip } from '../src/ui/statusTips.js';
import { SKILLS } from '../src/characters/skills.js';

const meet = (/** @type {number} */ lang, { rollPasses = true } = {}) => {
  const ai = { justEncountered: true, isHostile: true };
  const player = { skillUses: new Array(40).fill(0), skills: new Array(40).fill(50) };
  let rolled = 0;
  const said = [];
  const out = tryLanguagePacification(ai, {}, 7, player, {
    enemyLanguageSkill: () => lang, calculateEnemyPacification: () => { rolled++; return rollPasses; }, say: (s) => said.push(s),
  });
  return { ai, out, rolled, said, uses: player.skillUses[lang] };
};

test('off: a passing roll calms the enemy, as before', () => {
  setNoMercy(false);
  const r = meet(SKILLS.Orcish);
  assert.equal(r.out?.pacified, true);
  assert.equal(r.ai.isHostile, false);
  assert.equal(r.rolled, 1);
});

test('on: no roll, the enemy stays hostile, the edge is spent, a tongue still practises as a failed roll', () => {
  setNoMercy(true);
  try {
    const r = meet(SKILLS.Orcish);
    assert.equal(r.rolled, 0);
    assert.equal(r.ai.isHostile, true);
    assert.equal(r.ai.justEncountered, false);
    assert.deepEqual(r.out, { pacified: false, lang: SKILLS.Orcish, noMercy: true });
    assert.equal(r.said.length, 0);
    assert.equal(meet(SKILLS.Etiquette).uses, 0, 'Etiquette gets nothing for being ignored, as a failed roll');
  } finally { setNoMercy(false); }
});

test('an enemy met while it is on can be reached by an ability without a plain blow; a calmed one cannot', () => {
  const foe = (/** @type {boolean} */ hostile) => ({ entity: { team: 'PlayerEnemy', health: 10 }, ai: { isHostile: hostile } });
  setNoMercy(true);
  try { assert.equal(abilityMayStrike(foe(meet(SKILLS.Orcish).ai.isHostile)), true); } finally { setNoMercy(false); }
  assert.equal(abilityMayStrike(foe(meet(SKILLS.Orcish).ai.isHostile)), false, 'calmed with it off');
});

test('the save keeps it per character, and a new game starts with it off', () => {
  setNoMercy(true);
  const saved = modSaveRecords()[NO_MERCY_SAVE_VENDOR];
  assert.deepEqual(saved, { on: true });
  setNoMercy(false);
  restoreModSaveRecords({ [NO_MERCY_SAVE_VENDOR]: saved });
  assert.equal(noMercyOn(), true);
  restoreModSaveRecords({});
  assert.equal(noMercyOn(), false, 'a save without it: off');
  toggleNoMercy();
  newGameModSaveRecords();
  assert.equal(noMercyOn(), false);
});

test('its key is an action in Controls > Combat', () => {
  assert.ok(ACTIONS.includes(NO_MERCY_ACTION));
  assert.ok(PORT_ACTIONS.includes(NO_MERCY_ACTION));
  assert.ok(ACTION_GROUPS.find((g) => g.title === 'Combat')?.rows.some((r) => r.action === NO_MERCY_ACTION));
});

test('its default key is Numpad7, which no other default action holds', () => {
  const held = DEFAULT_BINDINGS.filter(([code]) => code === 'Numpad7');
  assert.deepEqual(held.map(([, action]) => action), [NO_MERCY_ACTION]);
});

test('while it is on, the HUD status row gets a warning tile with a tip; off, none', () => {
  assert.deepEqual(statusTiles({ noMercy: false }), []);
  const [tile] = statusTiles({ noMercy: true });
  assert.equal(tile.key, 'nomercy');
  assert.equal(tile.kind, 'warn');
  assert.equal(tile.glyph, 'wild');
  const tip = statusTip(tile, {});
  assert.equal(tip.title, 'No Mercy');
  assert.match(tip.lines[0], /will not calm/);
});
