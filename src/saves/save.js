// @ts-check
import { restoreAbilityProgress, saveAbilityProgress } from '../combat/abilities/progress.js';
import { readBankCabinLink } from '../net/boatIdentity.js';
import { clampLegalReputations } from '../justice/court.js';
import { releaseCapLatch } from '../characters/levelCap.js';
import { defineLiveMaxMagicka, defineLiveMaxHealth } from '../characters/chargen.js';
import { rebuildEquipState, isEquipped, unequipSlot } from '../characters/equip.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { heldOutOf } from '../items/heldOut.js';
import { restartHeldEnchantments } from '../magic/enchantments.js';
import { snapshotWeather, restoreWeather, rollClimateWeathersForDay } from '../weather/weatherSim.js';
import { snapshotRegionConditions, restoreRegionConditions } from '../world/regionConditions.js';
import { arenaLadderSnapshot, arenaLadderRestore } from '../arena/arenaLadder.js';
import { regularsBookRestore } from '../cards/cardTableSession.js';
import { forfeitsBookRestore } from '../cards/iliacTableSession.js';
import { gambitPursesRestore, gambitCrownRestore } from '../cards/gambit/gambitTableSession.js';
import { arenaLeagueSnapshot, arenaLeagueRestore } from '../arena/arenaLeague.js';
import { arenaReplaysSnapshot, arenaReplaysRestore } from '../arena/arenaReplay.js';
import { snapshotStanding, restoreStanding } from '../justice/standing.js';
import { snapshotDiscovery, restoreDiscovery } from '../maps/discovery.js';
import { getWorldVariationSaveData, restoreWorldVariationData, clearWorldDataVariants } from '../world/worldDataVariants.js';
import { snapshotAutomap, restoreAutomap } from '../maps/automap.js';
import { createSceneCache, snapshotSceneCache, restoreSceneCache } from '../world/sceneCache.js';
import { seedCustomSpellIndex } from '../magic/spellMaker.js';
import { isPathId, pathWitnessed, pathFindings } from '../characters/arcanePaths.js';
import { retiredMartialOf } from '../characters/martialPaths.js';
import { seedBundleSeq, effectKindLoaded, setPlayerCasterRef } from '../magic/effects.js';
import { repairLostCurses } from '../afflictions/curseRepair.js';
import { normalizeFedToday } from '../systems/vampire/fedToday.js';
import { clearSkippedSpans } from '../world/skippedTime.js';
import { repairUnmintedConditions, repoolWeaponConditions } from '../items/conditionRepair.js';
import { tidyFoodInventory } from '../systems/survival/foodInventory.js';
import { restackStones, nameEmbers, PORTAL_GIFT, givePortalGift } from '../worldEvents/gateSpoils.js';
import { WALLET_GIFT, giveWalletGift } from '../items/walletItem.js';
import { ensureOfflinePsijicSeals } from '../systems/psijicSealsLaw.js';
import { SPELL_REFUND_EPOCH, refundRepricedSpells } from '../magic/spellRefund.js';
import { sanitizeParkedRespec } from '../characters/characterRespec.js';
import { LOCKPICK_GIFT, giveLockpickGift } from '../systems/lockpick/lockpickItem.js';
import { BINDER_GIFT, giveBinderGift, cleanBinders } from '../cards/iliacItems.js';
import { foldStrayWeirKeys } from '../systems/eliteGates/weirKey.js';
import { foldStrayFaces } from '../systems/festival/soulCake.js';
import '../professions/profTemplates.js';
import '../systems/survival/restItems.js';
import '../items/crossbow.js';
import '../systems/heavyGear.js';
import '../systems/gadgets/gadgetItems.js';
import '../systems/scrolls/spellScrolls.js';
import { repairPartsWeights } from '../systems/naval/comeSailAwayItems.js';
import { repairRarityNames, repairRarityBases, repairCraftedNames, repairUpgradeWorth } from '../items/lootRarity.js';
import { SOCIAL_GROUPS } from '../formats/factionFile.js';
import { travelMapSaveData, restoreTravelMapSaveData } from '../travel/travelMapState.js';
import { getEscortFacesSaveData, restoreEscortFacesSaveData } from '../ui/hudEscortFaces.js';
import { removeRetiredItems } from '../items/retiredItems.js';
import { quickslotSaveData, restoreQuickslotSaveData } from '../items/quickslots.js';
import { resetMagicRoundMarker, sharedClockOn, worldMinutes, alignEntityClocks, setOwnMinutes, ownMinutes, normalizeAcross, payAbsenceWhenHeard, worldMinutesToSave } from '../world/worldTick.js';
import { questBlockOnOwnClock } from '../systems/quest/questStamps.js';
import { alignSurvival, ALIGN_GRACE_MINUTES, savedNotes } from '../systems/survival/needs.js';
import { saneSaveClock } from './offlineCopy.js';
import { isMembershipStore } from '../guilds/guilds.js';
import { createBankAccounts, createHouses, LOAN_AMNESTY } from '../trade/banking.js';
import { setItemFields } from '../items/itemTemplates.js';
import { restoreKnightlyOrderFlags } from '../guilds/knightlyGifts.js';
import { GUILD_GROUPS } from '../formats/factionFile.js';
import { appStorage } from '../platform/appStorage.js';
import { normalTribute } from '../world/lefayMonument.js';
import { normalPracticeHeld } from '../characters/masterSkills.js';
import { characterIdOf, adoptLegacyCards, mintCharacterId } from '../characters/characterId.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { STREAMING_TERRAIN_SCALE } from '../world/terrainSampler.js';
import { reviveForPlay } from '../player/deathRespawn.js';
import { setLightSource } from '../items/lightSource.js';
import { renownHpOf, onlineMpOf, offlineVitals } from '../characters/renownLayer.js';
import { stashedItemLists } from '../net/realmGoldLaw.js';
import { DEPOSIT_MAX, depositOrderOk } from '../net/bagLaw.js';
import { resetBlowEffects } from '../combat/blowEffects.js';
import { takeSavedCooldowns, giveSavedCooldowns } from './savedCooldowns.js';

const copyMembershipBook = (book) => Object.fromEntries(
  Object.entries(book ?? {}).map(([k, m]) => [k, { ...m }]));

