// Combat audit (MAG): sustained mage damage over 5/15/60/300 s, seeded, through production code: calculateCastCost
// (with registered cost mods), castRate, applySpell (spell power, school potency, saves), tickActiveEffects for DoT
// rounds (one magic round = 5 s, worldTick CLASSIC_MINUTES_PER_SECOND), and pathLanded for the Soulbinder refund.
//   node tools/combatAudit/magicSustain.mjs [--n=1000 | --n 1000]   (SPELLS.STD from $ARENA2_PATH via magicCatalogue.mjs)
// Writes docs/archive/combat-audit/data/mage_sustain.csv. Changes nothing at runtime.
// Cross-validation 2026-11-30 (work/XV-tools-bench.md): each profile runs on its own lane (offline profiles offline);
// custom spells come from best() over 1..3 effect slots; one extra profile adds the online magicka sources the kit
// left out (Renown 50 and one ExtraSpellPts item), labelled as an assumption. The Firmament mp + mpPct pair keeps
// one combined +75 cap, as production does (firmamentPowers.js:142, capAt :50).
import fs from 'node:fs';
import path from 'node:path';
import { calculateCastCost, rawCastCost, registerSpellCostMod } from '../../src/magic/spellcost.js';
import { registerSpellPowerMod } from '../../src/magic/spellPower.js';
import { castRate, registerCastSpeedMod } from '../../src/magic/castSpeed.js';
import { CAST_RECOVER_S } from '../../src/combat/fpsSpellCasting.js';
import { applySpell, tickActiveEffects } from '../../src/magic/effects.js';
import { SKILLS } from '../../src/characters/skills.js';
import { CLASSIC_MINUTES_PER_SECOND } from '../../src/world/worldTick.js';
import { pathLanded } from '../../src/characters/arcanePowers.js';
import { _setManaIncomeClockForTests, _resetManaIncomeForTests } from '../../src/magic/manaIncome.js';
import { offlineManaRound } from '../../src/magic/offlineManaRegen.js';
import { _resetPlayerHealForTests } from '../../src/player/playerHeal.js';
import { signatureSpell } from '../../src/magic/signatureSpells.js';
import { renownBonus, RENOWN_MAX } from '../../src/net/renown.js';
import { EXTRA_SPELL_PTS_MAX_INCREASE } from '../../src/magic/enchantments.js';
import { allRecords, refSaveShare, REF_TARGET, damagePerCast } from './magicCatalogue.mjs';
import { best, spellOfSlots } from './magicSpellmaker.mjs';
import { mulberry } from '../heroMeasure.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const nArg = process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? (process.argv.includes('--n') ? process.argv[process.argv.indexOf('--n') + 1] : null);
const N = Number(nArg ?? 1000) || 1000;
const setLane = (p) => { globalThis.location = { search: p.online ? '?online' : '' }; };
const ROUND_S = 1 / CLASSIC_MINUTES_PER_SECOND;   // 5 s
const WINDOWS = [5, 15, 60, 300];

// Profiles: a mage-built player at each level (no gear) and an online endgame kit at the stated caps.
// KIT values are the documented caps: loot potency+surge <= SPELL_POWER_MOST 50 (lootPowers.js), Firmament
// spellPower 30 / castCost 25 / castSpeed 15 / mp 75 / mpPct 15 / mpRegen 10 (firmamentLaw.js STAT_DEFS), loot cost
// cut <= SPELL_CUT_MOST 50, loot castSpeed <= CAST_SPEED_CAP 30.
const PROFILES = [
  { id: 'L1 mage', level: 1, int: 70, mult: 2, destr: 40, speed: 50, online: false },
  { id: 'L10 mage', level: 10, int: 75, mult: 2, destr: 65, speed: 55, online: false },
  { id: 'L20 mage', level: 20, int: 85, mult: 2, destr: 90, speed: 65, online: false },
  { id: 'L30 mage', level: 30, int: 100, mult: 2, destr: 100, speed: 75, online: false },
  { id: 'L30 online kit (Destr raw 200, x3 INT, capped gear+stars)', level: 30, int: 100, mult: 3, destr: 200, speed: 100, online: true,
    kit: { power: 80, cut: [50, 25], castSpeed: 45, mp: 75, mpPct: 15, regenPctPerRound: 1 } },
  { id: 'L30 online no gear + Soulbinder (Destr raw 200, x3 INT)', level: 30, int: 100, mult: 3, destr: 200, speed: 75, online: true, path: 'soulbinder' },
  { id: 'L30 online kit + Soulbinder (Soul Lance refund)', level: 30, int: 100, mult: 3, destr: 200, speed: 100, online: true, path: 'soulbinder',
    kit: { power: 80, cut: [50, 25], castSpeed: 45, mp: 75, mpPct: 15, regenPctPerRound: 1 } },
  // ASSUMPTION (code-legal, not observed): the kit plus Renown 50 (renown.js renownBonus: +2 mp a level past 1) and one
  // held ExtraSpellPts item whose condition holds (enchantments.js:242-251, +75 max magicka; e.g. "Near Undead").
  { id: 'L30 online kit + Renown 50 + one ExtraSpellPts item (assumption)', level: 30, int: 100, mult: 3, destr: 200, speed: 100, online: true,
    kit: { power: 80, cut: [50, 25], castSpeed: 45, mp: 75, mpPct: 15, regenPctPerRound: 1 }, extraMp: renownBonus(RENOWN_MAX).mp + EXTRA_SPELL_PTS_MAX_INCREASE },
];

