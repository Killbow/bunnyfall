import { mechCm, peerMechs } from '../net/mine/mineMech.js';
import { subdueFoe } from '../scenes/vampire/thrallCapture.js';
import { MOBILE_TYPES } from './mobileTypes.js';
import { WERERAT } from './wererat.js';
import { callWereratRats } from './wereratSummon.js';
import { cromwarkProfile, cromwarkSpecies, makeCromwarkEntity, cromwarkTitanheart, CROMWARK_TITAN_SIZE, CROMWARK_TITAN_GLOW } from '../world/wild/cromwarkRoster.js';
import { cromwarkBlightEliteChance, cromwarkBlightLoot } from '../world/wild/cromwarkBlight.js';
import { CROMWARK_WARDKEEPER, CROMWARK_WARD_HP, CROMWARK_WARD_GLOW, CROMWARK_WARDED_GLOW, cromwarkWardSource } from '../world/wild/cromwarkWards.js';
import { createCromwarkCombat } from '../world/wild/cromwarkCombat.js';
import { applyMotion } from '../bestiary/motion.js';
import { cromwarkPeace } from '../world/wild/cromwark.js';
import { blightFoeTint, CROMWARK_FOE_TINT } from '../world/wild/cromwark.js';
import { ENEMY_BASICS, enemyEntityType, isClassEnemyId } from './enemyBasics.js';
import { setupFoeLook } from './foeLook.js';
import { KNIGHT_CITY_WATCH } from './mobileTypes.js';
import { foeTitle } from './foeTitle.js';
import { traitWireKey, attuneField, traitsAuthority, hitDefenseFields, hitDefenseOf, peerSwingSeen, peerProcClaim, wardShownBefore } from './foeTraitsHost.js';
import { readAttuneWire } from '../combat/balance/spellArmor.js';
import { applyFoeDamage, FOE_DOOR_EXTERIOR, BLOW_TO_OWNER } from '../combat/core/foeDoor.js';
import { ownerParryHold } from '../combat/parryRelay.js';
import { answerPeerBlow, landBlowAnswer } from '../net/blowAnswer.js';
import { bossStrikeAt, traitShareOf, eliteTraits, giveBossTraits, bossTraitsOf, bossTraitsOfMask, bossTraitMask, markBossWrath, bossWardShare, hasWard, tickBossClock, bossClockS, bossTraitsTick, bossWardBrokeLine, bossWrathLine } from './bossTraits.js';
import { wildEncounterLevel, questFoeLevel } from './wildLevel.js';
import { markFoeStruck } from '../ui/hudFoeTarget.js';
import { playerBlowCameToNothing } from './playerEntity.js';
import { showFoeWord } from '../ui/spellFeedbackIndicators.js';
import { lycanthropeAttackVoice } from '../afflictions/lycanthropy.js';
import { copyEffectEntry } from '../saves/save.js';
import { EnemyAI, isBackFacing, withinYaw, MELEE_DISTANCE, foeFrameDt } from './enemyMotor.js';
import { EnhancedEnemyAI } from '../ai/enhancedMotor.js';
import { scenePass } from '../travel/passSteer.js';
import { getPref } from '../ui/uiPrefs.js';
import { spaceFoes, freeLodgedFeet } from './foeSpacing.js';
import { blowConnects, blowScaled } from '../ai/foeBlows.js';
import { foeGlint, tacticsNow, beginRoar } from '../ai/tactics.js';
import { feudRevealWeak, feudWeakBlow } from '../revenants/feudLedger.js';
import { lastStandGlint, lastStandSize, pyreSpell, bandMembers, bandName, bandWord, BAND_SCATTER_S, BAND_SPACING, RALLY_KIN, ROUT, feudWire, feudFromWire, puppetBandName, puppetRevenantBlows, SIG } from '../revenants/revenantFeud.js';
import { runTargetMachine, boutGate, isPlayerTarget, isLocalPlayerTarget, isPeerTarget, resetAllyTeamOnPlayerAttack, PLAYER_TARGET, PEER_CAST_TARGET, targetAimPoint, enemyArrowOrigin, enemyTransformPoint, arrowAimDirection, wireRecipient, bumpAtkCount, staticTeamOf } from './enemyTargets.js';
import { CAPSULE_HEIGHT } from '../player/motor.js';
import { SOUND, hitSoundFor, ENEMY_HIT_VOLUME } from '../audio/soundClips.js';
import { EnemyCaster, castEnemySpell, hasMagickaToCast, MIN_RANGED_DISTANCE, MAX_RANGED_DISTANCE } from './enemyCasting.js';
import { assignEnemySpells, SPELL_CAST_SOUND } from './enemySpells.js';
import { revenantArtFrame } from '../revenants/revenantArts.js';
import { applySpell, isSoulTrapEffect, maxFatigue, entityIsParalyzed, applyEnemyMotorEffectFlags, concealmentFlags, concealFlagsOfBits } from '../magic/effects.js';
import { calculateCastCost } from '../magic/spellcost.js';
import { silenceBlocksCast, attemptSoulTrap, SOUL_TRAP_TEXT, fillEmptyTrap, peerSoulTrapOf } from '../magic/mysticism.js';
import { isAzurasStarEquipped, registerFoeDoor } from '../items/artifactEffects.js';
import { EnemyAttack } from './enemyAttack.js';
import { makeEnemyEntity, loadEnemyCareer, KNIGHT_CITYWATCH_ID, applyProgressionScaling } from './enemyEntity.js';
import { foeShare, progressionScaling, placeVeteran, wildernessThreat } from './skillSoftcap.js';
import { isNight } from '../world/worldClock.js';
import { MobileUnit, MOBILE_DAEDRA_SEDUCER, SeducerTransformBehaviour } from './mobileUnit.js';
import { allyExtraTargets } from '../combat/allyExtraTargets.js';
import { spawnEnemyLoot, hasBowAttack, backstabChanceOf, zeroDamageHitSound, enemyMissSound, enemyAttackVoice, enemyPainVoice, playerAttackGrunt, tickEnemySound, playEnemyClip, tryLanguagePacification, applyDamageToNonPlayer, windupDoor, tellCues, takeAimedShot, aimedDirection, aimedArrowMeta, landBlowEffect } from '../combat/hostCombat.js';
import { wildLootAfter } from '../combat/hostCombat.js';
import { TELL } from '../ai/tells.js';
import { validLootList } from '../items/loot.js';
import { foeHandoverFrames } from '../world/foeHandover.js';
import { peerHanded } from '../net/peerWord.js';
import { createBodyLoot } from '../items/bodyLootHost.js';
import { TAKE_WINDOW_MS } from '../net/bodyLoot.js';
import { calculateAttackDamage, meleeHitConnects, MELEE_HIT_YAW_DEG, chooseEnemyWeapon, dropWeaponIfTargetImmune, enemyWeightClassicUnits, techniqueKnockbackSpeed, weaponKnockbackApplies, enemyLanguageSkill, calculateEnemyPacification } from '../combat/formulas.js';
import { tallySkill, SKILLS } from './skills.js';
import { liveStat } from './statMods.js';
import { billboardSize, mobileBillboardSize } from '../world/rmbFlats.js';
import { sifritBodyScale, sifritSpeed } from '../systems/sifrit/sifritLaw.js';
import { enemyControllerHeight, idleSpriteHeight, spriteOriginY } from './enemyAnchor.js';
import { alignControllerToGround } from '../world/groundAlign.js';
import { rand } from '../formats/dfRandom.js';
import { setEnemyAlert } from './encounters.js';
import { inflictPoison } from '../afflictions/poisons.js';
import { onMonsterHit } from '../afflictions/diseases.js';
import { MINUTES_PER_DAY, playerWeaponHitEntity, playerWeaponKillReported, worldMinutes } from '../world/worldTick.js';
import { FOES_MS } from '../net/online.js';
import { applyChampion, rollStreetChampion, championIndex, championName, properName, championFactors } from './champions.js';
import { wildHere, wildRing, wildZoneKind, applyWildFoe, wildLootOpts, wildGiantSize, WILD_GIANT, WILD_GIANT_HEALTH_MULT, WILD_GIANT_DAMAGE_MULT } from '../world/wildZone.js';
import { WILD_GIANT_CULL_M } from '../world/wildGiants.js';
import { lootCrown } from '../items/lootLines.js';
import { allySpellHit } from '../magic/allySpellHit.js';
import { validFoeRecord, LIVING_ID_RE, REVENANT_NAME_MAX, CELL_PUPPETS_MAX, CELL_WATCH_PUPPETS_MAX, CELL_FRAME_RECORDS_MAX, FOE_SEQ_MAX, POSE_BOUND, POSE_Y_BOUND, tokenGate, FOE_HEALTH_MAX, hitPoisonOf, hitSpellOf, hitSpellFields, HIT_ARROWS_MAX, hitClassField, hitClassOf, wallMsForClassicMinutes } from '../net/wire.js';
import { blowWire, blowWireKey, applyBlowRecord, puppetBlowTurn, puppetGapLanded, blowClassOf } from '../ai/puppetBlows.js';
const NO_PUPPET_BLOW = Object.freeze({ hold: false, staggered: false });
import { CORPSE_ACTIVATION_DISTANCE, liveFoeTargets, liveFoeFor } from '../player/activate.js';
import { WEAPON_REACH } from '../combat/playerWeapon.js';
import { createWeapon, bowDamageArrow } from '../combat/enemyEquipment.js';
import { startDeathFall, holdCorpse, deathFallBatches } from '../combat/deathFall.js';   // FEEL2: a slain foe falls over
import { mintCorpseMarker, corpseTextureOf, tickCorpseMarkers, playBodyFall, playRareDrop, corpseLootTargets, physicalCorpseSources, corpseEntryFor, corpseContents, openCorpseLoot, pileBody, sayEnemyDied, raiseEnemyDeath, corpseEntityName } from './corpseMarker.js';
import { createStreetCorpsePrefabs } from './corpsePrefabHost.js';
import { rollCorpseKit, savedSummon, restoredSummon, markSummoned } from '../items/foeLootCap.js';
import { floorLanding } from '../player/enterExit.js';
import { renownFoeStruck, renownFoeDied } from '../net/renownTracker.js';
import { reportPlayerKill } from '../player/playerKills.js';
import { partyFoeHits, partyFoeHeals, foeFighters } from '../party/partyScale.js';
import { stampWonWeapons, lootRarityOn } from '../items/lootRarity.js';
import { corpseName, mobileEntityName, liveEntityName } from '../ui/worldTooltips.js'; import { questFoeSubs } from '../systems/quest/questFoeLine.js';
import { enemyDisplayName } from './enemyBasics.js';
import { bloodCentre } from '../combat/hitEffects.js';
import { bloodHit } from '../combat/bloodDecals.js';
import { addItem } from '../items/inventory.js';
import { EnemySoundSource, acuteHearingMultiplier } from './enemySounds.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { puppetLead } from './puppetLead.js';
import { appliedOwnerTm } from '../net/ownerClock.js';
import { bindQuestFoeHost, isPrivateQuestFoe, placeFoeEnv, entityOccupancy } from '../systems/quest/questFoeHost.js';
import { placeFoeFreely } from '../systems/quest/sceneMount.js';
import { validSites, validSiteTags, isRiteSite, isStarSite, WOD_CAMP_PUPPETS_MAX, WOD_STAR_PUPPETS_MAX, WOD_SITES_MAX, WOD_AGE_MAX } from '../world/wodShared.js';
import { validRaidTags, validAlliedIds, validStaffBossTags, staffBossTagOf, staffBossTagIsMid, RAID_PUPPETS_MAX } from '../world/raidShared.js';
import { isShipmate, sparedBySwing } from '../combat/friendlyFire.js';
import { campTagsOf, validCampTags } from '../world/campShared.js';
import { CAMP_SIGHT_RADIUS, CAMP_ALERT_RADIUS, PACK_ALERT_RADIUS } from './campEncounters.js';
import { combatVisualsOn, foeDraw, markConcealedHit } from '../combat/combatVisuals.js';
import { foeHitFlash, setBatchHitFlash, puppetHurtStep, setBatchGlint, prefersReducedMotion } from '../combat/hitFlash.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { revenantRoutable, revenantRouted, revenantRoutedEvent, revenantFleeStep, revenantUnbrokenEvent, revenantFlinch, revenantSignatureEvent, revenantFleeHealth, revenantDeed, revenantSlain, applyRevenant, grantRevenantLoot, revenantById, revenantSay, revenantTauntEvent, revenantFleeEvent, revenantCorneredEvent, revenantEscapeEvent, revenantSlainEvent, REVENANT_TAUNT_DISTANCE, revenantStale } from '../revenants/revenant.js';
import { revenantMayYield, beginYield, yieldStep, slipEvent, kneelPose, beginExecution, executionStep, finishExecution, beginSpare, spareDone, fateDissolve, fateModel, dropFateHeld, revenantWillHolds, beginTearAway, revenantLastStandDue, beginLastStand, roarStep, ownersWholeKill } from '../revenants/revenantFate.js';
import { setBatchDissolve } from '../render/dissolve.js';
import { createPortalSet } from '../travel/portalFx.js';
import { QUARRY_BLOW } from '../systems/livingWorld/quarry.js';
import { createHostNpcBodies, npcBodiesOn } from './npcBodies.js';
import { isBodyFoe, foeActor, foeFx, foeWireLook, applyWireLook, kitWire } from './foeBodies.js';
import { raidLeaderNameOf } from '../worldEvents/raidKinds.js';
import { huntMarkSeen } from '../systems/hunt/namedMark.js';
import { staffBossNameOf } from '../worldEvents/staffEvents.js';
import { SIFRIT_ID, sifritImmuneToKill } from '../systems/sifrit/sifritLaw.js';
import { makeSifrit } from '../systems/sifrit/sifritFight.js';
import { elitesAllowed, promoteEliteFoe, promoteRaidLeader, rollOverworldElite, grantEliteLoot, eliteLoot, eliteGlow, setBatchEliteGlow, eliteSize, isEliteCorpse, markEliteCorpseBatch, isStaffBoss, promoteStaffBoss } from './eliteFoes.js';
import { peerCastOf } from './castCap.js';
import { createPeerBlowJudge, peerSpellLevel, blowSeqNow } from '../net/peerBlowLaw.js';   // R5.1 (13 WP-30): the owner's judge of a peer's blow, the blow sequence on mine
import { grantKindOf, grantElite } from '../net/grantLaw.js';
import { applyFoeFallDamage, foeFrameSpeedDivisor } from './foeFall.js';

// The port's allocation-owner guards (classic self-limits through the
// 144-minute cadence; these keep a long session bounded).
export const PEER_HIT_DMG_MAX = 10000;
export const MAX_ACTIVE_ENCOUNTER_FOES = 8;
export const WILD_PACK_MULT = 4;
export const encounterCap = () => (wildHere() && !cromwarkPeace(wildZoneKind()) ? MAX_ACTIVE_ENCOUNTER_FOES * WILD_PACK_MULT : wildHere() && cromwarkPeace(wildZoneKind()) ? 25 : MAX_ACTIVE_ENCOUNTER_FOES);
export const DEEP_PUPPETS_MAX = 32;
const validDeepIds = (dz) => new Set(Array.isArray(dz) ? dz.slice(0, CELL_FRAME_RECORDS_MAX).filter((i) => Number.isInteger(i) && i >= 0 && i <= FOE_SEQ_MAX) : []);
export const QUEST_PUPPETS_MAX = 24;
// A reader-side allowance for one owner's plain encounter enemies; the relay never reads it.
export const ENCOUNTER_PUPPETS_MAX = Math.max(32, CELL_PUPPETS_MAX);
// Caps every enemy of one owner a reader holds, across all allowances and taken-over ones.
export const PEER_PUPPETS_TOTAL_MAX = CELL_FRAME_RECORDS_MAX;
// Past this cap and the revenant and champion caps below, a record's flag is ignored.
export const PEER_ELITE_PUPPETS_MAX = 8;
export const PEER_REVENANT_PUPPETS_MAX = 9;
export const PEER_CHAMPION_PUPPETS_MAX = PEER_ELITE_PUPPETS_MAX + PEER_REVENANT_PUPPETS_MAX;
const QUEST_WORD_RE = /^[A-Za-z0-9_.$-]{1,64}$/;
export function validQuestTags(qf) {
  const m = new Map();
  if (!Array.isArray(qf)) return m;
  for (const e of qf.slice(0, CELL_FRAME_RECORDS_MAX)) {
    if (!Array.isArray(e) || (e.length !== 3 && e.length !== 4)) continue;
    const [i, q, sym, fl = 0] = e;
    if (!Number.isInteger(fl) || fl < 0 || fl > 7) continue;
    if (Number.isInteger(i) && i >= 0 && i <= FOE_SEQ_MAX && typeof q === 'string' && QUEST_WORD_RE.test(q) && typeof sym === 'string' && QUEST_WORD_RE.test(sym)) m.set(i, { q, s: sym, ...(fl & 1 && !(fl & 4) ? { mk: 1 } : {}), ...(fl & 2 ? { tc: 1 } : {}), ...(fl & 4 ? { pv: 1 } : {}) });
  }
  return m;
}
export const validLooseSeqs = (lf) => validDeepIds(lf);
export const COMPANION_NAME_MAX = 40;
export function companionNames(cp, cn) {
  const out = new Map();
  if (!Array.isArray(cp) || !Array.isArray(cn)) return out;
  for (let k = 0; k < cp.length && k < cn.length; k++) {
    const i = cp[k], n = cn[k];
    if (!Number.isInteger(i) || typeof n !== 'string') continue;
    const name = n.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, COMPANION_NAME_MAX);
    if (name) out.set(i, name);
  }
  return out;
}
// Only an untouched copy yields, to a touched one or else to the lower id, so every member agrees.
export const questMarkerYields = ({ mineTouched, theirsTouched, myId, theirId }) => !mineTouched && myId != null && theirId != null && (!!theirsTouched || String(theirId) < String(myId));
const PUPPET_EASE_S = 0.2;
const PUPPET_SNAP = 3;
const PUPPET_STILL = 0.02;
const GENDER_BIT = ['male', 'female'];
// Each owner's blows at the player are budgeted at this rate, and a puppet that leapt lands none.
const PUPPET_BLOWS_PER_S = 6;
const SLAIN_WINDOW_MS = TAKE_WINDOW_MS;
const PUPPET_LEAP = 3;
const PUPPET_LEAP_SLACK = 2;
const CORPSE_TAKE_RANGE = CORPSE_ACTIVATION_DISTANCE + PUPPET_LEAP_SLACK;
export const ENCOUNTER_CULL_DISTANCE = 120;
export const CAMP_CULL_DISTANCE = 200;
export const siteFoeSpawn = (f) => (f?.site ? { site: f.site, placed: true, transient: !!f.transient } : {});
const SITE_FOE_KEYS = Object.freeze(['campId', 'campKind', 'campAlertRadius', 'riteRole', 'riteCareer', 'wardRole']);
export function carrySiteFoe(from, to) {
  if (!from?.site || !to) return;
  for (const k of SITE_FOE_KEYS) if (from[k] !== undefined) to[k] = from[k];
  if (to.entity && from.entity?.campId !== undefined) to.entity.campId = from.entity.campId;
}

