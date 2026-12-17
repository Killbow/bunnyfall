import assert from 'node:assert/strict';
import test from 'node:test';
import { SKILLS } from '../src/characters/skills.js';
import { ABILITIES } from '../src/combat/abilities/registry.js';
import { ABILITY_SWING, PlayerWeapon, playerAttackOptions } from '../src/combat/playerWeapon.js';
import { requestBasicAttack, abilityRigBusy, combatAbilityBusy, abilityCooldown, claimAbilityEvents, offsetAbilities, requestHotbarAbility, stepAbilityRig } from '../src/combat/abilities/rig.js';
import {
  abilityPlayable, DAGGER_MILESTONES, TANTO_MILESTONES, milestoneDelivery, PREVIEW_THRUST, PREVIEW_JAB, PREVIEW_POWER_DRAW, PREVIEW_DEADEYE, PREVIEW_SIEGE_BOLT,
  PREVIEW_KEEP_AWAY, PREVIEW_BARRAGE, PREVIEW_ANCHORED_SIGHT, PREVIEW_ANCHOR_FIRE, PREVIEW_SHOULDER_BREAK,
  PREVIEW_PIERCING_LINE, PREVIEW_EAGLES_RHYTHM, PREVIEW_ARMOR_NEEDLE, PREVIEW_LINEBREAKER, PREVIEW_FLOW_STATE,
  PREVIEW_KINGS_MEASURE, PREVIEW_SKYFALL, PREVIEW_FINAL_VERDICT, PREVIEW_SIEGE_OF_HEAVEN, PREVIEW_HUNDRED_FIST,
} from '../src/combat/abilities/milestones.js';
import { abilityArrowAllowed, abilityFlightStep, abilityMayStrike, applyEdgeRitual, edgeRitualStand, previewDamage, stepWeaponOpenings, weaponOpening } from '../src/combat/abilities/previewHits.js';
import { GRAVITY } from '../src/player/motor.js';
import { ArrowFlight, playerArrowHitFoe, techniquePierces } from '../src/combat/arrowFlight.js';
import { ballistaBurst } from '../src/combat/ballista/ballistaFlight.js';
import { abilityLoad, restoreAbilityProgress } from '../src/combat/abilities/progress.js';
import { windupDoor } from '../src/combat/hostCombat.js';
import { getPref, setPref } from '../src/ui/uiPrefs.js';
import { calculateSuccessfulHit, KB_UNIT, racialModifiers, registerPlayerStrikeListener, techniqueKnockbackSpeed, weaponKnockbackSpeed } from '../src/combat/formulas.js';
import { abilityOpening, newOpening, openingFactor, openingBonus, OPENING } from '../src/combat/openingPool.js';
import { blowSeqNow } from '../src/net/peerBlowLaw.js';
import { abilitiesEnabled } from '../src/combat/abilities/progress.js';
import { contentOn } from '../src/mods/contentOff.js';
// R6.3: an ability hit of 100 with conditional bonuses `bonus` (plain-blow units) and the core's opening `o`, pooled.
const pooled = (mult, bonus, o = null) => Math.max(1, Math.round(100 * abilityOpening(mult, bonus, o)));
// An ability's own situational bonus (counter, rear, weak point, execution, marks) adds to its weight, outside the curve.
const lifted = (mult, bonus) => Math.max(1, Math.round(100 * (mult + bonus)));
import { applySpell, hasActiveEffect, tickActiveEffects } from '../src/magic/effects.js';
import { playerDoor, setPlayerDoor } from '../src/player/playerDoor.js';
import { createPlayerMagic } from '../src/magic/hostMagic.js';
import { FATIGUE_MULTIPLIER, liveStat } from '../src/characters/statMods.js';
import { pcaaoAttackDamage, pcaaoModules } from '../src/combat/pcaao.js';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { capstonePower, skyfallPattern } from '../src/combat/abilities/capstones.js';
import { blowSchedule } from '../src/characters/weaponStates.js';
import { AUTOAIM, autoaimFoe } from '../src/combat/abilities/autoaim.js';
import { ABILITY_DAMAGE, abilityScale, meleeBeatMult, shotMult, tunedAbility, tunedDelivery } from '../src/combat/abilities/damage.js';
import { ABILITY_BUDGET, ABILITY_FATIGUE } from '../src/combat/abilities/abilityBudget.js';
import { blowReaches } from '../src/combat/technique/techniqueBlow.js';
import { buffRounds, buffRoundsForRank, ROUND_SECONDS, utilityBuffRounds, withBuffDuration } from '../src/combat/abilities/buffDuration.js';
import { racialDelivery } from '../src/combat/abilities/racialProfiles.js';
import { utilityProfile } from '../src/combat/abilities/utilityProfiles.js';
import { BLADE_WEAVE, THOUSAND_CUTS, HUNTING_LINE, PREDATORS_CROSSING, KNOCKOUT_CHAIN, TITANS_HANDS, combinationDelivery } from '../src/combat/abilities/combinations.js';
import { afterimagesLeft } from '../src/combat/abilities/afterimages.js';
import { vanishedFrom } from '../src/combat/shortBlades/vanish.js';
import { noteSealHit, SEALS, sealPower, sealsHeld } from '../src/combat/shortBlades/seals.js';

function offline(t) {
  const location = globalThis.location;
  globalThis.location = { search: '?abilities' };
  t.after(() => {
    if (location === undefined) delete globalThis.location;
    else globalThis.location = location;
  });
}

function fighter(template, skill, rank = 25) {
  const entity = { isPlayer: true, skills: [], items: [], health: 120, fatigue: 3000,
    stats: { strength: 50, endurance: 50, agility: 50, luck: 50, speed: 50, willpower: 50 } };
  entity.skills[skill] = rank;
  const pw = new PlayerWeapon({});
  pw.weapon = template == null ? null : createWeapon(template, 3, () => 0);
  pw.sheathed = false;
  pw.update(0);
  const shots = [], swings = [];
  const tc = {
    entity, pw, rig: {}, ready: true,
    cam: { pos: [0, 1.5, 0], feet: [0, 0, 0], pitch: 0, yaw: 0 },
    startSwing(strike, offhand) {
      const began = pw.techniqueStrike(strike, offhand);
      if (began) swings.push(strike);
      return began;
    },
    door: {
      fireArrow(from, direction, options) { shots.push({ from, direction, ...options }); },
      drainFatigue(amount) { entity.fatigue -= amount; },
    },
  };
  const frame = (dt = 0.05) => {
    stepAbilityRig(dt, tc);
    return claimAbilityEvents(pw.update(dt), tc);
  };
  return { entity, pw, tc, shots, swings, frame };
}

test('every weapon style has four available milestones', () => {
  const roster = ABILITIES.filter(ability => ability.category === 'weapon');
  assert.equal(roster.length, 92);
  assert.equal(new Set(roster.map(ability => ability.templates[0])).size, 23);
  assert.ok(roster.every(ability => abilityPlayable(ability.id)));
  assert.ok([PREVIEW_THRUST, PREVIEW_JAB, PREVIEW_POWER_DRAW, PREVIEW_DEADEYE, PREVIEW_SIEGE_BOLT,
    PREVIEW_KEEP_AWAY, PREVIEW_BARRAGE, PREVIEW_ANCHORED_SIGHT, PREVIEW_ANCHOR_FIRE, PREVIEW_SHOULDER_BREAK,
    PREVIEW_PIERCING_LINE, PREVIEW_EAGLES_RHYTHM, PREVIEW_ARMOR_NEEDLE, PREVIEW_LINEBREAKER, PREVIEW_FLOW_STATE,
    PREVIEW_KINGS_MEASURE, PREVIEW_SKYFALL, PREVIEW_FINAL_VERDICT, PREVIEW_SIEGE_OF_HEAVEN, PREVIEW_HUNDRED_FIST].every(abilityPlayable));
  assert.ok(DAGGER_MILESTONES.every(abilityPlayable));
  assert.ok(abilityPlayable('weapon.tanto.hundredfold-blessing'));
  assert.equal(milestoneDelivery(PREVIEW_JAB).beats, 3);
});

test('Jab Chain uses three ordinary animation hit frames and keeps the first target', (t) => {
  offline(t);
  const { entity, pw, swings, frame } = fighter(null, SKILLS.HandToHand);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_JAB).ok);
  let beats = 0;
  let chain;
  const primary = { entity: {} };
  for (let i = 0; i < 120; i++) {
    if (!frame().includes('hit')) continue;
    const blow = pw.techniqueBlow;
    chain ??= blow.chain;
    assert.equal(blow.chain, chain);
    if (beats > 0) assert.equal(blow.chain.target, primary.entity);
    else blow.chain.target = primary.entity;
    const jab = ABILITIES.find(ability => ability.id === PREVIEW_JAB);
    assert.equal(blow.mult, meleeBeatMult(jab, milestoneDelivery(PREVIEW_JAB).potency, 1 / 3, 0, null, entity));
    assert.equal(previewDamage(blow, 100, primary), Math.round(100 * blow.mult));
    beats++;
  }
  assert.equal(beats, 3);
  assert.deepEqual(swings, ['StrikeRight', 'StrikeLeft', 'StrikeDown']);
});

test('all three ranged actions take the normal arrow out of inventory and own the bow hit', (t) => {
  offline(t);
  for (const [template, id, pierce, burstCap] of [
    [130, PREVIEW_POWER_DRAW, 2, 0],
    [563, PREVIEW_DEADEYE, 1, 0],
    [564, PREVIEW_SIEGE_BOLT, 1, 3],
  ]) {
    const { entity, frame, shots } = fighter(template, SKILLS.Archery);
    entity.items = [{ templateIndex: 131, group: 'Weapons', stackCount: 1, questItem: true }];
    frame();
    assert.equal(requestHotbarAbility(entity, id).why, 'ammo');
    entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 2 });
    frame();
    assert.ok(requestHotbarAbility(entity, id).ok, id);
    for (let i = 0; i < 90; i++) assert.ok(!frame().includes('hit'), id);
    assert.equal(shots.length, 1, id);
    assert.equal(entity.items[1].stackCount, 1);
    const { technique, weapon, from, direction } = shots[0];
    assert.equal(technique.pierce, pierce);
    assert.equal(technique.burstCap, burstCap);
    assert.equal(technique.actor, entity);
    const flight = new ArrowFlight({ getGpuMesh: () => null });
    flight.fire(from, direction, { fromPlayer: true, technique, weapon });
    assert.equal(Boolean(flight.arrows[0].arc), template === 564);
  }
});

test('weapon changes and save restore cancel an unreleased ability shot without spending ammo', (t) => {
  offline(t);
  for (const cancel of ['swap', 'load']) {
    const { entity, frame, pw, shots } = fighter(563, SKILLS.Archery);
    entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 2 });
    frame();
    assert.ok(requestHotbarAbility(entity, PREVIEW_DEADEYE).ok);
    for (let i = 0; i < 6; i++) frame();
    assert.equal(shots.length, 0);
    if (cancel === 'swap') pw.weapon = { templateIndex: 130, group: 'Weapons' };
    else restoreAbilityProgress(entity, entity.combatAbilities, true);
    for (let i = 0; i < 100; i++) assert.ok(!frame().includes('hit'));
    assert.equal(shots.length, 0);
    assert.equal(entity.items[0].stackCount, 2);
  }
});

test('shot rules enforce a two-target pierce, cover, deduplication and no friendly fire', (t) => {
  offline(t);
  const actor = { health: 100 };
  const ref = (extra = {}) => ({ entity: {}, ai: { feet: [0, 0, 1], height: 2, isHostile: true }, ...extra });
  const primary = ref();
  const second = ref();
  const protectedFoe = ref({ entity: { team: 'PlayerAlly' } });
  // R6.4: a shared foe another client owns (a puppet) and a relay-held boss take ability hits; players never (D14b).
  const remoteFoe = ref({ puppet: true });
  assert.equal(abilityMayStrike(protectedFoe), false);
  assert.equal(abilityMayStrike(remoteFoe), true);
  assert.equal(abilityMayStrike(ref({ entity: { relayHealth: true } })), true);
  assert.equal(abilityMayStrike(ref({ entity: { isPlayer: true } })), false);
  assert.equal(abilityMayStrike(ref({ entity: { peer: true } })), false);
  assert.equal(abilityMayStrike(ref({ rival: 1 })), false);

  const pierce = { technique: { pierce: 2 } };
  assert.equal(techniquePierces(pierce, primary), true);
  assert.equal(techniquePierces(pierce, second), false);
  const bolt = {
    arc: true, age: 0.25, fromPlayer: true, pos: [0, 0, 0], dir: [0, 0, 1],
    technique: { ability: true, actor, load: abilityLoad(actor), burstCap: 3, targets: new Set([primary.entity]), rangeM: 3 },
  };
  const along = { ...bolt, dir: [0, 0, 2] };
  assert.equal(abilityFlightStep(along, 4), 1.5);
  assert.equal(abilityFlightStep(along, 0.1), 0);

  const blocked = ref({ ai: { feet: [1, 0, 0], height: 2 } });
  const landed = [];
  assert.equal(ballistaBurst(bolt, {
    targets: [primary, blocked, protectedFoe, ref({ entity: { peer: true } }), second, ref(), ref()],
    collider: { raycast: (_at, look) => look[0] > 0 ? 0.2 : Infinity },
    hit: (m, foe) => {
      assert.ok(abilityArrowAllowed(m, foe));
      m.technique.targets.add(foe.entity);
      landed.push(foe);
    },
  }), 2);
  assert.equal(landed[0], second);
  assert.ok(!landed.includes(blocked));
});

