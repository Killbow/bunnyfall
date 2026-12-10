// ABL audit: the largest single-hit multiplier a player can legitimately reach with abilities, measured through
// PRODUCTION code (the ability rig for offline abilities; calculateAttackDamage and the opening pool online).
// Ratios are against a plain swing of the same hero and weapon on a neutral target (aware, facing, full health).
// R6.2 retired the item techniques (their lines are passives) and R6.2b (M15) the martial paths: no path passive, rider
// or signature remains, so a hero that still names a path in its save hits exactly as one without.
// Run: node tools/combatAudit/maxHitChain.mjs            (offline: abilities on, ?abilities)
//      node tools/combatAudit/maxHitChain.mjs --online   (online: mastery past 100 on; R6.4 abilities on behind the
//                                                         combatAbilities content switch)
const ONLINE = process.argv.includes('--online');
globalThis.location = { search: ONLINE ? '?online' : '?abilities' };
const { makeHero, makeWeapon, timeAbility, scene, mulberry } = await import('./ablRig.mjs');
// ablRig.mjs sets the ?abilities lane on import; set the lane this run asked for again (R3: before this, --online ran
// without the online lane, so weapon mastery past 100 never reached the reference swing its label names).
globalThis.location = { search: ONLINE ? '?online' : '?abilities' };
const { registerFormulaOverride, calculateAttackDamage } = await import('../../src/combat/formulas.js');
const { backstabChanceOf } = await import('../../src/combat/hostCombat.js');
const { FAMILY, STRENGTH } = await import('../../src/combat/meleeRework.js');
const { playerAttackOptions } = await import('../../src/combat/playerWeapon.js');
await import('../../src/items/lootPowers.js');
// Registers the weapon mastery blow mod, as weaponRig.js does in the game.
await import('../../src/characters/weaponMastery.js');
const { setPlayerDoor } = await import('../../src/player/playerDoor.js');
const { newOpening } = await import('../../src/combat/openingPool.js');
const { SKILLS } = await import('../../src/characters/skills.js');
// PCAAO, RRI and RR are installed by ablRig.mjs in the game's boot order (a second installPcaao would replace RR's
// archery hooks with PCAAO's).
registerFormulaOverride('damageEquipment', () => false);
const { abilitiesEnabled } = await import('../../src/combat/abilities/progress.js');

const N = 4000;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const target = () => ({ level: 30, health: 1e7, maxHealth: 1e7, stats: { strength: 60, intelligence: 50, willpower: 60, agility: 55, endurance: 60, personality: 50, speed: 50, luck: 50 },
  skills: Array(35).fill(55), armorValues: Array(7).fill(60), career: {}, items: [], activeEffects: [] });

function heroWith({ rank, path = null, mastered = [] }) {
  const h = makeHero({ rank });
  h.career = { primarySkills: mastered.slice(0, 3), majorSkills: mastered.slice(3, 5), minorSkills: mastered.slice(5, 6) };
  h.masterSkills = true;
  h.masteredSkills = mastered;
  if (path) h.martialPath = path;
  if (ONLINE) h._online = true;
  return h;
}
// Plain swings through the real machine and resolveHit, in given foe conditions.
function plainMean(hero, weapon, foeOpts, seed = 11) {
  const out = [];
  for (let k = 0; k < 40; k++) {
    const sc = scene({ hero, weapon, foeEntity: target(), ...foeOpts });
    const rolls = mulberry(seed + k);
    for (let i = 0; i < 240 * 12; i++) { const r = sc.step(1 / 240, rolls, { swing: true }); for (const d of r.hits) out.push(d); for (const n of sc.bleeds.splice(0)) out[out.length - 1] += n; }
  }
  return { mean: mean(out), n: out.length };
}

