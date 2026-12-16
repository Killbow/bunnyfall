// F3: the shield guard can be put on a touch button. A held touch button presses the action's bound code (touch.js
// downAction), so the Guard slot must be a hold, and holding its bound code must read as the Guard action.
import test from 'node:test';
import assert from 'node:assert/strict';
import { touchButtonAction, touchButtonChoices, TOUCH_CORNER_MAX, layoutTouchCorner } from '../src/ui/touchButtons.js';
import { bindings, held } from '../src/ui/input.js';
import { getBinding } from '../src/ui/inputActions.js';

test('Guard is a touch button choice that holds while pressed', () => {
  const a = touchButtonAction('Guard');
  assert.ok(a, 'offered');
  assert.equal(a.kind, 'hold');
  assert.ok(touchButtonChoices().some(([id]) => id === 'Guard'));
  assert.ok(layoutTouchCorner([a, a, a], { mode: true, social: true }).extent <= TOUCH_CORNER_MAX, 'three of it fit the corner');
});

test('the code a Guard touch button presses reads as Guard', () => {
  const code = getBinding(bindings(), 'Guard') ?? getBinding(bindings(), 'Guard', false);
  assert.equal(code, 'Mouse3');
  assert.equal(held(new Set([code]), 'Guard'), true);
  assert.equal(held(new Set(), 'Guard'), false);
});