const restoreMembershipBook = (book) => {
  const out = copyMembershipBook(book);
  const knightly = out[GUILD_GROUPS.KnightlyOrder];
  if (knightly) restoreKnightlyOrderFlags(knightly);
  return out;
};

// New fields need no version bump: an older save reads them as undefined. A mismatch refuses the load.
export const SAVE_VERSION = 1;
export const QUICKSAVE_KEY = 'dagger.quicksave';

// Fields that gate by a clock difference (training, tavern meals, rest night) must be saved here.
const ENTITY_FIELDS = [
  'name', 'gender', 'race', 'raceId', 'faceIndex',
  'lookRace',
  'characterId',
  'careerIndex', 'level', 'reflexes',
  'health', 'maxHealth', 'magicka', 'maxMagicka', 'fatigue',
  'currentBreath',
  'startingLevelUpSkillSum', 'currentLevelUpSkillSum',
  'readyToLevelUp', 'pendingLevel', 'pendingBonusPool', 'chargenDone',
  'levelingSystem', 'levelProgress', 'levelRollUp',
  'legacyChoice',
  'firstName', 'lastName',
  'biographyResistDiseaseMod', 'biographyResistMagicMod', 'biographyAvoidHitMod',
  'biographyResistPoisonMod', 'biographyFatigueMod', 'biographyReactionMod',
  'timeOfLastSkillTraining',
  'lastSkillCheckTime',
  'foragingWait',
  'daedraSummonDay', 'daedraSummonIndex',
  'lastTimePlayerAteOrDrankAtTavern',
  'minMetalToHit',
  'testRoom',
  'realmCopy',
  'restNightAt',
  'legacyBlessings',
  'appearances',
];

export const newSkillsRecentlyRaised = () => [0, 0];

// Only the eleven social-group reputations. reactionMods is not saved, and an older save's key is ignored.
const REP_ARRAYS = ['sGroupReputations'];

export const copyEffectEntry = (a) => {
  const c = { ...a };
  if (a.effect) c.effect = { ...a.effect };
  if (a.statMods) c.statMods = { ...a.statMods };
  if (a.statMaxMods) c.statMaxMods = { ...a.statMaxMods };
  if (a.skillMods) c.skillMods = { ...a.skillMods };
  if (a.caster?.isPlayer === true && !a.caster.peer) c.casterIsPlayer = true;
  else if (a.caster && a.caster.isPlayer !== true) {
    c.casterIsPlayer = false;
    if (Number.isFinite(a.caster.damageScale) && a.caster.damageScale !== 1) c.casterDamageScale = a.caster.damageScale;
  }

  // The caster is a live scene reference, so it never goes into the save.
  delete c.caster;
  return c;
};

export function bagTakesSaved(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, t] of Object.entries(raw)) {
    if (id.length > 64 || !t || typeof t.material !== 'string' || !Number.isSafeInteger(t.qty) || t.qty < 1 || t.qty > DEPOSIT_MAX) continue;
    out[id] = { material: t.material, qty: t.qty, ...(depositOrderOk(t.order) ? { order: t.order } : {}) };
  }
  return out;
}