// R6.3 (ABL-02): abilities on the damage packet. Each ability's conditional bonuses join the opening pool and ability x
// opening passes the opening curve jointly (openingPool.abilityOpening). Per landed hit, against the hero's plain swing of
// the same weapon on a neutral foe and against the same ability on a neutral foe. Accept: every opened hit <= x3 a neutral
// swing, or, for a hit already past x3 on its own (One Perfect Stroke, its R6.1 capstone budget), no more than its own
// neutral hit: the opening adds nothing to it. A short blade's ceiling is x3 times its Opportunist lift, which sits after the
// curve by owner decision (2026-12-11, meleeRework.js STRENGTH.OPPORTUNIST).
function abilityChains() {
  const hero = heroWith({ rank: 120, mastered: [SKILLS.LongBlade, SKILLS.ShortBlade, SKILLS.Archery] });
  const bs = (foe) => backstabChanceOf(hero, foe.ai.yaw === 0, foe);
  const conds = [
    ['neutral', { foeAware: true, foeFacing: true, foeHealthShare: 1 }],
    ['behind', { foeAware: true, foeFacing: false, foeHealthShare: 1 }],
    ['behind + unaware', { foeAware: false, foeFacing: false, foeHealthShare: 1 }],
    ['behind + unaware + backstab', { foeAware: false, foeFacing: false, foeHealthShare: 1, backstab: bs }],
    ['behind + unaware + backstab, foe < 40%', { foeAware: false, foeFacing: false, foeHealthShare: 0.3, backstab: bs }],
  ];
  const cases = [
    ['weapon.dagger.veil-cut', 113], ['weapon.dagger.kidney-step', 113], ['weapon.saber.silent-draw', 119],
    ['weapon.katana.iai-cut', 121], ['weapon.katana.one-perfect-stroke', 121], ['weapon.dagger.nightfall', 113],
  ];
  const perHit = (id, weapon, opts) => {
    let sum = 0, n = 0, refused = null;
    for (let s = 0; s < 200; s++) {
      const t = timeAbility(id, { hero, weapon, seed: 500 + s, foeEntity: target(), ...opts });
      if (!t.ok) { refused = t.why; continue; }
      for (const h of t.hits) if (h.damage > 0) { sum += h.damage; n++; }
    }
    return { mean: n ? sum / n : 0, refused };
  };
  const swings = new Map();
  let worst = 0, refusals = 0;
  console.log('ABILITIES ON THE DAMAGE PACKET (R6.3): mean damage per landed hit, x plain neutral swing, x same ability neutral');
  for (const [id, tpl] of cases) {
    const weapon = makeWeapon(tpl);
    if (!swings.has(tpl)) swings.set(tpl, plainMean(hero, weapon, conds[0][1]).mean);
    const swing = swings.get(tpl);
    let neutral = 0;
    for (const [label, opts] of conds) {
      const m = perHit(id, weapon, opts);
      if (m.refused) { refusals++; console.log(`${(id + ', ' + label).padEnd(78)} refused: ${m.refused}`); continue; }
      if (label === 'neutral') neutral = m.mean;
      const vsSwing = m.mean / swing, vsOwn = neutral ? m.mean / neutral : 0;
      const lift = FAMILY.short.includes(tpl) ? STRENGTH.OPPORTUNIST : 1;
      worst = Math.max(worst, m.mean / Math.max(3 * lift * swing, neutral));
      console.log(`${(id + ', ' + label).padEnd(78)} ${m.mean.toFixed(1).padStart(8)}  x${vsSwing.toFixed(2)}  own x${vsOwn.toFixed(2)}`);
    }
  }
  // 1% slack: the seeded means of a neutral and an opened use draw the same rolls, but rounding moves them a hair.
  const pass = refusals === 0 && worst <= 1.01;
  console.log(`largest opened hit over max(x3 a neutral swing, the ability's own neutral hit): x${worst.toFixed(3)} (<= 1); refusals ${refusals}: ${pass ? 'PASS' : 'MISS'}`);
  if (!pass) process.exitCode = 1;
}

