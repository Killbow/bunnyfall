#!/usr/bin/env node
// Combat audit (diagnostic only): summarises docs/archive/combat-audit/data/melee_core.csv (written by meleeCore.mjs) into
// docs/archive/combat-audit/data/melee_core_summary.json and prints markdown tables for the MEL notes. The main grid is SPD 50;
// melee_core_speed.csv (same script) adds the Speed axis, summarised under `speedAxis`.
// Run: node tools/combatAudit/meleeCoreSummary.mjs
import fs from 'node:fs';

const DATA = 'docs/archive/combat-audit/data';
const readCsv = (file) => {
  const [head, ...lines] = fs.readFileSync(`${DATA}/${file}`, 'utf8').trim().split(/\r?\n/);
  const keys = head.split(',');
  return lines.map((l) => Object.fromEntries(l.split(',').map((v, i) => [keys[i], /^-?[\d.]+$/.test(v) ? Number(v) : v])));
};
const rows = readCsv('melee_core.csv');
const NAME = { 113: 'Dagger', 114: 'Tanto', 115: 'Staff', 116: 'Shortsword', 117: 'Wakizashi', 118: 'Broadsword', 119: 'Saber', 120: 'Longsword', 121: 'Katana', 122: 'Claymore', 123: 'Dai-katana', 124: 'Mace', 125: 'Flail', 126: 'Warhammer', 127: 'Battle Axe', 128: 'War Axe', 513: "Archer's Axe", 514: 'Light Flail', HandToHand: 'Hand-to-hand' };
const pick = (q) => rows.filter((r) => Object.entries(q).every(([k, v]) => r[k] === v));
const out = {};

out.anomalies = {
  nonFinite: rows.filter((r) => ['meanPerHit', 'meanPerSwing', 'dps_60fps'].some((k) => !Number.isFinite(r[k]))).length,
  negative: rows.filter((r) => r.meanPerSwing < 0).length,
  zeroDpsCells: rows.filter((r) => r.meanPerSwing === 0).map((r) => `${r.weapon}/${r.material}/s${r.skill}/STR${r.str}/${r.foe}`).slice(0, 40),
  zeroDpsCount: rows.filter((r) => r.meanPerSwing === 0).length,
};

// Weapon ranking at a mid build and an end build vs the 0-armour monster and the daedric-plate human.
const rank = (q) => pick(q).map((r) => ({ weapon: NAME[r.weapon] ?? r.weapon, hit: r.hitRate, perHit: r.meanPerHit, swing60: r.swingS_60fps, dps: r.dps_60fps })).sort((a, b) => b.dps - a.dps);
out.rankMid = rank({ material: 1, skill: 50, str: 50, foe: 'monster_av0' });
out.rankEnd = rank({ material: 9, skill: 100, str: 100, foe: 'monster_av0' });
out.rankEndPlate = rank({ material: 9, skill: 100, str: 100, foe: 'class_daedric' });
out.handToHand = pick({ weapon: 'HandToHand', str: 50, foe: 'monster_av0' }).map((r) => ({ skill: r.skill, hit: r.hitRate, perHit: r.meanPerHit, dps: r.dps_60fps }));

// Hit chance vs skill (Longsword, steel, STR 50) per foe.
out.hitBySkill = {};
for (const foe of ['monster_av6', 'monster_av0', 'monster_av-10', 'class_chain', 'class_daedric']) {
  out.hitBySkill[foe] = pick({ weapon: 120, material: 1, str: 50, foe }).map((r) => [r.skill, r.hitRate]);
}
// Material ladder (Longsword, skill 75, STR 75, monster_av0 and class_daedric).
out.materialLadder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => {
  const a = pick({ weapon: 120, material: m, skill: 75, str: 75, foe: 'monster_av0' })[0];
  const b = pick({ weapon: 120, material: m, skill: 75, str: 75, foe: 'class_daedric' })[0];
  return { material: m, hit_av0: a.hitRate, perHit_av0: a.meanPerHit, hit_plate: b.hitRate, perHit_plate: b.meanPerHit };
});
// STR ladder: one-hander vs two-hander (steel, skill 75, monster_av0).
out.strLadder = [30, 50, 75, 100].map((s) => {
  const one = pick({ weapon: 120, material: 1, skill: 75, str: s, foe: 'monster_av0' })[0];
  const two = pick({ weapon: 122, material: 1, skill: 75, str: s, foe: 'monster_av0' })[0];
  const dag = pick({ weapon: 113, material: 1, skill: 75, str: s, foe: 'monster_av0' })[0];
  return { str: s, longsword_perHit: one.meanPerHit, longsword_swing: one.swingS_60fps, claymore_perHit: two.meanPerHit, claymore_swing: two.swingS_60fps, dagger_perHit: dag.meanPerHit, dagger_swing: dag.swingS_60fps };
});
// Skill 140 vs 100 (does past-100 skill still pay in the core?).
out.skill140 = pick({ weapon: 120, material: 9, str: 100, foe: 'monster_av-10' }).filter((r) => r.skill >= 100).map((r) => ({ skill: r.skill, hit: r.hitRate, perHit: r.meanPerHit, dps: r.dps_60fps }));
// DPS spread across weapons at the end build.
const end = out.rankEnd;
out.dpsSpreadEnd = { best: end[0], worst: end.at(-1), ratio: +(end[0].dps / end.at(-1).dps).toFixed(2) };

