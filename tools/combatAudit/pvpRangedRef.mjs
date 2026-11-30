#!/usr/bin/env node
// RNG audit probe: what the refereed-PvP law (siegeRef.refereeBlow, used by duel, wild and siege) grants each ranged
// template for a claimed 30-damage shaft at 20 m and at 3 m (diagnostic only). Run: node tools/combatAudit/pvpRangedRef.mjs
import { refereeBlow, newFighter, SIEGE_HIT, siegeBlowMax } from '../../src/net/siegeRef.js';
import { arenaBlowCap, ARENA_HIT } from '../../src/net/arenaLaw.js';

for (const [name, w] of [['Short Bow', 129], ['Long Bow', 130], ['Crossbow', 563], ['Royal Ballista', 564]]) {
  const out = [];
  for (const [r, label] of [[SIEGE_HIT.Shaft, 'shaft'], [SIEGE_HIT.Melee, 'melee']]) for (const dist of [20, 3]) {
    const by = newFighter(30, 0), to = newFighter(30, 0);
    const res = refereeBlow(by, to, { from: [0, 0, 0], at: [0, 0, dist], held: { w, m: 9 }, d: 30, r }, 1000);
    out.push(`${label}@${dist}m ${res.ok ? 'ok' : 'refused'} dealt=${res.dealt}${res.why ? ` (${res.why})` : ''}`);
  }
  console.log(`${name.padEnd(15)} siegeBlowMax(m=9)=${siegeBlowMax(w, 9)}  arenaBlowCap(shaft)=${arenaBlowCap({ r: ARENA_HIT?.Shaft ?? 1, w, m: 9 })} | ${out.join(' | ')}`);
}
