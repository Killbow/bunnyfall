#!/usr/bin/env node
// Combat audit (STA): small production probes that back the STA findings. Diagnostic only; prints PASS/FAIL lines.
// Run: node tools/combatAudit/staProbes.mjs
import { isMain } from '../lib/isMain.mjs';
import { liveStat } from '../../src/characters/statMods.js';
import { applySpell } from '../../src/magic/effects.js';
import { savingChance, savingThrow, ELEMENTS, EFFECT_FLAGS } from '../../src/magic/spellcast.js';
// S4.1 block: a fire saving throw whose first roll decides the ward and the rest the save (fixed 0.0 = always lands).
const savingThrowProbe = (t, wardRoll) => { let first = true; return savingThrow(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t, 0, () => (first ? ((first = false), wardRoll()) : 0.99)); };
import { hurtPlayer, setFoeBlowProbe, registerPlayerDamageMod, registerPlayerBlowEvasion, registerPlayerBlowCap, setOneShotGuardClock, ONE_SHOT_GUARD_S } from '../../src/characters/playerEntity.js';
import { GUARD_TOPS, guardRoom } from '../../src/characters/powerCeiling.js';
import { noteTailGuard } from '../../src/combat/core/playerDoor.js';
import { guardComposite, GUARD_FLOOR, glanceChance, GLANCE_MOST, armourKeepCurve, ARMOUR_LEAST } from '../../src/combat/balance/defence.js';
import { mulberry } from '../heroMeasure.mjs';
import { BALANCE } from '../../src/combat/balance/balanceConfig.js';
import { calculateAttackDamage } from '../../src/combat/formulas.js';
import { makeEnemyEntity } from '../../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../../src/characters/enemyBasics.js';
import { playerGlanceChance } from '../../src/combat/glance.js';
import { reviveForPlay } from '../../src/player/deathRespawn.js';
import { takeSavedCooldowns, giveSavedCooldowns } from '../../src/saves/savedCooldowns.js';
import { cooldownLeft } from '../../src/systems/vampire/disciplines.js';
import { snapshotPlayer, restorePlayer } from '../../src/saves/save.js';
import { _setLootPowersClockForTests } from '../../src/items/lootPowers.js';
import { _setSetPowersClockForTests, setPowerStates } from '../../src/items/sigilSetPowers.js';
import { effectiveSkill } from '../../src/characters/skillSoftcap.js';
import { honorSkillMultiplier } from '../../src/party/honorLaw.js';
import { tallySkill, SKILLS } from '../../src/characters/skills.js';
import { pcaaoArmorMaterialIdentifier, pcaaoFoldArmourPoints, pcaaoArmorToHit, pcaaoArmorDamageReductionWithWeapon } from '../../src/combat/pcaao.js';
import { mintCondition } from '../../src/items/itemTemplates.js';
import { equipItem, BODY_PARTS } from '../../src/characters/equip.js';
import { MODS } from './characterScaling.mjs';
import { setRenownLayer, onlineFirmHp } from '../../src/characters/renownLayer.js';
import { renownBonus, RENOWN_MAX } from '../../src/net/renown.js';

const out = [];
const check = (id, ok, detail) => { out.push({ id, result: ok ? 'CONFIRMED' : 'NOT REPRODUCED', detail }); };
// A finding a fix closed: the probe now guards the fixed behaviour.
const fixed = (id, ok, detail) => { out.push({ id, result: ok ? 'FIXED' : 'REGRESSED', detail }); };
const eff = (o) => ({ type: 9, subType: 6, durationBase: 2, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: 10, magnitudeBaseHigh: 10, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1, ...o });