test('reach and weak-point bonuses use impact geometry and a miss remains a miss', () => {
  const foe = { ai: { feet: [0, 0, 3], height: 2 } };
  const deadeye = { mult: 2.15, weakPointBonus: milestoneDelivery(PREVIEW_DEADEYE).weakPointBonus };
  const anchored = { mult: 1.85, weakPointBonus: milestoneDelivery(PREVIEW_ANCHORED_SIGHT).weakPointBonus };
  assert.equal(previewDamage({ id: PREVIEW_THRUST, mult: 2 }, 100, foe, { distance: 3 }), lifted(2, .15));
  assert.equal(previewDamage(deadeye, 100, foe, { pos: [0, 1.7, 3] }), lifted(deadeye.mult, deadeye.weakPointBonus));
  assert.equal(previewDamage(deadeye, 0, foe, { pos: [0, 1.7, 3] }), 0);
  assert.equal(previewDamage(anchored, 100, foe, { pos: [0, 1.7, 3] }), lifted(anchored.mult, anchored.weakPointBonus));
  assert.equal(previewDamage(anchored, 100, foe, { pos: [0, 1.4, 3] }), 185);
});

test('rank 50 melee actions unlock at 50 and attach their control to the animation hit', (t) => {
  offline(t);
  for (const [template, skill, id] of [
    [120, SKILLS.LongBlade, PREVIEW_KEEP_AWAY], [null, SKILLS.HandToHand, PREVIEW_SHOULDER_BREAK],
  ]) {
    const { entity, pw, frame } = fighter(template, skill, 49);
    frame();
    assert.equal(requestHotbarAbility(entity, id).why, 'locked');
    entity.skills[skill] = 50;
    frame();
    assert.ok(requestHotbarAbility(entity, id).ok);
    let hits = 0;
    for (let i = 0; i < 70; i++) {
      if (!frame().includes('hit')) continue;
      assert.equal(pw.techniqueBlow.id, id);
      assert.deepEqual(pw.techniqueBlow.control, milestoneDelivery(id).control);
      hits++;
    }
    assert.equal(hits, 1);
  }
});

test('Broadhead Barrage checks usable stacks at release and spends three arrows for a focused volley', (t) => {
  offline(t);
  for (const lostAmmo of [false, true]) {
    const { entity, frame, shots, swings } = fighter(130, SKILLS.Archery, 50);
    const real = { templateIndex: 131, group: 'Weapons', stackCount: 2 };
    const quest = { ...real, stackCount: 10, questItem: true };
    const summoned = { templateIndex: 131, group: 'Weapons', timeForItemToDisappear: 20 };
    entity.items.push(real, quest);
    frame();
    assert.equal(requestHotbarAbility(entity, PREVIEW_BARRAGE).why, 'ammo');
    entity.items.push(summoned);
    frame();
    assert.ok(requestHotbarAbility(entity, PREVIEW_BARRAGE).ok);
    for (let i = 0; i < 60 && !swings.length; i++) frame();
    assert.equal(swings.length, 1);
    if (lostAmmo) entity.items.splice(entity.items.indexOf(summoned), 1);
    for (let i = 0; i < 80; i++) assert.ok(!frame().includes('hit'));
    assert.equal(quest.stackCount, 10);
    if (lostAmmo) {
      assert.equal(shots.length, 0);
      assert.equal(real.stackCount, 2);
    } else {
      assert.deepEqual(entity.items, [quest]);
      assert.equal(shots.length, 3);
      assert.deepEqual(shots.map(shot => shot.summoned), [true, false, false]);
      assert.ok(shots[0].direction[0] < 0 && shots[2].direction[0] > 0);
      assert.equal(shots[1].direction[0], 0);
      assert.equal(new Set(shots.map(shot => shot.technique.targets)).size, 3);
    }
  }
});

test('braced shots require ground and cancel from drift or lost aim until the actual loose', (t) => {
  offline(t);
  for (const [template, id] of [[563, PREVIEW_ANCHORED_SIGHT], [564, PREVIEW_ANCHOR_FIRE]]) {
    for (const change of ['wind-up', 'before-loose', 'none']) {
      const { entity, tc, frame, shots, swings } = fighter(template, SKILLS.Archery, 50);
      const ammo = { templateIndex: 131, group: 'Weapons', stackCount: 2 };
      entity.items.push(ammo);
      tc.cam.move = { grounded: false };
      frame();
      assert.equal(requestHotbarAbility(entity, id).why, 'stance');
      tc.cam.move.grounded = true;
      frame();
      assert.ok(requestHotbarAbility(entity, id).ok);
      if (change === 'wind-up') tc.cam.feet[0] += 0.25;
      if (change === 'before-loose') {
        for (let i = 0; i < 90 && !swings.length; i++) frame(0.02);
        assert.equal(swings.length, 1);
        assert.equal(shots.length, 0);
        if (id === PREVIEW_ANCHORED_SIGHT) tc.cam.yaw += 0.2;
        else tc.cam.move.grounded = false;
      }
      for (let i = 0; i < 150; i++) assert.ok(!frame().includes('hit'));
      assert.equal(shots.length, change === 'none' ? 1 : 0, id + ' ' + change);
      assert.equal(ammo.stackCount, change === 'none' ? 1 : 2);
      if (change === 'none') {
        assert.equal(shots[0].technique.burstCap, template === 564 ? 3 : 0);
        assert.equal(shots[0].technique.weakPointBonus, template === 563 ? 1.25 : undefined);
      }
    }
  }
});

test('Keep Away rewards a telegraph and Shoulder Break respects iron and stagger immunity', (t) => {
  const previous = getPref('enhancedAI');
  setPref('enhancedAI', true);
  t.after(() => setPref('enhancedAI', previous));
  const foe = (guard, extra = {}) => ({
    entity: { health: 200 }, ai: { feet: [0, 0, 2], height: 2, _tac: { state: 'windup', blow: { guard, poise: 100, taken: 0 }, ...extra } },
  });
  const counter = milestoneDelivery(PREVIEW_KEEP_AWAY);
  const counterBlow = { mult: 1 + counter.potency, counterBonus: counter.counterBonus };
  assert.equal(previewDamage(counterBlow, 100, foe('open')), lifted(counterBlow.mult, counterBlow.counterBonus));
  assert.equal(previewDamage(counterBlow, 100, {}), 200);
  assert.ok(counter.control.shove > 1);
  const control = milestoneDelivery(PREVIEW_SHOULDER_BREAK).control;
  const hit = (target, damage = 1) => windupDoor(target, damage, { abilityControl: control, weight: 150 });
  assert.equal(hit(foe('open'), 0), 'hold');
  assert.equal(hit(foe('iron')), 'hold');
  assert.equal(hit(foe('open', { staggerReady: Infinity })), 'break');
  const target = foe('open');
  assert.equal(hit(target), 'stagger');
  assert.equal(target.ai._tac.state, 'staggered');
  assert.equal(hit({ entity: {}, ai: {} }), null);
});

function hostile(x, z, extra = {}) {
  return { entity: { health: 200, isClass: false, armorValues: Array(7).fill(100),
    stats: { strength: 50, endurance: 50, agility: 50, luck: 50, speed: 50, willpower: 50 }, ...extra },
    ai: { feet: [x, 0, z], height: 1.8, yaw: 0, isHostile: true } };
}

const clearSight = () => ({ dist: 1, inView: true, losClear: true });

function flatDelivery(entity, tc, targets) {
  setPlayerDoor({ player: () => entity, foes: () => targets,
    castOnPlayer: bundle => applySpell(bundle, 1, entity, {}, () => 0) });
  tc.collider = { raycast(from, dir, reach = Infinity) {
    const distance = dir[1] < -1e-6 ? -from[1] / dir[1] : Infinity;
    return distance <= reach ? distance : Infinity;
  } };
  const motor = { grounded: true, techFlight: false, landing: null, techniqueLaunch(dir, along, up) {
    this.grounded = false;
    this.techFlight = true;
    const distance = along * (2 * up / GRAVITY);
    this.landing = tc.cam.feet.map((v, i) => v + dir[i] * distance);
    return true;
  } };
  tc.door.motor = () => motor;
  return () => {
    if (!motor.landing) return;
    tc.cam.feet = motor.landing;
    tc.cam.pos = [motor.landing[0], motor.landing[1] + 1.5, motor.landing[2]];
    motor.landing = null;
    motor.grounded = true;
  };
}

test('all 92 milestones unlock at their rank and reach the normal swing or projectile path', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  for (const ability of ABILITIES.filter(entry => entry.category === 'weapon')) {
    const template = ability.templates[0] === 'bare' ? null : ability.templates[0];
    const { entity, frame, shots, tc } = fighter(template, ability.skills[0], ability.rank - 1);
    const profile = milestoneDelivery(ability.id);
    const foe = hostile(0, 2.7);
    entity.items.push({ group: 'Weapons', templateIndex: 131, stackCount: 30 });
    const land = flatDelivery(entity, tc, [foe]);
    if (profile.rain) tc.cam.pitch = -.26;
    frame();
    assert.equal(requestHotbarAbility(entity, ability.id).why, 'locked', ability.id);
    entity.skills[ability.skills[0]] = ability.rank;
    frame();
    assert.equal(requestHotbarAbility(entity, ability.id).ok, true, ability.id);
    let hits = 0;
    for (let i = 0; i < 160; i++) {
      land();
      if (frame().includes('hit')) hits++;
    }
    if (profile.kind === 'melee') assert.equal(hits, profile.beats, ability.id);
    if (profile.kind === 'ranged') assert.equal(shots.length, profile.ammo, ability.id);
    if (profile.kind === 'self') assert.ok(abilityCooldown(entity, ability.id) > 0, ability.id);
  }
});

test('all 30 combinations unlock and release on every eligible weapon, including linked hand swaps', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const combinations = ABILITIES.filter(ability => ability.category === 'combination');
  assert.equal(combinations.length, 30);
  const bows = [129, 130, 563, 564];
  for (const ability of combinations) {
    const ranked = ability.skills.includes(SKILLS.Archery);
    for (const template of ability.templates) {
      const isRanged = bows.includes(template);
      const opensWithBow = ranked && !isRanged;
      const weapon = template === 'bare' ? null : createWeapon(template, 3);
      const { entity, pw, tc, frame, shots } = fighter(opensWithBow ? 130 : template === 'bare' ? null : template,
        ability.skills[0], ability.rank - 1);
      const label = ability.id + ' · ' + template;
      entity.skills[ability.skills[1]] = ability.rank - 1;
      entity.items.push({ group: 'Weapons', templateIndex: 131, stackCount: 20 });
      const foe = hostile(0, 2.7);
      const decoy = hostile(.32, 2.2);
      const land = flatDelivery(entity, tc, [decoy, foe]);
      frame();
      assert.equal(requestHotbarAbility(entity, ability.id).why, 'locked', label);
      entity.skills[ability.skills[0]]++;
      frame();
      assert.equal(requestHotbarAbility(entity, ability.id).why, 'locked', label);
      entity.skills[ability.skills[1]]++;
      frame();
      assert.ok(requestHotbarAbility(entity, ability.id).ok, label);
      if (ranked) {
        const profile = combinationDelivery(ability.id, pw.restingWeapon);
        for (let i = 0; i < 110 && !shots.length; i++) frame();
        assert.equal(shots.length, profile.ammo, label);
        assert.equal(entity.items[0].stackCount, 20 - profile.ammo, label);
        if (!opensWithBow) continue;
        shots[0].technique.onResolve(10, foe);
        for (const shot of shots.slice(1)) shot.technique.onResolve(10, decoy);
        pw.weapon = weapon;
        for (let i = 0; i < 80; i++) frame();
        assert.equal(abilityCooldown(entity, ability.id), 0, label);
        assert.ok(requestHotbarAbility(entity, ability.id).ok, label);
      }
      const delivery = combinationDelivery(ability.id, weapon);
      let hits = 0;
      for (let i = 0; i < 140; i++) {
        land();
        if (frame().includes('hit')) {
          if (ranked && hits === 0) assert.equal(pw.techniqueBlow.chain.target, foe.entity, label);
          hits++;
        }
      }
      assert.equal(hits, delivery.beats, label);
    }
  }
});

