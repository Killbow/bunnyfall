#!/usr/bin/env node
// COMBAT AUDIT cross-validation (XV-C, 2026-11-30): magic and boss claims of the two external specs, checked with
// production code. Diagnostic only: imports production modules, changes nothing at runtime, writes nothing.
// Run: node tools/combatAudit/xvMagicBosses.mjs   (ARENA2 from $ARENA2_PATH, else ../bunnyfall-data/ARENA2)
// Deterministic: Math.random is a seeded mulberry32 while production code runs.
import fs from 'node:fs';
import path from 'node:path';
import { mulberry } from '../heroMeasure.mjs';
import { casterAt, expectedMagnitude } from './magicCatalogue.mjs';
import { readSpellsStd } from '../../src/formats/spellsStd.js';
import { calculateCastCost, CAST_COST_FLOOR, registerSpellCostMod, registerSpellFreeCast, TARGET_COST_MULT, effectCost } from '../../src/magic/spellcost.js';
import { buildCustomSpell } from '../../src/magic/spellMaker.js';
import { duplicateWeights, SPELL_ECONOMY } from '../../src/combat/balance/spells.js';
import { applySpell, disintegrateRefuses } from '../../src/magic/effects.js';
import { spellPierce, registerSpellPierceMod } from '../../src/magic/spellPower.js';
import { savingChance, EFFECT_FLAGS } from '../../src/magic/spellcast.js';
import { tryAbsorption, effectCastingCost, absorbRefund, SPELL_ABSORPTION } from '../../src/magic/absorption.js';
import * as SL from '../../src/systems/sifrit/sifritLaw.js';
import * as EF from '../../src/characters/eliteFoes.js';
import { partyFoeLoses, partyToughness } from '../../src/party/partyScale.js';
import { CAST_RECOVER_S } from '../../src/combat/fpsSpellCasting.js';
import { installEnemyExpansion } from '../../src/mods/enemyExpansion/dexInstall.js';
import { ENEMY_BASICS, enemyDisplayName } from '../../src/characters/enemyBasics.js';
import { makeEnemyEntity, loadEnemyCareer } from '../../src/characters/enemyEntity.js';
import { castEnemySpell } from '../../src/characters/enemyCasting.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const ARENA2 = process.env.ARENA2_PATH ?? path.resolve(ROOT, '../bunnyfall-data/ARENA2');
let seeded = mulberry(20261130);
Math.random = () => seeded();
const reseed = (s) => { seeded = mulberry(s); };
const out = (s = '') => console.log(s);
const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : String(n));

const DH = (lo, hi, llo, lhi, per) => ({ type: 4, subType: 0, settings: { magnitudeBaseLow: lo, magnitudeBaseHigh: hi, magnitudeLevelBase: llo, magnitudeLevelHigh: lhi, magnitudePerLevel: per } });
const custom = (slots, rangeType = 2) => buildCustomSpell({ slots, rangeType, element: 4, name: 'xv', index: -999 });
const playerAt = (skill, level) => ({ ...casterAt(skill, level), isPlayer: true });
// Fix plan R3.5 (D5/D6): a made spell is priced as the PLAYER casting it, at the player's level (spellcost.js
// customEffectCost); past skill 100 a spell prices as at 100 on both lanes, and three copies pay their duplicate weights.
const sp = (spell, skill, online, level = 30) => calculateCastCost(spell, playerAt(skill, level), { portMods: false, online }).sp;

// ---------------------------------------------------------------------------------------------------------------
out('## 1. Cast floor and cost mods (spec B s1.1)');
{
  const cheap = custom([DH(1, 2, 1, 2, 20)], 1);
  const p = playerAt(100, 30);
  const base = calculateCastCost(cheap, p, { online: false }).sp;
  registerSpellCostMod('xv-cut', (_e, n) => n * 0.255);
  const cut = calculateCastCost(cheap, p, { online: false }).sp;
  registerSpellCostMod('xv-cut', null);
  registerSpellFreeCast('xv-free', () => true);
  const free = calculateCastCost(cheap, p, { online: false }).sp;
  registerSpellFreeCast('xv-free', null);
  // R3.5 (MAG-11): the cost mods run before the floor and together take at most COST_CUT_MOST percent off.
  out(`floor ${CAST_COST_FLOOR} (after the mods); cheap touch spell: ${base} sp; after a x0.255 cost mod: ${cut} sp; free-cast hook: ${free} sp`);
  if (cut < CAST_COST_FLOOR) throw Error(`R3.5: a cost mod took a cast under the floor (${cut} sp)`);
}

