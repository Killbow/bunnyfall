// Matched combat: a level-matched hero fights a boss-sized dummy with the best Fireball-style spell, with plain swings,
// with its weapon ladder, its capstone alone and a mixed rotation (and the linked ranged-then-melee combinations), under
// the classic and the PCAAO core. Prints one JSON line per (core, weapon style).
//
// Ability numbers are the production ones (fix plan R6.1, ABL-14): every ability is timed once through the PRODUCTION
// rig (tools/combatAudit/ablRig.mjs timeAbility: wind-up and recovery at 0.75, the measured beat tempo, flights, the
// recovery that a second press must now wait out) and each beat lands at its measured time with its measured multiplier
// (damage.js floor and budget scale, capstone power as 1 + power / 100). Plain swings come every measured swing period
// (ablRig swingPeriod); the cadence below paces only the caster. A linked follow-up, which the rig cannot time without a
// marked foe, uses its delivery through the same functions (meleeBeatMult, capstonePower, the rig's 0.75 factors).
// Before R6.1 this tool added capstonePower as a flat damage bonus and timed abilities from their raw profiles.
//
// Run: node tools/matchedCombat.mjs [SPELLS.STD] [--rank=25|50|75|100|130] [--cadences]
//      (SPELLS.STD defaults to $ARENA2_PATH/SPELLS.STD, else ../bunnyfall-data/ARENA2/SPELLS.STD)
import fs from 'node:fs';
import path from 'node:path';
// ablRig installs the game's combat mods in boot order (PCAAO, RRI, RR, heavy gear, crossbow loot) and sets ?abilities.
import { makeWeapon, swingPeriod, timeAbility } from './combatAudit/ablRig.mjs';
import { combinationDelivery } from '../src/combat/abilities/combinations.js';
import { CAPSTONE_RECOVERY_MS } from '../src/combat/abilities/engine.js';
import { equipDelayFor } from '../src/characters/equip.js';
import { readSpellsStd } from '../src/formats/spellsStd.js';
import { calculateCastCost } from '../src/magic/spellcost.js';
import { applySpell, isDamageHealth } from '../src/magic/effects.js';
import { ABILITY_SWING, playerAttackOptions } from '../src/combat/playerWeapon.js';
import { calculateAttackDamage, registerFormulaOverride } from '../src/combat/formulas.js';
import { ABILITIES } from '../src/combat/abilities/registry.js';
import { milestoneDelivery } from '../src/combat/abilities/milestones.js';
import { capstonePower } from '../src/combat/abilities/capstones.js';
import { meleeBeatMult } from '../src/combat/abilities/damage.js';
import { previewDamage } from '../src/combat/abilities/previewHits.js';
import { SKILLS } from '../src/characters/skills.js';
import { FATIGUE_MULTIPLIER, maxFatigue } from '../src/characters/statMods.js';
import { SWING_FATIGUE_COST } from '../src/combat/hostCombat.js';
import { installPcaao, uninstallPcaao } from '../src/combat/pcaao.js';
import { ARROW_TEMPLATE } from '../src/items/inventory.js';
import { buildAt, mulberry } from './heroMeasure.mjs';

const spellsPath = process.argv.slice(2).find(arg => !arg.startsWith('--'))
  ?? (process.env.ARENA2_PATH ? path.join(process.env.ARENA2_PATH, 'SPELLS.STD') : '../bunnyfall-data/ARENA2/SPELLS.STD');