test('Tanto picks its Edge Ritual rider on release and applies each rider only to damaging short-blade strikes', (t) => {
  offline(t);
  for (const crouching of [false, true]) {
    const { entity, pw, frame, tc } = fighter(114, SKILLS.ShortBlade, 50);
    const foe = hostile(0, 1);
    tc.cam.move = { crouching };
    frame();
    assert.ok(requestHotbarAbility(entity, 'weapon.tanto.edge-ritual').ok);
    for (let i = 0; i < 10; i++) frame();
    const fatigue = entity.fatigue;
    assert.equal(applyEdgeRitual(entity, pw.weapon, foe, 0), 0);
    assert.equal(applyEdgeRitual(entity, { templateIndex: 120 }, foe, 40), 40);
    for (let i = 0; i < 3; i++) assert.equal(applyEdgeRitual(entity, i === 1 ? { templateIndex: 113 } : pw.weapon, foe, 40), crouching ? 40 : 50);
    // ABL-12: crouching gives back a third of the ritual's cost per hit, never more than it cost.
    const cost = milestoneDelivery('weapon.tanto.edge-ritual').spend * FATIGUE_MULTIPLIER;
    assert.equal(entity.fatigue - fatigue, crouching ? 3 * Math.floor(cost / 3) : 0);
    assert.ok(entity.fatigue - fatigue <= cost);
    assert.equal(applyEdgeRitual(entity, pw.weapon, foe, 40), 40);
  }
});

test('a standing Edge Ritual adds inside an ability blow\'s weight, and ability strikes swing with neutral mods (ABL-12, ABL-09)', (t) => {
  offline(t);
  const { entity, pw, frame } = fighter(114, SKILLS.ShortBlade, 50);
  const foe = hostile(0, 1);
  frame();
  assert.ok(requestHotbarAbility(entity, 'weapon.tanto.edge-ritual').ok);
  for (let i = 0; i < 10; i++) frame();
  assert.equal(edgeRitualStand(entity, pw.weapon, foe), .25);
  assert.equal(edgeRitualStand(entity, { templateIndex: 120 }, foe), 0);
  const blow = { id: 'weapon.tanto.battle-prayer', mult: 1.2, beatShare: 1 };
  // (mult + 0.25) x rolled, not (mult x rolled) x 1.25; the folded spend then leaves the number alone.
  assert.equal(previewDamage(blow, 100, foe, { extra: .25 }), 145);
  assert.equal(applyEdgeRitual(entity, pw.weapon, foe, 145, { folded: true }), 145);
  assert.equal(applyEdgeRitual(entity, pw.weapon, foe, 100), 125, 'a plain swing still lands x1.25');
  assert.equal(applyEdgeRitual(entity, pw.weapon, foe, 100, { folded: true }), 100);
  assert.equal(edgeRitualStand(entity, pw.weapon, foe), 0, 'three strikes spent');
  assert.deepEqual([playerAttackOptions(pw.weapon, ABILITY_SWING).damageMod, playerAttackOptions(pw.weapon, ABILITY_SWING).toHitMod], [0, 0]);
  assert.equal(playerAttackOptions(pw.weapon, 'StrikeUp').damageMod, -4);
});

test('weapon openings attach to the actor and foe and clear on reload', (t) => {
  offline(t);
  const { entity } = fighter(124, SKILLS.BluntWeapon, 100);
  const foe = hostile(0, 1), other = hostile(0, 1);
  const opening = { channel: 'sunder', share: .4, seconds: 8 };
  weaponOpening(entity, foe, { opening });
  assert.equal(weaponOpening(entity, other, { exploit: 'sunder' }), 0);
  assert.equal(weaponOpening(entity, foe, { exploit: 'sunder' }), .4);
  assert.equal(weaponOpening(entity, foe, { exploit: 'sunder' }), 0);
  weaponOpening(entity, foe, { opening });
  restoreAbilityProgress(entity, null);
  assert.equal(weaponOpening(entity, foe, { exploit: 'sunder' }), 0);
});

test('Wakizashi Crosscut strikes with the offhand only when a short blade is paired', (t) => {
  offline(t);
  for (const paired of [false, true]) {
    const { entity, pw, frame } = fighter(117, SKILLS.ShortBlade);
    const lead = pw.weapon;
    const offhand = createWeapon(paired ? 113 : 120, 3);
    pw.updateHands(lead, offhand);
    pw.applyWeapon();
    frame();
    assert.ok(requestHotbarAbility(entity, 'weapon.wakizashi.crosscut').ok);
    const hands = [];
    for (let i = 0; i < 110; i++) if (frame().includes('hit')) {
      assert.equal(pw.strikingWeapon, pw.techniqueBlow.weapon);
      hands.push(pw.strikingWeapon.templateIndex);
    }
    assert.deepEqual(hands, [117, paired ? 113 : 117]);
  }
});

test('Flail wounds tick, detonate once, and stop dealing bleed damage on detonation', (t) => {
  offline(t);
  const { entity } = fighter(125, SKILLS.BluntWeapon);
  const foe = hostile(0, 1);
  const hurt = [];
  weaponOpening(entity, foe, { opening: { channel: 'rake', share: .55, seconds: 8 }, woundDamage: 100 });
  const tick = () => stepWeaponOpenings(entity, .25, (target, damage) => hurt.push([target, damage]));
  for (let i = 0; i < 4; i++) tick();
  assert.deepEqual(hurt, [[foe, 13]]);
  assert.equal(weaponOpening(entity, foe, { exploit: 'rake' }), .55);
  for (let i = 0; i < 16; i++) tick();
  assert.equal(hurt.length, 1);
  assert.equal(weaponOpening(entity, foe, { exploit: 'rake' }), 0);
});

test('Marked for Silence primes Nightfall on one foe and its five beats share the bonus', (t) => {
  offline(t);
  const { entity, pw, frame } = fighter(113, SKILLS.ShortBlade, 99);
  const [, , mark, nightfall] = DAGGER_MILESTONES;
  const target = hostile(0, 1, { health: 30, maxHealth: 100 });
  const other = hostile(0, 1, { health: 30, maxHealth: 100 });
  const nextBlow = () => {
    for (let i = 0; i < 60; i++) if (frame().includes('hit')) return pw.techniqueBlow;
    assert.fail('No dagger hit frame');
  };
  frame();
  assert.equal(requestHotbarAbility(entity, nightfall).why, 'locked');
  entity.skills[SKILLS.ShortBlade] = 100;
  frame();
  assert.ok(requestHotbarAbility(entity, mark).ok);
  const opening = nextBlow();
  assert.equal(previewDamage(opening, 0, other), 0);
  assert.equal(previewDamage(opening, 100, target), Math.round(100 * opening.mult));
  for (let i = 0; i < 28; i++) frame();
  assert.ok(requestHotbarAbility(entity, nightfall).ok);
  const damage = [];
  for (let i = 0; i < 5; i++) {
    const blow = nextBlow();
    assert.equal(blow.id, nightfall);
    // Both foes are under 40% health (+0.75 a beat share) and struck from behind (+1.15); only the marked one adds the mark's 0.95 a beat share.
    assert.equal(previewDamage(blow, 100, other), Math.round(100 * (blow.mult + .75 * .2 + 1.15 * .2)));
    damage.push(previewDamage(blow, 100, target) - Math.round(100 * (blow.mult + .75 * .2 + 1.15 * .2)));
  }
  assert.deepEqual(damage, Array(5).fill(19));
});

test('Veil Cut makes nearby foes lose the player, leaves an afterimage and adds damage against an unaware target', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame } = fighter(113, SKILLS.ShortBlade, 25);
  const near = hostile(0, 3), far = hostile(0, 12);
  setPlayerDoor({ player: () => entity, feet: () => [0, 0, 0], foes: () => [near, far] });
  frame();
  assert.ok(requestHotbarAbility(entity, DAGGER_MILESTONES[0]).ok);
  let hit;
  for (let i = 0; i < 60 && !hit; i++) if (frame().includes('hit')) hit = pw.techniqueBlow;
  assert.ok(hit);
  assert.equal(vanishedFrom(near.ai), true);
  assert.equal(vanishedFrom(far.ai), false);
  assert.equal(afterimagesLeft(entity), 1);
  const foe = hostile(0, 1);
  assert.equal(previewDamage(hit, 100, foe), Math.round(100 * hit.mult));
  assert.equal(previewDamage(hit, 100, foe, { unaware: true }), pooled(hit.mult, .8));
});

test('A short blade ability spends the seals held for power, and its blow sets off the seal finish', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const cast = (seals) => {
    const { entity, pw, frame } = fighter(114, SKILLS.ShortBlade, 25);
    const said = [], hurt = [];
    const other = hostile(1.5, 1);
    setPlayerDoor({ player: () => entity, castOnPlayer: () => {}, feet: () => [0, 0, 0], foes: () => [other], say: l => said.push(l), hurtFoe: (f, n) => hurt.push(n) });
    frame();
    for (let i = 0; i < seals; i++) noteSealHit(entity, { off: i % 2 === 1, paired: true });
    assert.equal(sealsHeld(entity), seals);
    assert.ok(requestHotbarAbility(entity, TANTO_MILESTONES[0]).ok);
    let hit;
    for (let i = 0; i < 60 && !hit; i++) if (frame().includes('hit')) hit = pw.techniqueBlow;
    assert.equal(sealsHeld(entity), 0);
    hit.noteDamage(hostile(0, 1), 100);
    return { mult: hit.mult, said, hurt };
  };
  const plain = cast(0), sealed = cast(3);
  assert.ok(Math.abs(sealed.mult / plain.mult - sealPower(3)) < 1e-9);
  assert.deepEqual(plain.hurt, []);
  assert.deepEqual(sealed.hurt, [100 * SEALS.fire.share]);
  assert.ok(sealed.said.includes('Fire seal · 1 foe'));
});

test('Kidney Step aims at a hostile foe and uses its rear landing for the strike', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, tc, frame } = fighter(113, SKILLS.ShortBlade, 50);
  const target = hostile(0, 2.5);
  target.ai.yaw = Math.PI;
  const ally = hostile(0, 1, { team: 'PlayerAlly' });
  setPlayerDoor({ foes: () => [ally, target] });
  const motor = { grounded: true, techFlight: false, techniqueLaunch() { this.grounded = false; this.techFlight = true; return true; } };
  tc.door.motor = () => motor;
  tc.collider = { raycast: (from, dir) => dir[1] < -.99 ? from[1] : Infinity };
  frame();
  assert.ok(requestHotbarAbility(entity, DAGGER_MILESTONES[1]).ok);
  for (let i = 0; i < 20 && motor.grounded; i++) frame();
  assert.ok(motor.techFlight);
  tc.cam.feet[2] = tc.cam.pos[2] = 3.6;
  motor.grounded = true;
  let hit;
  for (let i = 0; i < 60 && !hit; i++) if (frame().includes('hit')) hit = pw.techniqueBlow;
  assert.equal(hit?.chain.target, target.entity);
  assert.equal(previewDamage(hit, 100, target), lifted(hit.mult, .55));
});

test('Piercing Line strikes only the traveled lane in order, with a shared target cap', (t) => {
  offline(t);
  const { entity, pw, frame, tc } = fighter(120, SKILLS.LongBlade, 74);
  const motor = { grounded: true, techFlight: false, techniqueLaunch() { this.grounded = false; this.techFlight = true; return true; } };
  tc.door.motor = () => motor;
  tc.collider = { raycast: (from, dir) => dir[1] < 0 ? from[1] : Infinity };
  frame();
  assert.equal(requestHotbarAbility(entity, PREVIEW_PIERCING_LINE).why, 'locked');
  entity.skills[SKILLS.LongBlade] = 75;
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_PIERCING_LINE).ok);
  for (let i = 0; i < 20 && motor.grounded; i++) frame();
  assert.ok(motor.techFlight);
  assert.equal(pw.techniqueBlow, null);
  tc.cam.feet[2] = 2;
  tc.cam.pos[2] = 2;
  motor.grounded = true;
  let hit = false;
  for (let i = 0; i < 30 && !hit; i++) hit = frame().includes('hit');
  assert.ok(hit);
  assert.equal(pw.techniqueBlow.lane.len, 2);
  const near = hostile(0, 0.55);
  const middle = hostile(0, 1.2);
  const far = hostile(0, 1.7);
  const extra = hostile(0, 1.9);
  const covered = hostile(0, 0.75);
  const outside = hostile(0, 3.2);
  const side = hostile(2, 1.2);
  const friend = hostile(0, 0.3, { team: 'PlayerAlly' });
  const results = pw.resolveHit([extra, far, middle, outside, side, covered, near, friend, near], entity,
    (foe) => ({ ...clearSight(), losClear: foe !== covered }), () => 0);
  assert.deepEqual(results.map(({ foe }) => foe), [near, middle, far]);
  assert.deepEqual(pw.resolveHit([extra], entity, clearSight, () => 0), []);
});