// An option not named in this parameter list is dropped without a word, so a new host block must be added here.
export function snapshotPlayer(entity, { position = null, pose = null, classicMinutes = 0, readiedSpellIndex = null, world = null, locationKey = null, quest = null, talk = null, interior = null, dungeon = null, travelMap = null, escortingFaces = null, quickslots = null, spawns = null, smallerDungeonsState = 0, modData = null } = {}) {
  const snap = { v: SAVE_VERSION, position, pose, classicMinutes, readiedSpellIndex, world, locationKey, quest, talk, interior, dungeon, travelMap, escortingFaces, quickslots, spawns, smallerDungeonsState, modData, terrainScale: STREAMING_TERRAIN_SCALE };
  if (sharedClockOn()) snap.worldMinutes = worldMinutesToSave();
  snap.weather = snapshotWeather();
  characterIdOf(entity);
  for (const k of ENTITY_FIELDS) snap[k] = entity[k];
  // The raw maximum is saved, not the limited one, or a lycanthrope's urge penalty becomes permanent.
  if ('rawMaxHealth' in entity) snap.maxHealth = entity.rawMaxHealth;
  // The online Renown layer never reaches a save: vitals are written as they would read without it.
  if (renownHpOf(entity) || onlineMpOf(entity)) Object.assign(snap, offlineVitals(entity));
  snap.stats = { ...entity.stats };
  snap.survival = entity.survival ? { ...entity.survival, notes: undefined } : null;
  snap.skills = Array.isArray(entity.skills) ? [...entity.skills] : entity.skills;
  const abilities = saveAbilityProgress(entity);
  if (abilities) snap.combatAbilities = abilities;
  snap.skillUses = [...(entity.skillUses ?? [])];
  snap.skillUseFrac = Array.isArray(entity.skillUseFrac) ? [...entity.skillUseFrac] : null;
  snap.skillProgress = Array.isArray(entity.skillProgress) ? [...entity.skillProgress] : null;
  snap.masterSkills = entity.masterSkills === true;
  snap.masterSkillsAsked = !!entity.masterSkillsAsked;
  snap.masterSkillsInfoSeen = !!entity.masterSkillsInfoSeen;
  snap.masterPracticeHeld = normalPracticeHeld(entity.masterPracticeHeld);
  snap.lefayTribute = normalTribute(entity.lefayTribute);
  snap.masteredSkills = Array.isArray(entity.masteredSkills) ? [...entity.masteredSkills] : [];
  snap.masteryPrompted = Array.isArray(entity.masteryPrompted) ? [...entity.masteryPrompted] : [];
  snap.arcanePath = isPathId(entity.arcanePath) ? entity.arcanePath : null;
  snap.pathPrompted = entity.pathPrompted === true;
  // R6.2b (M15): martial paths are retired. A save keeps only the notice still owed to a former holder (martialPaths.js).
  const martialRetired = retiredMartialOf(entity);
  if (martialRetired) snap.martialRetired = martialRetired;
  snap.career = entity.career ? { ...entity.career } : null;
  if (snap.career) {
    delete snap.career.martialMirror;
    snap.career.arcaneMirror = { path: snap.arcanePath, prompted: snap.pathPrompted, of: snap.characterId };
  }
  snap.items = [...(entity.items ?? []), ...heldOutOf(entity)].map((it) => ({ ...it }));
  snap.activeLoadout = entity.activeLoadout === 2 ? 2 : 1;
  snap.reserveHands = (entity.reserveHands ?? []).map(item => item ? entity.items.indexOf(item) : -1);
  snap.goldPieces = entity.goldPieces ?? 0;
  snap.wagonItems = (entity.wagonItems ?? []).map((it) => ({ ...it }));
  snap.bagItems = (entity.bagItems ?? []).map((it) => ({ ...it }));
  snap.bagTakes = bagTakesSaved(entity.bagTakes);
  snap.furnishings = (entity.furnishings ?? []).map((it) => ({ ...it }));
  snap.otherItems = (entity.otherItems ?? []).map((it) => ({ ...it }));
  snap.sceneCache = entity.sceneCache ? snapshotSceneCache(entity.sceneCache) : null;
  snap.bankAccounts = (entity.bankAccounts ?? []).map((a) => ({ ...a }));
  snap.houses = (entity.houses ?? []).map((h) => ({ ...h }));
  snap.ownedShip = entity.ownedShip ?? -1;
  snap.boatCabinLink = readBankCabinLink(entity.boatCabinLink);
  if (entity.shipCrossed === true) snap.shipCrossed = true;
  snap.loanAmnesty = Number.isSafeInteger(entity.loanAmnesty) ? entity.loanAmnesty : LOAN_AMNESTY;
  snap.binderGift = Number.isSafeInteger(entity.binderGift) ? entity.binderGift : BINDER_GIFT;
  snap.walletGift = Number.isSafeInteger(entity.walletGift) ? entity.walletGift : WALLET_GIFT;
  snap.psijicSeals = Number.isSafeInteger(entity.psijicSeals) && entity.psijicSeals >= 0 ? entity.psijicSeals : 0;
  snap.psijicSealEpoch = Number.isSafeInteger(entity.psijicSealEpoch) && entity.psijicSealEpoch >= 0 ? entity.psijicSealEpoch : 0;
  // R3 migration (D7): a character saved after R3 owes no scribe refund; one restored from an older save gets it once.
  snap.spellRefundEpoch = Number.isSafeInteger(entity.spellRefundEpoch) ? entity.spellRefundEpoch : SPELL_REFUND_EPOCH;
  snap.parkedRespec = sanitizeParkedRespec(entity.parkedRespec);
  snap.lastRespecRid = typeof entity.lastRespecRid === 'string' && entity.lastRespecRid.length <= 80 ? entity.lastRespecRid : null;
  snap.lockpickGift = Number.isSafeInteger(entity.lockpickGift) ? entity.lockpickGift : LOCKPICK_GIFT;
  snap.portalGift = Number.isSafeInteger(entity.portalGift) ? entity.portalGift : PORTAL_GIFT;
  snap.boardShipPosition = entity.boardShipPosition ?? null;
  snap.rentedRooms = (entity.rentedRooms ?? []).map((r) => ({ ...r }));
  snap.anchorPosition = entity.anchorPosition ? { ...entity.anchorPosition } : null;
  if (entity.wayfarerAnchor) snap.wayfarerAnchor = { ...entity.wayfarerAnchor };
  snap.racialOverridePending = entity.racialOverridePending ? { ...entity.racialOverridePending } : null;
  snap.spells = [
    ...(entity.spells ?? []).map((sp) => ((sp?.custom || sp?.rri || sp?.edited || sp?.builtIn) ? JSON.parse(JSON.stringify(sp)) : sp.index)),
    ...(entity.spellsPending ?? []),
  ];
  snap.activeEffects = (entity.activeEffects ?? []).filter((a) => !a.heldItem && !a.bundleDuel).map(copyEffectEntry);
  // Seconds left on the guard, death-save, proc and Discipline cooldowns, so a reload does not ready them (savedCooldowns.js).
  const cooldowns = takeSavedCooldowns(entity);
  if (Object.keys(cooldowns).length) snap.cooldowns = cooldowns;
  for (const k of REP_ARRAYS) snap[k] = entity[k] ? [...entity[k]] : null;
  snap.crimeCommitted = entity.crimeCommitted ?? 0;
  const shopTheftBans = entity.shopTheftBans;
  if (shopTheftBans) snap.shopTheftBans = { day: shopTheftBans.day, shops: [...shopTheftBans.shops] };
  snap.haveShownSurrenderDialogue = !!entity.haveShownSurrenderDialogue;
  snap.thievesGuildRequirementTally = entity.thievesGuildRequirementTally ?? 0;
  snap.darkBrotherhoodRequirementTally = entity.darkBrotherhoodRequirementTally ?? 0;
  snap.timeForThievesGuildLetter = entity.timeForThievesGuildLetter ?? 0;
  snap.timeForDarkBrotherhoodLetter = entity.timeForDarkBrotherhoodLetter ?? 0;
  snap.legalRep = entity.legalRep ? { ...entity.legalRep } : null;
  snap.standing = snapshotStanding(entity);
  snap.arena = arenaLadderSnapshot(entity.arenaLadder ?? null);
  snap.cardRegulars = regularsBookRestore(entity.cardRegulars);
  snap.iliacForfeits = forfeitsBookRestore(entity.iliacForfeits);
  snap.gambitPurses = gambitPursesRestore(entity.gambitPurses);
  snap.gambitCrown = gambitCrownRestore(entity.gambitCrown);
  snap.arena.replays = arenaReplaysSnapshot(entity.arenaReplays ?? []);
  snap.arenaLeague = arenaLeagueSnapshot(entity.arenaLeague ?? null);
  snap.pendingFactionRep = (entity.pendingFactionRep ?? []).map((r) => ({ ...r }));
  snap.backStory = [...(entity.backStory ?? [])];

  // An index into snap.items, so nothing may be removed from the saved list before the load relinks it.
  snap.lightSourceIndex = entity.lightSource
    ? (entity.items ?? []).indexOf(entity.lightSource) : -1;

  snap.factionRep = entity.factionRep
    ? snapshotFactionRep(entity.factionRep)
    : (entity.savedFactionRep ?? null);
  snap.guildMemberships = entity.guildMemberships
    ? (isMembershipStore(entity.guildMemberships)
      ? { mortal: copyMembershipBook(entity.guildMemberships.mortal), vampire: copyMembershipBook(entity.guildMemberships.vampire) }
      : copyMembershipBook(entity.guildMemberships))
    : null;
  snap.discovery = snapshotDiscovery();
  snap.worldVariation = getWorldVariationSaveData();
  snap.automap = snapshotAutomap(snap.classicMinutes);
  snap.regionPrices = entity.regionPrices ? { ...entity.regionPrices } : null;
  snap.regionConditions = snapshotRegionConditions(entity.regionConditions);
  snap.skillsRecentlyRaised = entity.skillsRecentlyRaised
    ? [...entity.skillsRecentlyRaised] : null;
  snap.previousVampireClan = entity.previousVampireClan ?? 0;
  snap.timeToBecomeVampireOrWerebeast = entity.timeToBecomeVampireOrWerebeast ?? 0;
  return snap;
}