// ---------------------------------------------------------------------------------------------------------------
out('\n## 1b. Spell pierce from every source at its top (MAG-16, fix plan R3.7)');
{
  // Loot Magnus's Gaze 15, Firmament 10, Sunder 10, Psychic Lance 20 (MAG-magic.md MAG-16), registered as one mod each.
  const tops = [['xv-loot', 15], ['xv-firmament', 10], ['xv-sunder', 10], ['xv-psychic', 20]];
  for (const [k, v] of tops) registerSpellPierceMod(k, () => v);
  const me = playerAt(100, 30), foe = { isPlayer: false, career: {}, stats: { willpower: 50 }, activeEffects: [] };
  const n = spellPierce(me, foe);
  const saving = savingChance(4, EFFECT_FLAGS.Magic, foe, 0, n).chance;
  for (const [k] of tops) registerSpellPierceMod(k, null);
  out(`sum of sources ${tops.reduce((a, [, v]) => a + v, 0)}; spellPierce ${n} (cap ${SPELL_ECONOMY.PIERCE_MOST}); Wil 50 target saving ${saving} (55 with none, 5 at the old 55)`);
  if (n > 25) throw Error(`R3.7: spell pierce ${n} above 25`);
}

// ---------------------------------------------------------------------------------------------------------------
out('\n## 2. Three-slot max Damage Health (spec B s1.1, 13,800 raw)');
const MAX3 = custom([DH(100, 100, 100, 100, 1), DH(100, 100, 100, 100, 1), DH(100, 100, 100, 100, 1)], 2);
for (const L of [30, 45]) {
  const raw = MAX3.effects.reduce((s, e) => s + expectedMagnitude(e, L), 0);
  const w = duplicateWeights(MAX3.effects);
  const landed = MAX3.effects.reduce((s, e, i) => s + w[i] * expectedMagnitude(e, L), 0);
  out(`L${L}: raw ${raw}, landed at the duplicate weights (R3.5, D6) ${landed}; price at range: skill 100 offline ${sp(MAX3, 100, false, L)} sp, skill 140 online ${sp(MAX3, 140, true, L)} sp`);
}