test('Flow State takes facing from each swing and can redirect the four-hit combo', (t) => {
  offline(t);
  const { entity, pw, frame, tc, swings } = fighter(null, SKILLS.HandToHand, 75);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_FLOW_STATE).ok);
  const front = hostile(0, 1.3), back = hostile(0, -1.3);
  const targets = [];
  for (let i = 0; i < 180; i++) {
    if (!frame().includes('hit')) continue;
    const hits = pw.resolveHit([front, back], entity, clearSight, () => 0);
    assert.equal(hits.length, 1);
    targets.push(hits[0].foe);
    tc.cam.yaw += Math.PI;
  }
  assert.deepEqual(swings, ['StrikeRight', 'StrikeLeft', 'StrikeDown', 'StrikeRight']);
  assert.deepEqual(targets, [front, back, front, back]);
});

test("Eagle's Rhythm rewards consecutive hits and resets on a cover impact", (t) => {
  offline(t);
  for (const middleHit of [true, false]) {
    const { entity, frame, shots } = fighter(130, SKILLS.Archery, 75);
    entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 4 });
    frame();
    for (let i = 0; i < 3; i++) {
      assert.ok(requestHotbarAbility(entity, PREVIEW_EAGLES_RHYTHM).ok);
      for (let j = 0; j < 80 && shots.length <= i; j++) frame();
      assert.equal(shots.length, i + 1);
      assert.ok(abilityCooldown(entity, PREVIEW_EAGLES_RHYTHM) > 0);
      const { from, direction, ...options } = shots[i];
      const flight = new ArrowFlight({
        getGpuMesh: () => null, collider: { heightAt: () => -10, raycast: () => i === 1 && !middleHit ? 0.1 : Infinity },
      });
      flight.fire(from, direction, { ...options, fromPlayer: true });
      const foe = hostile(0, 1.4);
      flight.update(0.03, { foeTargets: [foe].map(ref => ({ feet: ref.ai.feet, ref })),
        onPlayerArrowHitFoe: (m, target) => assert.ok(playerArrowHitFoe(m, target, { playerEntity: entity, rolls: () => 0 }) > 0) });
      assert.ok(flight.arrows[0].dead);
      for (let j = 0; j < 61; j++) frame();
      if (i < 2) assert.equal(abilityCooldown(entity, PREVIEW_EAGLES_RHYTHM), 0);
    }
    const rhythm = ABILITIES.find(ability => ability.id === PREVIEW_EAGLES_RHYTHM), { potency } = milestoneDelivery(PREVIEW_EAGLES_RHYTHM);
    const streak = (n) => Math.round(100 * shotMult(rhythm, potency + n * .45, 1, null, entity));
    assert.deepEqual(shots.map(s => Math.round(100 * s.technique.mult)), [streak(0), streak(1), middleHit ? streak(2) : streak(0)]);
    assert.equal(entity.items[0].stackCount, 1);
    assert.equal(requestHotbarAbility(entity, PREVIEW_EAGLES_RHYTHM).why, 'cooldown');
  }
});

test('on-strike procs fire once per ability use per foe, for beats and for arrows (ABL-19)', (t) => {
  offline(t);
  const blows = [];
  registerPlayerStrikeListener('test-abl19', (attacker, target, damage, weapon, info) => blows.push(info.blow));
  t.after(() => registerPlayerStrikeListener('test-abl19', null));
  {
    const { entity, pw, frame } = fighter(null, SKILLS.HandToHand, 25);
    const foe = hostile(0, 1);
    frame();
    assert.ok(requestHotbarAbility(entity, PREVIEW_JAB).ok);
    for (let i = 0; i < 120; i++) if (frame().includes('hit')) pw.resolveHit([foe], entity, clearSight, () => 0);
    assert.deepEqual(blows, [true, false, false], 'Jab Chain: the first punch carries the procs, the next two do not');
    // A plain swing after it is a whole blow again.
    blows.length = 0;
    for (let i = 0; i < 40; i++) frame();
    pw.techniqueBlow = null;
    assert.ok(pw.resolveHit([foe], entity, clearSight, () => 0).length);
    assert.deepEqual(blows, [true]);
  }
  blows.length = 0;
  const { entity, frame, shots } = fighter(130, SKILLS.Archery, 50);
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 3 });
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_BARRAGE).ok);
  for (let i = 0; i < 140 && shots.length < 3; i++) frame();
  assert.equal(shots.length, 3);
  assert.equal(new Set(shots.map(shot => shot.technique.procked)).size, 1, 'the three arrows of one use share one record');
  const foe = hostile(0, 1.4);
  for (const shot of shots) {
    const { from, direction, ...options } = shot;
    const flight = new ArrowFlight({ getGpuMesh: () => null, collider: { heightAt: () => -10, raycast: () => Infinity } });
    flight.fire(from, direction, { ...options, fromPlayer: true });
    flight.update(0.03, { foeTargets: [{ feet: foe.ai.feet, ref: foe }],
      onPlayerArrowHitFoe: (m, target) => assert.ok(playerArrowHitFoe(m, target, { playerEntity: entity, rolls: () => 0 }) > 0) });
  }
  assert.deepEqual(blows, [true, false, false], 'Broadhead Barrage: one proc for the volley');
});

test('ability arrows take the unaware opening like plain ones, and the archer\'s-axe opening adds (ABL-10, ABL-11)', (t) => {
  offline(t);
  const quiet = 'weapon.short-bow.quiet-shot';
  // Rank 50: a rank-25 hero's small rolled hits round too coarsely for a 5% ratio check.
  const { entity, frame, shots } = fighter(129, SKILLS.Archery, 50);
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 3 });
  frame();
  assert.ok(requestHotbarAbility(entity, quiet).ok);
  for (let i = 0; i < 80 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  const { from, direction, ...options } = shots[0];
  const flight = new ArrowFlight({ getGpuMesh: () => null });
  flight.fire(from, direction, { ...options, fromPlayer: true });
  const m = flight.arrows[0];
  const fresh = () => ({ ...m, technique: { ...m.technique, targets: new Set(), procked: new Set() } });
  const hit = (foe) => playerArrowHitFoe(fresh(), foe, { playerEntity: entity, rolls: () => 0 });
  const { mult } = m.technique;
  const bare = () => hostile(0, 1.4, { armorValues: Array(7).fill(0), health: 5000, maxHealth: 5000 });
  const aware = hit(bare());
  const unawareFoe = bare();
  unawareFoe.ai.detected = false;
  const unaware = hit(unawareFoe);
  // The same shaft with no ability: the core opens an unaware foe's arrow the same way for both (the sneak in the opening
  // pool); Quiet Shot then adds its +0.8 inside its weight.
  const plain = (foe) => playerArrowHitFoe({ ...m, technique: null }, foe, { playerEntity: entity, rolls: () => 0 });
  const plainUnaware = bare();
  plainUnaware.ai.detected = false;
  const sneak = newOpening(true);
  sneak.sneak = true;
  sneak.stealth = OPENING.STEALTH;
  sneak.bonus = openingBonus(sneak);
  sneak.factor = openingFactor(sneak);
  // R6.3: Quiet Shot's +0.8 passes the curve with the ability's weight; the sneak attack's x2 multiplies after the
  // curve (owner rule 2026-12-17), so an ability keeps the whole x2 on an unaware foe.
  const want = plain(plainUnaware) / plain(bare()) * abilityOpening(mult, .8, sneak) / mult;
  assert.ok(plain(plainUnaware) / plain(bare()) > 1.8, `an unaware foe takes the sneak on a plain arrow: ${plain(plainUnaware)} / ${plain(bare())}`);
  assert.ok(want <= (mult + .8) / mult * 2 + 1e-9, 'the pooled ability opening lands at most at the old product');
  assert.ok(abilityOpening(mult, 0, sneak) / mult >= 1 - 1e-9, 'with no bonus of its own the ability keeps the whole sneak x2');
  assert.ok(Math.abs(unaware / aware - want) < .05 * want, `unaware ${unaware} vs aware ${aware}: x${(unaware / aware).toFixed(2)}, want x${want.toFixed(2)}`);
  // An axe opening (+0.85) on the foe adds to the arrow's weight: (mult + 0.85), not (mult) x 1.85.
  const marked = bare();
  weaponOpening(entity, marked, { opening: { channel: 'axe', share: .85, seconds: 9 } });
  const opened = hit(marked);
  const add = abilityOpening(mult, .85, null) / mult;
  assert.ok(Math.abs(opened / aware - add) < .05 * add, `axe-opened ${opened} vs ${aware}: x${(opened / aware).toFixed(2)}, want x${add.toFixed(2)} (multiplying gave x1.85)`);
});

test('Armor Needle sends its armor penetration through both combat formula paths', (t) => {
  offline(t);
  const { entity, frame, shots } = fighter(563, SKILLS.Archery, 75);
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 1 });
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_ARMOR_NEEDLE).ok);
  for (let i = 0; i < 80 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  const armorPierce = shots[0].technique.armorPierce;
  assert.equal(armorPierce, 0.65);
  const target = hostile(0, 5, { careerIndex: 22, armorValues: Array(7).fill(20) }).entity;
  assert.equal(calculateSuccessfulHit(entity, target, 25, 0, () => 0.5), false);
  assert.equal(calculateSuccessfulHit(entity, target, 25, 0, () => 0.5, null, armorPierce), true);
  const opts = { weapon: { ...shots[0].weapon, material: 3 }, rolls: () => 0.02, modules: pcaaoModules(() => false, () => false) };
  const baseline = pcaaoAttackDamage(entity, target, opts);
  assert.ok(baseline > 0);
  assert.ok(pcaaoAttackDamage(entity, target, { ...opts, armorPierce }) > baseline);
});

test('Linebreaker sweeps through four targets in contact order and stops at cover', (t) => {
  offline(t);
  const { entity, frame, shots } = fighter(564, SKILLS.Archery, 75);
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 1 });
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_LINEBREAKER).ok);
  for (let i = 0; i < 90 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  assert.equal(entity.items.length, 0);
  const first = hostile(0, 2), second = hostile(0, 4), third = hostile(0, 6), fourth = hostile(0, 8), fifth = hostile(0, 10);
  const friend = hostile(0, 1, { team: 'PlayerAlly' });
  for (const wall of [Infinity, 5.4]) {
    const { from, direction, ...options } = shots[0];
    const flight = new ArrowFlight({ getGpuMesh: () => null, collider: { raycast: () => wall, heightAt: () => -10 } });
    flight.fire(from, direction, { ...options, technique: { ...options.technique, targets: new Set() }, fromPlayer: true });
    const missile = flight.arrows[0];
    assert.ok(!missile.arc);
    assert.ok(missile.technique.control.shove > 1);
    const hit = [];
    flight.update(0.35, {
      foeTargets: [fifth, third, first, second, friend, fourth, first].map(ref => ({ feet: ref.ai.feet, ref })),
      onPlayerArrowHitFoe: (m, foe) => { m.technique.targets.add(foe.entity); hit.push(foe); },
    });
    assert.deepEqual(hit, Number.isFinite(wall) ? [first, second] : [first, second, third, fourth]);
    assert.ok(missile.dead);
  }
});

test("King's Measure unlocks at 100 and gives each phase its own reach and target cap", (t) => {
  offline(t);
  const { entity, pw, frame, swings } = fighter(120, SKILLS.LongBlade, 99);
  frame();
  assert.equal(requestHotbarAbility(entity, PREVIEW_KINGS_MEASURE).why, 'locked');
  entity.skills[SKILLS.LongBlade] = 100;
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_KINGS_MEASURE).ok);
  const sweep = [hostile(2, 2), hostile(-2, 2), hostile(2, 3), hostile(-2, 3), hostile(0, 2.5)];
  const thrust = [hostile(0, 4.8), hostile(0, 5.7), hostile(0, 6.5), hostile(0, 7), hostile(1.1, 5.4)];
  let hit = 0;
  for (let i = 0; i < 100; i++) {
    if (!frame().includes('hit')) continue;
    const blow = pw.techniqueBlow;
    assert.ok(blow.mult > 1);
    if (!hit) {
      assert.equal(blow.lane, undefined);
      assert.deepEqual(pw.resolveHit(sweep, entity, clearSight, () => 0).map(r => r.foe), sweep.slice(0, 4));
    } else {
      assert.equal(blow.lane.len, 7.1);
      assert.deepEqual(pw.resolveHit([...thrust].reverse(), entity, clearSight, () => 0).map(r => r.foe), thrust.slice(0, 3));
      assert.ok(blow.mult > 2);
    }
    hit++;
  }
  assert.equal(hit, 2);
  assert.deepEqual(swings, ['StrikeRight', 'StrikeUp']);
});

