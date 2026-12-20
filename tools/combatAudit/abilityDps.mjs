// ABL audit: damage per second and per fatigue of every weapon ability against a plain swing of the same weapon,
// and the best sustained rotation (abilities + swings filling gaps) over 5 s, 15 s and 60 s, at ranks 25/50/75/100/130.
// Timings and per-beat multipliers come from the PRODUCTION rig (ablRig.mjs drives rig.js + PlayerWeapon); rolled
// hit damage comes from the PRODUCTION calculateAttackDamage (PCAAO installed with its defaults, the melee rework and
// swing law loaded). The final hit is round(rolled * mult) as previewHits.js previewDamage does with no bonus.
// Neutral target: aware, facing the player, full health, no wind-up (so counter/rear/unaware/low-health = 0).
// Seeded: rolled damage is drawn from 4000 production samples per (strike, armorPierce, toHit) key; 1000 fights per cell.
// Math.random is swapped for a seeded mulberry32 while production code runs (any reader left), so two runs
// write byte-identical CSVs. The saber's flow stack (meleeRework.js flowBlow) is wall-clock keyed: samples are drawn
// within milliseconds, so they sit at the full 1.25x sustained-flow value.
// Writes docs/archive/combat-audit/data/ability_dps.csv and docs/archive/combat-audit/data/rotation_dps.csv.
// Run: node tools/combatAudit/abilityDps.mjs [--iter=1000]
import fs from 'node:fs';
import { makeHero, makeWeapon, timeAbility, swingPeriod, mulberry } from './ablRig.mjs';

const { ABILITIES } = await import('../../src/combat/abilities/registry.js');
const { milestoneDelivery } = await import('../../src/combat/abilities/milestones.js');
const { combinationDelivery } = await import('../../src/combat/abilities/combinations.js');
const { racialDelivery } = await import('../../src/combat/abilities/racialProfiles.js');
const { budgetedDelivery } = await import('../../src/combat/abilities/damage.js');
const { raceByKey } = await import('../../src/characters/races.js');
const { CAPSTONE_RECOVERY_MS } = await import('../../src/combat/abilities/engine.js');
const { calculateAttackDamage, registerFormulaOverride } = await import('../../src/combat/formulas.js');
const { playerAttackOptions, ABILITY_SWING } = await import('../../src/combat/playerWeapon.js');
const { FATIGUE_MULTIPLIER, maxFatigue } = await import('../../src/characters/statMods.js');
const { SWING_FATIGUE_COST } = await import('../../src/combat/hostCombat.js');
const { ARROW_TEMPLATE } = await import('../../src/items/inventory.js');
const { buildAt } = await import('../heroMeasure.mjs');

// PCAAO, RRI and RR are installed by ablRig.mjs in the game's boot order (a second installPcaao would replace RR's
// archery hooks with PCAAO's).
registerFormulaOverride('damageEquipment', () => false);
// Any other Math.random reached by production code (rig timing, resolveHit in the rig) draws from a seeded source too;
// the sampler below swaps in its own stream around calculateAttackDamage. Restored at the end of the run.
const realRandom = Math.random;
Math.random = mulberry(2024);

// --no-fatigue-limit drops the engine refusal at low fatigue (rig.js deliveryFor: spend + 8 per beat + 1). Fatigue regen is not modelled.
const LIMIT_FATIGUE = !process.argv.includes('--no-fatigue-limit');
const ITER = Number(process.argv.find(a => a.startsWith('--iter='))?.slice(7) ?? 1000);
const RANKS = [25, 50, 75, 100, 130];
const WINDOWS = [5, 15, 60];
const OUT = 'docs/archive/combat-audit/data';

