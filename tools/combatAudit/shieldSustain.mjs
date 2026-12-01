// ABL-05 / ABL-06 / STA-05 probe (offline, abilities on). Part 1 lists the self shields of the weapon and combination
// abilities usable with one weapon. Part 2 runs them through PRODUCTION code: applySpell (effects.js shield arm) casts
// each shield the moment its cooldown allows, as the rig does, while the hero takes damage heavy enough to break any
// shield (damageShieldPool, playerEntity.js), and rounds tick every ROUND_SECONDS (tickActiveEffects). It reports the
// absorb per second against the R6.1 bound: at most one pool (the largest) per duration (the shortest of the shields
// cast), i.e. maxPool x ceil(run / minDuration) over the run. Part 3 casts every Speed combatPercent buff on a Speed-100 hero and reads liveStat
// (statMods.js): the strongest one applies, they do not add (STA-05).
// Run: node tools/combatAudit/shieldSustain.mjs
globalThis.location = { search: '?abilities' };
const { ABILITIES } = await import('../../src/combat/abilities/registry.js');
const { milestoneDelivery } = await import('../../src/combat/abilities/milestones.js');
const { combinationDelivery } = await import('../../src/combat/abilities/combinations.js');
const { racialDelivery } = await import('../../src/combat/abilities/racialProfiles.js');
const { withBuffDuration, ROUND_SECONDS } = await import('../../src/combat/abilities/buffDuration.js');
const { utilityProfile } = await import('../../src/combat/abilities/utilityProfiles.js');
const { FATIGUE_MULTIPLIER, liveStat } = await import('../../src/characters/statMods.js');
const { applySpell, tickActiveEffects } = await import('../../src/magic/effects.js');
const { damageShieldPool } = await import('../../src/characters/playerEntity.js');

const effectsOf = (d) => [d.selfEffect, d.crouchEffect].flat().filter(Boolean);
// The bundle rig.js release() sends to castOnPlayer for an ability's self effects.
const bundleOf = (name, effects) => ({ name, rangeType: 0, element: 4, effects: effects.map(e => ({
  type: e.type, subType: e.subType, durationBase: e.rounds, durationMod: 0, durationPerLevel: 1,
  ...(e.combatPercent == null ? {} : { combatPercent: e.combatPercent }) })) });
const templates = [113, 114, 116, 117, 118, 119, 120, 121, 122, 123, 127, 513, 128, 124, 514, 115, 125, 126, 'bare'];
const SECONDS = 600, DT = 0.25, HP = 1000, INCOMING = 0.2 * HP; // 20% of max health a second breaks every shield
const rows = [];
for (const template of templates) {
  const weapon = template === 'bare' ? null : { templateIndex: template, group: 'Weapons' };
  const list = [];
  for (const a of ABILITIES) {
    if (!a.templates?.includes(template)) continue;
    const d = withBuffDuration(a, milestoneDelivery(a.id) ?? combinationDelivery(a.id, weapon));
    if (!d || d.requiresLink) continue;
    const shields = effectsOf(d).filter(e => e.type === 35);
    if (shields.length) list.push({ id: a.id.split('.').at(-1), name: a.name, pct: shields[0].combatPercent, cd: d.cooldownMs / 1000,
      seconds: shields[0].rounds * ROUND_SECONDS, fatigue: d.spend * FATIGUE_MULTIPLIER, effects: effectsOf(d) });
  }
  if (!list.length) continue;
  const hero = { isPlayer: true, stats: { speed: 100, strength: 100, endurance: 100 }, health: HP, maxHealth: HP, activeEffects: [] };
  const ready = new Map();
  let absorbed = 0, nextRound = ROUND_SECONDS;
  for (let t = 0; t < SECONDS; t += DT) {
    for (const s of list) {
      if ((ready.get(s.id) ?? 0) > t + 1e-9) continue;
      ready.set(s.id, t + s.cd);
      applySpell(bundleOf(s.name, s.effects), 30, hero, {}, () => 0, null, { bypassChance: true });
    }
    const dmg = INCOMING * DT;
    absorbed += dmg - damageShieldPool(hero, dmg);
    if (t + DT >= nextRound) { tickActiveEffects(hero, {}, () => 0); nextRound += ROUND_SECONDS; }
  }
  const maxPool = Math.max(...list.map(x => x.pct));
  // One pool per duration window started in the run (the first at t = 0): ceil(run / shortest duration) pools.
  const bound = maxPool * Math.ceil(SECONDS / Math.min(...list.map(x => x.seconds))) / SECONDS;
  const rate = absorbed / HP * 100 / SECONDS;
  rows.push({ template, shields: list.map(x => `${x.id} ${x.pct}%/${x.cd}s (lasts ${x.seconds}s, ${x.fatigue} fatigue)`).join('; '),
    maxPool, castRate: +list.reduce((s, x) => s + x.pct / x.cd, 0).toFixed(2), rate: +rate.toFixed(3), bound: +bound.toFixed(3) });
}
console.log(`Shield absorb from abilities usable with one weapon (all its skills >= 100), cast on cooldown under ${INCOMING / HP * 100}% max health a second for ${SECONDS} s:`);
console.log('template  absorbed %maxHP/s  bound (one pool per duration)  cast-rate if every cast refilled  shields');
for (const r of rows.sort((a, b) => b.rate - a.rate)) {
  console.log(`${String(r.template).padEnd(9)} ${String(r.rate).padStart(8)}  ${String(r.bound).padStart(8)} ${r.rate <= r.bound + 1e-9 ? 'ok  ' : 'OVER'}  ${String(r.castRate).padStart(6)}  pool<=${r.maxPool}%  ${r.shields}`);
}
const over = rows.filter(r => r.rate > r.bound + 1e-9);
console.log(over.length ? `REFILL OVER ONE POOL PER DURATION: ${over.map(r => r.template).join(', ')}` : 'every weapon: refill <= one pool per duration');

const speed = [];
for (const a of ABILITIES) {
  const d = milestoneDelivery(a.id) ?? combinationDelivery(a.id, null) ?? combinationDelivery(a.id, { templateIndex: 130, group: 'Weapons' })
    ?? racialDelivery(a.id) ?? (utilityProfile(a.id) && { selfEffect: (utilityProfile(a.id).effects ?? [utilityProfile(a.id)]).map(e => ({ ...e, type: e.effect })) });
  if (!d) continue;
  for (const e of [d.selfEffect, d.crouchEffect].flat().filter(Boolean)) if (e.type === 9 && e.subType === 6 && e.combatPercent) speed.push({ id: a.id.split('.').slice(1).join('.'), name: a.name, pct: e.combatPercent });
}
const runner = { isPlayer: true, stats: { speed: 100 }, health: 100, maxHealth: 100, activeEffects: [] };
for (const s of speed) applySpell(bundleOf(s.name, [{ type: 9, subType: 6, rounds: 10, combatPercent: s.pct }]), 30, runner, {}, () => 0, null, { bypassChance: true });
console.log(`\nSpeed (fortify subType 6) combatPercent buffs: ${speed.map(s => `${s.id} +${s.pct}%`).join(', ')}`);
console.log(`all cast on a Speed-100 hero: live Speed ${liveStat(runner, 'speed')} (strongest alone ${100 + Math.max(...speed.map(s => s.pct))}; before R6.1 distinct values added: ${100 + [...new Set(speed.map(s => s.pct))].reduce((n, p) => n + p, 0)})`);