test('a buffered ability keeps both attack beats and skips recovery', (t) => {
  offline(t);
  const { entity, frame, swings } = fighter(120, SKILLS.LongBlade, 100);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_KINGS_MEASURE).ok);
  const king = milestoneDelivery(PREVIEW_KINGS_MEASURE);
  const uninterrupted = (king.activeMs + Math.max(900, king.windUpMs + king.recoveryMs)) / 1000;
  let time = 0, queued = null, started = null;
  for (let i = 0; i < 500 && started == null; i++) {
    const before = swings.length;
    frame(0.01);
    time += 0.01;
    if (queued == null && swings.length === 1) {
      queued = requestHotbarAbility(entity, PREVIEW_THRUST);
      assert.deepEqual(queued, { ok: true, queued: true });
      assert.equal(requestHotbarAbility(entity, PREVIEW_KINGS_MEASURE).ok, false);
    }
    if (swings.length === 3 && before === 2) started = time;
  }
  assert.deepEqual(swings, ['StrikeRight', 'StrikeUp', 'StrikeUp'], 'King\'s Measure keeps both beats, then the thrust');
  assert.ok(started < uninterrupted, `thrust swung at ${started.toFixed(3)} s, recovery ends ${uninterrupted.toFixed(3)} s`);
});

test('Skyfall fits the barrage under cover, spends actual arrows and caps contacts per target', (t) => {
  offline(t);
  const { entity, tc, frame, shots } = fighter(130, SKILLS.Archery, 100);
  tc.cam.pitch = -0.17;
  const collider = { heightAt: () => 0, raycast: (origin, dir) => {
    if (dir[1] < 0 && origin[1] > 0) return origin[1] / -dir[1];
    if (dir[1] > 0) return (3 - origin[1]) / dir[1];
    return Infinity;
  } };
  tc.collider = collider;
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 6 });
  frame();
  assert.equal(requestHotbarAbility(entity, PREVIEW_SKYFALL).why, 'ammo');
  entity.items[0].stackCount = 7;
  frame();
  let marker;
  tc.door.fx = (kind, at) => { if (kind === 'shock') marker = [...at]; };
  assert.ok(requestHotbarAbility(entity, PREVIEW_SKYFALL).ok);
  assert.ok(marker);
  tc.cam.pos[0] += 2;
  tc.cam.feet[0] += 2;
  for (let i = 0; i < 100; i++) assert.ok(!frame().includes('hit'));
  assert.equal(shots.length, 7);
  assert.equal(shots[0].from[0], marker[0]);
  assert.equal(shots[0].from[2], marker[2]);
  const aerial = skyfallPattern(tc.cam, { raycast: () => Infinity }, milestoneDelivery(PREVIEW_SKYFALL), [0, 11, 7]);
  assert.ok(aerial.shots.every(shot => shot.from[1] > 11));
  assert.equal(entity.items.length, 0);
  assert.ok(shots.every(shot => shot.sky && shot.from[1] < 3 && shot.from[1] > 2));
  assert.ok(shots.every(shot => shot.direction[1] === -1));
  const foe = hostile(0, 7);
  for (const [index, shot] of shots.entries()) {
    const m = { pos: [0, 1.5, 7], ...shot };
    assert.equal(abilityArrowAllowed(m, foe), index < 3);
    if (index < 3) assert.ok(playerArrowHitFoe(m, foe, { playerEntity: entity, rolls: () => 0 }) > 0);
  }
  const blocked = { ...collider, raycast: (pos, dir) => dir[2] > 0 ? 0.5 : collider.raycast(pos, dir) };
  assert.equal(skyfallPattern(tc.cam, blocked, milestoneDelivery(PREVIEW_SKYFALL)), null);
  const billboardCover = { ...collider, cover: { on: () => true, hit: () => 0.5 } };
  assert.equal(skyfallPattern(tc.cam, billboardCover, milestoneDelivery(PREVIEW_SKYFALL)), null);
});

test('Final Verdict measures swept contact distance and only executes at a distant weak point', (t) => {
  offline(t);
  const { entity, tc, frame, shots } = fighter(563, SKILLS.Archery, 100);
  tc.cam.pos[1] = 1.76;
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 1 });
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_FINAL_VERDICT).ok);
  for (let i = 0; i < 110 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  const { from, direction, ...options } = shots[0];
  const flight = new ArrowFlight({ getGpuMesh: () => null });
  flight.fire(from, direction, { ...options, fromPlayer: true });
  const target = hostile(0, 34, { health: 39, maxHealth: 100 });
  flight.update(0.6, {
    foeTargets: [{ feet: target.ai.feet, ref: target }],
    onPlayerArrowHitFoe(m, foe) {
      assert.ok(m.abilityContactDistance > 32 && m.abilityContactDistance < 34);
      const base = m.technique.mult;
      assert.equal(previewDamage(m.technique, 100, foe, { pos: m.pos, distance: m.abilityContactDistance }), lifted(base, 1.25 + 1.55));
      assert.equal(previewDamage(m.technique, 100, foe, { pos: m.pos, distance: 20 }), lifted(base, 1.25));
      assert.equal(previewDamage(m.technique, 100, foe, { pos: [0, 1, 34], distance: 33 }), Math.round(100 * base));
      assert.ok(playerArrowHitFoe(m, foe, { playerEntity: entity, rolls: () => 0 }) > 0);
    },
  });
  assert.ok(flight.arrows[0].dead);
});

test('Siege of Heaven braces, retains its arc, and hits the nearest eligible splash targets', (t) => {
  offline(t);
  const { entity, tc, frame, shots } = fighter(564, SKILLS.Archery, 100);
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 2 });
  tc.cam.move = { grounded: true };
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_SIEGE_OF_HEAVEN).ok);
  for (let i = 0; i < 100 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  const { from, direction, ...options } = shots[0];
  const flight = new ArrowFlight({ getGpuMesh: () => null });
  flight.fire(from, direction, { ...options, fromPlayer: true });
  const bolt = flight.arrows[0];
  assert.ok(bolt.arc);
  bolt.pos = [0, 0.5, 0];
  const primary = hostile(0, 0), covered = hostile(1.5, 0);
  bolt.technique.targets.add(primary.entity);
  const arranged = [1, 2, 3, 4, 5, 5.5, 6.5].map(z => hostile(0, z));
  const hit = [];
  const shares = [];
  assert.equal(ballistaBurst(bolt, {
    targets: [...arranged].reverse().concat([primary, covered]),
    collider: { raycast: (pos, dir) => dir[0] > 0 ? 0.5 : Infinity },
    hit(m, foe) { m.technique.targets.add(foe.entity); hit.push(foe); shares.push(m.splashShare); },
  }), 5);
  assert.deepEqual(hit, arranged.slice(0, 5));
  assert.ok(shares[0] > shares[4]);
  assert.equal(ballistaBurst(bolt), 0);
});

test('Hundred-Fist Ascension speeds up real hit frames and keeps one target through the finisher', (t) => {
  offline(t);
  const { entity, pw, frame } = fighter(null, SKILLS.HandToHand, 100);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_HUNDRED_FIST).ok);
  const first = hostile(0, 1), next = hostile(0, 0.7);
  const landed = [];
  for (let i = 0; i < 360; i++) {
    if (!frame(1 / 60).includes('hit')) continue;
    const blow = pw.techniqueBlow;
    assert.ok(pw.strikeSchedule().step < blowSchedule(pw.machine, pw.liveSpeed).step);
    assert.equal(blow.control.poiseShare, landed.length < 6 ? 0.26 : 1);
    const results = pw.resolveHit(landed.length ? [next, first] : [first], entity,
      foe => ({ ...clearSight(), dist: foe === next ? 0.7 : 1 }), () => 0);
    landed.push(results[0]?.foe);
  }
  assert.deepEqual(landed, Array(7).fill(first));
});

test('capstone power grows with skill, level, weapon material and style attribute', () => {
  const { capstone } = milestoneDelivery(PREVIEW_FINAL_VERDICT);
  const low = { skills: [], stats: { agility: 40 }, level: 4 };
  low.skills[SKILLS.Archery] = 75;
  const high = { ...low, skills: [...low.skills], stats: { agility: 90 }, level: 25 };
  high.skills[SKILLS.Archery] = 100;
  const power = (entity, material) => capstonePower(capstone, entity, SKILLS.Archery, { material });
  assert.ok(power(high, 8) > power(high, 0));
  assert.ok(power(high, 0) > power(low, 0));
});

test('Blade Weave learns from both blades and works independently of the legacy path', (t) => {
  offline(t);
  for (const [template, skill, other] of [[120, SKILLS.LongBlade, SKILLS.ShortBlade], [113, SKILLS.ShortBlade, SKILLS.LongBlade]]) {
    const { entity, pw, frame } = fighter(template, skill, 100);
    entity.martialPath = 'brawler';
    entity.skills[other] = 74;
    frame();
    assert.equal(requestHotbarAbility(entity, BLADE_WEAVE).why, 'locked');
    entity.skills[other] = 75;
    frame();
    assert.equal(requestHotbarAbility(entity, THOUSAND_CUTS).why, 'locked');
    assert.ok(requestHotbarAbility(entity, BLADE_WEAVE).ok);
    const marked = hostile(0, 1.2), nearer = hostile(0, .8);
    const targets = [];
    for (let i = 0; i < 100; i++) {
      if (!frame().includes('hit')) continue;
      const blow = pw.techniqueBlow;
      assert.equal(blow.id, BLADE_WEAVE);
      if (!targets.length) assert.ok(blow.lane);
      else assert.ok(blow.tempo > 1);
      const hits = pw.resolveHit(targets.length ? [nearer, marked] : [marked], entity, clearSight, () => 0);
      targets.push(hits[0]?.foe);
    }
    assert.deepEqual(targets, [marked, marked]);
    assert.equal(entity.martialPath, 'brawler');
  }
});

test('Thousand Cuts uses the traveled lane for the opening hit and fresh aim for the follow-ups', (t) => {
  offline(t);
  const { entity, pw, frame, tc } = fighter(113, SKILLS.ShortBlade, 100);
  entity.skills[SKILLS.LongBlade] = 100;
  const motor = { grounded: true, techFlight: false, techniqueLaunch() { this.grounded = false; this.techFlight = true; return true; } };
  tc.door.motor = () => motor;
  tc.collider = { raycast: (from, dir) => dir[1] < 0 ? from[1] : Infinity };
  frame();
  assert.ok(requestHotbarAbility(entity, THOUSAND_CUTS).ok);
  for (let i = 0; i < 20 && motor.grounded; i++) frame();
  assert.ok(motor.techFlight);
  tc.cam.feet[2] = 1.9;
  tc.cam.pos[2] = 1.9;
  motor.grounded = true;
  const lanes = [];
  for (let i = 0; i < 90; i++) {
    if (!frame().includes('hit')) continue;
    lanes.push(pw.techniqueBlow.lane?.len ?? null);
  }
  assert.deepEqual(lanes, [1.9, null, null]);
});

test('racial advances use the traveled lane, with a charge, a placed decoy, or a leap', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  for (const [race, id, cap] of [
    ['Nord', 'racial.nord.frostborn-charge', 3],
    ['Lilmothit', 'racial.lilmothit.foxfire-feint', undefined],
    ['Lungaris', 'racial.lungaris.harebound', undefined],
  ]) {
    const { entity, pw, frame, tc } = fighter(120, SKILLS.LongBlade, 1);
    entity.race = race;
    const motor = { grounded: true, techFlight: false, techniqueLaunch(_dir, _along, up) {
      this.grounded = false;
      this.techFlight = true;
      this.up = up;
      return true;
    } };
    tc.door.motor = () => motor;
    tc.collider = { raycast: (from, dir) => dir[1] < 0 ? from[1] : Infinity };
    let placement;
    setPlayerDoor({ player: () => entity, castOnPlayer(bundle, options) {
      applySpell(bundle, 1, entity, {}, () => 0);
      placement = options.placement;
    } });
    frame();
    assert.equal(requestHotbarAbility(entity, 'racial.breton.wardbreaker').why, 'race');
    assert.ok(requestHotbarAbility(entity, id).ok, id);
    for (let i = 0; i < 20 && motor.grounded; i++) frame();
    assert.ok(motor.up > 0, id);
    if (race === 'Lilmothit') {
      assert.ok(hasActiveEffect(entity, 'decoy'));
      assert.deepEqual(placement.dir, [0, 0, 1]);
    }
    tc.cam.feet[2] = 1.9;
    tc.cam.pos[2] = 1.9;
    motor.grounded = true;
    let hit;
    for (let i = 0; i < 60 && !hit; i++) if (frame().includes('hit')) hit = pw.techniqueBlow;
    assert.equal(hit?.id, id);
    assert.equal(hit.lane.len, 1.9);
    assert.equal(hit.targetCap, cap);
  }
});