function heroAt(rank) {
  const level = { 25: 1, 50: 12, 75: 20, 100: 30, 130: 30 }[rank];
  const b = buildAt(level);
  const stats = rank >= 100 ? {} : { strength: b.STR, intelligence: b.STR, agility: b.AGI, endurance: b.END, speed: b.SPD, luck: b.LUC, willpower: b.WIL };
  const hero = makeHero({ rank, stats, level });
  hero.masterSkills = rank > 100;
  hero.masteredSkills = rank > 100 ? [...Array(35).keys()] : [];
  hero.items = [{ group: 'Weapons', templateIndex: ARROW_TEMPLATE, stackCount: 9999, name: 'Arrows' }];
  return { hero, material: rank >= 100 ? 9 : b.wmat, level };
}
const targetAt = (level) => ({ level, health: 1e9, maxHealth: 1e9, stats: { strength: 60, intelligence: 50, willpower: 60, agility: 55, endurance: 60, personality: 50, speed: 50, luck: 50 },
  skills: Array(35).fill(Math.min(60, 10 + level * 1.5)), armorValues: Array(7).fill(60), career: {}, items: [], activeEffects: [] });

// Draws rolled damage from production samples, keyed by what changes the roll.
function sampler(hero, target, weapon) {
  const cache = new Map();
  const base = mulberry(99);
  return (strike, armorPierce = 0, toHit = 0) => {
    const key = `${strike}|${armorPierce ?? 0}|${toHit ?? 0}`;
    let list = cache.get(key);
    if (!list) {
      list = new Float64Array(4000);
      for (let i = 0; i < list.length; i++) {
        const strikeNow = strike === 'click' ? ['StrikeUp', 'StrikeLeft', 'StrikeRight', 'StrikeDownLeft', 'StrikeDown', 'StrikeDownRight'][Math.floor(base() * 6)] : strike;
        const opts = playerAttackOptions(weapon, strikeNow, 0, base);
        opts.toHitMod += toHit ?? 0;
        // The flail whip now draws from the attack's own rolls (MEL-17); Math.random stays seeded for any other reader.
        const prevRandom = Math.random;
        Math.random = base;
        try {
          list[i] = calculateAttackDamage(hero, target, { ...opts, armorPierce: armorPierce || undefined, dfRand: () => Math.floor(base() * 32768) });
        } finally {
          Math.random = prevRandom;
        }
      }
      cache.set(key, list);
    }
    return (rolls) => list[Math.floor(rolls() * list.length)];
  };
}

const styles = Map.groupBy(ABILITIES.filter(a => a.category === 'weapon'), a => a.id.split('.')[1]);
const abilityRows = [], rotationRows = [];
const RANGED_SKILL = ABILITIES.find(a => a.id === 'weapon.long-bow.power-draw').skills[0];
// A racial ability's fatigue is per weapon in hand, as rig.js deliveryFor sets it (M17).
const deliveryOf = (id, weapon) => milestoneDelivery(id) ?? combinationDelivery(id, weapon) ?? budgetedDelivery(id, racialDelivery(id), weapon ?? null);

