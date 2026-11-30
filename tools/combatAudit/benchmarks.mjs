#!/usr/bin/env node
// Combat audit (diagnostic only): representative builds x progression tiers, seeded, through production code.
// Every blow is rolled by the game's own calculateAttackDamage (PCAAO + RRI + melee rework installed as the game
// installs them, via meleeCore.mjs); every spell is priced by calculateCastCost and landed by applySpell /
// tickActiveEffects; boss hit caps are the game's staffBossHit / sifritTitanDamage; party toughness is partyToughness.
// Layers that need a fully dressed character (item rolls, blow registries) are COMPOSED as multipliers taken from the
// production constants and the EQP ladder (stated per row in LAYERS below): those rows are theoretical, not measured.
// Run: node tools/combatAudit/benchmarks.mjs [--n 100]  -> docs/combat-audit/data/benchmarks.csv + markdown on stdout.
import fs from 'node:fs';
import path from 'node:path';
import { makePlayer, makeWeapon, makeFoe, swingPeriod, mulberry32 } from './meleeCore.mjs';
import { calculateAttackDamage } from '../../src/combat/formulas.js';
import { playerAttackOptions } from '../../src/combat/playerWeapon.js';
import { buildAt } from '../heroMeasure.mjs';
import { calculateCastCost, registerSpellCostMod } from '../../src/magic/spellcost.js';
import { registerSpellPowerMod } from '../../src/magic/spellPower.js';
import { castRate, registerCastSpeedMod } from '../../src/magic/castSpeed.js';
import { CAST_RECOVER_S } from '../../src/combat/fpsSpellCasting.js';
import { applySpell, tickActiveEffects } from '../../src/magic/effects.js';
import { staffBossHit, STAFF_BOSS_SPELL_TAKEN } from '../../src/characters/eliteFoes.js';
import { sifritTitanDamage, SIFRIT_HP_PER_PLAYER, SIFRIT_SPELL_TAKEN } from '../../src/systems/sifrit/sifritLaw.js';
import { partyToughness } from '../../src/party/partyScale.js';
import { BLOW_TOPS } from '../../src/characters/powerCeiling.js';
import { SKILLS } from '../../src/characters/skills.js';
import { allRecords, REF_TARGET } from './magicCatalogue.mjs';
import { best, spellOfSlots } from './magicSpellmaker.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 100;
const T = 300;                    // seconds simulated per fight
const WINDOWS = [5, 15, 60, 300];
const ROUND_S = 5;                // one magic round (DoT tick, regen) = 5 real seconds online and offline

// --- tiers -----------------------------------------------------------------------------------------------------
// new/early/mid/end: heroMeasure.buildAt stats, weapon metal and skills for that level, no item layers (production only).
// opt: L30 online, effective skill 140 (raw 200 mastered), all stats 100, Daedric, realistic item + registry layers.
// extreme: L45 online, stats 115 (Firmament statMax), crit 140, every blow registry at its BLOW_TOPS ceiling.
// Representative foe HP = the native encounter pool median (ENM 2.2: 19.5 / 64.9 / 99.6 / 115.4 / 139 at L1/10/20/30/40).
const TIERS = [
  { id: 'new', L: 1, repHp: 20 }, { id: 'early', L: 5, repHp: 40 }, { id: 'mid', L: 15, repHp: 82 },
  { id: 'end', L: 30, repHp: 115 }, { id: 'opt', L: 30, repHp: 115, online: true }, { id: 'extreme', L: 45, repHp: 139, online: true, all: true },
];
function tierStats(t) {
  if (!t.online) { const B = buildAt(t.L); return { B, str: B.STR, skill: B.LB, crit: B.crit, mat: B.wmat, s: { agility: B.AGI, endurance: B.END, speed: B.SPD, luck: B.LUC, willpower: B.WIL, intelligence: Math.max(50, B.STR) } }; }
  const v = t.all ? 115 : 100;
  return { B: buildAt(30), str: v, skill: 140, crit: t.all ? 140 : 100, mat: 9, s: { agility: v, endurance: v, speed: v, luck: t.all ? 100 : 75, willpower: v, intelligence: v } };
}

