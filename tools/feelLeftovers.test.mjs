// FEEL-08, FEEL-09, FEEL-12: the weapon widget's contact frame and the machine's hit coincide, its frames hold through
// hit-stop, and a miss plays the swing sound once (src/combat/weaponWidget.js, src/combat/hostCombat.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeaponWidget, readWidgetSettings } from '../src/combat/weaponWidget.js';
import { createWeaponMachine, machineAttack, machineStep, HIT_FRAME_MELEE } from '../src/characters/weaponStates.js';
import { WEAPON_TYPES } from '../src/combat/fpsWeapon.js';
import { playMissSwing } from '../src/combat/hostCombat.js';
import { holdHitStop, clearHitStop, hitStopScale } from '../src/combat/hitStop.js';

const DT = 1 / 60;
const LONGSWORD = { name: 'Longsword', templateIndex: 116, material: 0 };

function rig({ sounds = [] } = {}) {
  const audio = { playOneShot: (id) => sounds.push(id) };
  const widget = createWeaponWidget({ audio, settings: () => readWidgetSettings() });
  const machine = createWeaponMachine(false, false);
  const c = () => ({ machine, weapon: LONGSWORD, weaponType: WEAPON_TYPES.LongBlade, material: 0, shown: true, sheathed: false, entity: null, usingRightHand: true });
  const frame = (step = true) => {
    if (step) machineStep(machine, DT * hitStopScale(), 50);
    const evs = machine._hit;
    widget.lateUpdate(DT, c());
    widget.endOfFrame();
    return evs;
  };
  return { widget, machine, frame, sounds };
}

/** Seconds from the machine's hit to the widget showing the contact frame, and the frame shown at the hit. */
function swing(onHit = null) {
  const r = rig();
  r.frame(false);
  assert.ok(machineAttack(r.machine, 'StrikeDown'));
  let t = 0, hitAt = null, contactAt = null, frameAtHit = null;
  for (let i = 0; i < 240 && contactAt == null; i++) {
    const before = r.machine.frame;
    r.frame();
    t += DT;
    if (hitAt == null && before < HIT_FRAME_MELEE && r.machine.frame >= HIT_FRAME_MELEE) {
      hitAt = t; frameAtHit = r.widget.frame;
      onHit?.(r);
    }
    if (hitAt != null && r.widget.frame >= HIT_FRAME_MELEE) contactAt = t;
  }
  return { gap: contactAt - hitAt, frameAtHit };
}

test('FEEL-08: the widget reaches its contact frame within two frames of the machine hit', () => {
  const { gap, frameAtHit } = swing();
  assert.ok(gap <= 2 * DT + 1e-9, `contact ${Math.round(gap * 1000)} ms after the hit, frame ${frameAtHit} at the hit`);
  assert.ok(frameAtHit >= HIT_FRAME_MELEE - 1, `frame at the hit ${frameAtHit}`);
});

test('FEEL-09: the widget frames hold while hit-stop holds the machine', () => {
  const run = (hold) => {
    clearHitStop();
    const r = rig();
    r.frame(false); machineAttack(r.machine, 'StrikeDown');
    for (let i = 0; i < 120 && r.machine.frame < HIT_FRAME_MELEE; i++) r.frame();
    if (hold) holdHitStop(5);
    for (let i = 0; i < 8; i++) r.frame();
    clearHitStop();
    return r.widget.frame;
  };
  // The contact frame shows on the hit; through the hold the blade stays there instead of sweeping on.
  const free = run(false), held = run(true);
  assert.ok(free > HIT_FRAME_MELEE, `free swing at frame ${free}`);
  assert.equal(held, HIT_FRAME_MELEE, `held swing at frame ${held}`);
});

test('FEEL-12: a miss after the widget played its swing sound plays nothing more', () => {
  const sounds = [];
  const r = rig({ sounds });
  r.frame(false);
  machineAttack(r.machine, 'StrikeDown');
  for (let i = 0; i < 60 && sounds.length === 0; i++) r.frame();
  assert.equal(sounds.length, 1, 'the widget swung once');
  const host = [];
  const widgetOnRig = { playerWeapon: { weapon: LONGSWORD }, swingSoundTaken: () => r.widget.swungRecently() };
  assert.equal(playMissSwing({ playOneShot: (id) => host.push(id) }, widgetOnRig), false);
  assert.equal(host.length, 0);
  const plainRig = { playerWeapon: { weapon: LONGSWORD }, swingSoundTaken: () => false };
  assert.equal(playMissSwing({ playOneShot: (id) => host.push(id) }, plainRig), true);
  assert.equal(host.length, 1);
});