// Every faction field that play writes must be listed in the columns, or a load resets it to FACTION.TXT.
export const FACTION_RELATION_COLUMNS = Object.freeze([
  'ally1', 'ally2', 'ally3', 'enemy1', 'enemy2', 'enemy3',
  'ruler', 'rulerPowerBonus', 'rulerNameSeed',
]);

export function snapshotFactionRep(store) {
  const ids = [...store.dict.keys()].sort((a, b) => a - b);
  const rep = [], flags = [], power = [];
  const out = { ids, rep, flags, power };
  for (const k of FACTION_RELATION_COLUMNS) out[k] = [];
  for (const id of ids) {
    const f = store.dict.get(id);
    rep.push(f.rep); flags.push(f.flags); power.push(f.power);
    for (const k of FACTION_RELATION_COLUMNS) out[k].push(f[k]);
  }
  return out;
}

export function restoreFactionRep(store, snap) {
  if (!store || !snap?.ids) return false;
  for (let i = 0; i < snap.ids.length; i++) {
    const f = store.dict.get(snap.ids[i]);
    if (!f) continue;
    f.rep = snap.rep[i]; f.flags = snap.flags[i]; f.power = snap.power[i];
    for (const k of FACTION_RELATION_COLUMNS) if (snap[k]) f[k] = snap[k][i];
  }
  return true;
}

// A spell that could not resolve at load is held in spellsPending, and the next save writes it back.
/**
 * @param {any} entity
 * @param {Map<number, any>|null} spellsByIndex
 * @returns {number}
 */
export function resolvePendingSpells(entity, spellsByIndex) {
  const pending = entity?.spellsPending;
  if (!spellsByIndex || !pending?.length) return 0;
  const still = [];
  let got = 0;
  for (const s of pending) {
    const found = spellsByIndex.get(s);
    if (found) { (entity.spells ??= []).push(found); got++; } else still.push(s);
  }
  entity.spellsPending = still;
  if (got) seedCustomSpellIndex(entity.spells);
  return got;
}

const REVENANT_VENDOR = 'Revenant';
const LEGACY_VENDOR = 'ProjectLegacy';
const listsOf = (/** @type {any[]} */ ...ls) => ls.filter(Array.isArray);
const arrayOf = (/** @type {any} */ x) => (Array.isArray(x) ? x : []);
/** @param {any} snap */
function heldItemLists(snap) {
  const out = [];
  for (const scene of arrayOf(snap?.sceneCache?.scenes)) {
    out.push(...listsOf(Object.values(scene?.decorOwn ?? {})));
    for (const shelf of Object.values(scene?.guildShelves ?? {})) out.push(...listsOf(shelf?.items));
  }
  for (const foe of arrayOf(snap?.world?.foes)) if (!foe?.dead) out.push(...listsOf(foe?.items));
  for (const guard of arrayOf(snap?.world?.guards)) out.push(...listsOf(guard?.items));
  for (const foe of arrayOf(snap?.interior?.foes)) out.push(...listsOf(foe?.items));
  for (const guard of arrayOf(snap?.interior?.guards)) out.push(...listsOf(guard?.items));
  for (const r of arrayOf(snap?.modData?.[REVENANT_VENDOR]?.list)) out.push(...listsOf(r?.took));
  for (const q of arrayOf(snap?.quest?.machine?.quests)) {
    for (const res of arrayOf(q?.resources)) {
      if (res?.resourceSpecific?.item) out.push([res.resourceSpecific.item]);
      out.push(...listsOf(res?.resourceSpecific?.itemQueue));
    }
  }
  const line = snap?.modData?.[LEGACY_VENDOR];
  for (const p of arrayOf(line?.people)) out.push(...listsOf(p?.bequest));
  out.push(...listsOf(line?.pending?.bequest));
  for (const r of arrayOf(line?.remains)) out.push(...listsOf(r?.items, r?.first));
  return out;
}
/**
 * @param {any} snap
 * @param {any} [own]
 */
export const savedItemLists = (snap, own = snap) => [...listsOf(own?.items, own?.wagonItems, own?.bagItems, own?.furnishings, own?.otherItems), ...stashedItemLists(snap), ...heldItemLists(snap)];

/** @param {any[][]} repairLists */
export function repairItemLists(repairLists) {
  for (const list of repairLists) removeRetiredItems(list);
  for (const list of repairLists) {
    const n = repairUnmintedConditions(list);
    if (n) console.info(`[save] DISC21-A: ${n} item(s) given the condition they were never minted with`);
  }
  for (const list of repairLists) {
    const n = repoolWeaponConditions(list);
    if (n) console.info(`[save] WEAPON-POOL: ${n} weapon(s) moved to the one condition pool`);
  }
  for (const list of repairLists) {
    const n = repairRarityNames(list);
    if (n) console.info(`[save] DISC29-B: ${n} item name(s) given back the word their make wrote`);
  }
  for (const list of repairLists) {
    const n = repairCraftedNames(list);
    if (n) console.info(`[save] NAME-KEPT: ${n} crafted item name(s) built on their own base again`);
  }
  for (const list of repairLists) {
    const n = nameEmbers(list);
    if (n) console.info(`[save] WB12a: ${n} stone record(s) named Deadlands Embers`);
  }
  for (const list of repairLists) {
    const n = repairRarityBases(list);
    if (n) console.info(`[save] RARITY-WEAR: ${n} rolled piece(s) on a base nothing can wear moved to one a slot takes`);
  }
  for (const list of repairLists) {
    const n = repairUpgradeWorth(list);
    if (n) console.info(`[save] UPGRADE-WORTH: ${n} upgraded piece(s) given back the worth of their rolled lines`);
  }
  for (const list of repairLists) cleanBinders(list);
  for (const list of repairLists) {
    const n = repairPartsWeights(list);
    if (n) console.info(`[save] PARTS-WEIGHT: ${n} boat parts item(s) weighed as their hull alone`);
  }
}

