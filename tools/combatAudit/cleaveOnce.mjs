#!/usr/bin/env node
// MEL audit probe (fix plan S3b.2, audit MEL-02): a two-handed swing into a pack, counting the cleave blows each body
// takes per swing and comparing each cleave with a direct blow on the same body. Drives the production strike
// listener through the real calculateAttackDamage (PCAAO and the melee rework installed as meleeCore.mjs does), then
// closes the swing as playerWeapon.js resolveHit's swing listeners do. Asserts the fixed law and exits 1 on a failure.
// Run: node tools/combatAudit/cleaveOnce.mjs
import { makePlayer, makeWeapon, makeFoe, mulberry32 } from './meleeCore.mjs';
import { calculateAttackDamage } from '../../src/combat/formulas.js';
import { setPlayerDoor } from '../../src/player/playerDoor.js';
import * as cleaveModule from '../../src/combat/meleeCleave.js';
import { cleaveOf } from '../../src/combat/meleeRework.js';
import { WEAPONS } from '../../src/characters/weapons.js';

const N = 3000;
let failed = 0;
const expect = (label, ok) => { console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; };
const body = (name, kind, feet) => ({ name, entity: makeFoe(kind), ai: { feet, isHostile: true }, dead: false });

function run(label, { struck, bodies, seed = 11, unaware = false }) {
  const rng = mulberry32(seed);
  Math.random = rng;
  const axe = makeWeapon(WEAPONS.War_Axe, 0x0206);
  const player = makePlayer({ str: 80, skill: 100, weapon: axe });
  let log = [];
  setPlayerDoor({ foes: () => bodies, feet: () => [0, 0, 0], hurtFoe: (f, n) => log.push([f, n]), castOnPlayer: () => {} });
  const stat = new Map(bodies.map((b) => [b, { direct: 0, cleave: 0, cleaves: 0, most: 0, onLanded: 0 }]));
  let landed = 0;
  for (let i = 0; i < N; i++) {
    log = [];
    axe.currentCondition = axe.maxCondition;
    let first = 0;
    const hit = new Set();
    for (const b of struck) {
      const d = calculateAttackDamage(player, b.entity, { weapon: axe, rolls: rng, unaware });
      stat.get(b).direct += d;
      if (d > 0) hit.add(b);
      if (d > 0 && !first) first = d;
    }
    cleaveModule.closeSwing?.();
    if (!first) continue;
    landed++;
    const per = new Map();
    for (const [f, n] of log) { const s = stat.get(f); s.cleave += n; per.set(f, (per.get(f) ?? 0) + 1); }
    for (const [f, k] of per) { const s = stat.get(f); s.cleaves += k; s.most = Math.max(s.most, k); if (hit.has(f)) s.onLanded += k; }
  }
  const c = cleaveOf(axe);
  console.log(`${label} (War Axe, cleave ${c.count} x ${c.share}% within ${c.metres} m; ${landed} landed swings of ${N}):`);
  for (const [b, s] of stat) {
    console.log(`  ${b.name.padEnd(3)} ${b.entity.isClass ? 'class  ' : 'monster'} struck=${struck.includes(b) ? 'yes' : 'no '}`
      + ` direct/swing ${(s.direct / N).toFixed(2)}  cleave blows/landed swing ${(s.cleaves / Math.max(1, landed)).toFixed(2)} (most ${s.most})`
      + `  cleave dmg/landed swing ${(s.cleave / Math.max(1, landed)).toFixed(2)}  cleaves on top of its own landed blow ${s.onLanded}`);
  }
  return { stat, landed, share: c.share / 100 };
}

// Mean direct blow per landed swing on each body, for the "through its own armour" comparison.
function directOn(b, seed = 23) {
  const rng = mulberry32(seed);
  Math.random = rng;
  const axe = makeWeapon(WEAPONS.War_Axe, 0x0206);
  const player = makePlayer({ str: 80, skill: 100, weapon: axe });
  setPlayerDoor({ foes: () => [b], feet: () => [0, 0, 0], hurtFoe: () => {}, castOnPlayer: () => {} });
  let sum = 0, hits = 0;
  for (let i = 0; i < N; i++) {
    axe.currentCondition = axe.maxCondition;
    const d = calculateAttackDamage(player, b.entity, { weapon: axe, rolls: rng });
    cleaveModule.closeSwing?.();
    if (d > 0) { sum += d; hits++; }
  }
  return sum / Math.max(1, hits);
}

