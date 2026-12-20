#!/usr/bin/env node
// COMBAT AUDIT (GAP, diagnostic only, changes nothing at runtime): peripheral damage and healing sources measured on the
// PRODUCTION modules: the player damage door for non-foe damage, potions (classic, Potent, provisioning cauldron),
// provisioning dishes, falls, flat environmental damage, and the necromancy spell prices.
// R5.5 (fix plan R5.5, 13 C11): rows GAP-04-*, GAP-05-* and GAP-06-* report FIXED when the fixed behaviour holds and
// REGRESSED otherwise (the process exits 1 on a REGRESSED row); the other door rows say what stays by design.
//
// Run:  node tools/combatAudit/gapPeripheral.mjs
// Out:  docs/archive/combat-audit/data/gap_peripheral.csv (one row per measured quantity) + a PASS/FAIL probe table on stdout.
import fs from 'node:fs';
import path from 'node:path';
import { isMain } from '../lib/isMain.mjs';
import { hurtPlayer, setFoeBlowProbe, registerPlayerDamageMod, registerPlayerDeathSave, registerPlayerBlowCap, setOneShotGuardClock } from '../../src/characters/playerEntity.js';
import * as door from '../../src/combat/core/playerDoor.js';
import * as cooldown from '../../src/items/restoreCooldown.js';
import { useItem } from '../../src/items/useItem.js';
import { createPotion } from '../../src/items/loot.js';
import { provItems } from '../../src/professions/provItems.js';
import { validItemField } from '../../src/items/itemFields.js';
import { itemFindings } from '../../src/items/itemLaw.js';
import * as provLaw from '../../src/net/provision/provisionLaw.js';
import * as champions from '../../src/characters/champions.js';
import { applyFoeDamage, FOE_DOOR_DUNGEON } from '../../src/combat/core/foeDoor.js';
import { PROF_RANK_MAX } from '../../src/net/professionLaw.js';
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

const OUT = 'docs/archive/combat-audit/data';
// Reference player HP by level: enemies.csv playerHp (heroMeasure anchors, +10/level past 30).
const REF_HP = { 1: 40, 10: 115, 20: 210, 30: 310, 45: 460 };
const LEVELS = [1, 10, 20, 30, 45];
// Expected rollMagnitude (spellcast.js:115): base + plus x floor(level / per), both ranges at their means.
const expMag = (e, L) => ((e.magnitudeBaseLow + e.magnitudeBaseHigh) / 2) + ((e.magnitudeLevelBase + e.magnitudeLevelHigh) / 2) * Math.floor(L / Math.max(1, e.magnitudePerLevel));

