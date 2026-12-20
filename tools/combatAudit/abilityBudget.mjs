#!/usr/bin/env node
// Fix plan R6.1 (ABL-08, 13 A7): sets and checks each ability's damage budget. An ability's damage per second while in
// use, over a plain swing's DPS with the same weapon, must sit at 1.2-1.6x for ladder (rank 25-75), combination and
// racial abilities and at 2.0-2.5x over their lock for capstones, and no ability under 1.0x. The measured ratio comes
// from abilityDps.mjs (docs/archive/combat-audit/data/ability_dps.csv: the PRODUCTION rig, rolls and multipliers, neutral
// target), at the rank-100 reference hero (all skills 100, level 30, stats 100, Daedric).
//
// Each ability's damage scales linearly with its budget scale (damage.js abilityScale multiplies every beat and shot),
// so the scale that lands a ratio on the target is target / (ratio / scale now). A ladder ability has one weapon and one
// scale; an ability that fits several (combinations, racial abilities) gets one scale per weapon template and '*' (the
// median, for an unmeasured weapon and the spellbook). Targets: rank 25 1.3, rank 50 1.4, rank 75 1.5 (a higher rung
// hits a little harder), combinations 1.5, racials 1.4, capstones 2.25.
//
// M19 (owner, 2026-12-01): the budget holds at every hero rank abilityDps.mjs measures (25, 50, 75, 100, 130), not only
// at 100: ABILITY_RANK gives each ability a factor on its rank-100 scale per measured rank (damage.js rankFactor, read
// from the skill the ability is ranked by). M17: ABILITY_FATIGUE sets each measured ability's fatigue so its damage per
// point of fatigue against a plain swing's centres on FATIGUE_TARGET (0.75) over every rank and weapon (band 0.5-1.0).
//
// Run:  node tools/combatAudit/abilityDps.mjs && node tools/combatAudit/abilityBudget.mjs --write   (re-tunes)
//       node tools/combatAudit/abilityBudget.mjs --check   (exit 1 if a row is out of its band at any rank)
// Rerun abilityDps.mjs after --write: the scales round to 0.01, so one pass lands every ratio within about 1-2%.
import fs from 'node:fs';

const OUT = 'src/combat/abilities/abilityBudget.js';
export const BANDS = Object.freeze({ ladder: [1.2, 1.6], capstone: [2.0, 2.5], least: 1.0 });
// M19's band at every rank (ladder, combination and racial 1.3-1.5x, capstones 2.0-2.5x), with 0.03 for the seeded
// measurement (a rank-25 or rank-50 hero rolls 3-17 a hit, rounded per beat, so a row moves a few hundredths between
// passes); M17's damage per fatigue against a plain swing's.
export const RANK_BANDS = Object.freeze({ ladder: [1.27, 1.53], capstone: [2.0, 2.5], fatigue: [0.5, 1.0] });
const FATIGUE_TARGET = 0.75;
const TARGET = { 25: 1.3, 50: 1.4, 75: 1.5, combination: 1.5, racial: 1.4, capstone: 2.25 };

const parse = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const [head, ...lines] = fs.readFileSync('docs/archive/combat-audit/data/ability_dps.csv', 'utf8').trim().split(/\r?\n/);
const cols = parse(head);
const rows = lines.map(l => { const v = parse(l); return Object.fromEntries(cols.map((c, i) => [c, v[i] === '' || isNaN(+v[i]) ? v[i] : +v[i]])); })
  .filter(r => r.useDpsVsSwing !== '' && r.useDpsVsSwing != null);

const { abilityScale } = await import('../../src/combat/abilities/damage.js');
const { FATIGUE_MULTIPLIER } = await import('../../src/characters/statMods.js');
const { SWING_FATIGUE_COST } = await import('../../src/combat/hostCombat.js');
const { ABILITIES, abilityById } = await import('../../src/combat/abilities/registry.js');
// abilityDps.mjs names a weapon by its style; the style's template is its ladder's first.
const TEMPLATE = new Map(ABILITIES.filter(a => a.category === 'weapon').map(a => [a.id.split('.')[1], a.templates[0]]));
const weaponOf = (style) => TEMPLATE.get(style) === 'bare' ? null : { templateIndex: TEMPLATE.get(style) };
const kindOf = (id, unlockRank, capstone) => capstone || unlockRank === 100 ? 'capstone'
  : id.startsWith('combination.') ? 'combination' : id.startsWith('racial.') ? 'racial' : unlockRank;