// --- composed layers (theoretical rows) ----------------------------------------------------------------------------
// items: EQP ladder step 2 -> step 5 (legendary damage 38% + 3 perfect gems 25% + heirloom gen 5) = 39.47 / 28 = x1.41 on
//        the whole blow (the melee-rework row is already in the production roll).
// opt registries (sustained, realistic): sigil 12 (always on), sets +30, loot lines +25, firmament +30, mastery +40
//        (Long Blade / Archery past 100: unconditional, weaponMastery.js), martial +15 (Blademaster 5 stacks).
// extreme: every registry at BLOW_TOPS (needs every conditional line live at once: unaware, first hit, execute ...).
const top = (k) => 1 + BLOW_TOPS[k] / 100;
const LAYERS = {
  none: { mult: 1, note: 'production roll only' },
  items: { mult: 1.41, note: 'EQP item roll stack x1.41' },
  opt: { mult: 1.41 * 1.12 * 1.30 * 1.25 * 1.30 * 1.40, note: 'items x1.41, sigil 12, sets 30, loot 25, firmament 30, mastery 40' },
  optMartial: { mult: 1.41 * 1.12 * 1.30 * 1.25 * 1.30 * 1.40 * 1.15, note: 'opt + martial Blademaster 15' },
  ceiling: { mult: 1.41 * ['sigil', 'sets', 'loot', 'firmament', 'mastery', 'martial'].reduce((a, k) => a * top(k), 1), note: 'items x1.41 x BLOW_MOST 43.18 (every registry at its top)' },
};

// --- spell kit (opt / extreme casters), the documented caps, registered like the game's mods ---------------------
let KIT = null;
registerSpellPowerMod('bench-kit', () => KIT?.power ?? 0);
registerSpellCostMod('bench-kit-loot', (e, sp) => (KIT ? (sp * 50) / 100 : sp));
registerSpellCostMod('bench-kit-firm', (e, sp) => (KIT ? (sp * 75) / 100 : sp));
registerCastSpeedMod('bench-kit', () => KIT?.castSpeed ?? 0);
const STD = allRecords().filter((s) => s.source === 'SPELLS.STD');
const FIREBALL = STD.find((s) => /^fireball$/i.test(s.name));
const DOT = spellOfSlots([{ type: 1, subType: 0, settings: { magnitudeBaseLow: 1, magnitudeBaseHigh: 2, magnitudeLevelBase: 99, magnitudeLevelHigh: 100, magnitudePerLevel: 1, durationBase: 1, durationMod: 1, durationPerLevel: 1 } }], 2);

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
  return { isPlayer: true, _online: !!t.online, masterSkills: !!t.online, masteredSkills: t.online ? [SKILLS.Destruction] : [], level: t.L,
    stats: { intelligence: st.s.intelligence, willpower: st.s.willpower, speed: st.s.speed }, skills, career: {}, activeEffects: [],
    health: 500, maxHealth: 500, magicka: max, maxMagicka: max };
}
function stream(build, t, seed) {
  const rng = mulberry32(seed);
  Math.random = rng;
  const st = tierStats(t);
  const ev = [];
  const foe = makeFoe('monster_av0', t.L);
  const mult = LAYERS[build.layers?.(t) ?? 'none'].mult;
  const statsO = { ...st.s };
  let weapon = null, skill = st.skill;
  if (build.beast) { for (const k of ['strength', 'agility', 'endurance', 'speed']) statsO[k] = Math.min(t.online ? 115 : 100, (statsO[k] ?? 50) + 40); skill = Math.min(t.online ? 140 : 100, skill) + 30; }
  if (build.vampire) for (const k of ['strength', 'willpower', 'agility', 'speed']) statsO[k] = Math.min(t.online ? 115 : 100, (statsO[k] ?? 50) + 20);
  if (build.weapon != null) weapon = makeWeapon(build.weapon, st.mat);
  const str = build.beast ? statsO.strength : (build.vampire ? statsO.strength : st.str);
  const player = makePlayer({ str, skill, level: t.L, weapon, statsO, crit: st.crit });
  if (build.beast) player.isInBeastForm = true;
  const blow = (at, opener) => {
    if (weapon) weapon.currentCondition = weapon.maxCondition;
    foe.health = foe.maxHealth * 0.75;
    const opts = playerAttackOptions(weapon, build.ranged ? 'StrikeDown' : STRIKES[Math.floor(rng() * 6)], opener ? 100 : 0, rng);
    let d = calculateAttackDamage(player, foe, { ...opts, weaponAnimTime: 0, dfRand: () => Math.floor(rng() * 32768) });
    if (d > 0 && opener) d *= 2;    // playerWeapon.js:408 sneak double on an unaware foe (the x3 backstab is in the core)
    ev.push([at, d * mult, 'blow']);
  };
  // magic side
  const kit = t.online && build.spells ? { power: 80, castSpeed: 45 } : null;
  KIT = kit;
  const me = build.spells ? caster(t, st, kit) : null;
  const rot = build.spells ? build.spells(t, st) : null;
  const castGap = me ? 0.2 + CAST_RECOVER_S / castRate(me) : 0;
  const target = { ...REF_TARGET, health: 1e9, maxHealth: 1e9, activeEffects: [] };
  const sinks = { hurt: (n) => { if (n > 0) ev.push([now, n, 'spell']); } };
  let now = 0, casts = 0, nextRound = ROUND_S, n = 0;
  const period = build.ranged ? ((10 * (100 - Math.min(100, statsO.speed)) + 800) / 980 + 7 * 0.0625) : (weapon !== undefined ? swingPeriod(player, weapon, statsO.speed).framed : 1);
  const hitAt = build.ranged ? 5 * 0.0625 : swingPeriod(player, weapon, statsO.speed).hitAt;
  while (now < T) {
    if (now >= nextRound) { tickActiveEffects(target, sinks, rng); if (me && kit) me.magicka = Math.min(me.maxMagicka, me.magicka + me.maxMagicka * 0.01); nextRound += ROUND_S; continue; }
    const sp = me ? rot(casts, me) : null;
    const cost = sp ? calculateCastCost(sp, me).sp : Infinity;
    if (sp && me.magicka >= cost) {
      me.magicka -= cost; casts++;
      const at = now + 0.2;
      const save = now; now = at;
      applySpell(sp, t.L, target, sinks, rng, { entity: me, cast: { cost } });
      now = save + castGap;
      continue;
    }
    if (build.weapon === undefined) { now = Math.min(nextRound, T); continue; }    // pure caster waits for a round
    if (build.discipline && n % Math.max(1, Math.round(20 / period)) === 0) ev.push([now, 32.5 + 2 * t.L, 'spell']); // Blood Fire, 20 s cd
    blow(now + hitAt, build.opener && n === 0);
    n++; now += period;
  }
  KIT = null;
  return { ev: ev.sort((a, b) => a[0] - b[0]), casts, period };
}

