// City guards: the crime response, after DFU PlayerEntity.SpawnCityGuards and SpawnCityGuard.
// Source license: MIT, Daggerfall Workshop.

import { liveStat } from './statMods.js';
import { effectiveLevel } from './mentorMode.js';
import { applyFoeDamage, FOE_DOOR_GUARD } from '../combat/core/foeDoor.js';
import { lycanthropeAttackVoice, isTransformedLycanthrope } from '../afflictions/lycanthropy.js';
import { playerWeaponHitEntity } from '../world/worldTick.js';
import { setCrimeCommitted } from '../justice/court.js';
import { tallyCrimeGuildRequirements } from '../guilds/crimeGuilds.js';
import { entityIsParalyzed, applyEnemyMotorEffectFlags, concealmentFlags } from '../magic/effects.js';
import { hasMagickaToCast } from './enemyCasting.js';
import { setEnemyAlert } from './encounters.js';
import { CAPSULE_RADIUS, CAPSULE_HEIGHT } from '../player/motor.js';
import { findLowestOuterInteriorDoor, floorLanding } from '../player/enterExit.js';
import { coverDistance } from '../ai/cover.js';
import { blowConnects, blowScaled } from '../ai/foeBlows.js';
import { foeGlint } from '../ai/tactics.js';
import { ENEMY_BASICS } from './enemyBasics.js';
import { copyEffectEntry } from '../saves/save.js';
import { KNIGHT_CITY_WATCH } from './mobileTypes.js';
import { MobileUnit } from './mobileUnit.js';
import { canSeeTarget, withinYaw, isBackFacing, foeFrameDt, CLASSIC_UPDATE_INTERVAL } from './enemyMotor.js';
import { setMidScreenText } from '../ui/midScreenText.js';
import { GuardEnemyAI, EnhancedGuardEnemyAI } from './guardWallClimb.js';
import { createGuardDoorPursuit, guardDoorSpot } from './guardDoorPursuit.js';
import { getPref } from '../ui/uiPrefs.js';
import { spaceFoes, DOORWAY_DEPTH } from './foeSpacing.js';
import { runTargetMachine, isPlayerTarget, isLocalPlayerTarget, PLAYER_TARGET, resetAllyTeamOnPlayerAttack, wireRecipient, bumpAtkCount, staticTeamOf } from './enemyTargets.js';
import { applyDamageToNonPlayer, spawnEnemyLoot, windupDoor, tellCues, landBlowEffect } from '../combat/hostCombat.js';
import { TELL } from '../ai/tells.js';
import { stampWonWeapons } from '../items/lootRarity.js';
import { EnemyAttack } from './enemyAttack.js';
import { makeEnemyEntity } from './enemyEntity.js';
import { ClassFile } from '../formats/classFile.js';
import { inflictPoison } from '../afflictions/poisons.js';
import {
  calculateAttackDamage, meleeHitConnects, MELEE_HIT_YAW_DEG, chooseEnemyWeapon,
  dropWeaponIfTargetImmune,
  enemyWeightClassicUnits, weaponKnockbackSpeed, weaponKnockbackApplies,
  enemyLanguageSkill, calculateEnemyPacification,
} from '../combat/formulas.js';
import {
  backstabChanceOf, tallySwingSkills,
  zeroDamageHitSound,
  enemyMissSound, enemyAttackVoice, enemyPainVoice, playerAttackGrunt,
  tickEnemySound, playEnemyClip, enemySoundOccluded,
  tryLanguagePacification,
} from '../combat/hostCombat.js';
import { billboardSize, mobileBillboardSize } from '../world/rmbFlats.js';
import { enemyControllerHeight, idleSpriteHeight } from './enemyAnchor.js';
import { tallySkill, SKILLS } from './skills.js';
import { WEAPON_REACH } from '../combat/playerWeapon.js';
import { getBool } from '../platform/settings.js';
import { rayPersonDistance } from '../talk/townTalk.js';
import { startDeathFall, holdCorpse } from '../combat/deathFall.js';   // FEEL2: a slain watchman falls over
import { mintCorpseMarker, playBodyFall, playRareDrop, corpseLootTargets, physicalCorpseSources, corpseEntryFor, corpseContents, openCorpseLoot, pileBody, sayEnemyDied, raiseEnemyDeath, corpseEntityName } from './corpseMarker.js';
import { rollCorpseKit } from '../items/foeLootCap.js';
import { liveFoeTargets, liveFoeFor } from '../player/activate.js';
import { corpseName, mobileEntityName, liveEntityName } from '../ui/worldTooltips.js';
import { enemyDisplayName } from './enemyBasics.js';
import { bloodCentre } from '../combat/hitEffects.js';
import { bloodHit, LETHAL_HIT } from '../combat/bloodDecals.js';
import { EnemySoundSource, acuteHearingMultiplier, WatchVoice, ATTRACT_RADIUS, OCCLUDED_VOLUME_SCALE } from './enemySounds.js';
import { placeFoeEnv, entityOccupancy } from '../systems/quest/questFoeHost.js';
import { placeFoeFreely } from '../systems/quest/sceneMount.js';
import { SPAWNER_ARMS } from './encounters.js';
import { popAllowChange, POP_VISIBLE_RANGE } from './townPopulation.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { combatVisualsOn, foeDraw, markConcealedHit } from '../combat/combatVisuals.js';
import { registerFoeDoor } from '../items/artifactEffects.js';
import { foeHitFlash, setBatchHitFlash, setBatchGlint, prefersReducedMotion } from '../combat/hitFlash.js';
import { reportPlayerKill } from '../player/playerKills.js';
import { createHostNpcBodies, npcBodiesOn, WATCH_BODY_TIERS } from './npcBodies.js';
import { isClassFoe, foeActor, foeFx } from './foeBodies.js';
import { applyFoeFallDamage, foeFrameSpeedDivisor } from './foeFall.js';

// PlayerEntity.Crimes (the two this module levies - the enum lives
// whole in systems/court.js).
const CRIME_ASSAULT = 4;
const CRIME_MURDER = 5;

export const GUARD_MOBILE_TYPE = KNIGHT_CITY_WATCH;
export const MAX_ACTIVE_GUARD_SPAWNS = 5;
export const FRIGHTENED_RUN_SECONDS = 5;
export const DEFENDER_LEAVE_LEG_SECONDS = 3;
export const GUARD_NPC_SPAWN_RANGE = 77.5;
export const GUARD_BEHIND_ANGLE = 105.469;
export const GUARD_SEEN_ANGLE = 95;
export const GUARD_FALLBACK_MIN_DIST = SPAWNER_ARMS.cityGuards.minDistance;
export const GUARD_FALLBACK_MAX_DIST = SPAWNER_ARMS.cityGuards.maxDistance;
export const GUARD_PLACE_ATTEMPTS = 12;
// Same value as DUNGEON_EXIT_OFFSET in player/enterExit.js.
export const GUARD_INDOOR_DOOR_OFFSET = CAPSULE_RADIUS + 0.1;