export function probes() {
  // 1. combatPercent fortifies: each value keeps its own entry and rounds, but only the strongest applies (R6.1 ABL-06 /
  //    STA-05; they used to add after the 100 clamp: 100 -> 150).
  {
    const e = { isPlayer: true, stats: { speed: 100 }, activeEffects: [], maxHealth: 100, health: 100 };
    for (const pct of [8, 12, 14, 10, 6]) applySpell({ name: `a${pct}`, rangeType: 0, effects: [eff({ combatPercent: pct })] }, 10, e, {}, () => 0.5, { entity: e });
    applySpell({ name: 'dup8', rangeType: 0, effects: [eff({ combatPercent: 8 })] }, 10, e, {}, () => 0.5, { entity: e });
    const entries = e.activeEffects.filter((a) => a.kind === 'fortifyAttribute').length;
    const v = liveStat(e, 'speed');
    fixed('STA-combatPercent-stack', entries === 5 && v === 114, `5 distinct pcts -> ${entries} entries, a 2nd +8% merged; live Speed ${v} from base 100 (the strongest, +14%)`);
  }
  // 2. Same-magnitude Fortify from two different spells (different settings) stack; cap holds at 100.
  {
    const e = { isPlayer: true, stats: { strength: 60 }, activeEffects: [], maxHealth: 100, health: 100 };
    applySpell({ name: 'f1', rangeType: 0, effects: [eff({ subType: 0, magnitudeBaseLow: 30, magnitudeBaseHigh: 30 })] }, 10, e, {}, () => 0.5, { entity: e });
    applySpell({ name: 'f2', rangeType: 0, effects: [eff({ subType: 0, magnitudeBaseLow: 31, magnitudeBaseHigh: 31 })] }, 10, e, {}, () => 0.5, { entity: e });
    check('STA-fortify-stack-cap', liveStat(e, 'strength') === 100, `60 + 30 + 31 -> live ${liveStat(e, 'strength')} (two entries: ${e.activeEffects.length})`);
  }
  // 3. (S4.1, magic lane) Fold resist lands after the immunity test, capped at 45 per element; only racial and career
  // Immune flags make a body immune. Reports FIXED when the fixed behaviour holds, REGRESSED otherwise.
  {
    const fixed = (id, ok, detail) => { out.push({ id, result: ok ? 'FIXED' : 'REGRESSED', detail }); };
    // A fire-intolerant career (-25) keeps the sum under the 95 clamp, so the 45 cap shows in the chance.
    const t = { isPlayer: true, raceId: 2, race: 'Redguard', career: { lowToleranceFlags: EFFECT_FLAGS.Fire }, stats: { willpower: 50 }, activeEffects: [], _mods: { resist: { fire: 45 } } };
    const a = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    t._mods.resist.fire = 50;
    const b = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    t._mods.resist.fire = 200;
    const c = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, t);
    fixed('STA-resist-immunity', !b.immune && !c.immune && b.chance === a.chance && c.chance === a.chance,
      `WIL 50, fire-intolerant career: resist 45 -> chance ${a.chance}; resist 50 -> immune=${b.immune} chance ${b.chance}; resist 200 -> immune=${c.immune} chance ${c.chance}`);
    const career = { immunityFlags: EFFECT_FLAGS.Fire };
    const d = savingChance(ELEMENTS.Fire, EFFECT_FLAGS.Fire, { ...t, career, _mods: { resist: {} } });
    const ward = { kind: 'elementalResistance', element: ELEMENTS.Fire, chance: 60 };
    const held = { ...t, career: {}, _mods: { resist: {} }, stats: { willpower: 50 }, activeEffects: [ward, { ...ward }] };
    let landed = 0;
    for (let i = 0; i < 100; i++) { const r = i / 100; if (savingThrowProbe(held, () => r) > 0) landed++; }
    fixed('STA-resist-flags-and-wards', d.immune && landed > 0, `career Immune fire flag -> immune=${d.immune}; two held 60% fire wards -> ${landed}/100 rolls get past the ward (cap 95)`);
  }
  // 4. One-shot guard (STA-04, fixed by S3c.1): a lethal foe blow at full health leaves 1 HP once per 60 s, not every time.
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    let now = 1000;
    setOneShotGuardClock(() => now);
    setFoeBlowProbe(() => true);
    let lived = 0;
    for (let i = 0; i < 50; i++) { e.health = e.maxHealth; hurtPlayer(e, 10_000); if (e.health === 1) lived++; }
    now += ONE_SHOT_GUARD_S - 1; e.health = e.maxHealth; hurtPlayer(e, 10_000);
    const early = e.health;
    now += 1; e.health = e.maxHealth; hurtPlayer(e, 10_000);
    const later = e.health;
    setFoeBlowProbe(null);
    setOneShotGuardClock(null);
    fixed('STA-oneshot-loop', lived === 1 && early === 0 && later === 1,
      `50 lethal blows (10000 dmg) each from full health: survived ${lived}/50; at +${ONE_SHOT_GUARD_S - 1} s health ${early}, at +${ONE_SHOT_GUARD_S} s health ${later}`);
  }
  // 4b. Death ends carried combat boons (STA-08, fixed by S3c.1); worn-item, permanent and meal entries stay.
  {
    const e = { isPlayer: true, maxHealth: 100, health: 0, fatigue: 0, stats: {}, activeEffects: [
      { kind: 'shield', shieldRemaining: 80, roundsRemaining: 5 },
      { kind: 'fortifyAttribute', stat: 'strength', magnitude: 20, roundsRemaining: 5 },
      { kind: 'fortifyAttribute', stat: 'speed', combatPercent: 8, roundsRemaining: 5 },
      { kind: 'regenerate', roundsRemaining: 5 },
      { kind: 'elementalResistance', element: 0, chance: 50, roundsRemaining: 5 },
      { kind: 'fortifyAttribute', stat: 'luck', magnitude: 5, roundsRemaining: 5, heldItem: {} },
      { kind: 'fortifyAttribute', stat: 'endurance', magnitude: 5, roundsRemaining: 5, bundleIcon: 3 },
      { kind: 'racialOverride', permanent: true },
    ] };
    const r = reviveForPlay(e);
    const kept = e.activeEffects.map((a) => a.heldItem ? 'worn' : a.bundleIcon === 3 ? 'meal' : a.kind);
    fixed('STA-death-boons', e.activeEffects.length === 3 && kept.join() === 'worn,meal,racialOverride',
      `death with shield, 2 fortifies, Regenerate, resistance up -> ended [${r.boons.join(', ')}]; kept [${kept.join(', ')}]`);
  }
  // 4c. Cooldowns are saved as seconds left (STA-07, fixed by S3c.1): a reload keeps the guard on its cooldown.
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    let now = 50;
    setOneShotGuardClock(() => now);
    setFoeBlowProbe(() => true);
    hurtPlayer(e, 10_000);
    now += 20;
    const saved = JSON.parse(JSON.stringify(takeSavedCooldowns(e)));
    const loaded = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    now = 5;
    giveSavedCooldowns(loaded, saved);
    hurtPlayer(loaded, 10_000);
    const afterLoad = loaded.health;
    const old = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    giveSavedCooldowns(old, undefined);
    hurtPlayer(old, 10_000);
    setFoeBlowProbe(null);
    setOneShotGuardClock(null);
    fixed('STA-cooldown-reload', saved.guard?.oneShot === ONE_SHOT_GUARD_S - 20 && afterLoad === 0 && old.health === 1,
      `guard held, 20 s later saved ${JSON.stringify(saved)}; after reload a lethal blow leaves ${afterLoad} HP; a save without cooldowns loads the guard ready (${old.health} HP)`);
  }
  // 4d. Discipline cooldowns ride the save too (MAG-19, fixed by S3c.1); a saved wait is capped at the Discipline's own.
  {
    const e = { isPlayer: true };
    giveSavedCooldowns(e, { disciplines: { bloodHeal: 12, beastFury: 999, nope: 5 } });
    const left = [cooldownLeft('bloodHeal'), cooldownLeft('beastFury')];
    const saved = takeSavedCooldowns(e).disciplines ?? {};
    giveSavedCooldowns(e, { disciplines: { bloodHeal: 1 } });
    const kept = cooldownLeft('bloodHeal');
    fixed('MAG-discipline-reload', left[0] === 12 && left[1] === 60 && Math.ceil(saved.bloodHeal) === 12 && !('nope' in saved) && kept === 12,
      `loaded {bloodHeal: 12, beastFury: 999} -> ready in ${left.join(' / ')} s; saved again ${JSON.stringify(saved)}; a shorter saved wait leaves ${kept} s`);
  }
  // 4e. Technique cooldowns (ABL-17, fixed by S3c.1). R6.2 retired the item techniques (D14a) and R6.2b the martial
  //     paths (M15), so no technique has a cooldown: a save from before holding technique and martial waits (item
  //     techniques, `sig:<path>` slots, Stand Firm) loads without error, and none of them is saved again.
  {
    const mk = () => ({ isPlayer: true, race: 'Nord', skills: [], fatigue: 1000, health: 100, maxHealth: 100, items: [], activeEffects: [] });
    const e = mk();
    const old = { techniques: { volley: 9, pierce: 999, 'sig:woodsman': 999, 'sig:brawler': 6, nope: 4 }, martialPowers: { standFirm: 40 } };
    giveSavedCooldowns(e, old);
    const snap = JSON.parse(JSON.stringify(snapshotPlayer(e)));
    restorePlayer(e, { ...snap, cooldowns: old });
    const again = JSON.parse(JSON.stringify(snapshotPlayer(e)));
    const books = Object.keys(again.cooldowns ?? {});
    fixed('ABL-technique-reload', !books.includes('techniques') && !books.includes('martialPowers'),
      `old save {techniques: volley 9, pierce 999, sig:woodsman 999, sig:brawler 6; martialPowers: standFirm 40} loads; saved again: ${JSON.stringify(again.cooldowns ?? {})}`);
  }
  // 4e'. R6.2b (M15): martial paths are retired. An old save's path (its field, or an older online build's career
  //      mirror) loads as no path and a notice owed once; the save written after carries no path and no mirror, so a
  //      second load converts nothing (idempotent). Offline, the free respec is the Psijic Seal of epoch 2: a character
  //      that took the R3 Seal (epoch 1) gets exactly one more, once.
  {
    const mk = () => ({ isPlayer: true, race: 'Nord', skills: [], fatigue: 1000, health: 100, maxHealth: 100, items: [], activeEffects: [], career: { name: 'Probe' } });
    const base = JSON.parse(JSON.stringify(snapshotPlayer(mk())));
    const e = mk();
    restorePlayer(e, { ...base, martialPath: 'woodsman', martialPrompted: true, psijicSeals: 0, psijicSealEpoch: 1 });
    const owed = e.martialRetired, path = e.martialPath, seals = e.psijicSeals;
    const s1 = JSON.parse(JSON.stringify(snapshotPlayer(e)));
    const m = mk();
    restorePlayer(m, { ...base, martialPath: undefined, career: { ...(base.career ?? {}), martialMirror: { path: 'brawler', of: base.characterId } } });
    const mirrored = m.martialRetired;
    const s1m = JSON.parse(JSON.stringify(snapshotPlayer(m)));
    e.martialRetired = null;   // the notice shown (src/scenes/shared.js)
    const s2 = JSON.parse(JSON.stringify(snapshotPlayer(e)));
    const e2 = mk();
    restorePlayer(e2, s2);
    const s3 = JSON.parse(JSON.stringify(snapshotPlayer(e2)));
    const clean = (x) => !('martialPath' in x) && !x.career?.martialMirror;
    fixed('MARTIAL-retired-load', owed === 'woodsman' && path === undefined && seals === 1 && s1.martialRetired === 'woodsman' && clean(s1)
      && mirrored === 'brawler' && s1m.martialRetired === 'brawler' && clean(s1m)
      && !('martialRetired' in s2) && clean(s2) && e2.martialRetired == null && e2.psijicSeals === 1 && !('martialRetired' in s3) && clean(s3),
      `old save {martialPath: woodsman, seals 0 at epoch 1} -> path ${path}, notice owed ${owed}, seals ${seals}; mirror-only save -> notice ${mirrored}; `
      + `after the notice the save names no path (${JSON.stringify({ martialPath: s2.martialPath, martialRetired: s2.martialRetired })}) and a reload converts nothing (seals ${e2.psijicSeals})`);
  }
  // 4f. Death-save and proc recoveries ride the save (STA-07, fixed by S3c.1): legendary and set timers (the martial
  //     Stand Firm timer went with the martial paths, R6.2b).
  {
    let now = 500;
    _setLootPowersClockForTests(() => now);
    _setSetPowersClockForTests(() => now);
    const e = { isPlayer: true };
    giveSavedCooldowns(e, { lootPowers: { grace: 120, vigil: 30, nope: 9 }, sigilSets: { unbroken: 50, gear: 20 }, martialPowers: { standFirm: 40 } });
    now += 10;
    const saved = takeSavedCooldowns(e);
    const unbrokenLeft = setPowerStates(now).unbrokenLeft;
    _setLootPowersClockForTests(null);
    _setSetPowersClockForTests(null);
    const ok = saved.lootPowers?.grace === 110 && saved.lootPowers?.vigil === 20 && !('nope' in (saved.lootPowers ?? {}))
      && saved.sigilSets?.unbroken === 40 && saved.sigilSets?.gear === 10 && !('martialPowers' in saved) && unbrokenLeft > 39;
    fixed('STA-power-reload', ok, `loaded grace 120, vigil 30, unbroken 50, gear 20, Stand Firm 40 (retired); 10 s later saved ${JSON.stringify(saved)}, set state reads Unbroken ${Math.round(unbrokenLeft)} s`);
  }
  // 5. Player damage mods may return 0: a registered guard can floor a blow to nothing (no minimum 1 there).
  {
    const e = { isPlayer: true, maxHealth: 100, health: 100, activeEffects: [] };
    registerPlayerDamageMod('audit-probe', (_e, d) => Math.floor(d * 0.4));
    hurtPlayer(e, 1);
    registerPlayerDamageMod('audit-probe', null);
    check('STA-zero-floor', e.health === 100, `a 1-damage blow through a 60% registered guard leaves health ${e.health} (a mod that returns 0 is a veto, and the R4.1 floor does not lift a vetoed blow: whole-point guards can still erase a 1-point blow)`);
  }
  // 5b. R4.1 guard floor (STA-03, fixed by R4.1): every guard registry at its top (through the production guardRoom),
  //     a tail guard (shield-block 18% x racial 15%) and a 60% evasion, through hurtPlayer: the expected share of the
  //     naked blow that lands is the floored composite, never under 15%. Before R4.1 the same stack kept 0.8%.
  {
    const N = 20000, DMG = 1000, TAIL = 0.82 * 0.85, EVADE = 0.6;
    const r = mulberry(4401);
    const e = { isPlayer: true, maxHealth: 1e9, health: 1e9, activeEffects: [] };
    registerPlayerDamageMod('audit-guards', (_e, d) => { let k = 1; for (const [reg, top] of Object.entries(GUARD_TOPS)) k *= 1 - guardRoom(top, reg) / 100; return Math.round(d * k); });
    registerPlayerBlowEvasion('audit-evade', () => r() < EVADE, () => EVADE);
    setFoeBlowProbe(() => true);
    let taken = 0, evaded = 0;
    for (let i = 0; i < N; i++) {
      e.health = e.maxHealth;
      noteTailGuard(e, TAIL);
      hurtPlayer(e, Math.round(DMG * TAIL));
      const d = e.maxHealth - e.health;
      taken += d; if (d === 0) evaded++;
    }
    setFoeBlowProbe(null);
    registerPlayerBlowEvasion('audit-evade', null);
    registerPlayerDamageMod('audit-guards', null);
    const keep = taken / (N * DMG);
    const raw = TAIL * Object.values(GUARD_TOPS).reduce((k, top) => k * (1 - top / 100), 1) * (1 - EVADE);
    const want = guardComposite(raw);
    fixed('STA-guard-floor', keep >= GUARD_FLOOR && Math.abs(keep - want) < 0.01,
      `guard registries at their tops x tail ${TAIL.toFixed(3)} x evasion ${EVADE} (evaded ${(evaded / N * 100).toFixed(1)}%): raw keep ${(raw * 100).toFixed(2)}% -> landed ${(keep * 100).toFixed(2)}% of the naked blow (curve ${(want * 100).toFixed(2)}%, floor ${GUARD_FLOOR * 100}%)`);
  }
  // 5c. R4.1: a hit cap (Unyielding) applies after the floor, the Shield pool after the cap: 1000 through a 99% guard
  //     floors to ~200, then the cap of 100 holds it at 100 (a cap before the floor would have let ~20 through).
  {
    const e = { isPlayer: true, maxHealth: 1e6, health: 1e6, activeEffects: [] };
    registerPlayerDamageMod('audit-guard99', (_e, d) => Math.round(d * 0.01));
    registerPlayerBlowCap('audit-cap', (_e, d) => Math.min(d, 100));
    hurtPlayer(e, 1000);
    registerPlayerBlowCap('audit-cap', null);
    registerPlayerDamageMod('audit-guard99', null);
    const took = e.maxHealth - e.health;
    fixed('STA-cap-after-floor', took === 100, `1000 through a 99% guard (floor ${(guardComposite(0.01) * 100).toFixed(1)}%) and a cap of 100 -> ${took}`);
  }
  // 5d. R4.2 glance (STA-02, fixed by R4.2): Dodging and Agility make a foe's landed blow glance, gated by worn armour
  //     weight; bounded past 100 (R3 already bounds Dodging's to-hit part), never above GLANCE_MOST, none in plate.
  {
    const leather = glanceChance(100, 100, 12.25), bare = glanceChance(100, 100, 0), plate = glanceChance(100, 100, 30.5);
    const grid = [0, 50, 100, 140, 196, 200, 999].map((d) => glanceChance(d, 115, 0));
    const monotone = grid.every((c, i) => i === 0 || c >= grid[i - 1]);
    fixed('STA-glance', Math.abs(leather - 0.25) < 0.01 && plate === 0 && monotone && grid.at(-1) < GLANCE_MOST && bare > leather,
      `Dodging 100 / AGI 100: leather 12.25 kg ${leather.toFixed(3)}, unarmoured ${bare.toFixed(3)}, plate 30.5 kg ${plate}; AGI 115 unarmoured at Dodging 0/50/100/140/196/200/999: ${grid.map((c) => c.toFixed(3)).join('/')} (most ${GLANCE_MOST.toFixed(3)})`);
  }
  // 5d'. R4.2 on the production path: a monster's blows at an unarmoured Dodging 100 / AGI 100 player through
  //      calculateAttackDamage (the formula tail rolls the glance); the share of landed blows the host is told glanced
  //      matches the chance. BALANCE.enforce.defence is on (R4).
  {
    const r = mulberry(4402);
    const career = { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50, attackModifierFlags: 0 };
    const p = { isPlayer: true, level: 20, stats: { strength: 50, intelligence: 50, willpower: 50, agility: 100, endurance: 50, personality: 50, speed: 50, luck: 50 },
      skills: Object.assign(new Array(35).fill(50), { [SKILLS.Dodging]: 100 }), items: [], armorValues: new Array(7).fill(100), maxHealth: 1e6, health: 1e6, activeEffects: [] };
    let hits = 0, glances = 0;
    for (let i = 0; i < 4000; i++) {
      const foe = makeEnemyEntity(23, ENEMY_BASICS[23], career, 20, r);
      let said = false;
      const d = calculateAttackDamage(foe, p, { rolls: r, dfRand: () => Math.floor(r() * 32768), playerReflexes: 2, say: (m) => { if (/glances/.test(m)) said = true; } });
      if (d > 0) { hits++; if (said) glances++; }
    }
    const want = playerGlanceChance(p), got = hits ? glances / hits : 0;
    fixed('STA-glance-production', BALANCE.enforce.defence === true && hits > 500 && Math.abs(got - want) < 0.03,
      `enforce.defence ${BALANCE.enforce.defence}; monster 23 at an unarmoured Dodging 100 / AGI 100 player: ${glances}/${hits} landed blows glanced (${got.toFixed(3)}, chance ${want.toFixed(3)})`);
  }
  // 5e. R4.2 armour curve: a player's PCAAO armour keep bends from 0.55 towards 0.25 (end-game plate 0.19 -> ~0.35).
  {
    const rows = [1, 0.74, 0.55, 0.42, 0.19, 0.05, 0].map((k) => [k, armourKeepCurve(k)]);
    fixed('STA-armour-curve', rows.every(([k, c], i) => c >= k - 1e-9 && c >= ARMOUR_LEAST - 1e-9 && (i === 0 || c <= rows[i - 1][1] + 1e-9)) && Math.abs(armourKeepCurve(0.19) - 0.35) < 0.02,
      `keep ${rows.map(([k, c]) => `${k} -> ${c.toFixed(3)}`).join(', ')}`);
  }
  // 5f. F1 (owner decision M4, STA-10 / EQP-07): fold armour points add to the struck piece's own armour value. A
  //     leather cuirass (value 3) with +20 fold points reads the Daedric row (23 -> 10) and keeps what a Daedric cuirass
  //     keeps through the production reduction and the armour curve; on that part the points leave the to-hit sum
  //     (a piece's value never moves it under PCAAO); on a bare part they stay on it, as before.
  {
    const STATS = { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 };
    const wearer = (material, points) => {
      const p = { isPlayer: true, level: 20, stats: { ...STATS }, skills: new Array(35).fill(50), items: [], armorValues: new Array(7).fill(100), activeEffects: [] };
      const it = mintCondition({ group: 'Armor', templateIndex: 102, material, name: 'cuirass' });
      it.currentCondition = it.maxCondition; p.items.push(it); equipItem(p, it);
      p._mods = { ...(p._mods ?? {}), armorParts: new Array(7).fill(points) };
      return { p, it };
    };
    const foe = { isPlayer: false, isClass: true, level: 20, stats: { ...STATS }, skills: new Array(35).fill(60), activeEffects: [] };
    const sword = mintCondition({ group: 'Weapons', templateIndex: 120, material: 0, name: 'Longsword' });
    const keep = ({ p }) => pcaaoArmorDamageReductionWithWeapon(foe, p, 1000, sword, BODY_PARTS.Chest, 0, MODS) / 1000;
    const folded = wearer(0x0000, 20), bare = wearer(0x0000, 0), daedric = wearer(0x0209, 0);
    const row = pcaaoArmorMaterialIdentifier(folded.it, pcaaoFoldArmourPoints(folded.p, BODY_PARTS.Chest));
    const kF = keep(folded), kB = keep(bare), kD = keep(daedric);
    const hitChest = pcaaoArmorToHit(folded.p, BODY_PARTS.Chest), hitHead = pcaaoArmorToHit(folded.p, BODY_PARTS.Head);
    fixed('STA-fold-armour', row === 10 && Math.abs(kF - kD) < 1e-9 && kF < kB && kF >= ARMOUR_LEAST - 1e-9 && hitChest === 100 && hitHead === 80,
      `leather cuirass +20 fold points: row ${row} (bare leather ${pcaaoArmorMaterialIdentifier(bare.it)}), keep vs an iron longsword ${kF.toFixed(3)} (bare leather ${kB.toFixed(3)}, Daedric ${kD.toFixed(3)}, armour least ${ARMOUR_LEAST}); armour to-hit term chest ${hitChest} (was 80), bare head ${hitHead}`);
  }
  // 5g. F1 (owner decision M5, STA-12): online Renown health and the Firmament's flat +75 scale with the class's health
  //     per level / 13, clamped 0.5..1.5 (a custom class by its own pick); offline there is no layer.
  {
    const at = (h, level) => { const e = { isPlayer: true, level: 50, career: h == null ? null : { hitPointsPerLevel: h }, maxHealth: 1e6, health: 1e6, stats: { endurance: 50 } }; setRenownLayer(e, level); return e.renownHp ?? 0; };
    const top = renownBonus(RENOWN_MAX).hp;
    const ren = [20, 6, 13, 30, 4, null].map((h) => at(h, RENOWN_MAX));
    const firm = [20, 6, 13].map((h) => onlineFirmHp({ career: { hitPointsPerLevel: h } }, 75, 0, 75));
    const pctKept = onlineFirmHp({ career: { hitPointsPerLevel: 6 } }, 0, 20, 75);
    const offline = at(20, null);
    fixed('STA-online-hp-class', ren.join() === [220, 73, 147, 220, 73, 147].join() && firm.join() === '112,37,75' && pctKept === 20 && offline === 0,
      `Renown ${RENOWN_MAX} (+${top} for a class of 13): warrior 20 / mage 6 / 13 / custom 30 / custom 4 / no career -> ${ren.join(' / ')}; Firmament +75 -> ${firm.join(' / ')} (warrior / mage / 13); a mage's +20 from the % line ${pctKept}; offline ${offline}`);
  }
  // 6. Overcap effective skill and Honor multiplier.
  check('STA-overcap-effective', effectiveSkill(200) === 140, `raw 125/150/175/200 -> effective ${[125, 150, 175, 200].map(effectiveSkill).join('/')}`);
  {
    const e = { skillUses: new Array(35).fill(0), skills: new Array(35).fill(50), _honorSkillMultiplier: () => honorSkillMultiplier(7) };
    tallySkill(e, 29, 10);
    // R5.2 (WP-31): the Honor bonus counts two teammates at most (x2.0) and adds whole uses.
    fixed('STA-honor-xp', e.skillUses[29] === 20 && honorSkillMultiplier(7) === 2 && Number.isInteger(e.skillUses[29]),
      `10 Long Blade uses with 7 teammates near -> ${e.skillUses[29]} counted (x${honorSkillMultiplier(7)}; was 45 at x4.5)`);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const rows = probes();
  console.table(rows);
  if (rows.some((r) => r.result === 'REGRESSED')) process.exitCode = 1;
}