let KIT = null;
registerSpellPowerMod('audit-kit', () => KIT?.power ?? 0);
registerSpellCostMod('audit-kit-loot', (e, sp) => (KIT ? (sp * (100 - KIT.cut[0])) / 100 : sp));
registerSpellCostMod('audit-kit-firm', (e, sp) => (KIT ? (sp * (100 - KIT.cut[1])) / 100 : sp));
registerCastSpeedMod('audit-kit', () => KIT?.castSpeed ?? 0);

function player(p) {
  const skills = Array(35).fill(50);
  for (const id of [SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy]) skills[id] = p.destr;
  const base = Math.floor(p.int * p.mult);
  // Firmament: mp and mpPct share one cap of 75 (firmamentPowers.js:142); renown / ExtraSpellPts sit outside it.
  const max = (p.kit ? base + Math.min(75, p.kit.mp + Math.round((base * p.kit.mpPct) / 100)) : base) + (p.extraMp ?? 0);
  return { isPlayer: true, _online: p.online, masterSkills: p.online, masteredSkills: p.online ? [SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy] : [],
    arcanePath: p.path ?? null, level: p.level, stats: { intelligence: p.int, willpower: 60, speed: p.speed }, skills, career: {}, activeEffects: [],
    health: 500, maxHealth: 500, magicka: max, maxMagicka: max };
}

// One seeded fight against an unkillable reference target (Willpower 50, no resistances). Returns damage by window.
function fight(p, rotation, seed) {
  const rolls = mulberry(seed);
  const me = player(p);
  const target = { ...REF_TARGET, health: 1e9, maxHealth: 1e9, activeEffects: [] };
  const out = WINDOWS.map(() => 0);
  let now = 0, casts = 0, spent = 0, refunded = 0, spent60 = 0, income60 = 0;
  // R3.6: the refund budget (manaIncome.js) runs on the fight's own clock.
  _resetManaIncomeForTests();
  if (!p.online) _resetPlayerHealForTests();   // F2: the offline regen carry starts clean each fight (online rows keep their R3.6 numbers)
  _setManaIncomeClockForTests(() => now);
  const hurt = (n) => { if (n > 0) WINDOWS.forEach((w, i) => { if (now <= w) out[i] += n; }); };
  const sinks = { hurt };
  const interval = CAST_RECOVER_S / castRate(me);
  let nextRound = ROUND_S, nextCast = 0;
  while (now <= WINDOWS.at(-1)) {
    if (nextCast < nextRound) {
      now = nextCast;
      const sp = rotation(casts, target);
      const cost = calculateCastCost(sp, me).sp;
      if (me.magicka >= cost) {
        me.magicka -= cost; spent += cost; casts++;
        if (now <= 60) spent60 += cost;
        const before = me.magicka;
        const r = applySpell(sp, me.level, target, sinks, rolls, { entity: me, cast: { cost, raw: rawCastCost(sp, me).sp } });
        if (p.path) pathLanded({ caster: me, target, foe: null, spell: sp, r, took: r.damage, cast: { cost } });
        refunded += me.magicka - before;
        if (now <= 60) income60 += me.magicka - before;
        nextCast = now + interval;
      } else nextCast = nextRound;   // magicka only returns on a round
    } else {
      now = nextRound;
      tickActiveEffects(target, sinks, rolls);
      const had = me.magicka;
      if (p.kit?.regenPctPerRound) me.magicka = Math.min(me.maxMagicka, me.magicka + (me.maxMagicka * p.kit.regenPctPerRound) / 100);
      else if (!p.online) offlineManaRound(me);   // F2 (M16, M20): offline, SPELL_ECONOMY.OFFLINE_REGEN_PCT a round
      if (now <= 60) income60 += me.magicka - had;
      nextRound += ROUND_S;
    }
  }
  _setManaIncomeClockForTests(null);
  return { out, casts, spent, refunded, interval, max: me.maxMagicka, spent60, income60 };
}

