// ABL audit: catalogue of every combat ability, legacy technique and martial signature, built from PRODUCTION data
// and functions, with per-beat multipliers and timings measured through the real rig (ablRig.mjs).
// Writes docs/combat-audit/data/weapon_abilities.csv and docs/combat-audit/data/mastery_abilities.csv.
// Run: node tools/combatAudit/abilityCatalogue.mjs
import fs from 'node:fs';
import { makeHero, makeWeapon, timeAbility } from './ablRig.mjs';

const { ABILITIES } = await import('../../src/combat/abilities/registry.js');
const { milestoneDelivery } = await import('../../src/combat/abilities/milestones.js');
const { combinationDelivery } = await import('../../src/combat/abilities/combinations.js');
const { racialDelivery } = await import('../../src/combat/abilities/racialProfiles.js');
const { utilityProfile } = await import('../../src/combat/abilities/utilityProfiles.js');
const { withBuffDuration, buffRounds, ROUND_SECONDS, utilityBuffRounds } = await import('../../src/combat/abilities/buffDuration.js');
const { meleeBeatMult, shotMult, tunedAbility } = await import('../../src/combat/abilities/damage.js');
const { capstonePower } = await import('../../src/combat/abilities/capstones.js');
const { CAPSTONE_RECOVERY_MS } = await import('../../src/combat/abilities/engine.js');
const { FATIGUE_MULTIPLIER } = await import('../../src/characters/statMods.js');
const { SWING_FATIGUE_COST } = await import('../../src/combat/hostCombat.js');
const { weaponSkillUsed } = await import('../../src/characters/weapons.js');
const { SKILLS } = await import('../../src/characters/skills.js');
const { TECHNIQUES, techniqueMult, TECHNIQUE_BANDS } = await import('../../src/combat/technique/techniqueRoster.js');
const { SIGNATURE_TECHNIQUES, MARTIAL_NUMBERS } = await import('../../src/characters/martialPaths.js');
const { RACIAL_TRAITS } = await import('../../src/combat/abilities/racialProfiles.js');
const { ARROW_TEMPLATE } = await import('../../src/items/inventory.js');

const OUT = 'docs/combat-audit/data';
const FAMILY_TEMPLATE = { [SKILLS.ShortBlade]: 113, [SKILLS.LongBlade]: 120, [SKILLS.Axe]: 127, [SKILLS.BluntWeapon]: 124, [SKILLS.HandToHand]: 'bare', [SKILLS.Archery]: 130 };
const RACE_IDS = { Breton: 0, Redguard: 1, Nord: 2, DarkElf: 3, HighElf: 4, WoodElf: 5, Khajiit: 6, Argonian: 7, Imperial: 100, Lilmothit: 101, Lungaris: 102, Orc: 103 };

// Mirror of rig.js deliveryFor (src/combat/abilities/rig.js:43-49), kept literal so the CSV shows what the engine sees.
function deliveryFor(ability, weapon) {
  const profile = withBuffDuration(ability, milestoneDelivery(ability.id) ?? combinationDelivery(ability.id, weapon) ?? racialDelivery(ability.id));
  if (!profile) return null;
  const spend = profile.spend * FATIGUE_MULTIPLIER;
  const swings = profile.kind === 'self' ? 0 : (profile.beats ?? 1);
  return { ...profile, windUpMs: profile.windUpMs * 0.75, recoveryMs: profile.recoveryMs * 0.75, spend, fatigue: spend + SWING_FATIGUE_COST * swings + 1 };
}

