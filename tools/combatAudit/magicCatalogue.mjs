// Combat audit (MAG): every standard SPELLS.STD spell plus Bunnyfall's ready-made, signature and Discipline records,
// priced and measured through production code. Changes nothing at runtime.
//   node tools/combatAudit/magicCatalogue.mjs [path/to/SPELLS.STD]
// Writes docs/archive/combat-audit/data/spells.csv and docs/archive/combat-audit/data/spell_effects.csv.
import fs from 'node:fs';
import path from 'node:path';
import { readSpellsStd } from '../../src/formats/spellsStd.js';
import { calculateCastCost, effectCost, EFFECT_COST_TABLE, TARGET_COST_MULT, effectSchool, classicCastingCost } from '../../src/magic/spellcost.js';
import { savingChance, ELEMENTS, EFFECT_FLAGS, TARGET_TYPES } from '../../src/magic/spellcast.js';
import { SKILL_NAMES } from '../../src/characters/skills.js';
import { effectByKey } from '../../src/magic/spellEffects.js';
import { bunnySpells } from '../../src/magic/bunnySpells.js';
import { signatureSpell } from '../../src/magic/signatureSpells.js';
import { PATHS } from '../../src/characters/arcanePaths.js';
import { DISCIPLINES } from '../../src/systems/vampire/disciplineLaw.js';
import { buildCustomSpell } from '../../src/magic/spellMaker.js';
import { CAST_RECOVER_S } from '../../src/combat/fpsSpellCasting.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
// ARENA2: $ARENA2_PATH (tools/fetch-data.sh puts it at /home/claude/dfdata/arena2), else ../bunnyfall-data/ARENA2 by the repo.
export const ARENA2 = process.env.ARENA2_PATH ? path.resolve(process.env.ARENA2_PATH) : path.resolve(ROOT, '../bunnyfall-data/ARENA2');
const stdPath = process.argv.slice(2).find((a) => !a.startsWith('--') && /SPELLS\.STD$/i.test(a)) ?? path.join(ARENA2, 'SPELLS.STD');
const OUT = path.join(ROOT, 'docs/archive/combat-audit/data');
fs.mkdirSync(OUT, { recursive: true });

export const SKILL_STEPS = [25, 50, 75, 100, 140];
export const LEVELS = [1, 10, 20, 30, 45];

// An entity whose every skill reads exactly `skill` (skillOverrides is the first thing skillValue reads).
export function casterAt(skill, level = 30) {
  const o = {};
  for (let i = 0; i < 35; i++) o[i] = skill;
  return { isPlayer: false, level, skills: Array(35).fill(Math.min(100, skill)), skillOverrides: o, career: {}, activeEffects: [] };
}
export const costAt = (sp, skill, online) => calculateCastCost(sp, casterAt(skill), { portMods: false, online }).sp;

const avg = (lo, hi) => (lo + hi) / 2;
// Expected rollMagnitude (spellcast.js): base + plus * floor(level / per).
export const expectedMagnitude = (e, level) => avg(e.magnitudeBaseLow, e.magnitudeBaseHigh) + avg(e.magnitudeLevelBase, e.magnitudeLevelHigh) * Math.floor(level / Math.max(1, e.magnitudePerLevel));
// rollDuration (effects.js): base + mod * max(1, floor(level / per)).
export const durationRounds = (e, level) => e.durationBase + e.durationMod * Math.max(1, Math.floor(level / Math.max(1, e.durationPerLevel)));
export const chanceAt = (e, level) => e.chanceBase + e.chanceMod * Math.floor(level / Math.max(1, e.chancePerLevel));

// Expected share of damage that survives savingThrow (spellcast.js) for a given saving chance S (5..95).
export function saveShare(S) {
  let t = 0;
  for (let roll = 1; roll <= 100; roll++) {
    let pct = 100;
    if (roll <= S) pct = S - 20 <= roll ? 100 - 5 * (S - roll) : 0;
    t += Math.max(0, Math.min(100, pct));
  }
  return t / 10000;
}
// The audit's reference target: a normal-tolerance enemy with Willpower 50 (saving 50 + 5 = 55).
export const REF_TARGET = { isPlayer: false, career: {}, stats: { willpower: 50 }, activeEffects: [] };
export function refSaveShare(element) {
  const flag = [EFFECT_FLAGS.Fire, EFFECT_FLAGS.Frost, EFFECT_FLAGS.Poison, EFFECT_FLAGS.Shock, EFFECT_FLAGS.Magic][element] ?? EFFECT_FLAGS.Magic;
  const sc = savingChance(element, flag, REF_TARGET, 0, 0);
  return sc.immune ? 0 : saveShare(sc.chance);
}

const isDH = (e) => e.type === 4 && e.subType === 0;
const isCDH = (e) => e.type === 1 && e.subType === 0;
const isTH = (e) => e.type === 11 && e.subType === 8;
const live = (sp) => sp.effects.filter((e) => e && (e.type > -1 || e.key));
const keyOf = (e) => `${e.type},${e.subType & 0xff}`;
const nameOf = (e) => { const d = effectByKey(keyOf(e)); return d ? `${d.group ?? d.name ?? keyOf(e)}${d.subgroup ? ' ' + d.subgroup : ''}` : keyOf(e); };

// Health damage one cast deals at `level` before saves and multipliers: instant damage plus every DoT round.
export function damagePerCast(sp, level) {
  let instant = 0, dot = 0;
  for (const e of live(sp)) {
    if (isDH(e) || isTH(e)) instant += expectedMagnitude(e, level);
    if (isCDH(e)) dot += expectedMagnitude(e, level) * durationRounds(e, level);
  }
  return { instant, dot, total: instant + dot };
}

