import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aurasHeld, auraRefusal } from '../server-account/src/titles.js';
import { AURAS } from '../src/net/identityToken.js';
import { AURA_TEXT, AURA_PAINT } from '../src/ui/playerBadge.js';
import { LEGEND_AURAS, legendAurasFor } from '../src/net/legendLaw.js';
import { AURA_LOOK, AURA_CLOCK_PERIOD, CLOAK_SHOULDER_Y, ORRERY_RINGS, ORRERY_SEGS, ORRERY_W, ORRERY_HZ, orreryRatesWhole, orreryPoint } from '../src/render/auraRing.js';

test('Legend auras follow legend_best for accounts with a handle', () => {
  assert.ok(!aurasHeld({ handle: 'a', legend_best: 2 }, {}).includes('orreryturning'));
  assert.ok(aurasHeld({ handle: 'a', legend_best: 3 }, {}).includes('orreryturning'));
  assert.ok(aurasHeld({ handle: 'a', legend_best: 10 }, {}).includes('orreryturning'));
  assert.ok(!aurasHeld({ legend_best: 10 }, {}).includes('orreryturning'), 'guests hold none');
  assert.ok(!aurasHeld({ handle: 'a', legend_best: 'x' }, {}).includes('orreryturning'));
  assert.equal(auraRefusal('orreryturning', { handle: 'a', legend_best: 3 }, {}), null);
  assert.equal(auraRefusal('orreryturning', { handle: 'a', legend_best: 2 }, {}), 'not-held');
  assert.deepEqual(legendAurasFor(3), ['orreryturning']);
});

test('Legend auras are registered with a name, a paint and their own look', () => {
  for (const [, a] of LEGEND_AURAS) {
    assert.ok(AURAS.includes(a), `AURAS has ${a}`);
    assert.ok(AURA_TEXT[a], `AURA_TEXT has ${a}`);
    assert.ok(AURA_PAINT[a], `AURA_PAINT has ${a}`);
    const mine = AURA_LOOK[a];
    assert.ok(mine, `AURA_LOOK has ${a}`);
    for (const [other, look] of Object.entries(AURA_LOOK)) {
      if (other !== a) assert.notEqual(look.kind, mine.kind, `${a} has a kind of its own, not ${other}'s`);
    }
  }
  assert.equal(AURAS.at(-1), 'orreryturning', 'appended, so older tokens keep their indexes');
});

test("Orrery's Turning rings loop with the aura clock and stand about the chest", () => {
  assert.ok(orreryRatesWhole());
  for (const hz of [...ORRERY_HZ.turn, ...ORRERY_HZ.bead, ORRERY_HZ.gleam, ORRERY_HZ.bob]) {
    const n = hz * AURA_CLOCK_PERIOD;
    assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${hz} is whole over the period`);
  }
  assert.equal(AURA_LOOK.orreryturning.glyphs, ORRERY_RINGS.length * ORRERY_SEGS);
  assert.equal(AURA_LOOK.orreryturning.flameH, ORRERY_W);
  for (let k = 0; k < ORRERY_RINGS.length; k++) {
    for (let i = 0; i < 64; i++) {
      for (const t of [0, 3.3, 17.9, 61]) {
        const p = orreryPoint(k, (i / 16) * Math.PI * 2, t, CLOAK_SHOULDER_Y);
        assert.ok(p[1] > 0.6 && p[1] < 1.6, `ring ${k} stays between waist and head (y ${p[1].toFixed(2)})`);
        if (p[1] > CLOAK_SHOULDER_Y) assert.ok(Math.hypot(p[0], p[2]) > 0.3, `ring ${k} passes clear of the head (y ${p[1].toFixed(2)})`);
        assert.ok(Math.hypot(p[0], p[1] - (CLOAK_SHOULDER_Y - 0.32), p[2]) < 0.7, 'ring stays close to the body');
      }
    }
    const a = orreryPoint(k, 1, 0, CLOAK_SHOULDER_Y), b = orreryPoint(k, 1, AURA_CLOCK_PERIOD, CLOAK_SHOULDER_Y);
    for (let j = 0; j < 3; j++) assert.ok(Math.abs(a[j] - b[j]) < 1e-6, 'no jump at the clock wrap');
  }
});
