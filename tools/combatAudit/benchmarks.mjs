#!/usr/bin/env node
// Combat audit (diagnostic only): representative builds x progression tiers, seeded, through production code.
// Every blow is rolled by the game's own calculateAttackDamage (PCAAO + RRI + melee rework installed as the game
// installs them, via meleeCore.mjs); every spell is priced by calculateCastCost and landed by applySpell /
// tickActiveEffects; bosses take blows through the game's per-fighter budget (balance/foes.js bossBudgetTake, R4.4);
// party toughness is partyToughness.
// Layers that need a fully dressed character (item rolls, blow registries) are COMPOSED as multipliers taken from the
// production constants and the EQP ladder (stated per row in LAYERS below): those rows are theoretical, not measured.
// Run: node tools/combatAudit/benchmarks.mjs [--n 100]  -> docs/archive/combat-audit/data/benchmarks.csv + markdown on stdout.
// SPELLS.STD comes from $ARENA2_PATH (default ../bunnyfall-data/ARENA2) through magicCatalogue.mjs.
// Cross-validation 2026-11-30 (work/XV-tools-bench.md): the online tiers run on the online lane (location ?online)
// with raw skills (weapon skill 200 mastered), so production weaponMastery / schoolPotency / online pricing apply per
// weapon family; stats past 100 keep their raised maximum; the cast cadence is fpsSpellCasting's 0.7 s / rate; the bow
// cycle is getBowCooldownTime(live Speed); werewolves get their +30 Critical Strike; the Claymore is template 122
// (it was 115, the Staff).
// Fix plan R3.1 (2026-12-01): the composed layers no longer multiply the finished blow. Each layer is a list of registry
// takes asked of the production blowRoom inside the blow's own frame (a bench blow mod, registered like the game's), so
// they and the production mastery pass the one offence composite (balance/offence.js, x2.0 asymptote) exactly as live
// registries do. layer_mult stays the raw composed product (the ask); layer_eff is what the composite let through,
// with the build's production mastery, measured in a frame. The opener passes `unaware` to the core, whose opening pool
// holds the sneak and the backstab since R1 S3a.8 (the bench used to double after the core as well).
import fs from 'node:fs';
import path from 'node:path';
import { makePlayer, makeWeapon, makeFoe, swingPeriod, mulberry32 } from './meleeCore.mjs';
import { calculateAttackDamage } from '../../src/combat/formulas.js';
import { registerTemplateOverrides } from '../../src/items/itemTemplates.js';
import { RRI_TEMPLATE_PATCHES } from '../../src/mods/rriItems.js';
import { WEAPONS } from '../../src/characters/weapons.js';
import { getBowCooldownTime, CLASSIC_UPDATE_INTERVAL, BOW_NUM_FRAMES, HIT_FRAME_BOW } from '../../src/characters/weaponStates.js';
import { liveStat } from '../../src/characters/statMods.js';
import { newMods } from '../../src/characters/entityMods.js';
// Registers the mastery blow and pace mods, as weaponRig.js does in the game.
import { blowSkillOf, weaponPastPct } from '../../src/characters/weaponMastery.js';
import { playerAttackOptions } from '../../src/combat/playerWeapon.js';
import { bowRecovery, drawPriced, BOW_FULL_DRAW_TICKS } from '../../src/combat/bowDraw.js';
import { BOW_DRAWN_HOLD_FRAME } from '../../src/characters/weaponStates.js';
import { RANGED } from '../../src/combat/balance/ranged.js';
import { buildAt } from '../heroMeasure.mjs';
import { calculateCastCost, rawCastCost, registerSpellCostMod } from '../../src/magic/spellcost.js';
import { registerSpellPowerMod } from '../../src/magic/spellPower.js';
import { castRate, registerCastSpeedMod } from '../../src/magic/castSpeed.js';
import { CAST_RECOVER_S, castReleaseS } from '../../src/combat/fpsSpellCasting.js';
import { applySpell, tickActiveEffects } from '../../src/magic/effects.js';
import { offlineManaRound } from '../../src/magic/offlineManaRegen.js';
import { SPELL_ECONOMY } from '../../src/combat/balance/spells.js';
import { _resetPlayerHealForTests } from '../../src/player/playerHeal.js';
import { promoteStaffBoss } from '../../src/characters/eliteFoes.js';
import { sifritHpFor, SIFRIT_REF_LEVEL, sifritBudget } from '../../src/systems/sifrit/sifritLaw.js';
import { partyToughness } from '../../src/party/partyScale.js';
import { bossBudgetTake, bossDpsRef, FOES } from '../../src/combat/balance/foes.js';
import { makeEnemyEntity } from '../../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../../src/characters/enemyBasics.js';
import { BLOW_TOPS, blowRoom, openBlowCeiling, closeBlowCeiling } from '../../src/characters/powerCeiling.js';
import { registerWeaponBlowMod } from '../../src/characters/entityMods.js';
import { beastStatBonus, beastSkillBonus } from '../../src/combat/balance/offence.js';
import { SKILLS } from '../../src/characters/skills.js';
import { ABILITIES } from '../../src/combat/abilities/registry.js';
import { milestoneDelivery } from '../../src/combat/abilities/milestones.js';
import { meleeBeatMult, shotMult } from '../../src/combat/abilities/damage.js';
import { capstonePower } from '../../src/combat/abilities/capstones.js';
import { CAPSTONE_RECOVERY_MS } from '../../src/combat/abilities/engine.js';
import { ABILITY_SWING } from '../../src/combat/playerWeapon.js';
import { abilitiesEnabled } from '../../src/combat/abilities/progress.js';
import { skillValue } from '../../src/characters/skills.js';
import { allRecords, REF_TARGET } from './magicCatalogue.mjs';
import { best, spellOfSlots } from './magicSpellmaker.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 100;
const T = 300;                    // seconds simulated per fight
const WINDOWS = [5, 15, 60, 300];
const ROUND_S = 5;                // one magic round (DoT tick, regen) = 5 real seconds online and offline
const FPS = 60;                   // every cadence is framed like meleeCore.swingPeriod: a step waits for a whole frame
const framed = (s) => Math.max(1, Math.ceil(s * FPS - 1e-9)) / FPS;
// The game installs Roleplay & Realism: Items' template patches at boot (rriInstall.js:27: Mace 6 kg, Dai-katana 5.5 kg).
registerTemplateOverrides(RRI_TEMPLATE_PATCHES);
// The online lane is a page read (onlineLane.js:5); every tier sets it before production code runs.
const setLane = (t) => { globalThis.location = { search: t.online ? '?online' : '' }; };

