// BUNNYFALL (2026-12-04, mech companion): the mech follows its maker (src/party/mechCompanion.js) - one companion slot,
// its strength by step and level, falling apart and rebuilding itself, and the bow rolled more often per step.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mechParty, mechStood, createMechHost, restoreMechSave, mechSaveData } from '../src/party/mechCompanion.js';
import { MINE_MECH, MECH_MOBILE } from '../src/net/mine/mineMech.js';
import { companionsWithYou, registerCompanionCount, _resetCompanionSlotsForTests, COMPANION_SLOTS_FULL } from '../src/characters/companionSlots.js';
import { bowShotRolls, BOW_SHOT_CHANCE, EnemyAttack } from '../src/characters/enemyAttack.js';
import { EnemyAI, MIN_RANGED_DISTANCE } from '../src/characters/enemyMotor.js';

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

test('after a load, out with its step not yet read, it still holds its slot', () => {
  const p = fresh();
  restoreMechSave({ out: true });
  assert.equal(p.step(), null);
  assert.equal(companionsWithYou(), 1, 'a fourth companion must not slip in before the step is read');
  p.setStep(0);
  assert.equal(companionsWithYou(), 0, 'read as never built, it frees the slot');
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

test('a standing mech takes a step bought, or its maker\'s new level, at once, keeping its share of health', async () => {
  _resetCompanionSlotsForTests();
  restoreMechSave({ out: true });
  const pe = { level: 5 };
  /** @type {any[]} */ const spawned = [];
  const place = { key: 'here', spawn: async () => { const rec = { entity: { maxHealth: 200, health: 200, damageScale: 1 }, attack: {}, ai: { feet: [0, 0, 0] } }; spawned.push(rec); return rec; }, remove: () => {} };
  const host = createMechHost({ place: () => place, leader: () => ({ feet: [0, 0, 0], yaw: 0 }), now: () => 0, say: () => {}, playerEntity: pe, read: async () => 8 });
  const settle = async () => { for (let i = 0; i < 4; i++) { host.tick(); await new Promise((r) => setTimeout(r, 0)); } };
  await settle();
  assert.equal(spawned.length, 1);
  const rec = spawned[0];
  assert.equal(rec.entity.maxHealth, Math.round(200 * MINE_MECH[1].hpK), 'level 5 fights as step 2');
  rec.entity.health = Math.round(rec.entity.maxHealth / 2);
  pe.level = 30;
  await settle();
  assert.equal(spawned.length, 1, 'not stood again');
  assert.equal(rec.entity.maxHealth, Math.round(200 * MINE_MECH[7].hpK), 'never compounded: from the body\'s own pool');
  assert.equal(rec.entity.health, Math.round(rec.entity.maxHealth / 2));
  assert.equal(rec.entity.damageScale, MINE_MECH[7].dmgK);
  assert.equal(rec.attack.shotK, MINE_MECH[7].shotK);
  host.party.setStep(3);
  await settle();
  assert.equal(rec.mech, 3);
  assert.equal(rec.entity.maxHealth, Math.round(200 * MINE_MECH[2].hpK));
  host.clear();
});

test('a save keeps the rebuild wait: a reload does not rebuild a fallen mech early', () => {
  const p = fresh();
  p.setStep(1); p.takeOut();
  p.wake(100); p.knock('mech', 'mech', 100);
  const saved = JSON.parse(JSON.stringify(mechSaveData()));
  restoreMechSave(saved);
  p.setStep(1);
  p.wake(150);
  assert.deepEqual(p.party, [], 'still rebuilding after the load');
  assert.equal(companionsWithYou(), 1);
  p.wake(280);
  assert.equal(p.party.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(mechSaveData())), { out: true, down: null }, 'standing, no wait is kept');
});

// BUNNYFALL (2026-12-09): it fights as the Archer, but it is a machine: its hits and wounds show sparks, not blood.
test('a stood mech is bloodless though its mobile is the Archer', async () => {
  const { BLOODLESS_INDEX, marksBlood } = await import('../src/combat/bloodDecals.js');
  const { ENEMY_BASICS } = await import('../src/characters/enemyBasics.js');
  const { MECH_MOBILE } = await import('../src/net/mine/mineMech.js');
  assert.equal(marksBlood(ENEMY_BASICS[MECH_MOBILE]?.bloodIndex), true, 'the Archer row itself bleeds');
  const rec = { entity: { maxHealth: 200, health: 200 }, attack: {} };
  mechStood({ mech: 1, healthK: null }, rec, 1);
  assert.equal(rec.bloodIndex, BLOODLESS_INDEX);
  assert.equal(marksBlood(rec.bloodIndex), false);
});

// BUNNYFALL (2026-12-09): the walker fights as the Archer but never swings; up close it keeps shooting.
/** Every strike the real attack choice starts over `seconds` at `dist` metres: 'ranged' or 'melee'. */
function strikes(dist, rangedOnly, seconds = 30) {
  const atk = new EnemyAttack({ liveSpeed: 50, rolls: () => 0 });
  atk.rangedAttack = true;
  const ai = { _dist: dist, feet: [0, 0, 0], yaw: 0, inSight: true, detected: true, giveUpTimer: 100, canAct: true,
    lastKnownTargetPos: [0, 0, dist], ...(rangedOnly ? { rangedOnly: true } : {}) };
  const out = [];
  let seq = atk.swingSeq;
  for (let t = 0; t < seconds; t += 1 / 60) {
    atk.update(1 / 60, ai, [0, 0, dist]);
    if (atk.swingSeq !== seq) { seq = atk.swingSeq; out.push(atk.firedRanged ? 'ranged' : 'melee'); }
  }
  return out;
}

test('the walker never swings: up close it keeps shooting, while any other Archer still swings there', () => {
  const close = 2;
  assert.ok(close < MIN_RANGED_DISTANCE);
  const archer = strikes(close, false);
  assert.ok(archer.includes('melee') && !archer.includes('ranged'), 'an Archer up close swings, as before');
  const walker = strikes(close, true);
  assert.ok(walker.length > 0 && walker.every((k) => k === 'ranged'), `the walker shoots up close: ${walker.join(',')}`);
  // a tactics wind-up or swing word starts no melee strike either
  const atk = new EnemyAttack({ liveSpeed: 50, rolls: () => 0 });
  atk.rangedAttack = true;
  const ai = { _dist: close, feet: [0, 0, 0], yaw: 0, inSight: true, detected: false, giveUpTimer: 100, canAct: true, rangedOnly: true, _blowWind: true };
  atk.update(0.1, ai, [0, 0, close]);
  ai._blowSwing = true;
  atk.update(0.1, ai, [0, 0, close]);
  assert.equal(atk.swingSeq, 0);
  // at range both shoot alike
  const far = 20;
  assert.ok(strikes(far, false).every((k) => k === 'ranged') && strikes(far, true).every((k) => k === 'ranged'));
});

test('up close the walker stands and shoots instead of closing in; an Archer closes in', () => {
  const at = (rangedOnly) => ({ _dist: 2, inSight: true, detected: true, hasBowAttack: true, canCastRangedSpell: () => false, yaw: 0, moving: true, rangedOnly });
  const walker = at(true), archer = at(false);
  assert.equal(EnemyAI.prototype._doRangedAttack.call(walker, 0, 2), true);
  assert.equal(walker.moving, false);
  assert.equal(EnemyAI.prototype._doRangedAttack.call(archer, 0, 2), false);
  assert.equal(archer.moving, true);
});

test('a stood walker is marked ranged-only, and only the walker', () => {
  const rec = { entity: { maxHealth: 200, health: 200 }, attack: {}, ai: {} };
  mechStood({ mech: 3, healthK: null }, rec, 10);
  assert.equal(rec.ai.rangedOnly, true);
  assert.equal(rec.attack.rangedAttack, true);
});