// ---------------------------------------------------------------------------------------------------------------
out('\n## 3. Absorption of a free (Cast When Used) self-hit Fireball (spec B bug 5, spec A s3.3.2)');
const book = readSpellsStd(fs.readFileSync(path.join(ARENA2, 'SPELLS.STD')));
const fireball = book.find((s) => /^fireball$/i.test(s.name ?? ''));
out(`SPELLS.STD Fireball: index ${fireball?.index}, rangeType ${fireball?.rangeType}, effects ${fireball?.effects?.filter((e) => e.type > -1).length}`);
// S4.3: hostMagic marks a free ready's cast `free: true`; a free self-hit drinks 0, so it refunds nothing.
out('| Destruction | Fireball price (paid cast) | drink if paid | drink if free | refund per free use (applySpell, career Always) | refund per paid use |');
out('|---|---|---|---|---|---|');
for (const skill of [25, 50, 75, 85, 100]) {
  const me = { ...playerAt(skill, 30), maxMagicka: 400, magicka: 0, career: { spellAbsorptionFlags: SPELL_ABSORPTION.Always } };
  const price = calculateCastCost(fireball, me, { portMods: false, online: false }).sp;
  const e = fireball.effects.find((x) => x.type === 4);
  const drinkPaid = tryAbsorption(e, fireball.rangeType, me, { paid: price, rolls: () => 0.99 });
  const drinkFree = tryAbsorption(e, fireball.rangeType, me, { paid: 0, free: true, rolls: () => 0.99 });
  // Full production bundle loop: hostMagic's free cast passes cast { cost 0, free } and no selfCastCost (lastCastCost 0).
  const run = (cost, ctx, free = false) => { const t = { ...me, magicka: 0, health: 1000, maxHealth: 1000, activeEffects: [] }; reseed(skill); applySpell(fireball, 30, t, { hurt: () => {} }, seeded, { entity: t, cast: { cost, ...(free ? { free } : {}) } }, ctx); return t.magicka; };
  out(`| ${skill} | ${price} | ${drinkPaid} | ${drinkFree} | +${run(0, {}, true)} | +${run(price, { selfCastCost: price })} (spent ${price}) |`);
}
{
  // Every SPELLS.STD spell whose missile explodes (area at range, the one shape that lands on its caster), free use.
  const rows = [];
  for (const s of book.filter((x) => x.rangeType === 4)) for (const skill of [25, 100]) {
    const me = { ...playerAt(skill, 30), maxMagicka: 1000, magicka: 0, health: 1e6, maxHealth: 1e6, activeEffects: [], career: { spellAbsorptionFlags: SPELL_ABSORPTION.Always } };
    reseed(skill);
    applySpell(s, 30, me, { hurt: () => {} }, seeded, { entity: me, cast: { cost: 0, free: true } }, {});
    rows.push({ name: s.name, skill, gain: me.magicka });
  }
  const hi = rows.filter((r) => r.skill === 25).sort((a, b) => b.gain - a.gain);
  const lo = rows.filter((r) => r.skill === 100).sort((a, b) => b.gain - a.gain);
  out(`area-at-range STD spells (${hi.length}), magicka gained per free use: Destruction 25 max ${hi[0]?.gain} (${hi[0]?.name}), min ${hi[hi.length - 1]?.gain}; Destruction 100 max ${lo[0]?.gain} (${lo[0]?.name}), min ${lo[lo.length - 1]?.gain}; each use costs ${10} condition`);
}
{
  // Defender Destruction prices an absorbed enemy spell (DFU parity, FormulaHelper.cs:1786-1788). Online lane forced.
  const gods = book.find((s) => /gods/i.test(s.name ?? ''));
  for (const s of [fireball, gods]) {
    const e = s.effects.find((x) => x.type === 4);
    const at = (skill) => Math.max(CAST_COST_FLOOR, Math.trunc(effectCost(e, () => skill, { online: true }).sp * (TARGET_COST_MULT[s.rangeType] ?? 1)));
    out(`enemy ${s.name} absorbed by a player, online, priced at the player's Destruction: ${[50, 100, 140, 200, 300].map((k) => `${k}: ${at(k)} (refund ${absorbRefund(at(k))})`).join('; ')}`);
  }
  const e = fireball.effects.find((x) => x.type === 4);
  out(`production effectCastingCost offline at Destruction 100/140/300: ${[100, 140, 300].map((k) => effectCastingCost(e, fireball.rangeType, playerAt(k, 30))).join(' / ')}`);
}

