import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STEALTH_DETECTED, STEALTH_HIDDEN, foeDetectsLocalPlayer, stealthIndicatorState,
} from '../src/ui/stealthIndicator.js';

const foe = (ai = {}, extra = {}) => ({
  ai: { isHostile: true, detected: false, targetIsLocalPlayer: true, ...ai },
  entity: {},
  ...extra,
});

test('the stealth indicator appears only while sneaking or crouched', () => {
  assert.equal(stealthIndicatorState(), null);
  assert.equal(stealthIndicatorState({ sneaking: true }), STEALTH_HIDDEN);
  assert.equal(stealthIndicatorState({ crouching: true }), STEALTH_HIDDEN);
});

test('a hostile enemy detecting the local player exposes them', () => {
  assert.equal(stealthIndicatorState({ sneaking: true, foes: [foe({ detected: true })] }), STEALTH_DETECTED);
  assert.equal(foeDetectsLocalPlayer(foe({ detected: true, targetIsLocalPlayer: undefined })), true);
});

test('dead, passive, peer-targeting, and unaware enemies do not expose the player', () => {
  const foes = [
    foe({ detected: true }, { dead: true }),
    foe({ detected: true, isHostile: false }),
    foe({ detected: true, targetIsLocalPlayer: false }),
    foe({ detected: false }),
  ];
  assert.equal(stealthIndicatorState({ crouching: true, foes }), STEALTH_HIDDEN);
});