export const SAVED_SPELL_SCALING_LEVEL_MAX = 100;

const sameEffect = (/** @type {any} */ a, /** @type {any} */ b) => !!a && !!b
  && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => a[k] === b[k]);
const sameEffects = (/** @type {any} */ a, /** @type {any} */ b) => {
  const x = Array.isArray(a) ? a : [], y = Array.isArray(b) ? b : [];
  return x.length === y.length && x.every((e, i) => sameEffect(e, y[i]));
};

/** @param {any} s @param {Map<number, any> | null} [stockByIndex] */
export function sanitizeSavedSpell(s, stockByIndex = null) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const out = { ...s };
  if (Array.isArray(s.effects)) out.effects = s.effects.map((/** @type {any} */ e) => (e && typeof e === 'object' ? { ...e } : e));
  if (out.maxScalingLevel === 0) out.maxScalingLevel = null;
  else if (out.maxScalingLevel !== undefined && out.maxScalingLevel !== null) {
    if (!Number.isInteger(out.maxScalingLevel) || out.maxScalingLevel < 1 || out.maxScalingLevel > SAVED_SPELL_SCALING_LEVEL_MAX) {
      delete out.maxScalingLevel;
    }
  }
  // An older save marks a renamed stock spell custom. It becomes `edited` only when its effects are the stock record's:
  // a classic import shares the index, and vampire and werebeast spells carry a tag and a minimum cost.
  const stock = Number.isInteger(out.index) && out.index >= 0 ? stockByIndex?.get?.(out.index) : null;
  if (out.custom && !out.tag && !out.minimumCastingCost && !out.builtIn && (out.rri || (stock && sameEffects(out.effects, stock.effects)))) {
    delete out.custom;
    out.edited = true;
  }
  return out;
}