// --- tiers -----------------------------------------------------------------------------------------------------
// new/early/mid/end: heroMeasure.buildAt stats, weapon metal and skills for that level, no item layers (production only).
// opt: L30 online, effective skill 140 (raw 200 mastered), all stats 100, Daedric, realistic item + registry layers.
// extreme: L45 online, all stats 115 (Firmament statMax 15 each), crit 140, every blow registry at its BLOW_TOPS ceiling.
// optAbilities (R6.4): opt with the combat abilities on (the combatAbilities content switch): the weapon builds use their
// weapon's four ladder abilities in a priority rotation (see abilityKit below).
// Representative foe HP = the native encounter pool median. R4.3 (13 C5): monsters grow past their row level, so the
// medians are enemyDatasets.mjs --levels 1,5,15,30,45 (DEX tables, early-slot rule): 16.3 / 37.7 / 89.1 / 206.1 / 326.8
// (were 20 / 40 / 82 / 115 / 139, a pool that stopped growing at level 22).
const TIERS = [
  { id: 'new', L: 1, repHp: 16 }, { id: 'early', L: 5, repHp: 38 }, { id: 'mid', L: 15, repHp: 89 },
  { id: 'end', L: 30, repHp: 206 }, { id: 'opt', L: 30, repHp: 206, online: true },
  { id: 'optAbilities', L: 30, repHp: 206, online: true, abilities: true }, { id: 'extreme', L: 45, repHp: 327, online: true, all: true },
];
// R6.4: the abilities-on tier holds the builds that fight with a weapon and no spells, outside beast form (refused there).
const abilityBuild = (b) => !!b.weapon && !b.spells && !b.beast;
function tierStats(t) {
  if (!t.online) { const B = buildAt(t.L); return { B, str: B.STR, skill: B.LB, crit: B.crit, mat: B.wmat, s: { strength: B.STR, agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: Math.max(50, B.STR) } }; }
  const v = t.all ? 115 : 100;
  // Strength rides in statsO so makePlayer raises its maximum past 100 too (meleeCore.mjs:69-70).
  return { B: buildAt(30), str: v, skill: 140, crit: t.all ? 140 : 100, mat: 9, s: { strength: v, agility: v, endurance: v, speed: v, luck: v, willpower: v, intelligence: v } };
}

