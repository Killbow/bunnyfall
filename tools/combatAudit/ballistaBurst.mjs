#!/usr/bin/env node
// RNG audit probe: drives the production ArrowFlight lane with a Royal Ballista bolt and counts the blows each body
// takes (diagnostic only). Asserts the fixed law (fix plan S3b.1, RNG-01/RNG-03): the struck body takes the direct
// blow only, a wall stops the burst, a burst strikes at most BURST_CAP bodies, and a ballista takes no technique (none does since R6.2).
// Exits 1 when a case fails. Run: node tools/combatAudit/ballistaBurst.mjs
import { ArrowFlight } from '../../src/combat/arrowFlight.js';
import { createBallista } from '../../src/systems/heavyGear.js';
import { createWeapon } from '../../src/combat/enemyEquipment.js';
import { WEAPONS } from '../../src/characters/weapons.js';
import { ballistaBurst, BURST_CAP } from '../../src/combat/ballista/ballistaFlight.js';
import { techniqueInHand } from '../../src/combat/techniques.js';
import { techniqueLinePct } from '../../src/items/techniqueLegacy.js';

let failed = 0;
const expect = (label, ok) => { console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; };
const kinds = (counts, f) => counts.get(f).join(',');

const foe = (name, feet) => ({ name, entity: { name }, ai: { feet, height: 1.8, isHostile: true } });

function run(label, { weapon, foes, wallAt = Infinity, ground = -100, look = [0, 0, 1], frames = 400 }) {
  const counts = new Map(foes.map((f) => [f, []]));
  // A wall plane at z = wallAt for raycasts (flight and burst both see it), flat ground at y = ground.
  const collider = {
    raycast: (o, d, max) => { if (!(d[2] > 0) || o[2] > wallAt) return Infinity; const t = (wallAt - o[2]) / d[2]; return t <= max ? t : Infinity; },
    heightAt: () => ground,
  };
  const lane = new ArrowFlight({ getGpuMesh: () => null, collider });
  lane.fire([0, 1.6, 0], look, { fromPlayer: true, weapon });
  for (let i = 0; i < frames && lane.arrows.length; i++) {
    lane.update(1 / 60, {
      foeTargets: foes.map((f) => ({ feet: f.ai.feet, ref: f })),
      onPlayerArrowHitFoe: (m, f) => { counts.get(f).push(m.splash ? 'burst' : 'direct'); return 1; },
    });
  }
  console.log(`${label}: ${[...counts].map(([f, k]) => `${f.name}=[${k.join(',')}]`).join('  ')}`);
  return counts;
}

const ballista = createBallista({ material: 0 });
const bow = createWeapon(WEAPONS.Long_Bow, 0);
// 1. Direct hit on A at 10 m; B stands 2 m beside A, C 3.2 m behind A, D 5 m away (outside 3.5 m).
const A = foe('A', [0, 0, 10]), B = foe('B', [2, 0, 10]), C = foe('C', [0, 0, 13.2]), D = foe('D', [0, 0, 15]);
{
  const c = run('ballista direct on A (flat shot, foes on y=0)', { weapon: ballista, foes: [A, B, C, D], look: [0, 0.02, 1] });
  expect('A takes the direct blow only', kinds(c, A) === 'direct');
  expect('B and C (inside 3.5 m) take one burst blow each, D none', kinds(c, B) === 'burst' && kinds(c, C) === 'burst' && kinds(c, D) === '');
}
// 2. Same with a long bow: only the struck body.
{
  const c = run('long bow direct on A', { weapon: bow, foes: [A, B, C, D], look: [0, 0.02, 1] });
  expect('a bow strikes only A', kinds(c, A) === 'direct' && [B, C, D].every((f) => kinds(c, f) === ''));
}
// 3. The bolt meets a wall at z = 9 in front of A: A stands 1 m behind the wall, still inside the burst.
{
  const A2 = foe('A2', [0, 0, 10]);
  const c = run('ballista into a wall 1 m in front of A (A behind the wall)', { weapon: ballista, foes: [A2], wallAt: 9, look: [0, 0.02, 1] });
  expect('the wall shields A2 from the burst', kinds(c, A2) === '');
}
// 4. Ground burst: the bolt lands in the dirt among three foes.
{
  const g = [foe('G1', [1, 0, 13]), foe('G2', [-1.5, 0, 14]), foe('G3', [0, 0, 16])];
  const c = run('ballista into the ground at ~13.5 m', { weapon: ballista, foes: g, ground: 0, look: [0, 0, 1] });
  expect('a ground burst still strikes the bodies around it, once each', g.every((f) => kinds(c, f) === 'burst'));
}
// 5. Count only: how many bodies one burst can strike.
{
  const crowd = Array.from({ length: 12 }, (_, i) => foe(`c${i}`, [Math.cos(i) * 2, 0, 20 + Math.sin(i) * 2]));
  const n = ballistaBurst({ arc: true, fromPlayer: true, age: 1, pos: [0, 0.5, 20], dir: [0, -1, 0], weapon: ballista }, { targets: crowd.map((f) => ({ feet: f.ai.feet, ref: f })), hit: () => 1 });
  console.log(`one plain burst among 12 bodies within 2.6 m: ${n} blows`);
  expect(`the burst stops at BURST_CAP (${BURST_CAP})`, n === BURST_CAP);
}