const r2 = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : '');
const csvCell = (v) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const writeCsv = (file, rows) => {
  const cols = [...new Set(rows.flatMap(Object.keys))];
  fs.writeFileSync(file, [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n') + '\n');
};

// The budget scale is per weapon for combinations and racial abilities (damage.js abilityScale): pass the weapon held.
function beatMults(ability, d, powerMult, weapon = undefined) {
  if (d.kind === 'self') return [];
  if (d.kind === 'ranged') {
    const n = d.rain ? d.ammo : d.ammo ?? 1;
    return Array.from({ length: n }, () => shotMult(ability, d.potency, d.ammo ?? 1, weapon) * powerMult);
  }
  return Array.from({ length: d.beats ?? 1 }, (_, i) => meleeBeatMult(ability, d.potency, d.stages?.[i]?.share ?? 1 / (d.beats ?? 1), 0, weapon) * powerMult);
}
const selfEffects = (d) => [d.selfEffect, d.crouchEffect].flat().filter(Boolean)
  .map(e => `${e.type === 35 ? 'shield' : e.type === 9 ? 'fortify:' + ['STR', 'INT', 'WIL', 'AGI', 'END', 'PER', 'SPD', 'LUC'][e.subType] : e.type === 23 ? 'chameleon' : 'effect' + e.type}${e.combatPercent != null ? ' ' + e.combatPercent + '%' : ''} ${e.rounds}r=${e.rounds * ROUND_SECONDS}s${e.companionRange ? ' +companions' : ''}${d.crouchEffect === e ? ' (crouch)' : ''}`).join('; ');
const conditionals = (d) => {
  const out = [];
  const stages = d.stages ?? [d];
  stages.forEach((s, i) => {
    const tag = d.stages ? `b${i + 1}:` : '';
    for (const k of ['counterBonus', 'rearBonus', 'unawareBonus', 'lowHealthBonus', 'weakPointBonus', 'armorPierce', 'toHit']) {
      const v = s[k] ?? (d.stages ? undefined : undefined);
      if (v != null) out.push(`${tag}${k}=${v}`);
    }
    if (s.opening) out.push(`${tag}opens ${s.opening.channel}+${s.opening.share}/${s.opening.seconds}s`);
    if (s.exploit) out.push(`${tag}exploits ${s.exploit}`);
  });
  if (d.stages) for (const k of ['counterBonus', 'rearBonus', 'unawareBonus', 'lowHealthBonus', 'armorPierce', 'toHit', 'opening', 'exploit'])
    if (d[k] != null) out.push(`profile.${k}(unused by stages)=${typeof d[k] === 'object' ? JSON.stringify(d[k]) : d[k]}`);
  if (d.execution) out.push(`execution +${d.execution.bonus} if dist>=${d.execution.rangeM}m & missing>=${d.execution.missingHealth}`);
  if (d.targetMark) out.push(`marks target ${d.targetMark.seconds}s +${d.targetMark.bonus}`);
  if (d.rhythm) out.push(`rhythm +${d.rhythm.bonus}/streak x${d.rhythm.shots} in ${d.rhythm.windowMs}ms`);
  if (d.edgeRitual) out.push('edge ritual: next 3 short-blade hits x1.25 (stand) or +2% max fatigue each (crouch)');
  if (d.accuracy) out.push(`accuracy +${d.accuracy.bonus} for ${d.accuracy.seconds}s`);
  if (d.takedownCooldownMs) out.push(`kill shortens own cooldown to ${d.takedownCooldownMs}ms`);
  if (d.standPotency) out.push(`stand potency +${d.standPotency}`);
  return out.join('; ');
};
const aoe = (d) => {
  const stages = d.stages ?? [d];
  return stages.map(s => (s.targetCap ?? d.targetCap ?? (d.burstCap ? 'burst' + d.burstCap : d.pierce ? 'pierce' + d.pierce : 1))
    + (s.arcRad ?? d.arcRad ? `@${Math.round(((s.arcRad ?? d.arcRad) * 2 * 180) / Math.PI)}deg` : s.halfWidthM ?? d.halfWidthM ? `@lane${s.halfWidthM ?? d.halfWidthM}` : '')).join('|');
};
const cc = (d) => [...(d.stages ?? [d]).map(s => s.control), d.finishControl].filter(Boolean)
  .map(c => `${c.poiseShare != null ? 'poise' + c.poiseShare : ''}${c.shove ? ' shove' + c.shove : ''}`).join('|') + (d.slow ? ` slow${d.slow}r` : '');
const move = (d) => { const a = d.stages?.[0]?.advance ?? d.advance; return a ? `${a.mech}/${a.aim} ${a.length ?? (a.range ? a.range.join('-') : '')}m${a.apex ? ' apex' + a.apex : ''}` : ''; };

const rowsWeapon = [], rowsMastery = [];
const refA = makeHero({ rank: 100 });          // skill 100, level 30, stats 100, Daedric
const refB = Object.assign(makeHero({ rank: 120 }), { masterSkills: true, masteredSkills: [...Array(35).keys()] }); // skill 120 (offline Master Skills; capstonePower clamps at 120)

for (const ability of ABILITIES) {
  if (ability.category === 'utility') {
    const p = utilityProfile(ability.id);
    rowsMastery.push({ group: 'utility', id: ability.id, name: ability.name, unlock: `any physical skill >= ${ability.rank}`,
      cooldownMs: p?.cooldownMs ?? 0, effects: JSON.stringify(p?.effects ?? { effect: p?.effect, subType: p?.subType, combatPercent: p?.combatPercent }),
      buffRounds: utilityBuffRounds(ability.rank), buffSeconds: utilityBuffRounds(ability.rank) * ROUND_SECONDS, travel: p?.travel ?? '', safePace: !!p?.safePace,
      description: p?.description ?? '' });
    continue;
  }
  const templates = ability.templates ?? ['bare', 113, 120, 127, 124, 130];
  const reps = [];
  if (ability.category === 'combination') {
    for (const skill of ability.skills) {
      const t = templates.find(x => (x === 'bare' ? SKILLS.HandToHand : weaponSkillUsed(x)) === skill) ?? FAMILY_TEMPLATE[skill];
      reps.push(t);
    }
  } else if (ability.race) {
    const d0 = racialDelivery(ability.id);
    reps.push(d0?.equipment === 'ranged' ? 130 : 120);
  } else reps.push(templates[0]);
  for (const template of reps) {
    const weapon = makeWeapon(template);
    const d = deliveryFor(ability, weapon);
    if (!d) continue;
    const skill = template === 'bare' ? SKILLS.HandToHand : weaponSkillUsed(template);
    const power = (hero) => (d.capstone ? 1 + capstonePower(d.capstone, hero, skill, weapon) / 100 : 1);
    const pA = power(refA), pB = power(refB);
    const mults = beatMults(ability, d, pA, weapon);
    const hero = makeHero({ rank: 100, race: ability.race ?? 'Nord' });
    if (ability.race) hero.raceId = RACE_IDS[ability.race];
    let timing = { ok: false };
    if (!d.requiresLink) {
      hero.items = [{ group: 'Weapons', templateIndex: ARROW_TEMPLATE, stackCount: 999, name: 'Arrows' }];
      try { timing = timeAbility(ability.id, { hero, weapon, foeDist: d.advance || d.stages?.[0]?.advance ? 3.2 : d.kind === 'ranged' ? 12 : 1.8 }); }
      catch (e) { timing = { ok: false, why: 'harness: ' + e.message.slice(0, 60) }; }
    }
    const measuredMults = timing.ok ? [...timing.hits.map(h => h.blow?.mult), ...timing.shots.map(s => s.technique?.mult)].filter(Number.isFinite) : [];
    const row = {
      id: ability.id, name: ability.name, category: ability.category, unlockRank: ability.rank, race: ability.race ?? '',
      skills: ability.skills.map(s => Object.keys(SKILLS).find(k => SKILLS[k] === s)).join('+'),
      template, kind: d.kind, capstone: d.capstone ? `${d.capstone.base}/${d.capstone.stat}` : '',
      tuned: tunedAbility(ability), potencyEffective: r2(d.potency), beats: d.kind === 'self' ? 0 : d.kind === 'ranged' ? (d.ammo ?? 1) : (d.beats ?? 1),
      shares: (d.stages ?? []).map(s => s.share).join('|'),
      powerMult_ref100: r2(pA), powerMult_ref120: r2(pB),
      beatMults_ref100: mults.map(r2).join('|'), totalMult_ref100: r2(mults.reduce((a, b) => a + b, 0)),
      totalMult_ref120: r2(beatMults(ability, d, pB, weapon).reduce((a, b) => a + b, 0)),
      measuredMults: measuredMults.map(r2).join('|'),
      spendRaw: d.spend / FATIGUE_MULTIPLIER, fatigueReserved: d.spend, fatigueRequired: d.fatigue, fatiguePerUse: d.spend + SWING_FATIGUE_COST * (d.kind === 'self' ? 0 : (d.beats ?? 1)),
      ammo: d.ammo ?? '', cooldownMs: d.cooldownMs, sharedCapstoneRecoveryMs: d.capstone && !d.requiresLink ? CAPSTONE_RECOVERY_MS : '',
      windUpMs: r2(d.windUpMs), activeMs: d.activeMs, recoveryMs: r2(d.recoveryMs), tempo: d.tempo ?? '',
      lockS_measured: timing.ok ? r2(timing.lockS) : '', hitTimesS: timing.ok ? [...timing.hits.map(h => r2(h.at)), ...timing.shots.map(s => r2(s.at))].join('|') : (timing.why ?? (d.requiresLink ? 'needs link' : '')),
      rangeM: d.stages ? d.stages.map(s => s.rangeM).join('|') : d.rangeM, aoe: aoe(d), cc: cc(d), movement: move(d), stance: d.stance ? `drift<=${d.stance.driftM}${d.stance.aimRad ? ' aim<=' + d.stance.aimRad : ''}` : '',
      buffs: selfEffects(d), buffRounds: buffRounds(ability), conditionals: conditionals(d), requiresLink: !!d.requiresLink, linkMs: d.linkMs ?? '',
      description: d.description ?? '',
    };
    (ability.category === 'weapon' ? rowsWeapon : rowsMastery).push({ group: ability.category, ...row });
  }
  if (ability.category === 'combination' && ability.templates.some(t => t !== 'bare' && weaponSkillUsed(t) === SKILLS.Archery)) {
    // The ranged opener of a hunting combination: its delivery when an archery weapon is held.
    const bow = makeWeapon(130), d = deliveryFor(ability, bow);
    if (d && !rowsMastery.some(r => r.id === ability.id && r.template === 130)) {
      const pA = d.capstone ? 1 + capstonePower(d.capstone, refA, SKILLS.Archery, bow) / 100 : 1;
      rowsMastery.push({ group: 'combination-opener', id: ability.id, name: ability.name, category: 'combination', unlockRank: ability.rank, template: 130, kind: d.kind,
        capstone: d.capstone ? `${d.capstone.base}/${d.capstone.stat}` : '', potencyEffective: r2(d.potency), beats: d.ammo, powerMult_ref100: r2(pA),
        beatMults_ref100: beatMults(ability, d, pA, bow).map(r2).join('|'), totalMult_ref100: r2(beatMults(ability, d, pA, bow).reduce((a, b) => a + b, 0)),
        spendRaw: d.spend / FATIGUE_MULTIPLIER, fatigueReserved: d.spend, cooldownMs: d.cooldownMs, sharedCapstoneRecoveryMs: d.capstone ? CAPSTONE_RECOVERY_MS : '',
        windUpMs: r2(d.windUpMs), activeMs: d.activeMs, recoveryMs: r2(d.recoveryMs), linkMs: d.linkMs, buffs: selfEffects(d), conditionals: conditionals(d), description: d.description ?? '' });
    }
  }
}

// Legacy weapon techniques (loot-rarity item lines) and martial-path signature forms: src/combat/technique/techniqueRoster.js,
// src/characters/martialPaths.js. Their multiplier is techniqueMult(base, value) on the rolled hit (blowMult).
// R6.2 (D14a): the techniques are retired and each line is a passive of the technique's sustained gain
// (techniqueGain.mjs over the attack periods techniquePeriods.mjs measures in its own process; the passive is
// src/items/techniqueLegacy.js, checked within 5% by itemProgression.mjs case techniqueLegacy).
const { execFileSync } = await import('node:child_process');
const { sustainedGainPct } = await import('./techniqueGain.mjs');
const { techniquePassivePct } = await import('../../src/items/techniqueLegacy.js');
const { fileURLToPath } = await import('node:url');
const PERIODS = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./techniquePeriods.mjs', import.meta.url))], { encoding: 'utf8' }).trim().split('\n').pop());
for (const [id, t] of Object.entries(TECHNIQUES)) {
  for (const [band, [lo, hi]] of Object.entries(TECHNIQUE_BANDS)) {
    const T = PERIODS[t.families[0]];
    rowsMastery.push({ group: 'legacy-technique', id, name: t.name, category: 'technique', unlock: `${band} item line ${lo}-${hi}`, families: t.families.join('+'),
      mech: t.mech, baseMult: t.base, multLo: r2(techniqueMult(t.base, lo)), multHi: r2(techniqueMult(t.base, hi)),
      perArrowOrTarget: t.arrows ? `${t.arrows} arrows` : t.through ? `pierce ${t.through}` : t.arc === 'all' ? 'all in reach' : t.single ? 'single' : 'arc',
      fatigueReserved: Math.round(t.fatigue * FATIGUE_MULTIPLIER), cooldownMs: t.cooldown * 1000, toHit: t.toHit ?? '', wounded: t.wounded ?? '', reach: t.reach ?? t.radius ?? t.length ?? '',
      retired: 'R6.2', attackPeriodS: T, sustainedGainPct: `${r2(sustainedGainPct(t, lo, T))}-${r2(sustainedGainPct(t, hi, T))}`,
      passivePct: `${r2(techniquePassivePct(id, lo))}-${r2(techniquePassivePct(id, hi))}` });
  }
}
for (const [id, t] of Object.entries(SIGNATURE_TECHNIQUES)) {
  rowsMastery.push({ group: 'martial-signature', id, name: t.en, category: 'signature', unlock: `martial path ${t.path} (two mastered weapon skills)`, families: t.families.join('+'),
    mech: t.mech, baseMult: t.base, multLo: t.base, multHi: t.base, perArrowOrTarget: t.arrows ? `${t.arrows} arrows` : t.through ? `pierce ${t.through}` : t.arc === 'all' ? 'all in reach' : t.single ? 'single' : t.mech,
    fatigueReserved: Math.round(t.fatigue * FATIGUE_MULTIPLIER), cooldownMs: t.cooldown * 1000, sharedCooldown: `sig:${t.path}`, toHit: t.toHit ?? '', reach: t.reach ?? t.radius ?? t.length ?? '',
    rider: JSON.stringify(MARTIAL_NUMBERS[id] ?? MARTIAL_NUMBERS[{ huntersPounce: 'huntersMark', vanishingShot: 'vanishingStrike', fellingVolley: 'fellingStrike', hallowedShot: 'hallowedStrike', windVolley: 'windstrike', windKick: 'windstrike' }[id]] ?? null) });
}
for (const [race, trait] of Object.entries(RACIAL_TRAITS)) {
  rowsMastery.push({ group: 'racial-passive', id: 'racial-trait.' + race, name: race, category: 'racial', guard: trait.guard ?? '', guardShare: trait.guard ? (trait.guardShare ?? 0.15) : '',
    guardCondition: trait.guardCondition ?? '', pace: trait.pace, paceCondition: trait.condition ?? '', description: trait.passive + ' ' + trait.movement });
}

fs.mkdirSync(OUT, { recursive: true });
writeCsv(`${OUT}/weapon_abilities.csv`, rowsWeapon);
writeCsv(`${OUT}/mastery_abilities.csv`, rowsMastery);
console.log(`weapon_abilities.csv: ${rowsWeapon.length} rows; mastery_abilities.csv: ${rowsMastery.length} rows`);
const bad = [...rowsWeapon, ...rowsMastery].filter(r => r.measuredMults && r.beatMults_ref100 && r.kind === 'melee'
  && r.measuredMults.split('|').some((m, i) => Math.abs(+m - +r.beatMults_ref100.split('|')[i]) > 0.02));
console.log('melee rows whose rig-measured beat mult differs from the computed one:', bad.map(r => r.id).join(', ') || 'none');
const untimed = [...rowsWeapon, ...rowsMastery].filter(r => r.kind && r.kind !== 'self' && !r.lockS_measured && !r.requiresLink && r.group !== 'combination-opener');
console.log('not timed through the rig:', untimed.map(r => `${r.id}(${r.hitTimesS})`).join(', ') || 'none');