// Times every ability of `pool` through the production rig and returns the actions with their sampled beats. A melee
// ability strike swings with neutral mods (playerWeapon.js ABILITY_SWING, ABL-09); an ability arrow is a StrikeDown shaft.
function timeActions({ hero, weapon, pool, draw, ranged, rank, style }) {
  const actions = [];
  for (const { a, d } of pool) {
    const adv = d.advance || d.stages?.[0]?.advance;
    const t = timeAbility(a.id, { hero, weapon, foeDist: adv ? 3.2 : ranged ? 12 : 1.8 });
    if (!t.ok || t.lockS == null) { abilityRows.push({ rank, style, id: a.id, note: 'not timed: ' + (t.why ?? 'no lock') }); continue; }
    const perTarget = d.rain?.perTarget ?? Infinity;
    const beats = [
      ...t.hits.map(h => ({ at: h.at, mult: h.blow.mult ?? 1, strike: ABILITY_SWING, ap: h.blow.armorPierce, toHit: h.blow.toHit })),
      ...t.shots.slice(0, perTarget).map(s => ({ at: s.at, mult: s.technique?.mult ?? 1, strike: 'StrikeDown', ap: s.technique?.armorPierce, toHit: 0 })),
    ];
    const lastHit = Math.max(...beats.map(b => b.at));
    actions.push({ id: a.id, rank: a.rank, capstone: !!d.capstone && a.rank === 100, cooldown: d.cooldownMs / 1000,
      lock: t.lockS, chain: Math.min(t.lockS, t.readyS), lastHit, beats: beats.map(b => ({ ...b, roll: draw(b.strike, b.ap, b.toHit) })),
      multSum: beats.reduce((s, b) => s + b.mult, 0) });
  }
  // Fatigue per use, from the delivery the rig used (every non-capstone already divided by 3: damage.js tunedDelivery).
  for (const x of actions) x.fatigue = deliveryOf(x.id, weapon).spend * FATIGUE_MULTIPLIER + SWING_FATIGUE_COST * x.beats.length;
  return actions;
}
// Expected damage of one use and of one swing (mean of 2000 seeded draws).
const mean = (fn, n = 2000) => { const r = mulberry(5); let s = 0; for (let i = 0; i < n; i++) s += fn(r); return s / n; };
const hit = (b, r) => { const rolled = b.roll(r); return rolled > 0 ? Math.max(1, Math.round(rolled * b.mult)) : rolled; };
function pushRows({ actions, rank, style, swingMean, period }) {
  for (const x of actions) {
    x.mean = mean(r => x.beats.reduce((s, b) => s + hit(b, r), 0));
    x.value = x.mean / x.lock;
    abilityRows.push({ rank, style, id: x.id, unlockRank: x.rank, capstone: x.capstone, multSum: +x.multSum.toFixed(2), beatsOnTarget: x.beats.length,
      lockS: +x.lock.toFixed(3), lastHitS: +x.lastHit.toFixed(3), chainReadyS: +x.chain.toFixed(3), cooldownS: x.cooldown, fatiguePerUse: x.fatigue,
      dmgPerUse: +x.mean.toFixed(1), swingDmg: +swingMean.toFixed(1), swingPeriodS: +period.toFixed(3),
      useDps: +(x.mean / x.lock).toFixed(1), swingDps: +(swingMean / period).toFixed(1), useDpsVsSwing: +((x.mean / x.lock) / (swingMean / period)).toFixed(2),
      dmgPerFatigue: +(x.mean / x.fatigue).toFixed(3), swingDmgPerFatigue: +(swingMean / SWING_FATIGUE_COST).toFixed(3),
      gainPerUseOverSwings: +(x.mean - swingMean * x.lock / period).toFixed(1),
      sustainedGainDps: +((x.mean - swingMean * x.lock / period) / Math.max(x.cooldown, x.lock)).toFixed(2) });
  }
}

