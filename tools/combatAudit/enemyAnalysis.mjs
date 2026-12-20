#!/usr/bin/env node
// COMBAT AUDIT (ENM): summaries of docs/archive/combat-audit/data/enemies.csv (run enemyDatasets.mjs first), the enemy attack
// cadence grid, and the encounter-band pools by level. Prints markdown. Diagnostic only.
// Run: node tools/combatAudit/enemyAnalysis.mjs [--csv docs/archive/combat-audit/data/enemies.csv]
import fs from 'node:fs';
import { EnemyAttack, resetMeleeTimer } from '../../src/characters/enemyAttack.js';
import { withinYaw } from '../../src/characters/enemyMotor.js';
import { ENCOUNTER_TABLES } from '../../src/characters/encounterTables.js';
import { placeOffset, wildTier, partyThreatLevel } from '../../src/characters/encounterLevel.js';
import { mulberry } from '../heroMeasure.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const file = arg('csv', 'docs/archive/combat-audit/data/enemies.csv');
const text = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
const head = text[0].split(',');
const split = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const rows = text.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [head[i], v])));
const num = (v) => (v === 'inf' ? Infinity : Number(v));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] : NaN; };
// R4.3: a row's `nativeHere` (the door's tables at that level, early-slot rule applied) when the dataset has it, else
// the old level-blind slot span.
const ENC_LEVELS = [...new Set(rows.map((r) => num(r.encL)))].sort((a, b) => a - b);
const native = (r, L) => (r.nativeHere !== undefined ? r.nativeHere === '1' : r.nativeLo !== '' && num(r.nativeLo) <= L && L <= num(r.nativeHi));
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : 'inf');

// 1. Cadence grid: swings a minute of the real EnemyAttack, target in reach, by enemy Speed and the player's level.
const YAW = [0, Math.PI, Math.PI / 2, -Math.PI / 2].find((y) => withinYaw(y, 0, 1.5, 22.5)) ?? 0;
function spm(speed, L) {
  const atk = new EnemyAttack({ liveSpeed: speed, playerLevel: L, reflexes: 2, rolls: mulberry(speed * 31 + L) });
  const ai = { _dist: 1.5, feet: [0, 0, 0], yaw: YAW, inSight: true, detected: true, canAct: true, giveUpTimer: 5, lastKnownTargetPos: [0, 0, 1.5], target: { isPlayer: true } };
  for (let t = 0; t < 600; t += 1 / 60) atk.update(1 / 60, ai, [0, 0, 1.5]);
  return (atk.swingSeq / 600) * 60;
}
const LS = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45];
console.log('### Enemy melee cadence (swings/min), real EnemyAttack, by enemy Speed x player effective level\n');
console.log(`| Speed | ${LS.map((l) => `L${l}`).join(' | ')} |`); console.log(`|---|${LS.map(() => '---').join('|')}|`);
// Live Speed stops at 100: every host feeds EnemyAttack liveStat(e, 'speed'), clamped at 100 + statMax, and enemies
// get no statMax (statMods.js:47), so a career Speed of 120 (Daedra Lord, Ancient Vampire) swings at 100. The old
// Speed-120 row was unreachable and is dropped.
for (const s of [30, 50, 70, 85, 100]) console.log(`| ${s} | ${LS.map((l) => spm(s, l).toFixed(1)).join(' | ')} |`);
console.log('\nresetMeleeTimer mean seconds (reflexes 2): ' + LS.map((l) => { let a = 0; for (let i = 0; i < 1000; i++) a += resetMeleeTimer(l, 2, (i + 0.5) / 1000); return `L${l} ${(a / 1000).toFixed(2)}s`; }).join(', '));

// 2. Encounter band: what table slots a level draws (80% band) after the place offset.
console.log('\n### Encounter level -> classic table slots (80% main band) and the place offset\n');
console.log('placeOffset by tier: ' + [1, 3, 4, 5, 7, 9, 12, 15, 18].map((t) => `t${t} ${placeOffset(t) >= 0 ? '+' : ''}${placeOffset(t)}`).join(', ') + `; wild day/night/road tiers ${wildTier()}/${wildTier({ night: true })}/${wildTier({ road: true })}`);
console.log('partyThreatLevel examples: ' + [[10, 10], [3, 20], [20, 3], [10, 30, 30], [5, 40, 40, 40], [45, 45, 1]].map((p) => `[${p}] -> ${partyThreatLevel(p)}`).join('; '));
for (const L of [1, 5, 10, 14, 17, 20, 30, 45]) {
  let min = L - 3, max = L + 3; if (min < 0) { min = 0; max = 5; } if (max > 19) { min = 14; max = 19; }
  console.log(`- L${L}: slots ${min}..${max}`);
}

