#!/usr/bin/env node
// Combat audit (STA): the buff / status / modifier catalogue and the stacking matrix, written from production constants
// where a module exports them (so the numbers follow the code). Diagnostic only.
// Run: node tools/combatAudit/staBuffs.mjs  -> docs/combat-audit/data/buffs.csv, docs/combat-audit/data/stacking_matrix.csv
import { writeFileSync, mkdirSync } from 'node:fs';
import { isMain } from '../lib/isMain.mjs';
import { GUARD_TOPS, GUARD_LEAST, BLOW_TOPS } from '../../src/characters/powerCeiling.js';
import { STAT_DEFS } from '../../src/net/firmament/firmamentLaw.js';
import { LEGENDARY_POWERS, RESIST_CAP } from '../../src/items/lootRarity.js';
import { BOON } from '../../src/systems/survival/needs.js';
import { FESTIVE } from '../../src/net/townSeatLaw.js';
import { FEST_BUFF_AMOUNT, FEST_BUFF_ROUNDS, FEST_BUFF_STAT } from '../../src/net/playerFestivalLaw.js';
import { LYCANTHROPE_STATS } from '../../src/afflictions/lycanthropy.js';
import { beastStatBonus, beastSkillBonus } from '../../src/combat/balance/offence.js';
import { VAMPIRE_STAT_MOD } from '../../src/afflictions/vampirism.js';
import { BLIGHT_FOE_MULT, CORRUPT_FOE_MULT } from '../../src/world/wild/cromwark.js';
import { SHIELD_BLOCK } from '../../src/combat/meleeRework.js';
import { REGENERATE_AMOUNT, REGENERATE_PER_ROUNDS } from '../../src/characters/passiveSpecials.js';
import { RENOWN_HP_PER_LEVEL, RENOWN_MP_PER_LEVEL } from '../../src/net/renown.js';
import { honorSkillMultiplier } from '../../src/party/honorLaw.js';
import { PARTY_MAX } from '../../src/net/wire.js';
import { SKILL_MILESTONES, OVERCAP_POINT_WEIGHT } from '../../src/characters/skillSoftcap.js';
import { REGEN_HELD_SHARE } from '../../src/worldEvents/courtRules.js';