export function measure() {
  const rows = [];
  const probes = [];
  const probe = (id, ok, detail) => probes.push({ id, result: ok ? 'CONFIRMED' : 'NOT REPRODUCED', detail });
  const fixed = (id, ok, detail) => probes.push({ id, result: ok ? 'FIXED' : 'REGRESSED', detail });
  // Before R5.5 the door had no kinds: run the source's hurt bare.
  const asKind = (kind, fn) => (door.withPlayerDamageKind ? door.withPlayerDamageKind(kind, fn) : fn());

  // 1. The player door for damage that is not a foe's blow (falls, traps, survival, poison, blight, spells).
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    let modCalls = 0, saveCalls = 0;
    const seen = [];
    registerPlayerDamageMod('gap-probe', (_e, d) => { modCalls++; seen.push(door.playerDamageKind?.() ?? null); return Math.min(d, 25); }); // stands in for a 75% guard
    registerPlayerDeathSave('gap-probe', () => { saveCalls++; return false; });
    setFoeBlowProbe(() => false);
    asKind('env', () => hurtPlayer(e, 200)); // a 45 m fall at 5 HP/m past 5 m
    const envGuarded = e.health;
    e.health = 100; hurtPlayer(e, 200); // an unmarked hostile spell
    const spellGuarded = e.health;
    setFoeBlowProbe(() => true);
    e.health = 100; hurtPlayer(e, 30); // a marked foe blow (not lethal)
    setFoeBlowProbe(() => false);
    e.health = 100; hurtPlayer(e, 200, { bypassShield: true }); // drowning / rest-in-water / Elite Breach / ketch shape
    const bypass = e.health;
    registerPlayerDamageMod('gap-probe', null);
    // Unyielding is a hit cap after the floor (registerPlayerBlowCap): "no single hit can take more than 25%".
    registerPlayerBlowCap('gap-probe', (_e, d) => Math.min(d, 25));
    e.health = 100; hurtPlayer(e, 200);
    const spellCapped = e.health;
    e.health = 100; asKind('env', () => hurtPlayer(e, 200));
    const envCapped = e.health;
    registerPlayerBlowCap('gap-probe', null);
    e.health = 100; asKind('env', () => hurtPlayer(e, 200));
    const oneShot = e.health;
    registerPlayerDeathSave('gap-probe', null);
    setFoeBlowProbe(null);
    fixed('GAP-04-kind-booked', seen.join(',') === 'env,spell,blow', `the guard registries read the hurt's kind: fall ${seen[0]}, unmarked spell ${seen[1]}, marked foe blow ${seen[2]} (want env, spell, blow)`);
    fixed('GAP-04-env-no-hit-cap', envCapped === 0 && spellCapped === 75, `200 at 100/100 through a 25%-of-max hit cap: fall -> health ${envCapped} (a fall is not a hit), spell -> ${spellCapped}`);
    fixed('GAP-04-env-guard-floor', envGuarded === spellGuarded && envGuarded < 75 && envGuarded > 0, `200 through a 25%-of-max guard: fall -> health ${envGuarded}, spell -> ${spellGuarded} (guards and the R4.1 floor alike, ${modCalls} guard calls)`);
    probe('GAP-door-nonfoe-deathsave', saveCalls >= 1, `kept: death saves still answer non-foe damage: ${saveCalls} call(s)`);
    probe('GAP-door-nonfoe-no-oneshot', oneShot === 0, `kept: 200 world harm at full health without guards -> health ${oneShot} (the one-shot guard is for foe blows)`);
    probe('GAP-door-bypass', bypass === 0, `kept: bypassShield 200 at 100/100 -> health ${bypass} (SetHealth-style: no guard, no save)`);
  }

  // 1b. GAP-06: a thorned champion's rebound from the health the blow took, after the foe door, as a foe blow.
  {
    setOneShotGuardClock(() => 1000);
    const player = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    const deps = { mode: FOE_DOOR_DUNGEON, between: () => false, now: () => 0, tough: () => false, fightN: () => 1, say: null, thorns: null, foes: () => [] };
    const strike = (foeHp, blow) => {
      champions._resetChampionThornsForTests?.();
      const f = { entity: { champion: 'thorned', health: foeHp, maxHealth: foeHp, activeEffects: [] } };
      player.health = 100; player._oneShotAt = undefined;
      champions.championStrike(player, f.entity, blow);
      applyFoeDamage(f, blow, { fromPlayer: true, bypassShield: false, kind: 'melee', peer: false, peerId: null, whole: false, weapon: null, element: null, striker: null, cast: null }, deps);
      return player.health;
    };
    const low = strike(50, 2000), big = strike(1000, 2000), plain = strike(500, 70);
    setOneShotGuardClock(null);
    fixed('GAP-06-thorns-post-door', low === 93 && plain === 90, `2,000 blow on a thorned champion with 50 HP left -> striker 100 -> ${low} (a seventh of the 50 taken; was a seventh of 2,000); 70 on 500 HP -> ${plain}`);
    fixed('GAP-06-thorns-oneshot', big === 1, `2,000 blow taking 1,000 -> 143 rebound at 100/100 -> striker ${big} (the one-shot guard holds a thorns rebound)`);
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

  // 2b. GAP-05: the restoring draughts' wait (per kind) and the provisioning mark's bounds.
  {
    let t = 500;
    cooldown.setRestoreClock?.(() => t);
    cooldown._resetRestoreWaitsForTests?.();
    const drank = [];
    const drinkPotion = (key) => { drank.push(key); return `potion ${key}`; };
    const bottle = (name) => createPotion(potionRecipeKey(byName[name].ingredients));
    const bag = [bottle('healTrue'), bottle('healTrue'), bottle('restorePower')];
    const use = (it) => useItem(it, bag, { drinkPotion });
    const first = use(bag[0]).kind;
    const second = use(bag[0]);
    const kept = bag.length;
    const other = use(bag.find((it) => it.potionRecipeKey === potionRecipeKey(byName.restorePower.ingredients))).kind;
    t += 10;
    const later = use(bag[0]).kind;
    cooldown.setRestoreClock?.(null);
    cooldown._resetRestoreWaitsForTests?.();
    fixed('GAP-05-restore-wait', first === 'potion' && second.kind === 'refused' && kept === 2 && other === 'potion' && later === 'potion' && drank.length === 3,
      `Heal True -> ${first}; a second at once -> ${second.kind}${second.text ? ` ("${second.text}")` : ''}, ${kept} of 3 bottles left; Restore Power meanwhile -> ${other}; Heal True 10 s later -> ${later}`);
    // Every honest cauldron and pot plan's mark passes; a forged +200% brew does not.
    let honest = 0, refused = 0;
    const keysFor = (kind, n, seed) => {
      const pool = kind === 'cauldron' ? CAULDRON_KEYS : POT_KEYS;
      const out = [], used = new Set();
      for (let i = 0; out.length < n && i < pool.length * 3; i++) {
        const k = pool[(seed * 7 + i * 13) % pool.length];
        const h = /^p[12]:/.test(k) ? `plant:${k.slice(3)}` : k;
        if (!used.has(h)) { used.add(h); out.push(k); }
      }
      return out;
    };
    for (const kind of ['cauldron', 'pot']) for (let rank = 0; rank <= PROF_RANK_MAX; rank += 5) for (const simmer of [0, 0.5, 1]) for (const n of [2, 3, 4]) for (let seed = 0; seed < 40; seed++) for (const b of BASES) {
      const plan = provPlan({ kind, keys: keysFor(kind, n, seed), base: b.key }, rank, simmer, true);
      if (plan.ok) for (const it of provItems({ prov: plan })) { honest++; if (validItemField('prov', it.prov) === undefined || itemFindings(it).length) refused++; }
      if (kind === 'pot') break;
    }
    const forged = provItems({ prov: { kind: 'cauldron', traits: ['healTrue'], potent: 200, name: 'Potion of Heal True', count: 1 } })[0];
    const forgedOut = validItemField('prov', forged.prov) === undefined && itemFindings(forged).includes('shape');
    const potency = provLaw.provPotency ? provLaw.provPotency(200) : 200;
    fixed('GAP-05-prov-field', refused === 0 && honest > 0 && forgedOut, `${honest} honest made items: ${refused} refused; a forged +200% brew refused by the field and the item law: ${forgedOut}`);
    fixed('GAP-05-prov-potency', potency <= 115, `a brew's potency is drunk at most +${potency}% (the law's best: rank ${PROF_RANK_MAX}, Elixir Vitae, full simmer; scaleEffect alone allowed +200%)`);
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
  if (probes.some((p) => p.result === 'REGRESSED')) process.exitCode = 1;
}
