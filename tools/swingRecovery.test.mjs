// A swing's recovery after its blow lands is owed: interrupting it (a double-tap dodge, sheathing, a loadout swap,
// all through PlayerWeapon.endLoadoutAttack) must not let the next attack start sooner than an uninterrupted swing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerWeapon } from '../src/combat/playerWeapon.js';
import { machineAttack, owedRecoverySeconds } from '../src/characters/weaponStates.js';

const DT = 1 / 60;
const longsword = { templateIndex: 120, group: 'Weapons' };

function armed() {
  const pw = new PlayerWeapon({ liveSpeed: 50 });
  pw.weapon = longsword;
  pw.sheathed = false;
  pw.update(0);
  return pw;
}

// Seconds from a swing's start until a new swing is accepted; `interruptAt` is called on the hit event.
function cycle(pw, interruptAt = null) {
  assert.ok(machineAttack(pw.machine, 'StrikeDown'), 'the first swing starts');
  let t = 0;
  let hit = false;
  for (let i = 0; i < 600; i++) {
    const evs = pw.update(DT);
    t += DT;
    if (evs.includes('hit') && !hit) { hit = true; if (interruptAt) interruptAt(pw); }
    if (hit && pw.machine.state === 'Idle' && pw.machine.now >= pw.machine.cooldownUntil) {
      assert.ok(machineAttack(pw.machine, 'StrikeDown'), 'the next swing starts once the machine is free');
      return t;
    }
  }
  assert.fail('the swing never finished');
}

test('a melee swing interrupted after its hit keeps its recovery as a lockout', () => {
  const plain = cycle(armed());
  const dodged = cycle(armed(), (pw) => pw.endLoadoutAttack());
  assert.ok(plain > 0.3, `an uninterrupted longsword swing takes time (${plain.toFixed(3)} s)`);
  assert.ok(Math.abs(dodged - plain) <= 2 * DT, `dodged cycle ${dodged.toFixed(3)} s matches the plain ${plain.toFixed(3)} s`);
});

test('right after the interrupt, a new swing is refused', () => {
  const pw = armed();
  assert.ok(machineAttack(pw.machine, 'StrikeDown'));
  for (let i = 0; i < 600 && !pw.update(DT).includes('hit'); i++);
  pw.endLoadoutAttack();
  assert.equal(pw.machine.state, 'Idle');
  assert.ok(pw.machine.cooldownUntil > pw.machine.now);
  assert.equal(machineAttack(pw.machine, 'StrikeDown'), false);
});

test('a swing stopped before its blow lands owes nothing (the blow is given up)', () => {
  const pw = armed();
  assert.ok(machineAttack(pw.machine, 'StrikeDown'));
  pw.update(DT);
  assert.equal(owedRecoverySeconds(pw.machine, 50), 0);
  pw.endLoadoutAttack();
  assert.ok(machineAttack(pw.machine, 'StrikeDown'), 'an early cancel frees the machine at once');
});

test('an idle machine owes nothing', () => {
  assert.equal(owedRecoverySeconds(armed().machine, 50), 0);
});

test('a bow shot cut short after release keeps the frames left and the bow recovery', () => {
  const bow = { templateIndex: 130, group: 'Weapons' };
  const run = (interrupt) => {
    const pw = new PlayerWeapon({ liveSpeed: 50 });
    pw.weapon = bow;
    pw.sheathed = false;
    pw.update(0);
    assert.ok(pw.machine.isBow, 'the long bow drives a bow machine');
    assert.ok(machineAttack(pw.machine, 'StrikeUp'));
    for (let i = 0; i < 40; i++) pw.update(DT);
    assert.ok(machineAttack(pw.machine, 'StrikeDown'), 'the drawn arrow is loosed');
    const start = pw.machine.now;
    for (let i = 0; i < 600; i++) {
      const evs = pw.update(DT);
      if (evs.includes('hit') && interrupt) pw.endLoadoutAttack();
      if (pw.machine.state === 'Idle' && pw.machine.now >= pw.machine.cooldownUntil) return pw.machine.now - start;
    }
    return assert.fail('the shot never recovered');
  };
  const plain = run(false);
  const dodged = run(true);
  assert.ok(plain > 0.5, `an uninterrupted shot recovers in ${plain.toFixed(3)} s`);
  assert.ok(Math.abs(dodged - plain) <= 2 * DT, `dodged shot ${dodged.toFixed(3)} s matches the plain ${plain.toFixed(3)} s`);
});