let _restores = 0;
export const restoresSoFar = () => _restores;
export function restorePlayer(entity, snap, spellsByIndex = null, { load = true } = {}) {
  if (!snap || snap.v !== SAVE_VERSION) {
    console.warn(`[save] version mismatch (got ${snap?.v}, want ${SAVE_VERSION}); refusing`);
    return null;
  }
  if (load) { _restores++; clearSkippedSpans(); }
  if (saneSaveClock(snap.classicMinutes) === null || (snap.worldMinutes != null && saneSaveClock(snap.worldMinutes) === null)) {
    snap = { ...snap, classicMinutes: saneSaveClock(snap.classicMinutes) ?? Math.floor(worldMinutes()), worldMinutes: saneSaveClock(snap.worldMinutes) ?? undefined };
  }
  // The max magicka accessor must exist before the ENTITY_FIELDS copy, or the saved number freezes the ceiling.
  defineLiveMaxMagicka(entity);
  defineLiveMaxHealth(entity);
  for (const k of ENTITY_FIELDS) entity[k] = snap[k];
  resetBlowEffects(entity);
  entity.oghmaLevelUp = false;
  releaseCapLatch(entity);
  if (typeof snap.characterId !== 'string' || !snap.characterId) {
    entity.characterId = mintCharacterId();
    adoptLegacyCards(appStorage(), entity.name, entity.characterId);
  }
  // Decided on the save's own health, run after effects and survival restore, or the old poison kills again.
  const loadDeadOnline = isOnlinePage() && !((entity.health ?? 0) > 0);
  entity.stats = { ...snap.stats };
  entity.survival = snap.survival && typeof snap.survival === 'object' ? { ...snap.survival, notes: savedNotes(snap.survival) } : null;
  if (entity.fatigue == null) entity.fatigue = ((snap.stats?.strength ?? 0) + (snap.stats?.endurance ?? 0)) * 64;
  entity.skills = Array.isArray(snap.skills) ? [...snap.skills] : snap.skills;
  restoreAbilityProgress(entity, snap.combatAbilities);
  entity.skillUses = [...snap.skillUses];
  entity.skillUseFrac = Array.isArray(snap.skillUseFrac) ? [...snap.skillUseFrac] : null;
  entity.skillProgress = Array.isArray(snap.skillProgress) ? [...snap.skillProgress] : null;
  entity.masterSkills = snap.masterSkills === true;
  entity.masterSkillsAsked = snap.masterSkillsAsked === true;
  entity.masterSkillsInfoSeen = snap.masterSkillsInfoSeen === true;
  entity.masterPracticeHeld = normalPracticeHeld(snap.masterPracticeHeld);
  entity.lefayTribute = normalTribute(snap.lefayTribute);
  entity.masteredSkills = Array.isArray(snap.masteredSkills) ? snap.masteredSkills.filter(Number.isInteger) : [];
  entity.masteryPrompted = Array.isArray(snap.masteryPrompted) ? snap.masteryPrompted.filter(Number.isInteger) : [];
  entity.arcanePath = isPathId(snap.arcanePath) ? snap.arcanePath : null;
  entity.pathPrompted = snap.pathPrompted === true;
  // R6.2b (M15): an old save's martial path (its field or the career mirror) converts here, once: the path is not
  // restored, and the notice is owed until shown (src/scenes/shared.js). The free respec is the Psijic Seal epoch.
  entity.martialRetired = retiredMartialOf(snap);
  delete entity.martialPath;
  delete entity.martialPrompted;
  const arcMirror = snap.career?.arcaneMirror;
  const arcMirrored = snap.arcanePath === undefined && arcMirror?.of === snap.characterId
    && (arcMirror.path === null || (isPathId(arcMirror.path) && !pathFindings({ arcanePath: arcMirror.path, masteredSkills: snap.masteredSkills }).length));
  if (arcMirrored) { entity.arcanePath = arcMirror.path; entity.pathPrompted = arcMirror.prompted === true; }
  entity._mentor = null;
  entity._partyLevel = null;
  entity.career = snap.career ? { ...snap.career } : entity.career;
  if (snap.career) { delete entity.career.martialMirror; delete entity.career.arcaneMirror; }
  entity.items = snap.items.map((it) => setItemFields(it));
  entity.activeLoadout = snap.activeLoadout === 2 ? 2 : 1;
  entity.reserveHands = [0, 1].map(i => {
    const index = snap.reserveHands?.[i];
    return Number.isInteger(index) ? entity.items[index] ?? null : null;
  });
  entity.wagonItems = (snap.wagonItems ?? []).map((it) => setItemFields(it));
  entity.bagItems = (snap.bagItems ?? []).map((it) => setItemFields(it));
  entity.bagTakes = bagTakesSaved(snap.bagTakes);
  entity.furnishings = (snap.furnishings ?? []).map((it) => setItemFields(it));
  entity.otherItems = (snap.otherItems ?? []).map((it) => setItemFields(it));
  // Repairs run over every item list in the save, before the scene cache and host data are restored from it.
  const repairLists = savedItemLists(snap, entity);
  repairItemLists(repairLists);
  const strayLists = repairLists.filter((l) => l !== entity.items), strayRooms = arrayOf(snap.sceneCache?.scenes).map((s) => s?.decorOwn);
  const strayKeys = foldStrayWeirKeys(strayLists, strayRooms);
  if (strayKeys) console.info(`[save] KEY-FACE: ${strayKeys} Weir Key face(s) outside the pack folded away - the account holds the keys`);
  const strayFaces = foldStrayFaces(strayLists, strayRooms);
  if (strayFaces) console.info(`[save] KEY-FACE: ${strayFaces} festival face(s) outside the pack folded away - the account holds them`);
  entity.rentedRooms = (snap.rentedRooms ?? []).map((r) => ({ ...r }));
  // An empty saved table counts as none: it is truthy, and an empty bank crashes every bank reader.
  entity.bankAccounts = snap.bankAccounts?.length ? snap.bankAccounts.map((a) => ({ ...a })) : createBankAccounts();
  entity.sceneCache = restoreSceneCache(createSceneCache(), snap.sceneCache);
  entity.houses = snap.houses?.length ? snap.houses.map((h) => ({ ...h })) : createHouses(entity.bankAccounts.length);
  entity.ownedShip = snap.ownedShip ?? -1;
  entity.boatCabinLink = readBankCabinLink(snap.boatCabinLink);
  if (snap.shipCrossed === true) entity.shipCrossed = true; else delete entity.shipCrossed;
  entity.loanAmnesty = Number.isSafeInteger(snap.loanAmnesty) ? snap.loanAmnesty : 0;
  entity.portalGift = Number.isSafeInteger(snap.portalGift) ? snap.portalGift : 0;
  entity.walletGift = Number.isSafeInteger(snap.walletGift) ? snap.walletGift : 0;
  entity.psijicSeals = Number.isSafeInteger(snap.psijicSeals) && snap.psijicSeals >= 0 ? snap.psijicSeals : 0;
  entity.psijicSealEpoch = Number.isSafeInteger(snap.psijicSealEpoch) && snap.psijicSealEpoch >= 0 ? snap.psijicSealEpoch : 0;
  entity.spellRefundEpoch = Number.isSafeInteger(snap.spellRefundEpoch) && snap.spellRefundEpoch >= 0 ? snap.spellRefundEpoch : 0;
  entity.parkedRespec = sanitizeParkedRespec(snap.parkedRespec);
  entity.lastRespecRid = typeof snap.lastRespecRid === 'string' && snap.lastRespecRid.length <= 80 ? snap.lastRespecRid : null;
  entity.lockpickGift = Number.isSafeInteger(snap.lockpickGift) ? snap.lockpickGift : 0;
  entity.binderGift = Number.isSafeInteger(snap.binderGift) ? snap.binderGift : 0;
  entity.boardShipPosition = snap.boardShipPosition ?? null;
  entity.anchorPosition = snap.anchorPosition ? { ...snap.anchorPosition } : null;
  entity.wayfarerAnchor = snap.wayfarerAnchor ? { ...snap.wayfarerAnchor } : null;
  entity.skillsRecentlyRaised = snap.skillsRecentlyRaised != null
    ? [...snap.skillsRecentlyRaised] : newSkillsRecentlyRaised();
  entity.previousVampireClan = snap.previousVampireClan ?? 0;
  entity.timeToBecomeVampireOrWerebeast = snap.timeToBecomeVampireOrWerebeast ?? 0;
  entity.racialOverridePending = snap.racialOverridePending ? { ...snap.racialOverridePending } : null;
  entity.goldPieces = snap.goldPieces ?? 0;
  // The equip table is derived: rebuilding it after the items are replaced keeps it off the discarded objects.
  rebuildEquipState(entity);
  const li = snap.lightSourceIndex ?? -1;
  setLightSource(entity, li >= 0 ? (entity.items[li] ?? null) : null);
  // Only a save from before the gold counter holds the purse as a Currency stack; it runs after the light relink.
  if (snap.goldPieces == null) {
    for (let i = entity.items.length - 1; i >= 0; i--) {
      const it = entity.items[i];
      if (it.group !== 'Currency') continue;
      entity.goldPieces += it.stackCount ?? 0;
      entity.items.splice(i, 1);
    }
  }
  for (const list of [entity.items, entity.wagonItems]) {
    // The fold runs below both index relinks, since removing a record earlier shifts every later item.
    const n = restackStones(list);
    if (n) console.info(`[save] SS1: ${n} Deadlands Ember record(s) folded into their stacks`);
  }
  for (const list of repairLists) tidyFoodInventory(list);
  givePortalGift(entity);
  giveWalletGift(entity);
  if (!isOnlinePage()) ensureOfflinePsijicSeals(entity);
  cleanBinders(entity.items);
  giveBinderGift(entity);
  giveLockpickGift(entity);
  entity.activeEffects = (snap.activeEffects ?? []).filter((a) => !a.heldItem && !a.bundleDuel).filter((a) => effectKindLoaded(a.kind)).map(copyEffectEntry);
  setPlayerCasterRef(entity);
  // The dream and death flags restore false until played or deployed, or a save made under a video stalls the turn.
  for (const a of entity.activeEffects) if (a.infection && !a.dreamPlayed) a.dreamScheduled = false;
  for (const a of entity.activeEffects) if (a.infection && !a.deployed) a.deathScheduled = false;
  for (const a of entity.activeEffects) if ((a.kind === 'racialOverride' || a.infection) && !a.permanent) a.permanent = true;
  for (const a of entity.activeEffects) if ((a.kind === 'drainAttribute' || a.kind === 'transferAttribute') && !(a.magnitude > 0)) a.ended = true;
  entity.racialOverride = entity.activeEffects.find((a) => a.kind === 'racialOverride' && !a.ended) ?? null;
  normalizeFedToday(entity, Math.floor(snap.classicMinutes ?? 0));
  entity.isInBeastForm = !!(entity.racialOverride?.racial === 'lycanthropy' && entity.racialOverride.isTransformed);
  // A character saved dead online loads at respawn health; offline loads are untouched.
  if (loadDeadOnline) reviveForPlay(entity);
  giveSavedCooldowns(entity, snap.cooldowns);
  // The bundle id counter is not saved, so it is lifted past the save's highest id before anything can cast.
  seedBundleSeq((snap.activeEffects ?? []).reduce((m, a) => Math.max(m, a.bundleId ?? 0), 0));
  // Online, the character clock is set before the held enchantments recast, or their stamps read the world clock.
  if (sharedClockOn()) setOwnMinutes(Math.floor(snap.classicMinutes));
  restartHeldEnchantments(entity);
  restoreWeather(snap.weather ?? null);
  const SUPERNATURAL_BEINGS = SOCIAL_GROUPS.SupernaturalBeings;
  // DFU never restores the SupernaturalBeings reputation (index 6), so the live value stays, as in classic.
  for (const k of REP_ARRAYS) {
    if (!snap[k]) continue;
    const kept = entity[k]?.[SUPERNATURAL_BEINGS];
    entity[k] = [...snap[k]];
    if (k === 'sGroupReputations') entity[k][SUPERNATURAL_BEINGS] = kept ?? 0;
  }
  entity.crimeCommitted = snap.crimeCommitted ?? 0;
  entity.shopTheftBans = Number.isSafeInteger(snap.shopTheftBans?.day) && Array.isArray(snap.shopTheftBans?.shops)
    ? { day: snap.shopTheftBans.day, shops: snap.shopTheftBans.shops.filter((shop) => typeof shop === 'string') }
    : null;
  entity.haveShownSurrenderDialogue = snap.haveShownSurrenderDialogue ?? false;
  entity.thievesGuildRequirementTally = snap.thievesGuildRequirementTally ?? 0;
  entity.darkBrotherhoodRequirementTally = snap.darkBrotherhoodRequirementTally ?? 0;
  entity.timeForThievesGuildLetter = snap.timeForThievesGuildLetter ?? 0;
  entity.timeForDarkBrotherhoodLetter = snap.timeForDarkBrotherhoodLetter ?? 0;
  entity.legalRep = snap.legalRep ? { ...snap.legalRep } : {};
  restoreStanding(entity, snap.standing);
  entity.arenaLadder = arenaLadderRestore(snap.arena);
  entity.cardRegulars = regularsBookRestore(snap.cardRegulars);
  entity.iliacForfeits = forfeitsBookRestore(snap.iliacForfeits);
  entity.gambitPurses = gambitPursesRestore(snap.gambitPurses);
  entity.gambitCrown = gambitCrownRestore(snap.gambitCrown);
  entity.arenaReplays = arenaReplaysRestore(snap.arena?.replays);
  entity.arenaLeague = arenaLeagueRestore(snap.arenaLeague);
  // The clamp runs after the region data is restored, so it pins the restored values.
  clampLegalReputations(entity);
  if (snap.pendingFactionRep) entity.pendingFactionRep = snap.pendingFactionRep.map((r) => ({ ...r }));
  if (snap.backStory) entity.backStory = [...snap.backStory];
  if (snap.factionRep) {
    if (entity.factionRep) restoreFactionRep(entity.factionRep, snap.factionRep);
    // A store-less entity stashes the columns so the next save writes them back.
    else entity.savedFactionRep = snap.factionRep;
  }
  entity.guildMemberships = snap.guildMemberships
    ? (isMembershipStore(snap.guildMemberships)
      ? { mortal: restoreMembershipBook(snap.guildMemberships.mortal), vampire: restoreMembershipBook(snap.guildMemberships.vampire) }
      : restoreMembershipBook(snap.guildMemberships))
    : {};
  // An id that cannot resolve is held, not dropped, because the spell table may not be loaded yet.
  const _pending = [];
  entity.spells = (snap.spells ?? []).map((s) => {
    if (typeof s === 'object' && s !== null) return sanitizeSavedSpell(s, spellsByIndex);
    const found = spellsByIndex ? spellsByIndex.get(s) : null;
    if (!found) { _pending.push(s); return null; }
    return found;
  }).filter(Boolean);
  entity.spellsPending = _pending;
  if (_pending.length) {
    console.warn(`[save] ${_pending.length} spell(s) could not be resolved`
      + `${spellsByIndex ? '' : ' (SPELLS.STD not loaded yet)'} - HELD, not dropped:`, _pending);
  }
  seedCustomSpellIndex(entity.spells);
  // R3 migration (D7): made spells reprice at cast (R3.5); the scribe gold of each one whose price rose comes back once.
  if (load) {
    const refund = refundRepricedSpells(entity);
    if (refund.gold > 0) console.info(`[save] R3: ${refund.gold} gold refunded for ${refund.spells.length} repriced spell(s)`);
  }
  if (snap.arcanePath === undefined && !arcMirrored && !entity.arcanePath) {
    const witnessed = pathWitnessed(entity.spells, entity.masteredSkills);
    if (witnessed) { entity.arcanePath = witnessed; entity.pathPrompted = true; }
  }
  repairLostCurses(entity, { now: Math.floor(snap.classicMinutes ?? 0) });
  restoreDiscovery(snap.discovery);
  clearWorldDataVariants();
  restoreWorldVariationData(snap.worldVariation ?? null);
  restoreAutomap(snap.automap ?? null);
  entity.regionPrices = snap.regionPrices ? { ...snap.regionPrices } : {};
  entity.regionConditions = restoreRegionConditions(snap.regionConditions);
  entity.lastGameMinutes = Math.floor(snap.classicMinutes ?? 0);
  resetMagicRoundMarker(Math.floor(snap.classicMinutes ?? 0));
  if (sharedClockOn()) {
    const own = Math.floor(snap.classicMinutes ?? 0), at = worldMinutes();
    const left = snap.joinFresh ? null : Number.isFinite(snap.worldMinutes) ? Math.floor(snap.worldMinutes) : own;
    setOwnMinutes(own);
    if (!Number.isFinite(snap.worldMinutes)) clampMarkersAheadOf(entity, own);
    alignEntityClocks(entity, at);
    rollClimateWeathersForDay(Math.floor(at));
    alignSurvival(entity, own, own);
    if (left !== null) {
      payAbsenceWhenHeard(left, (now) => {
        normalizeAcross(entity, left, now);
        if (now - left > ALIGN_GRACE_MINUTES) alignSurvival(entity, Math.floor(ownMinutes()), null);
      });
    }
  }
  return { position: snap.position, pose: snap.pose ?? null, classicMinutes: snap.classicMinutes, readiedSpellIndex: snap.readiedSpellIndex, world: snap.world ?? null, locationKey: snap.locationKey ?? null, quest: questBlockOnOwnClock(snap) ?? null, talk: snap.talk ?? null, interior: snap.interior ?? null, dungeon: snap.dungeon ?? null, travelMap: snap.travelMap ?? null, escortingFaces: snap.escortingFaces ?? null, quickslots: snap.quickslots ?? null, spawns: snap.spawns ?? null, smallerDungeonsState: snap.smallerDungeonsState ?? 0, modData: snap.modData ?? null, terrainScale: snap.terrainScale ?? null };
}