// 3. Per encounter level: the native pool (enemies whose table slots fall in the band at that level), medians.
console.log('\n### Native pool at each encounter level (enemies.csv rows the door can draw at that level, early-slot rule applied; hostile)\n');
console.log('| encL | n | median HP | median incoming dps | median TTK s | median TTD s | median kill cost %HP | player HP |');
console.log('|---|---|---|---|---|---|---|---|');
for (const L of ENC_LEVELS) {
  const pool = rows.filter((r) => num(r.encL) === L && native(r, L) && r.team !== 'PlayerAlly');
  console.log(`| ${L} | ${pool.length} | ${f1(med(pool.map((r) => num(r.hpAvg))))} | ${f1(med(pool.map((r) => num(r.incomingDps))))} | ${f1(med(pool.map((r) => num(r.ttkS))))} | ${f1(med(pool.map((r) => num(r.ttdS))))} | ${f1(med(pool.map((r) => num(r.killCostPctHp))))} | ${pool[0]?.playerHp ?? ''} |`);
}

// 4. Outliers at their own native level: trivial (cost < 1% HP) and hard (cost > 50% HP or TTD < 15 s).
console.log('\n### Outliers at native levels (cost = % of reference player HP lost per kill, 1v1, no potions/abilities)\n');
for (const L of ENC_LEVELS) {
  const pool = rows.filter((r) => num(r.encL) === L && native(r, L) && r.team !== 'PlayerAlly');
  const hard = pool.filter((r) => num(r.killCostPctHp) > 50 || num(r.ttdS) < 15).sort((a, b) => num(b.killCostPctHp) - num(a.killCostPctHp));
  const easy = pool.filter((r) => num(r.killCostPctHp) < 1).sort((a, b) => num(a.killCostPctHp) - num(b.killCostPctHp));
  console.log(`- **L${L} hard (${hard.length})**: ${hard.slice(0, 10).map((r) => `${r.name}#${r.id} (lv${r.level}, hp ${r.hpAvg}, ${r.incomingDps} dps, ttk ${r.ttkS}s, ttd ${r.ttdS}s, cost ${r.killCostPctHp}%)`).join('; ') || '-'}`);
  console.log(`- **L${L} trivial (${easy.length})**: ${easy.slice(0, 12).map((r) => `${r.name}#${r.id} (${r.killCostPctHp}%)`).join(', ') || '-'}`);
}

// 5. Whole roster ranked at L20 and L40 (what a deep tier, place +4, can throw regardless of table).
for (const L of [20, 40]) {
  const pool = rows.filter((r) => num(r.encL) === L && r.team !== 'PlayerAlly' && r.kind === 'monster');
  pool.sort((a, b) => num(b.killCostPctHp) - num(a.killCostPctHp));
  console.log(`\n### Monsters ranked by kill cost at encounter level ${L} (top 12 / bottom 6)\n`);
  console.log('| id | name | lvl | HP | spans | armorAvg | metal | speed | swings/min | taken/attack | dps | TTK s | TTD s | cost % |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of [...pool.slice(0, 12), ...pool.slice(-6)]) console.log(`| ${r.id} | ${r.name} | ${r.level} | ${r.hpAvg} | ${r.spans} | ${r.armorAvg} | ${r.minMetalToHit} | ${r.speed} | ${r.swingsPerMin} | ${r.takenPerAttack} | ${r.incomingDps} | ${r.ttkS} | ${r.ttdS} | ${r.killCostPctHp} |`);
}

// 6. Class enemies: HP and threat growth with level.
console.log('\n### Class (human) enemies: mean over all 19 classic classes by encounter level\n');
console.log('| encL | mean level | mean HP | mean taken/attack | mean dps | mean TTK s | mean cost % | ref player HP |');
console.log('|---|---|---|---|---|---|---|---|');
for (const L of ENC_LEVELS) {
  const pool = rows.filter((r) => num(r.encL) === L && r.kind === 'class' && r.src === 'classic');
  const mean = (k) => pool.reduce((a, r) => a + num(r[k]), 0) / pool.length;
  console.log(`| ${L} | ${f1(mean('level'))} | ${f1(mean('hpAvg'))} | ${mean('takenPerAttack').toFixed(2)} | ${mean('incomingDps').toFixed(2)} | ${f1(mean('ttkS'))} | ${f1(mean('killCostPctHp'))} | ${pool[0]?.playerHp} |`);
}