if (!ONLINE) {
  const rows = [];
  const katana = makeWeapon(121), dagger = makeWeapon(113);
  const base = heroWith({ rank: 120, mastered: [SKILLS.LongBlade, SKILLS.ShortBlade, SKILLS.Archery] });
  // A save from before R6.2b that still names the Assassin path: the path is retired, its Opening Strike gone.
  const assassin = heroWith({ rank: 120, path: 'assassin', mastered: [SKILLS.LongBlade, SKILLS.ShortBlade, SKILLS.Archery] });
  const neutral = { foeAware: true, foeFacing: true, foeHealthShare: 1 };
  const worst = { foeAware: false, foeFacing: false, foeHealthShare: 1 };
  const bs = (hero) => (foe) => backstabChanceOf(hero, foe.ai.yaw === 0, foe);
  const swing = plainMean(base, katana, neutral);
  rows.push(['katana plain swing, neutral foe (reference)', swing.mean, 1]);
  const ability = (id, hero, weapon, opts) => {
    const all = [];
    for (let s = 0; s < 400; s++) {
      const t = timeAbility(id, { hero, weapon, seed: 500 + s, foeEntity: target(), ...opts });
      if (t.ok) all.push(t.hits.reduce((a, h) => a + h.damage, 0));
    }
    return mean(all);
  };
  const steps = [
    ['One Perfect Stroke, neutral foe', base, neutral, null],
    ['  (variant) foe below 40% health: +lowHealthBonus .9 but loses the katana draw-cut x1.5', base, { ...neutral, foeHealthShare: 0.3 }, null],
    ['  + struck from behind (rearBonus 1.4), full health', base, { ...neutral, foeFacing: false }, null],
    ['  + foe unaware (sneak x2 in the opening pool)', base, worst, null],
    ['  + Backstabbing 120 roll (x3 in the opening pool, never with the sneak x2)', base, worst, bs(base)],
    ['  + an old save naming the Assassin path (retired: must equal the row above)', assassin, worst, bs(assassin)],
  ];
  for (const [label, hero, opts, back] of steps) {
    const m = ability('weapon.katana.one-perfect-stroke', hero, katana, { ...opts, backstab: back });
    rows.push([label, m, m / swing.mean]);
  }
  const dSwing = plainMean(base, dagger, neutral);
  rows.push(['dagger plain swing, neutral foe (reference)', dSwing.mean, 1]);
  const night = ability('weapon.dagger.nightfall', assassin, dagger, { ...worst, foeHealthShare: 0.3, backstab: bs(assassin) });
  rows.push(['Nightfall (5 beats) whole use: behind, unaware, <40% health, backstab', night, night / dSwing.mean]);
  const [withPath, without] = [rows.find((r) => r[0].includes('Assassin path')), rows.find((r) => r[0].includes('Backstabbing 120'))];
  if (Math.abs(withPath[1] - without[1]) > 0.002 * without[1]) { console.log(`retired Assassin path still moves the hit: ${withPath[1]} vs ${without[1]}`); process.exitCode = 1; }
  console.log('OFFLINE (?abilities): mean damage per use and multiple of a neutral plain swing, 400 seeded uses each');
  for (const [l, m, k] of rows) console.log(`${l.padEnd(78)} ${m.toFixed(1).padStart(8)}  x${k.toFixed(2)}`);
  abilityChains();
} else {
  // Online: plain swings, then the abilities (R6.4). R6.2 (D14a) made an item's technique line a passive on the item's
  // own blows, and R6.2b (M15) retired the martial paths with their signatures and riders, so no key runs a technique.
  const rows = [];
  const mace = makeWeapon(124);
  const mastered = [SKILLS.ShortBlade, SKILLS.BluntWeapon, SKILLS.Archery];
  const plainHero = heroWith({ rank: 200, mastered });
  // A save from before R6.2b that still names the Cutthroat path (Cheap Shot +25%, Blackjack's blow twice).
  const cut = heroWith({ rank: 200, path: 'cutthroat', mastered });
  setPlayerDoor({ player: () => plainHero, foes: () => [], hurtFoe: () => {} });
  const foeOf = (aware, back, share = 1) => { const t = target(); t.health = Math.round(t.maxHealth * share); return { entity: t, ai: { feet: [0, 0, 1.8], yaw: back ? 0 : Math.PI, height: 1.7, detected: aware, isHostile: true } }; };
  const one = (hero, foe, { backstab = false, rolls, strike = null, weapon = mace }) => {
    const opts = playerAttackOptions(weapon, strike ?? 'StrikeRight', backstab ? backstabChanceOf(hero, true, foe) : 0, rolls);
    const unaware = foe.ai.detected === false;
    // As playerWeapon.resolveHit: the opening pool (sneak, backstab, unaware lines) lands inside the core (S3a.8).
    return calculateAttackDamage(hero, foe.entity, { ...opts, unaware, opening: newOpening(unaware), dfRand: () => Math.floor(rolls() * 32768) });
  };
  // Mean per press (misses count 0) and mean per landed press: the per-hit column is the size of the hit (13 A2
  // "largest single opening hit"), the per-press one its expected value.
  const avg = (fn) => { const r = mulberry(77); let s = 0, n = 0; for (let i = 0; i < N; i++) { const d = fn(r); s += d; if (d > 0) n++; } return { press: s / N, hit: n ? s / n : 0 }; };
  const ref = avg(r => one(plainHero, foeOf(true, false), { rolls: r }));
  rows.push(['mace plain swing, Blunt 200 mastered (mastery +80% at >=50% health), neutral foe', ref]);
  const refDown = avg(r => one(plainHero, foeOf(true, false), { rolls: r, strike: 'StrikeDown' }));
  rows.push(['mace plain swing StrikeDown, neutral foe', refDown]);
  const worst = avg(r => one(plainHero, foeOf(false, true), { backstab: true, rolls: r }));
  const cutWorst = avg(r => one(cut, foeOf(false, true), { backstab: true, rolls: r }));
  const cutNeutral = avg(r => one(cut, foeOf(true, false), { rolls: r }));
  rows.push(['an old save naming the Cutthroat path, plain swing, neutral (retired: equals row 1)', cutNeutral]);
  // The retired item technique: a legendary Skull Crack 50 line adds its passive to every plain swing (lootPowers.js
  // lootBlow, gear category).
  const crushMace = { ...mace, rarity: 'legendary', isIdentified: true, affixes: [{ id: 'technique', param: 'crush', value: 50 }] };
  rows.push(['mace with a retired Skull Crack 50 line (passive), plain swing, neutral', avg(r => one(plainHero, foeOf(true, false), { rolls: r, weapon: crushMace }))]);
  rows.push(['plain swing, unaware + behind + Backstabbing 200, no path (the largest online hit)', worst]);
  rows.push(['  the same with an old save naming the Cutthroat path (retired: equals the row above)', cutWorst]);
  // Loot and mastery carry their fractions between blows of one weapon, so two runs differ only by that carry.
  const near = (a, b) => Math.abs(a - b) <= 0.002 * b;
  const moved = !near(cutNeutral.press, ref.press) || !near(cutWorst.press, worst.press);
  console.log(`retired martial path: ${moved ? 'STILL MOVES THE HIT' : 'no effect (a Cutthroat save hits as no path, neutral and unaware)'}`);
  if (moved) process.exitCode = 1;
  console.log(`ONLINE (?online): mean damage per press and per landed press, ${N} seeded draws, multiples of the first row`);
  for (const [l, m] of rows) console.log(`${l.padEnd(86)} ${m.press.toFixed(1).padStart(8)}  x${(m.press / ref.press).toFixed(2)}   per hit ${m.hit.toFixed(1).padStart(7)}  x${(m.hit / ref.hit).toFixed(2)}   vs StrikeDown x${(m.hit / refDown.hit).toFixed(2)}`);
  // R6.4: abilities run online behind the combatAbilities content switch (mastery past 100 in the reference swing).
  setPlayerDoor(null);
  if (abilitiesEnabled()) abilityChains();
  else console.log('abilities are off online (contentOff.js combatAbilities): no ability rows');
}