const isCapstone = (r) => r.capstone === true || r.capstone === 'true';
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round = (n) => +n.toFixed(2);
const round3 = (n) => +n.toFixed(3);

const ref = rows.filter(r => r.rank === 100);
const byId = Map.groupBy(ref, r => r.id);
const scales = {};
const report = [];
// The scale a row was measured with: the base scale times the rank factor at the hero's rank (every hero skill = rank).
const measuredScale = (id, r) => abilityScale(abilityById(id), weaponOf(r.style), r.rank);
const baseOf = (id, style) => { const v = scales[id]; return typeof v === 'number' ? v : v[TEMPLATE.get(style)] ?? v['*']; };
for (const [id, list] of byId) {
  const kind = kindOf(id, list[0].unlockRank, isCapstone(list[0]));
  const raw = list.map(r => r.useDpsVsSwing / measuredScale(id, r));
  const several = !id.startsWith('weapon.');
  scales[id] = several
    ? Object.fromEntries([['*', round(TARGET[kind] / median(raw))], ...list.map((r, i) => [TEMPLATE.get(r.style), round(TARGET[kind] / raw[i])])])
    : round(TARGET[kind] / raw[0]);
  const [lo, hi] = kind === 'capstone' ? BANDS.capstone : BANDS.ladder;
  const out = list.filter(r => r.useDpsVsSwing < lo || r.useDpsVsSwing > hi);
  report.push({ id, kind, weapons: list.length, ratio: median(list.map(r => r.useDpsVsSwing)),
    min: Math.min(...list.map(r => r.useDpsVsSwing)), max: Math.max(...list.map(r => r.useDpsVsSwing)),
    scale: several ? `per weapon, * ${scales[id]['*']}` : `${abilityScale(abilityById(id))} -> ${scales[id]}`,
    out: out.map(r => `${r.style} ${r.useDpsVsSwing}`) });
}

// M19: per measured rank, the factor on the new base scale that lands the rank's rows on the kind's target (median
// over the weapons an ability fits). M17: the fatigue a use costs so damage per fatigue is FATIGUE_TARGET of a swing's,
// from the rank-100 damage per use at the new scale (median over weapons), in units of FATIGUE_MULTIPLIER.
const rankPoints = {}, fatigue = {};
// Small heroes land small rolled hits, rounded per beat, so a rank's ratio is not quite linear in its factor: each pass
// moves a factor half way (geometric mean of the current one and the one that would land the target) and settles.
const factorNow = (id, r) => measuredScale(id, r) / abilityScale(abilityById(id), weaponOf(r.style));
const pointsOf = (id, kind, list) => {
  const points = [...Map.groupBy(list, r => r.rank)].map(([rank, at]) => [rank,
    rank === 100 ? 1 : round3(median(at.map(r => Math.sqrt(factorNow(id, r) * TARGET[kind] / (r.useDpsVsSwing / measuredScale(id, r)) / baseOf(id, r.style)))))]);
  return points.sort((a, b) => a[0] - b[0]);
};
const newFactor = (id, style, rank) => {
  const entry = rankPoints[id];
  const points = Array.isArray(entry) ? entry : entry?.[TEMPLATE.get(style)] ?? entry?.['*'];
  return points?.find(([r]) => r === rank)?.[1] ?? 1;
};
for (const [id, list] of Map.groupBy(rows, r => r.id)) {
  if (!scales[id]) continue;
  const kind = kindOf(id, list[0].unlockRank, isCapstone(list[0]));
  if (id.startsWith('weapon.')) {
    const points = pointsOf(id, kind, list);
    if (points.some(([, f]) => f !== 1)) rankPoints[id] = points;
  } else {
    const per = Object.fromEntries([...Map.groupBy(list, r => r.style)].map(([style, at]) => [TEMPLATE.get(style), pointsOf(id, kind, at)]));
    const ranks = [...new Set(list.map(r => r.rank))].sort((a, b) => a - b);
    per['*'] = ranks.map(rank => [rank, round3(median(Object.values(per).map(p => p.find(([r]) => r === rank)?.[1]).filter(Number.isFinite)))]);
    if (Object.values(per).some(p => p.some(([, f]) => f !== 1))) rankPoints[id] = per;
  }
  // M17: the fatigue per use that centres the rows' damage per fatigue against a swing's (every rank, at the new scales)
  // on FATIGUE_TARGET: the product of the largest and the smallest ratio is FATIGUE_TARGET squared. An ability that fits
  // several weapons gets one per weapon template, '*' over all of them.
  const centred = (at) => {
    const uses = at.map(r => ({ dmg: r.dmgPerUse * baseOf(id, r.style) * newFactor(id, r.style, r.rank) / measuredScale(id, r),
      swing: r.swingDmgPerFatigue, beats: r.beatsOnTarget }));
    const ratios = (f) => uses.map(u => u.dmg / (u.swing * (f * FATIGUE_MULTIPLIER + SWING_FATIGUE_COST * u.beats)));
    let lo = 0.01, hi = 64;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2, rs = ratios(mid);
      if (Math.max(...rs) * Math.min(...rs) > FATIGUE_TARGET * FATIGUE_TARGET) lo = mid; else hi = mid;
    }
    return Math.max(1, Math.round((lo + hi) / 2 * FATIGUE_MULTIPLIER));
  };
  fatigue[id] = id.startsWith('weapon.') ? centred(list)
    : { ...Object.fromEntries([...Map.groupBy(list, r => r.style)].map(([style, at]) => [TEMPLATE.get(style), centred(at)])), '*': centred(list) };
}