const S = (o) => o;
const P = LEGENDARY_POWERS;
const fd = (k) => `${STAT_DEFS[k].min}..${STAT_DEFS[k].max}`;
// category: the stacking class (see stacking_matrix.csv). persistence: what survives save / death / reload.
export function catalogue() {
  return [
    S({ source: 'Fortify Attribute spell/potion', file: 'src/magic/effects.js:503', magnitude: 'rolled magnitude', duration: 'rolled rounds (5 s each)', category: 'statAdd', stacking: 'same stat + same settingsKey merges; different settingsKey stacks additively', refresh: 'renewRounds: tops up to fresh rounds, never shortens; magnitude NOT upgraded', maxStacks: 'one per distinct spell settings', cap: 'liveStat clamps to 100 + statMax (statMods.js:46)', removal: 'rounds end; Dispel', persistence: 'saved (save.js:211); survives death and reload' }),
    S({ source: 'Ability combatPercent fortify (rally, milestones, volley)', file: 'src/magic/effects.js:505; src/combat/abilities/milestones.js:35-50', magnitude: '+6..+14% of live stat', duration: '1-2 rounds', category: 'statPct', stacking: 'distinct combatPercent VALUES stack (key = combatPercent:N); equal values merge', refresh: 'renewRounds', maxStacks: 'unbounded by rule (one per distinct value)', cap: 'NONE: added after the 100+statMax clamp (statMods.js:48)', removal: 'rounds end', persistence: 'saved; survives death' }),
    S({ source: 'Ability Shield (type 35 combatPercent 12/24/40)', file: 'src/magic/effects.js:665-680', magnitude: '12/24/40% of maxHealth', duration: '1-2 rounds', category: 'shieldPool', stacking: 'one shield incumbent; pool tops up to max(startingShield)', refresh: 'renew + refill to startingShield', maxStacks: 1, cap: 'startingShield', removal: 'pool spent or rounds end', persistence: 'saved; survives death' }),
    S({ source: 'Shield spell (classic type 35)', file: 'src/magic/effects.js:665; src/characters/playerEntity.js:78', magnitude: 'rolled pool', duration: 'rolled rounds', category: 'shieldPool', stacking: 'merges into one incumbent: shieldRemaining += pool, capped at startingShield', refresh: 'renew', maxStacks: 1, cap: 'startingShield (power casts raise it)', removal: 'spent/rounds; spire Shieldweaver soak divides damage', persistence: 'saved; survives death' }),
    S({ source: 'Elemental Resistance spell', file: 'src/magic/effects.js:714-724; src/magic/spellcast.js:44', magnitude: 'chance = chanceBase + chanceMod*floor(L/per)', duration: 'rolled', category: 'resistChance', stacking: 'one per element per cast source; held items each push their own entry and SUM', refresh: 'renew rounds, chance not upgraded', maxStacks: 'one + one per held item', cap: 'none: chance >= 100 resists every effect of that element', removal: 'rounds; unequip', persistence: 'cast entries saved; held entries rebuilt' }),
    S({ source: 'Spell Absorption / Reflection / Resistance', file: 'src/magic/effects.js:682-712', magnitude: 'chance', duration: 'rolled', category: 'wardChance', stacking: 'bestLiveChance: max, not sum', refresh: 'renew; power casts raise chance', maxStacks: 1, cap: 'chance', removal: 'rounds', persistence: 'saved' }),
    S({ source: 'Regenerate spell', file: 'src/magic/effects.js:336-343', magnitude: 'rolled HP/round', duration: 'rolled', category: 'regen', stacking: 'one incumbent (renewActing)', refresh: 'renew', maxStacks: 1, cap: `regenShare x${REGEN_HELD_SHARE} in made levels`, removal: 'rounds', persistence: 'saved; survives death' }),
    S({ source: 'Disease / poison stat damage', file: 'src/characters/statMods.js:23', magnitude: 'statMods', duration: 'until cured', category: 'statAddUnfloored', stacking: 'every entry adds', refresh: '-', maxStacks: 'unbounded', cap: 'no floor: a live 0 kills (killIfAnyLiveStatZero)', removal: 'cure; poisons cleared on respawn (deathRespawn.js:97)', persistence: 'saved; disease survives death' }),
    S({ source: 'Drain / Transfer Attribute', file: 'src/characters/statMods.js:35,51', magnitude: 'magnitude', duration: 'until healed', category: 'statAdd', stacking: 'increaseDrainMagnitude grows one entry', refresh: '-', maxStacks: 1, cap: 'permanent-1 (cannot reach 0 via increase)', removal: 'Heal Attribute; liftZeroedStats on respawn', persistence: 'saved' }),
    S({ source: 'Survival boons (fed/quenched/rested/thriving)', file: 'src/systems/survival/needs.js:34,192', magnitude: JSON.stringify(BOON).replace(/,/g, ';'), duration: 'while the need is met (fed: 6 h meal)', category: 'statAddSurvival', stacking: 'one survival entry sums all boons and penalties', refresh: 'recomputed each tick', maxStacks: 1, cap: 'penalties floored at 5 below min(permanent, live) (needs.js:211, statMods.js:44)', removal: 'need lapses', persistence: 'saved in survival state' }),
    S({ source: 'Survival penalties (starving/exposure/thirst/sleep/stiff/drunk)', file: 'src/systems/survival/needs.js:181-198', magnitude: 'starve -2/day (max -20); sleep -2/-5/-10; stiff -5 SPD/AGI; drunk', duration: 'while state lasts', category: 'statAddSurvival', stacking: 'summed into one entry', refresh: 'tick', maxStacks: 1, cap: 'floor live >= 5', removal: 'eat/drink/sleep', persistence: 'saved; exposure+wet reset on revive' }),
    S({ source: 'Town Festive edict', file: 'src/guilds/seatEdicts.js:11; src/world/siegeWorld.js:82', magnitude: `+${FESTIVE.attributes} every attribute`, duration: `${FESTIVE.gameDays} game day while in town`, category: 'statAddFold', stacking: 'entity fold (sums with other folds)', refresh: 'fold recompute', maxStacks: 1, cap: '100 + statMax', removal: 'leave / edict ends', persistence: 'derived, not saved' }),
    S({ source: 'Festival Cheer (player festival)', file: 'src/systems/festival/playerFestivals.js:81-85', magnitude: `+${FEST_BUFF_AMOUNT} ${FEST_BUFF_STAT}`, duration: `${FEST_BUFF_ROUNDS} rounds (10 min)`, category: 'statAdd', stacking: 'refused while any bundle named Festival Cheer exists', refresh: 'none until it ends', maxStacks: 1, cap: '100+statMax', removal: 'rounds', persistence: 'saved' }),
    S({ source: 'Lycanthropy beast form', file: 'src/afflictions/lycanthropy.js:35-37,167', magnitude: `+${beastStatBonus(1)}..${beastStatBonus(45)} ${LYCANTHROPE_STATS.join('/')}; +${beastSkillBonus(1)}..${beastSkillBonus(45)} skills (by level, R3.3)`, duration: 'while transformed', category: 'racialOverride', stacking: 'one curse entry', refresh: 'rewritten each round', maxStacks: 1, cap: 'stats 100+statMax; skills added after effectiveSkill (can exceed 140)', removal: 'revert / cure', persistence: 'permanent flag forced on load' }),
    S({ source: 'Vampirism day/night', file: 'src/afflictions/vampirism.js:24', magnitude: `+${VAMPIRE_STAT_MOD} night/indoors, -${VAMPIRE_STAT_MOD} sun, 0 hooded`, duration: 'while cursed', category: 'racialOverride', stacking: 'one entry', refresh: 'per round', maxStacks: 1, cap: 'penalty floored at live 1 (statMods.js:42)', removal: 'cure', persistence: 'permanent' }),
    S({ source: 'Firmament stars (combat ring, online)', file: 'src/characters/firmamentPowers.js:53-143; src/net/firmament/firmamentLaw.js:43', magnitude: `attr ${fd('strength')}, pct.attr 0..15, skill +15, hp ${fd('hp')}, hpPct ${fd('hpPct')}, blowTaken ${fd('blowTaken')}, resist 0..20, evade ${fd('evade')}, hpRegen ${fd('hpRegen')} (per mille/round), killHeal ${fd('killHeal')}%`, duration: 'permanent while online with a sign', category: 'firmament', stacking: 'treeStats caps each key first, then prices', refresh: 'onFirmamentChange', maxStacks: 1, cap: `guard registry firmament ${GUARD_TOPS.firmament}%; blow ${BLOW_TOPS.firmament}%`, removal: 'offline, sigil duel, PvP (withoutFirmament)', persistence: 'server-side tree' }),
    S({ source: 'Renown layer (online)', file: 'src/characters/renownLayer.js:23; src/net/renown.js:63', magnitude: `+${RENOWN_HP_PER_LEVEL} HP, +${RENOWN_MP_PER_LEVEL} MP per Renown above 1 (max 50)`, duration: 'online', category: 'vitalAdd', stacking: 'adds with evenHp floor and firmament hp/mp', refresh: 'setRenownLayer keeps fraction', maxStacks: 1, cap: 'Renown 50 -> +147 HP', removal: 'offline', persistence: 'derived' }),
    S({ source: 'Even-HP floor (online)', file: 'src/characters/levelEven.js:9', magnitude: '25 + h + (L-1)*max(1, avg roll + END mod) minus stored max', duration: 'online', category: 'vitalAdd', stacking: 'added to renown layer', refresh: 'level/END change', maxStacks: 1, cap: '>= 0', removal: 'offline', persistence: 'never saved' }),
    S({ source: 'Loot affix resist lines', file: 'src/items/lootRarity.js:1639-1644', magnitude: 'magic 10-20, rare 20-35, legendary 35-50 per line', duration: 'worn', category: 'resistSave', stacking: 'sum across rolled pieces', refresh: '-', maxStacks: '-', cap: `rolled lines ${RESIST_CAP} per element; aetheric/innate lines uncapped`, removal: 'unequip', persistence: 'item' }),
    S({ source: 'Sigil set resist tiers', file: 'src/items/sigilSetPowers.js:95-114', magnitude: 'Ruhn fire 15-45, Coilscale frost 10-30, Numidium magic/shock 4-10, Panoply all 5-15, Wyrd magic 5-15, Starspun poison 10-30, Eltheric shock 10-30', duration: 'worn set', category: 'resistSave', stacking: 'sums with every other resist fold', refresh: '-', maxStacks: '-', cap: 'none (outside RESIST_CAP)', removal: 'unequip', persistence: 'item' }),
    S({ source: 'Spire Spellbane vestige', file: 'src/systems/eliteGates/spireVestiges.js:75-80', magnitude: 'all elements v', duration: 'spire run', category: 'resistSave', stacking: 'sums', refresh: '-', maxStacks: 1, cap: 'none', removal: 'leave spire', persistence: 'run' }),
    S({ source: 'Racial resist flags (Breton magic, Nord frost) / career tolerance', file: 'src/magic/spellcast.js:57-88', magnitude: 'race +30 / career Resistant +25, Immune +50, LowTol -25, CritWeak -50', duration: 'permanent', category: 'resistSave', stacking: 'sum before the >=100 immunity test', refresh: '-', maxStacks: '-', cap: '>=100 before Willpower = IMMUNE; else 5..95 clamp', removal: '-', persistence: 'character' }),
    S({ source: 'Legendary Unyielding (titanheart)', file: 'src/items/lootPowers.js:274', magnitude: `no hit above ${P.titanheart.most}% maxHealth`, duration: 'worn', category: 'hitCap', stacking: 'applies after percentage guards', refresh: '-', maxStacks: 1, cap: 'outside GUARD_LEAST', removal: 'unequip', persistence: 'item' }),
    S({ source: 'Legendary Bulwark / Sentinel Hold the Line', file: 'src/items/lootPowers.js:270; src/items/sentinelShop.js:39', magnitude: `-${P['wall-of-daggerfall'].less} / -6 flat per blow (min 1)`, duration: 'worn', category: 'flatReduce', stacking: 'first bulwark power only (powers.find)', refresh: '-', maxStacks: 1, cap: 'min 1', removal: 'unequip', persistence: 'item' }),
    S({ source: 'Legendary Hex / Bedrock / Last Stand', file: 'src/items/lootPowers.js:266-273', magnitude: `hex ${P['witch-sisters-ring'].less}% (8 s), bedrock ${P['mountains-root'].less}%x${P['mountains-root'].max}, last stand ${P['the-warden'].less}% below ${P['the-warden'].below}%`, duration: 'conditional', category: 'guardLoot', stacking: 'multiplicative inside guardRoom(loot)', refresh: '-', maxStacks: '-', cap: `loot ${GUARD_TOPS.loot}%`, removal: '-', persistence: 'item' }),
    S({ source: 'Evasions (Raven, Firmament evade, Bladedancer, Seer, Shadowdancer)', file: 'src/items/lootPowers.js:262; src/characters/firmamentPowers.js:112; martialPowers.js:158; arcanePowers.js:111', magnitude: `raven ${P['ravens-wings'].chance}%, firmament <=10%, bladedancer 1/10, seer 1/8, phantom 1/3 (6 s)`, duration: 'passive', category: 'evade', stacking: 'independent rolls: multiply survive chances', refresh: '-', maxStacks: '-', cap: 'none (outside GUARD_LEAST)', removal: '-', persistence: '-' }),
    S({ source: 'Death saves (Divine Grace, Unbroken, Hour Turns, Stendarr, one-shot guard)', file: 'src/characters/playerEntity.js:202-224; lootPowers.js:286; sigilSetPowers.js:332; guildServices.js:217', magnitude: `grace heal ${P['amulet-of-the-nine'].heal}% (${P['amulet-of-the-nine'].recover} s); unbroken half dmg 4-8 s (150-300 s); Stendarr rank/50 -> 10% HP; full-HP blow -> 1 HP`, duration: 'cooldowns', category: 'deathSave', stacking: 'one save per lethal blow, first registry that answers', refresh: 'performance.now cooldowns', maxStacks: '-', cap: '-', removal: '-', persistence: 'cooldowns NOT saved: reset by page reload' }),
    S({ source: 'Regen sources (career regen, Hist-Sap, Firmament hpRegen, Steadfast, Grit, RegensHealth item)', file: 'passiveSpecials.js:43; lootPowers.js:388; firmamentPowers.js:132; arcanePowers.js:145; martialPowers.js:181; enchantments.js:261', magnitude: `career ${REGENERATE_AMOUNT} HP/${REGENERATE_PER_ROUNDS} rounds; hist ${P['mark-of-the-hist'].pct}%/${P['mark-of-the-hist'].low}% per round; firmament 0.1-1%/round; steadfast 1%; grit 1%; item 1 HP/4 rounds`, duration: 'passive', category: 'regen', stacking: 'all add (separate sources)', refresh: 'per magic round (5 s)', maxStacks: '-', cap: `regenShare x${REGEN_HELD_SHARE} in made levels only`, removal: '-', persistence: '-' }),
    S({ source: 'Shield block share (melee rework)', file: 'src/combat/meleeRework.js:83,145', magnitude: JSON.stringify(SHIELD_BLOCK).replace(/,/g, ';') + ' % (staff 10)', duration: 'shield held', category: 'blowTaken', stacking: 'multiplies in blowTaken (outside guard ceiling)', refresh: '-', maxStacks: 1, cap: 'none', removal: '-', persistence: '-' }),
    S({ source: 'Racial guard traits', file: 'src/combat/abilities/racialIdentity.js:55', magnitude: '15% (conditional: wounded/concealed/running/amphibious)', duration: 'conditional', category: 'racialGuard', stacking: 'multiplies after blowTaken', refresh: '-', maxStacks: 1, cap: 'none', removal: '-', persistence: '-' }),
    S({ source: 'Blight / corruption (Cromwark)', file: 'src/world/wild/cromwark.js:56; src/combat/formulas.js:394; src/magic/effects.js:306', magnitude: `foe damage x${BLIGHT_FOE_MULT} blight, x${CORRUPT_FOE_MULT} corrupt (multiply)`, duration: 'while in zone', category: 'foeDamage', stacking: 'multiplies, before player guards', refresh: 'probe every BLIGHT_PROBE_MS', maxStacks: '-', cap: 'none', removal: 'leave', persistence: '-' }),
    S({ source: 'Party Honor skill XP', file: 'src/party/honorLaw.js:7; src/characters/skills.js:103', magnitude: `x${honorSkillMultiplier(1)} per nearby teammate, x${honorSkillMultiplier(PARTY_MAX - 1)} at ${PARTY_MAX}`, duration: 'while near (30 m)', category: 'progression', stacking: 'linear in teammates', refresh: 'hub status', maxStacks: PARTY_MAX - 1, cap: 'none', removal: '-', persistence: '-' }),
    S({ source: 'Skill overcap milestones', file: 'src/characters/skillSoftcap.js:16-43', magnitude: SKILL_MILESTONES.map((m) => `${m.at}:+${m.bonus}`).join(' '), duration: 'permanent', category: 'skill', stacking: `effective = 100 + (raw-100)*${OVERCAP_POINT_WEIGHT} + milestones`, refresh: '-', maxStacks: '-', cap: 'effective 140 at raw 200', removal: '-', persistence: 'character' }),
  ];
}