// --- metrics from a stream -----------------------------------------------------------------------------------------
function ttk(ev, hp, cap = null, fighters = 1, toughness = 1) {
  let left = hp;
  for (const [at, amt, kind] of ev) {
    let d = amt / toughness;
    if (cap === 'staff') d = staffBossHit((kind === 'spell' ? STAFF_BOSS_SPELL_TAKEN : 1) * d, hp, fighters);
    if (cap === 'sifrit') d = sifritTitanDamage({ sifrit: true, maxHealth: hp }, staffBossHit((kind === 'spell' ? SIFRIT_SPELL_TAKEN : 1) * d, hp, fighters));
    left -= d;
    if (left <= 0) return at;
  }
  return Infinity;
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// --- builds ------------------------------------------------------------------------------------------------------
const LONGSWORD = 120, CLAYMORE = 115, DAGGER = 113, MACE = 124, DAI = 123, LONGBOW = 130;
const effSpell = (t) => best(2, t.L, t.online ? 140 : mageAt(t.L).destr, !!t.online)?.spell;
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
  { id: 'Weapon master (Longsword, martial path)', weapon: LONGSWORD, layers: (t) => (t.all ? 'ceiling' : t.online ? 'optMartial' : 'none') },
  { id: 'Heavily enchanted (Dai-katana, items only)', weapon: DAI, layers: (t) => (t.online ? 'items' : 'none') },
  { id: 'Werewolf (beast form, hand-to-hand)', weapon: null, beast: true, layers: () => 'none' },
  { id: 'Vampire (Longsword + Blood Fire)', weapon: LONGSWORD, vampire: true, discipline: true, layers: (t) => (t.online ? 'opt' : 'none') },
];

const rows = [['tier', 'level', 'build', 'layers', 'layer_mult', 'period_s', 'mean_hit', 'max_hit', ...WINDOWS.map((w) => `dps_${w}s`), 'casts_300s',
  'ttk_rep_s', 'ttk_elite_s', 'ttk_staffboss_s', 'ttk_sifrit_open_s', 'rep_hp', 'elite_hp', 'staff_hp', 'sifrit_hp', 'verification']];
