// ABL audit: how much maximum health per second the shield self-buffs of weapon and combination abilities can refill
// when cast on cooldown (offline, abilities on). One shield pool exists; a recast refills it up to the largest pool
// cast while it lasts (src/magic/effects.js isShieldEffect arm), so the rate is the sum of combatPercent / cooldown,
// capped by the largest single shield. Also lists Speed buffs, whose distinct percentages stack
// (effects.js fortifyAttribute keys by 'combatPercent:<n>'; statMods.liveStat sums them).
// Run: node tools/combatAudit/shieldSustain.mjs
globalThis.location = { search: '?abilities' };
const { ABILITIES } = await import('../../src/combat/abilities/registry.js');
const { milestoneDelivery } = await import('../../src/combat/abilities/milestones.js');
const { combinationDelivery } = await import('../../src/combat/abilities/combinations.js');
const { racialDelivery } = await import('../../src/combat/abilities/racialProfiles.js');
const { withBuffDuration, ROUND_SECONDS } = await import('../../src/combat/abilities/buffDuration.js');
const { FATIGUE_MULTIPLIER } = await import('../../src/characters/statMods.js');

const effectsOf = (d) => [d.selfEffect, d.crouchEffect].flat().filter(Boolean);
const templates = [113, 114, 116, 117, 118, 119, 120, 121, 122, 123, 127, 513, 128, 124, 514, 115, 125, 126, 'bare'];
const rows = [];
for (const template of templates) {
  const weapon = template === 'bare' ? null : { templateIndex: template, group: 'Weapons' };
  const list = [];
  for (const a of ABILITIES) {
    if (!a.templates?.includes(template)) continue;
    const d = withBuffDuration(a, milestoneDelivery(a.id) ?? combinationDelivery(a.id, weapon));
    if (!d || d.requiresLink) continue;
    for (const e of effectsOf(d)) if (e.type === 35) list.push({ id: a.id.split('.').at(-1), pct: e.combatPercent, cd: d.cooldownMs / 1000, seconds: e.rounds * ROUND_SECONDS, fatigue: d.spend * FATIGUE_MULTIPLIER });
  }
  if (!list.length) continue;
  const rate = list.reduce((s, x) => s + x.pct / x.cd, 0);
  rows.push({ template, shields: list.map(x => `${x.id} ${x.pct}%/${x.cd}s (lasts ${x.seconds}s, ${x.fatigue} fatigue)`).join('; '),
    maxPool: Math.max(...list.map(x => x.pct)), refillPctMaxHpPerS: +rate.toFixed(2) });
}
console.log('Shield refill from abilities usable with one weapon (all its skills >= 100), % of max health per second if hit continuously:');
for (const r of rows.sort((a, b) => b.refillPctMaxHpPerS - a.refillPctMaxHpPerS)) console.log(`${String(r.template).padEnd(5)} ${String(r.refillPctMaxHpPerS).padStart(5)}%/s  pool<=${r.maxPool}%  ${r.shields}`);
const speed = [];
for (const a of ABILITIES) {
  const d = milestoneDelivery(a.id) ?? combinationDelivery(a.id, null) ?? combinationDelivery(a.id, { templateIndex: 130, group: 'Weapons' }) ?? racialDelivery(a.id);
  if (!d) continue;
  for (const e of [d.selfEffect, d.crouchEffect, ...(d.arrow ? [] : [])].flat().filter(Boolean)) if (e.type === 9 && e.subType === 6) speed.push(`${a.id.split('.').slice(1).join('.')} +${e.combatPercent}%`);
}
console.log('\nSpeed (fortify subType 6) combatPercent buffs; distinct percentages stack additively:', speed.join(', '));
