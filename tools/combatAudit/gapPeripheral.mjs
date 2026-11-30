#!/usr/bin/env node
// COMBAT AUDIT (GAP, diagnostic only, changes nothing at runtime): peripheral damage and healing sources measured on the
// PRODUCTION modules: the player damage door for non-foe damage, potions (classic, Potent, provisioning cauldron),
// provisioning dishes, falls, flat environmental damage, and the necromancy spell prices.
//
// Run:  node tools/combatAudit/gapPeripheral.mjs
// Out:  docs/combat-audit/data/gap_peripheral.csv (one row per measured quantity) + a PASS/FAIL probe table on stdout.
import fs from 'node:fs';
import path from 'node:path';
import { isMain } from '../lib/isMain.mjs';
import { hurtPlayer, setFoeBlowProbe, registerPlayerDamageMod, registerPlayerDeathSave } from '../../src/characters/playerEntity.js';
import { POTION_RECIPES, potionRecipeKey } from '../../src/items/potionRecipes.js';
import { potionBundle } from '../../src/items/potions.js';
import { potentEffect, scaleEffect, POTENT } from '../../src/net/alchemyLaw.js';
import { provPlan, CAULDRON_KEYS, traitsOf, BASES, POT_KEYS } from '../../src/net/provision/provisionLaw.js';
import { playerFallDamage, WARDROBE_FALL_MOST } from '../../src/scenes/shared.js';
import { FALL_DAMAGE_THRESHOLD } from '../../src/player/motor.js';
import { SUN_DAMAGE_AMOUNT, SUN_DAMAGE_PER_ROUNDS, HOLY_DAMAGE_AMOUNT } from '../../src/characters/passiveSpecials.js';
import { HEALTH_FLOOR, HARM_EVERY_MINUTES } from '../../src/systems/survival/needs.js';
import { necroSpells } from '../../src/systems/necromancy/necromancy.js';
import { calculateCastCost } from '../../src/magic/spellcost.js';

const OUT = 'docs/combat-audit/data';
// Reference player HP by level: enemies.csv playerHp (heroMeasure anchors, +10/level past 30).
const REF_HP = { 1: 40, 10: 115, 20: 210, 30: 310, 45: 460 };
const LEVELS = [1, 10, 20, 30, 45];
// Expected rollMagnitude (spellcast.js:115): base + plus x floor(level / per), both ranges at their means.
const expMag = (e, L) => ((e.magnitudeBaseLow + e.magnitudeBaseHigh) / 2) + ((e.magnitudeLevelBase + e.magnitudeLevelHigh) / 2) * Math.floor(L / Math.max(1, e.magnitudePerLevel));