const table = [];
for (const t of TIERS) for (const b of BUILDS) {
  const lay = b.layers?.(t) ?? 'none';
  const dps = WINDOWS.map(() => []), ttks = [[], [], [], []];
  let maxHit = 0, hits = 0, sum = 0, casts = 0, period = 0;
  for (let s = 0; s < N; s++) {
    const r = stream(b, t, 90001 + s * 7919 + t.L * 31);
    period = r.period; casts += r.casts;
    WINDOWS.forEach((w, i) => dps[i].push(r.ev.filter(([at]) => at <= w).reduce((a, [, d]) => a + d, 0) / w));
    for (const [, d, k] of r.ev) if (k === 'blow' && d > 0) { hits++; sum += d; if (d > maxHit) maxHit = d; } else if (d > maxHit) maxHit = d;
    ttks[0].push(ttk(r.ev, t.repHp)); ttks[1].push(ttk(r.ev, t.repHp * 5));
    ttks[2].push(ttk(r.ev, 1714, 'staff')); ttks[3].push(ttk(r.ev, SIFRIT_HP_PER_PLAYER, 'sifrit'));
  }
  const f = (v) => (Number.isFinite(v) ? +v.toFixed(2) : '>300');
  const row = [t.id, t.L, b.id, lay, +LAYERS[lay].mult.toFixed(2), +period.toFixed(3), hits ? +(sum / hits).toFixed(1) : '', +maxHit.toFixed(0),
    ...dps.map((a) => +median(a).toFixed(1)), +(casts / N).toFixed(1), ...ttks.map((a) => f(median(a))), t.repHp, t.repHp * 5, 1714, SIFRIT_HP_PER_PLAYER,
    lay === 'none' ? (b.spells && t.online ? 'measured; online spell kit: spell power 80, cost cuts 50%/25%, cast speed +45%, +75 mp, 1% mp per round' : 'measured (production code)') : `composed: ${LAYERS[lay].note}`];
  rows.push(row); table.push(row);
  process.stderr.write(`${t.id} ${b.id} done\n`);
}

// Party of four (Claymore melee, Long Bow, custom-efficient mage, tank) on shared foes at opt tier: blows divided by
// partyToughness(4); Sifrit open world HP x4 with the per-hit cap 1% of max / fighters (production staffBossHit).
const pt = TIERS.find((x) => x.id === 'opt');
const party = [BUILDS[0], BUILDS[1], BUILDS[3], BUILDS[6]];
const pr = { elite: [], sifrit: [], dps: [] };
for (let s = 0; s < N; s++) {
  const ev = party.flatMap((b, i) => stream(b, pt, 51001 + s * 97 + i).ev).sort((a, b) => a[0] - b[0]);
  pr.dps.push(ev.filter(([at]) => at <= 60).reduce((a, [, d]) => a + d, 0) / 60);
  pr.elite.push(ttk(ev, pt.repHp * 5, null, 4, partyToughness(4)));
  pr.sifrit.push(ttk(ev, SIFRIT_HP_PER_PLAYER * 4, 'sifrit', 4));
}
const partyRow = ['opt', 30, 'Party of 4 (melee, ranged, mage, tank)', 'opt', '', '', '', '', '', '', +median(pr.dps).toFixed(1), '', '', '', +median(pr.elite).toFixed(2), '', Number.isFinite(median(pr.sifrit)) ? +median(pr.sifrit).toFixed(1) : '>300',
  pt.repHp, pt.repHp * 5, '', SIFRIT_HP_PER_PLAYER * 4, `composed; toughness ${partyToughness(4)}`];
rows.push(partyRow);

const q = (v) => { const x = String(v); return /[",]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
fs.writeFileSync(path.join(ROOT, 'docs/combat-audit/data/benchmarks.csv'), rows.map((r) => r.map(q).join(',')).join('\n') + '\n');
console.log(`| tier | build | layers | mean hit | max hit | dps 5s | dps 15s | dps 60s | dps 300s | TTK rep | TTK elite | TTK staff boss | TTK Sifrit |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of [...table, partyRow]) console.log(`| ${r[0]} | ${r[2]} | ${r[3]} | ${r[6]} | ${r[7]} | ${r[8]} | ${r[9]} | ${r[10]} | ${r[11]} | ${r[13]} | ${r[14]} | ${r[15]} | ${r[16]} |`);