// ---------------------------------------------------------------------------------------------------------------
out('\n## 4. Sifrit: per-write caps and a three-effect spell (spec B bug 11, spec A s3.4 item 1)');
// Door arithmetic (re-stated with the production helpers), since fix plan S2.4 (ENM-06):
//  court  = dungeonContext.js damageFoe  spell x SIFRIT_SPELL_TAKEN, no party toughness, sifritTitanDamage
//  open   = exteriorFoes.js damageFoe  spell x SIFRIT_SPELL_TAKEN, staffBossHit(1%/fighters), sifritTitanDamage
// plus guardSifritHealth (sifritLaw.js) on her own copy. Her cap is 2% of her SOLO health (sifritHitCapOf, 86) at
// any party size; before S2.4 it was 2% of her party-scaled maximum and the court divided each blow by toughness.
function sifritEntity(n) {
  const e = { isPlayer: false, career: {}, stats: { willpower: 50 }, activeEffects: [], maxHealth: 1, health: 1, level: 30 };
  EF.promoteStaffBoss(e, { hp: SL.sifritHpFor(n), sizePct: SL.SIFRIT_SIZE_PCT, name: SL.SIFRIT_NAME });
  e.sifrit = true;
  SL.guardSifritHealth(e);
  return e;
}
// `cast` (fix plan S2.5, ENM-16): the id applySpell passes with each write; the caps hold per cast, not per write.
const door = (where, e, foeKey, dmg, n, spell, cast = null) => {
  let d = spell ? Math.max(1, Math.round(dmg * SL.SIFRIT_SPELL_TAKEN)) : dmg;
  if (where === 'court') return SL.sifritTitanDamage(e, d, cast);
  d = EF.staffBossCastHit(e, d, n, cast);
  return SL.sifritTitanDamage(e, d, cast);
};
// Kill by one player's casts (other players' shares are their own writes): returns writes, casts.
function killBySpell(where, spell, level, n, { seed = 1, fighters = n } = {}) {
  reseed(seed);
  const e = sifritEntity(n), key = {};
  let casts = 0, writes = 0;
  const share = 1 / fighters;   // this player's share of her health when `fighters` do the same
  const stopAt = e.maxHealth * (1 - share);
  while (e.health > stopAt && casts < 10000) {
    casts++;
    applySpell(spell, level, e, { hurt: (k, o) => { writes++; e.health -= door(where, e, key, k, n, true, o?.cast ?? null); } }, seeded, { entity: casterAt(100, level) });
  }
  return { casts, writes, hp: e.maxHealth };
}
const TRIPLE = custom([DH(1, 2, 99, 100, 20), DH(1, 2, 99, 100, 20), DH(1, 2, 99, 100, 20)], 2);
const SINGLE = custom([DH(1, 2, 99, 100, 20)], 2);
for (const L of [30, 45]) out(`cheap effect 1-2 + 99-100 per 20 lv: ${expectedMagnitude(TRIPLE.effects[0], L)} at L${L}; triple price s100 off ${sp(TRIPLE, 100, false, L)} sp, s140 on ${sp(TRIPLE, 140, true, L)} sp; single ${sp(SINGLE, 100, false, L)} / ${sp(SINGLE, 140, true, L)} sp; 3x max DH ${sp(MAX3, 100, false, L)} / ${sp(MAX3, 140, true, L)} sp`);
const FASTEST = CAST_RECOVER_S / 2.0, PLAIN = CAST_RECOVER_S / 1.0;
out(`cast repeat: ${fmt(FASTEST, 2)} s at castRate 2.0 (clamp), ${fmt(PLAIN, 2)} s at 1.0; cap per write court n=1: ${Math.ceil(SL.sifritHpFor(1) * SL.SIFRIT_HIT_CAP)}, open n=1: ${EF.staffBossHit(1e9, SL.sifritHpFor(1), 1)}`);
out('| where | spell | L | casts to kill (solo, WIL-50 saves) | writes | writes/cast | TTK at 0.35 s (casts-1) | TTK at 0.70 s | spec |');
out('|---|---|---|---|---|---|---|---|---|');
for (const where of ['court', 'open']) for (const [name, s] of [['triple 1-2+99-100/20', TRIPLE], ['single 1-2+99-100/20', SINGLE], ['3x max DH', MAX3]]) {
  const L = 30;
  const r = killBySpell(where, s, L, 1);
  out(`| ${where} | ${name} | ${L} | ${r.casts} | ${r.writes} | ${fmt(r.writes / r.casts, 2)} | ${fmt((r.casts - 1) * FASTEST)} s | ${fmt((r.casts - 1) * PLAIN)} s | ${where === 'court' && name === '3x max DH' ? 'B: 5.60 s; A: 8.57 writes/s' : ''} |`);
}
{
  // No saves at all (55 pierce clamps saving at 5: MAG-16), court, 3 writes every cast: spec's best case.
  const hp = SL.sifritHpFor(1), cap = Math.ceil(hp * SL.SIFRIT_HIT_CAP), writes = Math.ceil(hp / cap), casts = Math.ceil(writes / 3);
  out(`no-save best case, court solo (per write, before S2.5): ${writes} capped writes, ${casts} casts, ${fmt((casts - 1) * FASTEST, 2)} s; writes per second ${fmt(3 / FASTEST, 2)}`);
  // S2.5: what ONE cast takes, no saves - three writes of one cast id against one write.
  const take = (where, writes1, mag, id) => { const e = sifritEntity(1); let t = 0; for (let k = 0; k < writes1; k++) t += door(where, e, {}, mag, 1, true, id); return t; };
  const sb = (writes1, mag, id) => { const e = { maxHealth: 166, health: 166 }; EF.promoteStaffBoss(e, {}); let t = 0; for (let k = 0; k < writes1; k++) t += EF.staffBossCastHit(e, Math.max(1, Math.round(mag * EF.STAFF_BOSS_SPELL_TAKEN)), 1, id); return t; };
  out(`one cast, no saves, effect ${expectedMagnitude(TRIPLE.effects[0], 30)} at L30 -> taken: court triple ${take('court', 3, 101, 1)} / single ${take('court', 1, 101, 2)}; open triple ${take('open', 3, 101, 3)} / single ${take('open', 1, 101, 4)}; staff boss (/10 spell) triple ${sb(3, 202, 5)} / single ${sb(1, 202, 6)}; 3x max DH court ${take('court', 3, 3100, 7)} (per write before S2.5: ${3 * Math.min(cap, Math.round(3100 * SL.SIFRIT_SPELL_TAKEN))})`);
}