// 6. A Volley technique line on a ballista or a bow. R6.2 (D14a): techniques are retired, so the key finds no technique
// on either (no Volley is fired, no technique path); the line is a passive, worth nothing on a ballista (it never took a
// technique) and its measured gain on the bow. Then, for an old shaft already in flight: six sky shafts fall in a
// 3.5 m disc, each a ballista bolt (boltMeta keys on the weapon), so each bursts on landing, one blow per body per bolt.
{
  const lined = { ...ballista, rarity: 'rare', affixes: [{ id: 'technique', param: 'volley', value: 20 }] };
  const lineBow = { ...bow, rarity: 'rare', affixes: [{ id: 'technique', param: 'volley', value: 20 }] };
  const hand = (w) => techniqueInHand({ equip: { slots: [] } }, { weapon: w });
  const passive = (w) => techniqueLinePct(w.affixes[0], w);
  console.log(`technique in hand: ballista with a Volley line -> ${hand(lined)?.id ?? 'none'}, long bow with it -> ${hand(lineBow)?.id ?? 'none'}; `
    + `the line as a passive: ballista +${passive(lined)}%, long bow +${passive(lineBow).toFixed(2)}% damage`);
  expect('no technique path: neither a ballista nor a bow takes a technique from its line', hand(lined) === null && hand(lineBow) === null);
  expect('the ballista line converts to nothing, the bow line to its passive', passive(lined) === 0 && passive(lineBow) > 0);
}
{
  const foes = [foe('V1', [0, 0, 20]), foe('V2', [1.5, 0, 21]), foe('V3', [-1, 0, 19])];
  const counts = new Map(foes.map((f) => [f, 0]));
  const lane = new ArrowFlight({ getGpuMesh: () => null, collider: { raycast: () => Infinity, heightAt: () => 0 } });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, r = 1.2 + (i % 2) * 1.5;
    lane.fire([Math.cos(a) * r, 16, 20 + Math.sin(a) * r], [0, -1, 0], { fromPlayer: true, weapon: ballista, muzzle: { world: [Math.cos(a) * r, 16, 20 + Math.sin(a) * r] }, technique: { id: 'volley', mult: 0.75, pierce: 1 } });
  }
  for (let k = 0; k < 400 && lane.arrows.length; k++) lane.update(1 / 60, { foeTargets: foes.map((f) => ({ feet: f.ai.feet, ref: f })), onPlayerArrowHitFoe: (m, f) => { counts.set(f, counts.get(f) + 1); return 1; } });
  console.log(`volley line on a ballista, 6 bolts into 3 foes: blows ${[...counts].map(([f, n]) => `${f.name}=${n}`).join(' ')} (a bow volley lands at most 6 in all)`);
  expect('each bolt strikes each body at most once (<= 6 per body)', [...counts.values()].every((n) => n <= 6));
}

console.log(failed ? `${failed} case(s) FAIL` : 'all cases PASS');
process.exitCode = failed ? 1 : 0;