test('Sword-Song commits once and its accuracy, damage and Speed expire in simulation time', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame, swings } = fighter(120, SKILLS.LongBlade, 1);
  entity.race = 'Redguard';
  entity.level = 12;
  entity.stats.speed = 100;
  entity.maxHealth = entity.health;
  setPlayerDoor({ player: () => entity, castOnPlayer: bundle => applySpell(bundle, 1, entity, {}, () => 0) });
  frame();
  const id = 'racial.redguard.sword-song';
  assert.ok(requestHotbarAbility(entity, id).ok);
  for (let i = 0; i < 10; i++) frame();
  assert.deepEqual(racialModifiers(entity, pw.weapon), { damageMod: 4, toHitMod: 10 }, 'level 12: +10 to hit, +4 damage');
  assert.equal(racialModifiers(entity, null).damageMod, 0, 'the damage rides weapon blows only');
  assert.equal(liveStat(entity, 'speed'), 108);
  assert.ok(abilityCooldown(entity, id) > 0);
  assert.deepEqual(swings, []);
  for (let i = 0; i < 44; i++) frame(.25);
  assert.equal(racialModifiers(entity, pw.weapon).toHitMod, 10, 'still up after eleven seconds');
  for (let i = 0; i < 256; i++) frame(.25);
  assert.deepEqual(racialModifiers(entity, pw.weapon), { damageMod: 0, toHitMod: 0 }, 'gone after the racial buff length (15 rounds, 75 seconds)');
});

test('Sword-Song deals at least 2 bonus damage at low level', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame } = fighter(120, SKILLS.LongBlade, 1);
  entity.race = 'Redguard';
  entity.level = 1;
  entity.maxHealth = entity.health;
  setPlayerDoor({ player: () => entity, castOnPlayer: bundle => applySpell(bundle, 1, entity, {}, () => 0) });
  frame();
  assert.ok(requestHotbarAbility(entity, 'racial.redguard.sword-song').ok);
  for (let i = 0; i < 10; i++) frame();
  assert.equal(racialModifiers(entity, pw.weapon).damageMod, 2);
});

test('Earthwheel throws even a light hit as far as the enemy motor stores, and shove alone keeps DFU scaling', async () => {
  const { expandedWeaponLadders } = await import('../src/combat/abilities/weaponLadders.js');
  const control = new Map(expandedWeaponLadders).get('weapon.claymore.earthwheel').control;
  const light = weaponKnockbackSpeed(2, 350);
  assert.equal(light, 15 / KB_UNIT, 'a light blow sits on the DFU floor');
  assert.equal(techniqueKnockbackSpeed(2, 350, control), 40 / KB_UNIT, 'Earthwheel lifts it to the motor store cap');
  assert.equal(techniqueKnockbackSpeed(2, 350, { shove: 1.5 }), light * 1.5, 'no knock: shove only scales');
  assert.equal(techniqueKnockbackSpeed(2, 350, null, 1.5), light * 1.5, 'a breaking blow keeps its stagger factor');
});

test('Forest Ambush requires a bow, spends one arrow and applies concealment', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const id = 'racial.wood-elf.forest-ambush';
  const { entity, pw, frame, shots } = fighter(120, SKILLS.Archery, 1);
  entity.race = 'WoodElf';
  entity.items.push({ group: 'Weapons', templateIndex: 131, stackCount: 2 });
  setPlayerDoor({ player: () => entity, castOnPlayer: bundle => applySpell(bundle, 1, entity, {}, () => 0) });
  frame();
  assert.equal(requestHotbarAbility(entity, id).why, 'weapon');
  pw.weapon = createWeapon(130, 3, () => 0);
  frame();
  frame();
  assert.ok(requestHotbarAbility(entity, id).ok);
  for (let i = 0; i < 80 && !shots.length; i++) frame();
  assert.equal(shots.length, 1);
  assert.equal(entity.items[0].stackCount, 1);
  assert.ok(hasActiveEffect(entity, 'chameleonNormal'));
});

test("Commander's Call buffs the Imperial and only nearby companions in sight", (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame } = fighter(118, SKILLS.LongBlade, 1);
  entity.race = 'Imperial';
  entity.stats.speed = 100;
  entity.maxHealth = entity.health;
  const companion = (feet, extra = {}) => ({ entity: { health: 100, stats: { speed: 50 } },
    ai: { feet, height: 1.8 }, ...extra });
  const near = companion([0, 0, 4]);
  const blocked = companion([4, 0, 0]);
  const far = companion([0, 0, 12]);
  const down = companion([1, 0, 0], { _knockedOut: true });
  const crews = [near, blocked, far, down];
  const hostileNear = companion([0, 0, 2]);
  const magic = createPlayerMagic({
    renderer: {}, audio: {}, getTexture: () => null,
    collider: { raycast: (_pos, dir) => dir[0] > .9 ? 1 : Infinity },
    playerEntity: entity, playerSinks: {}, say: () => {}, surfacePlayer: () => {},
    foes: () => [hostileNear], foeSinks: () => ({}), absorbCtx: () => ({}),
    companionBodies: () => crews, rolls: () => 0,
  });
  magic.update(0, [0, 0, 0]);
  assert.ok(playerDoor());
  frame();
  const id = 'racial.imperial.commanders-call';
  assert.ok(requestHotbarAbility(entity, id).ok);
  for (let i = 0; i < 10; i++) frame();
  assert.equal(racialModifiers(entity, pw.weapon).toHitMod, 4);
  assert.equal(liveStat(entity, 'speed'), 106);
  assert.equal(liveStat(near.entity, 'speed'), 53);
  for (let round = 1; round < 15; round++) tickActiveEffects(near.entity, {}, () => 0);
  assert.equal(liveStat(near.entity, 'speed'), 53, 'a companion keeps the buff for the whole racial length');
  tickActiveEffects(near.entity, {}, () => 0);
  assert.equal(liveStat(near.entity, 'speed'), 50);
  for (const excluded of [hostileNear, blocked, far, down]) assert.equal(liveStat(excluded.entity, 'speed'), 50);
});

test('Hunting Line supports all four ranged weapons and binds a sword follow-up to the marked foe', (t) => {
  offline(t);
  for (const template of [129, 130, 563, 564]) {
    const { entity, frame, pw, shots } = fighter(template, SKILLS.Archery, 100);
    entity.skills[SKILLS.LongBlade] = 100;
    entity.items.push({ group: 'Weapons', templateIndex: 131, stackCount: 2 });
    frame();
    assert.ok(requestHotbarAbility(entity, HUNTING_LINE).ok);
    for (let i = 0; i < 80 && !shots.length; i++) frame();
    assert.equal(shots.length, 1);
    assert.equal(entity.items[0].stackCount, 1);
    const { from, direction, ...options } = shots[0];
    const flight = new ArrowFlight({ getGpuMesh: () => null });
    flight.fire(from, direction, { ...options, fromPlayer: true });
    const missile = flight.arrows[0];
    assert.equal(!!missile.arc, template === 564);
    const target = hostile(0, 3), other = hostile(0, 1);
    missile.pos = [0, 1.4, 3];
    assert.ok(playerArrowHitFoe(missile, target, { playerEntity: entity, rolls: () => 0 }) > 0);
    assert.ok(abilityCooldown(entity, HUNTING_LINE) > 0);
    pw.weapon = createWeapon(120, 3, () => 0);
    for (let i = 0; i < 75; i++) frame();
    assert.equal(abilityCooldown(entity, HUNTING_LINE), 0);
    assert.ok(requestHotbarAbility(entity, HUNTING_LINE).ok);
    let hit = false;
    for (let i = 0; i < 40 && !hit; i++) hit = frame().includes('hit');
    assert.ok(hit);
    assert.deepEqual(pw.resolveHit([other, target], entity, clearSight, () => 0).map(r => r.foe), [target]);
    for (let i = 0; i < 40; i++) frame();
    assert.equal(requestHotbarAbility(entity, HUNTING_LINE).why, 'followup');
    assert.equal(entity.items[0].stackCount, 1);
  }
});

test('Predator’s Crossing follows its target through a dash and loses its mark on expiry or reload', (t) => {
  offline(t);
  for (const outcome of ['dash', 'expiry', 'load']) {
    const { entity, frame, pw, shots, tc } = fighter(130, SKILLS.Archery, 100);
    entity.skills[SKILLS.LongBlade] = 100;
    entity.items.push({ group: 'Weapons', templateIndex: 131, stackCount: 2 });
    frame();
    assert.ok(requestHotbarAbility(entity, PREDATORS_CROSSING).ok);
    for (let i = 0; i < 80 && !shots.length; i++) frame();
    const missile = { pos: [0, 1.4, 3], ...shots[0] };
    const foe = hostile(0, 3);
    assert.ok(playerArrowHitFoe(missile, foe, { playerEntity: entity, rolls: () => 0 }) > 0);
    pw.weapon = createWeapon(120, 3, () => 0);
    if (outcome === 'load') restoreAbilityProgress(entity, entity.combatAbilities, true);
    for (let i = 0; i < (outcome === 'expiry' ? 320 : 90); i++) frame();
    if (outcome === 'dash') {
      const motor = { grounded: true, techFlight: false,
        techniqueLaunch() { this.grounded = false; this.techFlight = true; return true; } };
      tc.door.motor = () => motor;
      tc.collider = { raycast: (from, dir) => dir[1] < 0 ? from[1] : Infinity };
      assert.ok(requestHotbarAbility(entity, PREDATORS_CROSSING).ok);
      for (let i = 0; i < 24 && motor.grounded; i++) frame();
      assert.equal(motor.techFlight, true);
      tc.cam.feet[2] = tc.cam.pos[2] = 3.5;
      motor.grounded = true;
      let hit = false;
      for (let i = 0; i < 36 && !hit; i++) hit = frame().includes('hit');
      assert.ok(hit);
      assert.deepEqual(pw.resolveHit([hostile(0, 2), foe], entity, clearSight, () => 0).map(r => r.foe), [foe]);
    } else {
      assert.equal(requestHotbarAbility(entity, PREDATORS_CROSSING).why, 'followup');
    }
  }
});

test('Titan’s Hands opens on one target and sweeps multiple foes with blunt or unarmed delivery', (t) => {
  offline(t);
  for (const [template, skill] of [[null, SKILLS.HandToHand], [124, SKILLS.BluntWeapon]]) {
    const { entity, pw, frame } = fighter(template, skill, 100);
    entity.skills[SKILLS.BluntWeapon] = entity.skills[SKILLS.HandToHand] = 100;
    frame();
    assert.ok(combinationDelivery(KNOCKOUT_CHAIN, pw.weapon).stages[0].control.poiseShare > 0);
    assert.ok(requestHotbarAbility(entity, TITANS_HANDS).ok);
    const targets = [hostile(0, 1.4), hostile(-1, 1.2), hostile(1, 1.2)];
    const hits = [];
    for (let i = 0; i < 100; i++) {
      if (!frame().includes('hit')) continue;
      hits.push(pw.resolveHit(targets, entity, clearSight, () => 0).length);
    }
    assert.deepEqual(hits, [1, 3]);
  }
});

test('autoaim locks the foe nearest the crosshair, in sight and hostile, and nothing outside its cone', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const cam = { pos: [0, 1.5, 0], feet: [0, 0, 0], pitch: 0, yaw: 0 };
  const open = { raycast: () => Infinity };
  const near = hostile(1.2, 6), wide = hostile(5, 5), behind = hostile(0, -4);
  const ally = hostile(0, 4, { team: 'PlayerAlly' });
  assert.equal(autoaimFoe(cam, open, 10, [wide, behind, ally, near]), near);
  assert.equal(autoaimFoe(cam, open, 10, [wide, behind, ally]), null);
  assert.equal(autoaimFoe(cam, open, 4, [near]), null, 'out of range');
  const wall = { raycast: (from, dir, reach) => dir[1] > -.5 && reach > 3 ? 2 : Infinity };
  assert.equal(autoaimFoe(cam, wall, 10, [near]), null, 'behind a wall');
  assert.equal(autoaimFoe(cam, open, 3, [hostile(1.2, 1.4)])?.ai.feet[0], 1.2);
  assert.ok(AUTOAIM.coneRad < AUTOAIM.closeConeRad);
});