export const STACKING = [
  ['statAdd', 'add', 'liveStat ordinary clamp 0..100+statMax', 'fortify spells, drains, artifact, folds (loot/sets/firmament/festive)'],
  ['statPct', 'multiply ordinary stat once (sum of pcts)', 'NONE (after the clamp)', 'ability combatPercent'],
  ['statAddSurvival', 'add', 'penalty floored at live 5', 'survival'],
  ['statAddUnfloored', 'add', 'none (can kill)', 'disease, poison'],
  ['racialOverride', 'add (+) / curse (-) floored at live 1', '100+statMax', 'lycanthropy, vampirism'],
  ['resistSave', 'add to saving throw before the immunity test', '>=100 -> IMMUNE, else clamp 5..95', 'race, career, biography, loot, sets, firmament, spire'],
  ['resistChance', 'add (sum of entries)', 'roll < chance -> resisted', 'Elemental Resistance spells/items'],
  ['wardChance', 'max', 'chance', 'absorb/reflect/spell resistance'],
  ['guardLoot/guardSets/firmament/martial/arcane', 'multiply inside one guard ceiling', `each registry at GUARD_TOPS; product >= GUARD_LEAST ${(GUARD_LEAST * 100).toFixed(2)}%`, 'playerDamageMods'],
  ['blowTaken', 'multiply (registry product)', 'none; result min 1', 'shield-block, tactics tells, revenant'],
  ['racialGuard', 'multiply', 'none; min 1', 'racial traits'],
  ['flatReduce', 'subtract after percentage guards', 'min 1', 'Bulwark'],
  ['hitCap', 'min(d, % of maxHealth)', 'none', 'Unyielding'],
  ['evade', 'independent rolls before any reduction', 'none', 'Raven, firmament, martial, arcane'],
  ['shieldPool', 'absorbs after guards, before health', 'one pool', 'Shield spell, ability shields, Iron Hide ward, Reprieve'],
  ['deathSave', 'first responder wins', 'cooldowns', 'one-shot guard, Grace, Unbroken, Hour Turns, Stendarr'],
  ['foeDamage', 'multiply before player guards', 'none', 'blight, corruption, damageScale'],
  ['regen', 'add', 'regenShare in made levels', 'all regen sources'],
];

const csv = (rows) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, "'")}"`).join(',')).join('\n') + '\n';
if (isMain(import.meta.url)) {
  const list = catalogue();
  const keys = Object.keys(list[0]);
  mkdirSync('docs/combat-audit/data', { recursive: true });
  writeFileSync('docs/combat-audit/data/buffs.csv', csv([keys, ...list.map((r) => keys.map((k) => r[k]))]));
  writeFileSync('docs/combat-audit/data/stacking_matrix.csv', csv([['category', 'combines', 'cap', 'sources'], ...STACKING]));
  console.log(`wrote buffs.csv (${list.length} rows) and stacking_matrix.csv (${STACKING.length} rows)`);
}