// --- composed layers (theoretical rows) ----------------------------------------------------------------------------
// items: EQP ladder step 2 -> step 5 (legendary damage 38% + 3 perfect gems 25% + heirloom gen 5) = 39.47 / 28 = x1.41 on
//        the whole blow (the melee-rework row is already in the production roll).
// opt registries (sustained, realistic): sigil 12 (always on), sets +30, loot lines +25, firmament +30 (the martial
//        registry has no feeder since R6.2b retired the paths, M15). Weapon mastery is NOT composed: the online lane runs weaponMastery.js inside the roll,
//        per family (Long Blade / Archery +40 %, Axe below half / Blunt at or above half health +80 %, Short Blade
//        +0 % blow but +40 % swing pace).
// extreme: every other registry at BLOW_TOPS (needs every conditional line live at once: unaware, first hit, execute ...).
// Items are a gear take (the roll pool sits in the gear category, as lootRarity / heirloom seed it in production).
const ITEMS = [['loot', 41]];
const OPT_TAKES = [...ITEMS, ['sigil', 12], ['sets', 30], ['loot', 25], ['firmament', 30]];
const CEIL_TAKES = [...ITEMS, ...['sigil', 'sets', 'loot', 'firmament'].map((k) => [k, BLOW_TOPS[k]])];
const rawOf = (takes) => takes.reduce((a, [, p]) => a * (1 + p / 100), 1);
const LAYERS = {
  none: { takes: [], note: 'production roll only' },
  items: { takes: ITEMS, note: 'EQP item roll stack +41% (gear)' },
  opt: { takes: OPT_TAKES, note: 'items 41, sigil 12, sets 30, loot 25, firmament 30 through the composite; mastery in the production roll' },
  ceiling: { takes: CEIL_TAKES, note: 'items 41 + every fed registry top but mastery through the composite; mastery in the production roll' },
};
for (const l of Object.values(LAYERS)) l.mult = rawOf(l.takes);
// The bench layer, asked of blowRoom inside the production frame (weaponBlowMods), after the game's own registrants.
let LAYER = null;
registerWeaponBlowMod('bench-layers', (weapon, d) => {
  if (!LAYER || !(d > 0)) return d;
  for (const [reg, pct] of LAYER.takes) d *= 1 + blowRoom(pct, reg) / 100;
  return d;
});
// What the composite lets through for a layer plus the build's production mastery percent (a frame of its own).
function layerEff(lay, masteryPct) {
  const was = openBlowCeiling();
  try {
    let k = 1 + blowRoom(masteryPct, 'mastery') / 100;
    for (const [reg, pct] of LAYERS[lay].takes) k *= 1 + blowRoom(pct, reg) / 100;
    return k;
  } finally { closeBlowCeiling(was); }
}

// --- spell kit (opt / extreme casters), the documented caps, registered like the game's mods ---------------------
let KIT = null;
registerSpellPowerMod('bench-kit', () => KIT?.power ?? 0);
registerSpellCostMod('bench-kit-loot', (e, sp) => (KIT ? (sp * 50) / 100 : sp));
registerSpellCostMod('bench-kit-firm', (e, sp) => (KIT ? (sp * 75) / 100 : sp));
registerCastSpeedMod('bench-kit', () => KIT?.castSpeed ?? 0);
const STD = allRecords().filter((s) => s.source === 'SPELLS.STD');
const FIREBALL = STD.find((s) => /^fireball$/i.test(s.name));
const DOT = spellOfSlots([{ type: 1, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 2, magnitudeLevelBase: 99, magnitudeLevelHigh: 100, magnitudePerLevel: 1, durationBase: 1, durationMod: 1, durationPerLevel: 1 } }], 2);

// --- the abilities-on tier's kit (R6.4) -------------------------------------------------------------------------------
// The weapon's four ladder abilities (ranks 25-100, the hero's skill reaches all), as the production delivery times them
// (wind-up, active and recovery; cooldown; a capstone's shared 28 s recovery) with the production beat multipliers
// (damage.js meleeBeatMult / shotMult, the R6.1 budget; capstonePower for the capstone). Each beat is a production blow
// (calculateAttackDamage with the ability's neutral swing, ABILITY_SWING; an arrow as a plain shaft) times its
// multiplier, on a neutral foe (no conditional bonus). Rotation: the highest-ranked ready ability, else a plain blow.
// Composed: the rig's real lock can run a few frames longer than wind-up + active + recovery, and fatigue is not spent.
function abilityKit(weapon, player) {
  if (!weapon || !abilitiesEnabled()) return [];
  return ABILITIES.filter((a) => a.category === 'weapon' && a.templates?.includes(weapon.templateIndex)).sort((a, b) => b.rank - a.rank).map((a) => {
    const d = milestoneDelivery(a.id);
    if (!d || d.kind === 'self') return null;
    const skill = a.skills.reduce((lo, id) => (skillValue(player, id) < skillValue(player, lo) ? id : lo));
    const power = d.capstone ? 1 + capstonePower(d.capstone, player, skill, weapon) / 100 : 1;
    const ranged = !!d.ammo;
    const count = ranged ? Math.min(d.ammo, d.rain?.perTarget ?? d.ammo) : (d.stages?.length ?? d.beats ?? 1);
    const beats = Array.from({ length: count }, (_, i) => ({
      at: (d.windUpMs + (d.activeMs * (i + 0.5)) / count) / 1000,
      mult: power * (ranged ? shotMult(a, d.potency, d.ammo, weapon, player) : meleeBeatMult(a, d.potency, d.stages?.[i]?.share ?? 1 / count, 0, weapon, player)),
    }));
    return { id: a.id, capstone: !!d.capstone && a.rank === 100, cooldown: d.cooldownMs / 1000, lock: (d.windUpMs + d.activeMs + d.recoveryMs) / 1000, beats };
  }).filter(Boolean);
}