const pointList = (points) => `Object.freeze([${points.map(([r, f]) => `[${r}, ${f}]`).join(', ')}])`;
const pointsText = (entry) => Array.isArray(entry) ? pointList(entry)
  : `Object.freeze({ ${Object.entries(entry).map(([k, p]) => `${/^\d+$/.test(k) ? k : `'${k}'`}: ${pointList(p)}`).join(', ')} })`;
if (process.argv.includes('--write')) {
  const key = (k) => /^\d+$/.test(k) ? k : `'${k}'`;
  const value = (v) => typeof v === 'number' ? String(v) : `Object.freeze({ ${Object.entries(v).map(([k, n]) => `${key(k)}: ${n}`).join(', ')} })`;
  const body = Object.keys(scales).sort().map(id => `  '${id}': ${value(scales[id])},`).join('\n');
  fs.writeFileSync(OUT, `// GENERATED by tools/combatAudit/abilityBudget.mjs --write from abilityDps.mjs (fix plan R6.1, ABL-08, 13 A7).
// Each ability's damage budget: every beat and shot it lands is multiplied by its scale (damage.js abilityScale), so
// that its damage per second while in use is 1.3 / 1.4 / 1.5x a plain swing of the same weapon for rank 25 / 50 / 75,
// 1.5x for combinations, 1.4x for racial abilities and 2.25x over the lock for capstones, at the rank-100 reference
// hero. An ability that fits several weapons has a scale per weapon template ('bare': empty hands; '*': any other).
// Conditional bonuses (rear, unaware, counter, weak point, openings) are openings: they pool with the core's opening
// (R6.3), unscaled. Retune with the tool after changing an ability's potency, beats, timing or the beat floor; do not
// edit by hand.
export const ABILITY_BUDGET = Object.freeze({
${body}
});
// M19: the factor on an ability's scale at each measured hero rank ([rank, factor], 100 -> 1; per weapon template for an
// ability that fits several), so the budget holds at every rank (damage.js rankFactor, linear between, flat past the ends).
export const ABILITY_RANK = Object.freeze({
${Object.keys(rankPoints).sort().map(id => `  '${id}': ${pointsText(rankPoints[id])},`).join('\n')}
});
// M17: each measured ability's fatigue per use (whole points, plus the swing's cost per beat), so its
// damage per point of fatigue against a plain swing's centres on ${FATIGUE_TARGET} over every rank and weapon measured
// (damage.js budgetedDelivery).
export const ABILITY_FATIGUE = Object.freeze({
${Object.keys(fatigue).sort().map(id => `  '${id}': ${value(fatigue[id])},`).join('\n')}
});
`);
  console.log(`wrote ${OUT} (${Object.keys(scales).length} abilities)`);
}

