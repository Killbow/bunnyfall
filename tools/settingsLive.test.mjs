// Settings that are listed as live do something (renaissance R3: READ-01, FEEL-11, UX-09). Every live key names a file
// that exists and reads it; the classic status-bar keys retired with the canvas HUD are "Not available here"; Hit
// Detection's Quality mode tries DFU's four extra points; the arrow counter moved to the HUD's quick diamond.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LIVE, UNAVAILABLE, tierOf, setValue, _resetForTests } from '../src/platform/settings.js';
import { meleeSight } from '../src/combat/meleeSight.js';
import { arrowCountLabel } from '../src/ui/hudArrows.js';
import { largeHudEnabled } from '../src/ui/hudLarge.js';
import { hudShortcutKey } from '../src/ui/hudShortcuts.js';
import { getBool } from '../src/platform/settings.js';
import { EQUIP_SLOTS } from '../src/characters/equip.js';
import { ARROW_TEMPLATE } from '../src/items/inventory.js';
import { PREF_DEFAULTS } from '../src/ui/uiPrefs.js';

const ROOT = new URL('..', import.meta.url).pathname;
const RETIRED = ['GUI/LargeHUD', 'GUI/LargeHUDDocked', 'GUI/LargeHUDUndockedScale', 'GUI/LargeHUDUndockedAlignment',
  'GUI/LargeHUDOffsetHorse', 'GUI/LargeHUDUndockedOffsetWeapon', 'GUI/IconsPositioningScheme', 'GUI/EnableVitalsIndicators',
  'GUI/SwapHealthAndFatigueColors'];

test('every live setting names a file that exists and reads the key', () => {
  const bad = [];
  for (const [key, path] of Object.entries(LIVE)) {
    const name = key.split('/')[1];
    if (!existsSync(ROOT + path)) bad.push(`${key}: ${path} does not exist`);
    else if (!readFileSync(ROOT + path, 'utf8').includes(name)) bad.push(`${key}: ${path} does not mention ${name}`);
  }
  assert.deepEqual(bad, []);
});

test('the canvas HUD\'s settings are not available here, each with a reason', () => {
  for (const key of RETIRED) {
    assert.equal(tierOf(key), 'unavailable', key);
    assert.ok(UNAVAILABLE[key]?.length > 10, `${key} says what is used instead`);
  }
  assert.equal(tierOf('MeleeAttacks/MeleeAttackDetection'), 'live');
  assert.equal(tierOf('GUI/EnableArrowCounter'), 'live');
});

test('a stored Large HUD neither loads its art nor answers its old key', () => {
  _resetForTests();
  setValue('GUI', 'LargeHUD', 'True');
  assert.equal(largeHudEnabled(), false);
  const handled = hudShortcutKey({ code: 'F10', key: 'F10', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false });
  assert.equal(handled, false, 'F10 is not taken');
  assert.equal(getBool('GUI', 'LargeHUD'), true, 'the stored value is left as it was');
  _resetForTests();
});

test('the text size preference with no reader is gone', () => {
  assert.equal('textScale' in PREF_DEFAULTS, false);
});

// A foe 2 m ahead: centre at y 1, capsule 1.8 high. `view` and `wall` decide which points pass.
const EYE = [0, 1, 0], CENTRE = [0, 1, -2];
const sight = (quality, { view = () => true, wallAt = () => false } = {}) => meleeSight(EYE, CENTRE, {
  height: 1.8, radius: 0.35, quality, inView: view,
  // a ray is blocked (hit at half its length) when it aims at a point wallAt() blocks
  raycast: (o, d, max) => (wallAt([o[0] + d[0] * max, o[1] + d[1] * max, o[2] + d[2] * max]) ? max / 2 : Infinity),
});
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

test('Performance tests only the centre; Quality tries the head, feet and flanks', () => {
  const headOnly = (p) => p[1] > 1.3;
  assert.equal(sight(false, { view: headOnly }).inView, false, 'centre off screen: performance misses');
  assert.equal(sight(true, { view: headOnly }).inView, true, 'quality sees the head');
  const centreBlocked = (p) => near(p, CENTRE);
  assert.equal(sight(false, { wallAt: centreBlocked }).losClear, false);
  assert.equal(sight(true, { wallAt: centreBlocked }).losClear, true, 'a flank is clear');
  const allBlocked = () => true;
  assert.equal(sight(true, { wallAt: allBlocked }).losClear, false, 'a wall over the whole body still blocks');
  assert.equal(sight(true, { view: () => false }).inView, false);
  assert.ok(Math.abs(sight(true).dist - 1.65) < 1e-9, 'the reach is measured to the body, FEEL-07');
});

test('the arrow count shows beside a held bow, conjured arrows first', () => {
  const bow = { group: 'Weapons', templateIndex: 129 };
  const arrows = (n, summoned = false) => ({ group: 'Weapons', templateIndex: ARROW_TEMPLATE, stackCount: n, ...(summoned ? { timeForItemToDisappear: 600 } : {}) });
  const entity = (items, held = bow) => ({ items, equip: { slots: { [EQUIP_SLOTS.RightHand]: held } } });
  assert.equal(arrowCountLabel(entity([arrows(24)]), false, { enabled: true, leftHand: false }).text, '24');
  assert.equal(arrowCountLabel(entity([]), false, { enabled: true, leftHand: false }).text, '0');
  const conj = arrowCountLabel(entity([arrows(24), arrows(5, true)]), false, { enabled: true, leftHand: false });
  assert.deepEqual([conj.text, conj.conjured], ['5', true], 'the conjured stack is shot first, so it is the one counted');
  assert.equal(arrowCountLabel(entity([arrows(24)]), true, { enabled: true, leftHand: false }), null, 'sheathed');
  assert.equal(arrowCountLabel(entity([arrows(24)]), false, { enabled: false, leftHand: false }), null, 'setting off');
  assert.equal(arrowCountLabel(entity([arrows(24)], { group: 'Weapons', templateIndex: 113 }), false, { enabled: true, leftHand: false }), null, 'a sword');
});

test('the HUD\'s main-hand cell carries the arrow count', () => {
  const src = readFileSync(ROOT + 'src/ui/enhancedHud.js', 'utf8');
  assert.match(src, /count: arrows \? arrows\.text : null/);
  assert.match(src, /drawArrowRead\(view\.main \? arrowCountLabel\(vitals, opts\.weaponSheathed \?\? false\) : null, off \|\| hb\);/, 'and under the crosshair without the diamond');
});