export function measure() {
  const rows = [];
  const probes = [];
  const probe = (id, ok, detail) => probes.push({ id, result: ok ? 'CONFIRMED' : 'NOT REPRODUCED', detail });

  // 1. The player door for damage that is not a foe's blow (falls, traps, survival, poison, blight, spells).
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    let modCalls = 0, saveCalls = 0;
    registerPlayerDamageMod('gap-probe', (_e, d) => { modCalls++; return Math.min(d, 25); }); // stands in for Unyielding (25% of max)
    registerPlayerDeathSave('gap-probe', () => { saveCalls++; return false; });
    setFoeBlowProbe(() => false);
    hurtPlayer(e, 200); // a 45 m fall at 5 HP/m past 5 m
    const capped = e.health;
    e.health = 100; hurtPlayer(e, 200, { bypassShield: true }); // drowning / rest-in-water / Elite Breach / ketch shape
    const bypass = e.health;
    e.health = 100; registerPlayerDamageMod('gap-probe', null); hurtPlayer(e, 200);
    const oneShot = e.health;
    registerPlayerDeathSave('gap-probe', null);
    setFoeBlowProbe(null);
    probe('GAP-door-nonfoe-mods', capped === 75 && modCalls === 1, `200 non-foe damage at 100/100 through a 25%-of-max guard -> health ${capped} (guard ran ${modCalls}x)`);
    probe('GAP-door-nonfoe-deathsave', saveCalls >= 1, `death saves consulted for non-foe damage: ${saveCalls} call(s)`);
    probe('GAP-door-nonfoe-no-oneshot', oneShot === 0, `200 non-foe damage at full health without guards -> health ${oneShot} (one-shot guard needs a foe blow)`);
    probe('GAP-door-bypass', bypass === 0, `bypassShield 200 at 100/100 -> health ${bypass} (no guard, no save)`);
  }

  // 2. Potions: classic magnitudes, Potent (alchemy profession), provisioning cauldron potency.
  const byName = Object.fromEntries(POTION_RECIPES.map((r) => [r.name, r]));
  for (const name of ['healing', 'healTrue', 'restorePower', 'stamina', 'orcStrength']) {
    const b = potionBundle(potionRecipeKey(byName[name].ingredients));
    const e = b.effects[0];
    for (const L of LEVELS) {
      const plain = expMag(e, L);
      rows.push({ group: 'potion', item: name, level: L, value: plain, unit: 'magnitude', vsRefHp: name.startsWith('heal') ? +(plain / REF_HP[L]).toFixed(2) : '', note: `price ${byName[name].price}` });
      for (const pct of [POTENT.pct, POTENT.masterPct]) rows.push({ group: 'potion-potent', item: name, level: L, value: expMag(potentEffect(e, pct, L), L), unit: `magnitude @+${pct}%`, vsRefHp: '', note: 'alchemy Potent' });
    }
  }
  // Provisioning cauldron: the best plan (rank 100, Elixir Vitae base, full simmer) for one and two traits.
  const best = BASES.reduce((a, b) => (b.pct > a.pct ? b : a));
  // Two keys per trait, all distinct (a plant's p1/p2 twins count as one key).
  const holder = (k) => (/^p[12]:/.test(k) ? `plant:${k.slice(3)}` : k);
  const keysFor = (traits) => {
    const used = new Set(), out = [];
    for (const t of traits) {
      const ks = CAULDRON_KEYS.filter((k) => traitsOf(k, 'cauldron').includes(t) && !used.has(holder(k)));
      const pick = [];
      for (const k of ks) { if (pick.length < 2 && !pick.some((p) => holder(p) === holder(k))) pick.push(k); }
      if (pick.length < 2) return null;
      for (const k of pick) { used.add(holder(k)); out.push(k); }
    }
    return out;
  };
  for (const traits of [['healTrue'], ['healTrue', 'restorePower'], ['healTrue', 'orcStrength']]) {
    const keys = keysFor(traits);
    if (!keys) continue;
    const plan = provPlan({ kind: 'cauldron', keys, base: best.key }, 100, 1);
    rows.push({ group: 'prov-potion', item: traits.join('+'), level: 100, value: plan.ok ? plan.potent : plan.error, unit: 'potent %', vsRefHp: '', note: `traits ${plan.traits?.join('|')} share ${plan.share}` });
    if (plan.ok) {
      const e = potionBundle(potionRecipeKey(byName.healTrue.ingredients)).effects[0];
      const scaled = scaleEffect(e, plan.potent, 30);
      rows.push({ group: 'prov-potion', item: `${traits.join('+')} Heal True part`, level: 30, value: expMag(scaled, 30), unit: 'HP healed', vsRefHp: +(expMag(scaled, 30) / REF_HP[30]).toFixed(2), note: `x${(1 + plan.potent / 100).toFixed(2)} of ${expMag(e, 30)}` });
    }
  }
  // Provisioning dishes: rank 100, full simmer, one stat trait vs four.
  {
    const stat = POT_KEYS.filter((k) => traitsOf(k, 'pot').includes('mighty')).slice(0, 2);
    const plan = provPlan({ kind: 'pot', keys: stat }, 100, 1);
    rows.push({ group: 'prov-dish', item: 'mighty (1 trait)', level: 100, value: plan.ok ? plan.magnitude : plan.error, unit: 'Fortify STR', vsRefHp: '', note: plan.ok ? `${plan.minutes} min, strength ${plan.strength.toFixed(3)}` : '' });
  }

  // 3. Falls, flat environmental damage.
  for (const m of [10, 20, 30, 50]) {
    const d = playerFallDamage({}, m), dWard = playerFallDamage({ _mods: { fallLess: WARDROBE_FALL_MOST } }, m);
    for (const L of [1, 30]) rows.push({ group: 'fall', item: `${m} m`, level: L, value: d, unit: 'HP', vsRefHp: +(d / REF_HP[L]).toFixed(2), note: `threshold ${FALL_DAMAGE_THRESHOLD} m; wardrobe -${WARDROBE_FALL_MOST}% -> ${dWard}` });
  }
  for (const L of [1, 30]) {
    rows.push({ group: 'env', item: 'sun (career sunDamage, no hood)', level: L, value: SUN_DAMAGE_AMOUNT, unit: `HP per ${SUN_DAMAGE_PER_ROUNDS} rounds`, vsRefHp: +(SUN_DAMAGE_AMOUNT / REF_HP[L]).toFixed(3), note: 'flat' });
    rows.push({ group: 'env', item: 'holy place (vampire/career)', level: L, value: HOLY_DAMAGE_AMOUNT, unit: 'HP per 4 rounds', vsRefHp: +(HOLY_DAMAGE_AMOUNT / REF_HP[L]).toFixed(3), note: 'flat' });
    rows.push({ group: 'env', item: 'survival heat/cold/thirst bite', level: L, value: '1..', unit: `HP per ${HARM_EVERY_MINUTES} game min`, vsRefHp: '', note: `floored at ${HEALTH_FLOOR} HP only for replayed minutes, naked and sun` });
    rows.push({ group: 'env', item: 'Rodney barrage (Cromwark)', level: L, value: '30-45% maxHP', unit: 'per landed mark', vsRefHp: '0.30-0.45', note: 'cromwarkBlight.js:73 hurt(.3+.05*level); through playerDamageMods' });
  }

  // 4. Necromancy spell prices (online pricing, Mysticism 25/50/100).
  const casterAt = (s) => { const o = {}; for (let i = 0; i < 35; i++) o[i] = s; return { isPlayer: false, level: 30, skills: Array(35).fill(Math.min(100, s)), skillOverrides: o, career: {}, activeEffects: [] }; };
  for (const sp of necroSpells()) {
    const c = [25, 50, 100].map((s) => calculateCastCost(sp, casterAt(s), { portMods: false, online: true }));
    rows.push({ group: 'necro-spell', item: sp.name, level: '', value: c[1].sp, unit: 'sp @ skill 50', vsRefHp: '', note: `gold ${c[0].gold}; sp @25/50/100 ${c.map((x) => x.sp).join('/')}` });
  }
  return { rows, probes };
}

if (isMain(import.meta.url)) {
  const { rows, probes } = measure();
  fs.mkdirSync(OUT, { recursive: true });
  const cols = ['group', 'item', 'level', 'value', 'unit', 'vsRefHp', 'note'];
  const q = (v) => (/[,"]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
  fs.writeFileSync(path.join(OUT, 'gap_peripheral.csv'), [cols.join(','), ...rows.map((r) => cols.map((k) => q(r[k] ?? '')).join(','))].join('\n') + '\n');
  console.table(probes);
  console.table(rows.filter((r) => r.group !== 'potion-potent'));
}