const book = readSpellsStd(fs.readFileSync(spellsPath));
const sampleCount = 256;
const rank = Number(process.argv.find(arg => arg.startsWith('--rank='))?.slice(7) ?? 100);
const level = {25: 1, 50: 12, 75: 20, 100: 30, 130: 30}[rank];
if (!level) throw Error('Supported ranks are 25, 50, 75, 100 and 130');
const tier = buildAt(level);
const material = rank >= 100 ? 9 : tier.wmat;
const bossHP = Math.round(2000 * tier.hp / buildAt(30).hp);
const stats = { strength: 100, intelligence: 100, willpower: 100, agility: 100, endurance: 100, speed: 100, luck: 75 };
if (rank < 100) Object.assign(stats, { strength: tier.STR, intelligence: tier.STR, agility: tier.AGI, endurance: tier.END, speed: tier.SPD, luck: tier.LUC, willpower: tier.WIL });
const hero = { isPlayer: true, raceId: 1, level, health: 300, maxHealth: 300, reflexes: 2,
  stats, skills: Array(35).fill(rank), career: {}, items: [] };
const styles = Map.groupBy(ABILITIES.filter(a => a.category === 'weapon'), a => a.id.split('.')[1]);
const spells = book.filter(s => s.effects.some(isDamageHealth) && s.effects.every(e => e.type < 0 || isDamageHealth(e)));
const prices = new Map(spells.map(s => [s, calculateCastCost(s, hero).sp]));
const windows = [10000, 30000, 120000];

// One use of an ability as the rig delivers it: beats at their times (ms from the press) with their multipliers, and
// the time until the player can act again.
function timedUse(ability, profile, weapon) {
  const runner = { ...hero, race: 'Breton', fatigue: 1e9, activeEffects: [], stats: { ...stats }, skills: [...hero.skills],
    items: [{ group: 'Weapons', templateIndex: ARROW_TEMPLATE, stackCount: 999, name: 'Arrows' }] };
  const ranged = profile.kind === 'ranged';
  const advance = profile.advance || profile.stages?.[0]?.advance;
  const t = timeAbility(ability.id, { hero: runner, weapon, foeDist: advance ? 3.2 : ranged ? 12 : 1.8 });
  if (!t.ok || t.lockS == null) return null;
  const perTarget = profile.rain?.perTarget ?? Infinity;
  return { lockMs: t.lockS * 1000, beats: [
    ...t.hits.map(h => ({ at: h.at * 1000, mult: h.blow.mult ?? 1, strike: ABILITY_SWING, armorPierce: h.blow.armorPierce })),
    ...t.shots.slice(0, perTarget).map(s => ({ at: s.at * 1000, mult: s.technique?.mult ?? 1, strike: 'StrikeDown', armorPierce: s.technique?.armorPierce })),
  ] };
}

// A linked follow-up (needs a marked foe, so the rig cannot time it alone): the same functions and factors the rig uses.
function linkedUse(ability, profile, weapon, skill) {
  const power = profile.capstone ? 1 + capstonePower(profile.capstone, hero, skill, weapon) / 100 : 1;
  const beats = profile.beats ?? 1;
  const windUp = profile.windUpMs * .75;
  return { lockMs: windUp + profile.activeMs + profile.recoveryMs * .75, beats: Array.from({ length: beats }, (_, i) => ({
    at: windUp + i * profile.activeMs / beats,
    mult: meleeBeatMult(ability, profile.potency, profile.stages?.[i]?.share ?? 1 / beats, 0, weapon, hero) * power,
    strike: ABILITY_SWING, armorPierce: profile.stages?.[i]?.armorPierce ?? profile.armorPierce })) };
}

function encounter(seed) {
  const target = { level, health: bossHP, maxHealth: bossHP, stats: { ...stats, willpower: 60, agility: 55, luck: 50 },
    skills: { [SKILLS.Dodging]: 35 }, armorValues: Array(7).fill(30), career: {}, items: [], activeEffects: [] };
  const rolls = mulberry(seed);
  let total = 0, kill = Infinity;
  const damage = windows.map(() => 0);
  function hit(at, amount) {
    if (!Number.isFinite(amount)) throw Error('Invalid damage');
    total += Math.max(0, amount);
    if (at <= windows.at(-1) && total >= bossHP && !Number.isFinite(kill)) kill = at / 1000;
    windows.forEach((end, i) => { if (at <= end) damage[i] += Math.max(0, amount); });
  }
  return { target, rolls, hit, result: () => ({ damage, kill }) };
}