{
  // Staff mini-boss outdoors (Daedra Lord x10): spell x0.1, then staffBossHit 1% of max per write (exteriorFoes.js:556-560).
  const TRIPLE10 = custom([DH(1, 2, 99, 100, 10), DH(1, 2, 99, 100, 10), DH(1, 2, 99, 100, 10)], 2);
  const SINGLE10 = custom([DH(1, 2, 99, 100, 10)], 2);
  for (const [name, s] of [['triple 1-2+99-100/10', TRIPLE10], ['single 1-2+99-100/10', SINGLE10]]) {
    reseed(3);
    const e = { isPlayer: false, career: {}, stats: { willpower: 50 }, activeEffects: [], maxHealth: 166, health: 166, level: 30 };
    EF.promoteStaffBoss(e, {});
    let casts = 0, writes = 0;
    while (e.health > 0 && casts < 10000) {
      casts++;
      applySpell(s, 30, e, { hurt: (k, o) => { writes++; e.health -= EF.staffBossCastHit(e, Math.max(1, Math.round(k * EF.STAFF_BOSS_SPELL_TAKEN)), 1, o?.cast ?? null); } }, seeded, { entity: casterAt(100, 30) });
    }
    out(`staff boss Daedra Lord x10 (${e.maxHealth} HP, cap ${EF.staffBossHit(1e9, e.maxHealth, 1)}/write), ${name} (${sp(s, 100, false)} sp s100): ${casts} casts, ${writes} writes, ${fmt((casts - 1) * FASTEST)} s at 0.35 s, ${fmt((casts - 1) * PLAIN)} s at 0.70 s`);
  }
}

{
  // MAG-05 scope: a Disintegrate kill (`whole`) on an outdoor staff boss still meets the spell share and staffBossHit
  // (exteriorFoes.js:556-560 run before the whole test at :614).
  const e = { isPlayer: false, maxHealth: 166, health: 166 };
  EF.promoteStaffBoss(e, {});
  const left = e.health, taken = EF.staffBossHit(Math.max(1, Math.round(left * EF.STAFF_BOSS_SPELL_TAKEN)), e.maxHealth, 1);
  out(`Disintegrate on an outdoor staff boss (${e.maxHealth} HP): whole ${left} -> spell share ${Math.round(left * EF.STAFF_BOSS_SPELL_TAKEN)} -> staffBossHit ${taken} (${fmt((100 * taken) / e.maxHealth)}% of max)`);
  // S4.2: applySpell now refuses a Disintegrate on any marked foe (staff boss, elite, champion, raid leader) first.
  out(`S4.2 Disintegrate refused (L30 caster): staff boss ${disintegrateRefuses(e, 30)}, wild elite ${disintegrateRefuses({ eliteFoe: true, level: 10 }, 30)}, plain foe L31 ${disintegrateRefuses({ level: 31 }, 30)}, plain foe L30 ${disintegrateRefuses({ level: 30 }, 30)}`);
}