// --- one seeded event stream: [time, amount, kind] -------------------------------------------------------------------
const STRIKES = ['StrikeLeft', 'StrikeRight', 'StrikeUp', 'StrikeDown', 'StrikeDownLeft', 'StrikeDownRight'];
// Offline casters use the MAG investigator's mage profiles (magicSustain.mjs PROFILES), interpolated by level.
const MAGE = [[1, 70, 40, 50], [5, 72, 50, 52], [10, 75, 65, 55], [15, 80, 78, 60], [20, 85, 90, 65], [30, 100, 100, 75], [45, 100, 100, 75]];
const mageAt = (L) => { const r = MAGE.find(([l]) => l >= L) ?? MAGE.at(-1); return { int: r[1], destr: r[2], speed: r[3] }; };
function caster(t, st, kit) {
  const skills = Array(35).fill(Math.min(100, st.skill));
  const m = mageAt(t.L);
  const destr = t.online ? 200 : m.destr;
  if (!t.online) st = { ...st, s: { ...st.s, intelligence: m.int, speed: Math.max(st.s.speed, m.speed) } };
  for (const id of [SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy, SKILLS.Restoration]) skills[id] = destr;
  const mult = t.online ? 3 : 2;
  const base = Math.floor(st.s.intelligence * mult);
  const max = kit ? base + 75 : base;
  const stats = { intelligence: st.s.intelligence, willpower: st.s.willpower, speed: st.s.speed };
  const me = { isPlayer: true, _online: !!t.online, masterSkills: !!t.online, masteredSkills: t.online ? [SKILLS.Destruction] : [], level: t.L,
    stats, skills, career: {}, activeEffects: [], health: 500, maxHealth: 500, magicka: max, maxMagicka: max };
  // A stat past 100 needs its raised maximum (statMods.js:46), as the Firmament fold gives (firmamentPowers.js:58-62).
  const over = Object.entries(stats).filter(([, v]) => v > 100);
  if (over.length) { me._mods = newMods(); for (const [k, v] of over) me._mods.statMax[k] = v - 100; }
  return me;
}
function stream(build, t, seed) {
  const rng = mulberry32(seed);
  Math.random = rng;
  setLane(t);
  const st = tierStats(t);
  const ev = [];
  const foe = makeFoe('monster_av0', t.L);
  const layer = LAYERS[build.layers?.(t) ?? 'none'];
  const statsO = { ...st.s };
  let weapon = null, skill = st.skill;
  // Beast form's bonuses are the production ones for the tier's level (lycanthropy.js, R3.3: they grow with level).
  const beastStat = beastStatBonus(t.L), beastSkill = beastSkillBonus(t.L);
  if (build.beast) { for (const k of ['strength', 'agility', 'endurance', 'speed']) statsO[k] = Math.min(t.online ? 115 : 100, (statsO[k] ?? 50) + beastStat); skill = Math.min(t.online ? 140 : 100, skill) + beastSkill; }
  if (build.vampire) for (const k of ['strength', 'willpower', 'agility', 'speed']) statsO[k] = Math.min(t.online ? 115 : 100, (statsO[k] ?? 50) + 20);
  if (build.weapon != null) weapon = makeWeapon(build.weapon, st.mat);
  const str = statsO.strength;
  // Beast form adds its skill bonus to Critical Strike with the other lycanthrope skills (lycanthropy.js).
  const crit = build.beast ? Math.min(t.online ? 140 : 100, st.crit) + beastSkill : st.crit;
  const player = makePlayer({ str, skill, level: t.L, weapon, statsO, crit });
  if (build.beast) player.isInBeastForm = true;
  // Raw skills for the climb readers (weaponClimb / schoolPotency read entity.skills, not skillOverrides). Online, the
  // build's weapon skill is raw 200 mastered (effective 140, the value the overrides already hold).
  const weaponSkill = weapon ? blowSkillOf(weapon) : SKILLS.HandToHand;
  player.skills = Array(35).fill(Math.min(100, st.skill));
  if (t.online) { player.skills[weaponSkill] = 200; player.masterSkills = true; player.masteredSkills = [weaponSkill]; }
  const drawMs = build.ranged && drawPriced(weapon) ? RANGED.DRAW.fullDrawMs : 0;
  const blow = (at, opener, mult = 0) => {
    if (weapon) weapon.currentCondition = weapon.maxCondition;
    foe.health = foe.maxHealth * 0.75;
    // R5.4 (RNG-04): a shaft carries no swing modifier (Idle prices 0/0) and is priced with its release's draw. An
    // ability's melee beat swings with neutral mods (ABILITY_SWING, ABL-09).
    const opts = playerAttackOptions(weapon, build.ranged ? 'Idle' : mult ? ABILITY_SWING : STRIKES[Math.floor(rng() * 6)], opener ? 100 : 0, rng);
    LAYER = layer.takes.length ? layer : null;
    // The opener lands on an unaware foe from behind: backstab and sneak are the core's opening pool (S3a.8, R3.1).
    const d = calculateAttackDamage(player, foe, { ...opts, unaware: !!opener, weaponAnimTime: build.ranged ? drawMs : 0, dfRand: () => Math.floor(rng() * 32768) });
    LAYER = null;
    ev.push([at, mult && d > 0 ? Math.max(1, Math.round(d * mult)) : d, mult ? 'ability' : 'blow']);
  };
  const abilityUses = t.abilities ? abilityKit(weapon, player) : [];
  const ready = new Map();
  let capstoneReady = 0;
  // magic side
  const kit = t.online && build.spells ? { power: 80, castSpeed: 45 } : null;
  KIT = kit;
  const me = build.spells ? caster(t, st, kit) : null;
  _resetPlayerHealForTests();
  const rot = build.spells ? build.spells(t, st) : null;
  // fpsSpellCasting.js:98-110: the next cast waits CAST_RECOVER_S / rate from the click; the spell releases on frame 5.
  const rate = me ? castRate(me) : 1;
  const castGap = me ? framed(CAST_RECOVER_S / rate) : 0;
  const release = me ? castReleaseS(rate) : 0;
  const target = { ...REF_TARGET, health: 1e9, maxHealth: 1e9, activeEffects: [] };
  const sinks = { hurt: (n) => { if (n > 0) ev.push([now, n, 'spell']); } };
  let now = 0, casts = 0, nextRound = ROUND_S, n = 0;
  // Bow (R5.4, bowDraw.js): a full draw (BOW_FULL_DRAW_TICKS) + the 4 StrikeDown ticks after the hold frame (each tick
  // waits for whole frames, weaponStates.js:185-188) + RANGED.DRAW.recovery of the unclamped classic cooldown (:89-91);
  // the arrow leaves at the hit frame, 2 ticks after the release. Without RR advanced archery: 7 ticks + the cooldown.
  const speed = liveStat(player, 'speed');
  const drawn = build.ranged && drawPriced(weapon), bowTicks = drawn ? BOW_FULL_DRAW_TICKS + BOW_NUM_FRAMES.StrikeDown - BOW_DRAWN_HOLD_FRAME : BOW_NUM_FRAMES.StrikeDown;
  const period = build.ranged ? bowTicks * framed(CLASSIC_UPDATE_INTERVAL) + framed(drawn ? bowRecovery(speed, weapon) : getBowCooldownTime(speed)) : (weapon !== undefined ? swingPeriod(player, weapon, speed, FPS).framed : 1);
  const hitAt = build.ranged ? (drawn ? BOW_FULL_DRAW_TICKS + HIT_FRAME_BOW - BOW_DRAWN_HOLD_FRAME : HIT_FRAME_BOW) * framed(CLASSIC_UPDATE_INTERVAL) : swingPeriod(player, weapon, speed, FPS).hitAt;
  while (now < T) {
    // F2 (M16): online the kit's Firmament gives 1% a round; offline the production rule gives SPELL_ECONOMY.OFFLINE_REGEN_PCT (M20).
    if (now >= nextRound) { tickActiveEffects(target, sinks, rng); if (me && kit) me.magicka = Math.min(me.maxMagicka, me.magicka + me.maxMagicka * 0.01); else if (me && !t.online) offlineManaRound(me); nextRound += ROUND_S; continue; }
    const sp = me ? rot(casts, me) : null;
    const cost = sp ? calculateCastCost(sp, me).sp : Infinity;
    if (sp && me.magicka >= cost) {
      me.magicka -= cost; casts++;
      const at = now + release;
      const save = now; now = at;
      applySpell(sp, t.L, target, sinks, rng, { entity: me, cast: { cost, raw: rawCastCost(sp, me).sp } });
      now = save + castGap;
      continue;
    }
    if (build.weapon === undefined) { now = Math.min(nextRound, T); continue; }    // pure caster waits for a round
    if (build.discipline && n % Math.max(1, Math.round(20 / period)) === 0) ev.push([now, 32.5 + 2 * t.L, 'spell']); // Blood Fire, 20 s cd
    const use = abilityUses.find((a) => (ready.get(a.id) ?? 0) <= now && (!a.capstone || capstoneReady <= now));
    if (use) {
      for (const b of use.beats) blow(now + b.at, false, b.mult);
      ready.set(use.id, now + use.cooldown);
      if (use.capstone) capstoneReady = now + CAPSTONE_RECOVERY_MS / 1000;
      now += framed(use.lock);
      continue;
    }
    blow(now + hitAt, build.opener && n === 0);
    n++; now += period;
  }
  KIT = null;
  // The layer's composite with this build's production mastery (foe at 75% health, as every blow above).
  foe.health = foe.maxHealth * 0.75;
  const mastery = weapon ? weaponPastPct(weapon, player, foe) : 0;
  const eff = layerEff(build.layers?.(t) ?? 'none', mastery);
  return { ev: ev.sort((a, b) => a[0] - b[0]), casts, period, eff, mastery };
}

