// F1 and F2 (renaissance FEEL-02, FEEL-03): presses the weapon cannot take yet are kept, not dropped.
// A bow press during the recovery draws as soon as the bow can, while the button is held. A melee press (a click, or
// a click shorter than a frame) during a swing waits MELEE_PRESS_BUFFER_S for the first free frame; one press, one swing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerWeapon, MELEE_PRESS_BUFFER_S } from '../src/combat/playerWeapon.js';
import { machineAttack } from '../src/characters/weaponStates.js';
import { createBench, hasArena2 } from './lib/bench.mjs';

const DT = 1 / 60;
const longsword = { templateIndex: 120, group: 'Weapons' };
const longBow = { templateIndex: 130, group: 'Weapons' };

function armed(weapon) {
  const pw = new PlayerWeapon({ liveSpeed: 50 });
  pw.weapon = weapon;
  pw.sheathed = false;
  pw.update(0);
  return pw;
}
const free = (m) => m.state === 'Idle' && m.now >= m.cooldownUntil;
const click = (pw, held, opts = {}) => pw.gesture(0, 0, held, DT, 1, { swingMode: 1, rolls: () => 0, ...opts });

test('bow: a press held through the recovery draws on the first frame the bow allows', () => {
  const pw = armed(longBow);
  const draw = (held) => pw.gesture(0, 0, held, DT, 1, { bowDrawback: true });
  assert.equal(draw(true), 'StrikeUp');
  for (let i = 0; i < 40; i++) { draw(true); pw.update(DT); }
  assert.equal(draw(false), 'StrikeDown', 'the drawn arrow is loosed');
  pw.update(DT);
  assert.equal(draw(true), null, 'the press during the recovery cannot draw yet');
  let drewAt = null;
  for (let i = 0; i < 300 && drewAt == null; i++) {
    const wasFree = free(pw.machine);
    if (draw(true) === 'StrikeUp') drewAt = { wasFree };
    pw.update(DT);
  }
  assert.ok(drewAt, 'the held press draws once the bow recovers');
  assert.ok(drewAt.wasFree, 'it draws on the first legal frame, not later');
});

test('bow: letting go during the recovery drops the kept press', () => {
  const pw = armed(longBow);
  const draw = (held) => pw.gesture(0, 0, held, DT, 1, { bowDrawback: true });
  draw(true); for (let i = 0; i < 40; i++) { draw(true); pw.update(DT); }
  draw(false); pw.update(DT);
  draw(true); pw.update(DT);
  draw(false);
  for (let i = 0; i < 300; i++) { assert.equal(draw(false), null); pw.update(DT); }
  assert.equal(pw.machine.state, 'Idle');
});

// Steps a swing until `left` seconds remain of its busy time, measured on a twin machine.
function swingLeft(left) {
  const twin = armed(longsword);
  assert.ok(machineAttack(twin.machine, 'StrikeDown'));
  let total = 0;
  while (!free(twin.machine)) { twin.update(DT); total += DT; }
  const pw = armed(longsword);
  assert.ok(machineAttack(pw.machine, 'StrikeDown'));
  for (let t = 0; t < total - left - 1e-9; t += DT) pw.update(DT);
  assert.ok(!free(pw.machine), 'still swinging');
  return pw;
}

test('melee: a click in the last 200 ms of a swing swings on the first free frame', () => {
  const pw = swingLeft(0.1);
  assert.equal(click(pw, true), null, 'refused while swinging');
  click(pw, false);
  let swungFree = null;
  for (let i = 0; i < 60 && swungFree == null; i++) {
    const wasFree = free(pw.machine);
    if (click(pw, false)) swungFree = wasFree;
    pw.update(DT);
  }
  assert.equal(swungFree, true, 'the kept click swings once the machine is free');
});

test('melee: a click earlier than the buffer is not kept', () => {
  const pw = swingLeft(MELEE_PRESS_BUFFER_S + 0.15);
  click(pw, true); click(pw, false);
  for (let i = 0; i < 60; i++) { assert.equal(click(pw, false), null); pw.update(DT); }
});

test('melee: mashing during a swing gives one swing', () => {
  const pw = swingLeft(0.15);
  let swings = 0;
  for (let i = 0; i < 6; i++) { if (click(pw, true)) swings++; pw.update(DT); if (click(pw, false)) swings++; pw.update(DT); }
  for (let i = 0; i < 120; i++) { if (click(pw, false)) swings++; pw.update(DT); }
  assert.equal(swings, 1);
});

test('melee: a press and release inside one frame swings (the press edge)', () => {
  const pw = armed(longsword);
  assert.equal(click(pw, false), null);
  assert.ok(click(pw, false, { pressed: true }), 'the latched press swings though the button is up');
});

test('melee: a buffered press waiting on another owner is not doubled', () => {
  const pw = swingLeft(0.1);
  const calls = [];
  let tookAt = null;
  const startMelee = (s) => { calls.push(s); if (!free(pw.machine)) return false; tookAt ??= calls.length; return 'queued'; };
  click(pw, true, { startMelee }); click(pw, false, { startMelee });
  for (let i = 0; i < 60; i++) { assert.equal(click(pw, false, { startMelee }), null); pw.update(DT); }
  assert.ok(tookAt >= 2, 'the refused press was tried again until taken');
  assert.equal(calls.length, tookAt, 'once another owner took it, it is not tried again');
});

test('melee: the dodge (endLoadoutAttack) drops a kept press', () => {
  const pw = swingLeft(0.1);
  click(pw, true); click(pw, false);
  pw.endLoadoutAttack();
  for (let i = 0; i < 120; i++) { assert.equal(click(pw, false), null); pw.update(DT); }
});

test('melee: in click-or-hold mode, a hold begun long before the end is not kept after its release', () => {
  const pw = swingLeft(0.5);
  const hold = (held) => pw.gesture(0, 0, held, DT, 1, { swingMode: 2, rolls: () => 0 });
  for (let t = 0; t < 0.4; t += DT) { assert.equal(hold(true), null); pw.update(DT); }
  hold(false);
  for (let i = 0; i < 60; i++) { assert.equal(hold(false), null); pw.update(DT); }
});

test('rig: a click shorter than a frame swings through the real rig', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const b = await createBench({ canvas: { width: 640, height: 400, clientWidth: 640, clientHeight: 400 } });
  assert.ok(!b.weapon.machine.isBow, `the warrior holds a melee weapon (${b.weapon.weapon?.name})`);
  if (b.weapon.sheathed) b.rig.toggleSheath();
  b.entity.equipCountdown = 0;
  b.step(30);
  assert.equal(b.machine.state, 'Idle');
  b.press().unpress().step();
  assert.notEqual(b.machine.state, 'Idle', 'the sub-frame click started a swing');
  const start = b.now();
  assert.ok(b.until((x) => free(x.machine), 3) != null);
  const swingS = b.now() - start;
  b.step(30);
  assert.ok(free(b.machine), 'one click, one swing: nothing more starts');
  // A second swing, and a click 0.1 s before it ends: it waits and swings on the first free frame.
  b.press().unpress().step();
  b.run(swingS - 0.1 - b.dt);
  assert.ok(!free(b.machine), 'still in the second swing');
  b.press().step().unpress();
  assert.ok(b.until((x) => free(x.machine), 1) != null);
  b.step();
  assert.ok(!free(b.machine), 'the late click swung the frame the machine came free');
});
