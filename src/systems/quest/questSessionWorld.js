import { racialSuppressTalk } from '../../afflictions/lycanthropy.js';
import { liveVampirism } from '../../afflictions/racialLive.js';
import { keptOffArenaGround } from '../../arena/arenaGround.js';
import { ENEMY_BASICS } from '../../characters/enemyBasics.js';
import {
  BANK_TYPES, GENDERS, getNameBankOfRegion, getRandomFullName, fullName as nameHelperFullName,
} from '../../characters/nameHelper.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { bumpSeed } from '../../formats/dfRandom.js';
import { GUILD_GROUPS } from '../../formats/factionFile.js';
import { REGION_RACES } from '../../formats/mapsFile.js';
import { TOKEN_TEXT } from '../../formats/textRsc.js';
import { isFaction2RelatedToFaction1 } from '../../guilds/factionRelations.js';
import { activeMemberships } from '../../guilds/guilds.js';
import { getDivine } from '../../guilds/guildVariants.js';
import { spellRecordOfIndex } from '../../items/loot.js';
import { changeLegalRep, legalRepOf } from '../../justice/court.js';
import { discoverBuilding, discoveredBuildings, discoverLocation } from '../../maps/discovery.js';
import { QUEST_FILES, questSwitchOn } from '../../quests/index.js';
import { fileSiteAt, fileRumour } from '../../quests/fileSites.js';   // quest files' named houses and rumours
import { questTaken } from '../../quests/offers.js';
import { isWorldRoom } from '../../net/wire.js';
import { getBool } from '../../platform/settings.js';
import { revenantRumor } from '../../revenants/revenant.js';
import { bossRumor } from '../../bestiary/clues.js';   // a hidden boss's rumour clue in its region
import { playerRumour } from '../../written/writtenRumours.js';   // WRITTEN WORLD: gossip about players
import { plainLines } from '../../scenes/shared.js';
import { AnswerPipeline, specialDungeonName, TALK_STRINGS } from '../../talk/answerPipeline.js';
import { NPCSession } from '../../talk/npcSession.js';
import { RumorMill, tokensToString } from '../../talk/rumorMill.js';
import {
  findFactionByTypeAndRegion, getCourtOfCurrentRegion, getPeopleOfCurrentRegion, getReactionToPlayer,
  locationCompassDirection, lordNameForFaction,
} from '../../talk/talk.js';
import { expandMessageBoxTokens, expandRandomTextRecord as expandTalkRecord } from '../../talk/talkMacros.js';
import { OATH_RACE_INDEX } from '../../talk/talkSession.js';
import { QUESTION_TYPE, TopicTree } from '../../talk/topicTree.js';
import { isHouseOwned } from '../../trade/banking.js';
import { tokenRows } from '../../ui/messageBox.js';
import { messageBox } from '../../ui/notify.js';
import { localizedText } from '../../ui/textManager.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { currentWeather } from '../../weather/weatherSim.js';
import { generateBuildingName, BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { dungeonLocationFor } from '../../world/smallerDungeons.js';
import { isShelved } from './quest.js';
import {
  entityOccupancy, heldSpots, holdSpotWhile, mintQuestFoeWave, partnerStandsQuestFoes, placeFoeEnv, questFoeGender,
} from './questFoeHost.js';
import { expandQuestMessage, setIdFactions, setIdRegion } from './questMacros.js';
import { PLACE_FOE_DEFAULTS, placeFoeFreely } from './sceneMount.js';

const RACE_BY_NAME_BANK = Object.freeze(Object.fromEntries(
  Object.entries(BANK_TYPES).map(([race, bank]) => [bank, race])));

/** @param {any} shared */
export function createQuestSessionWorld(shared) {
  const {
    _musicInLocationRect, _questRegionIndex, _respawnAtSite, arenaCityPixel, arenaCityStage, blocks, built, cam,
    collider, etherSea, exteriorFoePool, exteriorFoes, homeLayoutsOnline, locationIndex, maps, NAVAL_DECK_BODY_R,
    navalDeckBody, onlineHomes, params, pipeline, player, playerTicker, playerTravelOrigin, playerTravelPixel,
    questBuildingSource, questSiteMovedHere, rumorHere, talkBuildingCompassDirection, townTalk,
    undiscoverBuildingHere, walkMode, weatherOverride,
  } = shared;
  const questWorld = {
    maps: Object.create(maps, {
      // Uses `params.has('online')` because `onlineOn` is declared below this object.
      getLocation: { value: (r, l) => dungeonLocationFor(maps.getLocation(r, l), { questMachine: shared.questBridge?.machine, online: params.has('online') }) },
      getLocationByName: { value: (rn, ln) => dungeonLocationFor(maps.getLocationByName(rn, ln), { questMachine: shared.questBridge?.machine, online: params.has('online') }) },
    }),
    getBlock: (name) => blocks.getBlockByName(name),
    flatCaption: (archive, record) => pipeline.flatCaption(archive, record),
    currentLocation: () => shared._questLoc(),
    currentRegionIndex: () => _questRegionIndex(),
    currentLocationIndex: () => shared._questLoc()?.locationIndex ?? -1,
    legalRepNow: () => legalRepOf(playerEntity, _questRegionIndex()),
    currentWeatherKey: () => weatherOverride ?? currentWeather() ?? null,
    currentBuildingName: () => {
      const b = shared.modes?.interiorBuilding;
      if (!b) return null;
      return generateBuildingName(b.nameSeed, b.buildingType,
        { ...(townTalk.nameOpts?.() ?? {}), factionId: b.factionId ?? 0 });
    },
    randomTavernName: (roll = Math.random) => {
      const taverns = (townTalk.buildingDirectory ?? []).filter((b) => b.buildingType === TALK_BUILDING_TYPES.Tavern);
      if (!taverns.length) return localizedText('tavern', 'tavern');
      return taverns[Math.floor(roll() * taverns.length)]?.name ?? localizedText('tavern', 'tavern');
    },
    isHouseOwned: (buildingKey) => isHouseOwned(playerEntity.houses ?? [], _questRegionIndex(), buildingKey),
    isPlayerHome: (mapId, buildingKey) => onlineHomes?.homeStands(mapId, buildingKey) ?? false,
    questSiteMoved: (quest, place, was) => questSiteMovedHere(place, was),
    townLayoutsKnown: () => !homeLayoutsOnline || shared._homeLayoutsApplied,
    buildingNameOpts: () => townTalk.nameOpts?.() ?? {},
    factionNPC: () => npcSession.npcData?.npcFactionName ?? '',
    factionNPCAlly: () => npcSession.npcData?.allyFactionName ?? '',
    factionNPCEnemy: () => npcSession.npcData?.enemyFactionName ?? '',
    factionPC: () => npcSession.npcData?.pcFactionName ?? '',
    factionName: () => {
      if (npcSession.npcData?.guildGroup === GUILD_GROUPS.HolyOrder) {
        const divine = getDivine(townTalk.factionDict, shared.modes?.interiorBuilding?.factionId ?? 0);
        if (divine) return divine;
      }
      return npcSession.npcData?.pcFactionName ?? '';
    },
    lordNameForFaction: (id, old = false) => lordNameForFaction(townTalk.factionDict, id, old),
    oldLeaderFate: (i) => answerPipeline.getOldLeaderFateString(i),
    getClassicSpellEffects: (spellID) => spellRecordOfIndex(spellID)?.effects ?? null,
    spellHasMatchForClassicEffect: (sp, effect) => (sp?.effects ?? []).some((e) =>
      ((e.type ?? 0) & 0xff) === ((effect.type ?? 0) & 0xff)
      && ((e.subType ?? 0) & 0xff) === ((effect.subType ?? 0) & 0xff)),
    currentClimateIndex: () => maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),
    currentLocationType: () => shared._questLoc()?.mapTableData?.locationType ?? null,
    currentRegionName: () => maps.getRegion(_questRegionIndex())?.name ?? '',
    isPlayerInLocationRect: () => _musicInLocationRect(),
    playerPixel: () => playerTravelOrigin(),
    playerInside: () => {
      if ((shared.modes?.mode ?? 'exterior') === 'dungeon') {
        return { dungeon: { name: shared.modes?.dungeonLocation?.name ?? '' } };
      }
      const b = shared.modes?.interiorBuilding;
      if (!b) return null;
      return { building: { buildingKey: b.buildingKey, buildingType: b.buildingType, factionId: b.factionId, name: b.name ?? '' } };
    },
    discoverLocation: (regionName, locationName) => {
      const loc = maps.getLocationByName(regionName, locationName) ?? (etherSea ? [...locationIndex.values()].find((l) => l?.ether && l.name === locationName && l.regionName === regionName) ?? null : null);
      if (!loc?.loaded && !loc?.ether) throw new Error(`Error finding location ${regionName} : ${locationName}`);
      return discoverLocation(loc.mapTableData.mapId, { regionName: loc.regionName, locationName: loc.name });
    },
    addNote: (text) => shared.questBridge?.notebook?.addNote(text),
    addNoteTokens: (tokens) => shared.questBridge?.notebook?.addNoteTokens(tokens),
    currentRegionRace: () => REGION_RACES[_questRegionIndex()] + 1,
    currentRegionPeople: () => getPeopleOfCurrentRegion(shared._questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    currentRegionCourt: () => getCourtOfCurrentRegion(shared._questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    currentRegionFaction: () => shared._regionFaction()?.id ?? -1,
    currentRegionVampireClan: () => shared._regionFaction()?.vam ?? -1,
    playerVampireClan: () => liveVampirism(playerEntity)?.clan ?? -1,
    playerVampireClanName: () => {
      const clan = liveVampirism(playerEntity)?.clan ?? 0;
      if (!clan) return null;
      return shared._questStore()?.dict.get(clan)?.name ?? '';
    },
    getRandomText: (id) => townTalk.randomText(id),
    showClocksAsCountdown: () => getBool('GUI', 'ShowQuestJournalClocksAsCountdown'),
    locationRevealedByMapItem: () => shared._locationRevealedByMapItem,
    getFactionData: (id) => shared._questStore()?.dict.get(id) ?? null,
    findFactionsOfType: (type) => { const s = shared._questStore(); return s ? [...s.dict.values()].filter((f) => f.type === type) : []; },
    findFactionByTypeAndRegion: (type, regionIndex) => {
      const s = shared._questStore();
      return s ? findFactionByTypeAndRegion(s.dict, type, regionIndex) : null;
    },
    locationCompassDirection: (place) => locationCompassDirection(
      { playerMapPixel: playerTravelPixel, maps },
      place?.siteDetails?.locationName ?? '',
    ),
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    changeLegalRep: (amount) => changeLegalRep(playerEntity, _questRegionIndex(), amount),
    mountCurrentSiteQuestResources: () => shared.modes?.mountQuestResources?.(),
    staticNpcQuestBehaviours: () => {
      const out = shared.modes?.activeStaticNpcQuestBehaviours?.() ?? [];
      for (const entry of built.values()) {
        for (const pn of entry.npcs ?? []) {
          const b = pn.questBehaviour;
          if (!b || typeof b.host?.staticNpcFactionId !== 'number') continue;
          if (b.host.isActive?.() === false) continue;
          out.push(b);
        }
      }
      return out;
    },
    createFoeGameObjects: (foe, count) => mintQuestFoeWave(shared.questBridge.machine, foe, count),
    foeKeptOff: (foe) => ((shared.modes?.mode ?? 'exterior') !== 'exterior'
      ? !!shared.modes?.questFoeKeptOff?.(foe)
      : keptOffArenaGround({ questName: foe?.parentQuest?.questName, feet: player.pos, centre: arenaCityPixel() ? arenaCityStage.centre() : null })),
    tryPlaceFoe: (handle) => {
      const m = shared.modes?.mode ?? 'exterior';
      if (m !== 'exterior') {
        if ((m === 'interior' || m === 'dungeon') && shared.online?.ownOk && isWorldRoom(shared.online.room) && partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => shared._liveSharer(q), inMyParty: (a) => !!shared.social?.inMyParty(a), peers: shared.peersNear(), accountOfPeer: (id) => shared.social?.accountOfPeer(id), myFeet: player.pos, foes: shared.modes?.insideFoes?.() ?? [] })) return true;
        return shared.modes?.tryPlaceQuestFoe?.(handle) ?? false;
      }
      if (!(walkMode && shared.playerSpawned)) return false;
      const _held = entityOccupancy((f) => f.ai?.feet, () => [...exteriorFoePool(), ...heldSpots(collider)], player.pos);
      const _deck = shared.naval?.placeQuestFoe(handle.foe?.parentQuest ?? null, (s) => !_held({ x: s[0][0], y: s[0][1] + 0.9, z: s[0][2] }, NAVAL_DECK_BODY_R));
      if (_deck === false) return false;
      if (_deck) {
        holdSpotWhile(collider, { x: _deck[0][0], y: _deck[0][1] + 0.9, z: _deck[0][2] }, () => exteriorFoes.spawnFoe(handle.foe.foeType, _deck[0], { gender: questFoeGender(handle.foe), yaw: _deck[1], questBehaviour: handle.behaviour, feetGiven: true }))
          .then((f) => { if (!shared.raidAshore.late(handle.foe?.parentQuest, f)) navalDeckBody(f, _deck[2]); })
          .catch((e) => console.error('[quest] naval deck foe stand failed:', e?.message ?? e));
        return true;
      }
      const feet = player.pos;
      if (partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => shared._liveSharer(q), inMyParty: (a) => !!shared.social?.inMyParty(a), peers: shared.peersNear(), accountOfPeer: (id) => shared.social?.accountOfPeer(id), myFeet: feet, foes: exteriorFoes.foes })) return true;
      const env = placeFoeEnv({
        collider,
        playerFeet: [feet[0], feet[1] + 0.9, feet[2]],
        playerYawRad: cam.yaw,
        fovDegrees: fieldOfView() * 180 / Math.PI,
        isOccupied: entityOccupancy((f) => f.ai?.feet, () => [...exteriorFoePool(), ...heldSpots(collider)], feet),
      });
      const spot = _musicInLocationRect() ? placeFoeFreely(env)
        : placeFoeFreely(env, { minDistance: PLACE_FOE_DEFAULTS.wildernessMinDistance, maxDistance: PLACE_FOE_DEFAULTS.wildernessMaxDistance });
      if (!spot) return false;
      const foe = handle.foe;
      const _fly = (ENEMY_BASICS[foe.foeType]?.behaviour ?? 'General') === 'Flying';
      holdSpotWhile(collider, spot, () => exteriorFoes.spawnFoe(foe.foeType, [spot.x, _fly ? spot.y + 1.5 : spot.y, spot.z], {
        gender: questFoeGender(foe),
        yaw: Math.atan2(feet[0] - spot.x, feet[2] - spot.z),
        questBehaviour: handle.behaviour,
      })).then((f) => shared.raidAshore.late(foe.parentQuest, f)).catch((e) => console.error('[quest] exterior foe stand failed:', e?.message ?? e));
      return true;
    },
    raiseOnEncounterEvent: () => { shared.travelOptions?.onEncounter(); shared.modes?.raiseOnEncounterEvent?.(); },
    respawnPlayerAtSite: (place) => {
      const sd = place?.siteDetails;
      if (!sd || shared._respawning) return false;
      const loc = maps.getLocationByName(sd.regionName, sd.locationName);
      if (!loc?.loaded) return false;
      shared._respawning = true;
      _respawnAtSite(loc)
        .catch((e) => console.error('[quest] respawn failed:', e?.message ?? e))
        .finally(() => { shared._respawning = false; });
      return true;
    },
    isRespawning: () => shared._respawning,
    setPlayerScenePosition: (p) => { if (p) shared.modes?.setPlayerScenePosition?.(p); },
  };
  // Expands the tokens in place: the rumor mill passes its stored variant, so a rumor keeps its first wording,
  // while the answer pipeline clones first.
  const expandQuestTokens = (questID, tokens) => {
    expandQuestMessage(shared.questBridge?.machine.getQuest(questID) ?? null, tokens, true);
    return tokensToString(tokens);
  };
  const rumorMill = new RumorMill({
    nowClassicMinutes: () => playerTicker.classicMinutes,
    getFactionData: (id) => shared._questStore()?.dict.get(id) ?? null,
    currentRegionIndex: () => _questRegionIndex(),
    getRandomTokens: (textId) => townTalk.variantTokens(textId),
    expandQuestTokens,
    questAway: (uid) => isShelved(shared.questBridge?.machine.getQuest(uid)),
    expandCommonTokens: (tokens, ctx) => {
      setIdFactions(ctx?.faction1 ?? -1, ctx?.faction2 ?? -1);
      setIdRegion(ctx?.regionID ?? -1);
      try {
        expandQuestMessage(shared.questBridge?.machine.macroContext() ?? null, tokens);
      } finally {
        setIdFactions(-1, -1);
        setIdRegion(-1);
      }
      return tokens;
    },
    expandRandomTextRecord: (id) => townTalk.lines(id).map((r) => r.text ?? r).join(' '),
    rolls: Math.random,
  });
  playerEntity.rumorMill = rumorMill;
  // BUNNYFALL (quest files): a house a quest file names, and its rumours, which mark the house on the map.
  const fileTaken = (/** @type {string} */ slug) => questTaken(shared.questBridge?.machine, shared.questBridge?.questLists)(slug);
  const questTownKey = () => `${shared._questLoc()?.regionIndex ?? -1}:${shared._questLoc()?.name ?? ''}`;
  const questFileRumour = (session) => {
    const r = fileRumour({ files: QUEST_FILES, isOn: questSwitchOn, mapId: shared._questLoc()?.mapTableData?.mapId ?? null, taken: fileTaken, session });
    if (!r) return null;
    const known = [...(townTalk.directory ?? []), ...(topicTree.listBuildings ?? [])].find((b) => b.buildingKey === r.at.buildingKey);
    discoverBuilding(questTownKey(), known ?? { buildingKey: r.at.buildingKey }, r.name, questBuildingSource);
    return r.text;
  };
  const activeQuestIds = () => [...(shared.questBridge?.machine.quests.values() ?? [])].filter((q) => !q.questTombstoned && !isShelved(q)).map((q) => q.uid);
  const topicTree = new TopicTree({
    getQuest: (questID) => shared.questBridge?.machine.getQuest(questID) ?? null,
    getAllActiveQuestIds: activeQuestIds,
    currentRegionIndex: () => _questRegionIndex(),
    currentRegionName: () => questWorld.currentRegionName(),
    currentLocationName: () => shared._questLoc()?.name ?? '',
    currentMapId: () => shared._questLoc()?.mapTableData?.mapId ?? 0,
    fileSite: (mapId, buildingKey) => fileSiteAt({ files: QUEST_FILES, isOn: questSwitchOn, mapId, buildingKey, taken: fileTaken }),
    isPlayerInside: () => (shared.modes?.mode ?? 'exterior') !== 'exterior',
    isPlayerInsideBuilding: () => (shared.modes?.mode ?? 'exterior') === 'interior',
    isPlayerInsideCastle: () => shared.modes?.insideDungeonCastle ?? false,
    currentBuildingKey: () => shared.modes?.interiorBuilding?.buildingKey ?? -1,
    getBuildingList: () => townTalk.directory,
    exteriorBuildings: () => shared._questLoc()?.exterior?.buildings ?? null,
    factionName: (id) => townTalk.factionDict?.get(id)?.name ?? '',
    addOrReplaceQuestProgressRumor: (uid, m) => rumorMill.addOrReplaceQuestProgressRumor(uid, m),
    undiscoverBuilding: undiscoverBuildingHere,
    talkPartner: () => npcSession.lastTargetStaticNPC ?? npcSession.lastTargetMobileNPC ?? null,
    onTopicListsUpdated: () => {},
  });
  const npcSession = new NPCSession({
    suppressTalk: () => racialSuppressTalk(playerEntity)?.text ?? null,
    factionData: (id) => shared._questStore()?.dict.get(id) ?? null,
    factionName: (id) => shared._questStore()?.dict.get(id)?.name ?? '',
    peopleOfCurrentRegion: () => getPeopleOfCurrentRegion(shared._questStore()?.dict ?? null, shared._questLoc()?.regionIndex ?? -1)?.id ?? 0,
    courtOfCurrentRegion: () => getCourtOfCurrentRegion(shared._questStore()?.dict ?? null, shared._questLoc()?.regionIndex ?? -1)?.id ?? 0,
    currentLocationIndex: () => shared._questLoc()?.locationIndex ?? 0,
    nameBankOfCurrentRegion: () => getNameBankOfRegion(_questRegionIndex()),
    fullName: (nameBank, gender) => nameHelperFullName(nameBank, gender),
    buildingType: () => (shared.modes?.interiorBuilding?.buildingType === TALK_BUILDING_TYPES.Palace ? 'Palace' : null),
    isPlayerInsideCastle: () => shared.modes?.insideDungeonCastle ?? false,
    guildMemberships: () => Object.entries(activeMemberships(playerEntity))
      .map(([factionId]) => ({ factionId: Number(factionId) })),
    guildOfBuildingFaction: () => null,
    sgroupReputation: (sgroup) => playerEntity.sGroupReputations?.[sgroup] ?? 0,
    reactionToPlayer: (faction) => (faction ? getReactionToPlayer(faction, playerEntity) : 0),
    expandRandomTextRecord: (id) => expandTalkRecord(id, talkMcp()),
    randomTokens: (id) => townTalk.variantTokens(id),
    questorPostMessages: () => rumorMill.dictQuestorPostQuestMessage,
    getQuest: (questID) => shared.questBridge?.machine.getQuest(questID) ?? null,
    isNPCDataEqual: (a, b) => !!shared.questBridge?.machine.isNPCDataEqual(a, b),
    isLastNPCClickedAnActiveQuestor: () => !!shared.questBridge?.machine.isLastNPCClickedAnActiveQuestor(),
    expandQuestMessage: (quest, tokens, reveal) => expandQuestMessage(quest, tokens, reveal),
    assembleTopicListPerson: () => topicTree.assembleTopicListPerson(),
    assembleTopicLists: () => topicTree.assembleTopicLists(),
    needsTopicListRebuild: () => topicTree.rebuildTopicLists,
    clearTopicListRebuild: () => { topicTree.rebuildTopicLists = false; },
    raiseTopicListRebuild: () => { topicTree.rebuildTopicLists = true; },
    getBuildingList: () => topicTree.getBuildingList(),
    clearQuestInfo: () => topicTree.dictQuestInfo.clear(),
    clearRumorMill: () => { rumorMill.listRumorMill.length = 0; },
    setupRumorMill: () => {},
    resetNPCKnowledge: () => topicTree.resetNPCKnowledge(),
    resetToneSession: () => answerPipeline.resetToneSession(),
    resetQuestionSession: () => answerPipeline.startNewConversation(),
    messageBox: (x) => {
      const tokens = typeof x === 'number' ? townTalk.recordTokens(x)
        : (Array.isArray(x) ? x : [{ formatting: TOKEN_TEXT, text: String(x ?? '') }]);
      const rows = plainLines(tokenRows(expandMessageBoxTokens(tokens, talkMcp()))) ?? [];
      messageBox(rows.length ? rows : [localizedText('youGetNoResponse', 'You get no response.')]);
    },
    pushTalkWindow: () => {},
    onTargetChanged: () => {},
    rolls: Math.random,
  });

  // An arrow, so `answerPipeline`, declared below, is read when the function is called.
  const talkMcp = () => ({
    pipeline: answerPipeline,
    session: npcSession,
    randomTokens: (id) => townTalk.variantTokens(id),
    randomText: (id) => townTalk.randomText(id),
    randomFullName: () => getRandomFullName(_questRegionIndex()),
    fullName: (gender) => shared.talkFullName(gender === 'female' ? GENDERS.Female : GENDERS.Male),
    localizedText: (key) => TALK_STRINGS[key] ?? '',
    hooks: shared.questBridge?.machine.macroContext()?.hooks ?? null,
    playerGender: () => playerEntity.gender,
    toneIndex: () => townTalk.toneIndex(),
    raceOfCurrentRegion: () => (RACE_BY_NAME_BANK[getNameBankOfRegion(_questRegionIndex())] ?? 'Breton'),
    factionRaceId: (race) => (OATH_RACE_INDEX[race] ?? 0),
    questorGender: () => {
      const q = answerPipeline.currentQuestionListItem;
      if (q?.questionType !== QUESTION_TYPE.Work || !npcSession.workAvailable) return null;
      return npcSession.getQuestorGender();
    },
    bumpSeed: (delta) => bumpSeed(delta),
  });

  const answerPipeline = new AnswerPipeline({
    tree: topicTree,
    npcSession: () => npcSession.npcData,
    npcsKnowEverything: () => false,
    localizedText: (key) => TALK_STRINGS[key] ?? '',
    expandRandomTextRecord: (id) => expandTalkRecord(id, talkMcp()),
    expandQuestTokens,
    getNewsOrRumors: (session) => shared.sdHost?.rumor(rumorHere(), session) ?? revenantRumor(rumorHere(), session) ?? bossRumor(rumorHere(), session) ?? questFileRumour(session) ?? playerRumour(rumorHere(), session) ?? rumorMill.getNewsOrRumors(session),
    isPlayerInside: () => (shared.modes?.mode ?? 'exterior') !== 'exterior',
    isPlayerInsideCastle: () => shared.modes?.insideDungeonCastle ?? false,
    isPlayerInsideDungeon: () => (shared.modes?.mode ?? 'exterior') === 'dungeon',
    currentLocationName: () => shared._questLoc()?.name ?? '',
    currentRegionName: () => questWorld.currentRegionName(),
    specialDungeonName: () => specialDungeonName(
      questWorld.currentRegionName(), shared._questLoc()?.name ?? '', (id) => {
        const r = townTalk.lines(id)?.[0];
        return r == null ? null : (typeof r === 'string' ? r : r.text ?? null);
      }),
    dungeonRegionName: () => questWorld.currentRegionName(),
    currentRegion: () => maps.getRegion(_questRegionIndex()) ?? null,
    getLocation: (r, i) => maps.getLocation(r, i),
    currentRegionIndex: () => _questRegionIndex(),
    currentExteriorDoorBuildingKey: () => shared.modes?.interiorBuilding?.buildingKey ?? null,
    getAnyBuilding: (buildingKey) => discoveredBuildings(`${shared._questLoc()?.regionIndex ?? -1}:${shared._questLoc()?.name ?? ''}`)
      .find((b) => b.buildingKey === buildingKey) ?? null,
    discoverBuilding: (buildingKey) => discoverBuilding(
      `${shared._questLoc()?.regionIndex ?? -1}:${shared._questLoc()?.name ?? ''}`,
      (topicTree.listBuildings ?? []).find((b) => b.buildingKey === buildingKey) ?? { buildingKey },
      null, questBuildingSource),
    isFaction2RelatedToFaction1: (id1, id2) => {
      const d = shared._questStore()?.dict;
      return d ? isFaction2RelatedToFaction1(d, id1, id2) : false;
    },
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    setRandomQuestor: () => npcSession.setRandomQuestor(),
    toneIndex: () => townTalk.toneIndex(),
    reactionTier: (questionType, socialGroup) => townTalk.computeTier(questionType, socialGroup),
    rolls: Math.random,
  });
  shared.talkEngineRef = { session: npcSession, pipeline: answerPipeline, tree: topicTree, mill: rumorMill };
  return { activeQuestIds, npcSession, questWorld, rumorMill, talkMcp, topicTree };
}