function run(p, name, rotation) {
  setLane(p);
  KIT = p.kit ?? null;
  const acc = WINDOWS.map(() => 0);
  let casts = 0, spent = 0, refunded = 0, interval = 0, max = 0, spent60 = 0, income60 = 0;
  for (let s = 0; s < N; s++) {
    const r = fight(p, rotation, 1000003 * (s + 1));
    r.out.forEach((v, i) => { acc[i] += v; });
    casts += r.casts; spent += r.spent; refunded += r.refunded; interval = r.interval; max = r.max; spent60 += r.spent60; income60 += r.income60;
  }
  KIT = null;
  // R3.6 (A7): income (regen + refunds) as a share of what the caster spent in the first 60 s, and refunds as a share
  // of everything spent in 300 s.
  return [p.id, name, max, interval.toFixed(3), ...acc.map((v) => (v / N).toFixed(0)), (casts / N).toFixed(1), (spent / N).toFixed(0), (refunded / N).toFixed(0),
    (spent60 / N).toFixed(0), (income60 / N).toFixed(0), (spent60 ? income60 / spent60 : 0).toFixed(3), (spent ? refunded / spent : 0).toFixed(3)];
}

const book = allRecords().filter((s) => s.source === 'SPELLS.STD' && !s.name.startsWith('!') && s.rangeType !== 0
  && s.effects.some((e) => (e.type === 4 || e.type === 1) && e.subType === 0));
const rows = [['profile', 'rotation', 'max_magicka', 'cast_interval_s', ...WINDOWS.map((w) => `dmg_${w}s`), 'casts_300s', 'sp_spent_300s', 'sp_refunded_300s', 'sp_spent_60s', 'sp_income_60s', 'income_share_60s', 'refund_share_300s']];
for (const p of PROFILES) {
  setLane(p);
  const me = player(p);
  KIT = p.kit ?? null;
  const pool = me.maxMagicka;
  // Top standard spells by expected damage per second while magicka lasts.
  const ranked = book.map((s) => ({ s, c: calculateCastCost(s, me).sp, d: damagePerCast(s, p.level).instant * refSaveShare(s.element) }))
    .filter((x) => x.d > 0).sort((a, b) => b.d - a.d);
  KIT = null;
  const picks = [...new Set([...ranked.slice(0, 2), ...[...ranked].sort((a, b) => b.d / b.c - a.d / a.c).slice(0, 2)])];
  for (const x of picks) rows.push(run(p, `STD ${x.s.name.replace(/,/g, "")} (${x.c} sp)`, () => x.s));
  const skillForBest = p.online ? 140 : p.destr;
  const nuke = best(2, p.level, Math.round(skillForBest), p.online, { budget: pool, metric: 'dmg' })?.spell;
  // R3.5: the most efficient made spell can outgrow the pool (per-level parts priced at the level), so efficient is the
  // best damage per sp among spells of at most a fifth of the pool.
  const eff = best(2, p.level, Math.round(skillForBest), p.online, { budget: Math.floor(pool / 5) })?.spell;
  if (nuke) rows.push(run(p, 'custom nuke: biggest Damage Health at range that fits the pool', () => nuke));
  if (eff) rows.push(run(p, 'custom efficient: best Damage Health per sp at range', () => eff));
  const dot = spellOfSlots([{ type: 1, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 2, magnitudeLevelBase: 99, magnitudeLevelHigh: 100, magnitudePerLevel: 1, durationBase: 1, durationMod: 1, durationPerLevel: 1 } }], 2);
  if (calculateCastCost(dot, me).sp <= pool && eff) rows.push(run(p, 'custom DoT (99.5/lv per round) once, then efficient spam', (n, t) => (n === 0 ? dot : eff)));
  if (p.path === 'soulbinder') { const lance = signatureSpell('soulbinder'); rows.push(run(p, 'Soul Lance spam (signature, 25% of damage back as magicka)', () => lance)); }
}
const q = (v) => { const t = String(v); return /[",]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const csv = rows.map((r) => r.map(q).join(',')).join('\n') + '\n';
fs.writeFileSync(path.join(ROOT, 'docs/archive/combat-audit/data/mage_sustain.csv'), csv);
console.log(csv);