// Only for a save with no worldMinutes: a last-marker is never ahead of the restored clock.
export function clampMarkersAheadOf(entity, own) {
  if (!entity || !Number.isFinite(own)) return 0;
  const day = Math.floor(own / 1440);
  let n = 0;
  const cap = (a, k, max) => { if (Number.isFinite(a[k]) && a[k] > max) { a[k] = max; n++; } };
  for (const a of entity.activeEffects ?? []) {
    if (!a || typeof a !== 'object') continue;
    if (a.kind === 'disease') { cap(a, 'lastDay', day); cap(a, 'startingDay', day); }
    cap(a, 'lastMinute', own);
    for (const k of ['lastKilledInnocent', 'lastCastMorphSelf', 'lastMorphHeal', 'lastUrgeNotify', 'lastTimeFed', 'vitaeAt', 'turnedAt']) cap(a, k, own);
  }
  return n;
}

// The door of the saved dungeon comes first, then a door on the player pixel, never a door of a neighbor.
/**
 * @param {Array<{door:{doorType:number}, group?:string, dfLocation?:any}>} doors
 * @param {{group?:string}|null} site
 * @param {string|null} locationKey
 */
export function dungeonStartDoorFor(doors, site, locationKey = null) {
  const id = /^dungeon:(\d+)$/.exec(String(locationKey ?? ''))?.[1] ?? null;
  const list = doors ?? [];
  const own = id != null ? list.find((e) => String(e?.dfLocation?.dungeon?.recordElement?.header?.locationId ?? '') === id) : null;
  if (own) return own;
  const here = site?.group != null ? list.find((e) => e?.group === site.group) : null;
  return here ?? site ?? null;
}