export function allRecords() {
  const book = readSpellsStd(fs.readFileSync(stdPath)).map((s) => ({ ...s, source: 'SPELLS.STD' }));
  const bunny = bunnySpells().map((s) => ({ ...s, source: 'bunny' }));
  const sig = PATHS.map((p) => ({ ...signatureSpell(p.id), source: `signature:${p.id}` }));
  const disc = DISCIPLINES.map((d) => ({ ...buildCustomSpell({ name: d.id, element: d.element, rangeType: d.range, slots: d.slots, index: -1 }), source: `discipline:${d.id} vitae=${d.vitae} cd=${d.cooldownS}s` }));
  return [...book, ...bunny, ...sig, ...disc];
}

function csv(rows) {
  const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return rows.map((r) => r.map(q).join(',')).join('\n') + '\n';
}

function main() {
  const recs = allRecords();
  const head = ['source', 'index', 'name', 'element', 'rangeType', 'effects', 'schools', 'gold',
    ...SKILL_STEPS.map((s) => `sp_offline_s${s}`), ...SKILL_STEPS.map((s) => `sp_online_s${s}`), 'classic_enchant_cost_s50',
    ...LEVELS.map((l) => `dmg_L${l}`), 'dot_share_L30', 'save_share_vsWil50', 'cast_interval_s_rate1',
    'dmg_per_sp_L10_s50', 'dmg_per_sp_L20_s75', 'dmg_per_sp_L30_s100', 'dmg_per_sp_L45_s140_online', 'dps_L30_rate1_aftersave'];
  const rows = [head];
  const fxHead = ['source', 'index', 'spell', 'slot', 'key', 'effect', 'school', 'cost_skill_row',
    'dur_A', 'dur_B', 'dur_off', 'ch_A', 'ch_B', 'ch_off', 'mag_A', 'mag_B', 'mag_off',
    'durationBase', 'durationMod', 'durationPerLevel', 'chanceBase', 'chanceMod', 'chancePerLevel',
    'magBaseLow', 'magBaseHigh', 'magLevelLow', 'magLevelHigh', 'magPerLevel', 'gold', 'sp_offline_s50', 'sp_offline_s100'];
  const fxRows = [fxHead];
  for (const sp of recs) {
    const fx = live(sp);
    if (!fx.length) continue;
    const gold = calculateCastCost(sp, casterAt(50), { portMods: false, online: false }).gold;
    const off = SKILL_STEPS.map((s) => costAt(sp, s, false));
    const on = SKILL_STEPS.map((s) => costAt(sp, s, true));
    const dmg = LEVELS.map((l) => damagePerCast(sp, l).total);
    const d30 = damagePerCast(sp, 30);
    const share = sp.rangeType === 0 ? 1 : refSaveShare(sp.element);
    const dpm = (l, s, online) => { const d = damagePerCast(sp, l).total; return d > 0 ? (d / costAt(sp, s, online)).toFixed(2) : ''; };
    rows.push([sp.source, sp.index, sp.name, sp.element, TARGET_TYPES[sp.rangeType] ?? sp.rangeType,
      fx.map(nameOf).join(' + '), [...new Set(fx.map((e) => SKILL_NAMES[effectSchool(e)] ?? '?'))].join('/'), gold,
      ...off, ...on, classicCastingCost(sp, () => 50, { online: false }),
      ...dmg.map((v) => (v ? v.toFixed(1) : '')), d30.total ? (d30.dot / d30.total).toFixed(2) : '', share.toFixed(3), CAST_RECOVER_S,
      dpm(10, 50, false), dpm(20, 75, false), dpm(30, 100, false), dpm(45, 140, true),
      d30.total ? ((d30.total * share) / CAST_RECOVER_S).toFixed(1) : '']);
    fx.forEach((e, i) => {
      const row = EFFECT_COST_TABLE[keyOf(e)];
      const c = (k) => row?.[k] ? [row[k].A, row[k].B, row[k].offset] : ['', '', ''];
      const g = effectCost(e, () => 50, { online: false }).gold;
      fxRows.push([sp.source, sp.index, sp.name, i, keyOf(e), nameOf(e), SKILL_NAMES[effectSchool(e)] ?? '?', row ? SKILL_NAMES[row.skill] : 'none(free)',
        ...c('duration'), ...c('chance'), ...c('magnitude'),
        e.durationBase, e.durationMod, e.durationPerLevel, e.chanceBase, e.chanceMod, e.chancePerLevel,
        e.magnitudeBaseLow, e.magnitudeBaseHigh, e.magnitudeLevelBase, e.magnitudeLevelHigh, e.magnitudePerLevel,
        g, effectCost(e, () => 50, { online: false }).sp, effectCost(e, () => 100, { online: false }).sp]);
    });
  }
  fs.writeFileSync(path.join(OUT, 'spells.csv'), csv(rows));
  fs.writeFileSync(path.join(OUT, 'spell_effects.csv'), csv(fxRows));
  console.log(`spells.csv: ${rows.length - 1} spells; spell_effects.csv: ${fxRows.length - 1} effects`);
  console.log('target cost multipliers', JSON.stringify(TARGET_COST_MULT), 'ref save share (magic, wil 50)', refSaveShare(ELEMENTS.Magic).toFixed(3));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