// --- metrics from a stream -----------------------------------------------------------------------------------------
function ttk(ev, hp, toughness = 1) {
  let left = hp;
  for (const [at, amt] of ev) {
    left -= amt / toughness;
    if (left <= 0) return at;
  }
  return Infinity;
}
// R4.4 (13 C6): a client boss, as promoteStaffBoss / makeSifrit leave it: `hp` health, the budget `dps` per fighter,
// its health scaled for `n` fighters. Each event is one fighter's blow (`who`, the 4th field; one fighter if absent),
// through the production purse. Past the stream's 300 s the boss stands (Infinity).
const bossOf = (hp, budget) => ({ maxHealth: hp, health: hp, bossBudget: { ...budget } });
function ttkBoss(ev, boss) {
  const e = bossOf(boss.hp, boss.budget);
  let left = boss.hp;
  for (const [at, amt, , who] of ev) {
    left -= bossBudgetTake(e, who ?? 0, amt, at * 1000);
    if (left <= 0) return at;
  }
  return Infinity;
}
// The tier's two bosses, as the game promotes them on the tier's lane: a staff mini-boss over a Daedra Lord grown to
// the tier's level (promoteStaffBoss: x10, at most ttkS seconds of the reference budget), and Sifrit at her reference
// level (health and budget from bossDpsRef).
function bossesAt(t) {
  setLane(t);
  const dl = makeEnemyEntity(31, ENEMY_BASICS[31], null, t.L, () => 0.5);
  promoteStaffBoss(dl, { own: true });
  return { staff: { hp: dl.maxHealth, budget: { ...dl.bossBudget } }, sifrit: { hp: sifritHpFor(1), budget: sifritBudget(1) } };
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// --- builds ------------------------------------------------------------------------------------------------------
const { Longsword: LONGSWORD, Claymore: CLAYMORE, Dagger: DAGGER, Mace: MACE, Dai_Katana: DAI, Long_Bow: LONGBOW } = WEAPONS;
// R3.5: a made spell's per-level part is priced at the caster's level, so a bigger spell is never cheaper per point and
// the most efficient one can outgrow the pool: "efficient" is the best damage per sp among spells of at most a fifth
// of the caster's pool (five casts or more per pool).
const effSpell = (t, st) => {
  setLane(t);
  const pool = caster(t, st, t.online ? { power: 0 } : null).maxMagicka;
  return best(2, t.L, t.online ? 140 : mageAt(t.L).destr, !!t.online, { budget: Math.floor(pool / 5) })?.spell;
};
const BUILDS = [
  { id: 'Pure melee (Claymore)', weapon: CLAYMORE, layers: (t) => (t.all ? 'ceiling' : t.online ? 'opt' : 'none') },
  { id: 'Pure ranged (Long Bow)', weapon: LONGBOW, ranged: true, layers: (t) => (t.all ? 'ceiling' : t.online ? 'opt' : 'none') },
  { id: 'Destruction mage (Fireball)', weapon: undefined, spells: () => () => FIREBALL },
  { id: 'Destruction mage (custom efficient)', weapon: undefined, spells: (t, st) => { const s = effSpell(t, st) ?? FIREBALL; return () => s; } },
  { id: 'Destruction mage (custom DoT + efficient)', weapon: undefined, spells: (t, st) => { const s = effSpell(t, st) ?? FIREBALL; return (c, me) => (c === 0 && calculateCastCost(DOT, me).sp <= me.magicka ? DOT : s); } },
  { id: 'Battlemage (Longsword + custom spells)', weapon: LONGSWORD, spells: (t, st) => { const s = effSpell(t, st) ?? FIREBALL; return () => s; }, layers: (t) => (t.all ? 'ceiling' : t.online ? 'opt' : 'none') },
  { id: 'Tank (Longsword, plate, shield)', weapon: LONGSWORD, layers: (t) => (t.online ? 'items' : 'none') },
  { id: 'Assassin (Dagger, opener backstab + sneak)', weapon: DAGGER, opener: true, layers: (t) => (t.all ? 'ceiling' : t.online ? 'opt' : 'none') },
  { id: 'Healer (Mace)', weapon: MACE, layers: () => 'none' },
  { id: 'Weapon master (Longsword, mastered)', weapon: LONGSWORD, layers: (t) => (t.all ? 'ceiling' : t.online ? 'opt' : 'none') },
  { id: 'Heavily enchanted (Dai-katana, items only)', weapon: DAI, layers: (t) => (t.online ? 'items' : 'none') },
  { id: 'Werewolf (beast form, hand-to-hand)', weapon: null, beast: true, layers: () => 'none' },
  { id: 'Vampire (Longsword + Blood Fire)', weapon: LONGSWORD, vampire: true, discipline: true, layers: (t) => (t.online ? 'opt' : 'none') },
];

const rows = [['tier', 'level', 'build', 'layers', 'layer_mult', 'mastery_pct', 'layer_eff', 'period_s', 'mean_hit', 'max_hit', ...WINDOWS.map((w) => `dps_${w}s`), 'casts_300s',
  'ttk_rep_s', 'ttk_elite_s', 'ttk_staffboss_s', 'ttk_sifrit_open_s', 'rep_hp', 'elite_hp', 'staff_hp', 'sifrit_hp', 'verification']];
const table = [];
for (const t of TIERS) for (const b of BUILDS) {
  if (t.abilities && !abilityBuild(b)) continue;
  const lay = b.layers?.(t) ?? 'none';
  const B = bossesAt(t);
  const dps = WINDOWS.map(() => []), ttks = [[], [], [], []];
  let maxHit = 0, hits = 0, sum = 0, casts = 0, period = 0, eff = 1, mastery = 0;
  for (let s = 0; s < N; s++) {
    const r = stream(b, t, 90001 + s * 7919 + t.L * 31);
    period = r.period; casts += r.casts; eff = r.eff; mastery = r.mastery;
    WINDOWS.forEach((w, i) => dps[i].push(r.ev.filter(([at]) => at <= w).reduce((a, [, d]) => a + d, 0) / w));
    for (const [, d, k] of r.ev) if ((k === 'blow' || k === 'ability') && d > 0) { hits++; sum += d; if (d > maxHit) maxHit = d; } else if (d > maxHit) maxHit = d;
    ttks[0].push(ttk(r.ev, t.repHp)); ttks[1].push(ttk(r.ev, t.repHp * 5));
    ttks[2].push(ttkBoss(r.ev, B.staff)); ttks[3].push(ttkBoss(r.ev, B.sifrit));
  }
  const f = (v) => (Number.isFinite(v) ? +v.toFixed(2) : '>300');
  const row = [t.id, t.L, b.id, lay, +LAYERS[lay].mult.toFixed(2), +mastery.toFixed(1), +eff.toFixed(2), +period.toFixed(3), hits ? +(sum / hits).toFixed(1) : '', +maxHit.toFixed(0),
    ...dps.map((a) => +median(a).toFixed(1)), +(casts / N).toFixed(1), ...ttks.map((a) => f(median(a))), t.repHp, t.repHp * 5, B.staff.hp, B.sifrit.hp,
    t.abilities ? `${lay === 'none' ? 'measured (production code, online lane)' : `composed: ${LAYERS[lay].note}`}; abilities composed from production deliveries and beat multipliers (no fatigue)`
      : lay === 'none' ? (b.spells && t.online ? 'measured (online lane); online spell kit: spell power 80, cost cuts 50%/25%, cast speed +45%, +75 mp, 1% mp per round' : t.online ? 'measured (production code, online lane)' : b.spells ? `measured (production code); offline regen ${SPELL_ECONOMY.OFFLINE_REGEN_PCT}% mp per round (offlineManaRegen.js)` : 'measured (production code)') : `composed: ${LAYERS[lay].note}`];
  rows.push(row); table.push(row);
  process.stderr.write(`${t.id} ${b.id} done\n`);
}

// Party of four (Claymore melee, Long Bow, custom-efficient mage, tank) on shared foes at opt tier: blows divided by
// partyToughness(4); Sifrit in her court with four (health x(1 + 0.75 x 3), D13) and each blow through its fighter's purse.
const pt = TIERS.find((x) => x.id === 'opt');
const party = [BUILDS[0], BUILDS[1], BUILDS[3], BUILDS[6]];
const pr = { elite: [], sifrit: [], staff: [], dps: [] };
const tagged = (ev, who) => ev.map(([at, d, k]) => [at, d, k, who]);
const PB = bossesAt(pt);
const sifritN = (n) => ({ hp: sifritHpFor(n), budget: sifritBudget(n) });
for (let s = 0; s < N; s++) {
  const ev = party.flatMap((b, i) => tagged(stream(b, pt, 51001 + s * 97 + i).ev, i)).sort((a, b) => a[0] - b[0]);
  pr.dps.push(ev.filter(([at]) => at <= 60).reduce((a, [, d]) => a + d, 0) / 60);
  pr.elite.push(ttk(ev, pt.repHp * 5, partyToughness(4)));
  pr.sifrit.push(ttkBoss(ev, sifritN(4)));
  pr.staff.push(ttkBoss(ev, PB.staff));
}
const fm = (v) => (Number.isFinite(v) ? +v.toFixed(1) : '>300');
const partyRow = ['opt', 30, 'Party of 4 (melee, ranged, mage, tank)', 'opt', '', '', '', '', '', '', '', '', +median(pr.dps).toFixed(1), '', '', '', +median(pr.elite).toFixed(2), fm(median(pr.staff)), fm(median(pr.sifrit)),
  pt.repHp, pt.repHp * 5, PB.staff.hp, sifritHpFor(4), `composed; toughness ${partyToughness(4)}; Sifrit health x${(sifritHpFor(4) / sifritHpFor(1)).toFixed(2)}`];
rows.push(partyRow);

// Review focus 4 (fix plan R4.4, D13): parties of n = 1, 2, 4, 8 of a weak fighter (end-tier Claymore, plain, 44-128 a
// blow) and a strong one (opt-tier custom-efficient mage, a three-slot spell burst), all weak, all strong, and one
// strong with n - 1 weak, against Sifrit sized for n (health x(1 + 0.75 (n - 1))) and the opt staff boss (health
// fixed). A party must never be slower than its fastest member alone.
const WEAK = { b: BUILDS[0], t: TIERS.find((x) => x.id === 'end') }, STRONG = { b: BUILDS[3], t: pt };
const matrix = [];
const partyTtk = (members, boss, s) => median(Array.from({ length: Math.min(N, 40) }, (_, k) => {
  const ev = members.flatMap((m, i) => tagged(stream(m.b, m.t, 70001 + (s + k) * 131 + i * 7).ev, i)).sort((a, b) => a[0] - b[0]);
  return ttkBoss(ev, boss);
}));
for (const [bossName, bossFor] of [['Sifrit (court, health for n)', sifritN], ['staff boss (opt, health fixed)', () => PB.staff]]) {
  const weak1 = partyTtk([WEAK], bossFor(1), 1), strong1 = partyTtk([STRONG], bossFor(1), 2);
  for (const n of [1, 2, 4, 8]) {
    const allWeak = partyTtk(Array(n).fill(WEAK), bossFor(n), 3), allStrong = partyTtk(Array(n).fill(STRONG), bossFor(n), 4);
    const mixed = partyTtk([STRONG, ...Array(n - 1).fill(WEAK)], bossFor(n), 5);
    const fastest = Math.min(weak1, strong1);
    matrix.push({ boss: bossName, n, allWeak, weak1, allStrong, strong1, mixed, fastest, ok: allWeak <= weak1 * 1.02 && allStrong <= strong1 * 1.02 && (n === 1 || mixed <= fastest * 1.02) });
  }
}
for (const m of matrix) rows.push(['party', 30, `${m.boss}: n=${m.n} all weak / all strong / 1 strong + weak`, '', '', '', '', '', '', '', '', '', '', '', '', '', '', fm(m.allWeak), fm(m.allStrong), '', '', '', '', `mixed ${fm(m.mixed)} s; fastest alone ${fm(m.fastest)} s; never slower: ${m.ok}`]);

const q = (v) => { const x = String(v); return /[",]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
fs.writeFileSync(path.join(ROOT, 'docs/archive/combat-audit/data/benchmarks.csv'), rows.map((r) => r.map(q).join(',')).join('\n') + '\n');
console.log(`| tier | build | layers | layers x mastery, raw -> composite | mean hit | max hit | dps 5s | dps 15s | dps 60s | dps 300s | TTK rep | TTK elite | TTK staff boss | TTK Sifrit |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of [...table, partyRow]) console.log(`| ${r[0]} | ${r[2]} | ${r[3]} | ${r[4] === '' ? '' : `x${(r[4] * (1 + r[5] / 100)).toFixed(2)} -> x${r[6]}`} | ${r[8]} | ${r[9]} | ${r[10]} | ${r[11]} | ${r[12]} | ${r[13]} | ${r[15]} | ${r[16]} | ${r[17]} | ${r[18]} |`);
// R4.4 acceptance: every endgame build's boss time against the 120-240 s band, and the Review focus 4 matrix.
const ENDGAME = new Set(['end', 'opt', 'extreme']);
const band = (v) => (typeof v === 'number' && v >= 120 && v <= 240);
console.log(`\n### Bosses on budgets (R4.4): budget per fighter (dpsRef) ${['end', 'opt', 'extreme'].map((id) => { const t = TIERS.find((x) => x.id === id); return `${id} ${bossDpsRef(SIFRIT_REF_LEVEL, !!t.online).toFixed(0)}`; }).join(', ')}; Sifrit solo health ${['end', 'opt'].map((id) => `${id} ${bossesAt(TIERS.find((x) => x.id === id)).sifrit.hp}`).join(', ')}; ttkS ${FOES.BOSS.ttkS}`);
console.log('| tier | build | TTK staff boss | in band | TTK Sifrit | in band |');
console.log('|---|---|---|---|---|---|');
for (const r of table.filter((x) => ENDGAME.has(x[0]))) console.log(`| ${r[0]} | ${r[2]} | ${r[17]} | ${band(r[17])} | ${r[18]} | ${band(r[18])} |`);
console.log('\n### Review focus 4: party of n, weak (end Claymore) and strong (opt custom mage), seconds');
console.log('| boss | n | all weak (one weak alone) | all strong (one strong alone) | 1 strong + n-1 weak (fastest alone) | never slower |');
console.log('|---|---|---|---|---|---|');
for (const m of matrix) console.log(`| ${m.boss} | ${m.n} | ${fm(m.allWeak)} (${fm(m.weak1)}) | ${fm(m.allStrong)} (${fm(m.strong1)}) | ${fm(m.mixed)} (${fm(m.fastest)}) | ${m.ok} |`);