function caster(seed, spell, interval) {
  const fight = encounter(seed);
  let magicka = stats.intelligence * 3;
  for (let at = interval; at <= 120000 && magicka >= prices.get(spell); at += interval) {
    magicka -= prices.get(spell);
    applySpell(spell, hero.level, fight.target, { hurt: n => fight.hit(at, n) }, fight.rolls, { entity: hero });
  }
  return fight.result();
}

function physical(seed, swingMs, rotation, weapon) {
  const { target, rolls, hit, result } = encounter(seed);
  const ready = new Map();
  let capstoneReady = 0;
  let fatigue = maxFatigue(hero);
  let follow = null;
  const land = (at, weaponUsed, strike, armorPierce, mult, id) => {
    const swing = playerAttackOptions(weaponUsed, strike, 0, rolls);
    const rolled = calculateAttackDamage(hero, target, { ...swing, armorPierce, dfRand: () => Math.floor(rolls() * 32768) });
    const amount = id ? previewDamage({ id, mult }, rolled, { entity: target }, { distance: 2 }) : rolled;
    hit(at, amount);
    return amount;
  };
  for (let at = 0; at < 120000 && fatigue >= SWING_FATIGUE_COST; ) {
    const ability = follow ?? rotation.find(a => {
      const d = a.profile;
      return (a.rank < 100 || capstoneReady <= at) && (ready.get(a.id) ?? 0) <= at && fatigue > d.spend * FATIGUE_MULTIPLIER + (d.beats ?? 1) * SWING_FATIGUE_COST;
    });
    if (!ability) {
      land(at + swingMs * .4, weapon, 'StrikeRight', undefined, 1, null);
      fatigue -= SWING_FATIGUE_COST;
      at += swingMs;
      continue;
    }
    const d = ability.profile;
    const usedWeapon = follow ? follow.weapon : weapon;
    follow = null;
    fatigue -= d.spend * FATIGUE_MULTIPLIER + ability.use.beats.length * SWING_FATIGUE_COST;
    if (ability.rank === 100 && !d.requiresLink) capstoneReady = at + CAPSTONE_RECOVERY_MS;
    ready.set(ability.id, at + d.cooldownMs);
    let landed = false;
    for (const beat of ability.use.beats) landed = land(at + beat.at, usedWeapon, beat.strike, beat.armorPierce, beat.mult, ability.id) > 0 || landed;
    at += ability.use.lockMs;
    if (landed && ability.follow && ability.follow.switchMs + ability.use.lockMs < d.linkMs && fatigue > ability.follow.profile.spend * FATIGUE_MULTIPLIER + ability.follow.profile.beats * SWING_FATIGUE_COST) {
      follow = ability.follow;
      at += follow.switchMs;
    } else if (d.requiresLink) at += ability.switchMs;
  }
  return result();
}

