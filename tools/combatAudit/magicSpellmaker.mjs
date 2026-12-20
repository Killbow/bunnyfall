// Combat audit (MAG): which custom spells the Spell Maker legitimately allows that are cheap for their damage.
// Every price is production calculateCastCost; every damage number is checked against production applySpell.
//   node tools/combatAudit/magicSpellmaker.mjs [--n=1000 | --n 1000]
// Writes docs/archive/combat-audit/data/spellmaker_best.csv.
// Cross-validation 2026-11-30 (work/XV-tools-bench.md): best() searches 1..3 effect slots (the Spell Maker allows the same
// effect three times, spellMakerWindow.js:397-445, MAX_EFFECTS_PER_SPELL 3), and the measured column casts as a PLAYER
// on the row's lane, so online rows carry schoolPotency (1.40x at effective 140). Default --n is 1000 (the committed CSV).
// Fix plan R3.5 (2026-12-01, D5/D6): a made spell is priced as a PLAYER at the row's level (customEffectCost: per-level
// parts at the caster's level, unrounded, per-round effects by total output, duplicate weights, rounded up once), so
// sp() takes the level and best() searches the real-valued (sp, damage) frontier with each slot's duplicate weight.
import fs from 'node:fs';
import path from 'node:path';
import { calculateCastCost, customEffectCost, TARGET_COST_MULT, CAST_COST_FLOOR } from '../../src/magic/spellcost.js';
import { duplicateWeights } from '../../src/combat/balance/spells.js';
import { buildCustomSpell, SPINNER_RANGES } from '../../src/magic/spellMaker.js';
import { applySpell, tickActiveEffects } from '../../src/magic/effects.js';
import { schoolPotency } from '../../src/magic/spellPower.js';
import { rawSkillForEffective } from '../../src/characters/skillSoftcap.js';
import { SKILLS } from '../../src/characters/skills.js';
import { casterAt, expectedMagnitude, durationRounds, chanceAt, refSaveShare, REF_TARGET, allRecords } from './magicCatalogue.mjs';
import { mulberry } from '../heroMeasure.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const nArg = process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? (process.argv.includes('--n') ? process.argv[process.argv.indexOf('--n') + 1] : null);
const N = Number(nArg ?? 1000) || 1000;
const RANGE = { touch: 1, range: 2, areaCaster: 3, areaRange: 4 };

const spellOf = (slots, rangeType, element = 4) => buildCustomSpell({ slots, rangeType, element, name: 'audit', index: -999 });
const DH = (s) => ({ type: 4, subType: 0, settings: s });
const CDH = (s) => ({ type: 1, subType: 0, settings: s });
const DIS = (s) => ({ type: 5, subType: 255, settings: s });
const mag = (lo, hi, llo, lhi, per) => ({ magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: llo, magnitudeLevelHigh: lhi, magnitudePerLevel: per });
const dur = (b, m, p) => ({ durationBase: b, durationMod: m, durationPerLevel: p });
const ch = (b, m, p) => ({ chanceBase: b, chanceMod: m, chancePerLevel: p });
export const spellOfSlots = (slots, rt, el = 4) => spellOf(slots, rt, el);

