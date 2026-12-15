// WORLD-01: the Cromwark and Eltheric warnings are built from the rules that apply: the multipliers applyWildFoe gives
// a foe in each ring, Cromwark's unmultiplied creatures and encounter cap, and the haze only while it is switched on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWildFoe, setWildHere, wildFoeScale, wildStrengthWords, WILD_TEXT, WILD_RINGS, WILD_KIND } from '../src/world/wildZone.js';
import { ETHER_WILD_TEXT, ETHER_KIND } from '../src/world/wild/etherWild.js';
import { HAZE_ENABLED, CROMWARK_ENCOUNTER_CAP, cromwarkPeace } from '../src/world/wild/cromwark.js';

test('the ring scale is exactly what applyWildFoe gives a plain foe', () => {
  for (let ring = 1; ring <= WILD_RINGS; ring++) {
    setWildHere(true, ring, ETHER_KIND);
    const foe = { maxHealth: 100, health: 100 };
    applyWildFoe(foe, { ring });
    const s = wildFoeScale(ring, ETHER_KIND);
    assert.equal(foe.maxHealth, Math.round(100 * s.health), `ring ${ring} health`);
    assert.ok(Math.abs(foe.damageScale - s.damage) < 1e-9, `ring ${ring} blows`);
  }
  setWildHere(false);
});

test('Cromwark says its creatures are not multiplied, quotes its cap, and names no haze while it is off', () => {
  assert.ok(cromwarkPeace(WILD_KIND), 'the mountains are the reach of Cromwark');
  setWildHere(true, 3, WILD_KIND);
  const foe = { maxHealth: 140, health: 140 };
  applyWildFoe(foe, { ring: 3 });
  assert.equal(foe.maxHealth, 140, 'no multiplier in the reach');
  assert.equal(wildFoeScale(3, WILD_KIND), null);
  for (const line of [WILD_TEXT.enter, WILD_TEXT.chipTip, WILD_TEXT.ring(3)]) {
    assert.doesNotMatch(line, /four times/i, line);
    if (!HAZE_ENABLED) assert.doesNotMatch(line, /haze/i, line);
  }
  assert.match(WILD_TEXT.enter, new RegExp(`up to ${CROMWARK_ENCOUNTER_CAP}`));
  assert.match(WILD_TEXT.enter, /full strength whatever your level/);
  setWildHere(false);
});

test('the Eltheric Ocean quotes its ring scale, edge to heart', () => {
  const lo = wildFoeScale(1, ETHER_KIND), hi = wildFoeScale(WILD_RINGS, ETHER_KIND);
  for (const line of [ETHER_WILD_TEXT.enter(), ETHER_WILD_TEXT.chipTip()]) {
    assert.doesNotMatch(line, /four times/i, line);
    assert.ok(line.includes(`${lo.health} to ${hi.health} times their usual health`), line);
    assert.ok(line.includes(wildStrengthWords(ETHER_KIND)), line);
  }
  assert.match(ETHER_WILD_TEXT.ring(2), /foes x6 health/);
});

test('no warning text still promises a flat four times', () => {
  for (const f of ['src/world/wildZone.js', 'src/world/wild/etherWild.js']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /four times (as )?strong/i, f);
  }
});
