#!/usr/bin/env node
// Cross-validation probe (XV-T1, diagnostic only): runs the production code behind each spec-A claim about
// benchmarks.mjs, rangedCore.mjs, magicSpellmaker.mjs and magicSustain.mjs, and prints the numbers the verdicts cite.
// Run: node tools/combatAudit/xvBenchProbe.mjs   (no ARENA2 needed; deterministic)
import { makePlayer, makeWeapon, makeFoe, mulberry32 } from './meleeCore.mjs';
import { isOnlinePage } from '../../src/platform/onlineLane.js';
import { liveStat } from '../../src/characters/statMods.js';
import { newMods } from '../../src/characters/entityMods.js';
import { weaponClimb, weaponPastPct, weaponMasteryPace, blowSkillOf } from '../../src/characters/weaponMastery.js';
import { schoolPotency } from '../../src/magic/spellPower.js';
import { calculateCastCost } from '../../src/magic/spellcost.js';
import { castRate } from '../../src/magic/castSpeed.js';
import { SpellCastAnim, CAST_RECOVER_S, castReleaseS } from '../../src/combat/fpsSpellCasting.js';
import { getBowCooldownTime, CLASSIC_UPDATE_INTERVAL, getMeleeWeaponAnimTime } from '../../src/characters/weaponStates.js';
import { BLOW_TOPS, BLOW_MOST } from '../../src/characters/powerCeiling.js';
import { SKILLS, skillValue } from '../../src/characters/skills.js';
import { WEAPONS } from '../../src/characters/weapons.js';
import { templateByIndex } from '../../src/items/itemTemplates.js';
import { pcaaoModules } from '../../src/combat/pcaao.js';
import { weaponTypeForItem } from '../../src/combat/fpsWeapon.js';
import { createLycanthropyCurse, lycanthropeAdvantages, liveLycanthropy, LYCANTHROPE_SKILLS } from '../../src/afflictions/lycanthropy.js';
import { spellOfSlots } from './magicSpellmaker.mjs';

Math.random = mulberry32(5);
const on = (yes) => { globalThis.location = { search: yes ? '?online' : '' }; };
const out = (k, v) => console.log(`${k.padEnd(58)} ${typeof v === 'number' ? +v.toFixed(4) : JSON.stringify(v)}`);

// --- claim 1: the online lane ------------------------------------------------------------------------------------------
delete globalThis.location;
out('C1 isOnlinePage() with no location', isOnlinePage());
on(true); out('C1 isOnlinePage() with ?online', isOnlinePage());
const optCaster = () => {
  const skills = Array(35).fill(100);
  for (const id of [SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy, SKILLS.Restoration]) skills[id] = 200;
  return { isPlayer: true, _online: true, masterSkills: true, masteredSkills: [SKILLS.Destruction], level: 30, stats: { intelligence: 100, willpower: 100, speed: 100 }, skills, career: {}, activeEffects: [] };
};
const DOT = spellOfSlots([{ type: 1, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 2, magnitudeLevelBase: 99, magnitudeLevelHigh: 100, magnitudePerLevel: 1, durationBase: 1, durationMod: 1, durationPerLevel: 1 } }], 2);
for (const yes of [false, true]) {
  on(yes);
  const c = optCaster();
  out(`C1 [${yes ? 'online' : 'offline lane'}] DOT sp, no cost mods`, calculateCastCost(DOT, c, { portMods: false }).sp);
  out(`C1 [${yes ? 'online' : 'offline lane'}] schoolPotency(opt caster)`, schoolPotency(c));
  const m = pcaaoModules();
  out(`C1 [${yes ? 'online' : 'offline lane'}] pcaao modules`, Object.entries(m).filter(([, v]) => v).map(([k]) => k).join(' '));
}

// --- claim 2: stats past 100 and player.skills -------------------------------------------------------------------------
on(true);
{
  const statsO = { agility: 115, endurance: 115, speed: 115, luck: 100, willpower: 115, intelligence: 115 };
  const p = makePlayer({ str: 115, skill: 140, level: 45, weapon: makeWeapon(WEAPONS.Longsword, 9), statsO, crit: 140 });
  out('C2 extreme makePlayer: live strength (str passed outside statsO)', liveStat(p, 'strength'));
  out('C2 extreme makePlayer: live agility (inside statsO)', liveStat(p, 'agility'));
  out('C2 extreme makePlayer: player.skills', p.skills ?? 'undefined');
  out('C2 weaponClimb(LongBlade) with skills undefined', weaponClimb(p, SKILLS.LongBlade));
  p.skills = Array(35).fill(100); p.skills[SKILLS.LongBlade] = 200; p.masterSkills = true; p.masteredSkills = [SKILLS.LongBlade];
  out('C2 weaponClimb(LongBlade) with raw 200 mastered', weaponClimb(p, SKILLS.LongBlade));
  const c = { isPlayer: true, stats: { intelligence: 115, willpower: 115, speed: 115 }, activeEffects: [] };
  out('C2 extreme caster(): live intelligence without _mods', liveStat(c, 'intelligence'));
  c._mods = newMods(); c._mods.statMax.intelligence = 15;
  out('C2 extreme caster(): live intelligence with statMax 15', liveStat(c, 'intelligence'));
}