// A player caster at effective `skill` (raw for the climb readers, mastered when online), as the game's player is.
export function playerCaster(skill, level, online) {
  const raw = skill > 100 ? rawSkillForEffective(skill) : skill;
  const skills = Array(35).fill(Math.min(100, skill));
  const schools = [SKILLS.Destruction, SKILLS.Mysticism, SKILLS.Thaumaturgy, SKILLS.Restoration, SKILLS.Alteration, SKILLS.Illusion];
  for (const id of schools) skills[id] = raw;
  return { isPlayer: true, level, skills, masterSkills: !!online, masteredSkills: online ? schools : [], career: {}, activeEffects: [],
    stats: { intelligence: 100, willpower: 50, speed: 50 }, health: 500, maxHealth: 500, magicka: 1e9, maxMagicka: 1e9 };
}
// Runs fn on the given lane (onlineLane.js:5 reads location.search) and restores the importer's lane.
export function onLane(online, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'location'), was = globalThis.location;
  globalThis.location = { search: online ? '?online' : '' };
  try { return fn(); } finally { if (had) globalThis.location = was; else delete globalThis.location; }
}
export const potencyAt = (skill, level, online) => onLane(online, () => schoolPotency(playerCaster(skill, level, online)));
// The production price of a spell cast by a player at effective `skill` and `level` on the given lane, no cost mods.
export const sp = (spell, skill, online, level = 30) => onLane(online, () => calculateCastCost(spell, playerCaster(skill, level, online), { portMods: false, online }).sp);
// Expected damage of a spell's Damage Health effects at `level`, each at its duplicate weight (effects.js).
export const weightedDamage = (spell, level) => {
  const w = duplicateWeights(spell.effects);
  return spell.effects.reduce((a, x, i) => a + (x.type === 4 && x.subType === 0 ? w[i] * expectedMagnitude(x, level) : 0), 0);
};

// Production check: mean health damage of `casts` casts through applySpell (and `rounds` DoT rounds) on the reference
// target, cast by a player at `skill` on the given lane (school potency applies online past 100).
export function measured(spell, level, { rounds = 0, n = N, seed = 7, skill = 100, online = false } = {}) {
  return onLane(online, () => {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const rolls = mulberry(seed * 7919 + i);
      const t = { ...REF_TARGET, health: 1e9, maxHealth: 1e9, activeEffects: [] };
      const sinks = { hurt: (k) => { total += k; } };
      applySpell(spell, level, t, sinks, rolls, { entity: playerCaster(skill, level, online) });
      for (let r = 0; r < rounds; r++) tickActiveEffects(t, sinks, rolls);
    }
    return total / n;
  });
}

function* dhGrid() {
  for (const b of [1, 2, 5, 10, 25, 50, 99]) for (let m = 0; m <= 99; m++) for (let per = 1; per <= SPINNER_RANGES.magnitudePerLevel[1]; per++) {
    // lo+hi odd gives half a point the truncated average does not price.
    yield mag(b, Math.min(100, b + 1), Math.max(1, m), Math.min(100, m + 1), per);
  }
}

