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

// The enhanced window's "Play as" sheets answer Return with their primary button (enhancedChargen.js onKey presses
// [data-chargen-default]); without the mark Return falls through to the classic box, which ignores it (race, class)
// or answers No (the class from the questions).
test('every enhanced chargen confirmation button is the Return default', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/ui/enhancedChargen.js', import.meta.url), 'utf8').split('\n');
  const confirms = src.flatMap((line, i) => (/(\w+)\.onclick = \(\) => \{ flow\.applyHit\(\{ confirm\w+: true \}\)/.test(line) ? [i] : []));
  assert.equal(confirms.length, 3, 'race, class, and the class from the questions');
  for (const i of confirms) {
    const name = src[i].match(/(\w+)\.onclick/)[1];
    const marked = src.slice(i - 2, i + 3).some((l) => l.includes(`${name}.dataset.chargenDefault = ''`));
    assert.ok(marked, `line ${i + 1}: ${src[i].trim()}`);
  }
});