function measure(name, run) {
  const rows = Array.from({ length: sampleCount }, (_, i) => run(13001 + i));
  const times = rows.map(r => r.kill).sort((a,b) => a-b);
  return { name, ttk: times[sampleCount / 2], kills: times.filter(Number.isFinite).length,
    median120: rows.map(r => r.damage[2] / 120).sort((a,b) => a-b)[sampleCount / 2],
    dps: windows.map((ms, j) => +(rows.reduce((sum,r) => sum+r.damage[j],0) / sampleCount / (ms/1000)).toFixed(1)) };
}
const best = rows => rows.sort((a,b) => a.ttk-b.ttk || b.kills-a.kills || b.dps[2]-a.dps[2])[0];
const settings = new Set(['Enabled','armorHitFormulaRedone','fixedStrengthDamageModifier','criticalStrikesIncreaseDamage','conditionBasedEffectiveness','softMaterialRequirements']);
// Timings come from the rig under the game's own install; the cores below only change the rolls.
const uses = new Map();
const useOf = (a, profile, weapon) => {
  const key = `${a.id}|${weapon?.templateIndex ?? 'bare'}`;
  if (!uses.has(key)) uses.set(key, timedUse(a, profile, weapon));
  return uses.get(key);
};
const prepared = new Map();
for (const [style, abilities] of styles) {
  const { templates } = abilities[0];
  const weapon = makeWeapon(templates[0], material);
  const withUse = (a, profile) => { const use = useOf(a, profile, weapon); return use && { ...a, profile, use }; };
  const ladder = abilities.filter(a => a.rank <= rank).map(a => withUse(a, milestoneDelivery(a.id)))
    .filter(a => a && a.profile.kind !== 'self').reverse();
  const combos = ABILITIES.filter(a => a.category === 'combination' && a.rank <= rank && a.templates.includes(templates[0]))
    .map(a => { const profile = combinationDelivery(a.id, weapon); return profile && !profile.requiresLink ? withUse(a, profile) : null; })
    .filter(Boolean).reverse();
  prepared.set(style, { weapon, ladder, combos, swingMs: swingPeriod({ hero: { ...hero, fatigue: 1e9, activeEffects: [] }, weapon }) * 1000 });
}
uninstallPcaao();
for (const cadence of (process.argv.includes('--cadences') ? [800,1100,1400] : [1100])) {
  const candidates = spells.map(s => measure(s.name, seed => caster(seed,s,cadence)));
  const magic = best(candidates);
  const sustainedCaster = candidates.reduce((best,row) => row.median120 > best.median120 ? row : best);
  for (const core of ['Classic','PCAAO']) {
    if (core === 'PCAAO') installPcaao({read:key=>settings.has(key),other:()=>undefined});
    registerFormulaOverride('damageEquipment', () => false);
    for (const [style, abilities] of styles) {
      const { skills } = abilities[0];
      const { weapon, ladder, combos, swingMs } = prepared.get(style);
      const evaluate = (name, rotation) => measure(name, seed => physical(seed, swingMs, rotation, weapon));
      const soloCandidates = [evaluate('ladder', ladder), evaluate('capstone', ladder.slice(0,1)), evaluate('basics', [])];
      const solo = best(soloCandidates);
      const sustainedPhysical = Math.max(...soloCandidates.map(row => row.median120));
      const mixed = best([solo, evaluate('mixed', [...ladder, ...combos].sort((a,b) => b.rank-a.rank).slice(0,10))]);
      const linked = [];
      for (const opener of combos.filter(a => a.profile.linkMs)) {
        const template = opener.templates.find(t => !abilities[0].templates.includes(t) &&
          [...styles.values()].some(rows => rows[0].templates.includes(t) && rows[0].skills[0] !== SKILLS.Archery));
        const followWeapon = template === 'bare' ? null : makeWeapon(template, material);
        const switchMs = (equipDelayFor(weapon) + equipDelayFor(followWeapon)) * 1000 / 980;
        const profile = combinationDelivery(opener.id, followWeapon);
        if (!profile?.requiresLink) throw Error('Missing follow-up for ' + opener.id);
        const skill = template === 'bare' ? SKILLS.HandToHand : opener.skills.find(s => s !== SKILLS.Archery) ?? skills[0];
        const follow = { ...opener, weapon: followWeapon, switchMs, profile, use: linkedUse(opener, profile, followWeapon, skill) };
        linked.push(evaluate(opener.id, [{ ...opener, follow }, ...ladder]));
      }
      console.log(JSON.stringify({ rank, level, bossHP, cadence, core, style, swingMs: Math.round(swingMs), magic, sustainedCaster, sustainedPhysical, solo, mixed, linked }));
    }
    uninstallPcaao();
  }
}