test('autoaim prefers the nearer of two enemies in a line and locks short enemies at level look', (t) => {
  offline(t);
  const cam = { pos: [0, 1.5, 0], feet: [0, 0, 0], pitch: 0, yaw: 0 };
  const open = { raycast: () => Infinity };
  for (const [near, far] of [[3, 4.6], [3, 6], [4, 7], [5, 8]]) {
    assert.equal(autoaimFoe(cam, open, 10, [hostile(0, far), hostile(0, near)])?.ai.feet[2], near, near + ' vs ' + far);
  }
  assert.equal(autoaimFoe(cam, open, 10, [hostile(0.5, 7), hostile(0, 3)])?.ai.feet[2], 3);
  const tall = { ...cam, pos: [0, 1.7, 0] };
  for (const z of [1.2, 2, 3.5, 4]) {
    const small = hostile(0, z);
    small.ai.height = 0.6;
    assert.equal(autoaimFoe(tall, open, 10, [small]), small, 'a 0.6 m enemy at ' + z + ' m');
  }
});

test('a chained dash takes its new direction instead of re-locking the enemy it just struck', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, frame, tc } = fighter(116, SKILLS.ShortBlade, 75);
  const land = flatDelivery(entity, tc, [hostile(0, 4)]);
  const takeoffs = [];
  const launch = tc.door.motor().techniqueLaunch;
  tc.door.motor().techniqueLaunch = function (...args) {
    const ok = launch.apply(this, args);
    takeoffs.push({ from: [...tc.cam.feet], to: [...this.landing] });
    return ok;
  };
  frame();
  assert.ok(requestHotbarAbility(entity, 'weapon.shortsword.dancing-route').ok);
  let hits = 0;
  for (let i = 0; i < 200; i++) {
    land();
    if (frame().includes('hit') && ++hits === 1) tc.cam.yaw = Math.PI / 2;
  }
  assert.equal(takeoffs.length, 2);
  const [, second] = takeoffs;
  assert.ok(second.to[0] - second.from[0] > 2, 'the second dash runs along the new look');
});

test('a locked leap lands at the foe under the crosshair and strikes it even after it moves', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  for (const id of ['weapon.dai-katana.falling-moon', 'racial.lungaris.harebound']) {
    const ability = ABILITIES.find(entry => entry.id === id);
    const template = ability.templates?.[0] ?? 123;
    const { entity, pw, frame, tc } = fighter(template, ability.skills[0] ?? SKILLS.LongBlade, ability.rank || 50);
    if (ability.race) entity.race = ability.race;
    const foe = hostile(1.6, 6.5);
    const land = flatDelivery(entity, tc, [foe]);
    frame();
    assert.ok(requestHotbarAbility(entity, id).ok, id);
    for (let i = 0; i < 20 && !tc.door.motor().techFlight; i++) frame();
    const landing = tc.door.motor().landing;
    assert.ok(landing, id + ' takes off');
    assert.ok(Math.hypot(landing[0] - 1.6, landing[2] - 6.5) < 1.6, id + ' lands at the foe, not past it');
    foe.ai.feet = [2.3, 0, 7.1];
    let hit;
    for (let i = 0; i < 80 && !hit; i++) { land(); if (frame().includes('hit')) hit = pw.techniqueBlow; }
    assert.equal(hit?.chain.target, foe.entity, id);
    assert.ok(blowReaches(hit, foe, { dist: 1.2, inView: true, losClear: true }), id + ' reaches the moved foe');
  }
});

test('side hops land beside the locked foe, alternating sides, and strike it', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame, tc } = fighter(116, SKILLS.ShortBlade, 100);
  const foe = hostile(0, 4);
  const land = flatDelivery(entity, tc, [foe]);
  frame();
  assert.ok(requestHotbarAbility(entity, 'weapon.shortsword.untouchable-waltz').ok);
  const offsets = [];
  let hits = 0;
  for (let i = 0; i < 200; i++) {
    const landing = tc.door.motor().landing;
    if (landing && offsets.length < 2) offsets.push(landing[0] - foe.ai.feet[0]);
    land();
    if (frame().includes('hit')) {
      hits++;
      if (hits <= 2) {
        const blow = pw.techniqueBlow;
        assert.equal(blow.chain.target, foe.entity);
        assert.equal(blow.lane, undefined, 'a hop strikes from where it lands');
        assert.deepEqual(blow.feet, tc.cam.feet);
      }
    }
  }
  assert.equal(hits, 3);
  assert.equal(offsets.length, 2);
  assert.ok(offsets.every(x => Math.abs(x) > 0.5), 'each hop lands to the side: ' + offsets);
  assert.ok(Math.sign(offsets[0]) === -Math.sign(offsets[1]), 'one hop to each side: ' + offsets);
});

// The hit test measures sight from the eye to the middle of the enemy's height (the scenes' canSee).
const midSight = (cam, foe) => ({ inView: true, losClear: true,
  dist: Math.hypot(foe.ai.feet[0] - cam.pos[0], foe.ai.feet[1] + foe.ai.height / 2 - cam.pos[1], foe.ai.feet[2] - cam.pos[2]) });

test('a locked swing, leap, or hop still reaches a short enemy', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const cases = [
    ['weapon.dagger.marked-for-silence', 113, SKILLS.ShortBlade, 75, [0, 2.35]],
    ['weapon.dai-katana.falling-moon', 123, SKILLS.LongBlade, 75, [1.6, 6.5]],
    ['weapon.shortsword.untouchable-waltz', 116, SKILLS.ShortBlade, 100, [0, 4]],
  ];
  for (const [id, template, skill, rank, [x, z]] of cases) {
    const { entity, pw, frame, tc } = fighter(template, skill, rank);
    const foe = hostile(x, z);
    foe.ai.height = 1;
    const land = flatDelivery(entity, tc, [foe]);
    frame();
    assert.ok(requestHotbarAbility(entity, id).ok, id);
    let hit;
    for (let i = 0; i < 120 && !hit; i++) { land(); if (frame().includes('hit')) hit = pw.techniqueBlow; }
    assert.equal(hit?.chain.target ?? foe.entity, foe.entity, id);
    assert.ok(hit && blowReaches(hit, foe, midSight(tc.cam, foe)), id + ' reaches the short enemy');
  }
});

test('a re-centre in mid-flight moves the take-off, so the landing strike keeps a short lane', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, pw, frame, tc } = fighter(116, SKILLS.ShortBlade, 25);
  const foe = hostile(0, 4);
  const land = flatDelivery(entity, tc, [foe]);
  frame();
  assert.ok(requestHotbarAbility(entity, 'weapon.shortsword.quickstep-slash').ok);
  for (let i = 0; i < 20 && !tc.door.motor().techFlight; i++) frame();
  const shift = [-819.2, 0, 0];
  offsetAbilities(shift, entity);
  for (const p of [tc.door.motor().landing, foe.ai.feet, tc.cam.feet, tc.cam.pos]) p[0] += shift[0];
  let hit;
  for (let i = 0; i < 80 && !hit; i++) { land(); if (frame().includes('hit')) hit = pw.techniqueBlow; }
  assert.ok(hit?.lane, 'the dash strikes along its lane');
  assert.ok(hit.lane.len < 10, 'lane ' + hit.lane.len.toFixed(1) + ' m');
  assert.ok(Math.abs(hit.lane.from[0] - shift[0]) < 1e-9, 'the lane starts at the moved take-off');
  assert.ok(blowReaches(hit, foe, midSight(tc.cam, foe)));
});

test('a re-centre moves a braced stance and a chosen arrow rain with the world', (t) => {
  offline(t);
  const shift = [-819.2, 0, 0];
  const recentre = (entity, tc) => {
    offsetAbilities(shift, entity);
    for (const p of [tc.cam.feet, tc.cam.pos]) p[0] += shift[0];
  };
  for (const change of ['wind-up', 'before-loose']) {
    const { entity, tc, frame, shots, swings } = fighter(563, SKILLS.Archery, 50);
    entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 2 });
    tc.cam.move = { grounded: true };
    frame();
    assert.ok(requestHotbarAbility(entity, PREVIEW_ANCHORED_SIGHT).ok);
    if (change === 'before-loose') for (let i = 0; i < 90 && !swings.length; i++) frame(0.02);
    recentre(entity, tc);
    for (let i = 0; i < 150; i++) frame();
    assert.equal(shots.length, 1, 'the stance holds across a re-centre at ' + change);
  }
  const { entity, tc, frame, shots } = fighter(130, SKILLS.Archery, 100);
  tc.cam.pitch = -0.17;
  tc.collider = { heightAt: () => 0, raycast: (origin, dir) => {
    if (dir[1] < 0 && origin[1] > 0) return origin[1] / -dir[1];
    if (dir[1] > 0) return (3 - origin[1]) / dir[1];
    return Infinity;
  } };
  entity.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 7 });
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_SKYFALL).ok);
  let released = false;
  for (let i = 0; i < 60 && !released; i++) released = frame().includes('bowSound');
  assert.ok(released && shots.length === 0, 'the rain is chosen and not yet fired');
  recentre(entity, tc);
  for (let i = 0; i < 60; i++) frame();
  assert.equal(shots.length, 7);
  assert.ok(shots.every(shot => Math.abs(shot.from[0] - shift[0]) < 10), 'every shaft falls in the moved frame');
});

test('every ability beat weighs its floor-shaped split times its damage budget scale (R6.1)', () => {
  assert.equal(ABILITY_DAMAGE.meleeBeatFloor, 1.4);
  assert.equal(ABILITY_DAMAGE.shotFloor, 1.3);
  let lifted = 0;
  for (const ability of ABILITIES.filter(entry => tunedAbility(entry))) {
    const profile = milestoneDelivery(ability.id) ?? combinationDelivery(ability.id, null);
    if (!profile || profile.kind === 'self') continue;
    const scale = abilityScale(ability, null);
    if (!profile.requiresLink) assert.ok(ABILITY_BUDGET[ability.id] != null, ability.id + ' has a damage budget');
    if (profile.kind === 'ranged') {
      const shaped = Math.max(ABILITY_DAMAGE.shotFloor, (1 + profile.potency) / profile.ammo);
      assert.ok(Math.abs(shotMult(ability, profile.potency, profile.ammo, null) - shaped * scale) < 1e-9, ability.id);
      continue;
    }
    for (let beat = 0; beat < profile.beats; beat++) {
      const share = profile.stages?.[beat]?.share ?? 1 / profile.beats;
      const raw = (1 + profile.potency) * share, weight = meleeBeatMult(ability, profile.potency, share, 0, null);
      if (raw < 1.4) lifted++;
      assert.ok(Math.abs(weight - Math.max(1.4, raw) * scale) < 1e-9, ability.id);
    }
  }
  assert.ok(lifted > 10, 'the floor still shapes the split beats of multi-hit abilities');
  // An ability on several weapons is budgeted per weapon; '*' answers for any other weapon and for the spellbook.
  const weave = ABILITIES.find(entry => entry.id === BLADE_WEAVE);
  assert.equal(typeof ABILITY_BUDGET[BLADE_WEAVE], 'object');
  assert.equal(abilityScale(weave, { templateIndex: 120 }), ABILITY_BUDGET[BLADE_WEAVE][120]);
  assert.equal(abilityScale(weave), ABILITY_BUDGET[BLADE_WEAVE]['*']);
  assert.equal(abilityScale(weave, { templateIndex: 9999 }), ABILITY_BUDGET[BLADE_WEAVE]['*']);
  const capstone = ABILITIES.find(entry => entry.id === DAGGER_MILESTONES[3]);
  assert.equal(meleeBeatMult(capstone, 3.25, .2), (1 + 3.25) * .2 * abilityScale(capstone));
  const racial = ABILITIES.find(entry => entry.race === 'Nord');
  assert.ok(Math.abs(meleeBeatMult(racial, 1.05, 1, 0, null) - 2.05 * abilityScale(racial, null)) < 1e-9);
});

