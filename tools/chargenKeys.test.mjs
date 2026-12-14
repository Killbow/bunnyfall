// Keyboard paths through the first chargen steps (ui/chargen.js ChargenFlow.input): the classic race box keeps DFU's
// inert Return, and the gender step takes the gender the arrows point at on Return.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChargenFlow } from '../src/ui/chargen.js';

const flow = () => {
  const f = new ChargenFlow([], () => 0.5);
  f.describeRace = () => ['A people of the Bay.'];
  return f;
};

test('the classic race box has no default button: Return does not accept it', () => {
  const f = flow();
  f.input('confirm');
  assert.ok(f.raceConfirm, 'Return on the race list opens the race box');
  f.input('confirm');
  assert.equal(f.state, 'race');
});

test('Return on the gender step takes the gender the arrows point at', () => {
  const f = flow();
  f.applyHit({ confirmRace: true });
  assert.equal(f.state, 'gender');
  f.input('down');
  const picked = f.gender;
  f.input('confirm');
  assert.notEqual(f.state, 'gender');
  assert.equal(f.gender, picked);
});
