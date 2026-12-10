// Spell flair: the release flash, missile trail and lights, and the generated cast and flight sounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SpellImpactFx, FX_LOOK, IMPACT_FX_KINDS } from '../src/render/spellImpactFx.js';
import { createSpellFlair, MISSILE_LIGHTS_MAX, TRAIL_CLEAR_M } from '../src/magic/spellFlair.js';
import { buildCastSound, buildFlightLoop, CAST_SOUND_SECONDS, FLIGHT_LOOP_SECONDS, IMPACT_SOUND_RATE } from '../src/magic/spellImpactSound.js';

const seq = () => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const flairOf = (fx, sounds = null) => createSpellFlair({ fx, sounds, look: (k) => fx.looks[k] ?? fx.looks.magic, rng: seq() });

test('every element sheds a trail and a release flash', () => {
  for (const kind of IMPACT_FX_KINDS) {
    const fx = new SpellImpactFx({ rng: seq() });
    assert.ok(fx.castFlash(kind, [0, 1.5, 0], [0, 0, -1]));
    const before = fx.parts.length + fx.bolts.length;
    for (let i = 0; i < 10; i++) fx.trail(kind, [0, 1.5, -i], [0, 0, -1], 1 / 30);
    assert.ok(fx.parts.length + fx.bolts.length > before + 10, kind);
  }
});

test('a missile is lit, the nearest first, and only past the cap the far ones go dark', () => {
  const fx = new SpellImpactFx({ rng: seq() });
  const flair = flairOf(fx);
  const missiles = [5, 1, 9, 3, 7].map((z) => ({ spell: { element: 0 }, pos: [0, 1, -z], dir: [0, 0, -1], age: 1 }));
  const lights = flair.lights(missiles, () => 'fire', 1, [0, 1, 0]);
  assert.equal(lights.length, MISSILE_LIGHTS_MAX);
  assert.deepEqual(lights.map((l) => -l.z), [1, 3, 5]);
  for (const l of lights) assert.ok(l.color.every((c, i) => c > 0 && c <= FX_LOOK.fire.light[i] * 1.01) && l.carried);
  assert.equal(flair.lights(missiles, () => 'fire', 0, [0, 1, 0]).length, 0, 'spell visuals off: no spell lights');
});

test('the trail waits until the missile is clear of the caster, and the hum follows and stops', () => {
  const fx = new SpellImpactFx({ rng: seq() });
  const moves = [];
  let stopped = 0;
  const sounds = { playCast: () => true, flightLoop: () => ({ move: (p) => moves.push([...p]), fadeStop: () => { stopped++; } }) };
  const flair = flairOf(fx, sounds);
  const m = { spell: { element: 1 }, pos: [0, 1, 0], dir: [0, 0, -1], age: 0 };
  flair.fly(m, 'frost', 1 / 30);
  assert.equal(fx.parts.length, 0);
  m.pos[2] = -(TRAIL_CLEAR_M + 0.5);
  flair.fly(m, 'frost', 1 / 30);
  assert.ok(fx.parts.length > 0);
  assert.equal(moves.length, 2);
  flair.land(m);
  flair.land(m);
  assert.equal(stopped, 1);
});

test('the release lights the hands briefly', () => {
  const fx = new SpellImpactFx({ rng: seq() });
  let played = 0;
  const flair = flairOf(fx, { playCast: () => { played++; return true; } });
  assert.ok(flair.release('shock', [0, 1.6, 0], [0, 0, -1]));
  assert.equal(played, 1);
  flair.update(0.05);
  assert.equal(flair.lights([], () => 'shock', 1, [0, 1.6, 0]).length, 1);
  flair.update(1);
  assert.equal(flair.lights([], () => 'shock', 1, [0, 1.6, 0]).length, 0);
});

test('cast and flight sounds are audible, bounded, and the flight loop joins up', () => {
  for (const kind of IMPACT_FX_KINDS) {
    const c = buildCastSound(kind), f = buildFlightLoop(kind);
    assert.equal(c.length, Math.floor(CAST_SOUND_SECONDS * IMPACT_SOUND_RATE));
    assert.equal(f.length, Math.floor(FLIGHT_LOOP_SECONDS * IMPACT_SOUND_RATE));
    for (const x of [c, f]) {
      assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) <= 1), kind);
      assert.ok(Math.max(...x.map(Math.abs)) > 0.3, `${kind} is audible`);
    }
    let step = 0;
    for (let i = 1; i < f.length; i++) step = Math.max(step, Math.abs(f[i] - f[i - 1]));
    assert.ok(Math.abs(f[0] - f[f.length - 1]) <= step, `${kind} loop seam is no bigger than a step inside the loop`);
  }
});