const outOfBand = report.filter(r => r.out.length);
const below = rows.filter(r => r.useDpsVsSwing < BANDS.least);
for (const r of report.sort((a, b) => a.id.localeCompare(b.id))) {
  console.log(`${r.id.padEnd(58)} ${String(r.kind).padEnd(11)} n=${String(r.weapons).padStart(2)} ratio ${r.ratio.toFixed(2)} (${r.min.toFixed(2)}-${r.max.toFixed(2)}) scale ${r.scale}${r.out.length ? '  OUT: ' + r.out.join(', ') : ''}`);
}
const q = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[0].toFixed(2)} / ${median(s).toFixed(2)} / ${s.at(-1).toFixed(2)}`; };
for (const kind of [25, 50, 75, 'combination', 'racial', 'capstone']) {
  const list = ref.filter(r => kindOf(r.id, r.unlockRank, isCapstone(r)) === kind);
  if (list.length) console.log(`rank-100 hero, ${String(kind).padEnd(11)} useDps/swing min / median / max ${q(list.map(r => r.useDpsVsSwing))} (${list.length} rows)`);
}
for (const rank of [25, 50, 75, 130]) {
  const list = rows.filter(r => r.rank === rank);
  if (list.length) console.log(`rank-${rank} hero, every ability useDps/swing ${q(list.map(r => r.useDpsVsSwing))}; under ${BANDS.least}x: ${list.filter(r => r.useDpsVsSwing < BANDS.least).length}`);
}
const refBelow = below.filter(r => r.rank === 100);
console.log(`rank-100 rows out of band: ${outOfBand.reduce((n, r) => n + r.out.length, 0)}; rank-100 rows under ${BANDS.least}x: ${refBelow.length}${refBelow.length ? ' (' + refBelow.map(r => `${r.id} ${r.style} ${r.useDpsVsSwing}`).join('; ') + ')' : ''}`);
// M19 and M17 at every measured rank.
const fatigueRatio = (r) => r.dmgPerFatigue / r.swingDmgPerFatigue;
let rankOut = 0;
for (const rank of [25, 50, 75, 100, 130]) {
  const at = rows.filter(r => r.rank === rank);
  if (!at.length) continue;
  for (const [label, pick] of [['ladder/combination/racial', r => !(isCapstone(r) || r.unlockRank === 100)], ['capstone', r => isCapstone(r) || r.unlockRank === 100]]) {
    const list = at.filter(pick);
    if (!list.length) continue;
    const [lo, hi] = label === 'capstone' ? RANK_BANDS.capstone : RANK_BANDS.ladder;
    const out = list.filter(r => r.useDpsVsSwing < lo || r.useDpsVsSwing > hi);
    rankOut += out.length;
    console.log(`M19 rank-${rank} hero, ${label.padEnd(25)} useDps/swing ${q(list.map(r => r.useDpsVsSwing))} (${list.length} rows, ${out.length} outside ${lo}-${hi})${out.length ? ': ' + out.slice(0, 6).map(r => `${r.id} ${r.style} ${r.useDpsVsSwing}`).join('; ') : ''}`);
  }
  const fOut = at.filter(r => fatigueRatio(r) < RANK_BANDS.fatigue[0] || fatigueRatio(r) > RANK_BANDS.fatigue[1]);
  rankOut += fOut.length;
  console.log(`M17 rank-${rank} hero, damage per fatigue / a swing's ${q(at.map(fatigueRatio))} (${fOut.length} outside ${RANK_BANDS.fatigue.join('-')})${fOut.length ? ': ' + fOut.slice(0, 6).map(r => `${r.id} ${r.style} ${fatigueRatio(r).toFixed(2)}`).join('; ') : ''}`);
}
if (process.argv.includes('--check') && (outOfBand.length || refBelow.length || rankOut)) process.exit(1);