// Speed axis: DPS at SPD 50 / 80 / 100 / 115 (115 = Firmament +15), armour-0 monster, and the 50 -> 100 ratio over
// every cell of melee_core_speed.csv.
if (fs.existsSync(`${DATA}/melee_core_speed.csv`)) {
  const sp = readCsv('melee_core_speed.csv');
  const at = (q) => sp.find((r) => Object.entries(q).every(([k, v]) => r[k] === v));
  const SPEEDS = [50, 80, 100, 115];
  out.speedAxis = { builds: [] };
  for (const [weapon, material] of [[120, 9], [113, 9], [122, 9], [126, 9], ['HandToHand', '']]) for (const [skill, str] of [[50, 50], [100, 100]]) {
    const cells = SPEEDS.map((speed) => at({ weapon, material, skill, str, foe: 'monster_av0', speed }));
    out.speedAxis.builds.push({ weapon: NAME[weapon] ?? weapon, material, skill, str, ...Object.fromEntries(cells.map((c, i) => [`dps${SPEEDS[i]}`, c.dps_60fps])),
      swing50: cells[0].swingS_60fps, swing100: cells[2].swingS_60fps, gain50to100: +(cells[2].dps_60fps / cells[0].dps_60fps).toFixed(3) });
  }
  const ratios = sp.filter((r) => r.speed === 100).map((r) => r.dps_60fps / at({ weapon: r.weapon, material: r.material, skill: r.skill, str: r.str, foe: r.foe, speed: 50 }).dps_60fps).sort((a, b) => a - b);
  out.speedAxis.ratio50to100 = { cells: ratios.length, min: +ratios[0].toFixed(3), median: +ratios[ratios.length >> 1].toFixed(3), max: +ratios.at(-1).toFixed(3) };
}

fs.writeFileSync(`${DATA}/melee_core_summary.json`, JSON.stringify(out, null, 1));
const md = (arr) => { const k = Object.keys(arr[0]); return [`| ${k.join(' | ')} |`, `|${k.map(() => '---').join('|')}|`, ...arr.map((r) => `| ${k.map((x) => r[x]).join(' | ')} |`)].join('\n'); };
console.log('### rankMid (steel, skill 50, STR 50, monster av0)\n' + md(out.rankMid));
console.log('\n### rankEnd (daedric, skill 100, STR 100, monster av0)\n' + md(out.rankEnd));
console.log('\n### rankEndPlate (daedric, skill 100, STR 100, class foe in daedric plate)\n' + md(out.rankEndPlate));
console.log('\n### handToHand (STR 50, av0)\n' + md(out.handToHand));
console.log('\n### materialLadder\n' + md(out.materialLadder));
console.log('\n### strLadder\n' + md(out.strLadder));
console.log('\n### skill140\n' + md(out.skill140));
console.log('\n### hitBySkill\n' + JSON.stringify(out.hitBySkill));
console.log('\n### anomalies\n' + JSON.stringify(out.anomalies));
if (out.speedAxis) console.log('\n### speedAxis (monster av0, 60 fps)\n' + md(out.speedAxis.builds) + '\n' + JSON.stringify(out.speedAxis.ratio50to100));