// --- claim 3: cast cadence -------------------------------------------------------------------------------------------
for (const rate of [1, 1.25, 1.7, 2]) {
  const a = new SpellCastAnim();
  const dt = 1 / 60;
  let t = 0, starts = [], releases = [];
  while (t < 30) {
    if (a.tick(dt)) releases.push(t);
    if (!a.isPlayingAnim && !a.releaseHeld && !a.recovering && a.playOneShot(0, null, { rate })) starts.push(t);
    t += dt;
  }
  const period = (starts.at(-1) - starts[0]) / (starts.length - 1);
  out(`C3 rate ${rate}: production period (60 fps) / bench 0.2+0.7/r / 0.7/r`, `${period.toFixed(4)} / ${(0.2 + CAST_RECOVER_S / rate).toFixed(4)} / ${(CAST_RECOVER_S / rate).toFixed(4)}`);
  out(`C3 rate ${rate}: release after click (60 fps) / castReleaseS`, `${(releases[0] - starts[0]).toFixed(4)} / ${castReleaseS(rate).toFixed(4)}`);
}

// --- claim 4: bow cooldown -------------------------------------------------------------------------------------------
for (const spd of [80, 100, 115]) out(`C4 speed ${spd}: getBowCooldownTime + 7 ticks / bench min(100) form`, `${(getBowCooldownTime(spd) + 7 * CLASSIC_UPDATE_INTERVAL).toFixed(4)} / ${((10 * (100 - Math.min(100, spd)) + 800) / 980 + 7 * 0.0625).toFixed(4)}`);

// --- claim 5: mastery per family, and the bench's weapon constants ------------------------------------------------------
out('C5 BLOW_TOPS.mastery / BLOW_MOST', `${BLOW_TOPS.mastery} / ${BLOW_MOST.toFixed(2)}`);
for (const [name, ti] of [['bench CLAYMORE=115', 115], ['Claymore', WEAPONS.Claymore], ['Longsword', WEAPONS.Longsword], ['Dagger', WEAPONS.Dagger], ['Mace', WEAPONS.Mace], ['Dai-katana', WEAPONS.Dai_Katana], ['Long Bow', WEAPONS.Long_Bow]]) {
  const w = makeWeapon(ti, 9);
  const skill = blowSkillOf(w);
  const p = makePlayer({ str: 100, skill: 140, level: 30, weapon: w });
  p.skills = Array(35).fill(100); p.skills[skill] = 200; p.masterSkills = true; p.masteredSkills = [skill];
  const foe = makeFoe('monster_av0', 30);
  foe.health = foe.maxHealth * 0.75; const hi = weaponPastPct(w, p, foe);
  foe.health = foe.maxHealth * 0.25; const lo = weaponPastPct(w, p, foe);
  const pace = weaponMasteryPace({ entity: p, weaponType: weaponTypeForItem(w), usingRightHand: true });
  out(`C5 ${name} (${templateByIndex(ti)?.name}): blow % at 75% / 25% hp, pace %`, `${hi} / ${lo}, ${pace}`);
}

// --- claim 6: werewolf crit ------------------------------------------------------------------------------------------
{
  const p = makePlayer({ str: 100, skill: 100, level: 30, statsO: {}, crit: 100 });
  const bench = skillValue(p, SKILLS.CriticalStrike);
  delete p.skillOverrides;
  p.skills = Array(35).fill(100);
  createLycanthropyCurse(p, 0, { rolls: mulberry32(1) });
  const e = liveLycanthropy(p);
  e.isTransformed = true; lycanthropeAdvantages(e);
  out('C6 bench werewolf CriticalStrike (override, no +30)', bench);
  out('C6 production werewolf CriticalStrike (racialOverride)', skillValue(p, SKILLS.CriticalStrike));
  out('C6 LYCANTHROPE_SKILLS', LYCANTHROPE_SKILLS);
}

// --- rangedCore: RRI swing time of the reference Longsword ---------------------------------------------------------------
{
  const p = makePlayer({ str: 70, skill: 100, level: 30, weapon: makeWeapon(WEAPONS.Longsword, 3) });
  const ctx = { entity: p, weaponType: weaponTypeForItem(p.items[0]), usingRightHand: true };
  for (const spd of [60, 80, 100]) out(`RNG Longsword 5-frame swing at SPD ${spd}: classic (no ctx) / RRI (ctx)`, `${(5 * getMeleeWeaponAnimTime(spd)).toFixed(4)} / ${(5 * getMeleeWeaponAnimTime(spd, ctx)).toFixed(4)}`);
}