test("combinations and racial abilities get the weapon ladders' fatigue and potency post-pass (ABL-07)", () => {
  const weapon = { templateIndex: 120, group: 'Weapons' };
  for (const ability of ABILITIES.filter(entry => entry.category === 'combination' || entry.race)) {
    const delivery = combinationDelivery(ability.id, weapon) ?? racialDelivery(ability.id);
    if (!delivery) continue;
    // M17: a measured ability's cost is its fatigue budget (whole points); an unmeasured one keeps the post-pass.
    const budget = ABILITY_FATIGUE[ability.id];
    const points = typeof budget === 'number' ? budget : ability.race ? budget?.['*'] : budget?.[120] ?? budget?.['*'];
    if (points != null) assert.equal(delivery.spend * 64, points, ability.id + ' costs its fatigue budget');
    else if (delivery.capstone) assert.ok(delivery.spend >= 10, ability.id + ' (capstone) keeps its spend');
    else assert.ok(delivery.spend <= 3, ability.id + ' pays a third of its fatigue');
  }
  assert.deepEqual(tunedDelivery({ kind: 'melee', spend: 7, potency: 1 }), { kind: 'melee', spend: 2, potency: 1.35 });
  assert.deepEqual(tunedDelivery({ kind: 'ranged', spend: 6, potency: .65 }), { kind: 'ranged', spend: 2, potency: .65 });
  assert.equal(racialDelivery('racial.orc.skullsplitter').potency, 1.35 + .35);
});

test('every ability buff lasts at least ten rounds, and longer at a higher rank, up to twenty', () => {
  assert.deepEqual([25, 50, 75, 100].map(buffRoundsForRank), [10, 13, 16, 20]);
  assert.deepEqual([10, 20, 30, 40, 50].map(utilityBuffRounds), [10, 10, 12, 14, 16]);
  for (const ability of ABILITIES) {
    if (ability.category === 'utility') continue;
    const raw = milestoneDelivery(ability.id) ?? combinationDelivery(ability.id, { templateIndex: ability.templates?.find(v => v !== 'bare') })
      ?? racialDelivery(ability.id);
    if (!raw) continue;
    const delivery = withBuffDuration(ability, raw);
    const rounds = buffRounds(ability);
    assert.ok(rounds >= 10 && rounds <= 20, ability.id);
    for (const effect of [].concat(delivery.selfEffect ?? [], delivery.crouchEffect ?? [])) {
      // A placed effect, Foxfire Feint's decoy, keeps its own short length.
      if (effect.placed) assert.equal(effect.rounds, 2, ability.id + ' decoy stays at its own ten seconds');
      else assert.ok(effect.rounds >= rounds, ability.id + ' effect ' + effect.type);
    }
    if (delivery.accuracy) assert.equal(delivery.accuracy.seconds, rounds * ROUND_SECONDS, ability.id);
  }
  // A rank 100 capstone lasts the longest, and the lengthened profile leaves the table's own copy alone.
  const capstone = ABILITIES.find(entry => entry.id === TANTO_MILESTONES[3]);
  assert.equal(withBuffDuration(capstone, milestoneDelivery(capstone.id)).selfEffect[0].rounds, 20);
  assert.equal(milestoneDelivery(capstone.id).selfEffect[0].rounds, 2);
});

test('a buff cast from an ability reaches the spell system at its rank length', (t) => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const casts = [];
  const { entity, frame } = fighter(114, SKILLS.ShortBlade, 100);
  setPlayerDoor({ player: () => entity, castOnPlayer: (bundle) => { casts.push(bundle); } });
  frame();
  assert.ok(requestHotbarAbility(entity, TANTO_MILESTONES[3]).ok);
  for (let i = 0; i < 80 && !casts.length; i++) frame();
  assert.ok(casts.length, 'the capstone casts its buffs');
  // Its shield becomes short blade afterimages (afterimages.js): Speed and Strength reach the spell system.
  assert.deepEqual(casts[0].effects.map(effect => effect.durationBase), [20, 20]);
  assert.equal(afterimagesLeft(entity), 4);
});

test('utility buffs last ten rounds or more, rising with rank, and instant effects stay instant', () => {
  const rounds = id => {
    const profile = utilityProfile(id);
    return [].concat(profile.effects ?? [profile]).map(effect => effect.rounds);
  };
  assert.ok(rounds('utility.trailblazer')[0] < 10, 'the raw table is short');
  for (const id of ['utility.trailblazer', 'utility.unbound-will', 'utility.featherstep', 'utility.hunters-awareness',
    'utility.deepwater-training', 'utility.riverstride', 'utility.breakaway']) {
    const profile = utilityProfile(id);
    const ability = ABILITIES.find(entry => entry.id === id);
    for (const effect of [].concat(profile.effects ?? [profile])) {
      assert.ok(Math.max(effect.rounds, utilityBuffRounds(ability.rank)) >= 10, id);
    }
  }
});

test('an ability blow and its openings pass the opening curve together (R6.3, ABL-02)', () => {
  const opened = (backstab) => {
    const o = newOpening(true);
    o.backstab = backstab;
    o.sneak = true;
    o.stealth = OPENING.STEALTH;
    o.bonus = openingBonus(o);
    o.factor = openingFactor(o);
    return o;
  };
  for (const mult of [1, 1.3, 1.5, 2, 2.6]) {
    // On a neutral foe the ability is its own multiplier; small bonuses under the knee still add as before.
    assert.equal(abilityOpening(mult, 0, null), mult);
    for (const bonus of [0, .4, 1.4, 3]) for (const o of [null, opened(false), opened(true)]) {
      const factor = o?.factor ?? 1;
      const total = abilityOpening(mult, bonus, o) * factor;
      assert.ok(total >= mult - 1e-9, `never below the ability's own x${mult}`);
      assert.ok(total <= factor * (mult + bonus) + 1e-9, 'never above the old product');
      // The curve bounds the pool and the ability's weight below x3; the sneak attack's x2 comes after it.
      const most = 3 * (o ? OPENING.STEALTH : 1);
      assert.ok(total < most, `x${mult} + ${bonus} opened ${!!o}: x${total.toFixed(2)} of the plain blow, under x${most}`);
      if (o) assert.ok(total >= mult * OPENING.STEALTH - 1e-9, `an unaware foe takes at least the whole sneak x2 on x${mult}`);
    }
  }
  // A capstone already past x3 alone gains nothing from rear, unaware lines or backstab, only the sneak attack's x2.
  for (const o of [null, opened(false), opened(true)]) {
    assert.ok(Math.abs(abilityOpening(9.4, 1.4, o) * (o?.factor ?? 1) - 9.4 * (o ? OPENING.STEALTH : 1)) < 1e-9);
  }
});

test('online, abilities run behind the content switch and every beat of a use leaves under one sequence (R6.4)', async (t) => {
  const location = globalThis.location;
  globalThis.location = { search: '?online' };
  t.after(() => { if (location === undefined) delete globalThis.location; else globalThis.location = location; });
  assert.equal(abilitiesEnabled(), contentOn('combatAbilities'));
  assert.equal(contentOn('combatAbilities'), true, 'on for the playtest week (D14e)');
  // A level-25 Hand-to-Hand player online (entity._online) uses Jab Chain on a shared foe another client owns.
  const { entity, pw, frame } = fighter(null, SKILLS.HandToHand, 25);
  entity._online = true;
  const foe = hostile(0, 1);
  foe.puppet = 'owner';
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_JAB).ok);
  const seqs = [];
  for (let i = 0; i < 120; i++) {
    if (!frame().includes('hit')) continue;
    const landed = pw.resolveHit([foe], entity, clearSight, () => 0);
    // The host sends each landed hit with blowSeqNow() in the same synchronous run (exteriorFoes / dungeonContext).
    for (const _ of landed) seqs.push(blowSeqNow());
    await Promise.resolve(); // the run ends: a plain blow afterwards would draw a fresh sequence
  }
  assert.equal(seqs.length, 3, 'every beat lands on the shared foe');
  assert.equal(new Set(seqs).size, 1, 'one q for the whole use');
  assert.notEqual(blowSeqNow(), seqs[0], 'the next run draws its own sequence');
});

test('the ability budget holds per rank: a factor per measured hero rank, read from the ranking skill (M19)', async () => {
  const { ABILITY_RANK } = await import('../src/combat/abilities/abilityBudget.js');
  const { rankFactor, budgetSkill, abilityScale } = await import('../src/combat/abilities/damage.js');
  const [id, points] = Object.entries(ABILITY_RANK).find(([key, p]) => key.startsWith('weapon.') && Array.isArray(p) && p.length >= 3);
  const ability = ABILITIES.find(a => a.id === id);
  for (const [rank, factor] of points) assert.equal(rankFactor(ability, rank), factor);
  const [[r0, f0], [r1, f1]] = points;
  assert.ok(Math.abs(rankFactor(ability, (r0 + r1) / 2) - (f0 + f1) / 2) < 1e-9, 'linear between the points');
  assert.equal(rankFactor(ability, 5), f0, 'flat below the lowest point');
  assert.equal(rankFactor(ability, 999), points.at(-1)[1], 'flat past the highest');
  assert.equal(rankFactor(ability, null), 1, 'the spellbook reads rank 100');
  const hero = { skills: [] };
  for (const s of ability.skills) hero.skills[s] = r0;
  assert.equal(budgetSkill(ability, hero), r0);
  assert.equal(abilityScale(ability, undefined, r0), abilityScale(ability) * f0);
});

test('a normal swing can start while a completed ability is still recovering', t => {
  offline(t);
  const { entity, tc, frame, pw } = fighter(120, SKILLS.LongBlade, 50);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_THRUST).ok);
  let impact = false;
  for (let i = 0; i < 100; i++) {
    if (frame().includes('hit')) impact = true;
    if (impact && !abilityRigBusy(entity, tc.rig) && combatAbilityBusy(entity)) {
      assert.ok(pw.clickAttack());
      assert.ok(abilityCooldown(entity, PREVIEW_THRUST) > 0);
      return;
    }
  }
  assert.fail('expected a basic attack window during ability recovery');
});

test('only paired short blades accelerate an alternating basic attack', () => {
  const pw = new PlayerWeapon({});
  const dagger = createWeapon(113, 3, () => 0);
  for (const [other, tempo] of [[114, 1.30], [120, 1]]) {
    pw.updateHands(dagger, createWeapon(other, 3, () => 0));
    pw.applyWeapon();
    pw.strike = { flurry: false };
    assert.equal(pw.swingTempo, 1);
    pw.strike = { flurry: true };
    assert.equal(pw.swingTempo, tempo);
  }
});

test('a basic attack pressed during a skill takes the next window once', t => {
  offline(t);
  const { entity, tc, frame, pw } = fighter(120, SKILLS.LongBlade, 50);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_THRUST).ok);
  let starts = 0;
  let hit = false;
  requestBasicAttack(entity, tc.rig, () => {
    assert.ok(hit);
    assert.ok(pw.clickAttack());
    starts++;
  });
  assert.equal(starts, 0);
  for (let i = 0; i < 80; i++) if (frame().includes('hit')) hit = true;
  assert.equal(starts, 1);
});

test('Falling Moon takes over an airborne jump and a second leap redirects it immediately', t => {
  offline(t);
  t.after(() => setPlayerDoor(null));
  const { entity, tc, frame } = fighter(123, SKILLS.LongBlade, 75);
  entity.race = 'Lungaris';
  const land = flatDelivery(entity, tc, [hostile(0, 4)]);
  const motor = tc.door.motor();
  motor.grounded = false;
  tc.cam.feet[1] = 1;
  tc.cam.pos[1] += 1;
  frame();
  assert.ok(requestHotbarAbility(entity, 'weapon.dai-katana.falling-moon').ok);
  const first = motor.landing;
  assert.ok(first);
  frame();
  const fatigue = entity.fatigue;
  motor.swimming = true;
  assert.equal(requestHotbarAbility(entity, 'racial.lungaris.harebound').ok, false);
  assert.equal(entity.fatigue, fatigue);
  assert.equal(motor.landing, first);
  motor.swimming = false;
  const second = requestHotbarAbility(entity, 'racial.lungaris.harebound');
  assert.ok(second.ok && !second.queued);
  assert.notEqual(motor.landing, first);
  assert.ok(abilityCooldown(entity, 'weapon.dai-katana.falling-moon') > 0);
  land();
  let hits = 0;
  for (let i = 0; i < 80; i++) if (frame().includes('hit')) hits++;
  assert.equal(hits, 1);
});

test('a normal offline character can use an earned weapon ability without a preview URL', t => {
  const location = globalThis.location;
  globalThis.location = { search: '' };
  t.after(() => { if (location === undefined) delete globalThis.location; else globalThis.location = location; });
  const { entity, frame } = fighter(120, SKILLS.LongBlade, 25);
  frame();
  assert.ok(requestHotbarAbility(entity, PREVIEW_THRUST).ok);
});
