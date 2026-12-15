// F4 (renaissance FEEL-04/05): a bow's full draw is marked once, when it reaches full damage, by a sound and a brief
// crosshair flash (combat/bowDraw.js, ui/hudCrosshair.js, combat/weaponRig.js); and the shield's share of a blow is
// seen and heard by default (shield widget recoil on, condition Any Hit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFullDrawCue, heldDrawMs, BOW_FULL_DRAW_TICKS } from '../src/combat/bowDraw.js';
import { RANGED } from '../src/combat/balance/ranged.js';
import { flashCrosshair, crosshairFlashing, CROSSHAIR_FLASH_MS } from '../src/ui/hudCrosshair.js';
import { modSetting } from '../src/mods/modSettings.js';

const TICK = 0.0625;

test('a held draw is marked once, on the tick it reaches full damage', () => {
  const cue = createFullDrawCue();
  const marks = [];
  for (let ticks = 0; ticks <= 14; ticks++) if (cue(heldDrawMs({ state: 'StrikeUp', ticks, tick: TICK, now: 0, cooldownUntil: 0 }))) marks.push(ticks);
  assert.deepEqual(marks, [BOW_FULL_DRAW_TICKS]);
  assert.ok(BOW_FULL_DRAW_TICKS * TICK * 1000 >= RANGED.DRAW.fullDrawMs);
});

test('each new draw is marked again; a draw already full when first seen is not', () => {
  const cue = createFullDrawCue();
  assert.equal(cue(800), false);
  assert.equal(cue(0), false);
  assert.equal(cue(RANGED.DRAW.fullDrawMs), true);
  assert.equal(cue(RANGED.DRAW.fullDrawMs + 100), false);
  assert.equal(cue(0), false);
  assert.equal(cue(RANGED.DRAW.fullDrawMs + 1), true);
});

test('a bow resting drawn (BowDrawback off) is measured by its rest', () => {
  const m = { state: 'Idle', now: 10, cooldownUntil: 9.5 };
  assert.equal(heldDrawMs(m), 500);
  assert.equal(heldDrawMs({ ...m, now: 9 }), 0);
});

test('the crosshair flash lasts CROSSHAIR_FLASH_MS', () => {
  flashCrosshair(1000);
  assert.equal(crosshairFlashing(1000 + CROSSHAIR_FLASH_MS - 1), true);
  assert.equal(crosshairFlashing(1000 + CROSSHAIR_FLASH_MS), false);
});

test('the shield recoils and rings on any hit by default', () => {
  assert.equal(modSetting('shield-widget', 'Enabled'), true);
  assert.equal(modSetting('shield-widget', 'Modules.Recoil'), true);
  assert.equal(modSetting('shield-widget', 'Recoil.Condition'), 3);
});
