import assert from 'node:assert/strict';
import test from 'node:test';

// The retired left-hand skill bank: its ranks move into free hotbar slots once per character, and saved bindings to its
// four old key actions are dropped on load.
globalThis.location = { search: '?abilities' };

const { ABILITIES } = await import('../src/combat/abilities/registry.js');
const { EQUIP_SLOTS } = await import('../src/characters/equip.js');
const q = await import('../src/items/quickslots.js');
const { createBindings, loadKeyBinds, resetDefaults, getBinding, serializeKeyBinds, RETIRED_ACTIONS } = await import('../src/ui/inputActions.js');

// A weapon template that has a rank-25 ability, held in both hands, so the bank would show.
const RANKED = ABILITIES.find((a) => a.category === 'weapon' && a.rank === 25 && a.templates?.length && typeof a.templates[0] === 'number');
function dualWielder() {
  const weapon = () => ({ group: 'Weapons', templateIndex: RANKED.templates[0], currentCondition: 100, maxCondition: 100 });
  const slots = [];
  slots[EQUIP_SLOTS.RightHand] = weapon();
  slots[EQUIP_SLOTS.LeftHand] = weapon();
  return { isPlayer: true, equip: { slots } };
}
const bankRanks = (entity) => q.LEFT_BANK_RANKS.filter((rank) => q.activeRankAbility(entity, { rank, hand: 'L' }));
const leftKeys = (row) => row.filter((e) => e?.type === 'weapon-rank' && e.hand === 'L').map((e) => e.rank);
const FILLERS = ABILITIES.slice(0, 10).map((a) => q.hotbarEntryForAbility(a.id));
const fill = () => FILLERS.forEach((e, i) => assert.ok(q.setHotbarSlot(i, e)));
const shownRow = () => Array.from({ length: 10 }, (_, i) => q.hotbarEntry(i));
function fresh() { q.clearQuickslots(); q.switchHotbarPreset(0); }

test('a dual wielder\'s left ranks go to the first free slots of the current set, once', () => {
  fresh();
  const entity = dualWielder();
  const ranks = bankRanks(entity);
  assert.ok(ranks.length > 0, 'the test weapon has left-hand ranks');
  q.setHotbarSlot(0, q.hotbarEntryForWeaponRank(25));
  const r = q.moveLeftBankIn(entity, { size: 10 });
  assert.deepEqual(r.left, []);
  assert.deepEqual(r.placed.map((p) => p.rank), ranks);
  assert.ok(r.placed.every((p, n) => p.set === 0 && p.slot === n + 1), 'slot 1 is taken, so they start at slot 2');
  assert.deepEqual(q.hotbarEntry(1), q.hotbarEntryForWeaponRank(ranks[0], 'L'));
  assert.equal(q.leftBankMovedIn(), true);
  assert.equal(q.moveLeftBankIn(entity, { size: 10 }), null, 'a second call moves nothing');
});

test('a full current set spills into the next sets; ranks already on a bar are not doubled', () => {
  fresh();
  const entity = dualWielder();
  const ranks = bankRanks(entity);
  q.switchHotbarPreset(2);
  fill();
  q.switchHotbarPreset(0);
  q.setHotbarSlot(4, q.hotbarEntryForWeaponRank(ranks[0], 'L'));
  q.switchHotbarPreset(2);
  const r = q.moveLeftBankIn(entity, { size: 10 });
  assert.deepEqual(r.placed.map((p) => p.rank), ranks.slice(1), 'the rank already in set I stays where it is');
  assert.ok(r.placed.every((p) => p.set === 3), 'set III is full, so set IV takes them');
  assert.deepEqual(leftKeys(shownRow()), [], 'set III is untouched');
  q.switchHotbarPreset(3);
  assert.deepEqual(leftKeys(shownRow()), ranks.slice(1));
  q.switchHotbarPreset(0);
  assert.deepEqual(leftKeys(shownRow()), [ranks[0]]);
});

test('with every keyboard slot of every set taken, the ranks are reported, not lost', () => {
  fresh();
  const entity = dualWielder();
  for (let k = 3; k >= 0; k--) {
    q.switchHotbarPreset(k);
    fill();
  }
  const r = q.moveLeftBankIn(entity, { size: 10 });
  assert.deepEqual(r.placed, []);
  assert.deepEqual(r.left, bankRanks(entity));
});

test('nothing moves without a left weapon, and the move is not spent', () => {
  fresh();
  const entity = dualWielder();
  entity.equip.slots[EQUIP_SLOTS.LeftHand] = null;
  assert.equal(q.moveLeftBankIn(entity, { size: 10 }), null);
  assert.equal(q.leftBankMovedIn(), false);
});

test('the move is kept in the save and cleared for a new character', () => {
  fresh();
  q.moveLeftBankIn(dualWielder(), { size: 10 });
  const saved = q.quickslotSaveData();
  assert.equal(saved.leftBank, 1);
  q.clearQuickslots();
  assert.equal(q.leftBankMovedIn(), false);
  q.restoreQuickslotSaveData(saved);
  assert.equal(q.leftBankMovedIn(), true);
  q.restoreQuickslotSaveData({ ...saved, leftBank: undefined });
  assert.equal(q.leftBankMovedIn(), false, 'a save from before the retirement moves the bank in once');
});

test('saved bindings to the retired bank keys are dropped, and their keys come free', () => {
  const store = createBindings();
  const legacy = Object.fromEntries(RETIRED_ACTIONS.map((name, i) => [`Numpad${i + 2}`, name]));
  loadKeyBinds(store, {
    actionKeyBinds: legacy,
    secondaryActionKeyBinds: { KeyZ: 'LeftWeapon50' },
    sharedActionKeyBinds: { Numpad9: ['LeftWeapon75'] },
    removedPrimaryActions: ['LeftWeapon25'],
  });
  resetDefaults(store, true);
  const out = JSON.stringify(serializeKeyBinds(store));
  for (const name of RETIRED_ACTIONS) assert.ok(!out.includes(name), `${name} is not written back`);
  assert.equal(getBinding(store, 'NoMercy', true), 'Numpad7', 'No Mercy has its default key');
});