// Every single Damage Health setting reduced to its (real effect sp, expected damage) Pareto frontier at the caster's
// level. A spell of k effects pays and lands each at its duplicate weight (0.5^i) and rounds the weighted sum up once,
// so a combination built from dominated settings is never better: the layers below stay Pareto frontiers.
const _frontiers = new Map();
function frontier(level, skill, online) {
  const key = `${level}|${skill}|${online}`;
  if (_frontiers.has(key)) return _frontiers.get(key);
  const pts = [];
  onLane(online, () => {
    const me = playerCaster(skill, level, online);
    for (const s of dhGrid()) {
      const e = buildCustomSpell({ slots: [DH(s)], rangeType: 0, name: 'audit', index: -999 }).effects[0];
      pts.push({ raw: customEffectCost(e, () => skill, me.level, { online }).sp, dmg: expectedMagnitude(e, level), s });
    }
  });
  const out = pareto(pts);
  _frontiers.set(key, out);
  return out;
}
function pareto(pts) {
  pts.sort((a, b) => a.raw - b.raw || b.dmg - a.dmg);
  const out = [];
  for (const p of pts) if (!out.length || p.dmg > out.at(-1).dmg) out.push(p);
  return out;
}
// Thins a frontier to at most `most` points, keeping both ends, the best damage per sp and an even spread in log sp.
function thin(front, most) {
  if (front.length <= most) return front;
  const keep = new Set([0, front.length - 1]);
  const byRatio = front.map((p, i) => [p.dmg / Math.max(1e-9, p.raw), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRatio.slice(0, most / 4)) keep.add(i);
  const lo = Math.log(Math.max(1e-3, front[0].raw)), hi = Math.log(Math.max(1e-3, front.at(-1).raw));
  let j = 0;
  for (let k = 0; k < most / 2; k++) {
    const want = Math.exp(lo + ((hi - lo) * k) / (most / 2 - 1));
    while (j < front.length - 1 && front[j].raw < want) j++;
    keep.add(j);
  }
  return [...keep].sort((a, b) => a - b).map((i) => front[i]);
}
const partsOf = (v) => { const out = []; for (let n = v; n; n = n.prev) out.unshift(n.i); return out; };
const _layers = new Map();
// Layer k holds the (raw sp, damage) frontier of spells of k + 1 effects. The single-effect frontier is exact; the
// combinations are thinned (THIN points per layer), so a multi-effect pick is the best found, not proven best.
const THIN = 600;
function layers(level, skill, online, maxSlots) {
  const key = `${level}|${skill}|${online}|${maxSlots}`;
  if (_layers.has(key)) return _layers.get(key);
  const F = frontier(level, skill, online);
  const first = F.map((f, i) => ({ raw: f.raw, dmg: f.dmg, i, prev: null }));
  const all = [first];
  const base = thin(first, THIN);
  for (let k = 1; k < maxSlots; k++) {
    const w = duplicateWeights(Array.from({ length: k + 1 }, () => ({ type: 4, subType: 0 })))[k];
    const next = [];
    for (const v of thin(all.at(-1), THIN)) for (const f of base) next.push({ raw: v.raw + w * f.raw, dmg: v.dmg + w * f.dmg, i: f.i, prev: v });
    all.push(pareto(next));
  }
  _layers.set(key, all);
  return all;
}

// The best custom Damage Health spell of 1..maxSlots effects: by damage per sp, or by damage under an sp budget.
export function best(rangeType, level, skill, online, { budget = Infinity, metric = 'perSp', maxSlots = 3 } = {}) {
  const F = frontier(level, skill, online);
  const m = TARGET_COST_MULT[rangeType] ?? 1;
  const costOf = (raw) => Math.max(CAST_COST_FLOOR, Math.ceil(raw * m - 1e-9));
  let top = null;
  layers(level, skill, online, maxSlots).forEach((layer, k) => {
    for (const v of layer) {
      const cost = costOf(v.raw);
      if (cost > budget) continue;
      const score = metric === 'perSp' ? v.dmg / cost : v.dmg;
      if (!top || score > top.score + 1e-12 || (Math.abs(score - top.score) <= 1e-12 && cost < top.cost)) top = { score, cost, dmg: v.dmg, v, slots: k + 1 };
    }
  });
  if (!top) return null;
  const settings = partsOf(top.v).map((i) => F[i].s);
  const spell = spellOf(settings.map((s) => DH(s)), rangeType);
  const check = sp(spell, skill, online, level);
  if (check !== top.cost) throw Error(`best(): frontier cost ${top.cost} != calculateCastCost ${check}`);
  return { score: top.score, spell, cost: top.cost, dmg: top.dmg, s: settings[0], settings, slots: top.slots };
}

export function main() {
const rows = [['case', 'level', 'skill', 'online', 'rangeType', 'settings', 'sp', 'expected_dmg_nosave', 'dmg_per_sp', 'measured_applySpell_vsWil50', 'note', 'school_potency']];
const fmt = (s) => JSON.stringify(s).replace(/"/g, '');
function push(name, level, skill, online, rangeType, spell, note = '', rounds = 0) {
  const cost = sp(spell, skill, online, level);
  const w = duplicateWeights(spell.effects);
  const e = spell.effects.filter((x) => x.type > -1);
  let dmg = 0;
  spell.effects.forEach((x, i) => {
    if (x.type === 4) dmg += w[i] * expectedMagnitude(x, level);
    if (x.type === 1) dmg += w[i] * expectedMagnitude(x, level) * Math.min(rounds + 1, durationRounds(x, level));
  });
  const m = measured(spell, level, { rounds, n: Math.min(N, 1000), skill, online });
  rows.push([name, level, skill, online, rangeType, e.map((x) => `${x.type},${x.subType & 0xff}:${fmt({ d: [x.durationBase, x.durationMod, x.durationPerLevel], c: [x.chanceBase, x.chanceMod, x.chancePerLevel], m: [x.magnitudeBaseLow, x.magnitudeBaseHigh, x.magnitudeLevelBase, x.magnitudeLevelHigh, x.magnitudePerLevel] })}`).join(' | '),
    cost, dmg.toFixed(1), (dmg / cost).toFixed(2), m.toFixed(1), note, potencyAt(skill, level, online).toFixed(2)]);
  return { cost, dmg, m };
}

const LV = [1, 10, 20, 30, 45];
const SK = [[50, false], [75, false], [100, false], [140, true]];
const out = [];
for (const L of LV) for (const [S, on] of SK) {
  for (const [rn, rt] of Object.entries(RANGE)) {
    const a = best(rt, L, S, on, { maxSlots: 1 });
    push(`DH best dmg/sp (${rn})`, L, S, on, rt, a.spell, 'single Damage Health, any settings');
    const b = best(rt, L, S, on, { budget: 300, metric: 'dmg', maxSlots: 1 });
    if (b) push(`DH biggest cast <=300sp (${rn})`, L, S, on, rt, b.spell, 'single Damage Health, cost <= 300 (INT 100 x3)');
    const a3 = best(rt, L, S, on, { maxSlots: 3 });
    push(`DH best dmg/sp, 1-3 effects (${rn})`, L, S, on, rt, a3.spell, `${a3.slots} Damage Health effect(s), any settings`);
    const b3 = best(rt, L, S, on, { budget: 300, metric: 'dmg', maxSlots: 3 });
    if (b3) push(`DH biggest cast <=300sp, 1-3 effects (${rn})`, L, S, on, rt, b3.spell, `${b3.slots} Damage Health effect(s), cost <= 300 (INT 100 x3)`);
  }
}

// Truncation tricks the price ignores (spellcost.js component: trunc(plus / per) and trunc((lo + hi) / 2)).
for (const L of [20, 30, 40, 45]) {
  const free = spellOf([DH(mag(1, 2, 19, 20, 20))], 2);
  push('free per-level magnitude: plus 19.5/20 lv priced 0', L, 100, false, 2, free, 'magnitudeLevel 19-20 per 20 levels: trunc(19/20)=0 gold');
  const triple = spellOf([DH(mag(1, 2, 19, 20, 20)), DH(mag(1, 2, 19, 20, 20)), DH(mag(1, 2, 19, 20, 20))], 2);
  push('three zero-sp Damage Health effects', L, 100, false, 2, triple, 'each effect truncs to 0 sp; whole spell hits the 5 sp floor');
  const tripleOn = spellOf([DH(mag(1, 2, 1, 2, 1)), DH(mag(1, 2, 1, 2, 1)), DH(mag(1, 2, 1, 2, 1))], 2);
  push('three zero-sp Damage Health effects (online 140)', L, 140, true, 2, tripleOn, 'gold 48 per effect < 56: 0 sp each at effective 140 online');
}
// The biggest legal single spells.
for (const L of [10, 20, 30, 45]) {
  const max = spellOf([DH(mag(100, 100, 100, 100, 1))], 2);
  push('max Damage Health 100+100/lv at range', L, 100, false, 2, max, 'spinner maxima');
  push('max Damage Health 100+100/lv at range', L, 140, true, 2, max, 'spinner maxima');
  const max3 = spellOf([DH(mag(100, 100, 100, 100, 1)), DH(mag(100, 100, 100, 100, 1)), DH(mag(100, 100, 100, 100, 1))], 2);
  push('3x max Damage Health at range', L, 140, true, 2, max3, 'three max effects');
}
// Continuous Damage: the price of duration is tiny next to the damage of rounds, and the first round lands at once.
for (const L of [10, 20, 30, 45]) {
  const dot = spellOf([CDH({ ...mag(1, 2, 99, 100, 1), ...dur(1, 1, 1) })], 2);
  push('Continuous Damage 99.5/lv, 1+1/lv rounds: first round only', L, 100, false, 2, dot, 'rounds=0: just the assignment round', 0);
  push('Continuous Damage 99.5/lv, 1+1/lv rounds: 12 rounds (60 s)', L, 100, false, 2, dot, '12 ticks after the first (one tick per 5 s magic round)', 12);
  const cheap = spellOf([CDH({ ...mag(1, 2, 19, 20, 20), ...dur(1, 19, 20) })], 2);
  push('Continuous Damage, all per-level parts priced 0, 12 rounds', L, 100, false, 2, cheap, 'trunc tricks on magnitude and duration', 12);
}
// Disintegrate: chance priced on trunc(mod / per); a hit removes all remaining health (effects.js isDisintegrate).
for (const L of [10, 20, 30, 45]) {
  for (const [S, on] of SK) {
    const d = spellOf([DIS(ch(1, 99, 20))], 2);
    const dd = spellOf([DIS(ch(1, 99, 10))], 2);
    const chance = chanceAt(d.effects[0], L), chance2 = chanceAt(dd.effects[0], L);
    rows.push(['Disintegrate 1+99/20lv', L, S, on, 2, fmt(d.effects[0]), sp(d, S, on, L), `chance ${Math.min(100, chance)}%`, '', '', `save: full only when roll < saving-20 (${(refSaveShare(4) * 100).toFixed(0)}% mean dmg share vs Wil 50)`]);
    rows.push(['Disintegrate 1+99/10lv', L, S, on, 2, fmt(dd.effects[0]), sp(dd, S, on, L), `chance ${Math.min(100, chance2)}%`, '', '', 'kills any target but Sifrit when it lands']);
  }
  // Production kill rate: applySpell on a 300-health Willpower-50 target, counting the whole-health hurt.
  const d = spellOf([DIS(ch(1, 99, 20))], 2);
  let kills = 0;
  for (let i = 0; i < N; i++) {
    const t = { ...REF_TARGET, health: 300, maxHealth: 300, activeEffects: [] };
    applySpell(d, L, t, { hurt: (n, o) => { if (o?.whole) kills++; } }, mulberry(31 * i + 5), { entity: casterAt(100, L) });
  }
  rows.push(['Disintegrate 1+99/20lv measured kill rate', L, 100, false, 2, fmt(d.effects[0]), sp(d, 100, false, L), '', '', `${((100 * kills) / N).toFixed(1)}% of ${N} casts kill`, 'production applySpell, Wil 50 target']);
  // S4.2: Disintegrate refuses marked foes (boss, elite, champion, raid leader, Hunter's Mark) and targets above the caster's level.
  for (const [name, extra] of [['elite', { eliteFoe: true }], ['champion', { champion: 'stalwart' }], [`level ${L + 1}`, { level: L + 1 }]]) {
    let k = 0;
    for (let i = 0; i < N; i++) {
      const t = { ...REF_TARGET, health: 300, maxHealth: 300, activeEffects: [], ...extra };
      applySpell(d, L, t, { hurt: (n, o) => { if (o?.whole) k++; } }, mulberry(31 * i + 5), { entity: casterAt(100, L) });
    }
    rows.push([`Disintegrate 1+99/20lv kill rate vs ${name}`, L, 100, false, 2, fmt(d.effects[0]), sp(d, 100, false, L), '', '', `${((100 * k) / N).toFixed(1)}% of ${N} casts kill`, 'production applySpell, Wil 50 target']);
  }
}
// Defensive self spells priced the same way (Restoration, Alteration): heal, regenerate, shield.
const HEAL = (s) => ({ type: 10, subType: 8, settings: s });
const REGEN = (s) => ({ type: 18, subType: 255, settings: s });
const SHIELD = (s) => ({ type: 35, subType: 255, settings: s });
for (const L of [10, 20, 30, 45]) for (const [S, on] of [[100, false], [140, true]]) {
  const h = spellOf([HEAL(mag(1, 2, 99, 100, 10))], 0);
  const hm = spellOf([HEAL(mag(100, 100, 100, 100, 1))], 0);
  const rg = spellOf([REGEN({ ...mag(1, 2, 99, 100, 1), ...dur(1, 1, 1) })], 0);
  const sh = spellOf([SHIELD({ ...mag(1, 2, 99, 100, 1), ...dur(1, 1, 1) })], 0);
  const heal = (x) => expectedMagnitude(x.effects[0], L);
  rows.push(['self Heal Health 1-2 + 99.5 per 10 lv', L, S, on, 0, fmt(h.effects[0]), sp(h, S, on, L), heal(h).toFixed(1), (heal(h) / sp(h, S, on, L)).toFixed(1), '', 'heal points, not damage']);
  rows.push(['self Heal Health max 100+100/lv', L, S, on, 0, fmt(hm.effects[0]), sp(hm, S, on, L), heal(hm).toFixed(1), (heal(hm) / sp(hm, S, on, L)).toFixed(1), '', 'heal points']);
  rows.push(['self Regenerate 99.5/lv per round, 1+1/lv rounds', L, S, on, 0, fmt(rg.effects[0]), sp(rg, S, on, L), `${heal(rg).toFixed(0)}/round x ${durationRounds(rg.effects[0], L)} rounds`, '', '', 'magnitude B coefficient is 8 (spellcost.js 18,255)']);
  rows.push(['self Shield 99.5/lv pool, 1+1/lv rounds', L, S, on, 0, fmt(sh.effects[0]), sp(sh, S, on, L), `pool ${heal(sh).toFixed(0)} x ${durationRounds(sh.effects[0], L)} rounds`, '', '', 'Alteration; pool scales with potency past 100']);
}

// R3.5 acceptance: at L30, the best made Damage Health (1..3 effects, any range type) per sp against Fireball's (SPELLS.STD,
// per target) at the same skill and lane: at most 2x.
const FIREBALL = allRecords().find((x) => x.source === 'SPELLS.STD' && /^fireball$/i.test(x.name));
const check = [];
for (const [S, on] of SK) {
  const L = 30;
  const fbSp = sp(FIREBALL, S, on, L), fbDmg = expectedMagnitude(FIREBALL.effects[0], L);
  let top = null;
  for (const [rn, rt] of Object.entries(RANGE)) { const b = best(rt, L, S, on, { maxSlots: 3 }); if (!top || b.score > top.score) top = { ...b, rn }; }
  const ratio = top.score / (fbDmg / fbSp);
  check.push({ skill: S, online: on, fireballSp: fbSp, fireballPerSp: +(fbDmg / fbSp).toFixed(2), bestPerSp: +top.score.toFixed(2), bestRange: top.rn, bestSlots: top.slots, ratio: +ratio.toFixed(2), ok: ratio <= 2 });
  rows.push([`R3.5 check: best made dmg/sp (1-3 effects, ${top.rn}) / Fireball`, L, S, on, RANGE[top.rn], fmt(top.s), top.cost, top.dmg.toFixed(1), top.score.toFixed(2), '', `Fireball ${fbSp} sp, ${(fbDmg / fbSp).toFixed(2)}/sp; ratio ${ratio.toFixed(2)} (<= 2)`]);
}
console.error(JSON.stringify({ r35: check, allWithin2x: check.every((c) => c.ok) }, null, 1));

for (const r of rows) while (r.length < rows[0].length) r.push('');
fs.writeFileSync(path.join(ROOT, 'docs/archive/combat-audit/data/spellmaker_best.csv'), rows.map((r) => r.join(';')).join('\n') + '\n');
console.log(rows.map((r) => r.join(' ; ')).join('\n'));
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) main();