export function createExteriorFoes({ renderer, collider, fetchBytes, getTexture, uploadRecordFrame,
  playerEntity, audio, onPlayerHurt, onCromwarkImpact = null, cromwarkBlight = () => 0, currentMinute, say = null, rolls = Math.random,
  wantNpcBodies = npcBodiesOn, makeNpcBodies = null,
  // Night in the wilds follows the sky minute; currentMinute belongs to the character.
  skyMinute = null,
  inLocation = () => true,
  playerSinks = null,
  regionIndex = () => -1,
  onArrow = null,
  spellsByIndex = null,
  hitEffects = null,
  playerWeaponSheathed = () => false,
  currentPixelKey = () => null,
  makeAreaHostile = null,
  playerInside = false,
  isActionDoor = null,
  waterLevelY = null, groundStands = null,
  magicHooks = null,
  fates = false, dropLoot = null, shake = null,
  // True where the living watch owns the voice, so a watchman streamed from a peer stays silent.
  oneVoice = () => false,
  nav = null }) {
  const foes = [];
  const cromCombat = createCromwarkCombat({ collider, renderer, getTexture, uploadRecordFrame, impact: onCromwarkImpact,
    clock: () => performance.now() / 1000,
    hurt: (share, f) => {
      if (f.puppet && !blowAllowed(f)) return false;
      const hp = playerEntity.health;
      const dmg = Math.max(1, Math.min(32, Math.ceil((playerEntity.maxHealth || 100) * share)));
      onPlayerHurt?.(dmg, null); flashPlayerDamage(dmg);
      return playerEntity.health < hp;
    },
  });
  const corpseBatches = [];
  // Feet of spawns still loading, so offsetAll can shift them and the cap can count them.
  const spawning = [];
  const portals = createPortalSet({ renderer, audio });
  let _eye = null;
  // Bumped by destroy. A spawn or corpse mint that finishes late compares it and drops itself.
  let epoch = 0;
  let _nextSeq = 1, _nextUid = 1;
  let _net = null;
  let _onSites = null;
  let _sprungOf = null;
  const _lostSites = new Set();
  let _onCamps = null;
  let _onHcc = null;
  let _onHccClear = null;
  let _onRide = null;
  let _puppetSeatDraw = null;
  let _onRaids = null;
  let _onCsa = null;
  let _onCsaClear = null;
  let _onBands = null;
  let _onSeaRaiders = null;
  let _onCsaAboard = null;
  let _onCsaAboardClear = null;
  let _onNaval = null;
  let _onNavalClear = null;
  let _onDuel = null;
  let _onDuelClear = null;
  let _onPortals = null;
  let _onBazaarPortal = null;
  let _onEgArch = null;
  let _foesSeq = 0;
  // An owner's record ends with its presence, so a reload that restarts numbering is heard.
  const _owners = new Map();
  let _ownerGen = 0;
  const _pupPending = new Map();
  const _adopted = new Map();
  const _pupKept = new Map();
  let _fullNext = false;
  const _pupIndex = new Map();
  const _peerCands = new Map();
  let _peerFrame = 0, _peerRead = -1;

  const activeCount = () => foes.filter((f) => !f.dead && !f.puppet && !f.placed && f.companion == null).length;

  async function spawnFoe(mobileType, pos, { gender: forcedGender = null, yaw = null, questBehaviour = null, allied = false, feetGiven = false, replacing = false, puppet = null, seq = null, level = null, placed = false, groundAlign = null, site = null, loose = false, transformY = null, team = null, transient = false, managed = false, questMarker = false, champion = undefined, revenant = null, eliteFoe = undefined, turned = false, band = true, zoneGiant = null, grantKind = null, reachSlot = null, titanheart = undefined, wardRole = 0 } = {}) {
    const wardkeeper = wardRole >= 3 && mobileType === CROMWARK_WARDKEEPER;
    if (wardkeeper) { eliteFoe = false; champion = null; }
    const capped = !questBehaviour && !replacing && !puppet && !placed && !loose;
    // A capped spawn still loading holds its slot, so a camp spawned in one loop cannot overfill.
    if (capped && activeCount() + spawning.filter((s) => s.capped).length >= encounterCap()) return null;
    if (cromwarkPeace(wildZoneKind()) && zoneGiant != null) return null;
    const grantAsk = !puppet && !(placed && !site) && _net?.grants ? _net.grants.memberFor(grantKind ?? grantKindOf({ allied, questBehaviour, zoneGiant, revenant, kept: eliteFoe === true || Number.isInteger(champion), replacing, managed, site, placed, loose })) : null;
    if (wildHere() && cromwarkPeace(wildZoneKind()) && capped && !allied && !team && !revenant && !managed && !site && grantKind === 'enc') mobileType = cromwarkSpecies(mobileType, wildRing());
    let basics = ENEMY_BASICS[mobileType];
    if (!basics || !basics.maleTexture) return null;
    const pending = { feet: [pos[0], pos[1] + (feetGiven || groundAlign || transformY ? 0 : 0.1), pos[2]] };
    pending.capped = capped;
    spawning.push(pending);
    const gen = epoch;
    try {
      if (grantKind === 'enc' && grantAsk) {
        const a = await grantAsk, t = a && 'gr' in a ? (_net?.grants?.speciesOf(a.gr, a.i, inLocation()) ?? -1) : -1;
        if (t >= 0 && ENEMY_BASICS[t]?.maleTexture) { mobileType = t; basics = ENEMY_BASICS[t]; }
      }
      const isClass = enemyEntityType(mobileType) === 'class', career = loadEnemyCareer(mobileType, fetchBytes);
      const builtLevel = level ?? (questBehaviour ? questFoeLevel(questBehaviour) : null) ?? wildEncounterLevel(playerEntity);
      const granted = grantAsk ? await grantAsk : null, gm = granted && 'gr' in granted ? granted : null;
      if (grantAsk && !gm && _net?.grants?.enforcing()) return null;
      if (gm && !revenant && eliteFoe === undefined) eliteFoe = grantElite(gm.gr, gm.i) && !allied && !questBehaviour && !replacing && !team && !inLocation() && elitesAllowed({ onlinePage: isOnlinePage(), inRoom: _net != null });
      if (gm && !revenant && champion === undefined && capped) champion = gm.gr.c[gm.i] >= 0 ? gm.gr.c[gm.i] : null;
      const entity = makeEnemyEntity(mobileType, basics, await career, builtLevel, Math.random, { exactLevel: !!puppet });
      // Only the per-instance team fields change; the shared frozen basics row must stay as it is.
      if (allied) { entity.team = 'PlayerAlly'; entity.mobileTeam = 'PlayerAlly'; }
      // Elite rolls use Math.random, not this pool's rolls, so the encounter dice do not move.
      const cromwark = cromwarkProfile(mobileType);
      const blight = cromwark && !puppet && !allied ? cromwarkBlight() : 0;
      if (blight) entity.cromwarkLootMultiplier = cromwarkBlightLoot(blight);
      const cromwarkElite = cromwark && !puppet && !allied && eliteFoe === undefined && !replacing && !team && !revenant && !questBehaviour;
      if (eliteFoe === true && !allied) promoteEliteFoe(entity);
      else if (cromwarkElite) {
        if (Math.random() < cromwarkBlightEliteChance(blight)) promoteEliteFoe(entity, { checkLevel: false });
      } else if (!cromwark && eliteFoe === undefined && !puppet && !allied && !questBehaviour && !replacing && !team && !inLocation() && elitesAllowed({ onlinePage: isOnlinePage(), inRoom: _net != null })
        && (revenant ? revenant.elite : rollOverworldElite(Math.random))) promoteEliteFoe(entity);
      if (cromwark && entity.eliteFoe) entity.titanheart = titanheart ?? (Math.random() < .2);
      if (!cromwarkProfile(mobileType) && entity.eliteFoe && !puppet && !entity.raidLeader && !bossTraitsOf(entity).length) eliteTraits(entity);
      if (!allied && !inLocation()) {
        let night = false;
        try { night = isNight((skyMinute ?? currentMinute)()); } catch { }
        applyProgressionScaling(entity, progressionScaling(null, 0, foeShare(basics?.level ?? entity.level, isClass), lootRarityOn() ? placeVeteran(wildernessThreat(night)) : 0, null));
      }
      if (team) entity.team = team;
      entity._feudPlace = playerInside ? 'building' : 'street';
      if (!allied && !entity.eliteFoe) applyChampion(entity, champion !== undefined ? champion : revenant ? (revenant.trait ? championIndex(revenant.trait) : null) : (capped ? rollStreetChampion(pending.feet, mobileType) : null), { own: !puppet });
      if (revenant && !puppet) applyRevenant(entity, revenant, { turned });
      const wild = wildHere() && !allied;
      if (wild) applyWildFoe(entity, { own: !puppet, ring: wildRing() });
      if (wild && mobileType === WILD_GIANT && zoneGiant != null) entity.wildGiant = true;
      if (zoneGiant != null) entity.zoneGiant = zoneGiant;
      if (wild && mobileType === WILD_GIANT && zoneGiant != null && !puppet) {
        entity.maxHealth = Math.max(1, Math.round((entity.maxHealth || 1) * WILD_GIANT_HEALTH_MULT)); entity.health = entity.maxHealth;
        entity.healthMult = (entity.healthMult ?? 1) * WILD_GIANT_HEALTH_MULT;
        entity.damageScale = (Number.isFinite(entity.damageScale) && entity.damageScale > 0 ? entity.damageScale : 1) * WILD_GIANT_DAMAGE_MULT;
      }
      makeCromwarkEntity(entity, mobileType, !puppet, championFactors(entity));
      if (wardkeeper) entity.cromwarkWardkeeper = true;
      if (wardkeeper && !puppet) {
        entity.health = entity.maxHealth = CROMWARK_WARD_HP;
        entity.damageScale = 1;
      }
      if (mobileType === SIFRIT_ID) makeSifrit(entity, { own: !puppet });
      // A puppet rolls no loot and draws no dice, so peers' streams never move this player's rolls.
      if (puppet) entity.items = [];
      else {
        spawnEnemyLoot(entity, mobileType, basics, playerEntity, wild ? wildLootOpts({ rolls }, wildRing()) : { rolls });
        if (wild) wildLootAfter(entity);
        if (entity.eliteFoe) grantEliteLoot(entity, builtLevel);
        if (entity.wildGiant) { entity.items = entity.items ?? []; entity.items.push(...eliteLoot(builtLevel), ...eliteLoot(builtLevel)); }
        if (entity.revenant) grantRevenantLoot(entity, builtLevel);
      }
      const gender = MobileUnit.resolveGender(forcedGender ?? 'unspecified', basics, mobileType);
      const behaviour = basics.behaviour ?? 'General';
      const archive = gender === 'female' ? basics.femaleTexture : basics.maleTexture;
      const tex = await getTexture(archive);
      if (gen !== epoch) return null;
      const idleH = idleSpriteHeight(tex) * (cromwarkProfile(mobileType)?.scale ?? 1) * sifritBodyScale(mobileType);
      if (transformY) {
        pending.feet[1] += transformY(enemyControllerHeight(idleH, behaviour)) - idleH / 2 - pos[1];
      } else if (groundAlign) {
        const centreY = behaviour === 'Flying' ? pos[1] : alignControllerToGround(pos[1], groundAlign.hitDist, enemyControllerHeight(idleH, behaviour));
        pending.feet[1] += centreY - idleH / 2 - pos[1];
      } else if (behaviour === 'Flying' && !feetGiven) pending.feet[1] -= idleH / 2 + 0.1;
      if (!puppet) freeLodgedFeet(collider, pending.feet, { height: enemyControllerHeight(idleH, behaviour), airborne: behaviour === 'Flying' });
      const facing = yaw ?? rolls() * Math.PI * 2;
      const ai = new (nav && getPref('enhancedAI') ? EnhancedEnemyAI : EnemyAI)(collider, pending.feet, facing, {
        nav: nav?.chf, navWorld: nav?.world, navGoal: nav?.goal, navSeed: (facing * 1000) | 0,
        liveSpeed: () => cromwarkProfile(mobileType)?.speed ?? sifritSpeed(entity, liveStat(entity, 'speed')),
        seesThroughInvisibility: basics.seesThroughInvisibility ?? false,
        behaviour, mobileId: mobileType,
        waterSurfaceY: waterLevelY ? () => waterLevelY() : null,
        height: enemyControllerHeight(idleH, behaviour),
        centreOffset: idleH / 2,
        playerInside,
        isActionDoor,
        hasBowAttack: hasBowAttack(basics),
        canCastRangedSpell: () => caster?.canCastRangedSpell() ?? false,
        hasMagickaToCast: () => hasMagickaToCast(entity), vitals: () => entity,
        passChase: (ai, d) => scenePass()?.chaseStep(ai, d) ?? d,   // WILD LANDS: a chase held by a wall goes by its pass
      });
      pending.feet = ai.feet;
      const attack = new EnemyAttack({ liveSpeed: () => liveStat(entity, 'speed'), foe: entity, reflexes: playerEntity.reflexes, rolls });
      attack.rangedAttack = hasBowAttack(basics);
      const sbi = spellsByIndex?.();
      // A puppet gets the spell list too, with no dice; a streamed cast resolves only from it.
      if (sbi) assignEnemySpells(entity, sbi);
      const caster = entity.spells?.length && !puppet ? new EnemyCaster(entity, rolls) : null;
      const mobile = new MobileUnit(mobileType, basics, (rec) => tex.getFrameCount(rec), Math.random, gender, ai);
      const batch = setupFoeLook(renderer.createBillboardBatch(archive, 0, { w: 1, h: 1 }, [[0, 0, 0]]), mobileType);
      const f = { mobile, ai, attack, entity, caster, batch, tex, archive, mobileType, gender, idleH, dead: false, _encounter: true, _swingSeq: 0, _mout: null, placed, site, reachSlot, wardRole,
        transient,
        managed,
        sounds: new EnemySoundSource(mobileType, rolls) };
      registerFoeDoor(entity, (n) => damageFoe(f, n, null, null, { fromPlayer: true, kind: 'spell' }));
      Object.defineProperties(f, {
        isQuestFoe: { get: () => !!f.questBehaviour, enumerable: false },
        questAttackable: { get: () => !!f.questBehaviour?.isAttackableByAI, enumerable: false },
        concealment: { value: () => concealmentFlags(f.entity), enumerable: false },
      });
      // fromPlayer is false: another enemy's blow must not turn this one on the player.
      f.hurtFromFoe = (dmg, dir, striker = null) => damageFoe(f, dmg, null, dir ?? null, { fromPlayer: false, striker });
      f.spellFromAlly = (ally, record, level) => { const hit = foes.includes(f) && f.mobileType !== KNIGHT_CITYWATCH_ID && _net?.onPeerHit ? allySpellHit(f, ally, record, level, _owners.get(f.puppet)?.k ?? _net.room?.() ?? null) : null; if (hit) _net.onPeerHit(hit); return !!hit; };
      if (mobileType === MOBILE_DAEDRA_SEDUCER) f.seducer = new SeducerTransformBehaviour(mobile, entity);
      if (wardRole || puppet) entity.cromwarkWarded = () => !!cromwarkWardSource(f, foes);
      f.seq = seq ?? _nextSeq++;
      f.puppet = puppet ?? null;
      if (f.puppet) f._mwWire = 'kit';
      if (questMarker) f._questMarker = true;
      f.uid = _nextUid++;
      // The stream's level compares against this, not entity.level, which a new watchman raises.
      f.builtLevel = builtLevel;
      if (gm) _net?.grants?.stood(gm.gr, gm.i, f);
      // The last build to land holds this key; removePuppet deletes it only if it still names it.
      if (f.puppet) _pupIndex.set(`${f.puppet}:${f.seq}`, f);
      foes.push(f);
      if (site && !f.puppet && _lostSites.has(site)) { questPoolOps.removeFoe(f); return null; }
      if (questBehaviour) bindQuestFoeHost(f, questBehaviour, questPoolOps);
      if (revenant && band && !puppet && !allied && entity.revenant) Promise.resolve().then(() => standBand(f, bandMembers(revenant, wildEncounterLevel(playerEntity))));
      return f;
    } catch (err) {
      console.error(`[encounter] mobileType ${mobileType} failed to spawn:`, err?.message ?? err);
      return null;
    } finally {
      // This runs in the same tick as foes.push, so a spawn is never in neither list.
      const i = spawning.indexOf(pending);
      if (i >= 0) spawning.splice(i, 1);
    }
  }

  const foeBleedView = (f) => ({ feet: f.ai?.feet, health: f.entity?.health, maxHealth: f.entity?.maxHealth, bloodIndex: f.bloodIndex ?? ENEMY_BASICS[f.mobileType]?.bloodIndex ?? 0, dead: !!f.dead, corpse: !!f.corpse });
  const questPoolOps = {
    removeFoe: (f) => {
      if (f.dead || f.puppet) return;
      releaseFoeBatch(f);
      f.dead = true;
      if (f.companion != null) _fullNext = true;
      f.questBehaviour?.notifyDestroyed();
    },
    zeroFoeHealth: (f) => { if (!f.dead && !f.puppet) damageFoe(f, f.entity.health, null, null, { fromPlayer: false, bypassShield: true }); },
    spellsByIndex: () => spellsByIndex?.(),
    foeSinks: (f) => foeSinks(f),
    rolls,
  };

  const fallGround = (p) => (collider ? floorLanding(collider, [p[0], p[1] + 0.1, p[2]]) : null);   // FEEL2: falls land where the corpse does
  function mintCorpse(f) {
  const _corpsePixel = currentPixelKey();
  const _corpseGen = epoch;
  const ct = corpseTextureOf(f);
  corpsePrefabs.mint(f, ct);
  mintCorpseMarker({
    renderer, getTexture, uploadRecordFrame, collider,
    corpseTexture: ct,
    feet: f.ai.feet,
    fallbackSize: billboardSize(f.tex, 0),
    stillDead: () => f.dead,
    sizeScale: (cromwarkTitanheart(f.entity) ? CROMWARK_TITAN_SIZE : eliteSize(f.entity)) * wildGiantSize(f.entity),
  }).then((c) => {
    if (!c) return;
    if (isEliteCorpse(f.entity)) { c.elite = true; c.elitePhase = Math.random(); c.boss = isStaffBoss(f.entity) ? (f.entity.staffBoss.purple ? 'purple' : true) : false; markEliteCorpseBatch(c.batch, c.elitePhase, c.boss); }
    // A sweep, an ended puppet, or a prefab taking the body while the art loads drops the marker.
    if (_corpseGen !== epoch || f._gone || f.corpseDestroyed) { renderer.destroyBillboardBatch(c.batch); return; }
    f.corpseMarker = c;
    holdCorpse(c.batch, f._fallUntil);   // FEEL2: unseen until the body has landed
    c.pixelKey = f.corpsePixelKey = _corpsePixel;
    corpseBatches.push(c);
    playBodyFall(audio, c.pos);
    playRareDrop(audio, c.pos, f.entity.items);
  }).catch(() => {});
  }

  // Sends a strike spell to the owner of a peer enemy; false for my own enemies and any watchman.
  function spellToOwner(f, record, level, playerFeet = null) {
    if (!f?.puppet || f.dead || !foes.includes(f) || f.mobileType === KNIGHT_CITYWATCH_ID) return false;
    const spell = hitSpellFields(record, level);
    if (!spell) return false;
    damageFoe(f, 0, playerFeet, null, { kind: 'spell', spell: record.proc ? { ...spell, pr: 1 } : spell });
    if (record.effects.some((e) => e && isSoulTrapEffect(e))) f._trapSent = true;
    return true;
  }
  // NET-14: a peer's strike spell lands inside its frame's bound (`cap`), and its kill (Disintegrate) as a blow that
  // every cap still weighs; Sifrit shrugs that kill off.
  const peerSpellSinks = (f, from, cap, proc = false) => ({ ...foeSinks(f), hurt: (n, o) => {
    if (o?.whole && sifritImmuneToKill(f.entity, true)) return;
    damageFoe(f, bossStrikeAt(f.entity, cap(n, o), 'spell', null, o?.element ?? null, false, null, { by: from, cast: o?.cast ?? null }), null, null, { fromPlayer: true, peer: true, peerId: from, kind: 'spell', element: o?.element ?? null, cast: o?.cast ?? null, round: !!o?.round, keepStacks: !!o?.keepStacks || proc });
  } });

  // F3: a record for a puppet's owner (a parry's hold, parryRelay.js), on the path a blow on it takes.
  const foeToOwner = (f, fields) => {
    if (!f?.puppet || f.dead || !fields || !_net?.onPeerHit) return false;
    _net.onPeerHit({ to: f.puppet, k: _owners.get(f.puppet)?.k ?? _net.room?.() ?? null, i: f.seq, ...fields });
    return true;
  };
  const foeSinks = (f) => ({
    toOwner: (fields) => foeToOwner(f, fields),
    hurt: (n, o) => damageFoe(f, n, null, null, { fromPlayer: false, kind: 'spell', whole: !!o?.whole, round: !!o?.round, element: o?.element ?? null, cast: o?.cast ?? null, keepStacks: !!o?.keepStacks }),
    heal: (n) => healFoe(f, n),
    drainMagicka: (n) => { if (n > 0) f.entity.magicka = Math.max(0, (f.entity.magicka ?? 0) - n); },
    restoreMagicka: (n) => { if (n > 0) f.entity.magicka = Math.min(f.entity.maxMagicka ?? Infinity, (f.entity.magicka ?? 0) + n); },
    drainFatigue: (n) => { if (n > 0) f.entity.fatigue = Math.max(0, (f.entity.fatigue ?? 0) - n); },
    restoreFatigue: (n) => { if (n > 0) f.entity.fatigue = Math.min(maxFatigue(f.entity), (f.entity.fatigue ?? 0) + n); },
  });

  function castSpellFrom(f, spell, playerFeet, noSpellPointCost = false, { aimAt = null } = {}) {
    const ok = castEnemySpell(f, spell, {
      noSpellPointCost, playerEntity, playerFeet, playerHeight: _lastPlayerHeight,
      aimAt,
      applySpell, foeSinks, calculateCastCost, silenceBlocksCast,
      playCastSound: (element, from) => audio?.play3dId?.(SPELL_CAST_SOUND[element] ?? SPELL_CAST_SOUND[4], from, 1, { maxDistance: 16 }),
      hitEffects,
      explodeAt: magicHooks?.explodeAt,
      fireMissile: (from, sp, lvl, foe, at) => magicHooks?.fireMissile?.(from, sp, lvl, foe, at),
      rolls,
    });
    if (ok !== false) { f._castN = ((f._castN | 0) + 1) & 0xffff; f._castIdx = spell.index | 0; f._castU = wireRecipient(f.ai.target); }
    return ok;
  }
  const castAimAt = (f, playerFeet) => (isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting) ? null : targetAimPoint(f.ai.target, playerFeet, _lastPlayerHeight);

  function releaseFoeBatch(f) {
    if (!f.puppet && f._grant) _net?.grants?.ended(f);
    if (!f.batch) return;
    renderer.destroyBillboardBatch(f.batch);
    f.batch = null;
  }

  // A connecting swing wakes its target at zero damage too; a puppet's owner hears it once a frame.
  function attackFromPlayer(f, playerFeet = null, kind = 'melee') {
    if (!f) return;
    if (f.puppet) { if (f._divertFrame !== _peerFrame) damageFoe(f, 0, playerFeet, null, { kind }); else f._divertPt = null; return; }
    handleAttackFromPlayer(f, playerFeet);
  }
  function handleAttackFromPlayer(f, playerFeet = null, peer = false, peerId = null) {
    if (!f?.ai || f.companion != null) return;
    const bout = f.entity?.bout ?? null;
    if (bout && !peer && boutGate(f, PLAYER_TARGET, true) !== true) { bout.hooks?.intrude?.(f); return; }
    if (!peer && !f.ai.isHostile) makeAreaHostile?.();
    // A peer's blow never names this player as attacker; with no candidate the enemy wakes unaimed.
    const _striker = peer ? peerCandidate(peerId) : PLAYER_TARGET;
    if (_striker) f.ai.makeEnemyHostileToAttacker?.(_striker, playerFeet ?? null);
    else f.ai.makeHostileToPlayer?.(undefined, null);
    if (!peer) resetAllyTeamOnPlayerAttack(f.ai, f.entity, f.mobileType);
  }

  let _questShare = null;
  function setQuestShare(q) { _questShare = q ?? null; }
  const _qTag = (f) => (!f || f.puppet ? null : isPrivateQuestFoe(f) ? (_questShare?.tagOf?.(f) ?? null) : (f._keptTag ?? null));
  const _questLike = (f) => !!f && (isPrivateQuestFoe(f) || !!f._keptTag);
  const _peerMayHit = (id, f) => (f._keptTag ? f.entity?.team !== 'PlayerAlly' : !!_questShare?.peerMayHit?.(id, f));
  function keptKillTick(f) {
    const tag = f._keptTag ?? (isPrivateQuestFoe(f) ? _qTag(f) : null);
    if (!tag || f._keptSaid || f.puppet || !(f.entity?.health <= 0)) return false;
    f._keptSaid = true;
    _questShare?.onKeptDied?.({ q: tag.q, s: tag.s }, f.seq);
    return true;
  }
  const questPeerCandidates = (f) => (_qTag(f) ? peerCandidates().filter((c) => _peerMayHit(c.id, f)) : []);
  const partyNearFoe = (f, r) => peerCandidates().some((c) => _peerMayHit(c.id, f) && Math.hypot(c.feet[0] - f.ai.feet[0], c.feet[1] - f.ai.feet[1], c.feet[2] - f.ai.feet[2]) <= r);
  const _sharedFoe = (f) => !!_net && !!f && f.mobileType !== KNIGHT_CITYWATCH_ID && f.entity?.team !== 'PlayerAlly'
    && (!!f.puppet || ((!isPrivateQuestFoe(f) || !!_qTag(f)) && !(f.placed && !f.site)));
  const _toughFoe = (f) => _sharedFoe(f) && !f.entity?.staffBoss;
  const fightN = (f) => (f.puppet ? (f._fightN ?? 1) : (f._fightN = foeFighters(f, _now())));
  const partyHit = (dmg, f) => (_sharedFoe(f) ? partyFoeHits(dmg, fightN(f), playerEntity) : dmg);
  function healFoe(f, n) {
    if (!(n > 0) || !f?.entity || f.dead) return;
    const h = !f.puppet && _toughFoe(f) ? partyFoeHeals(f, n, fightN(f)) : n;
    f.entity.health = Math.min(f.entity.maxHealth ?? Infinity, f.entity.health + h);
  }

  // R2 (13 WP-20): the door's arithmetic is src/combat/core/foeDoor.js applyFoeDamage; what is the street pool's own
  // (its puppets' divert, the hostility it raises, the shield's words) it lends the door here, once.
  const _foeDoorDeps = {
    mode: FOE_DOOR_EXTERIOR, say, now: () => _now(), tough: _toughFoe, fightN, foes: () => foes,
    thorns: (n) => { onPlayerHurt?.(n, null); flashPlayerDamage(n); },
    shieldWords: (f, healthDamage) => {
      const _shield = f.entity?.activeEffects?.find((a) => a.kind === 'shield' && !a.ended);
      if (_shield) {
        const _pos = f.ai?.feet ? [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]] : null;
        if (_shield.ended) showFoeWord('broken', 'Shield broken!', { position: _pos });
        else if (healthDamage === 0) showFoeWord('shielded', 'Shielded!', { position: _pos });
      }
    },
    between: (f, damage, _whole, { fromPlayer, kind, peer, peerId, spell, striker, weapon, round, element, cast, keepStacks, playerFeet, knockDir }) => {
      if (!peer) {
        markFoeStruck(f, { fromPlayer });
        if (damage > 0) markConcealedHit(f, _ecvT);
      }
      // A puppet takes no damage here: the blow goes to its owner as a hit, and the owner applies it.
      if (f.puppet) {
        const allyBlow = !!striker && (striker.companion != null || (striker.entity?.team === 'PlayerAlly' && striker.entity !== playerEntity && f.entity?.team !== 'PlayerAlly'));
        if (!fromPlayer && striker && !striker.puppet && !striker.dead && (allyBlow || f.companion != null)) {
          const hit = { to: f.puppet, k: _owners.get(f.puppet)?.k ?? _net?.room?.() ?? null, i: f.seq, dmg: Math.max(0, Math.round(Number(damage) || 0)), kind,
            ...(knockDir ? { d: [q3(knockDir[0]), q3(knockDir[1]), q3(knockDir[2])] } : {}) };
          if (f.companion != null) _net?.onPeerHit?.({ ...hit, fb: 1, ...(striker.seq != null ? { sf: striker.seq } : {}) });
          else if (allyBlow) _net?.onPeerHit?.({ ...hit, al: 1, ...(striker.seq != null ? { ac: striker.seq } : {}) });
          return true;
        }
        const _pAt = playerFeet && _net?.toWire ? _net.toWire(playerFeet) : null;
        // Only this player's own blow goes to the owner; falls, enemy blows, and relayed hits do not.
        if (fromPlayer && !peer) {
          const _pt = f._divertPt ?? null; f._divertPt = null;
          // A blow on a winding-up puppet sends its blow class, so the owner's meter counts it.
          const _wc = blowClassOf(f.ai, { kind, weapon, claws: !weapon && !!playerEntity?.isInBeastForm, round }, playerFeet, !round && damage > 0 && feudWeakBlow(f.entity, { kind, weapon, element, attacker: playerEntity }));
          f._divertFrame = _peerFrame;
          f._struckAt = _now();
          _net?.onPeerHit?.({ to: f.puppet, k: _owners.get(f.puppet)?.k ?? _net.room?.() ?? null, i: f.seq, dmg: Math.max(0, Math.round(Number(damage) || 0)), kind,
            ...(_pAt ? { p: [q2(_pAt[0]), q2(_pAt[1]), q2(_pAt[2])] } : {}),
            ...(knockDir ? { d: [q3(knockDir[0]), q3(knockDir[1]), q3(knockDir[2])] } : {}),
            ...(_pt != null ? { pt: _pt } : {}),
            ...(_wc ? { wc: hitClassField(_wc) } : {}),
            ...(kind === 'arrow' ? { ar: 1 } : {}),
            ...(spell ?? {}),
            ...hitDefenseFields({ kind, element, round, keepStacks }),
            q: cast != null && Number.isSafeInteger(cast) ? cast : blowSeqNow(),   // ENM-16: the cast it belongs to; R5.1: else the swing's (one action, every body it meets)
            ...(_whole ? { z: 1 } : {}) });
          return BLOW_TO_OWNER;
        }
        return true;
      }
      if (fromPlayer && f.ai) {
        handleAttackFromPlayer(f, playerFeet, peer, peerId);
      }
      return false;
    },
  };

  // fromPlayer marks a blow by the player; only those turn hostility, not a fall or another enemy.
  function damageFoe(f, damage, playerFeet, knockDir = null, { fromPlayer = true, bypassShield = false, kind = 'melee', peer = false, peerId = null, whole = false, spell = null, striker = null, weapon = null, round = false, wc = null, element = null, abilityControl = null, cast = null, keepStacks = false } = {}) {
    if (f.dead || (fromPlayer && !peer && sparedBySwing(f))) return;
    const bout = f.entity?.bout ?? null;
    if (fromPlayer && !peer && !bout) renownFoeStruck(f);
    if (f.yielded || f.executing || f.sparing || f.leaving || f.roaring) return;
    const door = applyFoeDamage(f, damage, { fromPlayer, bypassShield, kind, peer, peerId, whole, spell, striker, weapon, round, element, cast, keepStacks, playerFeet, knockDir }, _foeDoorDeps);
    if (!door) return;
    damage = door.damage;
    const { healthDamage, whole: _whole } = door;
    if (bout && healthDamage > 0) bout.hooks?.hurt?.(f, healthDamage, { fromPlayer: fromPlayer && !peer, striker });
    if (f.entity.health <= 0) {
      if (bout) { f.entity.health = 1; if (!bout.out) { bout.out = true; bout.hooks?.floor?.(f, { fromPlayer: fromPlayer && !peer, striker }); } return; }
      if (f.companion != null) { f.entity.health = 1; if (!f._knockedOut) f._knockedBy = striker; f._knockedOut = true; return; }
      // A last stand returns before the soul trap, so that blow takes no soul.
      if (f.entity?.revenant?.id && !ownersWholeKill(_whole, { fromPlayer, peer }) && revenantLastStandDue(f)) { lastStand(f); return; }
      if (fates && revenantMayYield(f)) { if (!ownersWholeKill(_whole, { fromPlayer, peer }) && revenantWillHolds(f)) tearAway(f); else yieldFoe(f); return; }
      if (subdueFoe(f, { playerEntity, fromPlayer, peer, questFoe: _questLike(f), portals, say })) return;
      // A peer's trap reads no gem of mine and names its caster; my own trap works for any striker.
      const _peerTrap = peerSoulTrapOf(f.entity);
      const trap = _peerTrap ? { allowDeath: true } : attemptSoulTrap(f.entity, f.mobileType, playerEntity.items, Math.random());
      if (trap.alert) say?.(SOUL_TRAP_TEXT[trap.alert]);
      if (!trap.allowDeath && !peer) { f.entity.health = 1; return; }
      if (_peerTrap) { f._trapBy = _peerTrap.by; f._trapQ = Math.max(0, Math.min(100, Math.trunc(Number(_peerTrap.chance) || 0))); }
      if (!peer && !isClassEnemyId(f.mobileType) && isAzurasStarEquipped(playerEntity)
        && fillEmptyTrap(playerEntity.items, f.mobileType, { azurasStarOnly: true })) {
        say?.(SOUL_TRAP_TEXT.trapSuccess);
      }
      f.dead = true;
      if (fromPlayer && !peer) reportPlayerKill(f.entity, { kind });
      renownFoeDied(f);
      f.corpse = true;
      f._diedAt = _now();
      f._fallUntil = startDeathFall(renderer, f.batch, striker?.ai?.feet ?? (fromPlayer ? playerFeet : null), { ground: fallGround });   // FEEL2: the body falls over before its corpse shows
      releaseFoeBatch(f);
      f.killedBy = peer ? 'peer' : fromPlayer ? 'player' : 'other';
      if (isLocalPlayerTarget(f.ai?.target) && f.ai?.detected) setEnemyAlert(playerEntity, false);
      if (!peer) sayEnemyDied(say, f.mobileType, f.entity);
      if (f.entity?.revenant) scatterBand(f);
      if (f.entity?.revenant) { const nr = revenantSlain(playerEntity, f.entity); if (nr && !peer) revenantSay(revenantSlainEvent(nr, playerEntity?.name, { archive: f.archive }), say); }
      rollCorpseKit(f.entity, { rolls, luck: liveStat(playerEntity, 'luck') });
      stampWonWeapons(f.entity.items, _sharedFoe(f) ? fightN(f) : 1, { rolls });
      raiseEnemyDeath(f.entity, { rolls, luck: liveStat(playerEntity, 'luck') });
      mintCorpse(f);
      return;
    }
    const isClass = enemyEntityType(f.mobileType) === 'class';
    const mobileWeight = ENEMY_BASICS[f.mobileType]?.weight ?? 0;
    const _tell = (f.ai?._tac?.state !== 'windup' && f.ai?._tac?.state !== 'overreach') ? null : windupDoor(f, damage, {
      kind, weapon, round, peer, striker, from: striker?.ai?.feet ?? playerFeet, wc, fromPlayer, element, abilityControl,
      claws: fromPlayer && !peer && !weapon && !!playerEntity?.isInBeastForm,
      weight: () => enemyWeightClassicUnits(isClass, f.gender, mobileWeight, f.entity?.items),
    }, { audio, hitEffects, shake: fromPlayer && !peer && !striker ? shake : null, rolls });
    if (_tell === 'hold') return;
    if (knockDir && !f.entity?.staffBoss && weaponKnockbackApplies(f.ai.knockbackSpeed, isClass, mobileWeight)) {
      const w = enemyWeightClassicUnits(isClass, f.gender, mobileWeight, f.entity?.items);
      f.ai.knockbackSpeed = techniqueKnockbackSpeed(damage, w, abilityControl, _tell === 'stagger' ? TELL.STAGGER_KNOCK : 1);
      f.ai.knockbackDir = [knockDir[0], knockDir[1], knockDir[2]];
    }
  }

  function _armed(f, senses) {
    if (!senses?.candidates) return senses;
    return {
      ...senses,
      targeting: (ai, pf, cdt) => {
        const hadTarget = !!ai.target;
        const campAsleep = f.campId != null && !!senses.playerEntity?.isResting && !isLocalPlayerTarget(ai.target);
        const wildUnaware = !!senses.wildUnaware?.(f) && !isLocalPlayerTarget(ai.target);
        // noTargetMode also drops peers; dropLocal drops only this player, so peers stay targets.
        // BUNNYFALL: foes that share a `holdTogether` (one Engine Fall's waves) never pick each other
        const kin = f.holdTogether, near = kin ? senses.candidates().filter((g) => g.holdTogether !== kin) : senses.candidates();
        const result = runTargetMachine(f, [...near, PLAYER_TARGET, ...(f.placed && !f.site ? [] : _questLike(f) ? questPeerCandidates(f) : peerCandidates()), ...coopCandidates(f), ...allyExtraTargets(f)], pf, cdt, {
          noTargetMode: campAsleep,
          dropLocal: wildUnaware,
          playerEntity: senses.playerEntity ?? null,
          playerHeight: senses.playerHeight,
        });
        if (!hadTarget && ai.target && f.campId != null) wakeCampmates(f);
        return result;
      },
    };
  }
  function noticedPlayer(f, playerFeet) {
    if (!f?.ai || f.dead || f.puppet) return;
    f.ai.makeEnemyHostileToAttacker?.(PLAYER_TARGET, playerFeet ?? null);
    if (f.campId != null) wakeCampmates(f);
  }
  function wakeCampmates(f) {
    const feet = f.ai?.feet;
    const r2 = (f.campAlertRadius ?? 0) ** 2;
    if (!feet || !r2) return;
    for (const g of foes) {
      if (g === f || g.dead || g.campId !== f.campId || g.ai?.target) continue;
      const gf = g.ai?.feet;
      if (!gf) continue;
      const dx = gf[0] - feet[0], dz = gf[2] - feet[2];
      if (dx * dx + dz * dz > r2) continue;
      g.ai.target = f.ai.target;
    }
  }
  function peerCandidates() {
    if (_peerRead === _peerFrame) return [..._peerCands.values()];
    _peerRead = _peerFrame;
    const list = _net?.peers?.() ?? null;
    if (!list) { for (const c of _peerCands.values()) c.health = 0; _peerCands.clear(); return []; }
    const seen = new Set();
    for (const q of list) {
      if (!q || typeof q.id !== 'string' || !Array.isArray(q.feet) || q.feet.length !== 3 || !q.feet.every(Number.isFinite)) continue;
      if (q.vn) continue;
      seen.add(q.id);
      let c = _peerCands.get(q.id);
      if (!c) { c = { isPlayer: true, isPeer: true, id: q.id, feet: [0, 0, 0], height: CAPSULE_HEIGHT, health: 1, cv: 0, concealment: () => concealFlagsOfBits(c.cv) }; _peerCands.set(q.id, c); }
      c.feet[0] = q.feet[0]; c.feet[1] = q.feet[1]; c.feet[2] = q.feet[2];
      c.height = Number.isFinite(q.height) && q.height > 0 ? q.height : CAPSULE_HEIGHT;
      c.health = 1;
      c.cv = q.cv | 0;
    }
    for (const [id, c] of _peerCands) if (!seen.has(id)) { c.health = 0; _peerCands.delete(id); }
    return [..._peerCands.values()];
  }
  const peerCandidate = (id) => { peerCandidates(); return (typeof id === 'string' && _peerCands.get(id)) || null; };
  const _peerBlows = createPeerBlowJudge({ log: (l) => console.info(l) });   // R5.1: one judge for this pool's foes
  function _targetFeet(f, playerFeet) {
    const t = f.ai.target;
    if (t == null) return f.ai._armedTargeting ? null : playerFeet;
    return isLocalPlayerTarget(t) ? playerFeet : (isPeerTarget(t) ? t.feet : t.ai.feet);
  }
  function _targetAim(f, playerFeet, playerHeight) {
    return _targetFeet(f, playerFeet) ? targetAimPoint(f.ai.target, playerFeet, playerHeight) : null;
  }

  let _ecvT = 0, _lastPlayerHeight = CAPSULE_HEIGHT;
  function resolveFoeMeleeVsPlayer(f, playerFeet) {
    if (cromwarkProfile(f.mobileType)) return;
    const hdx = playerFeet[0] - f.ai.feet[0], hdz = playerFeet[2] - f.ai.feet[2];
    const wpn = chooseEnemyWeapon(f.entity.weapon, ENEMY_BASICS[f.mobileType]);
    const mid = [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]];
    if (blowConnects(f.ai, meleeHitConnects(f.ai._dist, f.ai.inSight, withinYaw(f.ai.yaw, hdx, hdz, MELEE_HIT_YAW_DEG)))) {
      tallySkill(playerEntity, SKILLS.Dodging, 1);
      const dmg = blowScaled(f.ai, partyHit(calculateAttackDamage(f.entity, playerEntity, {
        weapon: wpn,
        // The riders (disease, paralysis, drain) belong to the weaponless monster blow, not arrows.
        onMonsterHit: (att, tgt, hit) => onMonsterHit(att, tgt, hit, {
          currentDay: Math.floor(currentMinute() / MINUTES_PER_DAY), sinks: playerSinks, rolls,
          regionIndex: regionIndex(),
          readySpell: (index) => {
            const sp = spellsByIndex?.()?.get(index);
            if (sp) castSpellFrom(f, sp, playerFeet, true);
          },
        }),
        onInflictPoison: (att, tgt, pt) => inflictPoison(playerEntity, pt, false, { currentMinute: Math.floor(currentMinute()) }),
        say,
      }), f));
      const hp0 = playerEntity.health;
      if (dmg > 0) { onPlayerHurt?.(dmg, wpn); flashPlayerDamage(dmg); }
      else { playerBlowCameToNothing(playerEntity); audio?.play3d?.(enemyMissSound(wpn), mid, 1, { maxDistance: 16 }); }
      landBlowEffect(f, hp0 - playerEntity.health, playerFeet);
    } else {
      audio?.play3d?.(enemyMissSound(wpn), mid, 1, { maxDistance: 16 });
    }
    const v = enemyAttackVoice(f);
    if (v && v.clip >= 0) audio?.play3d?.(v.clip, mid, 1, { maxDistance: 16, pitch: 1 + v.pitchLift });
  }

  function fleeWalk(f, dt, eye) {
    f._mout = f.mobile.update(dt, { moving: f.ai.moving, striking: false, rangedStriking: false, hurting: f.ai.hurtKnock, casting: false }, f.ai.yaw, f.ai.feet, eye);
  }
  function escapeFoe(f, { slip = false, unbroken = false } = {}) {
    scatterBand(f);
    releaseFoeBatch(f);
    f.dead = true;
    f.fleeing = false;
    f.escaped = true;
    f.yielded = null;
    if (f.ai?.detected) setEnemyAlert(playerEntity, false);
    const r = revenantDeed(playerEntity, f.entity, 'fled', { mobileType: f.mobileType, gender: f.gender, rec: f, archive: f.archive, unbroken, slip });
    if (r) revenantSay(slip ? slipEvent(playerEntity, r, { archive: f.archive }) : unbroken ? revenantUnbrokenEvent(r, playerEntity?.name, { archive: f.archive }) : revenantEscapeEvent(r, playerEntity?.name, { archive: f.archive }), say);
  }
  function routFoe(f) {
    scatterBand(f);
    releaseFoeBatch(f);
    f.dead = true;
    f.escaped = true;
    if (f.ai?.detected) setEnemyAlert(playerEntity, false);
    const r = revenantRouted(playerEntity, f);
    if (r) revenantSay(revenantRoutedEvent(r, { archive: f.archive }), say);
  }
  function withdrawStale(f) {
    const id = f.entity.revenant.id;
    for (const g of foes) if (g !== f && !g.dead && !g.puppet && g.retinueOf === id) { releaseFoeBatch(g); g.dead = true; }
    releaseFoeBatch(f);
    f.dead = true;
    if (f.ai?.detected) setEnemyAlert(playerEntity, false);
  }
  function signatureFrame(f) {
    const sb = f.entity?.revenant?.sigBlow;
    if (f.ai._sigCall) {
      f.ai._sigCall = null;
      const r = sb && !f._sigCalled ? revenantById(f.entity.revenant.id) : null;
      if (r) { f._sigCalled = true; revenantSay(revenantSignatureEvent(r, sb.noun, { archive: f.archive, playerName: playerEntity?.name }), say); }
    }
    const p = f.ai._blowPyre;
    if (p) {
      f.ai._blowPyre = null;
      if (sb?.kind === 'pyre') {
        audio?.play3dId?.(SPELL_CAST_SOUND[sb.element] ?? SPELL_CAST_SOUND[4], [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]], 1, { maxDistance: 16 });
        magicHooks?.strikePlayer?.(pyreSpell(sb.name, sb.element, p.mult), f.entity.level ?? 1, f);
      }
    }
  }
  function artFrame(f, playerFeet) {
    revenantArtFrame(f, playerFeet, f._artDoor ??= {
      onMe: () => isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting,
      strike: (sp) => { const h = playerEntity?.health ?? 0; magicHooks?.strikePlayer?.(sp, f.entity.level ?? 1, f); return Math.max(0, h - (playerEntity?.health ?? h)); },
      say: (ev) => revenantSay(ev, say),
      sfx: (el, at) => audio?.play3dId?.(SPELL_CAST_SOUND[el] ?? SPELL_CAST_SOUND[4], [at[0], at[1], at[2]], 1, { maxDistance: 16 }),
      foes: () => foes, rolls,
    });
  }
  function lastStand(f) {
    const ev = beginLastStand(playerEntity, f, { now: Date.now(), clock: tacticsNow(), roar: (s) => beginRoar(f.ai, f.entity, s), rolls });
    const at = [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]];
    const bark = ENEMY_BASICS[f.mobileType]?.barkSound;
    if (bark != null) audio?.play3d?.(bark, at, 1, { maxDistance: 24, pitch: 0.6 });
    shake?.(0.8);
    if (ev) revenantSay(ev, say);
    if (ev && (f.entity.revenant.rank | 0) >= 5) rallyBand(f);
  }
  function standBand(f, members, { portal = false } = {}) {
    const id = f?.entity?.revenant?.id;
    if (!id || f.dead || !members?.length || !collider) return [];
    const room = Math.max(0, encounterRoom());
    const r = revenantById(id);
    const name = r ? bandName(r) : null;
    const campId = f.entity.campId ?? (f.entity.campId = newCampId());
    const at = [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]];
    const stands = [];
    for (const m of members.slice(0, room)) {
      const env = placeFoeEnv({ collider, playerFeet: [at[0], at[1] + 0.9, at[2]], playerYawRad: Math.random() * Math.PI * 2, fovDegrees: 0, isOccupied: entityOccupancy((g) => g.ai?.feet ?? g.feet, () => [...foes, ...spawning], null) });
      let spot = null;
      for (let i = 0; i < 4 && !spot; i++) spot = placeFoeFreely(env, { minDistance: 1, maxDistance: BAND_SPACING, lineOfSightCheck: false });
      if (!spot) continue;
      const fly = (ENEMY_BASICS[m.mobileType]?.behaviour ?? 'General') === 'Flying';
      const feet = [spot.x, fly ? spot.y + 1.5 : spot.y, spot.z];
      if (portal) portals.open(feet);
      stands.push(spawnFoe(m.mobileType, feet, { yaw: f.ai.yaw, level: m.level, champion: null, eliteFoe: false, transient: true }).then((g) => {
        if (!g) return null;
        g.retinueOf = id;
        if (g.entity) { g.entity.retinueOf = id; g.entity.campId = campId; g.entity.bandName = name; }
        if (portal) g.portalFx = { dir: 'in', at: Date.now(), delay: 220, ms: 640 };
        return g;
      }).catch(() => null));
    }
    return stands;
  }
  function scatterBand(f) {
    const id = f?.entity?.revenant?.id;
    if (!id) return 0;
    let n = 0;
    for (const g of foes) {
      if (g === f || g.dead || g.puppet || g.retinueOf !== id || g.scattering) continue;
      g.scattering = true;
      g.ai.flee(f.ai.feet, BAND_SCATTER_S);
      n++;
    }
    if (n) say?.(`The ${(bandWord(f.mobileType) ?? 'band').toLowerCase()} scatters.`);
    return n;
  }
  function rallyBand(f) {
    const id = f.entity.revenant.id;
    const live = foes.filter((g) => g !== f && !g.dead && !g.puppet && g.retinueOf === id && !g.scattering);
    for (const g of live) { g.ai.target = f.ai.target ?? PLAYER_TARGET; g.ai.makeHostileToPlayer?.(undefined, f.ai.feet); }
    if (live.length) return live.length;
    return standBand(f, bandMembers(revenantById(id), wildEncounterLevel(playerEntity), RALLY_KIN), { portal: true }).length;
  }
  function tearAway(f) {
    if (isLocalPlayerTarget(f.ai?.target) && f.ai?.detected) setEnemyAlert(playerEntity, false);
    scatterBand(f);
    beginTearAway(f, () => escapeFoe(f, { unbroken: true }));
    audio?.play3d?.(SOUND.Burning, [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]], 0.8, { maxDistance: 16 });
  }

  // ── REVENANT-FATE: beaten, it yields; judged, it burns or is sworn ─────────────────────────────────────────────
  function yieldFoe(f) {
    if (isLocalPlayerTarget(f.ai?.target) && f.ai?.detected) setEnemyAlert(playerEntity, false);
    const ev = beginYield(playerEntity, f, { now: Date.now(), rolls });
    scatterBand(f);
    if (f.ai) { f.ai.velX = 0; f.ai.velZ = 0; }
    if (f.ai?.flies && collider) { const g = floorLanding(collider, [f.ai.feet[0], f.ai.feet[1] + 0.1, f.ai.feet[2]]); if (g && g[1] < f.ai.feet[1]) f.ai.feet[1] = g[1]; }
    audio?.play3d?.(SOUND.BodyFall, [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]], 0.8, { maxDistance: 16 });
    if (ev) revenantSay(ev, say);
  }
  function fateFor(f) {
    if (!f || f.dead || !f.yielded || !foes.includes(f)) return null;
    return fateModel(playerEntity, f, { choose: (id) => chooseFate(f, id) });
  }
  function chooseFate(f, id) {
    if (!f?.yielded || f.dead) return false;
    const at = [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]];
    if (id === 'kill') {
      renownFoeStruck(f);
      const ev = beginExecution(playerEntity, f, { now: Date.now(), rolls });
      audio?.play3d?.(SOUND.SwingLowPitch, at, 1, { maxDistance: 16 });
      shake?.(1.4);
      if (ev) revenantSay(ev, say);
      return true;
    }
    if (id === 'spare') {
      const s = beginSpare(playerEntity, f, { now: Date.now(), rolls });
      if (!s) return false;
      portals.open(at);
      revenantSay(s.event, say);
      return true;
    }
    return false;
  }
  function fateFrame(f, dt, playerFeet, eye) {
    const now = Date.now();
    if (f.executing) {
      const st = executionStep(f, now);
      f._mout = kneelPose(f, eye, now);
      if (st === 'burst') executionBurst(f);
      else if (st === 'done') executionDone(f);
      return;
    }
    if (f.sparing) {
      f._mout = f.mobile?.heldPose ? f.mobile.heldPose('idle', 0, f.ai.yaw, f.ai.feet, eye ?? f.ai.feet) : f._mout;
      if (spareDone(f, now)) questPoolOps.removeFoe(f);
      return;
    }
    if (yieldStep(f, playerFeet, dt * 1000) === 'slip') { escapeFoe(f, { slip: true }); return; }
    f._mout = kneelPose(f, eye, now);
  }
  function executionBurst(f) {
    const mark = ENEMY_BASICS[f.mobileType]?.bloodIndex ?? 0;
    const max = f.entity?.maxHealth || 100;
    hitEffects?.showBloodSplash(mark, f.ai._centre?.() ?? f.ai.feet, null, { ...bloodHit(max * 4, f.entity, { fromPlayer: true, weapon: { templateIndex: 126 } }), markIndex: mark });
    audio?.play3d?.(SOUND.Hit2, [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]], 1, { maxDistance: 20 });
    audio?.play3d?.(SOUND.Burning, [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]], 0.7, { maxDistance: 20 });
    shake?.(3);
    f._hfAt = performance.now() / 1000;
  }
  function executionDone(f) {
    const feet = collider ? floorLanding(collider, [f.ai.feet[0], f.ai.feet[1] + 0.1, f.ai.feet[2]]) : [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]];
    const trap = attemptSoulTrap(f.entity, f.mobileType, playerEntity.items, Math.random());
    if (trap.alert && trap.alert !== 'trapNoneEmpty') say?.(SOUL_TRAP_TEXT[trap.alert]);
    if (!isClassEnemyId(f.mobileType) && isAzurasStarEquipped(playerEntity) && fillEmptyTrap(playerEntity.items, f.mobileType, { azurasStarOnly: true })) say?.(SOUL_TRAP_TEXT.trapSuccess);
    reportPlayerKill(f.entity, { kind: 'melee' });
    renownFoeDied(f);
    raiseEnemyDeath(f.entity, { rolls, luck: liveStat(playerEntity, 'luck') });
    scatterBand(f);
    const items = finishExecution(playerEntity, f);
    releaseFoeBatch(f);
    f.dead = true;
    f.executed = true;
    f.executing = null;
    if (typeof dropLoot === 'function' && items.length) { try { dropLoot(items, feet); playRareDrop?.(audio, feet, items); } catch (e) { console.warn('[revenant] the pile would not drop', e?.message ?? e); } }
    else if (items.length) { f.entity.items = items; f.corpse = true; f._diedAt = _now(); mintCorpse(f); }
  }
  const companionFx = {
    arrive(rec) { if (!rec?.ai) return; portals.open(rec.ai.feet); rec.portalFx = { dir: 'in', at: Date.now(), delay: 220, ms: 640 }; },
    leave(rec, done) {
      if (!rec?.ai || rec.dead) { done(); return; }
      portals.open(rec.ai.feet);
      rec.portalFx = { dir: 'out', at: Date.now(), delay: 180, ms: 600 };
      rec.leaving = { at: Date.now(), done };
    },
    jump(rec, from) {
      if (!rec?.ai) return;
      portals.open(from, { short: true });
      portals.open(rec.ai.feet, { short: true, quiet: true });
      rec.portalFx = { dir: 'in', at: Date.now(), delay: 140, ms: 480 };
    },
  };
  // Portal hand-offs run after the enemy loop; a lift splices the list and would skip the next one.
  const _leftDone = [];
  function leavingFrame(f, eye) {
    f._mout = f.mobile?.heldPose ? f.mobile.heldPose('idle', 0, f.ai.yaw, f.ai.feet, eye ?? f.ai.feet) : f._mout;
    if (Date.now() - f.leaving.at >= 900) { _leftDone.push(f, f.leaving.done); f.leaving = null; }
  }
  function runLeftDone() {
    for (let i = 0; i < _leftDone.length; i += 2) { const f = _leftDone[i]; try { _leftDone[i + 1](); } catch { questPoolOps.removeFoe(f); } }
    _leftDone.length = 0;
  }
  function update(dt, playerFeet, eye, senses = {}) {
    cromCombat.begin(dt, foes);
    _net?.grants?.tick();
    _ecvT += dt; _lastPlayerHeight = senses.playerHeight ?? CAPSULE_HEIGHT;
    if (eye) _eye = eye;
    portals.tick(_eye);
    hitEffects?.bleed?.(dt, foes, foeBleedView);
    corpsePrefabs.frame(foes, dt);
    tickCorpseMarkers(corpseBatches, dt);
    _peerFrame++;
    const _bossS = tickBossClock(performance.now(), !(dt > 0));
    spaceFoes(foes, collider, foeFrameDt(dt));
    for (const f of foes) {
      // Updates before the dead skip: the kill credit lands on the update after health hits zero.
      f.questBehaviour?.update();
      if (f._keptTag || f.questBehaviour) keptKillTick(f);
      if (f.dead) continue;
      const cromHold = cromCombat.frame(f, dt, playerFeet, senses.playerHeight ?? CAPSULE_HEIGHT,
        entityIsParalyzed(f.entity) || f.yielded || f.executing || f.sparing || f.leaving || (f.ai.staggerUntil > tacticsNow()), playerEntity.health > 0, _targetFeet(f, playerFeet));
      if (!f.puppet && f.entity.bossWrathFrom != null && bossTraitsTick(f.entity, _bossS) === 'wrath') say?.(bossWrathLine(foeTitle(f.entity, enemyDisplayName(f.mobileType)) ?? ''));
      if (f.puppet) {
        const edge = puppetStep(f, dt);
        const _pb = f.ai._tac?.puppet ? puppetBlowTurn(f.ai, playerFeet) : NO_PUPPET_BLOW;
        f.ai.targetIsLocalPlayer = f._pupMine;
        if (f._pupMine) {
          f.ai._senses?.(playerFeet, null);
          if (f.ai.inSight && f.ai.detected) setEnemyAlert(playerEntity, true, currentMinute());
        }
        const _pupParalyzed = entityIsParalyzed(f.entity);
        const pc = f._pup?.cast;
        if (pc != null) {
          const sp = recipientIsMe(f, pc.at) ? (f.entity.spells?.find((x) => (x.index | 0) === pc.s) ?? null) : null;
          if (sp && !_pupParalyzed && puppetCastInBand(f, sp) && blowAllowed(f)) castSpellFrom(f, sp, playerFeet, true); else f._castPending = true;
          f._pup.cast = null;
        }
        f._mout = f.mobile.update(dt, { moving: f.ai.moving, striking: edge && !f.attack.firedRanged, rangedStriking: edge && !!f.attack.firedRanged, hurting: f.ai.hurtKnock || _pb.staggered, casting: !!f._castPending, hold: _pb.hold }, f.ai.yaw, f.ai.feet, eye);
        if ((f._pupYield || f._pupExec) && f.mobile.heldPose) f._mout = f.mobile.heldPose('hurt', -1, f.ai.yaw, f.ai.feet, eye ?? f.ai.feet);
        else if (f._pupSpare && f.mobile.heldPose) f._mout = f.mobile.heldPose('idle', 0, f.ai.yaw, f.ai.feet, eye ?? f.ai.feet);
        if (f._pupSpare && !f._pupSpareGate) { f._pupSpareGate = true; portals.open(f.ai.feet, { quiet: true }); }
        f._castPending = false;
        f.quietVoice = f.mobileType === KNIGHT_CITY_WATCH && !!oneVoice();
        if (edge && f.ai._tac?.state !== 'windup') playEnemyClip(audio, f.sounds.attack(), f.ai.feet, acuteHearingMultiplier(playerEntity));
        tellCues(f, audio, acuteHearingMultiplier(playerEntity));
        if (!f.quietVoice) tickEnemySound(f.sounds, f.ai.feet, playerFeet, dt, { audio, collider, hearing: acuteHearingMultiplier(playerEntity), companion: f.companion != null });
        const _blowMine = f._pupBlowAt != null && recipientIsMe(f, f._pupBlowAt);
        if (!_blowMine) f.mobile.doMeleeDamage = false;
        if (!f._pupBlowAt) f.mobile.shootArrow = false;
        if (_blowMine && !_pupParalyzed && f.mobile.doMeleeDamage) {
          f.mobile.doMeleeDamage = false;
          if (blowAllowed(f)) resolveFoeMeleeVsPlayer(f, playerFeet);
        }
        else if (f._pupBlowAt && !_pupParalyzed && f.mobile.shootArrow && onArrow) {
          f.mobile.shootArrow = false;
          const _at = _blowMine ? PLAYER_TARGET : peerCandidate(f._pupBlowAt === '.' ? f.puppet : f._pupBlowAt);
          if (_at) {
            const from = enemyArrowOrigin(f.ai);
            const aim = targetAimPoint(_at, playerFeet, senses.playerHeight ?? CAPSULE_HEIGHT);
            const dir = arrowAimDirection(enemyTransformPoint(f.ai), aim, { targetIsPlayer: _blowMine, playerCrouching: !!senses.playerCrouching });
            onArrow(from, dir, f, _blowMine ? null : _at);
          }
        }
        continue;
      }
      if (revenantStale(f.entity)) { withdrawStale(f); continue; }
      if (f.yielded || f.executing || f.sparing) { fateFrame(f, dt, playerFeet, eye); continue; }
      if (f.leaving) { leavingFrame(f, eye); continue; }
      const _fParalyzed = entityIsParalyzed(f.entity);
      applyEnemyMotorEffectFlags(f.ai, f.entity);
      const _fPaused = !!(f.mobile?.isPlayingOneShot() && f.mobile.oneShotPauseActionsWhilePlaying());
      if (groundStands && !groundStands(f.ai.feet[0], f.ai.feet[2])) f.ai.holdFrame(); else f.ai.update(foeFrameDt(dt), playerFeet, _armed(f, senses), _fParalyzed, _fPaused || cromHold);
      const _flee = f.fleeing || (!f._fleeRolled && revenantFleeHealth(f.entity)) ? revenantFleeStep(f, playerFeet, { onMe: () => isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting, dt: foeFrameDt(dt) }) : null;
      if (f.entity.revenant?.id) artFrame(f, playerFeet);
      if (_flee === 'escape') { escapeFoe(f); continue; }
      if (_flee === 'start') revenantSay(revenantFleeEvent(f.entity, foeTitle(f.entity, enemyDisplayName(f.mobileType)), { gender: f.gender, archive: f.archive, playerName: playerEntity?.name }), say);
      else if (_flee === 'cornered') revenantSay(revenantCorneredEvent(f.entity, foeTitle(f.entity, enemyDisplayName(f.mobileType)), { gender: f.gender, archive: f.archive, playerName: playerEntity?.name }), say);
      if (_flee === 'start' || _flee === 'run') { fleeWalk(f, dt, eye); continue; }
      if (f.scattering) {
        if (!(f.ai.fleeLeft > 0)) { releaseFoeBatch(f); f.dead = true; f.escaped = true; continue; }
        fleeWalk(f, dt, eye); continue;
      }
      if (f.entity.revenant && !f._taunted && f.ai.inSight && (isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting)
        && Math.hypot(playerFeet[0] - f.ai.feet[0], playerFeet[2] - f.ai.feet[2]) < REVENANT_TAUNT_DISTANCE) {
        f._taunted = true;
        const r = revenantById(f.entity.revenant.id);
        if (r) revenantSay(revenantTauntEvent(r, playerEntity?.name, { archive: f.archive }), say);
      }
      if (f.roaring) roarStep(f);
      if (f.ai._sigCall || f.ai._blowPyre) signatureFrame(f);
      if (f.entity.revenant?.id && !f._flinched) { const ev = revenantFlinch(f, { archive: f.archive }); if (ev) revenantSay(ev, say); }
      const _tgt = _targetFeet(f, playerFeet);
      applyFoeFallDamage(f, { audio, hitEffects, damage: damageFoe, mark: true });
      // The cull measures to the player; ai._dist is the distance to the selected target.
      const _playerDist = Math.hypot(playerFeet[0] - f.ai.feet[0], playerFeet[1] - f.ai.feet[1], playerFeet[2] - f.ai.feet[2]);
      if (_playerDist > ROUT.DISTANCE && revenantRoutable(f)) { routFoe(f); continue; }
      const _relentless = f.entity?.revenant?.edge?.relentless === true && f.ai.isHostile;
      const _cullAt = f.entity?.zoneGiant != null ? WILD_GIANT_CULL_M : f.campId != null ? CAMP_CULL_DISTANCE : ENCOUNTER_CULL_DISTANCE;
      if (!f.placed && !f.managed && !f.refugee && _playerDist > _cullAt && !(f.ai.detected && f.ai.targetIsLocalPlayer !== false) && !(_qTag(f) && partyNearFoe(f, _cullAt)) && !_relentless) {
        releaseFoeBatch(f);
        f.dead = true;
        f.questBehaviour?.notifyDestroyed();
        continue;
      }
      if (isLocalPlayerTarget(f.ai.target) && f.ai.inSight && f.ai.detected) setEnemyAlert(playerEntity, true, currentMinute());
      f.mobile.frameSpeedDivisor = foeFrameSpeedDivisor(f.entity);
      if (f.mobileType === WERERAT && !_fParalyzed && !_fPaused && _tgt) callWereratRats(f, {
        collider, isOccupied: entityOccupancy((g) => g.ai?.feet, () => foes, playerFeet), say, targetFeet: _tgt,
        spawn: (type, feet) => spawnFoe(type, feet, { feetGiven: true, loose: true, transient: true, grantKind: 'loose', eliteFoe: false, champion: null }),
      });
      if (!cromwarkProfile(f.mobileType) && !_fParalyzed && _tgt) f.attack.update(foeFrameDt(dt), f.ai, _tgt, _fPaused);
      f._castPending = false;
      const _castTargetEntity = isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting
        ? playerEntity : (f.ai.target?.entity ?? PEER_CAST_TARGET);
      if (!cromwarkProfile(f.mobileType) && _tgt && f.caster && !_fParalyzed && !_fPaused && f.ai.isHostile) {
        const dec = f.caster.update(foeFrameDt(dt), f.ai, f.attack, _tgt, _castTargetEntity);
        if (dec) castSpellFrom(f, dec.spell, playerFeet, false, { aimAt: castAimAt(f, playerFeet) });
      }
      tryLanguagePacification(f.ai, f.entity, f.mobileType, playerEntity, {
        sheathed: playerWeaponSheathed(),
        enemyLanguageSkill, calculateEnemyPacification,
        say: say ?? (() => {}),
      });
      tickEnemySound(f.sounds, f.ai.feet, playerFeet, dt, { audio, collider, hearing: acuteHearingMultiplier(playerEntity), companion: f.companion != null });
      const seq = f.attack.swingSeq;
      const strikeEdge = seq !== f._swingSeq;
      f._swingSeq = seq;
      if (strikeEdge) { f._atkA = bumpAtkCount(f._atkA, f.attack.firedRanged); f._atkB = wireRecipient(f.ai.target); }
      if (strikeEdge && f.ai._blowHold !== true) playEnemyClip(audio, f.sounds.attack(), f.ai.feet, acuteHearingMultiplier(playerEntity));
      f.seducer?.update(foeFrameDt(dt), isLocalPlayerTarget(f.ai.target) || !f.ai._armedTargeting);
      if (f.seducer) f.ai.flies = f.mobile.basics.behaviour === 'Flying' || f.mobile.basics.behaviour === 'Spectral';
      f._mout = f.mobile.update(dt, {
        moving: f.ai.moving,
        striking: strikeEdge && !f.attack.firedRanged,
        rangedStriking: strikeEdge && !!f.attack.firedRanged,
        hurting: f.ai.hurtKnock || f.ai.staggered,
        casting: !!f._castPending,
        hold: f.ai._blowHold,
      }, f.ai.yaw, f.ai.feet, eye);
      tellCues(f, audio, acuteHearingMultiplier(playerEntity));
      if (!cromwarkProfile(f.mobileType) && !_fParalyzed && f.mobile.doMeleeDamage && _tgt) {
        f.mobile.doMeleeDamage = false;
        const _foeTarget = f.ai._armedTargeting && f.ai.target && !isPlayerTarget(f.ai.target)
          ? f.ai.target : null;
        if (_foeTarget) {
          const fdx = _tgt[0] - f.ai.feet[0], fdz = _tgt[2] - f.ai.feet[2];
          const fwpn = chooseEnemyWeapon(dropWeaponIfTargetImmune(f.entity.weapon, _foeTarget.entity), ENEMY_BASICS[f.mobileType]);
          const ffwd = [Math.sin(f.ai.yaw), 0, Math.cos(f.ai.yaw)];
          if (blowConnects(f.ai, meleeHitConnects(f.ai._dist, f.ai.inSight, withinYaw(f.ai.yaw, fdx, fdz, MELEE_HIT_YAW_DEG)))) {
            applyDamageToNonPlayer(f, _foeTarget, {
              weapon: fwpn, direction: ffwd, rolls,
              calculateAttackDamage: _foeTarget.civilian || _foeTarget.starWard ? QUARRY_BLOW : calculateAttackDamage,
              dealDamage: (t, d) => { d = blowScaled(f.ai, d); return t.hurtFromFoe ? t.hurtFromFoe(d, ffwd, f) : damageFoe(t, d, null, ffwd); },
              audio, hitEffects,
              onInflictPoison: (att, tgt, pt) => inflictPoison(tgt, pt, false, { currentMinute: Math.floor(currentMinute()) }),
              say,
            });
          } else {
            audio?.play3d?.(enemyMissSound(fwpn), [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]], 1, { maxDistance: 16 });
          }
          const fv = enemyAttackVoice(f);
          if (fv && fv.clip >= 0) audio?.play3d?.(fv.clip, [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + fv.pitchLift });
        }
        else if (isPeerTarget(f.ai.target)) {          const pv = enemyAttackVoice(f);
          if (pv && pv.clip >= 0) audio?.play3d?.(pv.clip, [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + pv.pitchLift });
        }
        else resolveFoeMeleeVsPlayer(f, playerFeet);
      }
      // Melee resolves first and the arrow is the else-if, like DFU's attack update.
      else if (!_fParalyzed && f.mobile.shootArrow && _tgt && onArrow) {
        f.mobile.shootArrow = false;
        const from = enemyArrowOrigin(f.ai);
        const aim = _targetAim(f, playerFeet, senses.playerHeight ?? CAPSULE_HEIGHT);
        const _at = f.ai.target ?? PLAYER_TARGET, _atPlayer = isLocalPlayerTarget(_at);
        const shot = takeAimedShot(f.ai);
        const dir = aimedDirection(arrowAimDirection(enemyTransformPoint(f.ai), aim, { targetIsPlayer: _atPlayer, playerCrouching: !!senses.playerCrouching }), shot);
        onArrow(from, dir, f, _atPlayer ? null : _at, aimedArrowMeta(shot));
      }
    }
    if (_leftDone.length) runLeftDone();
    body.update(playerFeet);
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dead && !foes[i].corpse) foes.splice(i, 1);
  }

  // A puppet's dose rides the blow to its owner, whose enemy rolls its own saving throw there.
  function poisonFoe(f, pt) {
    if (!f) return null;
    if (f.puppet) { f._divertPt = pt; return null; }
    return inflictPoison(f.entity, pt, false, { rolls, currentMinute: Math.floor(currentMinute()) });
  }
  function resolvePlayerHit(playerWeapon, eye, lookDir, playerFeet, inViewFn, onHitSound, { swing = null } = {}) {
    const live = dropFateHeld(foes.filter((f) => !f.dead && !sparedBySwing(f)));
    if (!live.length) return false;
    const canSee = (f) => {
      const c = [f.ai.feet[0], f.ai.feet[1] + (f.ai.height ?? CAPSULE_HEIGHT) / 2, f.ai.feet[2]];
      const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
      const dist = Math.hypot(dx, dy, dz);
      const l = dist || 1;
      const hit = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
      return { dist, inView: inViewFn ? inViewFn(c) : false, losClear: !Number.isFinite(hit) || hit >= dist - 1e-3 };
    };
    let any = false;
    if (!swing?.voiced) {
      if (swing) swing.voiced = true;
      const grunt = playerAttackGrunt(playerEntity, false, rolls);
      if (grunt && grunt.clip >= 0) audio?.playOneShot?.(grunt.clip, 1, 1 + grunt.pitchLift);
      { const v = lycanthropeAttackVoice(playerEntity, rolls); if (v != null) audio?.playOneShot?.(v, 1); }
    }
    for (const { foe, damage } of playerWeapon.resolveHit(live, playerEntity, canSee, rolls,
      (f) => backstabChanceOf(playerEntity, isBackFacing(f.ai.yaw, f.ai.feet, eye), f), say,
      (f, pt) => poisonFoe(f, pt))) {
      any = true;
      if (damage > 0) {
        onHitSound?.(foe);
        hitEffects?.showBloodSplash(ENEMY_BASICS[foe.mobileType]?.bloodIndex ?? 0,
          bloodCentre(foe.ai.feet, foe.ai.height), null, bloodHit(damage, foe.entity, { fromPlayer: true, weapon: playerWeapon.strikingWeapon, swing: playerWeapon.machine?.state, forward: lookDir }));
        const pain = enemyPainVoice(foe, damage);
        if (pain && pain.clip >= 0) audio?.play3d?.(pain.clip, [foe.ai.feet[0], foe.ai.feet[1] + 0.9, foe.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + pain.pitchLift });
        damageFoe(foe, damage, playerFeet, lookDir, { weapon: playerWeapon.strikingWeapon, abilityControl: playerWeapon.techniqueBlow?.control });
      } else {
        const snd = zeroDamageHitSound({
          weapon: playerWeapon.strikingWeapon, arrowHit: false,
          parrySounds: !!ENEMY_BASICS[foe.mobileType]?.parrySounds, roll: rolls(),
        });
        if (snd?.at === 'enemy') audio?.play3d?.(snd.sound, foe.ai.feet, 1.1, { maxDistance: 16 });
        else if (snd) audio?.playOneShot?.(snd.sound, 1.1);
        attackFromPlayer(foe, playerFeet);
      }
      playerWeaponHitEntity(playerEntity, foe.entity, { mobileType: foe.mobileType, damage });
    }
    return any;
  }

  // Stable across puppet splices, where a list index would name another body.
  const idOf = (f) => (f.uid ??= _nextUid++);
  const corpseLens = {
    isCorpse: (f) => !!f.corpse && !!f.entity && (!f.puppet || body.isTarget(f)),
    idOf,
    // The ground point the marker landed on, not the death spot; a flyer's body lies below it.
    feetOf: (f) => f.corpseMarker?.pos ?? f.ai?.feet ?? null,
  };
  function lootTargets() {
    return corpseLootTargets(foes, 'foeCorpse', corpseLens);
  }
  const hoverName = (key) => {
    const e = corpseEntryFor(foes, key, 'foeCorpse', corpseLens);
    const word = e ? { title: corpseName(properName(e.entity) ?? championName(e.entity, corpseEntityName(e.mobileType))) } : null;
    return word && e.puppet ? body.named(e, word) : word;
  };
  const hoverContents = (key) => {
    const e = corpseEntryFor(foes, key, 'foeCorpse', corpseLens);
    return e ? (e.puppet ? body.contents(e) : corpseContents(e)) : null;
  };
  // The ray box matches pickFoeAlong's, so the plaque and the press agree on what the ray hits.
  function liveTargets() {
    return liveFoeTargets(foes, 'mobileFoe', { idOf });
  }
  const liveHoverName = (key) => {
    const f = liveFoeFor(foes, key, 'mobileFoe', { idOf });
    if (!f) return null;
    const t = mobileEntityName(liveEntityName(f, enemyDisplayName(f.mobileType)), { hostile: !!f.ai?.isHostile && !f.yielded && !f._pupYield });
    return t ? { title: f.yielded || f._pupYield ? `${t} - beaten` : t, subs: questFoeSubs(f) } : null;
  };
  function takeLoot(key, say2 = () => {}, openWindow = null) {
    const uid = Number(key.split(':')[1]);
    const f = foes.find((x) => x.uid === uid);
    if (f?.puppet) return body.takePuppet(f, say2, openWindow);
    const r = openCorpseLoot(f, { playerEntity, say: say2, openWindow: body.windowFor(f, openWindow) });
    body.afterTake(f);
    return r;
  }

  let _npcLane = null;
  const _npcStood = [];
  let _npcOffered = false;

  function batches() {
    const out = [];
    const ecvOn = combatVisualsOn();
    const npcLane = wantNpcBodies() ? (_npcLane ??= (makeNpcBodies ? makeNpcBodies() : createHostNpcBodies({ renderer, collider: () => collider }))) : null;
    if (!npcLane && _npcLane) { _npcLane.destroy(); _npcLane = null; }
    _npcStood.length = 0;
    npcLane?.begin();
    _npcOffered = !!npcLane;
    for (const f of foes) {
      if (f.dead || !f._mout) continue;
      const ecv = foeDraw(f, ecvOn, _ecvT);
      if (ecv.kind === 'hidden') continue;
      f.batch.conceal = ecv.kind === 'conceal' ? ecv.visual : null;
      setBatchHitFlash(f.batch, foeHitFlash(f, performance.now() / 1000));
      const titanheart = cromwarkTitanheart(f.entity);
      const wardGlow = f.wardRole >= 3 ? CROMWARK_WARD_GLOW : (f.wardRole && cromwarkWardSource(f, foes) ? CROMWARK_WARDED_GLOW : null);
      setBatchGlint(f.batch, titanheart ? CROMWARK_TITAN_GLOW : wardGlow ?? foeGlint(f.ai, undefined, prefersReducedMotion()) ?? lastStandGlint(f.entity));
      setBatchEliteGlow(f.batch, titanheart ? 0 : eliteGlow(f.entity, performance.now() / 1000, (f.seq * 1.7) % 6.28), performance.now() / 1000);
      { const tn = blightFoeTint(!cromwarkPeace(wildZoneKind()) && f.companion == null && f.entity?.team !== 'PlayerAlly' && f.ai?.isHostile !== false); if (tn || f.batch.tint === CROMWARK_FOE_TINT) f.batch.tint = tn ?? undefined; }
      const _dv = f.executing || f.sparing || f.portalFx ? fateDissolve(f, Date.now()) : f._pupExec ? fateDissolve({ executing: { at: f._pupExec } }, Date.now()) : f._pupSpare ? fateDissolve({ sparing: { at: f._pupSpare } }, Date.now()) : null;
      if (!_dv && f.portalFx && f.portalFx.dir === 'in') f.portalFx = null;
      setBatchDissolve(f.batch, _dv ? _dv[0] : 0, _dv ? _dv.slice(1) : undefined);

      const o = f._mout;
      const rkey = `${o.record}#${o.frame}`;
      if (!renderer.textures.has(`${f.archive}_${rkey}`)) uploadRecordFrame(f.archive, o.record, o.frame);
      const sz0 = mobileBillboardSize(f.tex, o.record);
      const szE = (titanheart ? CROMWARK_TITAN_SIZE : eliteSize(f.entity)) * lastStandSize(f.entity);
      const szG = szE * wildGiantSize(f.entity) * (cromwarkProfile(f.mobileType)?.scale ?? 1);
      const sz = szG === 1 ? sz0 : { w: sz0.w * szG, h: sz0.h * szG };
      f.batch.record = rkey;
      const _sd = f.ai?.seatDraw?.() ?? (f.puppet && _puppetSeatDraw ? _puppetSeatDraw(f) : null), _sg = _sd?.g > 1 ? _sd.g : 1;
      f.batch.size = { w: (o.flip ? -sz.w : sz.w) * _sg, h: sz.h * _sg };
      if (_sg > 1) { f.batch.noShadow = true; f._seatShadow = true; } else if (f._seatShadow) { f._seatShadow = false; if (!f.batch.dissolve?.[4]) f.batch.noShadow = undefined; }
      const _bh = f.mobile.basics.behaviour ?? 'General';
      if ((_bh === 'Flying' || _bh === 'Aquatic') && f.idleH !== undefined) {
        const org = f._origin ?? (f._origin = [0, 0, 0]);
        org[0] = f.ai.feet[0]; org[1] = spriteOriginY(f.ai.feet[1], f.idleH, sz.h, _bh); org[2] = f.ai.feet[2];
        f.batch.origin = org;
      } else f.batch.origin = _sg > 1 ? _sd.feet : f.ai.feet;
      applyMotion(f.batch, f, tacticsNow());   // a poses-mode kit enemy's code motion (bestiary/motion.js)
      f.batch.castOnly = false;
      if (npcLane && _sg === 1 && isBodyFoe(f)) { npcLane.stand('foe', foeActor(f, idOf(f), { scale: szG }), f.batch.conceal ?? null, f.batch.hitFlash || 0, foeFx(f)); _npcStood.push(f); }
      out.push(f.batch);
    }
    for (const c of corpseBatches) c.batch.castOnly = false;
    if (npcLane) for (const f of foes) if (f.dead && f.corpse && !f.corpseDestroyed && isBodyFoe(f) && f.ai) { npcLane.stand('foe', foeActor(f, idOf(f), { scale: eliteSize(f.entity) * wildGiantSize(f.entity) }), null, 0, foeFx(f, f.corpseMarker?.batch)); _npcStood.push(f); }
    return [...out, ...cromCombat.batches(), ...corpseBatches.map((c) => c.batch), ...portals.batches(), ...deathFallBatches(renderer)];   // FEEL2: the falling bodies, the city watch's too
  }

  // Clearing corpse is the destroy: batches() stops drawing it and update's tail splice prunes it.
  function collectPixel(pixelKey) {
    for (let i = corpseBatches.length - 1; i >= 0; i--) {
      if (corpseBatches[i].pixelKey !== pixelKey) continue;
      renderer.destroyBillboardBatch(corpseBatches[i].batch);
      corpseBatches.splice(i, 1);
    }
    for (const f of foes) {
      if (!f.corpse || f.corpsePixelKey !== pixelKey) continue;
      f.corpse = false;
      f.corpseMarker = null;
    }
  }
  function moveCorpse(f, pos) {
    const c = f?.corpseMarker;
    if (!c || !pos) return;
    const b = c.batch;
    b._base ??= [c.pos[0], c.pos[1], c.pos[2]];
    c.pos[0] = pos[0]; c.pos[1] = pos[1]; c.pos[2] = pos[2];
    const o = (b.origin ??= [0, 0, 0]);
    o[0] = pos[0] - b._base[0]; o[1] = pos[1] - b._base[1]; o[2] = pos[2] - b._base[2];
  }
  function removeCorpse(f) {
    if (!f?.dead || f.puppet) return;
    f._gone = true;
    if (f.corpseMarker) { const i = corpseBatches.indexOf(f.corpseMarker); if (i >= 0) { renderer.destroyBillboardBatch(corpseBatches[i].batch); corpseBatches.splice(i, 1); } }
    f.corpse = false; f.corpseMarker = null;
  }
  const corpsePrefabs = createStreetCorpsePrefabs({
    removeCorpse, spawnFoe, renderer, corpseBatches, collider, epoch: () => epoch, currentPixelKey, say: (line) => say?.(line),
    mintMarker: (spec) => mintCorpseMarker({ renderer, getTexture, uploadRecordFrame, ...spec }),
    sendHit: (f, hit) => _net?.onPeerHit?.({ to: f.puppet, k: _owners.get(f.puppet)?.k ?? _net.room?.() ?? null, i: f.seq, ...hit }),
  });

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
    for (const f of _npcStood) { const b = f.dead ? f.corpseMarker?.batch : f.batch; if (b) b.castOnly = lane.has('foe', idOf(f)); }
    renderer.beginCharacterSpriteBatch?.();
    try { lane.draw(canvas, { proj, view, eye }); } finally { renderer.flushCharacterSpriteBatch?.(); }
  }
  function drawVeiledBodies() { _npcLane?.drawVeiled(); }

  function destroy() {
    cromCombat.destroy();
    // The epoch turns first, so spawns and corpse marks still loading see their world is gone.
    epoch++;
    for (const f of foes) releaseFoeBatch(f);
    for (const c of corpseBatches) renderer.destroyBillboardBatch(c.batch);
    corpseBatches.length = 0;
    foes.length = 0;
    corpsePrefabs.destroy();
    _npcLane?.destroy(); _npcLane = null;
    portals.clear();
    for (const s of spawning) s.capped = false;
    _lostSites.clear();
    _owners.clear(); _pupPending.clear(); _pupIndex.clear(); _pupKept.clear();
    _onHccClear?.();
    _onDuelClear?.();
    _onCsaClear?.();
    _onCsaAboardClear?.();
    _onNavalClear?.();
    body.destroy();
  }

  // A body rides the rebuilt ground by dy; its marker is where it is drawn and searched.
  function groundMoved(x0, z0, x1, z1, dy) {
    for (const c of corpseBatches) {
      if (!(c.pos[0] >= x0 && c.pos[0] < x1 && c.pos[2] >= z0 && c.pos[2] < z1)) continue;
      const d = dy(c.pos[0], c.pos[2]);
      if (!d) continue;
      c.pos[1] += d;
      renderer.destroyBatch(c.batch);
      c.batch = renderer.createBillboardBatch(c.archive, c.record, c.size, [c.pos]);
      c.batch.frame = c.anim?.frame ?? 0;
      if (c.elite) markEliteCorpseBatch(c.batch, c.elitePhase, c.boss);
    }
  }

  function offsetAll(offset) {
    cromCombat.offset(offset);
    for (const f of foes) {
      if (!f.ai) continue;
      f.ai.offsetOrigin(offset);
    }
    for (const s of spawning) { s.feet[0] += offset[0]; s.feet[1] += offset[1]; s.feet[2] += offset[2]; }
    portals.offsetAll(offset);
    _npcLane?.offsetAll(offset);
    for (const c of corpseBatches) {
      c.pos[0] += offset[0]; c.pos[1] += offset[1]; c.pos[2] += offset[2];
      renderer.destroyBatch(c.batch);
      c.batch = renderer.createBillboardBatch(c.archive, c.record, c.size, [c.pos]);
      c.batch.frame = c.anim?.frame ?? 0;
      if (c.elite) markEliteCorpseBatch(c.batch, c.elitePhase, c.boss);
    }
  }

  // Positions are saved as natives; the dead, puppets, transient enemies, and revenants are out.
  function snapshotWorld(toNative) {
    return foes.filter((f) => !f.dead && !f.puppet && !f.transient && !f.entity?.revenant).map((f) => {
      const wc = toNative(f.ai.feet);
      return savedSummon(f, {
        mobileType: f.mobileType, gender: f.gender,
        nativeX: wc.x, nativeZ: wc.z, y: f.ai.feet[1], yaw: f.ai.yaw,
        health: f.entity.health, maxHealth: f.entity.maxHealth,
        magicka: f.entity.magicka ?? 0, fatigue: f.entity.fatigue ?? 0,
        items: (f.entity.items ?? []).map((it) => ({ ...it })),
        activeEffects: (f.entity.activeEffects ?? []).map(copyEffectEntry),
        hostile: f.ai.isHostile !== false, encountered: !!f.ai.hasEncounteredPlayer,
        // The live team and the per-mobile copy are saved apart, so a loaded ally stays an ally.
        team: f.entity.team, mobileTeam: f.entity.mobileTeam,
        eliteFoe: !!f.entity.eliteFoe,
        ...(f.entity.wereratCalled ? { wereratCalled: true } : {}),
        ...(bossTraitsOf(f.entity).length ? { traits: bossTraitMask(f.entity.bossTraits), ...(f.entity.bossWard ? { ward: bossWardShare(f.entity) } : {}), ...(f.entity.bossWrath ? { wrath: true } : {}) } : {}),
        champion: f.entity.champion ?? null,
        wabbajackActive: !!f.entity.wabbajackActive,
        specialTransformationCompleted: !!f.mobile?.specialTransformationCompleted,
        questResource: f.questBehaviour?.getSaveData?.() ?? null,
        questMarker: !!f._questMarker,
        placed: !!f.placed,
        site: f.site ?? null, reachSlot: f.reachSlot, titanheart: !!f.entity.titanheart, wardRole: f.wardRole, campId: f.wardRole ? f.campId : undefined,
      });
    });
  }
  function restoreTraits(entity, sf) {
    entity.bossTraits = undefined; entity.bossWard = undefined;
    entity.bossWardShown = Number.isInteger(sf.ward) ? sf.ward / 100 : undefined;
    giveBossTraits(entity, bossTraitsOfMask(sf.traits, entity.raidLeader ? 2 : 1));
    if (sf.wrath === true) markBossWrath(entity);
    entity.bossWardShown = undefined;
  }
  function restoreWorld(saved, fromNative, yOffset = 0, { reviveQuestBehaviour = null, restandQuestFoe = null } = {}) {
    const restoredWardCamps = new Map();
    for (const sf of saved ?? []) {
      if (isRiteSite(sf.site)) continue;
      const [lx, lz] = fromNative(sf.nativeX, sf.nativeZ);
      const questBehaviour = (sf.questResource && reviveQuestBehaviour)
        ? (reviveQuestBehaviour(sf.questResource) ?? null) : null;
      const feet = (questBehaviour && restandQuestFoe?.(questBehaviour, [lx, sf.y + yOffset, lz])) || [lx, sf.y + yOffset, lz];
      spawnFoe(sf.mobileType, feet, { gender: sf.gender, feetGiven: true, questBehaviour, placed: !!sf.placed, eliteFoe: sf.eliteFoe === true, titanheart: sf.titanheart === true, reachSlot: sf.reachSlot ?? null, wardRole: sf.wardRole ?? 0, champion: sf.champion ? championIndex(sf.champion) : null }).then((f) => {
        if (!restoredSummon(f, sf)) return;
        if (f.mobileType === WERERAT) f.entity.wereratCalled = sf.wereratCalled === true;
        if (typeof sf.site === 'string') f.site = sf.site;
        if (f.wardRole && Number.isInteger(sf.campId)) {
          if (!restoredWardCamps.has(sf.campId)) restoredWardCamps.set(sf.campId, newCampId());
          f.campId = f.entity.campId = restoredWardCamps.get(sf.campId);
        }
        if (sf.questMarker === true) f._questMarker = true;
        f.ai.yaw = sf.yaw ?? f.ai.yaw;
        f.entity.maxHealth = sf.maxHealth ?? f.entity.maxHealth;
        f.entity.health = Math.min(sf.health ?? f.entity.health, f.entity.maxHealth);
        if (Number.isInteger(sf.traits) && f.entity.eliteFoe) restoreTraits(f.entity, sf);
        if (sf.magicka != null) f.entity.magicka = sf.magicka;
        if (sf.fatigue != null) f.entity.fatigue = sf.fatigue;
        if (sf.items) f.entity.items = sf.items.map((it) => ({ ...it }));
        if (sf.activeEffects) f.entity.activeEffects = sf.activeEffects.map((a) => ({ ...a }));
        if (sf.hostile != null) f.ai.isHostile = !!sf.hostile;
        if (sf.encountered != null) f.ai.hasEncounteredPlayer = !!sf.encountered;
        // Assigned directly, since spawnFoe's allied flag cannot carry every team value.
        if (sf.team != null) f.entity.team = sf.team;
        if (sf.mobileTeam != null) f.entity.mobileTeam = sf.mobileTeam;
        if (sf.wabbajackActive != null) f.entity.wabbajackActive = !!sf.wabbajackActive;
        // The setter rewrites the mobile's basics copy (flying, corpse, idle); assignment does not.
        if (sf.specialTransformationCompleted && f.mobile) f.mobile.setSpecialTransformationCompleted();
      }).catch((e) => console.error('[encounter] restore failed:', e?.message ?? e));
    }
  }
  function arrowHitFoe(m, target) {
    const f = m.shooterFoe;
    if (!f || f.dead || !target || (target.puppet && f.companion == null && target.companion == null)) return;
    const dir = [...m.dir];
    applyDamageToNonPlayer(f, target, {
      weapon: m.weapon, direction: dir, bowAttack: true, rolls, calculateAttackDamage,
      dealDamage: (t, d) => (t.hurtFromFoe ? t.hurtFromFoe(d, dir, f) : damageFoe(t, d, null, dir)),
      audio, hitEffects,
      onInflictPoison: (att, tgt, pt) => inflictPoison(tgt, pt, false, { currentMinute: Math.floor(currentMinute()) }),
      say,
    });
    if (target.entity?.items) {
      addItem(target.entity.items, bowDamageArrow());
    }
  }

  // The cell's stream.
  const q2 = (v) => Math.round(v * 100) / 100;
  const q3 = (v) => Math.round(v * 1000) / 1000;
  function setNet(net) { _net = net ?? null; }
  const watchList = () => (_net?.watch?.list?.() ?? []);
  const _grantPool = {};
  const watchOf = (i) => watchList().find((g) => g.seq === i) ?? null;
  function setOnSites(fn, sprungOf = null) { _onSites = typeof fn === 'function' ? fn : null; _sprungOf = typeof sprungOf === 'function' ? sprungOf : null; }
  function removeSiteFoes(site) {
    _lostSites.add(site);
    dropSiteFoes(site);
  }
  function dropSiteFoes(site) { for (const f of [...foes]) if (f.site === site && !f.puppet) questPoolOps.removeFoe(f); }
  function reclaimSite(site) { _lostSites.delete(site); }
  function setOnCamps(fn) { _onCamps = typeof fn === 'function' ? fn : null; }
  function setOnHcc(fn, onClear = null) { _onHcc = typeof fn === 'function' ? fn : null; _onHccClear = typeof onClear === 'function' ? onClear : null; }
  function setOnRide(fn) { _onRide = typeof fn === 'function' ? fn : null; }
  function setPuppetSeatDraw(fn) { _puppetSeatDraw = typeof fn === 'function' ? fn : null; }
  function setOnBands(fn) { _onBands = typeof fn === 'function' ? fn : null; }
  function setOnSeaRaiders(fn) { _onSeaRaiders = typeof fn === 'function' ? fn : null; }
  function setOnRaids(fn) { _onRaids = typeof fn === 'function' ? fn : null; }
  function setOnCsa(fn, onClear = null) { _onCsa = typeof fn === 'function' ? fn : null; _onCsaClear = typeof onClear === 'function' ? onClear : null; }
  function setOnCsaAboard(fn, onClear = null) { _onCsaAboard = typeof fn === 'function' ? fn : null; _onCsaAboardClear = typeof onClear === 'function' ? onClear : null; }
  function setOnNaval(fn, onClear = null) { _onNaval = typeof fn === 'function' ? fn : null; _onNavalClear = typeof onClear === 'function' ? onClear : null; }
  function setOnPortals(fn) { _onPortals = typeof fn === 'function' ? fn : null; }
  function setOnBazaarPortal(fn) { _onBazaarPortal = typeof fn === 'function' ? fn : null; }
  function setOnEgArch(fn) { _onEgArch = typeof fn === 'function' ? fn : null; }
  function setOnDuel(fn, onClear = null) { _onDuel = typeof fn === 'function' ? fn : null; _onDuelClear = typeof onClear === 'function' ? onClear : null; }
  const _now = () => (_net?.now ? _net.now() : Date.now());
  // A maximum past FOE_HEALTH_MAX scales health by the same ratio, so each reader's bar tracks it.
  const wireHealth = (e) => {
    const k = Number.isFinite(e.maxHealth) && e.maxHealth > FOE_HEALTH_MAX ? FOE_HEALTH_MAX / e.maxHealth : 1;
    return Math.max(0, Math.min(FOE_HEALTH_MAX, k < 1 ? Math.round(e.health * k) : e.health));
  };
  function foesFrame(full = false, force = false, heirOf = null) {
    if (!_net?.toWire) return null;
    _net.grants?.tick();
    _net.grants?.watchSweep(watchList(), _grantPool);
    if (_fullNext) { full = true; _fullNext = false; }
    const out = [];
    const src = new Map();
    const qtOf = new Map();
    for (const [f, onWatch] of [...foes.map((f) => [f, false]), ...watchList().map((g) => [g, true])]) {
      const qt = _questLike(f) ? _qTag(f) : null;
      // Private quest enemies and placed ones with no site never ride; each client stands its own.
      if (f.puppet || (_questLike(f) && !qt) || (f.placed && !f.site) || (f.dead && !f.corpse)) continue;
      if (onWatch && _net.grants && !_net.grants.watchReady(f, _grantPool)) continue;
      if (f.seq == null) f.seq = _nextSeq++;
      if (f.dead && f.corpse && f._diedAt == null) f._diedAt = _now();
      const w = _net.toWire(f.ai.feet);
      if (!w) continue;
      const g = wireRecipient(f.ai.target);
      const wpn = f.entity.weapon, wd = wpn && Number.isInteger(wpn.templateIndex) ? [wpn.templateIndex, wpn.material | 0] : null;
      // A watch body and a quest body send o as 0: only their owner can take from them.
      const r = { i: f.seq, t: f.mobileType, x: f.gender === 'female' ? 1 : 0, f: [q2(w[0]), q2(w[1]), q2(w[2])], y: q3(f.ai.yaw), ...(Number.isFinite(f.entity.health) ? { h: wireHealth(f.entity) } : {}), ...(Number.isFinite(f.entity.maxHealth) && f.entity.maxHealth >= 1 ? { k: Math.min(FOE_HEALTH_MAX, f.entity.maxHealth) } : {}), d: f.dead ? 1 : 0, a: f._atkA | 0, b: f._atkB ?? '', m: f.ai.moving ? 1 : 0, g, l: f.entity.level | 0, w: wd, c: f._castN | 0, s: f._castIdx | 0, u: f._castU ?? '', o: onWatch || _questLike(f) ? 0 : (f.corpse ? body.placesLeft(f) : 0), ...(f.entity?.eliteFoe ? { z: 1 } : {}), ...(bossTraitsOf(f.entity).length ? { bt: bossTraitMask(f.entity.bossTraits) } : {}), ...(f.entity?.bossWrath ? { bw: 1 } : {}), ...(f.entity?.bossWard ? { bv: bossWardShare(f.entity) } : {}), ...attuneField(f.entity), ...(f.entity?.raidLeader ? { rl: 1 } : {}), ...(!onWatch && typeof f.entity?.revenant?.name === 'string' && f.entity.revenant.name ? { nm: f.entity.revenant.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, REVENANT_NAME_MAX) } : {}), ...(f.yielded ? { yd: 1 } : {}), ...(f.executing ? { ex: 1 } : {}), ...(f.sparing ? { sp: 1 } : {}) };
      if (Number.isInteger(f.reachSlot) && f.site) r.crs = f.reachSlot;
      if (f.entity?.titanheart) r.cth = 1;
      if (f.wardRole) r.cwa = f.wardRole;
      if (f.entity.wereratCalled) r.wrc = 1;
      if (f.entity.summoned && f.mobileType === MOBILE_TYPES.Rat) r.sm = 1;
      if (!onWatch && Number.isInteger(f.entity?.zoneGiant)) r.gg = f.entity.zoneGiant;
      if (!onWatch && f.entity?.champion) r.cp = championIndex(f.entity.champion);
      if (f._grant && !f._grant._dead) r.gr = [f._grant.g, f._grantI];
      if (onWatch && typeof f.livingFrom?.id === 'string' && LIVING_ID_RE.test(f.livingFrom.id)) r.lr = f.livingFrom.id;
      if (!onWatch && f.entity?.revenant) Object.assign(r, feudWire(f.entity.revenant));
      if (!onWatch && f.retinueOf != null) { const m = foes.find((x) => !x.dead && !x.puppet && x.entity?.revenant?.id === f.retinueOf); if (m) r.rt = m.seq; }
      if (!onWatch && !f.dead && _sharedFoe(f)) { const n = fightN(f); if (n > 1) r.n = n; }
      if (!onWatch && f.dead && typeof f._trapBy === 'string') { r.j = f._trapBy; r.q = f._trapQ | 0; }
      if (!onWatch && f.dead && f.corpseDestroyed) r.bg = f.corpseDestroyed;
      if (heirOf && !onWatch && !f.dead) {
        // A revenant is never handed on: its record belongs to this character alone.
        const h = f.entity?.revenant?.id ? null : (heirOf(f) ?? null);
        const items = h ? peerHanded(validLootList(f.entity?.items ?? [])) : null;
        f._heir = items ? h : null;
        if (f._heir) { r.e = h; r.it = items; }
      }
      if (!f.dead && cromwarkProfile(f.mobileType)) Object.assign(r, cromCombat.wire(f, (p) => _net.toWire(p)));
      else if (!f.dead && f.ai._tac && !f.ai._tac.puppet) Object.assign(r, blowWire(f.ai, tacticsNow(), (p) => _net.toWire(p)));
      const lk = foeWireLook(f);
      if (full || f._lkSent !== lk.key) { r.ls = lk.seed; if (lk.kit) Object.assign(r, lk.kit); f._lkPend = lk.key; }
      // The key covers the boss ward and wrath, since a blow the ward took moves no health.
      const key = `${lk.key}|${r.f[0]},${r.f[1]},${r.f[2]},${r.y},${r.h},${r.k},${r.d},${r.a},${r.b},${r.m},${r.g},${r.l},${wd ? wd.join('/') : '-'},${r.c},${r.s},${r.u},${r.o},${r.n},${r.bg ?? 0},${r.z ?? 0},${r.cth ?? 0},${r.crs ?? -1},${r.cwa ?? 0},${r.nm ?? ''},${r.yd ?? 0},${r.ex ?? 0},${r.sp ?? 0},${r.ad ?? 0},${r.wq ?? -1},${r.p2 ?? 0},${r.rt ?? -1},${r.rb ?? 0},${traitWireKey(r)}${r.wk !== undefined || r.ws !== undefined ? `,${blowWireKey(r)}` : ''}`;
      const gkey = r.gr ? `${key}|${r.gr[0]}` : key;
      const sent = gkey + body.keyFor(f);
      if (!full && f._sentKey === sent) continue;
      f._sentKey = sent;
      out.push(r); src.set(r, f); if (qt) qtOf.set(r, qt);
    }
    if (!out.length && !full && !force) return null;
    // The sender obeys CELL_FRAME_RECORDS_MAX because the relay rejects a longer frame.
    if (out.length > CELL_FRAME_RECORDS_MAX) {
      const allLive = out.filter((r) => r.d !== 1), dead = out.filter((r) => r.d === 1);
      allLive.sort((a, b) => (qtOf.has(a) ? 0 : src.get(a)?.managed ? 2 : 1) - (qtOf.has(b) ? 0 : src.get(b)?.managed ? 2 : 1));
      // The watch keeps a reserved share of the live slots, or a busy frame would cut it first.
      const liveWatch = allLive.filter((r) => r.t === KNIGHT_CITYWATCH_ID).slice(0, CELL_WATCH_PUPPETS_MAX);
      const live = [...allLive.filter((r) => r.t !== KNIGHT_CITYWATCH_ID).slice(0, CELL_FRAME_RECORDS_MAX - liveWatch.length), ...liveWatch];
      const diedAt = new Map([...foes, ...watchList()].filter((f) => !f.puppet).map((f) => [f.seq, f._diedAt ?? 0]));
      dead.sort((a, b) => (diedAt.get(b.i) ?? 0) - (diedAt.get(a.i) ?? 0));
      const before = out.slice();
      out.length = 0; out.push(...live, ...dead.slice(0, Math.max(0, CELL_FRAME_RECORDS_MAX - live.length)));
      for (const r of before) if (!out.includes(r)) { const f = src.get(r); if (f) { f._sentKey = null; f._heir = null; } }
    }
    const st = out.filter((r) => src.get(r)?.site).slice(0, WOD_SITES_MAX).map((r) => [r.i, src.get(r).site]);
    let sp = [];
    if (full) {
      sp = [...(_sprungOf?.() ?? [])];
      const listed = new Set(sp.map(([s]) => s));
      for (const f of foes) if (f.site && !f.puppet && !f.dead && !listed.has(f.site)) { listed.add(f.site); sp.push([f.site, WOD_AGE_MAX]); }
      sp = sp.slice(0, WOD_SITES_MAX);
    }
    const qf = out.filter((r) => qtOf.has(r)).map((r) => { const f = src.get(r), pv = !!qtOf.get(r).pv, fl = (f?._questMarker && !pv ? 1 : 0) | (r.d !== 1 && questTouched(f) ? 2 : 0) | (pv ? 4 : 0); return fl ? [r.i, qtOf.get(r).q, qtOf.get(r).s, fl] : [r.i, qtOf.get(r).q, qtOf.get(r).s]; });
    const dz = out.filter((r) => src.get(r)?.managed).map((r) => r.i);
    const rz = out.filter((r) => src.get(r)?.raidKey).map((r) => [r.i, src.get(r).raidKey]);
    const sb = out.filter((r) => src.get(r)?.raidKey && src.get(r)?.entity?.staffBoss).map((r) => [r.i, staffBossTagOf(src.get(r).entity.staffBoss)]);
    const cz = campTagsOf(out, (r) => src.get(r));
    const al = out.filter((r) => r.t === KNIGHT_CITYWATCH_ID && r.d !== 1 && src.get(r)?.defender).map((r) => r.i);
    const cw = out.filter((r) => r.d !== 1 && isShipmate(src.get(r))).map((r) => r.i);
    // Raid refugees and summons go in this list so other clients treat them as allies.
    const rf = out.filter((r) => { const f = src.get(r); return r.d !== 1 && (f?.refugee || (f?.entity?.team === 'PlayerAlly' && f.companion == null && !isShipmate(f))); }).map((r) => r.i);
    const mates = out.filter((r) => r.d !== 1 && src.get(r)?.companion != null);
    const cp = mates.map((r) => r.i);
    const cn = mates.map((r) => src.get(r)?.entity?.name ?? '');
    const cm = mechCm(mates.map((r) => src.get(r)));   // BUNNYFALL (2026-12-04): which of them are mechs, and their steps
    for (const r of out) if (r.ls !== undefined) { const f = src.get(r); if (f) f._lkSent = f._lkPend; }
    const bw = body.frameDigests(out, (r) => src.get(r));
    const gs = _net.grants ? _net.grants.frameGrants(out.filter((r) => r.gr).map((r) => src.get(r)?._grant), full) : [];
    return { n: ++_foesSeq, k: _net.room?.() ?? null, full: full ? 1 : 0, f: out, ...(gs.length ? { gs } : {}), ...(rz.length ? { rz } : {}), ...(sb.length ? { sb } : {}), ...(cz.length ? { cz } : {}), ...(al.length ? { al } : {}), ...(cw.length ? { cw } : {}), ...(rf.length ? { rf } : {}), ...(cp.length ? { cp, cn, ...(cm.some((m) => m > 0) ? { cm } : {}) } : {}), ...(st.length ? { st } : {}), ...(sp.length ? { sp } : {}), ...(dz.length ? { dz } : {}), ...(qf.length ? { qf } : {}), ...(bw.length ? { bw } : {}) };
  }
  function ownerOf(from) { let o = _owners.get(from); if (!o) { o = { n: -1, at: _now(), gen: ++_ownerGen, k: null }; _owners.set(from, o); } return o; }
  const pupKey = (from, i) => `${from}:${i}`;
  const body = createBodyLoot({
    foes, playerEntity, audio, say: (l) => say?.(l), net: () => _net, now: () => _now(),
    ownerOf, ownerRecord: (from) => _owners.get(from) ?? null, ownerKey: (from) => _owners.get(from)?.k ?? _net?.room?.() ?? null,
    puppetOf: (from, i) => _pupIndex.get(pupKey(from, i)) ?? null, ownBody: (i) => foes.find((x) => !x.puppet && !_questLike(x) && x.seq === i) ?? null,
    peerCandidate, foesSeq: () => _foesSeq, takeRange: CORPSE_TAKE_RANGE, leapSlack: PUPPET_LEAP_SLACK,
  });
  function coopCandidates(f) {
    if (!_pupIndex.size) return [];
    const mine = f.companion != null || f.entity?.team === 'PlayerAlly';
    if (!mine && (f.entity?.team === 'PlayerAlly' || !f.ai?.isHostile)) return [];
    const out = [];
    for (const p of _pupIndex.values()) {
      if (p.dead || !p.ai) continue;
      if (mine ? p.companion == null && !p.shipmate && p.entity?.team !== 'PlayerAlly' : p.companion != null) out.push(p);
    }
    return out;
  }
  function livePuppetsOf(from, watch = false, camp = false, deep = false, quest = false, raid = false, star = false) {
    const kind = (t, site, dp, qq, rd) => (site ? 'camp' : qq ? 'quest' : rd ? 'raid' : dp ? 'deep' : t === KNIGHT_CITYWATCH_ID ? 'watch' : 'foe');
    const kindOf = (t, site, dp, qq, rd) => (site && isStarSite(site) ? 'star' : kind(t, site, dp, qq, rd));
    const want = star ? 'star' : camp ? 'camp' : quest ? 'quest' : raid ? 'raid' : deep ? 'deep' : watch ? 'watch' : 'foe';
    let n = 0;
    for (const f of _pupIndex.values()) if (f.puppet === from && !f.dead && kindOf(f.mobileType, f.site, f._pupDeep, f._pupQuest, f._pupRaid) === want) n++;
    for (const [k, r] of _pupPending) if (k.startsWith(from + ':') && kindOf(r.t, r._site, r._deep, r._quest, r._raid) === want) n++;
    return n;
  }
  const tookLive = (from, k, f) => !f.dead && !f._gone && k.startsWith(from + ':');
  const isElitePuppet = (f) => !!f.entity?.eliteFoe;
  const isRevenantPuppet = (f) => !!f.entity?.revenant;
  const isChampionPuppet = (f) => !!f.entity?.champion;
  function championsOf(from) {
    let n = markedOf(from, isChampionPuppet);
    for (const [k, r] of _pupPending) if (r._cp && k.startsWith(from + ':')) n++;
    return n;
  }
  function heldOf(from) {
    let n = 0;
    for (const f of _pupIndex.values()) if (f.puppet === from && !f.dead) n++;
    for (const k of _pupPending.keys()) if (k.startsWith(from + ':')) n++;
    for (const [k, f] of _adopted) if (tookLive(from, k, f)) n++;
    return n;
  }
  function markedOf(from, marked) {
    let n = 0;
    for (const f of _pupIndex.values()) if (f.puppet === from && !f.dead && marked(f)) n++;
    for (const [k, f] of _adopted) if (tookLive(from, k, f) && marked(f)) n++;
    return n;
  }
  function deepPuppetsNear(feet, radius) {
    if (!feet) return 0;
    let n = 0;
    for (const f of _pupIndex.values()) {
      if (!f._pupDeep || f.dead) continue;
      const dx = f.ai.feet[0] - feet[0], dz = f.ai.feet[2] - feet[2];
      if (dx * dx + dz * dz <= radius * radius) n++;
    }
    return n;
  }
  function applyFoes(from, data) {
    if (!_net?.toScene || typeof from !== 'string' || !from || !data || !Array.isArray(data.f)) return false;
    if (data.k != null && _net.room && data.k !== _net.room() && !_net.inRoom?.(data.k)) return false;
    const o = ownerOf(from);
    if (Number.isFinite(data.n)) { if (data.n <= o.n) return false; o.n = data.n; }
    o.at = _now();
    if (typeof data.k === 'string') o.k = data.k;
    if (Array.isArray(data.bw)) body.hear(from, data.k ?? null, data.bw);
    const seen = new Set();
    const tags = validSiteTags(data.st);
    const deepIds = validDeepIds(data.dz);
    const questTags = validQuestTags(data.qf);
    const raidTags = validRaidTags(data.rz);
    const bossTags = validStaffBossTags(data.sb);
    const campTags = validCampTags(data.cz);
    const allied = validAlliedIds(data.al);
    const crew = validAlliedIds(data.cw);
    const refugees = validAlliedIds(data.rf);
    const comp = validAlliedIds(data.cp);
    const compNames = companionNames(data.cp, data.cn);
    const compMechs = peerMechs(data.cp, data.cm);   // BUNNYFALL (2026-12-04): a peer's mech is drawn as one
    _net.grants?.heard(from, data.gs);
    const stood = new Set(), refused = new Set();
    const liveMarks = [];
    let adopted = 0;
    for (const raw of data.f) {
      const r = validFoeRecord(raw);
      if (!r) continue;
      if (bossTags.has(r.i) && raidTags.has(r.i)) r.sb = bossTags.get(r.i);
      seen.add(r.i);
      // Only the nominated heir receives the inventory. A rejected list must never become an empty reward.
      if (heirIsMe(r) && r.it !== undefined) {
        const items = peerHanded(validLootList(r.it));
        if (!items) continue;
        r.it = items;
        // A retried handover never replaces a living adopted enemy or revives a dead one with loot.
        if (_adopted.has(pupKey(from, r.i))) continue;
      }
      const site = tags.get(r.i) ?? null;
      const key = pupKey(from, r.i);
      const f = _pupIndex.get(key) ?? null;
      // Impossible stats are refused, never rescaled: no build, update, or adoption; a copy goes.
      if (_net.grants?.statsRefused?.(from, r, { camp: campTags.has(r.i), ally: comp.has(r.i) || allied.has(r.i) || crew.has(r.i) || refugees.has(r.i), boss: r.sb ? raidTags.get(r.i) : null })) { if (f) removePuppet(f); _pupPending.delete(key); continue; }
      const qt = questTags.get(r.i) ?? null;
      if (qt && !_questShare?.accepts?.(from, qt) && !(heirIsMe(r) && _questShare?.partyPeer?.(from))) {
        if (f) removePuppet(f);
        const took = _adopted.get(key);
        if (took) { _adopted.delete(key); if (r.d !== 1 && !took.dead && !took._gone) letGo(took); }
        const pend = _pupPending.get(key);
        if (pend?._orphanMine) pend._orphanMine = false;
        keepQuestRecord(from, key, r, qt);
        continue;
      }
      _pupKept.delete(key);
      if (qt?.mk && r.d !== 1 && !r.e) liveMarks.push(qt);
      if (site && (f || _pupPending.has(key))) stood.add(site);
      if (f) {
        if ((r.t !== undefined && r.t !== f.mobileType) || (r.d === 0 && f.dead) || (r.l !== undefined && isClassEnemyId(f.mobileType) && r.l !== (f.builtLevel | 0))) removePuppet(f);
        else { if (campTags.has(r.i)) f._pupCamp = campTags.get(r.i); applyPuppetRecord(f, r); f._heirElse = heirElse(r); if (heirIsMe(r)) adopted += adopt(from, f, r.it); if (f.mobileType === KNIGHT_CITYWATCH_ID) alliedWatchPuppet(f, allied.has(r.i)); crewPuppet(f, crew.has(r.i), comp.has(r.i)); f.companionName = compNames.get(r.i) ?? null; continue; }
      }
      const took = _adopted.get(key);
      if (took) { _adopted.delete(key); if (r.d !== 1 && !took.dead && !took._gone) letGo(took); }
      // A pending build's species is fixed at build time; a later record cannot change its count.
      if (_pupPending.has(key)) { _pupPending.set(key, { ...r, ls: r.ls ?? _pupPending.get(key).ls, ...(r.lw ? null : kitWire(_pupPending.get(key))), t: _pupPending.get(key).t, _site: _pupPending.get(key)._site, _deep: _pupPending.get(key)._deep, _quest: _pupPending.get(key)._quest, _raid: _pupPending.get(key)._raid, _camp: campTags.get(r.i) ?? _pupPending.get(key)._camp, _cp: _pupPending.get(key)._cp }); continue; }
      if (r.d === 1 || r.t === undefined || !ENEMY_BASICS[r.t] || !r.f) continue;
      if (heldOf(from) >= PEER_PUPPETS_TOTAL_MAX) { if (site) refused.add(site); continue; }
      if (site && (isStarSite(site) ? livePuppetsOf(from, false, false, false, false, false, true) >= WOD_STAR_PUPPETS_MAX : livePuppetsOf(from, false, true) >= (/:(?:reach\.|fort\.g$)/.test(site) ? 50 : WOD_CAMP_PUPPETS_MAX))) { refused.add(site); continue; }
      const deep = deepIds.has(r.i);
      const raidKey = raidTags.get(r.i) ?? null;
      if (!site && (qt ? livePuppetsOf(from, false, false, false, true) >= QUEST_PUPPETS_MAX : deep ? livePuppetsOf(from, false, false, true) >= DEEP_PUPPETS_MAX : r.t === KNIGHT_CITYWATCH_ID ? livePuppetsOf(from, true) >= CELL_WATCH_PUPPETS_MAX : raidKey ? livePuppetsOf(from, false, false, false, false, true) >= RAID_PUPPETS_MAX : livePuppetsOf(from) >= ENCOUNTER_PUPPETS_MAX)) continue;
      const feet = _net.toScene(r.f);
      if (!feet) continue;
      const cp = Number.isInteger(r.cp) && championsOf(from) < PEER_CHAMPION_PUPPETS_MAX ? r.cp : null;
      if (_net.grants?.downed(from, r)) continue;
      const grantCheck = _net.grants ? _net.grants.check(from, typeof data.k === 'string' ? data.k : null, r) : null;
      _pupPending.set(key, { ...r, _site: site, _deep: deep, _quest: qt, _raid: raidKey, _camp: campTags.get(r.i) ?? null, _cp: cp != null });
      if (site) stood.add(site);
      const gen = o.gen;
      const shipmate = crew.has(r.i);
      spawnFoe(r.t, feet, { puppet: from, seq: r.i, gender: GENDER_BIT[r.x === 1 ? 1 : 0], feetGiven: true, yaw: r.y ?? null, level: r.l ?? null, site, allied: (r.t === KNIGHT_CITYWATCH_ID && allied.has(r.i)) || shipmate || refugees.has(r.i), champion: cp })
        .then((nf) => {
          if (!nf) return;
          if (grantCheck && _net.grants?.enforcing()) void grantCheck.then((why) => { if (_net.grants?.standsDown(why)) removePuppet(nf); });
          if (shipmate) nf.shipmate = true;
          if (comp.has(r.i)) { nf.companion = `peer:${from}:${r.i}`; nf.companionName = compNames.get(r.i) ?? null; if (compMechs.get(r.i)) nf.mech = compMechs.get(r.i); }
          const owner = _owners.get(from);
          const kept = _pupPending.get(key) ?? null;
          const heirOrphan = (!owner || owner.gen !== gen) && !!kept && heirIsMe(kept);
          if (!heirOrphan && (!owner || owner.gen !== gen)) { removePuppet(nf); return; }
          const rec = kept ?? r;
          nf._pupDeep = !!(rec._deep ?? deep);
          nf._pupQuest = rec._quest ?? qt;
          nf._pupRaid = rec._raid ?? raidKey;
          nf._pupCamp = rec._camp ?? campTags.get(r.i) ?? null;
          applyPuppetRecord(nf, rec);
          nf._heirElse = heirElse(rec);
          if (heirIsMe(rec) && adopt(from, nf, rec.it)) console.info('[foes] took over 1 foe from a fallen player');
          else if (heirOrphan) removePuppet(nf);
        })
        .catch(() => {})
        .finally(() => _pupPending.delete(key));
    }
    if (data.full === 1) for (const f of [..._pupIndex.values()]) if (f.puppet === from && !seen.has(f.seq)) removePuppet(f);
    if (data.full === 1) for (const [key, k] of [..._pupKept]) if (k.from === from && !seen.has(k.r.i)) _pupKept.delete(key);
    if (liveMarks.length) standDownMarkerCopies(from, liveMarks);
    if (adopted) console.info(`[enemies] took over ${adopted} enemies from a fallen player`);
    const spent = new Map();
    for (const [s, age] of validSites(data.sp)) if (!refused.has(s) || stood.has(s)) spent.set(s, age);
    for (const s of tags.values()) if (!spent.has(s) && (!refused.has(s) || stood.has(s))) spent.set(s, null);
    if (spent.size) _onSites?.(from, [...spent]);
    if (data.rk !== undefined || data.ro !== undefined) _onRaids?.(from, data.rk, _now(), data.ro);
    // A frame without du, sa, or hv leaves the owner's last word in place; all pass the room test.
    if (data.du !== undefined) _onDuel?.(from, data.du, _now());
    if (data.bd !== undefined) _onBands?.(from, data.bd, _now());
    if (data.sr !== undefined) _onSeaRaiders?.(from, data.sr, _now());
    if (data.sa !== undefined) _onCsa?.(from, data.sa, _now());
    if (data.ab !== undefined) _onCsaAboard?.(from, data.ab, _now());
    if (data.nv !== undefined) _onNaval?.(from, data.nv, _now());
    if (data.ea !== undefined) _onEgArch?.(from, data.ea);
    if (data.pg !== undefined) _onPortals?.(from, data.pg);
    if (data.bz !== undefined) _onBazaarPortal?.(from, data.bz);
    if (data.hv !== undefined) _onHcc?.(from, data.hv, _now());
    if (Array.isArray(data.c)) _onCamps?.(from, data.c, _now()); if (data.wr !== undefined) _onRide?.(from, data.wr);
    return true;
  }
  // A watch record carries no team, so an ally is named in the frame's al.
  function alliedWatchPuppet(f, on) {
    const team = on ? 'PlayerAlly' : staticTeamOf(KNIGHT_CITYWATCH_ID);
    if (f.entity && f.entity.team !== team) { f.entity.team = team; f.entity.mobileTeam = team; }
  }
  function crewPuppet(f, on, companion = false) {
    f.companion = on && companion ? `peer:${f.puppet}:${f.seq}` : null;
    if (!!f.shipmate === on) return;
    f.shipmate = on;
    const team = on ? 'PlayerAlly' : staticTeamOf(f.mobileType);
    if (f.entity && f.entity.team !== team) { f.entity.team = team; f.entity.mobileTeam = team; }
  }
  function applyPuppetRecord(f, r) {
    applyWireLook(f, r);
    const p = f._pup ?? (f._pup = { wire: null, yaw: f.ai.yaw, moving: false, hurt: false, hurtUntil: 0, strike: null, a: null, target: null, at: _now(), leap: false, c: null, cast: null, h: null });
    f.livingId = typeof r.lr === 'string' ? r.lr : null;
    if (r.f) {
      const now = _now(), elapsed = Math.max(0.2, (now - p.at) / 1000);
      if (p.wire) { const d = Math.hypot(r.f[0] - p.wire[0], r.f[1] - p.wire[1], r.f[2] - p.wire[2]); p.leap = d > (f.ai.speed ?? 0) * PUPPET_LEAP * elapsed + PUPPET_LEAP_SLACK; }
      p.at = now;
      // The pose stays in the world frame and converts every step, as the floating origin moves.
      p.wire = r.f;
      p.tm = appliedOwnerTm();
    }
    if (r.w !== undefined) {
      const cur = f.entity.weapon;
      if (r.w === null) { if (cur) f.entity.weapon = null; }
      else if (!cur || cur.templateIndex !== r.w[0] || (cur.material | 0) !== r.w[1]) f.entity.weapon = createWeapon(r.w[0], r.w[1], () => 0.5);
    }
    if (r.g !== undefined) p.target = r.g;
    if (r.d !== 1) f._fightN = r.n ?? 1;
    if (r.o !== undefined) { p.o = r.o; if (r.o > 0 && !(f._closedN != null && (_owners.get(f.puppet)?.n ?? 0) <= f._closedN)) f.corpseDisabled = false; }
    if (r.y !== undefined) p.yaw = r.y;
    if (r.m !== undefined) p.moving = r.m === 1;
    if (r.h !== undefined && f._pupQuest && !f._qHurt && p.h != null && r.h < p.h) { f._qHurt = true; _questShare?.onPuppetHurt?.(f._pupQuest, f.puppet); }
    if (r.sb && !f.entity.staffBoss) { const mid = staffBossTagIsMid(r.sb); promoteStaffBoss(f.entity, { own: false, sizePct: Math.abs(r.sb), name: mid ? '' : staffBossNameOf(f._pupRaid) }); if (mid && f.entity.staffBoss) f.entity.staffBoss.mid = true; }
    if (r.z === 1 && !f.entity.eliteFoe && !f.entity.champion && markedOf(f.puppet, isElitePuppet) < (cromwarkProfile(f.mobileType) ? 25 : PEER_ELITE_PUPPETS_MAX)) promoteEliteFoe(f.entity, { own: false });
    if (r.cwa !== undefined && (r.cwa < 3 || f.mobileType === CROMWARK_WARDKEEPER)) {
      f.wardRole = r.cwa;
      f.entity.cromwarkWardkeeper = r.cwa >= 3;
      if (r.h !== undefined && p.h != null && r.h < p.h) f.wardFlashUntil = performance.now() + 360;
    }
    if (f.site && Number.isInteger(r.crs)) f.reachSlot = r.crs;
    if (r.cth === 1 && f.entity.eliteFoe && cromwarkProfile(f.mobileType)) f.entity.titanheart = true;
    if (f.entity.eliteFoe && r.rl === 1) promoteRaidLeader(f.entity, { own: false, name: (f._pupRaid ? null : huntMarkSeen(f.mobileType, r.bt, wallMsForClassicMinutes(worldMinutes()))?.title) ?? raidLeaderNameOf(f.mobileType) });
    if (r.wrc === 1 && f.mobileType === WERERAT) f.entity.wereratCalled = true;
    if (r.sm === 1 && f.mobileType === MOBILE_TYPES.Rat) markSummoned(f, r);
    // Traits apply on an elite alone, and a raid leader carries two.
    if (f.entity.eliteFoe && r.bt) { giveBossTraits(f.entity, bossTraitsOfMask(r.bt, r.rl === 1 ? 2 : 1), { own: false }); if (r.bw === 1 && markBossWrath(f.entity)) say?.(bossWrathLine(foeTitle(f.entity, enemyDisplayName(f.mobileType)) ?? '')); }
    readAttuneWire(f.entity, r.at);
    if (r.bv !== undefined && hasWard(f.entity)) { if (wardShownBefore(f.entity) > 0 && r.bv === 0) say?.(bossWardBrokeLine(foeTitle(f.entity, enemyDisplayName(f.mobileType)) ?? '', f.entity)); f.entity.bossWardShown = r.bv / 100; }
    f._pupYield = r.yd === 1;
    f._pupExec = r.ex === 1 ? (f._pupExec ?? Date.now()) : null;
    f._pupSpare = r.sp === 1 ? (f._pupSpare ?? Date.now()) : null;
    const rev = typeof r.nm === 'string' && r.nm && (!!f.entity.revenant || markedOf(f.puppet, isRevenantPuppet) < PEER_REVENANT_PUPPETS_MAX);
    if (rev && f.entity.revenant?.name !== r.nm) { f.entity.revenant = { id: null, name: r.nm, rank: 0 }; f._feudWire = null; }
    if (rev) { const fw = `${r.ad ?? 0},${r.wq ?? -1},${r.p2 ?? 0},${r.rb ?? 0}`; if (f._feudWire !== fw) { f._feudWire = fw; f.entity.revenant = feudFromWire(f.entity.revenant, r); puppetRevenantBlows(f.entity, r); } }
    if (r.rt !== undefined && f.puppet) { const m = _pupIndex.get(pupKey(f.puppet, r.rt)); const name = m ? puppetBandName(m.entity?.revenant?.name, m.mobileType) : null; if (name) f.entity.bandName = name; }
    if (r.k !== undefined) f.entity.maxHealth = r.k;
    if (r.h !== undefined) { if (p.h != null && r.h < p.h && !f.entity.staffBoss) p.hurt = true; p.h = r.h; f.entity.health = r.h; }
    if (Number.isInteger(r.gg) && f.entity.zoneGiant !== r.gg && f.mobileType === WILD_GIANT && !markedOf(f.puppet, (x) => x.entity?.zoneGiant === r.gg)) {
      f.entity.wildGiant = true; f.entity.zoneGiant = r.gg;
      // A puppet never took the giant's blow multiplier at spawn, so it applies once here.
      if (!f.entity._ggBlows) { f.entity._ggBlows = true; f.entity.damageScale = (Number.isFinite(f.entity.damageScale) && f.entity.damageScale > 0 ? f.entity.damageScale : 1) * WILD_GIANT_DAMAGE_MULT; }
    }
    if (r.a !== undefined) { if (p.a != null && r.a !== p.a) p.strike = { kind: (r.a & 1) ? 'ranged' : 'melee', at: r.b ?? r.g ?? p.target }; p.a = r.a; }
    if (r.c !== undefined) { if (p.c != null && r.c !== p.c && Number.isInteger(r.s)) p.cast = { s: r.s, at: r.u ?? r.g ?? p.target }; p.c = r.c; }
    if (cromwarkProfile(f.mobileType)) cromCombat.hear(f, r.d === 1 ? {} : r, r.wo ? _net.toScene(r.wo) : null);
    else if (r.d !== 1 && (r.wk !== undefined || r.ws !== undefined || f.ai._tac?.puppet)) applyBlowRecord(f.ai, r, { origin: r.wo ? _net.toScene(r.wo) : null, me: recipientIsMe(f, r.b ?? r.g ?? p.target), entity: f.entity, collider, sig: f.entity.revenant ? SIG : null });
    if (r.d === 1 && !f.dead) {
      if (r.j !== undefined) casterSoulTrap(f, r);
      const t = p.wire ? _net.toScene(p.wire) : null; if (t) { f.ai.feet[0] = t[0]; f.ai.feet[1] = t[1]; f.ai.feet[2] = t[2]; } puppetDie(f);
    }
    if (r.d === 1 && r.bg) corpsePrefabs.told(f, r.bg);
  }
  // Rolls once, into my own pack, and only for a puppet I sent a trap to.
  function casterSoulTrap(f, r) {
    if (!f._trapSent || r.j !== (_net?.selfId?.() ?? null)) return;
    f._trapSent = false;
    const res = attemptSoulTrap({ activeEffects: [{ kind: 'soulTrap', chance: r.q }] }, f.mobileType, playerEntity.items ?? [], rolls());
    if (res.alert) say?.(SOUL_TRAP_TEXT[res.alert]);
  }
  function blowAllowed(f) {
    // A puppet that leapt spends no budget tokens, unless a charge or leap landed it.
    if (f._pup?.leap && !puppetGapLanded(f.ai)) return false;

    const o = _owners.get(f.puppet);
    const budget = tokenGate(o?.blows ?? null, _now(), PUPPET_BLOWS_PER_S);
    if (o) o.blows = budget.bucket;
    return budget.pass;
  }
  // A streamed cast lands only inside the distance band the casting decision needed.
  function puppetCastInBand(f, sp) {
    const d = f.ai._dist;
    if (!Number.isFinite(d)) return false;
    if (sp.rangeType === 2 || sp.rangeType === 4) return d > MIN_RANGED_DISTANCE - PUPPET_LEAP_SLACK && d < MAX_RANGED_DISTANCE + PUPPET_LEAP_SLACK && !!f.ai.inSight;
    return d <= MELEE_DISTANCE + PUPPET_LEAP_SLACK;
  }
  function recipientIsMe(f, at) {
    const me = _net?.selfId?.() ?? null;
    const id = at === '.' ? f.puppet : (at || null);
    return id != null && me != null && id === me && peerCandidate(f.puppet) != null;
  }
  function puppetStep(f, dt) {
    const p = f._pup;
    let edge = false;
    f._pupTarget = null; f._pupMine = false;
    if (!p) { f.ai.moving = false; f.ai.hurtKnock = false; return false; }
    f._pupTarget = p.target === '.' ? f.puppet : (p.target || null);
    const me = _net?.selfId?.() ?? null;
    f._pupMine = f._pupTarget != null && me != null && f._pupTarget === me && peerCandidate(f.puppet) != null;
    if (f._pupTarget != null && f.ai.isHostile === false) f.ai.isHostile = true;
    const feet = f.ai.feet, t = p.wire ? puppetLead(p, _net.toScene(p.wire), performance.now() / 1000) : null;
    let d2 = 0;
    if (t) {
      const dx = t[0] - feet[0], dy = t[1] - feet[1], dz = t[2] - feet[2];
      d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > PUPPET_SNAP * PUPPET_SNAP) { feet[0] = t[0]; feet[1] = t[1]; feet[2] = t[2]; }
      else { const k = Math.min(1, dt / PUPPET_EASE_S); feet[0] += dx * k; feet[1] += dy * k; feet[2] += dz * k; }
    }
    f.ai.yaw = p.yaw;
    f.ai.moving = p.moving || d2 > PUPPET_STILL * PUPPET_STILL;
    f.ai.hurtKnock = puppetHurtStep(p, f.mobile, performance.now() / 1000);
    if (p.strike != null) { edge = true; if (f.attack) f.attack.firedRanged = p.strike.kind === 'ranged'; f._pupBlowAt = p.strike.at; p.strike = null; }
    return edge;
  }
  function puppetDie(f) {
    if (f.dead) return;
    if (f._pupMine && f.ai?.detected) setEnemyAlert(playerEntity, false);
    f.dead = true;
    renownFoeDied(f);
    if (f._pupQuest) _questShare?.onPuppetDied?.(f._pupQuest, f.puppet, f.seq);
    f.corpse = true;
    f._fallUntil = startDeathFall(renderer, f.batch, null, { ground: fallGround });   // FEEL2: a peer's kill falls over too
    releaseFoeBatch(f);
    mintCorpse(f);
  }
  function removePuppet(f) {
    f._gone = true;
    if (f._pupMine && !f.dead && f.ai?.detected) setEnemyAlert(playerEntity, false);
    releaseFoeBatch(f);
    if (f.corpseMarker) { const i = corpseBatches.indexOf(f.corpseMarker); if (i >= 0) { renderer.destroyBillboardBatch(corpseBatches[i].batch); corpseBatches.splice(i, 1); } }
    f.dead = true; f.corpse = false; f.corpseMarker = null;
    if (_pupIndex.get(pupKey(f.puppet, f.seq)) === f) _pupIndex.delete(pupKey(f.puppet, f.seq));
    const i = foes.indexOf(f); if (i >= 0) foes.splice(i, 1);
    body.forgetPuppet(f);
  }
  function arrowsIn(items) { let n = 0; for (const it of items) if (it && it.templateIndex === 131 && it.name === 'Arrow') n += it.stackCount ?? 1; return n; }
  /** WORLD2: a peer's blow on a foe I own. R5.1 (13 WP-30): `via` is the relay's stamps (wire.js hitViaOf) - the striker's
   *  signed level and whether to enforce - and every blow meets the owner's plausibility judge (net/peerBlowLaw.js). */
  function applyHit(from, data, via = null) {
    if (!data || typeof data !== 'object') return false;
    if (data.k != null && _net?.room && data.k !== _net.room() && !_net.inRoom?.(data.k)) return false;
    const bodyWord = body.applyHit(from, data);
    if (bodyWord !== undefined) return bodyWord;
    if (data.slain !== undefined) {
      if (data.slain !== 1) return false;
      const f = _pupIndex.get(pupKey(from, data.i | 0)) ?? null;
      if (!f || f._struckAt == null || _now() - f._struckAt > SLAIN_WINDOW_MS) return false;
      f._struckAt = null;
      playerWeaponKillReported(playerEntity, { mobileType: f.mobileType });
      reportPlayerKill(f.entity, { kind: 'remote' });
      return true;
    }
    if (data.an !== undefined) {
      const f = _pupIndex.get(pupKey(from, data.i | 0)) ?? null;
      return !!f && f._struckAt != null && _now() - f._struckAt <= SLAIN_WINDOW_MS && landBlowAnswer(f, data.an);
    }
    if (data.hd !== undefined) return ownerParryHold(foes.find((x) => !x.puppet && x.seq === (data.i | 0)), from, data, { peerFeet: peerCandidate(from)?.feet ?? null });
    const f = foes.find((x) => !x.puppet && x.seq === (data.i | 0)) ?? watchOf(data.i | 0);
    if (_questLike(f) && !_peerMayHit(from, f)) return false;
    const dmg = Number(data.dmg);
    if (f?.dead && data.cs === 1 && foes.includes(f)) { const s = hitSpellOf(data); return !!s && !!f.corpsePrefab?.struck(s.spell, via?.pb ? peerSpellLevel(s.level, via.cl) : s.level, null); }
    if (!f || f.dead || !Number.isFinite(dmg) || dmg < 0 || (dmg > PEER_HIT_DMG_MAX && !f.entity?.staffBoss)) return false;
    const blow = Math.min(PEER_HIT_DMG_MAX, dmg);
    if (data.fb === 1) {
      if (f.companion == null || !foes.includes(f)) return false;
      const fd = Array.isArray(data.d) && data.d.length === 3 && data.d.every(Number.isFinite) ? data.d : null;
      const fl = fd ? Math.hypot(fd[0], fd[1], fd[2]) : 0;
      damageFoe(f, dmg, null, fl > 1e-6 && fl < 1e6 ? [fd[0] / fl, fd[1] / fl, fd[2] / fl] : null, { fromPlayer: false, kind: data.kind === 'arrow' ? 'arrow' : 'melee' });
      const by = _pupIndex.get(pupKey(from, data.sf | 0));
      if (by && !by.dead && f.ai && !f.dead) f.ai.target = by;
      return true;
    }
    if (f.entity?.team === 'PlayerAlly') return false;
    const onWatch = !foes.includes(f);
    const kind = data.kind === 'arrow' || data.kind === 'spell' ? data.kind : 'melee';
    if (onWatch) {
      // A blow on my watch needs a peer the hunt sees, within player reach plus target motion.
      if (!_net?.watch?.hurt) return false;
      const striker = peerCandidate(from);
      const reach = (kind === 'melee' ? WEAPON_REACH : MAX_RANGED_DISTANCE) + PUPPET_LEAP_SLACK + (f.ai.speed ?? 0) * (FOES_MS / 1000);
      if (!striker || Math.hypot(striker.feet[0] - f.ai.feet[0], striker.feet[1] - f.ai.feet[1], striker.feet[2] - f.ai.feet[2]) > reach) return false;
    }
    const v3 = (v) => (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) ? [v[0], v[1], v[2]] : null);
    const unit = (v) => { const u = v3(v); if (!u) return null; const L = Math.hypot(u[0], u[1], u[2]); return L > 1e-6 && L < 1e6 ? [u[0] / L, u[1] / L, u[2] / L] : null; };
    const pw = v3(data.p);
    const at = pw && Math.abs(pw[0]) <= POSE_BOUND && Math.abs(pw[2]) <= POSE_BOUND && Math.abs(pw[1]) <= POSE_Y_BOUND && _net?.toScene ? _net.toScene(pw) : null;
    const dir = kind === 'spell' ? null : unit(data.d);
    // R5.1 (NET-01, NET-13): reach, rate, the frame's top and the striker's purse on this foe, from its signed level; F3: the trait share from the relay's hands and elements stamps
    const allyBy = data.al === 1 ? _pupIndex.get(pupKey(from, data.ac | 0)) : null;
    const judged = _peerBlows.judge({ from, foe: f, kind, dmg: blow, q: data.q, cl: via?.cl, enforce: via?.pb === true, now: _now(), foeAt: f.ai?.feet ?? null, foeMps: f.ai?.speed, at, pose: peerCandidate(from)?.feet ?? null, ally: data.al === 1, allyAt: allyBy?.ai?.feet ?? null, share: traitShareOf(f.entity, kind, data.al === 1 ? null : via) });
    if (!judged.ok) return false;
    const pt = hitPoisonOf(data);
    if (dmg > 0) {
      audio?.play3d?.(hitSoundFor(null), f.ai.feet, ENEMY_HIT_VOLUME, { maxDistance: 16 });
      hitEffects?.showBloodSplash(ENEMY_BASICS[f.mobileType]?.bloodIndex ?? 0, bloodCentre(f.ai.feet, f.ai.height), null, bloodHit(dmg, f.entity));
      const pain = enemyPainVoice(f, dmg);
      if (pain && pain.clip >= 0) audio?.play3d?.(pain.clip, [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]], 1, { maxDistance: 16, pitch: 1 + pain.pitchLift });
    }
    if (pt != null) inflictPoison(f.entity, pt, false, { rolls, currentMinute: Math.floor(currentMinute()) });
    // The striker's own blow is answered with what it landed; a companion's blow is not.
    const answer = (an) => _net?.onPeerHit?.({ to: from, k: data.k ?? _net?.room?.() ?? null, i: data.i | 0, an });
    const answered = (o, run) => (data.al === 1 ? run() : answerPeerBlow({ from, ...o }, run, answer));
    const landBlow = () => {
      if (onWatch) _net.watch.hurt(f, Math.min(dmg, judged.blow), at, dir, data.wc != null ? hitClassOf(data) : null, kind);
      // A peer's `z` (whole) is not read (NET-02/NET-14): a kill is only ever the owner's own roll, of the spell below.
      else {
        if ((kind === 'melee' || kind === 'arrow') && data.al !== 1) peerSwingSeen(f.entity, from, data.q);
        damageFoe(f, judged.blow, at, dir, { fromPlayer: true, kind, peer: true, peerId: from, cast: kind === 'spell' ? peerCastOf(from, data) : null, ...(kind === 'spell' ? hitDefenseOf(data) : {}), ...(data.wc != null ? { wc: hitClassOf(data) } : {}) });
      }
    };
    answered({ q: data.q, entity: f.entity, kind, ...(kind === 'spell' ? hitDefenseOf(data) : {}) }, landBlow);
    if (!onWatch && data.wc != null && hitClassOf(data)?.weak && f.entity?.revenant?.id) feudRevealWeak(f.entity);
    // No arrow goes into a watch body a peer's shaft just felled; that body carries nothing.
    if (data.ar === 1 && kind === 'arrow' && !(onWatch && f.dead) && arrowsIn(f.entity.items ??= []) < HIT_ARROWS_MAX) addItem(f.entity.items, bowDamageArrow());
    if (data.al === 1 && !onWatch && !f.dead && f.ai) { const by = _pupIndex.get(pupKey(from, data.ac | 0)); if (by && !by.dead && by.companion != null) f.ai.target = by; }
    const hs = onWatch || f.dead ? null : hitSpellOf(data);
    if (hs && data.pr === 1) peerProcClaim(f.entity, from, data.q, Number.isInteger(hs.spell?.element) ? hs.spell.element : null);
    if (hs) answered({}, () => _net?.spellOnFoe?.(f, hs.spell, judged.level(hs.level), peerSpellSinks(f, from, judged.budget, data.pr === 1), from));   // NET-14: the frame's one bound (R5.1: the judge's, from the signed level)
    if (f.dead) _net?.onPeerHit?.({ to: from, k: data.k ?? _net?.room?.() ?? null, i: data.i | 0, slain: 1 });
    return true;
  }
  function pruneOwners(alive, now = _now()) {
    for (const [from, o] of [..._owners]) {
      const gone = !alive.has(from);
      if (!gone && !(_net?.staleMs > 0 && now - o.at > _net.staleMs)) continue;
      for (const f of [..._pupIndex.values()]) {
        if (f.puppet !== from) continue;
        if (gone && f._pupQuest && !f.dead && !f._heirElse && _questShare?.adoptsOrphan?.(from, f) && adopt(from, f)) continue;
        removePuppet(f);
      }
      for (const [key, k] of [..._pupKept]) {
        if (k.from !== from) continue;
        _pupKept.delete(key);
        const feet = gone && k.r.f ? _net?.toScene?.(k.r.f) : null;
        if (feet && _questShare?.adoptsOrphan?.(from, { ai: { feet } })) standKeptOrphan(from, key, k.r, k.qt, feet);
      }
      _owners.delete(from);
    }
    body.prune(alive);
  }
  function keepQuestRecord(from, key, r, qt) {
    const had = _pupKept.get(key) ?? null;
    if (r.d === 1 || r.e || !_questShare?.partyPeer?.(from)) { _pupKept.delete(key); return; }
    if (!had) { let n = 0; for (const k of _pupKept.values()) if (k.from === from) n++; if (n >= QUEST_PUPPETS_MAX) return; }
    _pupKept.set(key, { from, r: { ...(had?.r ?? {}), ...r }, qt });
  }
  function standKeptOrphan(from, key, r, qt, feet) {
    if (r.t === undefined || !ENEMY_BASICS[r.t] || _pupPending.has(key) || _pupIndex.has(key)) return;
    const cp = Number.isInteger(r.cp) && championsOf(from) < PEER_CHAMPION_PUPPETS_MAX ? r.cp : null;
    _pupPending.set(key, { ...r, _quest: qt, _orphanMine: true, _cp: cp != null });
    spawnFoe(r.t, feet, { puppet: from, seq: r.i, gender: GENDER_BIT[r.x === 1 ? 1 : 0], feetGiven: true, yaw: r.y ?? null, level: r.l ?? null, champion: cp })
      .then((nf) => {
        if (!nf) return;
        const last = _pupPending.get(key) ?? null;
        if (!last?._orphanMine) { removePuppet(nf); return; }
        nf._pupQuest = last._quest ?? qt;
        applyPuppetRecord(nf, last);
        if (adopt(from, nf)) console.info('[foes] took over an orphaned quest foe of the party\'s (a kept record)');
        else removePuppet(nf);
      })
      .catch(() => {})
      .finally(() => _pupPending.delete(key));
  }
  // The last frame names an heir for each live enemy, so survivors never pick one themselves.
  function handOverFrame(heirOf) {
    for (const f of foes) f._heir = null;
    return foesFrame(true, true, heirOf);
  }
  function handOver(heirOf, send) {
    const frame = handOverFrame(heirOf);
    const frames = foeHandoverFrames(frame, () => ++_foesSeq);
    const sent = new Set();
    try {
      for (const batch of frames) {
        if (!send(batch)) break;
        for (const r of batch.f) sent.add(r.i);
      }
    } catch {
      // A failed sender leaves every unsent enemy with this client; earlier batches still transfer.
    } finally {
      for (const f of foes) if (!sent.has(f.seq)) f._heir = null;
    }
    return dropOwnLive();
  }
  const heirIsMe = (r) => typeof r.e === 'string' && r.e !== '' && r.e === _net?.selfId?.();
  const heirElse = (r) => typeof r.e === 'string' && r.e !== '' && !heirIsMe(r);
  function questTouched(f) { return !!f && (!!f._qTouched || (Number.isFinite(f.entity?.maxHealth) && Number.isFinite(f.entity?.health) && f.entity.health < f.entity.maxHealth)); }
  function standDownMarkerCopies(from, marks) {
    const me = _net?.selfId?.() ?? null;
    let n = 0;
    for (const f of [...foes]) {
      if (f.puppet || f.dead || !f._questMarker) continue;
      const mine = _qTag(f);
      const theirs = mine ? marks.find((t) => t.q === mine.q && t.s === mine.s) : null;
      if (!theirs || !questMarkerYields({ mineTouched: questTouched(f), theirsTouched: !!theirs.tc, myId: me, theirId: from })) continue;
      questPoolOps.removeFoe(f);
      n++;
    }
    if (n) console.info(`[foes] a party member stands ${n} of the quest's marker foe(s) here - mine stood down`);
    return n;
  }
  function adopt(from, f, items = undefined) {
    if (!f || f.puppet !== from || f.dead || f._gone) return 0;
    const origin = pupKey(from, f.seq);
    _net?.grants?.adopted(from, f);
    if (items !== undefined) f.entity.items = items;
    if (_pupIndex.get(origin) === f) _pupIndex.delete(origin);
    f.puppet = null; f._pupMine = false; f._pup = null; f.seq = _nextSeq++;
    f._pupYield = false; f._pupExec = null; f._pupSpare = null;
    if (!f.caster && f.entity?.spells?.length) {
      f.caster = new EnemyCaster(f.entity, rolls);
      f.ai.canCastRangedSpell = () => f.caster.canCastRangedSpell();
    }
    const qt = f._pupQuest; f._pupQuest = null;
    if (qt) {
      const b = _questShare?.behaviourFor?.(qt) ?? null;
      if (b) bindQuestFoeHost(f, b, questPoolOps); else f._keptTag = { q: qt.q, s: qt.s };
      if (qt.mk) f._questMarker = true;
      takeTouched(f, qt);
    }
    if (f._pupRaid) { f.raidKey = f._pupRaid; f._pupRaid = null; }
    traitsAuthority(f.entity, true);
    if (f._pupCamp) {
      const t = f._pupCamp, ck = `${from}:${t.id}`;
      f._pupCamp = null;
      let id = _adoptedCamps.get(ck);
      if (id == null) { id = newCampId(); _adoptedCamps.set(ck, id); }
      f.campId = id; f.campKind = t.kind; f.campAlertRadius = t.kind === 'camp' ? CAMP_ALERT_RADIUS : PACK_ALERT_RADIUS;
      if (f.ai) f.ai.sightRadius = CAMP_SIGHT_RADIUS;
      if (f.entity) f.entity.campId = id;
    }
    if (f.site) f.placed = true;
    _adopted.set(origin, f);
    return 1;
  }
  function takeTouched(f, qt) {
    if (qt?.tc) f._qTouched = true;
    else if (Number.isFinite(f.entity?.health) && f.entity.health > 0) f.entity.maxHealth = f.entity.health;
  }
  function letGo(f) {
    releaseFoeBatch(f);
    f._gone = true; f.dead = true;
    const i = foes.indexOf(f); if (i >= 0) foes.splice(i, 1);
  }
  // Drops only the enemies the handover frame named an heir for; the rest stay mine.
  function dropOwnLive() {
    let n = 0;
    for (const f of [...foes]) {
      const heir = f._heir; f._heir = null;
      if (!heir || f.puppet || f.dead) continue;
      _net?.grants?.handed(f, heir);
      letGo(f);
      n++;
    }
    return n;
  }
  function clearPuppets() {
    for (const f of [..._pupIndex.values()]) removePuppet(f);
    _owners.clear();
    _pupKept.clear();
    _pupPending.clear();
    _adopted.clear();
    _onHccClear?.();
    _onDuelClear?.();
    _onCsaClear?.();
    _onCsaAboardClear?.();
    _onNavalClear?.();
    body.clearAll();
  }
  let _nextCampId = 1;
  const newCampId = () => _nextCampId++;
  const _adoptedCamps = new Map();
  const encounterRoom = () => encounterCap() - activeCount() - spawning.filter((s) => s.capped).length;

  function cromwarkMarks() {
    const marks = [...cromCombat.marks()];
    const now = performance.now();
    for (const f of foes) {
      if (f.dead || !(f.wardFlashUntil > now)) continue;
      const keeper = cromwarkWardSource(f, foes);
      if (!keeper) continue;
      const origin = keeper.ai.feet;
      const dx = f.ai.feet[0] - origin[0], dz = f.ai.feet[2] - origin[2];
      marks.push({ blow: { kind: 'lunge', origin, yaw: Math.atan2(dx, dz),
        dim: { len: Math.hypot(dx, dz), halfW: .18 }, color: CROMWARK_WARD_GLOW.slice(0, 3),
        slope: [0, (f.ai.feet[1] - origin[1]) / Math.max(1, Math.hypot(dx, dz))] },
      phase: { t: 1, flash: 0 } });
    }
    return marks;
  }
  return { cromwarkMarks, foes, spawnFoe, damageFoe, foeToOwner, encounterRoom, newCampId, noticedPlayer, partyHit, healFoe, pendingFeet: () => spawning.map((p) => p.feet), handleAttackFromPlayer, attackFromPlayer, update, resolvePlayerHit, poisonFoe, batches, drawBodies, drawVeiledBodies, offsetAll, activeCount, lootTargets, hoverName, hoverContents, liveTargets, liveHoverName, takeLoot, groundMoved, pileBody: (key) => { const e = corpseEntryFor(foes, key, 'foeCorpse', corpseLens); return e?.puppet ? body.pileBody(e) : pileBody(e); }, physicalCorpses: () => physicalCorpseSources(foes, 'foeCorpse', corpseLens), corpseAt: corpseLens.feetOf, corpseKeyOf: (f) => (corpseLens.isCorpse(f) && !f.corpseDisabled ? `foeCorpse:${idOf(f)}` : null), snapshotWorld, restoreWorld, destroy,
    // Loose enemies survive neither a load nor a fast travel; destroy is idempotent and reusable.
    clearLive: destroy,
    collectPixel, arrowHitFoe, removeFoe: questPoolOps.removeFoe,
    moveCorpse, removeCorpse,
    lootFinds: () => foes.filter((f) => f.dead && f.corpseMarker && !f.puppet && !f.corpseDisabled && f.entity?.items?.length).map((f) => ({ root: lootCrown(f.corpseMarker.pos, f.corpseMarker.size), items: f.entity.items })),
    fateFor, chooseFate, companionFx, portals,
    emptyFoesFrame: () => ({ n: ++_foesSeq, k: _net?.room?.() ?? null, full: 1, f: [] }),
    setNet, foesFrame, applyFoes, applyHit, spellToOwner, pruneOwners, clearPuppets, handOverFrame, handOver, dropOwnLive,
    deepPuppetsNear,
    setQuestShare,
    setOnSites, removeSiteFoes, dropSiteFoes, reclaimSite,
    setOnRaids,
    setOnCsa,
    setOnBands,
    setOnSeaRaiders,
    setOnCsaAboard,
    setOnNaval,
    setOnRide,
    setPuppetSeatDraw,
    setOnEgArch,
    setOnPortals,
    setOnBazaarPortal,
    setOnCamps, setOnHcc, setOnDuel };
}