export function createCityGuards({ renderer, collider, fetchBytes, getTexture, uploadRecordFrame, playerEntity, audio, onPlayerHurt, currentMinute, rand = Math.random, say = null,
  hitEffects = null, groundStands = null,
  levelBonus = null,
  guardScale = null,
  wantNpcBodies = npcBodiesOn, makeNpcBodies = null,
  shake = null,
  currentPixelKey = () => null,
  enterExitFlags = () => null,
  playerInside = false,
  makeAreaHostile = null,
  playerWeaponSheathed = () => false,
  raidHere = () => false,
  fightHere = () => false,
  isActionDoor = null,
  oneVoice = () => false,
  windowUp = () => false,
  viewYaw = () => null,
  nav = null }) {
  if (typeof currentMinute !== 'function') throw new Error('createCityGuards needs currentMinute (the classic-minute clock)');
  const guards = [];
  const doorPursuit = createGuardDoorPursuit();
  const voice = new WatchVoice();
  const corpseBatches = [];
  // Spawns still awaiting their texture are not in guards yet, so offsetAll shifts these feet.
  const spawning = [];
  // Walkers a conversion has claimed across its awaits, so no arm turns one twice.
  const claimed = new Set();
  // Crime-response calls run one at a time in call order, so each reads the cap after the last.
  let _turn = null;
  let _turnN = 0;
  let _summonsWaiting = 0;
  // Bumped by clearLive; spawns and corpse markers still awaiting compare it before they land.
  let epoch = 0;
  let _career = null;
  let countdown = 0;
  let countdownLocation = null;
  let _nextGuardId = 0;
  let _lastInView = null;

  async function ensureCareer() {
    if (_career) return _career;
    const cf = new ClassFile();
    cf.load(await fetchBytes('CLASS18.CFG'));
    _career = cf.career;
    return _career;
  }

  const activeCount = () => guards.filter((g) => !g.dead).length;

  function inTurn(run) {
    const gen = epoch;
    const go = () => (gen === epoch ? run(gen) : undefined);
    const done = () => { if (--_turnN === 0) _turn = null; };
    const start = ++_turnN === 1 ? new Promise((resolve) => resolve(go())) : /** @type {Promise<void>} */ (_turn).then(go);
    const out = start.then((v) => { done(); return v; }, (e) => { done(); throw e; });
    _turn = out.then(() => {}, () => {});
    return out;
  }

  async function turnNpc(p, attackerFeet, opts = undefined) {
    const who = p.person ?? p;
    if (claimed.has(who) || p.live?.() === false) return null;
    claimed.add(who);
    try {
      const g = await spawnGuardAt(p.pos, p.fwdYaw, attackerFeet, opts);
      if (!g) return null;
      if (p.person?.living) g.livingFrom = p.person.living;
      p.disable();
      return g;
    } finally {
      claimed.delete(who);
    }
  }

  async function spawnGuardAt(pos, yaw, attackerFeet = null, { level = null, defender = false, threat = null, bearer = false, allowed = null, arrivingEntity = null } = {}) {
    const basics = ENEMY_BASICS[GUARD_MOBILE_TYPE];
    const pending = { feet: [pos[0], pos[1] + 0.1, pos[2]], defender: !!defender, bearer: !!bearer };
    spawning.push(pending);
    const gen = epoch;
    try {
      let entity = arrivingEntity;
      if (!entity) {
        const career = await ensureCareer();
        // A known level is used exactly, so a quickload or a stream never re-rolls the bonus.
        entity = makeEnemyEntity(GUARD_MOBILE_TYPE, basics, career, level ?? effectiveLevel(playerEntity) + (levelBonus?.() ?? 0), Math.random, { exactLevel: level != null });
        { const k = Number(guardScale?.() ?? 1); if (k > 1) { entity.maxHealth = Math.max(1, Math.round((entity.maxHealth || 1) * k)); entity.health = entity.maxHealth; entity.healthMult = (entity.healthMult ?? 1) * k; entity.damageScale = (Number.isFinite(entity.damageScale) && entity.damageScale > 0 ? entity.damageScale : 1) * k; entity.zoneWatch = true; } }
        spawnEnemyLoot(entity, GUARD_MOBILE_TYPE, basics, playerEntity, { rolls: rand });
      }
      const archive = basics.maleTexture;
      const tex = await getTexture(archive);
      if (gen !== epoch || (allowed && !allowed())) return null;
      const idleH = idleSpriteHeight(tex);
      const ai = new (nav && getPref('enhancedAI') ? EnhancedGuardEnemyAI : GuardEnemyAI)(collider, pending.feet, yaw, {
        nav: nav?.chf, navWorld: nav?.world, navGoal: nav?.goal, navSeed: Math.imul(_nextGuardId + 1, 0x9e3779b1) >>> 0,
        canClimbWalls: () => playerEntity.crimeCommitted && !playerEntity.arrested && entity.team !== 'PlayerAlly',
        liveSpeed: () => liveStat(entity, 'speed'),
        seesThroughInvisibility: basics.seesThroughInvisibility ?? false,
        height: enemyControllerHeight(idleH, basics.behaviour ?? 'General'),
        centreOffset: idleH / 2,
        playerInside,
        isActionDoor,
        hasBowAttack: false,
        canCastRangedSpell: () => false,
        hasMagickaToCast: () => hasMagickaToCast(entity), vitals: () => entity,
      });
      // EnemyAI copies the feet it is handed, so pending follows the AI's own array.
      pending.feet = ai.feet;
      if (defender) {
        entity.team = 'PlayerAlly'; entity.mobileTeam = 'PlayerAlly';
        if (threat?.ai) ai.makeEnemyHostileToAttacker(threat, threat.ai.feet, 600);
      } else ai.makeEnemyHostileToAttacker(PLAYER_TARGET, attackerFeet, 600);
      const attack = new EnemyAttack({ liveSpeed: () => liveStat(entity, 'speed'), foe: entity, reflexes: playerEntity.reflexes });
      attack.rangedAttack = false;
      const mobile = new MobileUnit(GUARD_MOBILE_TYPE, basics, (rec) => tex.getFrameCount(rec), Math.random, 'male');
      const batch = renderer.createBillboardBatch(archive, 0, { w: 1, h: 1 }, [[0, 0, 0]]);
      const g = { id: _nextGuardId++, mobile, ai, attack, entity, batch, tex, archive, mobileType: GUARD_MOBILE_TYPE, idleH, dead: false, _swingSeq: 0, _mout: null, defender: !!defender, raidBearer: !!bearer, leaving: false, beset: false,
        seq: null, _atkA: 0, _atkB: '',
        sounds: new EnemySoundSource(GUARD_MOBILE_TYPE, rand),
        hurtFromFoe: (dmg, dir, striker = null) => damageGuard(g, dmg, null, dir ?? null, { fromPlayer: false, striker }) };
      Object.defineProperty(g, 'concealment', { value: () => concealmentFlags(g.entity), enumerable: false });
      registerFoeDoor(entity, (n) => damageGuard(g, n, null, null, { fromPlayer: false }));
      guards.push(g);
      return g;
    } finally {
      // The hand-off is synchronous with `guards.push`, so there is no
      // frame in which the spawn is in neither list.
      const i = spawning.indexOf(pending);
      if (i >= 0) spawning.splice(i, 1);
    }
  }

  function spawnCityGuards(immediate, o) {
    return inTurn((gen) => spawnCityGuardsNow(immediate, o, gen));
  }
  async function spawnCityGuardsNow(immediate, { playerFeet, playerFwd, pool = [], interior = null }, gen) {
    const _ee = enterExitFlags?.();
    // DFU gates the whole member here, so no caller spawns guards underground.
    if (_ee?.isPlayerInsideDungeon) return;
    if (activeCount() > MAX_ACTIVE_GUARD_SPAWNS) return;
    // A street pool spawns nobody while the player is in a shop, tavern, or residence, as in DFU.
    if (!interior?.eligible && _ee && _ee.isPlayerInside
        && (_ee.insideOpenShop || _ee.insideTavern || _ee.insideResidence)) {
      return;
    }
    if (interior?.eligible) {
      const door = findLowestOuterInteriorDoor(interior.doors, interior.origin);
      if (door) {
        const at = [
          door.pos[0] + door.normal[0] * GUARD_INDOOR_DOOR_OFFSET,
          door.pos[1] + door.normal[1] * GUARD_INDOOR_DOOR_OFFSET,
          door.pos[2] + door.normal[2] * GUARD_INDOOR_DOOR_OFFSET,
        ];
        const guardCount = 2 + Math.floor(rand() * 4);
        for (let i = 0; i < guardCount; i++) {
          await spawnGuardAt(indoorWatchSpot(at, door.normal, i, collider), 0, playerFeet ?? null);
          if (gen !== epoch) return;
        }
      }
      return;
    }
    if (immediate) {
      let spawned = 0;
      for (const p of pool) {
        const d = [p.pos[0] - playerFeet[0], p.pos[1] - playerFeet[1], p.pos[2] - playerFeet[2]];
        if (Math.hypot(...d) > GUARD_NPC_SPAWN_RANGE) continue;
        if (p.guard) {
          if (await turnNpc(p, playerFeet ?? null)) spawned++;
        } else if (angleDeg(d, playerFwd) >= GUARD_BEHIND_ANGLE && Math.floor(rand() * 4) === 0) {
          await spawnGuardAt(p.pos, p.fwdYaw, playerFeet ?? null);
          spawned++;
        }
        if (gen !== epoch) return;
      }
      if (spawned === 0) {
        const count = 2 + Math.floor(rand() * 4);
        const env = placeFoeEnv({
          collider,
          // The ray casts from the controller center, as every other placement env does.
          playerFeet: [playerFeet[0], playerFeet[1] + 0.9, playerFeet[2]],
          playerYawRad: Math.atan2(playerFwd?.[0] ?? 0, playerFwd?.[2] ?? 1),
          fovDegrees: (fieldOfView() * 180) / Math.PI,
          rolls: rand,
          isOccupied: entityOccupancy((g) => g.ai?.feet, () => guards.filter((g) => !g.dead), playerFeet),
        });
        for (let i = 0; i < count; i++) {
          let spot = null;
          for (let a = 0; a < GUARD_PLACE_ATTEMPTS && !spot; a++) {
            spot = placeFoeFreely(env, SPAWNER_ARMS.cityGuards);
          }
          if (!spot) continue;
          await spawnGuardAt([spot.x, spot.y, spot.z],
            Math.atan2(playerFeet[0] - spot.x, playerFeet[2] - spot.z), playerFeet ?? null);
          if (gen !== epoch) return;
        }
      }
      return;
    }
    let seen = false, seenByGuard = false;
    for (const p of pool) {
      const toPlayer = [playerFeet[0] - p.pos[0], playerFeet[1] - p.pos[1], playerFeet[2] - p.pos[2]];
      const dist = Math.hypot(...toPlayer);
      if (dist <= GUARD_NPC_SPAWN_RANGE) {
        const fwd = [Math.sin(p.fwdYaw), 0, Math.cos(p.fwdYaw)];
        if (angleDeg(toPlayer, fwd) <= GUARD_SEEN_ANGLE) {
          // line of sight from the NPC's eye to the player's chest
          const eye = [p.pos[0], p.pos[1] + 0.7, p.pos[2]];
          const dir = [toPlayer[0] / (dist || 1), (toPlayer[1] + 0.6) / (dist || 1), toPlayer[2] / (dist || 1)];
          const hit = collider.raycast(eye, dir, dist);
          const clear = (!Number.isFinite(hit) || hit >= dist - 1e-3) && !(coverDistance(collider, eye, dir, dist, true) < dist - 1e-3);
          if (clear) seen = true;
          // A guard in range and facing the crime raises the watch even when the ray hits a wall.
          if (p.guard) seenByGuard = true;
        }
      }
      // DFU quirk on purpose: once a guard NPC sees the crime, every remaining pool NPC converts.
      if (seenByGuard) {
        await turnNpc(p, playerFeet ?? null);
        if (gen !== epoch) return;
      }
    }
    if (!seenByGuard && seen) { countdown = 5 + Math.floor(rand() * 6); countdownLocation = currentPixelKey(); }
  }

  const anyWatchStanding = () => guards.some(watchStands);
  // Like DFU HowManyEnemiesOfType: a watchman counts only while hostile and off the player's team.
  function watchStands(g) {
    return !g.dead && !g.defender && !g.fleeing && g.ai?.isHostile && g.entity?.team !== 'PlayerAlly';
  }

  const watchCanFollow = () => playerEntity.health > 0 && !playerEntity.arrested && !playerEntity.staffHidden
    && (playerEntity.crimeCommitted || isTransformedLycanthrope(playerEntity));
  const pursuesThroughDoor = (g) => watchStands(g) && !g.leaving && !g.puppet && g._ownFrom == null
    && g.ai.giveUpTimer > 0 && (g.ai.target == null || isLocalPlayerTarget(g.ai.target));

  function doorPursuers(seenFeet = null, playerHeight = CAPSULE_HEIGHT) {
    if (!watchCanFollow()) return [];
    return guards.filter((g) => {
      if (!pursuesThroughDoor(g)) return false;
      const a = g.ai;
      return !seenFeet || (!a._blocked && canSeeTarget(collider, a.feet, a.yaw, a.height, seenFeet, playerHeight));
    }).map((g) => ({
      entity: g.entity, ticks: g.ai.giveUpTimer, livingFrom: g.livingFrom,
      stillFollowing: seenFeet ? () => guards.includes(g) && pursuesThroughDoor(g) : null,
      depart: seenFeet ? () => removeGuard(g) : null,
    }));
  }

  function updateDoorPursuit(dt, playerFeet) {
    if (!watchCanFollow()) { doorPursuit.cancel(); return; }
    const ticket = doorPursuit.take(dt);
    if (!ticket) return;
    const live = () => doorPursuit.live(ticket) && watchCanFollow();
    inTurn(async () => {
      for (const row of ticket.guards) {
        if (!live() || activeCount() + spawning.length >= MAX_ACTIVE_GUARD_SPAWNS) break;
        const allowed = () => live() && (row.stillFollowing?.() ?? true);
        if (!allowed()) continue;
        const occupied = [...guards.filter((g) => !g.dead).map((g) => g.ai.feet), ...spawning.map((s) => s.feet), playerFeet];
        const arrival = guardDoorSpot(collider, ticket, occupied);
        if (!arrival) break;
        const g = await spawnGuardAt(arrival.spot, arrival.yaw, ticket.feet, { arrivingEntity: row.entity, allowed });
        if (!g) continue;
        g.ai.giveUpTimer = row.ticks;
        g.livingFrom = row.livingFrom;
        row.depart?.();
      }
    }).catch((e) => console.error('[guards] door pursuit failed:', e)).finally(() => doorPursuit.finish(ticket));
  }

  function frighten(playerFeet, seconds = FRIGHTENED_RUN_SECONDS) {
    countdown = 0;
    let ran = 0;
    for (const g of guards) {
      if (g.dead || g.defender || g.fleeing) continue;
      g.ai.flee(playerFeet, seconds);
      g.fleeing = true;
      ran++;
    }
    return ran;
  }
  // DFU has no range test or cap here: while a hostile watchman is left, every pool guard converts.
  // DFU has no range test or cap here: while any watchman stands, every pool guard NPC converts.
  /** @param pool */
  function makeNpcGuardsIntoEnemies({ pool = [], playerFeet = null } = {}) {
    return inTurn(async (gen) => {
      if (!anyWatchStanding()) return 0;
      let made = 0;
      for (const p of pool) {
        if (!p.guard) continue;
        if (await turnNpc(p, playerFeet ?? null)) made++;
        if (gen !== epoch) break;
      }
      return made;
    });
  }

  function angleDeg(v, fwd) {
    const l = Math.hypot(v[0], v[2]) || 1e-9;
    const f = Math.hypot(fwd[0], fwd[2]) || 1e-9;
    const cos = (v[0] * fwd[0] + v[2] * fwd[2]) / (l * f);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }

  function guardSeesPlayer({ playerFeet, pool = [] }) {
    for (const p of pool) {
      if (!p?.guard) continue;
      const toPlayer = [playerFeet[0] - p.pos[0], playerFeet[1] - p.pos[1], playerFeet[2] - p.pos[2]];
      const dist = Math.hypot(...toPlayer);
      if (dist > GUARD_NPC_SPAWN_RANGE) continue;
      if (angleDeg(toPlayer, [Math.sin(p.fwdYaw), 0, Math.cos(p.fwdYaw)]) > GUARD_SEEN_ANGLE) continue;
      const eye = [p.pos[0], p.pos[1] + 0.7, p.pos[2]];
      const dir = [toPlayer[0] / (dist || 1), (toPlayer[1] + 0.6) / (dist || 1), toPlayer[2] / (dist || 1)];
      const hit = collider.raycast(eye, dir, dist);
      if ((!Number.isFinite(hit) || hit >= dist - 1e-3) && !(coverDistance(collider, eye, dir, dist, true) < dist - 1e-3)) return p;
    }
    return null;
  }

  function summonDefenders(o = {}) {
    let waiting = true;
    _summonsWaiting++;
    const begun = () => { if (waiting) { waiting = false; _summonsWaiting--; } };
    return inTurn((gen) => { begun(); return summonDefendersNow(o, gen); }).then((n) => { begun(); return n ?? 0; }, (e) => { begun(); throw e; });
  }
  async function summonDefendersNow({ playerFeet, playerFwd = [0, 0, 1], pool = [], threats = [] } = {}, gen = epoch) {
    const _ee = enterExitFlags?.();
    if (_ee?.isPlayerInsideDungeon || _ee?.isPlayerInside) return 0;
    const live = threats.filter((t) => t?.ai?.feet && !t.dead);
    if (!playerFeet || !live.length) return 0;
    const room = () => MAX_ACTIVE_GUARD_SPAWNS - activeCount();
    const nearestThreat = (at) => {
      let best = null, bd = Infinity;
      for (const t of live) { const d = Math.hypot(t.ai.feet[0] - at[0], t.ai.feet[2] - at[2]); if (d < bd) { bd = d; best = t; } }
      return best;
    };
    let came = 0;
    for (const g of guards) if (!g.dead && g.leaving) { recallDefender(g, nearestThreat(g.ai.feet)); came++; }
    if (came > 0) return came;
    for (const p of pool) {
      if (!p.guard || room() <= 0) continue;
      if (Math.hypot(p.pos[0] - playerFeet[0], p.pos[1] - playerFeet[1], p.pos[2] - playerFeet[2]) > GUARD_NPC_SPAWN_RANGE) continue;
      const g = await turnNpc(p, null, { defender: true, threat: nearestThreat(p.pos) });
      if (gen !== epoch) return came;
      if (!g) continue;
      came++;
    }
    if (came > 0) return came;
    const count = Math.min(room(), 2 + Math.floor(rand() * 4));
    if (count <= 0) return 0;
    const env = placeFoeEnv({
      collider,
      playerFeet: [playerFeet[0], playerFeet[1] + 0.9, playerFeet[2]],
      playerYawRad: Math.atan2(playerFwd?.[0] ?? 0, playerFwd?.[2] ?? 1),
      fovDegrees: (fieldOfView() * 180) / Math.PI,
      rolls: rand,
      isOccupied: entityOccupancy((g) => g.ai?.feet, () => guards.filter((g) => !g.dead), playerFeet),
    });
    for (let i = 0; i < count; i++) {
      let spot = null;
      for (let a = 0; a < GUARD_PLACE_ATTEMPTS && !spot; a++) spot = placeFoeFreely(env, SPAWNER_ARMS.cityGuards);
      if (!spot) continue;
      const threat = nearestThreat([spot.x, spot.y, spot.z]);
      const yaw = threat ? Math.atan2(threat.ai.feet[0] - spot.x, threat.ai.feet[2] - spot.z) : 0;
      if (await spawnGuardAt([spot.x, spot.y, spot.z], yaw, null, { defender: true, threat })) came++;
      if (gen !== epoch) return came;
    }
    return came;
  }
  async function standDefender({ playerFeet, playerFwd = [0, 0, 1], threats = [], minDistance, maxDistance } = {}) {
    const where = enterExitFlags?.();
    if (!playerFeet || where?.isPlayerInsideDungeon || where?.isPlayerInside) return null;
    const back = guards.find((w) => !w.dead && w.leaving);
    if (back) {
      let near = null, bd = Infinity;
      for (const t of threats) { if (!t?.ai?.feet || t.dead) continue; const d = Math.hypot(t.ai.feet[0] - back.ai.feet[0], t.ai.feet[2] - back.ai.feet[2]); if (d < bd) { bd = d; near = t; } }
      recallDefender(back, near);
      return back;
    }
    const placing = placeFoeEnv({
      collider,
      playerFeet: [playerFeet[0], playerFeet[1] + 0.9, playerFeet[2]],
      playerYawRad: Math.atan2(playerFwd?.[0] ?? 0, playerFwd?.[2] ?? 1),
      fovDegrees: (fieldOfView() * 180) / Math.PI,
      rolls: rand,
      isOccupied: entityOccupancy((w) => w.ai?.feet, () => guards.filter((w) => !w.dead), playerFeet),
    });
    let spot = null;
    for (let a = 0; a < GUARD_PLACE_ATTEMPTS && !spot; a++) spot = placeFoeFreely(placing, { minDistance, maxDistance, lineOfSightCheck: true });
    if (!spot) return null;
    let foe = null, best = Infinity;
    for (const t of threats) {
      if (!t?.ai?.feet || t.dead) continue;
      const d = Math.hypot(t.ai.feet[0] - spot.x, t.ai.feet[2] - spot.z);
      if (d < best) { best = d; foe = t; }
    }
    const face = foe ? foe.ai.feet : playerFeet;
    return spawnGuardAt([spot.x, spot.y, spot.z], Math.atan2(face[0] - spot.x, face[2] - spot.z), null, { defender: true, threat: foe });
  }
  function dismissDefenders() {
    let n = 0;
    for (const g of guards) {
      if (g.dead || !g.defender || g.leaving || g.raidBearer) continue;
      g.leaving = true;
      g.ai.target = null; g.ai.secondaryTarget = null;
      n++;
    }
    return n;
  }
  function recallDefender(g, threat = null) {
    g.leaving = false;
    g.ai.fleeLeft = 0;
    if (threat?.ai) g.ai.makeEnemyHostileToAttacker(threat, threat.ai.feet, 600);
  }
  const defenderCount = () => guards.filter((g) => !g.dead && g.defender && !g.leaving && !g.raidBearer).length + spawning.filter((p) => p.defender && !p.bearer).length + _summonsWaiting;
  function enlistDefender(g, playerFeet) {
    if (g.raidBearer) return;
    g.defender = false;
    g.leaving = false; g.ai.fleeLeft = 0;
    g.entity.team = g.entity.mobileTeam = staticTeamOf(GUARD_MOBILE_TYPE);
    g.ai.isHostile = true;
    g.ai.makeHostileToPlayer(600, playerFeet ?? null);
  }

  function releaseGuardBatch(g) {
    if (!g.batch) return;
    renderer.destroyBillboardBatch(g.batch);
    g.batch = null;
  }

  function handleAttackFromPlayer(g, playerFeet = null) {
    if (!g?.ai) return;
    if (g.defender) {
      if (!playerEntity.crimeCommitted) setCrimeCommitted(playerEntity, CRIME_ASSAULT);
      for (const d of guards) if (!d.dead && d.defender) enlistDefender(d, playerFeet);
    }
    // Read isHostile first: makeEnemyHostileToAttacker below raises this guard's own flag.
    if (!g.ai.isHostile) makeAreaHostile?.();
    g.ai.makeEnemyHostileToAttacker?.(PLAYER_TARGET, playerFeet ?? null);
    resetAllyTeamOnPlayerAttack(g.ai, g.entity, GUARD_MOBILE_TYPE);
  }

  // R2.4 (13 WP-20): the watch's health write is the foe door's (src/combat/core/foeDoor.js, the guard mode: the shield
  // pool and the write, nothing else); the reveal and the hostility a blow raises run as the door's `between`.
  const _foeDoorDeps = { mode: FOE_DOOR_GUARD, between: (g, damage, _whole, { fromPlayer, peer, playerFeet }) => {
    if (damage > 0 && !peer) markConcealedHit(g, _ecvT);
    if (fromPlayer) handleAttackFromPlayer(g, playerFeet);
    return false;
  } };
  function damageGuard(g, damage, playerFeet, knockDir, { fromPlayer = true, bypassShield = false, peer = false, kind = 'melee', weapon = null, round = false, striker = null, wc = null, abilityControl = null } = {}) {
    if (g.dead) return;
    if (fromPlayer && !peer && g.defender && raidHere()) return;
    // Shield absorbs in the door only; the knockback below reads raw damage, so an absorbed blow shoves.
    applyFoeDamage(g, damage, { fromPlayer, bypassShield, kind, peer, weapon, round, striker, playerFeet, knockDir }, _foeDoorDeps);
    if (g.entity.health <= 0) {
      g.dead = true;
      if (fromPlayer && !peer) reportPlayerKill(g.entity, { kind: 'melee' });
      g.corpse = true;
      g._fallUntil = startDeathFall(renderer, g.batch, striker?.ai?.feet ?? (fromPlayer ? playerFeet : null), { ground: (p) => floorLanding(collider, [p[0], p[1] + 0.1, p[2]]) });   // FEEL2: the watchman falls over before his corpse shows
      releaseGuardBatch(g);
      g.killedBy = peer ? 'peer' : fromPlayer ? 'player' : 'other';
      if (isPlayerTarget(g.ai?.target) && g.ai?.detected) setEnemyAlert(playerEntity, false);
      if (!peer) sayEnemyDied(say, GUARD_MOBILE_TYPE);
      // A body felled by a peer, or a defender felled by a monster or fall, is emptied.
      if (peer) g.entity.items = [];
      else if (g.defender && !fromPlayer) g.entity.items = [];
      rollCorpseKit(g.entity, { rolls: rand, luck: liveStat(playerEntity, 'luck') });
      stampWonWeapons(g.entity.items, 1, { rolls: rand });
      raiseEnemyDeath(g.entity, { rolls: rand, luck: liveStat(playerEntity, 'luck') });
      // Only the player's own blow is Murder; a monster or a fall brands nobody.
      if (fromPlayer) {
        setCrimeCommitted(playerEntity, CRIME_MURDER);
        tallyCrimeGuildRequirements(playerEntity, false, 1);
        // A slain watchman makes court.js refuse a surrender; update() clears this with the crime.
        playerEntity.watchSlain = true;
      }
      const _corpsePixel = currentPixelKey();
      const _corpseGen = epoch;
      mintCorpseMarker({
        renderer, getTexture, uploadRecordFrame, collider,
        corpseTexture: ENEMY_BASICS[GUARD_MOBILE_TYPE].corpseTexture,
        feet: g.ai.feet,
        fallbackSize: billboardSize(g.tex, 0),
        stillDead: () => g.dead,
      }).then((c) => {
        if (!c) return;
        // A sweep that ran while the marker loaded leaves this batch with no owner, so destroy it.
        if (_corpseGen !== epoch) { renderer.destroyBillboardBatch(c.batch); return; }
        g.corpseMarker = c;
        holdCorpse(c.batch, g._fallUntil);   // FEEL2: unseen until the body has landed
        // TrackLooseObject's stamp: the streamer's pixel at the death.
        c.pixelKey = g.corpsePixelKey = _corpsePixel;
        corpseBatches.push(c);
        playBodyFall(audio, c.pos);
        playRareDrop(audio, c.pos, g.entity.items);
      }).catch(() => {});
      return;
    }
    const guardWeight = ENEMY_BASICS[GUARD_MOBILE_TYPE]?.weight ?? 0;
    const _tell = (g.ai?._tac?.state !== 'windup' && g.ai?._tac?.state !== 'overreach') ? null : windupDoor(g, damage, {
      kind, weapon, round, peer, striker, from: striker?.ai?.feet ?? playerFeet, wc, fromPlayer, abilityControl,
      claws: fromPlayer && !peer && !weapon && !!playerEntity?.isInBeastForm,
      weight: () => enemyWeightClassicUnits(true, 'male', guardWeight, g.entity?.items),
    }, { audio, hitEffects, shake: fromPlayer && !peer && !striker ? shake : null });
    if (_tell === 'hold') return;
    if (knockDir && weaponKnockbackApplies(g.ai.knockbackSpeed, true, guardWeight)) {
      const w = enemyWeightClassicUnits(true, 'male', guardWeight, g.entity?.items);
      g.ai.knockbackSpeed = weaponKnockbackSpeed(damage, w) * (_tell === 'stagger' ? TELL.STAGGER_KNOCK : 1) * (abilityControl?.shove ?? 1);
      g.ai.knockbackDir = [knockDir[0], knockDir[1], knockDir[2]];
    }
  }

  // A host that hands no `candidates` keeps the watch player-only.
  function _armed(g, senses) {
    if (!senses?.candidates) return senses;
    return {
      ...senses,
      targeting: (ai, pf, cdt) => runTargetMachine(g, senses.candidates(), pf, cdt, {
        playerEntity: senses.playerEntity ?? null,
        playerHeight: senses.playerHeight,
      }),
    };
  }
  const _targetFeet = (g, playerFeet) => {
    const t = g.ai.target;
    if (t == null) return g.ai._armedTargeting ? null : playerFeet;
    return isPlayerTarget(t) ? playerFeet : t.ai.feet;
  };

  let _ecvT = 0;
  const guardBleedView = (g) => ({ feet: g.ai?.feet, health: g.entity?.health, maxHealth: g.entity?.maxHealth, bloodIndex: ENEMY_BASICS[GUARD_MOBILE_TYPE]?.bloodIndex ?? 0, dead: !!g.dead, corpse: !!g.corpse });
  function update(dt, playerFeet, eye, senses = {}) {
    hitEffects?.bleed?.(dt, guards, guardBleedView);
    _ecvT += dt;
    const ecvOn = combatVisualsOn();
    if (playerEntity.crimeCommitted) for (const g of guards) if (!g.dead && g.defender) enlistDefender(g, playerFeet);
    // Keep the transform term: a transformed lycanthrope holds no crime, so the watch would vanish.
    if ((!playerEntity.crimeCommitted || playerEntity.arrested) && !isTransformedLycanthrope(playerEntity)) {
      for (const g of guards) if (!g.dead && !g.defender) { g.dead = true; releaseGuardBatch(g); }
    }
    // anyWatchStanding, not liveness: a pacified or allied watchman does not hold the flag raised.
    if (playerEntity.haveShownSurrenderDialogue && !anyWatchStanding()) {
      playerEntity.haveShownSurrenderDialogue = false;
    }
    if (!playerEntity.crimeCommitted) { playerEntity.chargedCrime = 0; playerEntity.watchSlain = false; }
    updateDoorPursuit(dt, playerFeet);
    {
      const pursuing = guards.filter((g) => !g.dead && !g.defender);
      if (!doorPursuit.active() && pursuing.length && pursuing.every((g) => g.ai.giveUpTimer <= 0)) {
        setCrimeCommitted(playerEntity, 0);
        setMidScreenText('Escaped!');
      } else if (pursuing.length && playerEntity.crimeCommitted && !isTransformedLycanthrope(playerEntity)) {
        const highest = Math.max(...pursuing.map((g) => g.ai.giveUpTimer));
        setMidScreenText(`Wanted: ${Math.round(highest * CLASSIC_UPDATE_INTERVAL)}s`);
      }
    }
    if (countdown > 0) {
      countdown -= dt;
      // The countdown is spent either way; guards arrive only in the location that rang it.
      if (countdown <= 0 && currentPixelKey() === countdownLocation) {
        spawnCityGuards(true, { playerFeet, playerFwd: [0, 0, 1], pool: [] });
      }
    }
    const one = !!oneVoice();
    const calling = [];
    spaceFoes(guards, collider, foeFrameDt(dt));
    for (const g of guards) {
      if (g.dead) continue;
      const _gParalyzed = entityIsParalyzed(g.entity);
      g.beset = false;
      if (g.leaving) {
        const yaw = viewYaw?.();
        const dx = g.ai.feet[0] - playerFeet[0], dz = g.ai.feet[2] - playerFeet[2];
        const dist = Math.hypot(dx, g.ai.feet[1] - playerFeet[1], dz);
        if (Number.isFinite(yaw) ? popAllowChange(dx, dz, yaw, dist) : dist > POP_VISIBLE_RANGE) { g.dead = true; releaseGuardBatch(g); continue; }
        const foe = g.ai.target;
        g.beset = !!foe && !isPlayerTarget(foe) && !foe.dead;
        if (g.beset) g.ai.fleeLeft = 0;
        else if (!(g.ai.fleeLeft > 0)) g.ai.flee(playerFeet, DEFENDER_LEAVE_LEG_SECONDS);
      }
      applyEnemyMotorEffectFlags(g.ai, g.entity);
      if (groundStands && !groundStands(g.ai.feet[0], g.ai.feet[2])) g.ai.holdFrame(); else g.ai.update(foeFrameDt(dt), playerFeet, _armed(g, senses), _gParalyzed);
      if (g.fleeing && !(g.ai.fleeLeft > 0)) { g.dead = true; releaseGuardBatch(g); continue; }
      const _tgt = g.fleeing || (g.leaving && !g.beset) ? null : _targetFeet(g, playerFeet);
      if (isPlayerTarget(g.ai.target) && g.ai.inSight && g.ai.detected) setEnemyAlert(playerEntity, true, currentMinute());
      if (applyFoeFallDamage(g, { audio, hitEffects, damage: damageGuard })) continue;
      tryLanguagePacification(g.ai, g.entity, GUARD_MOBILE_TYPE, playerEntity, {
        sheathed: playerWeaponSheathed(),
        enemyLanguageSkill, calculateEnemyPacification,
        say: say ?? (() => {}),
      });
      g.quietVoice = one;
      if (one) {
        const d = playerFeet ? Math.hypot(playerFeet[0] - g.ai.feet[0], playerFeet[1] - g.ai.feet[1], playerFeet[2] - g.ai.feet[2]) : Infinity;
        if (d < ATTRACT_RADIUS && watchStands(g)) calling.push({ g, dist: d });
      } else {
        tickEnemySound(g.sounds, g.ai.feet, g.fleeing ? null : playerFeet, dt, { audio, collider, hearing: acuteHearingMultiplier(playerEntity) });
      }
      g.mobile.frameSpeedDivisor = foeFrameSpeedDivisor(g.entity);
      if (!_gParalyzed && _tgt) g.attack.update(foeFrameDt(dt), g.ai, _tgt);
      const seq = g.attack.swingSeq;
      const strikeEdge = seq !== g._swingSeq;
      g._swingSeq = seq;
      if (strikeEdge && g.ai._blowHold !== true) playEnemyClip(audio, g.sounds.attack(), g.ai.feet, acuteHearingMultiplier(playerEntity));
      if (strikeEdge) { g._atkA = bumpAtkCount(g._atkA, false); g._atkB = wireRecipient(g.ai.target); }
      g._mout = g.mobile.update(dt, {
        moving: g.ai.moving,
        striking: strikeEdge,
        hurting: g.ai.hurtKnock || g.ai.staggered,
        casting: false,
        rangedStriking: false,
        hold: g.ai._blowHold,
      }, g.ai.yaw, g.ai.feet, eye);
      tellCues(g, audio, acuteHearingMultiplier(playerEntity));
      if (!_gParalyzed && g.mobile.doMeleeDamage && _tgt) {
        g.mobile.doMeleeDamage = false;
        const _foeTarget = g.ai._armedTargeting && g.ai.target && !isPlayerTarget(g.ai.target)
          ? g.ai.target : null;
        if (_foeTarget) {
          const fdx = _tgt[0] - g.ai.feet[0], fdz = _tgt[2] - g.ai.feet[2];
          const fwpn = chooseEnemyWeapon(dropWeaponIfTargetImmune(g.entity.weapon, _foeTarget.entity), ENEMY_BASICS[GUARD_MOBILE_TYPE]);
          const ffwd = [Math.sin(g.ai.yaw), 0, Math.cos(g.ai.yaw)];
          if (meleeHitConnects(g.ai._dist, g.ai.inSight, withinYaw(g.ai.yaw, fdx, fdz, MELEE_HIT_YAW_DEG))) {
            applyDamageToNonPlayer(g, _foeTarget, {
              weapon: fwpn, direction: ffwd, rolls: Math.random,
              calculateAttackDamage,
              dealDamage: (t, d) => t.hurtFromFoe?.(d, ffwd, g),
              audio, hitEffects,
              onInflictPoison: (att, tgt, pt) => inflictPoison(tgt, pt, false, { currentMinute: Math.floor(currentMinute()) }),
              say,
            });
          } else {
            audio?.play3d?.(enemyMissSound(fwpn), [g.ai.feet[0], g.ai.feet[1] + 0.9, g.ai.feet[2]], 1, { maxDistance: 16 });
          }
          const gv = enemyAttackVoice(g);
          if (gv && gv.clip >= 0) audio?.play3d?.(gv.clip, [g.ai.feet[0], g.ai.feet[1] + 0.9, g.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + gv.pitchLift });
          continue;
        }
        const hdx = playerFeet[0] - g.ai.feet[0], hdz = playerFeet[2] - g.ai.feet[2];
        const wpn = chooseEnemyWeapon(g.entity.weapon, ENEMY_BASICS[GUARD_MOBILE_TYPE]);
        const gmid = [g.ai.feet[0], g.ai.feet[1] + 0.9, g.ai.feet[2]];
        if (blowConnects(g.ai, meleeHitConnects(g.ai._dist, g.ai.inSight, withinYaw(g.ai.yaw, hdx, hdz, MELEE_HIT_YAW_DEG)))) {
          tallySkill(playerEntity, SKILLS.Dodging, 1);
          const dmg = blowScaled(g.ai, calculateAttackDamage(g.entity, playerEntity, {
            weapon: wpn,
            onInflictPoison: (att, tgt, pt) => inflictPoison(playerEntity, pt, false, { currentMinute: Math.floor(currentMinute()) }),
            say,
          }));
          const hp0 = playerEntity.health;
          if (dmg > 0) { onPlayerHurt?.(dmg, wpn, { guardLevel: g.entity.level }); flashPlayerDamage(dmg); }
          else audio?.play3d?.(enemyMissSound(wpn), gmid, 1, { maxDistance: 16 });
          landBlowEffect(g, hp0 - playerEntity.health, playerFeet);
        } else {
          audio?.play3d?.(enemyMissSound(wpn), gmid, 1, { maxDistance: 16 });
        }
        const v = enemyAttackVoice(g);
        if (v && v.clip >= 0) audio?.play3d?.(v.clip, gmid, 1, { maxDistance: 16, pitch: 1 + v.pitchLift });
      }
    }
    // Built after every watchman has acted: one killed mid-frame has already freed its batch.
    const out = [];
    const npcLane = wantNpcBodies() ? (_npcLane ??= (makeNpcBodies ? makeNpcBodies() : createHostNpcBodies({ renderer, collider: () => collider, tiers: WATCH_BODY_TIERS }))) : null;
    if (!npcLane && _npcLane) { _npcLane.destroy(); _npcLane = null; }
    _npcStood.length = 0;
    npcLane?.begin();
    _npcOffered = !!npcLane;
    for (const g of guards) {
      if (g.dead) continue;
      const ecv = foeDraw(g, ecvOn, _ecvT);
      if (ecv.kind === 'hidden') continue;
      g.batch.conceal = ecv.kind === 'conceal' ? ecv.visual : null;
      setBatchHitFlash(g.batch, foeHitFlash(g, performance.now() / 1000));
      setBatchGlint(g.batch, foeGlint(g.ai, undefined, prefersReducedMotion()));

      const o = g._mout;
      const rkey = `${o.record}#${o.frame}`;
      if (!renderer.textures.has(`${g.archive}_${rkey}`)) uploadRecordFrame(g.archive, o.record, o.frame);
      const sz = mobileBillboardSize(g.tex, o.record);
      g.batch.record = rkey;
      g.batch.size = { w: o.flip ? -sz.w : sz.w, h: sz.h };
      g.batch.origin = g.ai.feet;
      g.batch.castOnly = false;
      if (npcLane && isClassFoe(g)) { npcLane.stand('watch', foeActor(g, g.id), g.batch.conceal ?? null, g.batch.hitFlash || 0, foeFx(g)); _npcStood.push(g); }
      out.push(g.batch);
    }
    if (one) {
      if (!anyWatchStanding()) voice.end();
      const c = voice.tick(dt, calling, { quiet: !!windowUp() });
      if (c) playEnemyClip(audio, { clip: ENEMY_BASICS[GUARD_MOBILE_TYPE].barkSound, volume: enemySoundOccluded(collider, c.g.ai.feet, playerFeet) ? OCCLUDED_VOLUME_SCALE : 1 }, c.g.ai.feet, acuteHearingMultiplier(playerEntity));
    }
    for (let i = guards.length - 1; i >= 0; i--) if (guards[i].dead && !guards[i].corpse) guards.splice(i, 1);
    for (const c of corpseBatches) c.batch.castOnly = false;
    if (npcLane) for (const g of guards) if (g.dead && g.corpse && isClassFoe(g) && g.ai) { npcLane.stand('watch', foeActor(g, g.id), null, 0, foeFx(g, g.corpseMarker?.batch)); _npcStood.push(g); }
    return [...out, ...corpseBatches.map((c) => c.batch)];
  }

  let _npcLane = null;
  const _npcStood = [];
  let _npcOffered = false;
  /** @param {any} canvas
   * @param {Float32Array} proj
   * @param {Float32Array} view
   * @param {number[]} eye
   * @param {number} dt */
  function drawBodies(canvas, proj, view, eye, dt) {
    const lane = _npcLane;
    if (!lane || !_npcOffered) return;
    _npcOffered = false;
    lane.end(dt, eye);
    for (const g of _npcStood) { const b = g.dead ? g.corpseMarker?.batch : g.batch; if (b) b.castOnly = lane.has('watch', g.id); }
    renderer.beginCharacterSpriteBatch?.();
    try { lane.draw(canvas, { proj, view, eye }); } finally { renderer.flushCharacterSpriteBatch?.(); }
  }
  function drawVeiledBodies() { _npcLane?.drawVeiled(); }

  function playerSpares(g) {
    return !!g?.defender && (getBool('MeleeAttacks', 'MeleeAttackFriendlyProtection') || !!raidHere());
  }

  // Returned, not false, when a swing stops on a spared body; false sends it to the door behind.
  const SWING_SPARED = Object.freeze({ spared: true });
  function playerSparesPerson(person) {
    return !!person && (!!raidHere() || (getBool('MeleeAttacks', 'MeleeAttackFriendlyProtection') && !!fightHere()));
  }

  function resolvePlayerHit(playerWeapon, eye, lookDir, playerFeet, inViewFn, onHitSound, { swing = null } = {}) {
    if (inViewFn) _lastInView = inViewFn;
    const view = inViewFn ?? _lastInView;
    const live = guards.filter((g) => !g.dead && !playerSpares(g));
    if (!live.length) return false;
    const canSee = (g) => {
      const c = [g.ai.feet[0], g.ai.feet[1] + (g.ai.height ?? 1.8) / 2, g.ai.feet[2]];
      const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
      const dist = Math.hypot(dx, dy, dz);
      const l = dist || 1;
      const hit = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
      // DFU applies the camera test before line of sight, so a missing predicate means not in view.
      return { dist, inView: view ? view(c) : false, losClear: !Number.isFinite(hit) || hit >= dist - 1e-3 };
    };
    let any = false;
    if (!swing?.voiced) {
      if (swing) swing.voiced = true;
      const grunt = playerAttackGrunt(playerEntity, false, rand);
      if (grunt && grunt.clip >= 0) audio?.playOneShot?.(grunt.clip, 1, 1 + grunt.pitchLift);
      { const v = lycanthropeAttackVoice(playerEntity, rand); if (v != null) audio?.playOneShot?.(v, 1); }
    }
    for (const { foe, damage } of playerWeapon.resolveHit(live, playerEntity, canSee, rand,
      (g) => backstabChanceOf(playerEntity, isBackFacing(g.ai.yaw, g.ai.feet, eye), g), say,
      (g, pt) => inflictPoison(g.entity, pt, false, { currentMinute: Math.floor(currentMinute()) }))) {
      any = true;
      if (damage > 0) {
        onHitSound?.(foe);
        hitEffects?.showBloodSplash(ENEMY_BASICS[GUARD_MOBILE_TYPE]?.bloodIndex ?? 0,
          bloodCentre(foe.ai.feet, foe.ai.height), null, bloodHit(damage, foe.entity, { fromPlayer: true, weapon: playerWeapon.strikingWeapon, swing: playerWeapon.machine?.state, forward: lookDir }));
        const pain = enemyPainVoice(foe, damage);
        if (pain && pain.clip >= 0) audio?.play3d?.(pain.clip, [foe.ai.feet[0], foe.ai.feet[1] + 0.9, foe.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + pain.pitchLift });
        damageGuard(foe, damage, playerFeet, lookDir, { weapon: playerWeapon.strikingWeapon, abilityControl: playerWeapon.techniqueBlow?.control });
      } else {
        const snd = zeroDamageHitSound({
          weapon: playerWeapon.strikingWeapon, arrowHit: false,
          parrySounds: !!ENEMY_BASICS[GUARD_MOBILE_TYPE]?.parrySounds, roll: rand(),
        });
        if (snd?.at === 'enemy') audio?.play3d?.(snd.sound, foe.ai.feet, 1.1, { maxDistance: 16 });
        else if (snd) audio?.playOneShot?.(snd.sound, 1.1);
        // A connecting zero-damage swing still reaches the damage door, with no knockback.
        damageGuard(foe, 0, playerFeet, null);
      }
      playerWeaponHitEntity(playerEntity, foe.entity, { mobileType: GUARD_MOBILE_TYPE, damage });
    }
    if (any) tallySwingSkills(playerEntity, playerWeapon.weapon, playerWeapon.blowWeight);
    return any;
  }

  async function resolveCivilianHit(playerWeapon, eye, lookDir, playerFeet, pool, { onMurder = () => {}, onHitSound = null, inViewFn = null, swing = null } = {}) {
    let best = null, bestD = Infinity;
    for (const p of pool) {
      const d = rayPersonDistance(eye, lookDir, p.pos);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (!best || bestD > WEAPON_REACH) return false;
    const wall = collider.raycast(eye, lookDir, bestD);
    if (Number.isFinite(wall) && wall < bestD - 1e-3) return false;
    if (guards.some((g) => !g.dead && g.defender && rayPersonDistance(eye, lookDir, g.ai.feet) < bestD)) return SWING_SPARED;
    if (playerSparesPerson(best)) return SWING_SPARED;
    if (!best.guard) {
      hitEffects?.showBloodSplash(0,
        [eye[0] + lookDir[0] * bestD, eye[1] + lookDir[1] * bestD, eye[2] + lookDir[2] * bestD],
        null, LETHAL_HIT);
      best.disable();
      setCrimeCommitted(playerEntity, CRIME_MURDER);
      tallyCrimeGuildRequirements(playerEntity, false, 5);
      onMurder();
      playerWeaponHitEntity(playerEntity, { health: 0 }, { isCivilian: true });
      return { crime: 'murder' };
    }
    setCrimeCommitted(playerEntity, CRIME_ASSAULT);
    await turnNpc(best, playerFeet ?? null);
    const carriedHit = resolvePlayerHit(playerWeapon, eye, lookDir, playerFeet, inViewFn ?? _lastInView, onHitSound, { swing });
    return { crime: 'assault', carriedHit };
  }

  const idOf = (g) => g.id;
  const corpseLens = {
    isCorpse: (g) => !!g.corpse && !!g.entity,
    feetOf: (g) => g.corpseMarker?.pos ?? g.ai?.feet ?? null,
    idOf,
  };
  function lootTargets() {
    return corpseLootTargets(guards, 'guardCorpse', corpseLens);
  }
  const hoverName = (key) => {
    const e = corpseEntryFor(guards, key, 'guardCorpse', corpseLens);
    return e ? { title: corpseName(corpseEntityName(e.mobileType)) } : null;
  };
  const hoverContents = (key) => corpseContents(corpseEntryFor(guards, key, 'guardCorpse', corpseLens));
  function liveTargets() {
    return liveFoeTargets(guards, 'mobileGuard', { idOf });
  }
  const liveHoverName = (key) => {
    const g = liveFoeFor(guards, key, 'mobileGuard', { idOf });
    if (!g) return null;
    const t = mobileEntityName(liveEntityName(g, enemyDisplayName(g.mobileType)), { hostile: !!g.ai?.isHostile });
    return t ? { title: t } : null;
  };
  function takeLoot(key, say2 = () => {}, openWindow = null) {
    const id = Number(key.split(':')[1]);
    return openCorpseLoot(guards.find((g) => g.id === id), { playerEntity, say: say2, openWindow });
  }

  function collectPixel(pixelKey) {
    for (let i = corpseBatches.length - 1; i >= 0; i--) {
      if (corpseBatches[i].pixelKey !== pixelKey) continue;
      renderer.destroyBillboardBatch(corpseBatches[i].batch);
      corpseBatches.splice(i, 1);
    }
    for (const g of guards) {
      if (!g.corpse || g.corpsePixelKey !== pixelKey) continue;
      g.corpse = false;
      g.corpseMarker = null;
    }
  }

  function clearLive() {
    // The epoch turns first, so work still awaiting resolves into a world it was not posted to.
    epoch++;
    doorPursuit.cancel();
    for (const g of guards) releaseGuardBatch(g);
    for (const c of corpseBatches) renderer.destroyBillboardBatch(c.batch);
    corpseBatches.length = 0;
    guards.length = 0;
    _npcLane?.destroy(); _npcLane = null;
  }

  function offsetAll(offset) {
    const [dx, dy, dz] = offset;
    doorPursuit.offset(offset);
    for (const g of guards) g.ai.offsetOrigin(offset);
    // Corpse batches bake their centers into a static buffer, so they are rebuilt below.
    for (const s of spawning) { s.feet[0] += dx; s.feet[1] += dy; s.feet[2] += dz; }
    for (const c of corpseBatches) {
      c.pos[0] += dx; c.pos[1] += dy; c.pos[2] += dz;
      renderer.destroyBillboardBatch(c.batch);
      c.batch = renderer.createBillboardBatch(c.archive, c.record, c.size, [c.pos]);
      c.batch.frame = 0;
    }
    _npcLane?.offsetAll(offset);
  }

  function groundMoved(x0, z0, x1, z1, dy) {
    for (const c of corpseBatches) {
      if (!(c.pos[0] >= x0 && c.pos[0] < x1 && c.pos[2] >= z0 && c.pos[2] < z1)) continue;
      const d = dy(c.pos[0], c.pos[2]);
      if (!d) continue;
      c.pos[1] += d;
      renderer.destroyBillboardBatch(c.batch);
      c.batch = renderer.createBillboardBatch(c.archive, c.record, c.size, [c.pos]);
      c.batch.frame = 0;
    }
  }

  // Defenders and frightened watchmen are not saved; the town watch raises defenders after a load.
  function snapshotWorld(toNative) {
    return guards.filter((g) => !g.dead && !g.defender && !g.fleeing).map((g) => {
      const wc = toNative(g.ai.feet);
      return {
        nativeX: wc.x, nativeZ: wc.z, y: g.ai.feet[1], yaw: g.ai.yaw,
        health: g.entity.health, maxHealth: g.entity.maxHealth, level: g.entity.level,
        magicka: g.entity.magicka ?? 0, fatigue: g.entity.fatigue ?? 0,
        items: (g.entity.items ?? []).map((it) => ({ ...it })),
        activeEffects: (g.entity.activeEffects ?? []).map(copyEffectEntry),
        hostile: g.ai.isHostile !== false,
        ...(typeof g.livingFrom?.id === 'string' ? { living: g.livingFrom.id } : {}),
      };
    });
  }
  function restoreWorld(saved, fromNative, yOffset = 0) {
    for (const sg of saved ?? []) {
      const [lx, lz] = fromNative(sg.nativeX, sg.nativeZ);
      spawnGuardAt([lx, sg.y + yOffset, lz], sg.yaw ?? 0, null, { level: Number.isFinite(sg.level) ? sg.level : null }).then((g) => {
        if (!g) return;
        g.entity.maxHealth = sg.maxHealth ?? g.entity.maxHealth;
        g.entity.health = Math.min(sg.health ?? g.entity.health, g.entity.maxHealth);
        if (sg.magicka != null) g.entity.magicka = sg.magicka;
        if (sg.fatigue != null) g.entity.fatigue = sg.fatigue;
        if (sg.items) g.entity.items = sg.items.map((it) => ({ ...it }));
        if (sg.activeEffects) g.entity.activeEffects = sg.activeEffects.map((a) => ({ ...a }));
        // spawnGuardAt seeds the crime pursuit (makeEnemyHostileToAttacker);
        // a restored PEACEFUL guard stands down.
        if (sg.hostile === false) g.ai.isHostile = false;
        if (typeof sg.living === 'string') g.livingFrom = { id: sg.living, res: null, town: null };
      }).catch((e) => console.error('[guards] restore failed:', e?.message ?? e));
    }
  }
  // Removal sets no corpse flag: the guard is destroyed, not killed, so it leaves no body or loot.
  function removeGuard(g) {
    if (!g || g.dead) return;
    releaseGuardBatch(g);
    g.dead = true;
  }
  return { guards, spawnCityGuards, makeNpcGuardsIntoEnemies, anyWatchStanding, frighten, guardSeesPlayer, update, offsetAll, groundMoved, collectPixel, clearLive, resolvePlayerHit, resolveCivilianHit, drawBodies, drawVeiledBodies, playerSpares, playerSparesPerson, activeCount, summonDefenders, standDefender, dismissDefenders, defenderCount, lootTargets, hoverName, hoverContents, liveTargets, liveHoverName, takeLoot, pileBody: (key) => pileBody(corpseEntryFor(guards, key, 'guardCorpse', corpseLens)), physicalCorpses: () => physicalCorpseSources(guards, 'guardCorpse', corpseLens), snapshotWorld, restoreWorld, removeGuard, handleAttackFromPlayer,
    doorPursuers, followThroughDoor: doorPursuit.arm, cancelDoorPursuit: doorPursuit.cancel,
    spawnCityGuard: (pos, yaw, attackerFeet = null) => spawnGuardAt([...pos], yaw, attackerFeet),
    standBearer: (pos, yaw = 0) => spawnGuardAt([...pos], yaw, null, { defender: true, bearer: true }),
    hurtGuard: (g, dmg, playerFeet, knockDir = null, opts = undefined) => damageGuard(g, dmg, playerFeet, knockDir, opts),
    _damage: (i, dmg, opts) => { const g = guards[i]; if (g && !g.dead) damageGuard(g, dmg, [0, 0, 0], null, opts); },
    _debug: () => guards.map((g) => ({ dead: g.dead, hp: g.entity.health, pos: g.ai.feet.map((v) => +v.toFixed(1)), detected: g.ai.detected, state: g.attack.machine.state, moving: g.ai.moving, dist: +(g.ai._dist ?? -1).toFixed(1), giveUp: g.ai.giveUpTimer })) };
}

export const GUARD_INDOOR_INSET = DOORWAY_DEPTH + 0.6;
export const GUARD_INDOOR_LANE = 0.9;
export function indoorWatchSpot(at, normal, i, collider = null) {
  const nl = Math.hypot(normal[0], normal[2]) || 1;
  const nx = normal[0] / nl, nz = normal[2] / nl;
  const lane = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * GUARD_INDOOR_LANE;
  const inset = GUARD_INDOOR_INSET - GUARD_INDOOR_DOOR_OFFSET;
  const spot = [...at];
  // `at` is the door's center, over the sill: drop to the floor first or the step-down refuses.
  if (collider?.raycast) {
    const down = collider.raycast([spot[0], spot[1] + 0.1, spot[2]], [0, -1, 0], 3.5);
    if (Number.isFinite(down)) spot[1] = spot[1] + 0.1 - down;
  }
  const legs = [[nx * inset, nz * inset], [-nz * lane, nx * lane]];
  for (const [dx, dz] of legs) {
    if (!(Math.hypot(dx, dz) > 1e-6)) continue;
    if (!collider?.move) { spot[0] += dx; spot[2] += dz; continue; }
    const was = [...spot];
    const r = collider.move(spot, dx, 0, dz, CAPSULE_HEIGHT, true);
    if (r && r.grounded === false) { spot[0] = was[0]; spot[1] = was[1]; spot[2] = was[2]; }
  }
  return spot;
}
