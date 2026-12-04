// BUNNYFALL (2026-12-04, mech companion): the mech follows its maker (src/party/mechCompanion.js) - one companion slot,
// its strength by step and level, falling apart and rebuilding itself, and the bow rolled more often per step.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mechParty, mechStood, createMechHost, restoreMechSave } from '../src/party/mechCompanion.js';
import { MINE_MECH, MECH_MOBILE } from '../src/net/mine/mineMech.js';
import { companionsWithYou, registerCompanionCount, _resetCompanionSlotsForTests, COMPANION_SLOTS_FULL } from '../src/characters/companionSlots.js';
import { bowShotRolls, BOW_SHOT_CHANCE } from '../src/characters/enemyAttack.js';

const fresh = (o = {}) => { _resetCompanionSlotsForTests(); restoreMechSave(null); return mechParty({ level: () => 30, ...o }); };

test('not out, or none built: nothing stood', () => {
  const p = fresh();
  p.setStep(3);
  assert.deepEqual(p.party, []);
  const q = fresh();
  assert.equal(q.takeOut(), 'none');
  assert.deepEqual(q.party, []);
});

test('out: one member, an Archer, the same object every frame', () => {
  const p = fresh();
  p.setStep(2);
  assert.equal(p.takeOut(), null);
  assert.equal(p.party.length, 1);
  assert.equal(p.party[0], p.party[0]);
  assert.equal(p.party[0].mobile, MECH_MOBILE);
  assert.equal(p.party[0].mech, 2);
  assert.ok(p.isAshore('mech', 'mech'));
  p.leave();
  assert.deepEqual(p.party, []);
});

test('its strength by step and by its maker\'s level', () => {
  const rec = { entity: { maxHealth: 200, health: 200, damageScale: 1.5 }, attack: { rangedAttack: false } };
  mechStood({ mech: 8, healthK: null }, rec, 5);
  assert.equal(rec.mech, 8);
  assert.equal(rec.entity.maxHealth, Math.round(200 * MINE_MECH[1].hpK));
  assert.equal(rec.entity.health, rec.entity.maxHealth);
  assert.equal(rec.entity.damageScale, 1.5 * MINE_MECH[1].dmgK);
  assert.equal(rec.attack.shotK, MINE_MECH[1].shotK);
  assert.equal(rec.attack.rangedAttack, true);
  const top = { entity: { maxHealth: 200, health: 200 }, attack: {} };
  mechStood({ mech: 8, healthK: 0.5 }, top, 40);
  assert.equal(top.entity.maxHealth, Math.round(200 * 2.15));
  assert.equal(top.entity.health, Math.round(200 * 2.15 * 0.5));
  assert.equal(top.entity.damageScale, 1.6);
  assert.equal(top.attack.shotK, 2);
});

test('its health is kept as a share, so a new place never compounds it', () => {
  const p = fresh();
  p.setStep(1); p.takeOut();
  const c = p.party[0];
  p.hurt('mech', 'mech', 30, 120);
  assert.equal(c.healthK, 0.25);
  assert.equal(c.maxHealth, undefined, 'crewAshore must not replace the rolled pool');
});

test('knocked, it rebuilds after 180 game minutes, and keeps its slot meanwhile', () => {
  const said = [];
  const p = fresh({ say: (/** @type {string} */ s) => said.push(s) });
  p.setStep(1); p.takeOut();
  p.wake(100);
  assert.equal(p.knock('mech', 'mech', 100), true);
  assert.deepEqual(p.party, []);
  assert.equal(companionsWithYou(), 1);
  p.wake(279);
  assert.deepEqual(p.party, []);
  p.wake(280);
  assert.equal(p.party.length, 1);
  assert.equal(p.party[0].healthK, null, 'rebuilt whole');
  assert.ok(said.length >= 2, 'it says it fell and that it is back');
});

test('the slots: full, it stays at the workshop; out, it counts one', () => {
  const p = fresh();
  p.setStep(1);
  registerCompanionCount('others', () => 3);
  assert.equal(p.takeOut(), 'full');
  assert.equal(COMPANION_SLOTS_FULL.length > 0, true);
  registerCompanionCount('others', () => 2);
  assert.equal(p.takeOut(), null);
  assert.equal(companionsWithYou(), 3);
  registerCompanionCount('others', null);
  assert.equal(companionsWithYou(), 1);
});

test('a save says whether it went along, and a load forgets the step until read again', () => {
  const p = fresh();
  p.setStep(2); p.takeOut();
  restoreMechSave({ out: true });
  assert.equal(p.step(), null);
  assert.deepEqual(p.party, []);
  p.setStep(2);
  assert.equal(p.party.length, 1);
});

test('the switch off: no mech, no slot', () => {
  const p = fresh({ on: () => false });
  p.setStep(4);
  assert.equal(p.takeOut(), 'off');
  assert.deepEqual(p.party, []);
  assert.equal(companionsWithYou(), 0);
});

test('the bow is rolled more often per step', () => {
  const roll = BOW_SHOT_CHANCE * 1.5;
  assert.equal(bowShotRolls(roll), false);
  assert.equal(bowShotRolls(roll, 2), true);
  assert.equal(bowShotRolls(BOW_SHOT_CHANCE / 2), true);
});

test('the host reads the step once it is out and unknown', async () => {
  _resetCompanionSlotsForTests();
  restoreMechSave({ out: true });
  let reads = 0;
  const host = createMechHost({ place: () => null, leader: () => null, now: () => 0, say: () => {}, playerEntity: { level: 30 }, read: async () => { reads++; return 5; } });
  host.tick(); host.tick();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(reads, 1);
  assert.equal(host.party.step(), 5);
  host.tick();
  assert.equal(reads, 1);
});