for (const rank of RANKS) {
  const { hero, material, level } = heroAt(rank);
  for (const [style, ladder] of styles) {
    const template = ladder[0].templates[0];
    const weapon = makeWeapon(template, material);
    const target = targetAt(level);
    const draw = sampler(hero, target, weapon);
    const plain = draw('click');
    const period = swingPeriod({ hero, weapon });
    const ranged = ladder[0].skills.includes(RANGED_SKILL);
    // Abilities this hero can use with this weapon: its ladder and the melee combinations that list the template.
    const pool = [
      ...ladder.filter(a => a.rank <= rank).map(a => ({ a, d: milestoneDelivery(a.id) })),
      ...ABILITIES.filter(a => a.category === 'combination' && a.rank <= rank && a.templates.includes(template))
        .map(a => ({ a, d: combinationDelivery(a.id, weapon) })).filter(x => x.d && !x.d.requiresLink),
    ].filter(x => x.d && x.d.kind !== 'self');
    const actions = timeActions({ hero, weapon, pool, draw, ranged, rank, style });
    const swingMean = mean(r => plain(r));
    pushRows({ actions, rank, style, swingMean, period });
    // Rotation: at each free moment use the ready ability with the best damage per locked second if it beats a swing.
    const maxFat = maxFatigue(hero);
    // An ability press waits out the previous ability's recovery (ABL-04, R6.1), so a use holds the player for its lock.
    function fight(seed, set) {
      const r = mulberry(seed);
      const ready = new Map();
      let capReady = 0, t = 0, fat = 0;
      const dmg = WINDOWS.map(() => 0);
      const add = (at, n) => WINDOWS.forEach((w, i) => { if (at <= w) dmg[i] += n; });
      const swingValue = swingMean / period;
      while (t < 60) {
        const pick = set.filter(x => (ready.get(x.id) ?? 0) <= t + 1e-9 && (!x.capstone || capReady <= t + 1e-9) && x.value > swingValue
          && (!LIMIT_FATIGUE || maxFat - fat >= x.fatigue + 1))
          .sort((a, b) => b.value - a.value)[0];
        if (!pick) { add(t + period * 0.4, plain(r)); fat += SWING_FATIGUE_COST; t += period; continue; }
        ready.set(pick.id, t + pick.cooldown);
        if (pick.capstone) capReady = t + CAPSTONE_RECOVERY_MS / 1000;
        for (const b of pick.beats) add(t + b.at, hit(b, r));
        fat += pick.fatigue;
        t += pick.lock;
      }
      return { dmg, fat };
    }
    const sets = {
      swing: [],
      ladder: actions.filter(x => !x.id.startsWith('combination.')),
      ladderNoCap: actions.filter(x => !x.id.startsWith('combination.') && !x.capstone),
      capOnly: actions.filter(x => x.capstone && !x.id.startsWith('combination.')),
      all: actions,
    };
    for (const [name, set] of Object.entries(sets)) {
      const tot = WINDOWS.map(() => 0); let fat = 0;
      for (let s = 0; s < ITER; s++) { const f = fight(1000 + s, set); f.dmg.forEach((v, i) => { tot[i] += v; }); fat += f.fat; }
      const row = { rank, style, policy: name, abilities: set.map(x => x.id.split('.').at(-1)).join(' ') };
      WINDOWS.forEach((w, i) => { row[`dps${w}s`] = +(tot[i] / ITER / w).toFixed(3); });
      row.fatigue60s = Math.round(fat / ITER);
      row.maxFatigue = maxFatigue(hero);
      row.dmgPerFatigue60s = +(tot[2] / fat).toFixed(3);
      rotationRows.push(row);
    }
    const swingRow = rotationRows.find(r => r.rank === rank && r.style === style && r.policy === 'swing');
    for (const r of rotationRows.filter(x => x.rank === rank && x.style === style)) WINDOWS.forEach(w => { r[`vsSwing${w}s`] = +(r[`dps${w}s`] / swingRow[`dps${w}s`]).toFixed(2); });
    process.stderr.write(`rank ${rank} ${style} done\n`);
  }
  // Racial abilities (every hero rank since M19, not in the rotations): each on every weapon style it fits, with a
  // hero of its own race, against that hero's plain swing with the same weapon.
  for (const a of ABILITIES.filter(x => x.category === 'racial')) {
    const d = racialDelivery(a.id);
    if (!d || d.kind === 'self') continue;
    const { hero: own } = heroAt(rank);
    own.race = a.race;
    own.raceId = raceByKey(a.race)?.id ?? own.raceId;
    for (const [style, ladder] of styles) {
      const ranged = ladder[0].skills.includes(RANGED_SKILL);
      if ((d.equipment === 'ranged') !== ranged) continue;
      const weapon = makeWeapon(ladder[0].templates[0], material);
      const draw = sampler(own, targetAt(level), weapon);
      const plain = draw('click');
      const actions = timeActions({ hero: own, weapon, pool: [{ a, d }], draw, ranged, rank, style });
      pushRows({ actions, rank, style, swingMean: mean(r => plain(r)), period: swingPeriod({ hero: own, weapon }) });
    }
    process.stderr.write(`rank ${rank} ${a.id} done\n`);
  }
}

const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const writeCsv = (file, rows) => {
  const cols = [...new Set(rows.flatMap(Object.keys))];
  fs.writeFileSync(file, [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n') + '\n');
};
Math.random = realRandom;
writeCsv(`${OUT}/ability_dps.csv`, abilityRows);
writeCsv(`${OUT}/rotation_dps.csv`, rotationRows);
console.log(`ability_dps.csv ${abilityRows.length} rows, rotation_dps.csv ${rotationRows.length} rows, ${ITER} fights per cell`);