out('\n### 4b. Party size vs solo (fix plan S2.4 accept and review focus 4): weak = 100 a blow every 0.833 s, strong = 3x max Damage Health at 0.35 s');
const SWING = 0.833;
const timeWeak = (where, n) => { const e = sifritEntity(n), w = door(where, e, {}, 100, n, false); return (Math.ceil(e.maxHealth / w) / n) * SWING; };
const timeStrong = (where, n) => { const r = killBySpell(where, MAX3, 30, n, { fighters: n, seed: 11 }); return r.casts * FASTEST; };
out('| where | n | HP | weak: party / solo time | strong: party / solo time | 1 strong + (n-1) weak: time / strong solo |');
out('|---|---|---|---|---|---|');
for (const where of ['court', 'open']) {
  const w1 = timeWeak(where, 1), s1 = timeStrong(where, 1), hp1 = SL.sifritHpFor(1);
  for (const n of [1, 2, 4, 8]) {
    const hp = SL.sifritHpFor(n), wn = timeWeak(where, n), sn = timeStrong(where, n);
    const mixed = hp / (hp1 / s1 + (n - 1) * (hp1 / w1));   // one strong fighter's rate plus n-1 weak fighters' rates
    out(`| ${where} | ${n} | ${hp} | ${fmt(wn, 1)} s / ${fmt(w1, 1)} s = ${fmt(wn / w1, 2)} | ${fmt(sn, 1)} s / ${fmt(s1, 1)} s = ${fmt(sn / s1, 2)} | ${fmt(mixed, 1)} s / ${fmt(s1, 1)} s = ${fmt(mixed / s1, 2)} |`);
  }
}
out(`cap per write: court ${SL.sifritTitanDamage(sifritEntity(4), 1e9)} at n=4 (2% of her solo ${SL.sifritHpFor(1)}), open staffBossHit ${EF.staffBossHit(1e9, SL.sifritHpFor(4), 4)} at n=4`);
out('Her health is 4300 n, so a party whose members are weaker than its strongest is slower than that one alone; C6 (R4, D13) replaces the scaling.');

// ---------------------------------------------------------------------------------------------------------------
out('\n## 5. Spec B s3.4: 0.25 s TTK on Ancient Lich / Daedra Lord / King Lysandus');
installEnemyExpansion({ log: () => {} });
const fetchBytes = async (name) => new Uint8Array(fs.readFileSync(path.join(ARENA2, name)));
out('| enemy (id) | L28 max HP (median of 21 mints) | P(one cast kills): triple 1-2+99-100/20 | P: 3x max DH | P: STD Gods\' Fire | casts of triple: mean |');
out('|---|---|---|---|---|---|');
const gods = book.find((s) => /^god'?s'? fire$/i.test(s.name ?? '')) ?? book.find((s) => /gods/i.test(s.name ?? ''));
for (const id of [33, 31, 275]) {
  const basics = ENEMY_BASICS[id];
  if (!basics) { out(`| ${id} | no ENEMY_BASICS row |`); continue; }
  let career = null;
  try { career = await loadEnemyCareer(id, fetchBytes); } catch { career = null; }
  const hps = [];
  for (let i = 0; i < 21; i++) { reseed(900 + i); hps.push(makeEnemyEntity(id, basics, career, 28, seeded).maxHealth); }
  hps.sort((a, b) => a - b);
  const oneShot = (spell, trials = 400) => {
    let k = 0, casts = 0;
    for (let i = 0; i < trials; i++) {
      reseed(5000 + i);
      const e = makeEnemyEntity(id, basics, career, 28, seeded);
      e.health = e.maxHealth;
      let c = 0;
      while (e.health > 0 && c < 50) { c++; applySpell(spell, 28, e, { hurt: (n) => { e.health -= n; } }, seeded, { entity: casterAt(100, 28) }); }
      if (c === 1) k++;
      casts += c;
    }
    return { p: k / trials, mean: casts / trials };
  };
  const t = oneShot(TRIPLE), m = oneShot(MAX3), g = gods ? oneShot(gods) : { p: NaN };
  out(`| ${enemyDisplayName(id) ?? id} (${id}) | ${hps[10]} | ${fmt(t.p * 100, 0)}% | ${fmt(m.p * 100, 0)}% | ${fmt(g.p * 100, 0)}% | ${fmt(t.mean, 2)} |`);
}
out(`TARGET_COST_MULT range ${TARGET_COST_MULT[2]}; cast release at frame 5 = ${fmt(5 * 0.04, 2)} s at castRate 1.0 (fpsSpellCasting playOneShot), missile 25 m/s`);