export function dungeonPixelFor(locationKey, locations, toPixel) {
  const m = /^dungeon:(\d+)$/.exec(String(locationKey ?? ''));
  if (!m) return null;
  const id = Number(m[1]);
  for (const loc of locations ?? []) {
    if (!loc?.hasDungeon || loc.dungeon?.recordElement?.header?.locationId !== id || !loc.mapTableData) continue;
    const p = toPixel(loc.mapTableData);
    return p ? { x: p.x, y: p.y } : null;
  }
  return null;
}

export function composeSessionState({ questBridge = null, talk = null, spawnLedger = null } = {}) {
  return {
    quest: questBridge ? questBridge.snapshot() : null,
    talk: talk ? { ...talk.mill.getSaveData(), ...talk.tree.getSaveData(), ...talk.session.getSaveData() } : null,
    travelMap: travelMapSaveData(),
    escortingFaces: getEscortFacesSaveData(),
    quickslots: quickslotSaveData(),
    spawns: spawnLedger ? spawnLedger.toJSON() : null,
  };
}

// A quest item goes when its quest is gone or tombstoned; any other item goes when it has no resolved name.
export function removeOrphanedItems(entity, collection, getQuest) {
  let n = 0;
  for (let i = (collection?.length ?? 0) - 1; i >= 0; i--) {
    const it = collection[i];
    if (!it) continue;
    let orphaned = false;
    if (it.questItem) {
      const q = getQuest?.(it.questUID) ?? null;
      orphaned = !q || !!q.questTombstoned;
    } else {
      orphaned = !it.name && !it.shortName && !templateByIndex(it.templateIndex)?.name;
    }
    if (!orphaned) continue;
    if (entity && isEquipped(it)) unequipSlot(entity, it.equipSlot);
    collection.splice(i, 1);
    n++;
  }
  return n;
}

export function removeAllOrphanedItems(entity, getQuest) {
  if (!entity) return 0;
  let count = 0;
  count += removeOrphanedItems(entity, entity.items, getQuest);
  count += removeOrphanedItems(entity, entity.wagonItems, getQuest);
  count += removeOrphanedItems(entity, entity.bagItems ?? [], getQuest);
  count += removeOrphanedItems(entity, entity.otherItems, getQuest);
  if (count > 0) console.log(`Removed ${count} orphaned items.`);
  return count;
}

export function restoreSessionState(extras, { questBridge = null, talk = null, entity = null, spawnLedger = null } = {}) {
  // A missing quest block leaves the live machine as it is; the other blocks restore their defaults.
  questBridge?.restore(extras?.quest ?? null);
  restoreTravelMapSaveData(extras?.travelMap ?? null);
  restoreEscortFacesSaveData(extras?.escortingFaces ?? null);
  restoreQuickslotSaveData(extras?.quickslots ?? null);
  spawnLedger?.load(extras?.spawns ?? null);
  if (extras?.talk && talk) {
    talk.mill.restoreSaveData(extras.talk);
    talk.tree.restoreSaveData(extras.talk);
    talk.session.restoreSaveData(extras.talk);
    talk.mill.removeOrphanedQuestRumors((id) => !!questBridge?.machine.getQuest(id));
  }
  if (entity && questBridge?.machine && extras?.quest != null) {
    // The orphan sweep runs after the quest machine restores, so it cannot live in restorePlayer.
    removeAllOrphanedItems(entity, (uid) => questBridge.machine.getQuest?.(uid) ?? null);
  }
  return !!extras?.quest;
}