// 1. The swing reaches A only; B and C stand 2 m beside it (same armour as A).
{
  const A = body('A', 'class_chain', [0, 0, 2]), B = body('B', 'class_chain', [2, 0, 2]), C = body('C', 'class_chain', [-2, 0, 2]);
  const { stat, landed, share } = run('1. swing reaches A; B and C beside it', { struck: [A], bodies: [A, B, C] });
  const perB = stat.get(B).cleave / landed, perC = stat.get(C).cleave / landed, a = directOn(A);
  console.log(`  mean direct blow on A per landed hit ${a.toFixed(2)}; share x that ${(share * a).toFixed(2)}`);
  expect('B and C take one cleave per landed swing, A none', stat.get(B).most === 1 && stat.get(C).most === 1 && stat.get(A).cleaves === 0);
  expect('each cleave is its own share of the blow (within 10%)', [perB, perC].every((v) => Math.abs(v / (share * a) - 1) < 0.1));
}
// 2. The swing reaches all three: nobody takes a cleave on top of a blow it took in the same swing. (When the swing
// misses one body and lands on another, the cleave can still reach the body it missed, once.)
{
  const A = body('A', 'class_chain', [0, 0, 2]), B = body('B', 'class_chain', [1.2, 0, 2]), C = body('C', 'class_chain', [-1.2, 0, 2]);
  const { stat } = run('2. swing reaches A, B and C', { struck: [A, B, C], bodies: [A, B, C] });
  expect('a body that took a landed blow takes no cleave in that swing (1.0x only)', [A, B, C].every((b) => stat.get(b).onLanded === 0));
  expect('no body takes more than one cleave per swing', [A, B, C].every((b) => stat.get(b).most <= 1));
}
// 3. Armour: the cleave meets each secondary's own armour, not the primary's.
{
  const A = body('A', 'class_chain', [0, 0, 2]), D = body('D', 'class_daedric', [2, 0, 2]), M = body('M', 'monster_av0', [-2, 0, 2]);
  const { stat, landed, share } = run('3. swing reaches A (chain); D (daedric plate) and M (monster) beside it', { struck: [A], bodies: [A, D, M] });
  const d = directOn(D), m = directOn(M);
  const perD = stat.get(D).cleave / landed, perM = stat.get(M).cleave / landed;
  console.log(`  direct blow per landed hit: D ${d.toFixed(2)}, M ${m.toFixed(2)}; cleave D ${perD.toFixed(2)} (share x direct ${(share * d).toFixed(2)}), M ${perM.toFixed(2)} (${(share * m).toFixed(2)})`);
  expect('each secondary takes its share of what a blow on it would do (within 15%)',
    Math.abs(perD / (share * d) - 1) < 0.15 && Math.abs(perM / (share * m) - 1) < 0.15);
}

// 4. A sneak attack on an unaware A: A takes the opening, the bodies beside it take the plain share.
{
  const A = body('A', 'class_chain', [0, 0, 2]), B = body('B', 'class_chain', [2, 0, 2]), C = body('C', 'class_chain', [-2, 0, 2]);
  const { stat, landed, share } = run('4. sneak attack on an unaware A; B and C beside it', { struck: [A], bodies: [A, B, C], unaware: true });
  const a = directOn(A), perB = stat.get(B).cleave / landed;
  console.log(`  A direct per swing ${(stat.get(A).direct / N).toFixed(2)} (opened); plain share ${(share * a).toFixed(2)}, cleave on B ${perB.toFixed(2)}`);
  expect('the opening stays on A: B takes the plain share (within 10%)', Math.abs(perB / (share * a) - 1) < 0.1);
}

console.log(failed ? `${failed} case(s) FAIL` : 'all cases PASS');
process.exitCode = failed ? 1 : 0;