// ---------------------------------------------------------------------------------------------------------------
// S4.4 (ENM-19, decision D12): production castEnemySpell's magicka spend for an enemy Fireball, by the local player's
// Destruction, both lanes. Fixed: the enemy's own skills set the price, so each row is flat across the columns.
out("\n## 6. Enemy spell price vs the local player's Destruction (S4.4, ENM-19)");
out('| caster | lane | Destruction 25 | 50 | 75 | 100 |');
out('|---|---|---|---|---|---|');
{
  const casters = [];
  for (const [id, L] of [[1, 2], [21, 13], [33, 28]]) {
    const basics = ENEMY_BASICS[id];
    let career = null;
    try { career = await loadEnemyCareer(id, fetchBytes); } catch { career = null; }
    reseed(77);
    casters.push({ name: `${enemyDisplayName(id) ?? id} L${L} (skills ${makeEnemyEntity(id, basics, career, L, seeded).skills})`, make: () => { reseed(77); return makeEnemyEntity(id, basics, career, L, seeded); } });
  }
  casters.push({ name: 'no skill row (fallback 50)', make: () => ({ isPlayer: false, level: 20, activeEffects: [] }) });
  const prevLoc = globalThis.location;
  for (const c of casters) for (const online of [false, true]) {
    globalThis.location = online ? { search: '?online' } : undefined;
    const spent = [25, 50, 75, 100].map((D) => {
      const e = c.make();
      e.magicka = 10000;
      const f = { entity: e, ai: { feet: [0, 0, 0], height: 1.8 } };
      castEnemySpell(f, fireball, { playerEntity: playerAt(D, 30), calculateCastCost, silenceBlocksCast: () => false, applySpell: () => ({}), foeSinks: () => ({}) });
      return 10000 - e.magicka;
    });
    out(`| ${c.name} | ${online ? 'online' : 'offline'} | ${spent.join(' | ')} |`);
  }
  globalThis.location = prevLoc;
}

out('\n## 7. ENM-18 (fix plan S2.7, D11c): can a staff boss or an elite be swayed out of its fight?');
{
  const { tryLanguagePacification } = await import('../../src/combat/hostCombat.js');
  const sway = (sub, type = 33) => ({ name: 'xv sway', element: 4, rangeType: 2, effects: [{ type, subType: sub, chanceBase: 100, chanceMod: 0, chancePerLevel: 1, durationBase: 0, durationMod: 0, durationPerLevel: 1, magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 }] });
  const spells = [0, 1, 2, 3, 4, 5].map((s) => sway(s)).concat([sway(255, 34)]);
  out('| enemy (id) | as | pacifyImmune | spell sway lands (Pacify 0-5, Charm) | refused | language pacify |');
  out('|---|---|---|---|---|---|');
  for (const id of [31, 33, 24]) {
    const basics = ENEMY_BASICS[id];
    const career = await loadEnemyCareer(id, fetchBytes).catch(() => null);
    for (const [as, promote] of [['plain', () => {}], ['staff boss', (e) => EF.promoteStaffBoss(e, { own: true })], ['elite', (e) => EF.promoteEliteFoe(e, { own: true, checkLevel: false })]]) {
      reseed(77);
      const e = makeEnemyEntity(id, basics, career, 28, seeded);
      e.mobileType = e.mobileType ?? id;
      promote(e);
      let landed = 0, refused = 0;
      for (const s of spells) { const r = applySpell(s, 30, e, { hurt: () => {} }, () => 0.99, { entity: casterAt(100, 30) }); if (r?.pacify) landed++; refused += r?.swayRefused ?? 0; }
      const ai = { justEncountered: true, isHostile: true };
      const lang = tryLanguagePacification(ai, e, id, casterAt(100, 30), { sheathed: true, enemyLanguageSkill: () => 9, calculateEnemyPacification: () => true });
      out(`| ${enemyDisplayName(id) ?? id} (${id}) | ${as} | ${!!e.pacifyImmune} | ${landed} | ${refused} | ${lang == null && ai.isHostile ? 'refused' : 'PACIFIED'} |`);
    }
  }
}
