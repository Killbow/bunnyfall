// Summarises docs/combat-audit/data/rotation_dps.csv and ability_dps.csv by rank: node tools/combatAudit/abilityDpsSummary.mjs
import fs from 'node:fs';
const read = (f) => { const parse = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const [h, ...rows] = fs.readFileSync(f, 'utf8').trim().split(/\r?\n/); const head = parse(h); return rows.map(r => { const v = parse(r); return Object.fromEntries(head.map((c, i) => [c, isNaN(+v[i]) || v[i] === '' ? v[i] : +v[i]])); }); };
const rot = read('docs/combat-audit/data/rotation_dps.csv');
const abl = read('docs/combat-audit/data/ability_dps.csv');
const RANGED = new Set(['short-bow', 'long-bow', 'crossbow', 'ballista']);
const q = (xs) => { const s = [...xs].sort((a, b) => a - b); return `${s[0].toFixed(2)} / ${s[Math.floor(s.length / 2)].toFixed(2)} / ${s.at(-1).toFixed(2)}`; };
console.log('Rotation DPS vs plain swing, melee styles (min / median / max over 21 melee styles), best-of-policies unless named');
for (const rank of [25, 50, 75, 100, 130]) {
  const rows = rot.filter(r => r.rank === rank && !RANGED.has(r.style));
  const styles = [...new Set(rows.map(r => r.style))];
  const best = (w, pols) => styles.map(s => Math.max(...rows.filter(r => r.style === s && pols.includes(r.policy)).map(r => r[`vsSwing${w}s`])));
  const NOC = ['swing', 'ladder', 'ladderNoCap', 'capOnly', 'all'];
  console.log(`rank ${rank}: 5s ${q(best(5, NOC))} | 15s ${q(best(15, NOC))} | 60s ${q(best(60, NOC))} | 60s with recovery-cancel ${q(best(60, [...NOC, 'allCancel']))}`
    + (rank >= 100 ? ` | 60s capstone-only ${q(styles.map(s => rows.find(r => r.style === s && r.policy === 'capOnly').vsSwing60s))}` : '')
    + ` | dmg/fatigue swing ${q(styles.map(s => rows.find(r => r.style === s && r.policy === 'swing').dmgPerFatigue60s))} best ${q(styles.map(s => rows.find(r => r.style === s && r.policy === 'all').dmgPerFatigue60s))}`);
}
console.log('\nRanged styles, 60s best-of-policies vs plain shot');
for (const rank of [25, 50, 75, 100, 130]) {
  const rows = rot.filter(r => r.rank === rank && RANGED.has(r.style));
  console.log(`rank ${rank}: ` + [...RANGED].map(s => `${s} ${Math.max(...rows.filter(r => r.style === s && r.policy !== 'allCancel').map(r => r.vsSwing60s)).toFixed(2)}`).join(', '));
}
console.log('\nPer-ability use-DPS vs swing (during the ability), melee weapon ladders, by unlock rank (rank-100 hero)');
for (const u of [25, 50, 75, 100]) {
  const rows = abl.filter(r => r.rank === 100 && r.unlockRank === u && String(r.id).startsWith('weapon.') && !RANGED.has(r.style));
  console.log(`unlock ${u}: useDps/swing ${q(rows.map(r => r.useDpsVsSwing))}; dmg/fatigue vs swing ${q(rows.map(r => r.dmgPerFatigue / r.swingDmgPerFatigue))}; sustained gain dps ${q(rows.map(r => r.sustainedGainDps))}`);
}
const combos = abl.filter(r => r.rank === 100 && String(r.id).startsWith('combination.'));
for (const u of [75, 100]) {
  const rows = combos.filter(r => r.unlockRank === u);
  console.log(`combination ${u}: useDps/swing ${q(rows.map(r => r.useDpsVsSwing))}; dmg/fatigue vs swing ${q(rows.map(r => r.dmgPerFatigue / r.swingDmgPerFatigue))}; below swing: ${[...new Set(rows.filter(r => r.useDpsVsSwing < 1).map(r => r.id.split('.').at(-1)))].join(', ')}`);
}
const below = abl.filter(r => r.rank === 100 && String(r.id).startsWith('weapon.') && r.useDpsVsSwing < 1.1);
console.log('weapon abilities at or below 1.1x a swing while in use:', below.map(r => `${r.id.replace('weapon.', '')} ${r.useDpsVsSwing}`).join(', '));
