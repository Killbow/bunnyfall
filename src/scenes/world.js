import { createEffectVfxHost } from '../magic/effectVfxHost.js';
import { resetPlayerGpsState } from '../world/playerGps.js';
import { bindWalkMode } from '../player/walkMode.js';
import { createPortalGates } from '../travel/portalGates.js'; import { PORTAL_TEXT, PORTAL_HOLD_TEXT, PORTAL_REGROUND, spendPortalStone, portalStonePlace } from '../travel/portalStone.js';  import { restoresSoFar } from '../saves/save.js';
import { createPartyMapSender } from '../party/partyMap.js';
import { armFlatAnim } from '../render/flatAnimation.js';
import { openWodWorld, wodOn } from '../world/worldOfDaggerfall.js';
import { alignControllerToGround } from '../world/groundAlign.js';
import { revenantToReturn, revenantPresence, takeRevenantNotice, revenantSay, releaseRevenantStand, revenantRumor, revenantMapMarks, revenantRoutSweep, revenantRoutedEvent, killerOf as revenantKillerOf, inheritRevenant } from '../revenants/revenant.js';
import { endPlayerFights, playerHarmMark } from '../combat/harmMark.js';
 import { centreFromFeet } from '../characters/enemyAnchor.js';
import { Arch3dFile } from '../formats/arch3dFile.js';
import { requestLook, releaseLook, makeLookGate, bindCursorToggle, setCursorActive, cursorActive } from '../player/pointerLock.js';
import { BlocksFile } from '../formats/blocksFile.js';
import { bindWorldDataBlocks } from '../formats/worldDataReplacement.js';
import { undercroftLocation, inArenaCell, ARENA_REGION, ARENA_LOCATION, ARENA_GATE_PEOPLE } from '../world/arenaCity.js';
import { isFurnishing } from '../homes/decorFurnish.js';
import { createArenaBouts } from '../arena/arenaBouts.js';
import { createArenaSound } from '../arena/arenaSound.js';
import { drawArenaHud } from '../ui/arenaHud.js';
import { setPlayerBout, inBout } from '../characters/enemyTargets.js';
import { keptOffArenaGround, ARENA_GROUND_M } from '../arena/arenaGround.js';
import { exhibitionFor, arenaLadderRestore, practiceBout } from '../arena/arenaLadder.js';
import { createArenaGate, nearArenaGate } from '../arena/arenaGate.js';
import { createArenaOnline } from '../arena/arenaOnline.js';
import { accountArena, iliacRefusalText, onHomeOrders } from '../net/accountClient.js';
import { fighterIdentity } from '../arena/arenaFighters.js';
import { bossStandIn } from '../world/gateBoss.js';
import { closeArenaDoor } from '../ui/arenaDoor.js'; import { createArenaSessionButton } from '../ui/arenaSessionButton.js';
import { cityFloorCentre } from '../world/arenaFloor.js';
import { ARENA_TEXT } from '../arena/arenaText.js';
import { moveArenaRecords, arenaHomeFor, emptyArenaScene } from '../arena/arenaMove.js';
import { loadModWorldData, worldDataPacksMissing } from '../mods/modWorldData.js';
import { configureLayoutPins, layoutStampOfMapId, HOME_LAYOUTS_WAIT_MS } from '../world/layoutPins.js';
import { DFPalette } from '../formats/dfPalette.js';
import { MapsFile, getWorldClimateSettings, longitudeLatitudeToMapPixel, getPixelFromPixelID, REGION_RACES, LOCATION_TYPES, CLIMATES, REGION_NAMES } from '../formats/mapsFile.js';
import { questTracker } from '../ui/questTracker.js';
import { marksOn, questMapMarks } from '../ui/questMarks.js';
import { WATER_BYTE } from '../world/roadsProducer.js';
import { modSetting, modSettingsGeneration, latchModLoaded } from '../mods/modSettings.js';
import { hasPortFor, hasPort, PORT_LOCATION_IDS, maskMapId } from '../travel/travelPorts.js';
import { WoodsFile } from '../formats/woodsFile.js';
import { TERRAIN_TILE_DIM, surfaceHeightAt, surfaceNormalAt } from '../world/terrainSurface.js';
import { buildWaterIndices, waterSwitchOn } from '../render/waterSurface.js';
import { bedFields, sheetDepthsOf } from '../world/waterBed.js';
import { createRipples, createRippleStir } from '../world/waterRipples.js';
import { waterCorners, WATER_DRAW_MASK_TABLE } from '../world/waterCorners.js';
import { VIEW_RINGS } from '../render/realWindows.js';
import { CITY_LIGHT_COLOR, CITY_LIGHT_RANGE } from '../world/cityLights.js';
import { HEARTH_NEAR } from '../systems/survival/hearth.js';
import { applyClimate, groundIsSnowy, SEASON, climateSeasonFromMinutes, INTERIOR_SEASON } from '../world/climateSwaps.js';
import { RMB_SIDE } from '../world/locationLayout.js';
import { lookAt, multiply, identity } from '../world/mat4.js';
import { flatBatchAabb, cullDisabled } from '../render/frustum.js';
import { spherePlanes, batchVisible, batchSphere } from '../render/bounds.js';
import { FarRingRenderer, ringDisabled, BuiltPixels } from '../render/farRing.js';
import { syncLightingLane, lanternColor } from '../render/enhancedLighting.js';
import { collectBlockFlats, billboardSize, mobileBillboardSize, classicBillboardSize } from '../world/rmbFlats.js';
import { textureReplacementEnabled, hasTextureReplacement, preloadTextureRecord, decodePng } from '../render/textureReplacement.js';
import { SeasonHelper } from '../mods/seasonsIliacBay.js';
import { loadSeasonsTextures, seasonsInstalled } from '../mods/seasonsIliacBayAssets.js';
import { createSeasonReskin } from '../world/seasonReskin.js';
import { targetAimPoint, missileAimDirection, PLAYER_TARGET } from '../characters/enemyTargets.js';
import { setupExteriorQuestStaticNpcs } from '../characters/exteriorNpcs.js';
import { installConsoleProbe, registerCommand } from '../ui/consoleCommands.js';
import { registerTravelMapConsoleCommands } from '../ui/travelMapWindow.js';
import { makeInteriorPersonHost as makeStaticNpcHost } from './interiorContext.js';
import { createAnimalAmbience } from '../audio/animalAmbience.js';
import { livingWorldOn } from '../systems/livingWorld/livingSwitch.js';
import { createRoadStrike } from '../systems/livingWorld/roadStrike.js';
import { LIVING_WORLD_VENDOR } from '../systems/livingWorld/relations.js';
import { characterRelations } from '../systems/livingWorld/regardClock.js';
import { friendCards } from '../systems/livingWorld/friendWord.js';
import { firstNameOf } from '../systems/livingWorld/lines.js';
import { residentOfId, regardBadge } from '../systems/livingWorld/people.js';
import { createLivingRoads } from '../systems/livingWorld/livingRoads.js';
import { createCaravanHost, tripOfId } from '../travel/caravanHost.js';
import { DIVE_CLEAR_MIN } from '../systems/livingWorld/deepRoute.js';
import { stockShopShelf } from '../trade/shopStock.js';
import { townTrips as tripsOfTown, partyAt as livingPartyAt } from '../systems/livingWorld/trips.js';
import { goldStack } from '../items/inventory.js';
 import { lwRng, textSeed } from '../systems/livingWorld/seed.js';
import { GUARD_TEXTURE, PERSON_TEXTURES } from '../characters/mobilePerson.js';
import { warmDungeonModulesWhenIdle } from './dungeonWarm.js';
import { createTownTalk, rayPersonDistance } from '../talk/townTalk.js';
import { createPlayerMagic, liveCollider } from '../magic/hostMagic.js';
import { setDefaultEnchantCtx } from '../magic/enchantments.js';
import { createEnchantCtx } from '../magic/hostEnchant.js';
import { ChoiceWindow } from '../ui/talkWindow.js';
import { preloadSpellbookArt } from '../ui/spellbookWindow.js';
import { calculateCastCost } from '../magic/spellcost.js';
import { rangedDamageSpells } from '../magic/spellcast.js';
import { worldMinutes, skyMinutes, setWorldMinutes, setSharedClock, sharedClockOn, sharedWallMs, alignEntityClocks, setWorldPriceTilt, empireJoin, ownMinutes, advanceOwnMinutes, worldNightfallText, hearSharedClock, trustedWorldMinutes } from '../world/worldTick.js';
import { setSyntheticTimeIncrease } from '../magic/effectBroker.js';
import { playerPainVoice, playPlayerVoice, makeEnemiesHostile, enemyHeavyPainVoice, playerClimbStrain } from '../combat/hostCombat.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { hudFade } from '../ui/fadeLayer.js';
import { exhaustionOutcome } from '../player/rest.js';
import { bloodDecalDeps } from '../combat/bloodSwitch.js';
import { createBloodMarks } from '../combat/bloodMarks.js';
import { preloadRestArt } from '../ui/restWindow.js';
import { ActionTextBox } from '../ui/actionText.js';
import { setSearchClock } from '../items/searchables.js';
import { statusReadoutTakesAction } from '../ui/statusReadout.js';
import { maxFatigue, liveStat, clampFatigue } from '../characters/statMods.js';
import { isHouseOwned, deedStands, ownsShip, assignShipToPlayer, SHIP_TYPES, createBankAccounts, BANK_REGION_COUNT, forgiveLoans, loanAmnestyLines, foldEmpireAccounts, empireAccountLines, goldRegion } from '../trade/banking.js';
import { createSceneCache, cacheScene, worldSceneName, LOOT_CONTAINER_TYPES, removePermanentScene } from '../world/sceneCache.js';
import { WORLD_CONTEXT } from '../travel/teleportAnchor.js';
import { isPlayerInTown } from '../world/nearbyObjects.js';
import { createTravelMapWindow, travelMapDoorReady, preloadTravelMapArt, canFindPlace, placePixelMemo } from '../ui/travelMapDoor.js';
import { checkLocationDiscovered as travelCheckDiscovered, getPixelColorIndex as travelPixelColorIndex } from '../ui/travelMapWindow.js';
import { travelMapFilters, travelMapMarkedMapId } from '../travel/travelMapState.js';
import { shortcutBinding, sequenceString } from '../ui/dialogShortcuts.js';
import { createTravelOptions, readTravelOptionsSettings, locationTypeName as travelLocationTypeName, TRAVEL_OPTIONS_VENDOR, locationRectsOf } from '../travel/travelOptions.js';
import { HUD_TEXT_POP_DELAY } from '../ui/hudText.js';
import { preloadTravelControlArt, stripTakesClick } from '../ui/travelControlUI.js';
import { pointToNative, nativeMetrics } from '../ui/nativePanel.js';
import { createTravelJunctionMap } from '../ui/travelJunctionMap.js';
import { createJourneyHand, passengerHelm } from '../systems/naval/passageHelm.js';
import { setTimeScale as setWorldTimeScale, timeScale as worldTimeScale, MAX_TIME_SCALE } from '../world/timeScale.js';
import { racialFastTravelBlock, careerFastTravelBlock, racialSunAverse } from '../afflictions/vampirism.js';
import { giveOffer } from '../ui/pendingOffer.js';
import { racialSuppressTalk } from '../afflictions/lycanthropy.js';
import { setRacialQuestHost } from '../afflictions/racialQuests.js';
import { setCrimeGuildQuestHost, setCrimeGuildClock, tallyCrimeGuildRequirements } from '../guilds/crimeGuilds.js';
import { MEMBERSHIP_STATUS } from '../systems/quest/questLists.js';
import { sayShareRefusal } from '../systems/quest/questShare.js';
import { careerSunAverse } from '../characters/passiveSpecials.js';
import { buildMapDict, locationSummaryAt as travelLocationSummaryAt } from '../maps/mapDirectory.js';
import { dilateCoastalClimate, smoothLocationNeighbourhood } from '../world/terrainHelper.js';
import { registerExteriorAutomapConsoleCommands } from '../ui/exteriorAutomapWindow.js';
import { buildingSummaries } from '../world/buildingSummaries.js';
import { hasCustomLocationPosition } from '../world/locationLayout.js';
import { pickFootstepKind } from '../audio/footsteps.js';
import { reportModCompatibilityIssues } from '../audio/immersiveFootsteps.js';
import { betterAmbience } from '../audio/betterAmbience.js';
import { createExteriorFoes, MAX_ACTIVE_ENCOUNTER_FOES } from '../characters/exteriorFoes.js';
import { createBreather, frameFitBudget } from '../platform/buildBreather.js';
import { meterFor } from '../render/perfMeter.js';
import { createGrassField, discSlotCount, LAB_GRASS, LAB_DIM, GRASS_TONES, GRASS_TONES_CLASSIC } from '../render/labGrass.js';
import { windDrive, gustClock } from '../weather/windDrive.js';
import { placeFoeFreely, PLACE_FOE_DEFAULTS } from '../systems/quest/sceneMount.js';
import { mintQuestFoeWave, placeFoeEnv, entityOccupancy, questFoeGender, heldSpots, holdSpotWhile, partnerStandsQuestFoes, partyOnlyQuestShare } from '../systems/quest/questFoeHost.js';
import { ENEMY_BASICS } from '../characters/enemyBasics.js';
import { intermittentEnemySpawn, areEnemiesNearby, foeHostile, foeAlerted, fightNear } from '../characters/encounters.js';
import { REST_ACT_TEXT } from '../systems/survival/restAct.js';
import { ambushNight } from '../systems/survival/restAct.js';
import { createStandingWatch, installLegalNotices } from '../justice/standingHost.js';
import { skillValue } from '../characters/skills.js';
import { mentorStatusText, effectiveLevel } from '../characters/mentorMode.js';
import { wildEncounterLevel } from '../characters/wildLevel.js';
import { setMasterSkillsGate, MASTER_SKILLS_DUNGEON_TEXT } from '../characters/masterSkills.js';
import { isOnlinePage, ONLINE_LAND_TRAVEL_REFUSAL } from '../platform/onlineLane.js';
import { readImmersiveTravelSettings, immersiveTravelLoaded, IT_POPUP } from '../travel/immersiveTravel.js';
import { createMarksBook, mintMarksRid } from '../net/marksBook.js';
import { createNoticeBook, parseNoteCommand } from '../net/noticeBook.js';
import { dayTurnMs } from '../net/dayTurn.js';
import { createMotherlodeBook } from '../net/motherlodeBook.js';
import { createTreesHost } from '../world/treesHost.js';
import { createJungleHost } from '../world/jungle/jungleHost.js';
import { createJungleFloorHost, floorPictures } from '../world/jungle/jungleFloorHost.js';
import { createSnowCoverHost } from '../weather/snowCoverHost.js';
import { realForestsOn, roadVergesOn, climateBlendOn, jungleOn, jungleHazeOn } from './shared.js';
import { landformsOn, tamrielLandOn, tamrielTraceOn, etherSeaOn, etherCrossOutOn } from './shared.js';
import { preloadTamrielTrace } from '../ui/tamrielTrace.js';
import { fitBayToPicture } from '../world/tamrielLand.js';
import { groundWoods, groundClimateIndex } from '../world/tamrielGround.js';
import { etherWoods, etherClimateIndex, etherPoliticIndex, etherFrame, inEther, islesNear, ETHER_HARBOUR_REACH, ETHER_SEA_NAME, ETHER_SEA_TITLE } from '../world/ethericSea.js';
import { etherTemplates, ETHER_REGION } from '../world/etherPlaces.js';
import { tamrielFrameInBay } from '../world/tamrielFrame.js';
import { createLandforms, landformSites, landformClimates } from '../world/landforms.js';
 import { MAP_W, MAP_H } from '../world/roadNetwork.js';
import { forestAt } from '../world/terrainNature.js';
import { bodiesHere } from '../professions/huntHost.js';
import { createGrantHost } from '../net/grantHost.js';
import { wireOwnerClock } from '../net/ownerCatchUp.js';
import { createCraftWritHost } from '../professions/craftWritHost.js';
import { createSeasonBook } from '../ui/seasonBookHost.js';
import { BAG_PAGE_WORDS } from '../ui/profPages.js';
import { itemPicture } from '../ui/menuPicture.js';
import { createSaddleHost } from '../travel/saddleHost.js';
import { fleetBook, fleetShip, knowShip, retitle, setShipPort } from '../systems/naval/fleet.js';
import { createLefayMonument } from '../world/lefayMonumentHost.js';
import { createWildEscrowHost } from '../world/wild/wildEscrowHost.js';
import { yardMeasuresOf, placedModelBox } from '../world/merchantYards/merchantYardSites.js';
import { yardKeeper, YARD_BENCH } from '../world/merchantYards/merchantYards.js';
import { portPlaceRows, sceneToLocationXZ } from '../world/portSites.js';
import { SHIPYARD as SHIPYARD_LAYOUT } from '../world/shipyardModel.js';
import { createHarbourBook, HARBOUR_TOWN_ORDER, harbourOf } from '../systems/naval/harbourBook.js';
import { materialLabel } from '../professions/profItems.js';

import { alignSurvival, markOutCold } from '../systems/survival/needs.js';
import { sunlit } from '../systems/survival/temperature.js';
import { liveLycanthropy } from '../afflictions/lycanthropy.js';
import { elementalResistanceChance, ELEMENTS, BODY_CAPSULE_RADIUS, EFFECT_FLAGS, savingThrow } from '../magic/spellcast.js';
import { amGroupRollOwner } from '../characters/campEncounters.js';
import { WORLD_SALT, pickTemplate, synthesizeDungeonLocation, spawnTemplates, createSpawnLedger, spawnedLocationCentreLocal } from '../world/spawnedDungeons.js';
import { createSpawnGroundPlace } from '../world/spawnGroundPlace.js';
import { createGateOmen, fellLine, courtFellLine, OMEN_SETTLE_MS, GATE_STORM_RING } from '../worldEvents/gateOmen.js';
import { findGateSite } from '../worldEvents/gateSite.js';
import { createGatePool, GATE_TEXT } from '../worldEvents/gatePool.js';
import { createStarfallHost } from '../systems/starfall/starfallHost.js';
import { createRiteHost } from '../worldEvents/riteHost.js';
import { arcOn, loadArc } from '../systems/offArcs.js';
import { SD_CAST_OUT_LINE, isSdRoom } from '../net/sdLaw.js';
import { createEgArchPool } from '../systems/eliteGates/egArch.js';
import { gateClearMemo } from '../world/gateClearance.js';
import { EG_LAST_WORD_MIN } from '../net/eliteGates/egLaw.js';
import { createEgFight } from '../systems/eliteGates/egFight.js';
import { registerSpirePotionLaw, registerSpireFooting, registerSpireWake, registerSpireObjs, registerSpireAct } from '../systems/eliteGates/spireKit.js';
import { accountEg } from '../net/accountClient.js';
import { accountKetch, accountMine } from '../net/accountClient.js';
import { createKetchClient } from '../systems/ketch/ketchClient.js';
import { createMineMouths, mineHeardReset, mineSealLeft, MOUTH_TEXT } from '../systems/mine/mineMouths.js';
import { loadMineArt } from '../world/mine/mineArt.js';
import { registerPlayerDeathSave } from '../characters/playerEntity.js';
import { registerMadeLevelHere, madeRuleHere, madeSaysHere } from '../characters/madeLevel.js';
import { registerJumpForgiveness } from '../player/motor.js';
import { isSdRealm, realmArena, SD_REALM_FOG, SD_REALM_FLOORS, SD_ARENA_FLOORS } from '../world/sdRealm.js';
import { SdSkyRenderer, SD_SKY_STEPS, SD_SKY_VS, SD_SKY_FS } from '../render/sdSky.js';
import { sdStompWallRecords, SD_HOLD_WALL } from '../render/sdStompWall.js';
import { sdPillarLook, sdArenaMarksAt, sdLampDimInto } from '../worldEvents/sdArenaWatch.js';
import { SD_HALO_GAIN } from '../render/sdHalo.js';
import { SD_HALL_FLOORS } from '../world/sdHall.js';
import { SD_HALL_SOUNDS } from '../worldEvents/sdHall.js';
import { SD_STEPS_FLOORS } from '../world/sdSteps.js';
import { SD_ARENA, realmToDungeon as sdRealmToDungeon } from '../net/sdBrain.js';
import { SD_HOME_TEXT } from '../worldEvents/sdEnd.js';
import { sdRiftWord, SD_ENTERED_KEY, SD_FALLEN_KEY } from '../world/sdDungeon.js';
import { sdVeilModelOf, sdRingsFarFirst } from '../worldEvents/sdThrough.js';
import { sdSlotsKept } from '../worldEvents/sdSlots.js';
import { sdCities, sdTemplates } from '../worldEvents/sdSite.js';
import { RANDOM_TREASURE_ARCHIVE } from '../items/lootDataTables.js';
import { createCromwarkHost } from '../world/wild/cromwarkHost.js';
import { closeBrokerDoor } from '../ui/brokerDoor.js';
import { panoplyPieceById } from '../items/aetheric.js';
import { openEgBoard, createEgBoardDoor } from '../ui/eliteGates/egBoardWindow.js';
import { egRecapsKept } from '../ui/eliteGates/egHud.js';
import { registerEgFind, egFindThrow, egFindPlace } from '../systems/eliteGates/egFind.js';
import { setSetPowersAllies, setSpireRecovery, spireRedoubtTaken } from '../items/sigilSetPowers.js';
import { brokerOwedDoor, emberHands } from '../worldEvents/sigilBroker.js';
import { drawGateBanner } from '../ui/gateBanner.js';
import { drawGateGround } from '../ui/gateGroundView.js';
import { drawGateDamageChart } from '../ui/gateDamageChart.js';
import { drawGateMarksCard } from '../ui/gateMarksView.js';
import { createGateLink, GATE_NO_TEXT, gateRefusalText } from '../net/gateLink.js';
import { createGateClaims } from '../net/gateClaims.js';
import { createRaidClaims } from '../net/raidClaims.js';
import { readRaidReceipt } from '../net/raidReceipt.js';
import { createSerpentOmen, SERPENT_OMEN_SETTLE_MS } from '../worldEvents/serpentOmen.js';
import { findSerpentSite } from '../worldEvents/serpentSite.js';
import { createSerpentLink } from '../net/serpentLink.js'; import { readSerpentReceipt } from '../net/serpentReceipt.js';
import { createSerpentHost } from '../worldEvents/serpentHost.js';
import { createSdFightLink } from '../net/sdFightLink.js';
import { createSdRemnantBlows } from '../worldEvents/sdRemnantBlows.js';
import { createSdRemnantVoice } from '../worldEvents/sdRemnantVoice.js';
import { createSdAir } from '../worldEvents/sdAir.js';
import { createSdBeats } from '../worldEvents/sdArenaRead.js';
import { createSdFx } from '../worldEvents/sdFx.js';
import { sdBeamDraws, sdKeptList } from '../worldEvents/sdRemnantRig.js';
const _sdBeamDraws = sdKeptList(), NO_SD_BEAMS = Object.freeze([]);
import { sdEndingStoneLight } from '../ui/sdMarksView.js';
import { SD_VOICE_RANK } from '../worldEvents/sdVoice.js';
import { createSifritFight } from '../systems/sifrit/sifritFight.js';
import { sifritFxFoes } from '../systems/sifrit/sifritFx.js';
import { playSerpentSound, SERPENT_VOICE_ROWS } from '../worldEvents/serpentSounds.js';
import { createSerpentClaims } from '../net/serpentClaims.js';
import { createSdClaims } from '../net/sdClaims.js';
import { announceHonour } from '../ui/lootBanner.js';
import { createSdSpoils } from '../worldEvents/sdSpoils.js';
import { slainLine, serpentBossOf, sameSerpentSite, SERPENT_NATIVE_PER_M } from '../net/serpentLaw.js';
import { createGateCourt, courtSaySeconds } from '../worldEvents/gateCourt.js';
import { arsenalSeams } from '../worldEvents/gateArsenal.js';
import { DeadlandsRenderer, skyGain, anchoredClock, DEAD_SKY_VS, DEAD_SKY_FS, DEAD_SEA_VS, DEAD_SEA_FS } from '../render/deadlands.js';
import { createDeadlandsAir } from '../audio/deadlandsAir.js';
import { createSoundscapeHost } from '../audio/soundscape/soundscapeHost.js';
import { createGateVeil } from '../ui/gateVeil.js';
import { createCourtScore } from '../worldEvents/gateScore.js';
import { createHourScore } from '../worldEvents/sdScore.js';
import { createSpireScoreHost } from '../systems/eliteGates/egScore.js';
import { egHallFog } from '../world/eliteGates/egHall.js';
import { spoilsStore, recoverSpoils } from '../worldEvents/spoilsPool.js';
import { bossPlace } from '../world/gateBoss.js';
import '../worldEvents/courtRulesDoor.js';
import { gateBossOf, gateAdmits, gateAt, gatePortentsOf } from '../net/gateLaw.js';
import { createGateCrowd } from '../net/gateCrowd.js';
import { createPeerRange } from '../net/peerRange.js';
import { gateLandingFor, courtArena, courtToDungeon, courtBraziers, COURT_FOG, LAVA_Y } from '../world/gateArena.js';
import { isMainStoryDungeon } from '../world/dungeonTextures.js';
import { snapshotPlayer, restorePlayer, resolvePendingSpells, restoreSessionState } from '../saves/save.js';
import { QUICK_SAVE_NAME, saveKeysOfCharacter, saveInfoOf, enumerateSaves, onSlotSaved, onSlotLoaded } from '../saves/saveSlots.js';
import { frameBegin, frameAbort } from '../platform/frameClock.js';
import { frameCapSkip } from '../platform/frameCap.js';
import { frameInterval, lastBusy, lendFrame, framesBegun } from '../platform/frameClock.js';
import { createCanvasFrameSize } from '../render/canvasFrameSize.js';
import { arrivalClampMinutes, playerTravelPosition, travelDays } from '../travel/travel.js';
import { hasSpecialAbility, SPECIAL_ABILITY } from '../player/rest.js';
import { locationCompassDirection, buildingCompassDirection, findFactionByTypeAndRegion, directionHintString } from '../talk/talk.js';
import { seasonValue, MINUTES_PER_DAY, dateFromClassicMinutes } from '../world/gameDate.js';
import { worldPriceTiltOf, TRANSPORT_HORSE, TRANSPORT_SMALL_CART } from '../trade/shopStock.js';
import { getNameBankOfRegion, getRandomFullName } from '../characters/nameHelper.js';
import { createHitEffects, setSplashObserver } from '../combat/hitEffects.js';
import { noteMyBlow, noteMyHurt, isHurtClip, createPeerFxPlayer } from '../net/peerFx.js';
import { createPeerConjured } from '../net/peerConjured.js';
import { setOneShotObserver } from '../audio/audio.js';
import { createTownScratch, createPersonTextureKeys } from '../world/townScratch.js';
import { createDroppedTorches } from '../items/droppedTorches.js';
import { createCamps } from '../systems/survival/camps.js';
import { createCityGuards } from '../characters/cityGuards.js';
import { createArrestFlow } from '../justice/arrestFlow.js';
import { clearCrimeOnLocationExit, addGold, goldAmount, deductGold, totalGoldAmount, deductGoldPieces } from '../justice/court.js';
import { SIGHT_RADIUS } from '../characters/enemyMotor.js';
import { registerAttackResolutionListener } from '../combat/formulas.js';
import { hideWorldPlaque, destroyWorldPlaque } from '../ui/worldPlaque.js';
import { createWorldHoverTargets } from '../ui/worldHoverTargets.js';
import { TV_DUNGEON_MODELS_MAX } from '../travel/travelDungeonModels.js';
import { createTravelView, TV_MOVE_ACTIONS, TRAVEL_VIEW_TEXT } from '../travel/travelView.js';
import { showTravelViewHud, hideTravelViewHud, updateTravelViewHud, travelViewHudPickAt, travelViewConfirmOpen } from '../ui/travelViewHud.js';
import { receiveWaypointLine, setWaypointSender } from '../maps/mapWaypoints.js';
import { waypointMenuOpen } from '../ui/waypointMenu.js';
import { onTravelPace } from '../travel/travelPace.js';
import { travellerKin } from '../travel/travelViewFilters.js';
import { canvasPoint } from '../player/travelPick.js';
import { createSeaHelm } from '../systems/naval/seaHelm.js';
import { createLoadGovernor, unbuiltCount } from '../travel/travelGovernor.js';
import { createWildAlert, WILD_MARK_S } from '../ai/wildAlert.js';
import { dungeonApproach } from '../travel/travelDungeons.js';
import { walkBegin, NO_WALK_ANSWER, PARTY_WALK_RADIUS_M } from '../party/partyWalk.js';
import { blockerLine } from '../travel/travelBlocker.js';
import { enemyDisplayName } from '../characters/enemyBasics.js';
import { createTravellerBook, isShipMark } from '../travel/travellerMarks.js';
import { RainCurtainsRenderer } from '../render/rainCurtains.js';
import { quickLootWheel, quickLootArm } from '../items/quickLoot.js'; import { showPickups, showHaul } from '../ui/pickupFeed.js'; import { claimHauls } from '../ui/haulCards.js';
import { findHaul } from '../ui/haulCards.js'; import { setSilverFinder } from '../items/silverFinds.js';
import { setWalletSilver } from '../items/walletItem.js';
import { mobilePersonName } from '../ui/worldTooltips.js';
import { mwViewFirstPerson, mwViewWheel, mwViewNewGame, mwViewAttachWagon, setEotbCartYields, setEotbComeSailAway, mwViewHoldThird, mwViewTogglePerspective, mwViewHoldFirst, mwViewCanTogglePerspective } from '../player/mwView.js';
import { mwViewAttachHorse, mwViewSaddle } from '../player/mwView.js';
import { mwCamera } from '../player/mwCamera.js';
import { pickActivatableHit } from '../player/activate.js';
import { tooFarAwayText } from '../player/activate.js';
import { setMidScreenText } from '../ui/midScreenText.js';
import { spellRecordOfIndex } from '../items/loot.js';
import { preloadCharSheetArt } from '../ui/charsheet.js';
import { charSheetDoorReady, warmLevelUpWindow } from '../ui/charSheetDoor.js';
import { announceLevelUp } from '../ui/levelNotice.js';
import { preloadQuestJournalArt } from '../ui/questJournal.js';
import { setDialOpenHook } from '../ui/pixelDial.js';
import { setClassicDialSource, refreshClassicDial } from '../ui/dialClassicArt.js';
import { overlayOpen } from '../ui/enhancedOverlays.js';
import { preloadBookArt } from '../ui/bookReader.js'; import { makeOpenBookHook } from '../ui/bookDoor.js';
import { DeathScreen } from '../ui/deathScreen.js';
import { loadHud, drawHud } from '../ui/hud.js';
import { initEscortFaces } from '../ui/hudEscortFaces.js';
import { routeLargeHudClick, trackLargeHudPointer } from '../ui/hudLarge.js';
import { trackHudPointer } from '../ui/hudActiveSpells.js';
import { getInteractionMode } from '../player/interactionMode.js';
import { createVampireBeds } from './vampire/vampireFeed.js';
import { modeWheel } from '../ui/modeWheel.js';
import { ImgFile } from '../formats/imgFile.js';
import { preloadInventoryArt } from '../ui/nativeInventory.js';
import { inventoryDoorReady } from '../ui/inventoryDoor.js';
import { preloadTransportArt } from '../ui/transportWindow.js';
import { TRANSPORT_MODES } from '../travel/transport.js';
import { REPOSITION, isOnShip } from '../systems/naval/ship.js';
import { createMountRig } from '../player/mountRig.js';
import { worldViewportRect } from '../ui/hudLarge.js';
import { createLockOn } from '../player/lockOn.js';
import { rayDirFromScreen, projectToScreen, createFrameProjector } from '../player/tapRay.js';
import { useItem } from '../items/useItem.js';
import { swapQuickslot } from '../items/quickslots.js';
import { createDroppedLoot } from '../items/droppedLoot.js';
import { CONTAINER_IMAGES } from '../ui/targetIconPanel.js';
import { preloadPaperDollArt, refreshPaperDoll } from '../ui/paperDoll.js';
import { seedStartingEquipment } from '../characters/equip.js';
import { handHeroGenderToGrammar } from '../characters/chargenSession.js';
import { testRoomOnlineRefused, TEST_ROOM_OFFLINE_TEXT, TEST_SEA, enableTestSea } from '../characters/testRoom.js';
import { publishBootParams, refuseOnlinePowerFlags, BOOT_DOOR_KEYS } from '../platform/onlineLane.js';
import { preloadChargenArt } from '../ui/chargenArt.js';
import { preloadMessageBoxArt } from '../ui/messageBox.js';
import { buildingDataForDoor, locationBuildings, blockBuildingCount } from '../talk/talkTopics.js';
import { hitSoundFor, ENEMY_HIT_VOLUME, PLAYER_HIT_VOLUME } from '../audio/soundClips.js';
import { createSerpentSpell } from '../worldEvents/standInSpell.js';
import { isEntityWaterWalking, assignModBundle, removeBundleNamed, WATER_WALKING_SILENT_KIND } from '../magic/effects.js';
import { gateClearFor, createGateClearSweep } from '../world/gateClearance.js';
import { staffMapMarks } from '../worldEvents/staffEvents.js';
import { raidMapMarks } from '../ui/eventMapMarks.js';
import { StreamingWorldState, TerrainSlots, worldCoordToMapPixel, locationWorldRect, mapPixelToWorldCoords, SCENE_MAP_RATIO } from '../world/streamingWorld.js';
import { createPeerRiders, createPeerWalkers, createEotbArt } from '../net/peerRiders.js';
import { createHorseCartRuntime } from '../travel/horseCart.js';
import { registerContainerLootHandler } from '../items/containerLoot.js';
import { asMinted } from '../professions/smithItems.js';
import { seatEventBoard, eventNotice } from '../worldEvents/eventNotices.js';
import { EVENT_SOON_MS } from '../worldEvents/eventBoard.js';
import { takeFeastGift } from '../professions/cookItems.js';
import { allyCastFrame } from '../magic/allyCast.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { createComeSailAwayPool, CULL_DETAIL_PX } from '../systems/naval/comeSailAwayPool.js';
import { createShipPortraits } from '../systems/naval/shipPortraits.js';
import { createComeSailAwayPeers } from '../systems/naval/comeSailAwayPeers.js';
import { peerHullSweep, hullsStood } from '../systems/naval/peerHulls.js';
import { createComeSailAwayAboard, CSA_ABOARD_GRACE, deckPose as csaDeckPose, localOf as csaLocalOf, worldOf as csaWorldOf } from '../systems/naval/comeSailAwayAboard.js';
import { readBankCabinLink } from '../systems/naval/boatCabinOwnership.js';
import { CABIN_REFUSAL } from '../systems/naval/sailingCabin.js';
import { createSailingCabinAccess } from '../systems/naval/sailingCabinAccess.js';
import { createCaravanAccess, parkedCaravanAt, caravanStepOut } from '../travel/caravanRoomHost.js';
import { createWagonRiders, GO_LEAD_MS } from '../travel/wagon/wagonRiders.js';
import { createSailingCabinLink } from '../net/sailingCabinLink.js';
import { capsuleFits } from '../player/parkour.js';
import { TRIGGER_MODEL as CSA_TRIGGER_MODEL, setLights as csaSetLights, AUDIO_CLIPS as CSA_AUDIO_CLIPS, colliderBoundsInChildren as csaColliderBoundsInChildren } from '../systems/naval/comeSailAwayBoat.js';
import { travelMapPicture, TRAVEL_MAP_IMG, LINE_TEXTURE as CSA_LINE_TEXTURE } from '../systems/naval/comeSailAwayMap.js';
import { createComeSailAwayRuntime, comeSailAwayCarrier, WATER_WALKING_SILENT, COME_SAIL_AWAY_VENDOR, CONSOLE as CSA_CONSOLE, NO_WATER_LEVEL, BOAT_ACTIONS as CSA_BOAT_ACTIONS, tileMapIndexAtPosition as csaTileMapIndexAtPosition } from '../systems/naval/comeSailAway.js';
import { waveDerivedUrl as csaWaveDerivedUrl, wavePaintUrl as csaWavePaintUrl, soundUrl as csaSoundUrl } from '../systems/naval/comeSailAwayModels.js';
import { WAVE_FRAME_COUNT as CSA_WAVE_FRAME_COUNT } from '../systems/naval/comeSailAwayWaves.js';
import { ComeSailAwayRenderer, softParticleTexture as csaSoftParticleTexture } from '../render/comeSailAwayRender.js';
import { peaceWayOf, heldPeaceWay } from '../systems/naval/peaceWay.js';
import { createHoldDoor } from '../systems/naval/holdDoor.js';
import { boatForward } from '../systems/naval/boatHeading.js';
import { ShipFlagRenderer, FLAG_TEX_W } from '../render/shipFlagPass.js';
import { drawFlag } from '../ui/flagArt.js';
import { createCaptainLedger } from '../systems/naval/captainLedger.js';
import { draftOf as navalDraftOf } from '../systems/naval/shipLife.js';
import { glassFov, glassLookScale, GLASS_NEAR_MIN } from '../ui/spyglassView.js';
import { DPAD_CODES } from '../ui/plusPad.js';
import { GLASS_ZOOM } from '../systems/naval/shipKnowledge.js';
import { CREW_BAR_RANGE, CREW_SAY_RANGE } from '../ui/navalHud.js';
import { crewCount } from '../systems/naval/crewLife.js';
import { havenDoorRows, openHavenWindow } from '../ui/vampire/havenWindow.js';
import { createCourtDoor } from '../systems/vampire/courtDoor.js';
import { openCourtWindow } from '../ui/vampire/courtWindow.js';
import { disciplineWheelOpen } from '../ui/vampire/disciplineWheel.js';
import { sparedByPlayer, isShipmate } from '../combat/friendlyFire.js';
import { padFamily } from '../ui/padGlyphs.js';
import { createEtherChartOverlay } from '../ui/navalPlunderDoor.js';
import { crownOf as navalCrownOf } from '../systems/naval/navalShips.js';
import { quatRotate as csaQuatRotate } from '../world/quat.js';
import { classicRecordRgba } from '../formats/derivedTexture.js';
import { toScreenOrder as csaToScreenOrder } from '../formats/color32Order.js';
import { raycastColliders, rayBoxEntry, colliderPoses, invertAffine, boxColliderTriangles } from '../world/prefabColliders.js';
import { warmAshesOn, onPreFastTravel as warmAshesPreTravel, onPostFastTravel as warmAshesPostTravel, WA_SEA_REGION } from '../systems/naval/warmAshesShips.js';
import { laneNetwork, laneWay } from '../systems/naval/seaLanes.js';
import { raidState, raidingPartiesOn, raidTimerList, raidRegionNow, raidDefendingHere, raidPeerWord, raidRelayWord, raidPoolCleared, raidRelayState } from '../worldEvents/raidingParties.js';
import { modSaveRecords, restoreModSaveRecords, newGameModSaveRecords, registerModSaveData } from '../saves/modSaveData.js';
import { createLegacyHost, LEGACY_TEXT, REMAINS_FLAT } from '../systems/legacy/legacyHost.js';
import { createRemainsStand } from '../systems/legacy/legacyRemainsStand.js';
import { legacyOn, legacySettings } from '../systems/legacy/settings.js';
import { listFamilies, newestSaveOf } from '../systems/legacy/store.js';
import { nearestTown, nearestTownAnywhere, isTownEntry, loadSearch } from '../systems/legacy/places.js';
import { setFamilyProvider, raceWord } from '../ui/familyPages.js';
import { createFaceLoader } from '../ui/partyPanel.js';
import { goldPiecesOf as legacyGold, addItem as legacyAddItem, letterOfCredit } from '../items/inventory.js';
import { tabStorage } from '../platform/appStorage.js';
import { createWorldPartyPing } from '../party/partyPingHost.js';
import { pingSubject, pingCrowd } from '../party/partyPingCaption.js';
import { PING_TRAVEL_M } from '../party/partyPing.js';
import { questBoardIndices } from '../guilds/bountyBoard.js';
import { createLairDoor } from '../world/lairHost.js';
import { totalWeight } from '../items/inventory.js';
import { planTake } from '../items/itemTransfer.js';
import { createUpkeep, horseWhereOf, upkeepReach, registerUpkeepUses } from '../systems/upkeep/upkeepRuntime.js';
import { horseCareRules, wagonUpkeepRules } from '../systems/upkeep/upkeepSwitch.js';
import { setGallopGate, setRideWalk } from '../travel/transport.js';
import { wagonKgFor, activeWagonItem, activeWagonKind, WAGON_KINDS, wagonTeamShort } from '../travel/wagonKinds.js';
import { wagonLookOf, paintDrivenWagon } from '../travel/wagonLooks.js';
import { horseRigFor } from '../world/horseRig.js';
import { InputMessageBoxWindow } from '../ui/inputMessageBox.js';
import { getBool, getInt, getFloat } from '../platform/settings.js';
import { STREAMING_TERRAIN_SCALE, MAX_TERRAIN_HEIGHT, TERRAIN_SIZE } from '../world/terrainSampler.js';
import { restrideGrid, gridBed } from '../world/terrainGen.js';
import { getLocationTerrainTileOrigin, setLocationTiles, locationRectReader } from '../world/terrainTiles.js';
import { locationArrivalLanding, locationStartMarkers } from '../world/locationEntrance.js';
import { preloadPrisonScreenArt, preloadCourtScreenArt } from '../ui/prisonScreen.js';
import { TerrainGenClient } from '../world/terrainGenClient.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { techniqueHudChips, TECHNIQUE_ACTION } from '../combat/techniques.js';
import { setHudTechniqueChips } from '../ui/enhancedHud.js';
import { registerBlowDodgedListener } from '../ai/foeBlows.js';
import { landViewRead } from '../world/landView.js';
import { CityLightAnimator, isCityLightsOn, isNight, parseTimeOfDay } from '../world/worldClock.js';
import { dungeonLocationFor } from '../world/smallerDungeons.js';
import { audio } from '../audio/audio.js';
import { music } from '../audio/music.js';
import { AmbientEffects, EXTERIOR_AMBIENT_WAITS } from '../audio/ambientEffects.js';
import { createWeatherFront } from '../weather/weatherFront.js';
import { fetchBytes, loadMagicRegistries, seasonOverride, createSkyController, createPlayerTicker, createRestDeps, plainLines, wireInfectionVideos, motorStats, climbingDeps, parkourDeps, createDetectFeed, foeNearbyRecord, nearbyLootRecords, claimFrame, frameAlive, frameHeld, ensureAudio, endRunToTitleMenu, exitToTitleMenu, subscribeFoePools, routeMouseDrag, raisePlayerSkills, liveCastEngine, realmSaveSink, setRealmSaveSink, setBeforeTitleExit } from './shared.js';
import { getNearbyObjects } from '../world/nearbyObjects.js';
import { dispelNearby, liveBundles, attemptSoulTrap, SOUL_TRAP_TEXT } from '../magic/mysticism.js';
import { climbRigInput } from '../player/climbPose.js';
import { PlayerMotor, BLOW_PUSH_DECAY, motionBagOf, CAPSULE_HEIGHT, CAPSULE_RADIUS } from '../player/motor.js';
import { steerDrive } from '../travel/travelSteer.js';
import { isOnFoot } from '../travel/transport.js';
import { floorLanding, doorWorldPosition, repositionFeetY, openGroundNear, heldInSolid } from '../player/enterExit.js';
import { jumpSpeedMultiplier, isEnhancedJumping, tallySkill, SKILLS } from '../characters/skills.js';
import { playerEntity, surfacePlayer, hurtPlayer, forcePlayerDeath, playerBlowCameToNothing, setDeathPresenter, setDeathListener, setAvoidDeathHook, setStaffPowers, staffPowers, registerPlayerDamageMod, registerLevitateWard, registerFreeFlight } from '../characters/playerEntity.js';
import { bodySayer } from '../net/bossBody.js';
import { SOUND } from '../audio/soundClips.js';
import { createWeaponRig, autoBuildArms, armIdentityOf, armBuiltFor, armsReady, sheetHolderOf, prebuildArmsForSave } from '../combat/weaponRig.js';
import { weaponPoseOf, applyWeaponPose, registerPlayerSwingListener } from '../combat/playerWeapon.js';
import { ArrowFlight } from '../combat/arrowFlight.js';
import { addItem, addGoldPieces, isGoldPieces, carriedWeight } from '../items/inventory.js';
import { weaponTypeForItem } from '../combat/fpsWeapon.js';
import { Collider } from '../player/collider.js';
import { onFloatingFrame } from '../player/collider.js';
import { discordTavern } from '../net/discordTavern.js';
import { call as accountCall } from '../net/accountClient.js';
import { createMineMapMarks } from '../ui/mineMapMark.js';
import { poiMapMarks } from '../ui/poi/poiMapMark.js';
import { createDataPipeline } from './dataPipeline.js';
import { createWorldModes } from './worldModes.js';
import { setAmbientTextHost } from '../mods/ambientText.js';
import { trustedServerParam } from '../net/trustedServer.js';
import { OnlineSession, steadyNow, roomKeyFor, DEFAULT_SERVER, WORLD_PUBLISH_MS, WORLD_REPUBLISH_MS, FOES_MS, FOES_FULL_MS, FOES_STALE_MS, SHOWN_MOVE_HOLD_MS } from '../net/online.js';
import { createSeatClock, seatStreams } from '../net/seatLive.js';
import { createEntryHold } from '../net/entryHold.js';
import { pageWave } from '../net/reconnectWave.js';
import { quietFoesGate } from '../net/foesQuiet.js';
import { createSeatLock } from '../net/oneSeat.js';
import { buyInsignia, settleBrokerSale, equipTitle, equipAura } from '../net/accountClient.js';
import { INSIGNIA } from '../net/insignia.js';
import { setFirmamentOnline } from '../characters/firmamentLive.js';
import { accountTokenMinter, storedSession, muteAccount, serviceBase, accountRefusalText, accountDuels, accountWild, accountRenown, accountRoll, accountHomes, accountDecor, accountGates, accountMarks, accountBoard, accountProf, accountRaids, accountSeats, accountSerpents, accountSds, accountLamp, nameWhyText } from '../net/accountClient.js';
import { parseModCommand, runModCommand, mutedText, mutedNotices } from '../net/moderation.js';
import { renownPartyXp } from '../net/renown.js';
import { renownAnswer, renownStruckAt } from '../net/renownTracker.js';
import { createHallBook, parseHallCommand, hallAuditLines } from '../net/npcHallBook.js';
import { createChapterSheet } from '../net/chapterSheet.js';
import { rollPaceOf } from '../net/npcRollTracker.js';
import { rollKeptOf, ROLL_KEPT_VENDOR, hallPosterName, chapterRollTitle, chapterRollLines } from '../net/npcChapterLaw.js';
import { chapterSeasonLines } from '../net/chapterEvents.js';
import { pickRegionHubs, hubAtMapId, hubOfRegion, hubClaim } from '../world/regionHubs.js';
import { dungeonTierLabel } from '../world/dungeonLabel.js';
import { deriveTownSeats, seatAtMapId } from '../guilds/townSeats.js';
import { createTownSeatBook, parseSeatCommand, parseSiegeCommand } from '../net/townSeatBook.js';
import { seatHallOf, seatBannerOf } from '../net/townSeatLaw.js';
import { hallMay } from '../net/hallLaw.js';
import { moveArenaHomes, homeSceneName, homeTownBlocks } from '../homes/onlineHomes.js';
import { createHomesBoot } from '../homes/homesBootHost.js';
import { clearVendorWaypoint, vendorWaypoint, vendorWaypointKey } from '../maps/vendorWaypoint.js';
import { setVendorPage } from '../ui/vendorPage.js';
import { setSigilOnline } from '../items/sigil.js';
import { setSetsWearer } from '../items/sigilSets.js';
import { martialHudChips } from '../characters/martialPowers.js';
import { lootHudChips, powerKind } from '../items/lootPowers.js'; import { setSetPowersVoice, setHudChips, heldPlayerBlow, remarkPlayerBlow } from '../items/sigilSetPowers.js'; import '../items/lootDrought.js'; import '../items/lootCodex.js'; import { createLootLines } from '../items/lootLines.js'; import { createNpcMarks } from '../characters/npcMarksHost.js';
import { computeEntityMods } from '../characters/entityMods.js';
import { SPELL_CAST_SOUND } from '../characters/enemySpells.js';
import { itemLongName } from '../items/itemInfo.js';
import { trivialOnRoad, roadCompany, wandererCount } from '../characters/roadEncounters.js';
import { partyExtraFoes } from '../party/partyScale.js';
import { realmIo, openRealmBoot, placeRestored, createRealmSession, realmSummaryOf, setRealmNotice, realmBootSearch, realmRefusalText, REALM_OFFLINE_TEXT, REALM_EXIT_WAIT_MS, whenPageHides, whenPageGoes, realmTradeEscrow, realmGoldAct, REALM_RESTORED_TEXT, realmStrandedText, realmSaveWithHeld, realmList, REALM_BOOT_WAIT_MS } from '../saves/realmSaves.js';
import { createRealmLine } from '../systems/legacy/realmLine.js';
import { reclaimFromDevice, reclaimLines, crossLeveling, LEVELING_CROSS_LINE } from '../saves/realmCustoms.js';
import { appStorage } from '../platform/appStorage.js';
import { createStaffMessages } from '../net/staffMessages.js';
import { createStaffFreezeHost } from '../tools/staffFreezeHost.js';
import { skyClassicMinutes, wallMsForSkyMinutes } from '../net/skyLaw.js';
import { isWorldRoom, isCellRoom, sharedClassicMinutes, wallMsForClassicMinutes } from '../net/wire.js';
import { POSE_RIDE } from '../net/wire.js';
import { drawText } from '../ui/text.js';
import { connectSkins, onSkinsChange } from '../characters/customSkins.js';
import { RemotePlayers, composeLook, createSightCache, PEER_ARCHIVE } from '../net/remotePlayers.js';
import { eotbBody } from '../player/eotbBody.js';
import { createNameLayer, nameLayerWanted } from '../ui/nameLayer.js';
import { setHudSetChips } from '../ui/enhancedHud.js';
import { makeHitPend } from '../net/hitPend.js';
import { PeerBodies, BODY_BUILD_GATE, playerBuildOpts } from '../net/peerBodies.js';
import { ChatLog } from '../net/chat.js';
import { createChatSafetyHost } from '../net/chatSafetyHost.js';
import { createTouchFx } from './touchFx.js';
import { createEmoteWheel } from '../ui/emoteWheel.js';
import { createWhisperHost } from '../talk/whisperHost.js';
import { LANG_OLD_RELAY_TEXT, langJoinedText } from '../net/chat.js';
import { CHAT_LANGS, chatLangRoom } from '../net/wire.js';
import { LANG_LINES, unknownLangText } from '../net/chatCommands.js';
import { OPT_CHANNELS, notJoinedText, alreadyJoinedText } from '../net/chat.js';
import { badJoinText } from '../net/chatCommands.js';
import { oocText, localLineHeard, sayRangeOf, voicedLine } from '../net/chat.js';
import { breachCommandOf, helpLines, pauseCommandOf, pauseCommandRefusal } from '../net/chatCommands.js';
import { parseChatLine, CHAT_GREETING_TEXT, unknownCommandText, emptyCommandText, hostMisuseText, badRollText, expandShortcodes, EMOTE_LINES, foundText, FIND_OFFLINE_TEXT, FIND_RELAY_TEXT } from '../net/chatCommands.js';
import { accountId, accountSecret } from '../net/social.js';
import { SOCIAL_ROOM, relaySupportsRite } from '../net/wire.js';
import { hearRestart } from '../ui/restartCountdown.js';
import { caravanKeyOf } from '../net/privateInterior.js';
import { CARAVAN_VISIT_TEXT } from '../travel/caravanVisit.js';
import { createCaravanVisitLink } from '../net/caravanVisitLink.js';
import { characterIdOf } from '../characters/characterId.js';
import { PARTY_READY_TIMEOUT_MS, memberPresent, snapshotCancels, restAloneText } from '../party/partyRestLaw.js';
import { createPartyArrivalHost, PartyArrivalUnavailable, PARTY_ARRIVAL_TEXT } from '../party/partyArrival.js';
import { PARTY_TRAVEL_TEXT } from '../party/partyTravelLaw.js';
import { createPartyTravel } from '../party/partyTravel.js';
import { TravelPopUpWindow } from '../ui/travelPopUp.js';
import { YesNoBoxWindow } from '../ui/yesNoBox.js';
import { guildFastTravel } from '../guilds/guildVariants.js';
import { travelMapPopUpState, onTravelSpeedCautious } from '../travel/travelMapState.js';
import { createChatPanel } from '../ui/chatPanel.js';
import { MailBox } from '../net/mail.js';
import { PostBox } from '../net/serverPost.js';
import { GuildBook } from '../net/guildBook.js';
import { NO_PARTY_TEXT } from '../ui/socialPanel.js';
import { setSeatTitlePlaces } from '../ui/playerBadge.js';
import { pickPeerInFront, SOCIAL_REACH } from '../player/socialPick.js';
import { openPeers } from '../player/socialPick.js';
import { allyCastSpell, allyCastTargetLine, createGiftLineGate } from '../magic/allyCast.js';
import { stampItemIds, tradeHeldNotice } from '../items/itemIds.js';
import { checkpointedTradePack, createSaveSoon } from '../saves/onlineCheckpoint.js';
import { watchRealmUnsaved } from '../saves/realmUnsavedNotice.js';
import { createTradeManager, TRADE_RANGE_M } from '../net/tradeSession.js';
import { createTradePack, packTradeRefusal, createMarketGoods } from '../trade/tradePack.js';
import { createPlayerTradeWindow } from '../ui/playerTradeDoor.js';
import { createPeerMenuReader } from '../ui/peerMenuBind.js';
import { profileView, profileDuelLine, profileRenown, profileRecordLines } from '../ui/profileWindow.js';
import { createDuelManager, DUEL_COUNTDOWN_MS, ringCentre, validRingRecord } from '../net/duelSession.js';
import { wildHallPicks, wildHallAt, wildHallTemplateOk } from '../world/wildDungeons.js';
import { wasteScorch } from '../world/wild/cromwarkWaste.js';
import { CROMWARK_ON, cromwarkPeace, setBlightProbe, setCorruptProbe } from '../world/wild/cromwark.js';
import { cromwarkSettlementRemoved } from '../world/wild/cromwarkSettlements.js';
import { cromwarkDesolateAt } from '../world/wild/cromwarkTowns.js';
import { wildHere, wildInside, wildDeath, WILD_TEXT, ZONE_WATCH_SCALE } from '../world/wildZone.js';
import { wildRing, wildRingBonus, wildZoneKind, zoneWord, zoneRingName, WILD_RINGS, wildJourney, WILD_GIANT, WILD_GIANT_CHANCE, WILD_GIANT_MAX, WILD_STRANGER_M, WILD_STRANGER_SLOW_M, wildMaskOf } from '../world/wildZone.js';
import { etherWildRingAt, ETHER_WILD_TEXT } from '../world/wild/etherWild.js';
import { createSeaVentures, seaStormShown } from '../systems/naval/seaVenturesHost.js';
import { wildFallWords } from '../player/wildDeath.js';
import { sameGuild } from '../net/wildRef.js';
import { createWildFight } from '../net/wildFight.js';
import { createWildRemains } from '../net/wildRemains.js';
import { remainsGone, forgetMine } from '../world/wild/wildRemainsWaypoint.js';
import { WDUN_SALT, WDUN_DAY_MS } from '../net/wire.js';
import { validLootList, setLootGoldMult } from '../items/loot.js';
import { createCompanyTerritory } from '../guilds/companyTerritory.js';
import { createRodneyBlight } from '../guilds/rodneyBlight.js';
import { createEliteDungeonBook } from '../systems/eliteDungeons/edBook.js'; import { createEliteDungeonFight } from '../systems/eliteDungeons/edFight.js'; import { createEliteDungeonPresence } from './eliteDungeonHost.js';
import { sectorAngle as blightSectorAngle } from '../net/blightLaw.js';
import { createGarrisonBook } from '../justice/garrisonBook.js';
import { createGarrisonPatrols } from '../justice/garrisonPatrols.js';
import { createFarmBook } from '../guilds/farmBook.js';
import { createFarmDoor } from '../guilds/farmDoor.js';
import { createFarmingMode } from './farmingMode.js';
import { HERALDRY_COLOURS as _FARM_COLOURS } from '../net/heraldryLaw.js';
const heraldryHexOf = (key) => _FARM_COLOURS.find((c) => c.key === key)?.hex ?? null;
import { stacksWith } from '../items/inventory.js';
import { setHudZone } from '../ui/enhancedHud.js';
import { setHudPauseAt } from '../ui/hudAdvance.js';
import { setZoneEntity } from '../ui/hudActiveSpells.js';
import { createWedManager } from '../net/wedSession.js';
  
 import { staticNpcData } from '../characters/staticNpc.js';
import { createDuelRecords, duelUncountedText } from '../net/duelRecord.js';
import { mountWindow } from '../ui/notify.js';
import { generateItems as generateLootItems, DUNGEON_LOOT_KEYS } from '../items/loot.js';
import { WOD_LOOT_LOCATION_INDEX } from '../world/wodSpawner.js';
import { drawGateBossBar } from '../ui/gateBossBar.js';
import { sifritBarModel } from '../ui/sifritBar.js';
import { createWorldAddons } from './worldAddons.js';
import { createCromwarkSealHost } from './cromwarkSealHost.js';
import { createRoadSweep } from './roadSweep.js';
import { createStreetRigs } from './streetRigs.js';
import { createCromwarkBlight } from '../world/wild/cromwarkBlight.js';
import { createCromwarkReachHost } from './cromwarkReachHost.js';
import { DuelWallRenderer } from '../render/duelWall.js';
import { BannerRenderer, BANNER_TEX_W } from '../render/bannerPass.js';
import { drawBanner } from '../ui/heraldryArt.js';
import { AuraRingRenderer } from '../render/auraRing.js';  import { compiledPass } from '../render/glProgram.js';
import { PageOffers, pageOfferText } from '../net/journalPage.js';
import { actionKeyWord } from '../ui/quickslotTags.js';
import { isTouchDevice } from '../ui/touchDevice.js';
import { composeCard, createCardAnswerGate } from '../net/profileCard.js';
import { morrowindDataCount, morrowindDataGeneration } from './dataSource.js';
import { startBootPrograms, warmMenuChunks, startBootReads, bootReads, bootFrameDrawn } from './bootReads.js';
import { getReputation } from '../guilds/factionRep.js';
import { changeLegalRep, legalRepOf, CRIMES, setCrimeCommitted, lowerRepForCrime } from '../justice/court.js';
import { isEquipped, unequipItem } from '../characters/equip.js';
import { isShelved } from '../systems/quest/quest.js';
import { joinedGuildOfGroup, activeMemberships } from '../guilds/guilds.js';
import { GUILD_FACTION_IDS } from '../guilds/guildFactions.js';
import { GUILD_GROUPS } from '../formats/factionFile.js';
import { freeShipTravel, freeTavernRooms, avoidDeath, avoidDeathText } from '../guilds/guildServices.js';
import { orderOf, getDivine } from '../guilds/guildVariants.js';
import { createRescueLink } from '../magic/rescueLink.js';
import { createBardStage } from '../trade/bardStage.js';
import { createTavernSocial } from '../trade/tavernSocial.js';
import { createPlayerFestivals } from '../systems/festival/playerFestivals.js';
import { boardFocus, BOARD_HOMES } from '../guilds/bunnyServices.js';
import { bunnyGuildsOn } from '../guilds/bunnyGuilds.js';
import { RumorMill, tokensToString } from '../talk/rumorMill.js';
import { tokenRows } from '../ui/messageBox.js';
import { messageBox } from '../ui/notify.js';
import { isFaction2RelatedToFaction1 } from '../guilds/factionRelations.js';
import { expandQuestMessage, setIdRegion, setIdFactions } from '../systems/quest/questMacros.js';
import { TopicTree, QUESTION_TYPE } from '../talk/topicTree.js';
import { NPCSession } from '../talk/npcSession.js';
import { getPeopleOfCurrentRegion, getCourtOfCurrentRegion, getReactionToPlayer, lordNameForFaction } from '../talk/talk.js';
import { liveVampirism } from '../afflictions/racialLive.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES, generateBuildingName } from '../world/buildingNames.js';
import { AnswerPipeline, TALK_STRINGS, specialDungeonName } from '../talk/answerPipeline.js';
import { expandRandomTextRecord as expandTalkRecord, expandMessageBoxTokens } from '../talk/talkMacros.js';
import { TOKEN_TEXT } from '../formats/textRsc.js';
import { OATH_RACE_INDEX } from '../talk/talkSession.js';
import { bumpSeed } from '../formats/dfRandom.js';
import { fullName as nameHelperFullName, GENDERS, BANK_TYPES } from '../characters/nameHelper.js';

const RACE_BY_NAME_BANK = Object.freeze(Object.fromEntries(
  Object.entries(BANK_TYPES).map(([race, bank]) => [bank, race])));
import { diseaseCount } from '../afflictions/diseases.js';
import { poisonCount } from '../afflictions/poisons.js';
import { discoverRandomLocation, discoverLocation, undiscoverBuilding, discoverBuilding, discoveredBuildings, hasDiscoveredLocationId, getDiscoveredBuilding } from '../maps/discovery.js';
import { WEATHER_TYPES, fogForWeather, scaleFogForDistance, skyOffsetForWeather, weatherSunlightScale, weatherRng, precipitationForWeather, LightningPlayer } from '../world/weather.js';
import { PrecipitationRenderer } from '../render/precipitation.js';
import { warmPrograms } from '../render/warmPrograms.js';
import { BODY } from '../world/windmillMesh.js';
import { remapSubMeshes } from '../world/texRemap.js';
import { DECOR_DRAW, decorCullVerdict } from '../homes/decorRoom.js';
import { yardLampRows, homeYardWallet } from '../homes/homeYards.js';
import { DOOR_TYPE } from '../world/meshReader.js';
import { setAirGround, altitudeOfWorldY } from '../weather/airTemperature.js'; import { lawAirGround } from '../weather/airGround.js';
import { eventMinuteOfSky } from '../weather/skyCalendar.js';
import { setWeather, fallingWeather, currentWeather, tickWeather, applyClimateWeather, weatherJumpStamp, setSharedWeather, rollClimateWeathersForDay, weatherCrossingStamp, sampleWeatherIndoors, mapGround, precipLawOn, weatherSystemStamp } from '../weather/weatherSim.js';
import { createDistantStorms } from '../weather/distantStorms.js';
import { createStormLights } from '../weather/lightning.js';
import { LightningBoltsRenderer } from '../render/lightningBolts.js';
import { createDread, createDreadStorm } from '../world/dreadSky.js';
import { parseEventCommand } from '../net/chatCommands.js';
import { createSunbaby, createSunbabyRain } from '../world/sunbabySky.js';
import { relayKnowsLiveEvent } from '../net/wire.js';
import { createStaffTeleportClient, staffDestinationKey, followStaffPlayer, staffTpLine } from '../net/staffTeleport.js';
import { gameMaps } from '../net/staffPlaces.js';
import { createStaffCommands } from '../tools/staffCommandsHost.js';
import { createStaffDock } from '../ui/staffDock.js';
import { createDmBanner } from '../ui/dmBanner.js';
import { dmLineOf, DM_DEFAULT } from '../net/dmLaw.js';
const dmBanner = createDmBanner();
import { staffFollowOnPage, relinkGame } from '../tools/staffFollowHost.js';
import { createStaffViewHost } from '../tools/staffViewHost.js';

const TEST_GODMODE = false;
const isStaffT = (g) => TEST_GODMODE || isStaff(g);
import { isStaff, parseStaffCommand, STAFF_HELP_LINES, findPlace } from '../net/staffCommands.js';
import { RELAY_CFG_KEYS, mayRelayCfg } from '../net/relayCfg.js';
import { shardOf, isChannelBus } from '../net/hubShards.js';
import { fieldOfPixelLocal } from '../weather/weatherField.js';
import { VC_PROFILE } from '../render/volumetricClouds.js';
import { peekPendingClassicSave } from '../saves/classicSave.js';
import { RSC } from '../formats/textRsc.js';
import { lookScale, lookInvert } from '../ui/lookSettings.js';
import { LookFilter } from '../player/lookFilter.js';
import { controllerLook } from '../player/lookFilter.js';
import { MoveAxes } from '../player/moveAxes.js';
import { CameraRecoiler } from '../player/cameraRecoiler.js';
import { createDoorToken } from '../player/doorTokenHost.js';
import { HeadBobber } from '../player/headBobber.js';
import { createClimbFeelHost } from '../player/climbFeel.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { keyEdges, noteKeyDown, noteKeyUp, beginInputFrame, watchModifierKeys, pressed, released, actionsOf, actionOf, held, swallowBrowserKey, isTextEntryTarget, bindings, routeAction, installContextMenuGuard, POLLED_ACTIONS, QUICKSLOT_ACTIONS } from '../ui/input.js';
import { armUnloadGuard, releaseUnloadGuard } from '../platform/unloadGuard.js';
import { codeMeans, getBinding, codeForAction, HELM_RUDDER_ACTIONS } from '../ui/inputActions.js';
import { buttonText } from '../ui/controlsConfig.js';
import { hudShortcutKey, retroToggleKey, hudRenderEnabled } from '../ui/hudShortcuts.js';
import { createActivateGate, setClickDelay } from '../player/activateGate.js';
import { preloadPauseFlowArt, pauseDoorReady, pauseOpts } from '../ui/pauseDoor.js';
import { isEnhanced, isEnhancedPlus } from '../ui/uiSkin.js';
import { beginLoading, syncLoading, setLoadingPlace, bootLine, BOOT_HOLD_MAX_MS } from '../ui/loadingScreen.js';
import { setShotPlace } from '../ui/screenshot.js';
import { drawEnhancedTextLayer, hideEnhancedTextLayer } from '../ui/enhancedTextLayer.js';
import { pageParam } from '../platform/pageQuery.js';
import { rrRidingOn, rrRidingSetting } from '../mods/rrRealism.js';
import { createRrRidingContacts } from '../mods/rrRidingHost.js';
import { LETHAL_HIT, bloodHit } from '../combat/bloodDecals.js';
import { RIDING_VOLUME_SCALE } from '../travel/riding.js';
import { setRrHostSeams, rrEnabled } from '../mods/rrInstall.js';
import { rrFortProximityLines } from '../mods/rrQuestLine.js';
import { setLastLocationKeyTo, makeLocationKey } from '../world/worldDataVariants.js';
import { createDeepWatersHost, deepWatersOn, DEEP_WATERS_VENDOR, deepWatersDecorationSettings, deepWatersFishSettings, deepWatersEnemySettingsNear, DEEP_SHARE_RADIUS } from '../underwater/deepWatersHost.js';
import { DeepWatersRenderer } from '../render/deepWatersRender.js';
import { clippedTerrainIndices } from '../world/deepWaterCap.js';
import { seafloorTexture, seafloorTextureStrength, seafloorPalette, SURFACE_TEXTURE } from '../world/deepWaterLook.js';
import { createDeepWatersPlayer } from '../underwater/deepWatersPlayer.js';
import { SwimSoundOdometer } from '../world/deepWaterSwim.js';
import { createSwimMovement } from '../underwater/deepWatersSwimMove.js';
import { setColumnSource as dwSetColumnSource } from '../underwater/deepWaterPlayer.js';
import { teleported as dwTeleported, locationLoadBegan as dwLocationLoadBegan, locationLoadEnded as dwLocationLoadEnded, canRunLightRuntimeWork, canRunHeavyRuntimeWork, canMutateTerrainData as dwCanMutateTerrainData, onTransientReset, setPostTransitionRefresh } from '../world/deepWaterRuntime.js';
import { createUnderwaterDecorations, createDecorTextureSource } from '../underwater/deepWatersDecor.js';
import { createOceanHoles, oceanHolesOn } from '../underwater/oceanHolesHost.js';
import { OceanHolesRenderer } from '../render/oceanHolesRender.js';
import { createMiasma, miasmaReach } from '../world/oceanHolesMiasma.js';
import { placementFraction, OCEAN_HOLES_VENDOR } from '../world/oceanHoles.js';
import { ohLootUpgrades } from '../underwater/ohLootHost.js';
import { createOceanHolesAbyss } from '../underwater/oceanHolesAbyss.js';
import { DUNGEON_AMBIENT } from '../world/dungeonLights.js';
import { TILE_WORLD_SIZE_F32 } from '../world/deepWaterFloor.js';
import { createDeepWatersFish, createFishPictures } from '../underwater/deepWatersFish.js';
import { createEnemySpawner, ENEMY_ATTEMPTS_PER_PIXEL_PER_TICK } from '../underwater/deepWatersEncounters.js';
import { setItemFields } from '../items/itemTemplates.js';
import { registerItemUseHandler } from '../items/itemTemplates.js';
import { mintBoatItem, BOAT_PARTS_TEMPLATE as CSA_PARTS_TEMPLATE, BOAT_DEED_TEMPLATE as CSA_DEED_TEMPLATE } from '../systems/naval/comeSailAwayItems.js';
import { listPickerArtLoaded } from '../ui/listPicker.js';
import { mustSpawnOnFloor, alignFloorEnemyY, enemyRoster } from '../world/underwaterEnemies.js';
import { puddleWetAt, PUDDLE_RECORDS } from '../world/puddleMask.js';
import { rayUprightCapsule } from '../world/passiveFish.js';
import { installDeepWatersFishIcons, createFishItem, normalizeFishItems, fishPictureUrl } from '../underwater/deepWatersFishItems.js';
import { clearEdgeBlackPixels } from '../world/underwaterDecorations.js';
import { carvedFloorLocalY } from '../underwater/deepWatersHost.js';
import { slicedEtherRects } from '../world/etherWatersBake.js';
import { setWaterBreathingRule } from '../underwater/breath.js';
import { RACES } from '../characters/races.js';
import { localizedStrings, localizedText, getLocalizedLocationName, t } from '../ui/textManager.js';
import { coastalAt } from '../net/fortLaw.js';
import { isWaterPixel } from '../ui/overworldModel.js';
import { createSiegeNpcs } from '../worldEvents/siegeNpcs.js';
import { createSiegeSession, isBattleLeaveCommand, BATTLE_NONE_TEXT } from '../net/siegeSession.js';
import { createSiegeClaims } from '../net/siegeClaims.js';
import { createSiegeHud } from '../ui/siegeHud.js';
import { createRoyalSession } from '../net/royalSession.js';
import { createRoyalClaims, createDuelClaims } from '../net/siegeClaims.js';
import { createSiegeHerald } from '../net/siegeHerald.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { startTutorialTour } from '../ui/tutorialPopup.js';
import { createTravelViewMarks } from '../travel/travelViewMarks.js';
import { createBuildingNameMarks } from './buildingNameMarks.js';
import { createSearchParty } from '../characters/searchPartyHost.js';
import { createPixelBuild } from '../world/pixelBuild.js';
import { createTownProbes } from '../world/townProbes.js';
import { createTravelViewDungeonModels } from '../travel/travelViewDungeonModels.js';
import { createOverworldForecast } from '../weather/overworldForecastHost.js';
import { createRegionChaseHearing } from '../travel/regionChaseHost.js';
import { createExteriorAutomapToggle } from '../maps/exteriorAutomapToggle.js';
import { monsterVolume } from '../audio/monsterVolume.js';
import { createVendorHost } from '../trade/vendorHost.js';
import { createWildSeizeHost } from '../world/wild/wildSeizeHost.js';
import { registerPlace } from '../weather/placeClimate.js';
import { createRetinue } from '../party/retinue.js';
import { createHomesWorld } from '../homes/homesWorld.js';
import { createOverworldSpawns } from '../world/overworldSpawns.js';
import { createWodSites } from '../world/wodSites.js';
import { createHorseCartWorld } from '../travel/horseCartWorld.js';
import { createMarketWorld } from '../trade/marketWorld.js';
import { createDeepWatersWorld } from '../underwater/deepWatersWorld.js';
import { createLegacyWorld } from '../systems/legacy/legacyWorld.js';
import { createTravelMapWorld } from '../travel/travelMapWorld.js';
import { createLivingWorldHost } from '../systems/livingWorld/livingWorldHost.js';
import { createPlayerWindows } from '../ui/playerWindows.js';
import { createWorldKeys } from '../ui/worldKeys.js';
import { createQuestsWorld } from '../systems/quest/questsWorld.js';
import { createWildWorld } from '../world/wildWorld.js';
import { createFoesWorld } from '../characters/foesWorld.js';
import { createWorldWeather } from '../weather/worldWeather.js';
import { createSeasWorld } from '../systems/naval/seasWorld.js';
import { createTravelViewWorld } from '../travel/travelViewWorld.js';
import { createWorldProbes } from '../world/worldProbes.js';
import { createStreamWorld } from '../world/streamWorld.js';
import { createSpoilsWorld } from '../world/spoilsWorld.js';
import { createRealmWorld } from '../world/realmWorld.js';
import { createGatesWorld } from '../world/gatesWorld.js';
import { createWorldSaveLoad } from '../world/worldSaveLoad.js';
import { createArenaGrantsWorld } from '../world/arenaGrantsWorld.js';
import { createEliteGatesWorld } from '../world/eliteGatesWorld.js';
import { createTravelAidsWorld } from '../travel/travelAidsWorld.js';
import { createYardsPortsWorld } from '../world/yardsPortsWorld.js';
import { createSiegeWorld } from '../world/siegeWorld.js';
import { createPartyWorld } from '../party/partyWorld.js';
import { createOnlineWorld } from '../net/onlineWorld.js';
import { createStreetFolkWorld } from '../world/streetFolkWorld.js';
import { createModelMeshesWorld } from '../world/modelMeshesWorld.js';
import { createTownPlacesWorld } from '../world/townPlacesWorld.js';
import { createTerrainHeightWorld } from '../world/terrainHeightWorld.js';
import { createTerrainSurfaceWorld } from '../world/terrainSurfaceWorld.js';
import { createLandformLiftWorld } from '../world/landformLiftWorld.js';
import { createTerrainLodWorld } from '../world/terrainLodWorld.js';
import { createMusicPlaceWorld } from '../audio/musicPlaceWorld.js';
import { COMBAT_PREVIEW_PRESET } from '../combat/abilities/progress.js';
import { isPrivateersHold } from '../world/startDungeon.js';
import { createTestPresetWorld } from '../world/testPresetWorld.js';
import { createHoverPickersWorld } from '../ui/hoverPickersWorld.js';
import { createGroundStepsWorld } from '../world/groundStepsWorld.js';
import { createOutsideViewWorld } from '../world/outsideViewWorld.js';
import { createProfessionsBootWorld } from '../professions/professionsBootWorld.js';
import { createRestToggleWorld } from '../world/restToggleWorld.js';
import { createForagingWorld } from '../travel/foragingWorld.js';
import { createMotherlodeWorld } from '../professions/motherlodeWorld.js';
import { createPoiEditorWorld } from '../poi/poiEditorWorld.js';
import { createPoiHostWorld } from '../poi/poiHostWorld.js';
import { createPortHostsWorld } from '../world/portHostsWorld.js';
import { createBountyHostWorld } from '../world/bountyHostWorld.js';
import { createRaidsWardenWorld } from '../world/raidsWardenWorld.js';
import { createEtherCrossWorld } from '../systems/naval/etherCrossWorld.js';
import { createInputFrame } from './frame/inputFrame.js';
import { createMotorFrame } from './frame/motorFrame.js';
import { createStreamFrame } from './frame/streamFrame.js';
import { createSkyFrame } from './frame/skyFrame.js';
import { createSceneFrame } from './frame/sceneFrame.js';
import { createPeopleFrame } from './frame/peopleFrame.js';
import { createAirFrame } from './frame/airFrame.js';
import { createCombatFrame } from './frame/combatFrame.js';
import { createHudFrame } from './frame/hudFrame.js';
import { createIndoorsFrame } from './frame/indoorsFrame.js';

const REVEAL_NOTE_TEXT = localizedStrings({
  readMap: 'Discovered the location of %map after studying a map.',
  readMapTG: 'The Thieves Guild have revealed the closely-guarded whereabouts of a treasure trove called %map.',
  readMapDB: 'The Dark Brotherhood revealed the secret of some treasure-laden crypts located somewhere called %map.',
});

const CANNOT_TRAVEL_ENEMIES_TEXT = 'You cannot travel with enemies nearby.';
const boatPixelOf = (boat) => ({ x: boat.MapPixel.X, y: boat.MapPixel.Y });
function csaDfOneShot(node, soundIndex, spatialBlend, volumeScale) {
  if (!node?.activeInHierarchy) return;
  if (spatialBlend > 0) audio.play3d(soundIndex, [...node.position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
  else audio.playOneShot(soundIndex, volumeScale);
}
function csaDfClipAtPoint(soundIndex, position, volumeScale) {
  audio.play3d(soundIndex, [...position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
}
function csaAssignBundle(spec) {
  if (spec.effectKey !== WATER_WALKING_SILENT) return;
  const perLevel = Math.max(1, spec.durationPerLevel | 0);
  const rounds = spec.durationBase + spec.durationPlus * Math.floor((playerEntity.level ?? 1) / perLevel);
  assignModBundle(playerEntity, { name: spec.name, kind: WATER_WALKING_SILENT_KIND, rounds, bundleType: spec.bundleType });
}
let _ohLootOff = null;
const CANNOT_TRAVEL_INDOORS_TEXT = 'You cannot travel while indoors.';
const GATE_SAVES = Object.freeze({
  fire: Object.freeze([ELEMENTS.Fire, EFFECT_FLAGS.Fire]),
  frost: Object.freeze([ELEMENTS.Frost, EFFECT_FLAGS.Frost]),
  shock: Object.freeze([ELEMENTS.Shock, EFFECT_FLAGS.Shock]),
  poison: Object.freeze([ELEMENTS.DiseaseOrPoison, EFFECT_FLAGS.Poison]),
  magic: Object.freeze([ELEMENTS.Magic, EFFECT_FLAGS.Magic]),
});

export const BOSS_COUNT_FELL_TEXT = 'The fight counts you fallen.';
export async function bootWorld(canvas, renderer, params, status) { handHeroGenderToGrammar(playerEntity);
  startBootPrograms(renderer, params);
  warmMenuChunks();
  const _canvasSize = createCanvasFrameSize(canvas);
  const bootLoading = beginLoading({ delay: 0, boot: true, line: 'Opening the world', maxMs: BOOT_HOLD_MAX_MS, why: 'the boot' });
  const titleStatus = status;
  status = (msg) => { if (msg != null) bootLoading.line(bootLine(msg)); titleStatus(msg); };
  const realmNew = params.has('online') && params.has('realmnew');
  const realmIoNow = () => realmIo({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  startBootReads();
  // A realm boot reads its save from the service before anything below reads a save, never from a local slot.
  const realmBoot = params.has('online') && params.has('realm') && params.has('load') ? await openRealmBoot({ io: realmIoNow(), id: params.get('realm') }) : null;
  if (realmBoot && !realmBoot.ok) { setRealmNotice(globalThis.sessionStorage, realmRefusalText(realmBoot.error)); exitToTitleMenu(); return; }
  const realmRefused = params.has('online') && !realmBoot && !realmNew;
  if (realmRefused) { params.delete('online'); publishBootParams(params); }
  const realmSession = realmBoot ? createRealmSession({ io: realmIoNow(), id: params.get('realm'), lease: realmBoot.lease, seq: realmBoot.seq, gzip: realmBoot.gzip, onLost: (why) => realmLost(why) }) : null;
  if (realmSession) watchRealmUnsaved(realmSession, { say: (text) => townTalk.say(text) });
  const legacyRealmLine = params.has('online') && (realmBoot || realmNew)
    ? createRealmLine({ io: realmIoNow, storage: () => appStorage(), onRefused: (id, error) => { townTalk.say(LEGACY_TEXT.lineRefused(realmRefusalText(error))); } }) : null;
  /** @type {Set<string> | null} */
  let legacyRealmRoster = null;
  let legacyRealmHeard = !legacyRealmLine;
  // The legacy lines and roster load beside the boot; legacyHost awaits them before any save is restored.
  const legacyRealmRead = legacyRealmLine ? Promise.all([
    legacyRealmLine.pull({ waitMs: REALM_BOOT_WAIT_MS }).catch((e) => console.warn('[legacy] the realm\'s lines were not read', e)),
    realmList(realmIoNow(), { waitMs: REALM_BOOT_WAIT_MS }).catch(() => null).then((listed) => { if (listed?.ok) legacyRealmRoster = new Set(listed.characters.map((c) => String(c.id))); }),
  ]).then(() => { legacyRealmHeard = true; }) : null;
  const _realmSaveHooks = { held: () => null, landed: () => {} };
  if (realmSession) setRealmSaveSink((snap) => {
    const who = characterIdOf(playerEntity);
    const holding = _realmSaveHooks.held(who);
    return realmSession.checkpoint(realmSaveWithHeld(snap, holding), realmSummaryOf(playerEntity)).then((r) => { if (r?.ok && holding?.length) _realmSaveHooks.landed(who, holding); return r; }).catch(() => ({ ok: false, error: 'server' }));
  });
  const {
    bootLoad, bootLoadPick, bootSnap, checkpointGateOpen, classicLoadBoot, exitAutosave, onlineCheckpoint,
    onlineCheckpointLanded, realmBirth, realmCreateLegacy, realmFirstSave, worldQuickLoad, worldQuickSave,
  } = createWorldSaveLoad({
    _teleportToPixel, closeWindowsForLoad, enterLinkedBankCabin, legacyRealmLine, params, playerTravelPixel,
    portFrame, realmBoot, realmIoNow, realmLost, realmSession, standSavedOuterCamps, worldMoveBusy,
    get HCC_VENDOR() { return HCC_VENDOR; },
    get reachEvents() { return reachEvents; },
    get sealHost() { return sealHost; },
    get _announcedSpawnPixels() { return _announcedSpawnPixels; },
    get _bandChase() { return _bandChase; },
    get _bandMake() { return _bandMake; },
    get _bandPeer() { return _bandPeer; },
    get _bandPos() { return _bandPos; },
    get _bandSpent() { return _bandSpent; },
    get _bandSpentAt() { return _bandSpentAt; },
    get _checkpointAt() { return _checkpointAt; }, set _checkpointAt(v) { _checkpointAt = v; },
    get _deathWasOnline() { return _deathWasOnline; }, set _deathWasOnline(v) { _deathWasOnline = v; },
    get _lastEncMinutes() { return _lastEncMinutes; }, set _lastEncMinutes(v) { _lastEncMinutes = v; },
    get _loading() { return _loading; }, set _loading(v) { _loading = v; },
    get _magicRegistries() { return _magicRegistries; },
    get _owSay() { return _owSay; },
    get _questLoc() { return _questLoc; },
    get _questStarted() { return _questStarted; }, set _questStarted(v) { _questStarted = v; },
    get _spawnLedger() { return _spawnLedger; },
    get _traveling() { return _traveling; },
    get _tvDngModel() { return _tvDngModel; },
    get _wodInside() { return _wodInside; }, set _wodInside(v) { _wodInside = v; },
    get applyLayoutPins() { return applyLayoutPins; },
    get arrestFlow() { return arrestFlow; },
    get bootSnapRead() { return bootSnapRead; }, set bootSnapRead(v) { bootSnapRead = v; },
    get bountyFarms() { return bountyFarms; },
    get cam() { return cam; },
    get cameraRecoiler() { return cameraRecoiler; },
    get campFromNatives() { return campFromNatives; },
    get campToRecord() { return campToRecord; },
    get camps() { return camps; },
    get caravanDoorLanding() { return caravanDoorLanding; },
    get cityGuards() { return cityGuards; },
    get clearSworn() { return clearSworn; },
    get climbFeel() { return climbFeel; },
    get closeDeathScreen() { return closeDeathScreen; },
    get collider() { return collider; },
    get crewAshore() { return crewAshore; },
    get csa() { return csa; },
    get csaCall() { return csaCall; },
    get csaHelmLeft() { return csaHelmLeft; },
    get csaJourneyHelm() { return csaJourneyHelm; },
    get csaModLoadFailed() { return csaModLoadFailed; },
    get csaOn() { return csaOn; },
    get csaRuntime() { return csaRuntime; },
    get droppedLoot() { return droppedLoot; },
    get droppedTorches() { return droppedTorches; },
    get duelLeaveNow() { return duelLeaveNow; },
    get duelMgr() { return duelMgr; },
    get dwPlayer() { return dwPlayer; },
    get ensureBankCabinLink() { return ensureBankCabinLink; },
    get exteriorFoes() { return exteriorFoes; },
    get groundFrameHeight() { return groundFrameHeight; },
    get groundFrameNative() { return groundFrameNative; },
    get hccRuntime() { return hccRuntime; },
    get landform() { return landform; },
    get lefay() { return lefay; },
    get legacyCabinItems() { return legacyCabinItems; },
    get legacyHost() { return legacyHost; },
    get locationIndex() { return locationIndex; },
    get magic() { return magic; },
    get maps() { return maps; },
    get merchantYards() { return merchantYards; },
    get modes() { return modes; },
    get naval() { return naval; },
    get npcSession() { return npcSession; },
    get oceanHoles() { return oceanHoles; },
    get ohAbyss() { return ohAbyss; },
    get online() { return online; },
    get onlineOn() { return onlineOn; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; }, set playerSpawned(v) { playerSpawned = v; },
    get playerTicker() { return playerTicker; },
    get poiEditorLeave() { return poiEditorLeave; },
    get poiHost() { return poiHost; },
    get poiTest() { return poiTest; },
    get portHost() { return portHost; },
    get quays() { return quays; },
    get questBridge() { return questBridge; },
    get restandHeight() { return restandHeight; },
    get rumorMill() { return rumorMill; },
    get scaleOf() { return scaleOf; },
    get seatOut() { return seatOut; },
    get setTransportModeHere() { return setTransportModeHere; },
    get shipPermanentScenes() { return shipPermanentScenes; },
    get spellsByIndex() { return spellsByIndex; }, set spellsByIndex(v) { spellsByIndex = v; },
    get state() { return state; },
    get topicTree() { return topicTree; },
    get townTalk() { return townTalk; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get tvBandSeen() { return tvBandSeen; }, set tvBandSeen(v) { tvBandSeen = v; },
    get tvDng() { return tvDng; }, set tvDng(v) { tvDng = v; },
    get tvDngModels() { return tvDngModels; }, set tvDngModels(v) { tvDngModels = v; },
    get tvFar() { return tvFar; }, set tvFar(v) { tvFar = v; },
    get tvFind() { return tvFind; }, set tvFind(v) { tvFind = v; },
    get tvPlates() { return tvPlates; }, set tvPlates(v) { tvPlates = v; },
    get tvRaid() { return tvRaid; },
    get tvSea() { return tvSea; },
    get upkeep() { return upkeep; },
    get wagonRiders() { return wagonRiders; },
    get walkMode() { return walkMode; },
    get wardenShows() { return wardenShows; },
    get weaponRig() { return weaponRig; },
    get wildBands() { return wildBands; },
    get wodOnLoad() { return wodOnLoad; },
  });
  let bootSnapRead;
  if (realmBoot) { bootSnapRead = realmBoot.snap; realmBoot.snap = null; }
  if (realmBoot && params.has('restore')) { placeRestored(bootSnapRead); params.delete('restore'); publishBootParams(params); }
  // The realm steps below (reclaim, amnesty, leveling, fold) edit the one parsed save before it is restored.
  const realmGiven = realmBoot?.origin ? reclaimFromDevice(bootSnapRead, realmBoot.origin) : null;
  const testRoomOffline = testRoomOnlineRefused(params, { snap: bootSnap });
  if (testRoomOffline) { params.delete('online'); publishBootParams(params); }
  if (testRoomOffline && realmSession) { setRealmNotice(globalThis.sessionStorage, realmRefusalText('test-room')); exitToTitleMenu(); return; }
  // The amnesty and the account fold run before the join settles a loan.
  const loansForgiven = realmBoot ? forgiveLoans(bootSnapRead) : null;
  const releveled = realmBoot && bootSnapRead ? crossLeveling(bootSnapRead) : false;
  const empireFolded = realmBoot ? foldEmpireAccounts(bootSnapRead) : null;
  if (refuseOnlinePowerFlags(params).length) publishBootParams(params);
  if (params.has('editor') && !params.has('online')) params.set('nofoes', '1');
  const regionName = params.get('region') || 'Daggerfall';
  const locationName = params.get('loc') || 'Daggerfall';
  // Online, the shared clock is installed before the first read of world minutes or the season.
  let _sharedOffsetMs = 0;
  if (params.has('online')) { setSharedClock(() => sharedClassicMinutes(Date.now() + _sharedOffsetMs), (m) => wallMsForClassicMinutes(m) - _sharedOffsetMs, { sky: () => skyClassicMinutes(Date.now() + _sharedOffsetMs), skyWall: (m) => wallMsForSkyMinutes(m) - _sharedOffsetMs }); setSharedWeather(true); }
  let _sharedClockHeard = false;
  // Sigil play is set before any list is minted, since a pile rolls at a dungeon's build.
  setSigilOnline(params.has('online'));
  setFirmamentOnline(params.has('online'));
  setSetsWearer(() => playerEntity);
  setHudSetChips((e) => [...setHudChips(e), ...lootHudChips(e), ...martialHudChips(e)]);
  let _techKey = null, _techKeyStore = null, _techKeyRev = -1, _techKeyPad = null;
  const techniqueKeyWord = () => {
    const b = bindings(), rev = b?.rev ?? 0, pad = controllerLook() ? (padFamily() ?? 'xbox') : null;
    if (_techKey === null || _techKeyStore !== b || _techKeyRev !== rev || _techKeyPad !== pad) { _techKeyStore = b; _techKeyRev = rev; _techKeyPad = pad; _techKey = actionKeyWord(TECHNIQUE_ACTION, { bindings: b, controller: pad !== null, family: pad ?? 'xbox' }); }
    return _techKey;
  };
  setHudTechniqueChips((e) => techniqueHudChips(e, (modes?.liveArm?.()?.rig ?? weaponRig)?.playerWeapon, techniqueKeyWord));
  setSetPowersVoice({ sound: (name) => {
    if (name === 'unbroken') audio.playOneShot(SOUND.Parry6, 1);
    else if (name === 'wrath') audio.playOneShotId(SPELL_CAST_SOUND[0], 1);
    else if (name === 'eventide') audio.playOneShotId(SPELL_CAST_SOUND[4], 1);
    else if (name === 'mark') audio.playOneShot(SOUND.DrawWeapon, 1);
    else if (name === 'ward') audio.playOneShot(SOUND.EquipMaceOrHammer, 1);
    else if (name === 'shed') audio.playOneShot(SOUND.SplashLarge, 1);
    else if (name === 'gear') audio.playOneShot(SD_HALL_SOUNDS.clunk, 1);
    else if (name === 'hour') audio.playOneShot(SD_HALL_SOUNDS.toll, 1);
    else if (name === 'reprieve') audio.playOneShotId(SPELL_CAST_SOUND[4], 1);
    else if (name === 'harvest') audio.playOneShotId(SPELL_CAST_SOUND[2], 1);
    else if (name === 'veil') audio.playOneShotId(SPELL_CAST_SOUND[4], 1);
  } });
  const seasonPin = seasonOverride(params);
  let season = seasonPin ?? climateSeasonFromMinutes(skyMinutes());
  const _reskin = createSeasonReskin();
  let _fourSeason = seasonValue(dateFromClassicMinutes(skyMinutes()));
  let seasonsActive = false;
  let seasonsReady = Promise.resolve(false);
  const seasons = modSetting('seasons-iliac-bay', 'Enabled') ? new SeasonHelper({
    currentSeason: () => seasonValue(dateFromClassicMinutes(_seasonStraightening ? _seasonDay * MINUTES_PER_DAY : skyMinutes())),
    recordCount: async (archive) => (await getTexture(archive)).recordCount,
    load: (prefix) => loadSeasonsTextures(prefix),
    refresh: () => _reskin.markStale(seasons, built),
    warn: (m) => console.warn(m),
  }) : null;

  audio.ensure(fetchBytes);
  if (bootLoadPick) prebuildArmsForSave(bootSnap);
  const homesApi = params.has('online') ? accountHomes({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;
  const bootHomeLayoutsAsk = homesApi ? homesApi.layouts().catch(() => null) : null;
  status('loading data');
  const [palBytes, blocksBytes, archBytes, mapsBytes, climateBytes, politicBytes, woodsBytes] = await bootReads().core;
  const palette = new DFPalette();
  palette.load(palBytes, 'ART_PAL.COL');
  const blocks = new BlocksFile();
  blocks.load(blocksBytes);
  bindWorldDataBlocks(blocks);
  // The mods' world data loads before the first region or block loads.
  await loadModWorldData();
  const arch = new Arch3dFile();
  arch.load(archBytes);
  const maps = gameMaps(new MapsFile());
  maps.load(mapsBytes, climateBytes, politicBytes);
  let _questRegionPin = null;
  let woods = new WoodsFile();
  if (!woods.load(woodsBytes)) throw new Error('WOODS.WLD failed to load');
  const mapDict = buildMapDict(maps);
  const questPlacePixel = placePixelMemo();
  const dilated = dilateCoastalClimate(maps, 2);
  const smoothedLocations = smoothLocationNeighbourhood(mapDict, woods);
  // The worker builds its own reader from the raw bytes, so the smoothed heights are written back into them first.
  woods.syncHeightMapBytes();
  console.log(`[terrain] ${dilated} coastal ocean pixel(s) dilated, ${smoothedLocations} location neighbourhood(s) smoothed`);
  const tamrielLand = tamrielLandOn();
  if (tamrielLand) {
    woods = groundWoods(woods);
    maps.getClimateIndex = groundClimateIndex(maps.getClimateIndex.bind(maps));
  }
  StreamingWorldState.frame = tamrielLand ? tamrielFrameInBay() : null;
  const etherSea = etherSeaOn();
  const etherOut = etherCrossOutOn();
  // Declared with the switch above, before any frame reads it.
  let _etherCrossing = false;
  if (etherSea) {
    woods = etherWoods(woods);
    maps.getClimateIndex = etherClimateIndex(maps.getClimateIndex.bind(maps));
    maps.getPoliticIndex = etherPoliticIndex(maps.getPoliticIndex.bind(maps), ETHER_REGION);
  }
  StreamingWorldState.frames = etherSea ? [etherFrame()] : [];
  const terrainGen = new TerrainGenClient({ woods, woodsBytes });
  const logRoads = (st) => {
    console.log(`[roads] ${st.roadNodes} towns, ${st.roadEdges} roads, ${st.trackEdges} tracks, ${st.unrouted} unrouted, ${st.ms}ms`);
    for (const [a, b] of st.unroutedPairs ?? []) {
      const nm = (l) => `${l.name ?? '?'} (${l.x},${l.y}) ${maps.getRegionName(l.region)}`;
      console.warn(`[roads] no route: ${nm(a)} -> ${nm(b)}`);
    }
  };
  const roadSwitches = { smooth: modSetting('roads-hazelnut', 'SmoothRoads'), water: modSetting('roads-hazelnut', 'RiversAndStreams') };
  const basicRoadsOn = modSetting('roads-hazelnut', 'Enabled');
  const roadSweep = createRoadSweep({
    dropRoadedSpawns: () => _dropRoadedSpawns(), built: () => built, state: () => state, walkMode: () => walkMode, playerSpawned: () => playerSpawned,
    holdSeason: (key) => { _seasonHoldKey = key; }, destroyPixel, queue: () => queue, basicRoadsOn, terrainGen, maps, logRoads, roadSwitches, params,
  });
  const wod = wodOn() ? openWodWorld({ online: params.has('online') }) : null;
  const forests = realForestsOn();
  const landform = landformsOn();
  let _landformSites = null, _landformClimates = null;
  const landformsHere = () => (landform ? createLandforms({ woods, roads: terrainGen.roads(), sites: _landformSites, climates: _landformClimates }) : null);
  const verges = roadVergesOn();
  const ecotones = climateBlendOn();
  const climates3x3 = (px, py, own) => {
    const out = new Array(9);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = px + dx, y = py - dz;
        out[(dz + 1) * 3 + dx + 1] = (dx === 0 && dz === 0) || x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? own : getWorldClimateSettings(maps.getClimateIndex(x, y));
      }
    }
    return out;
  };
  const natureHalfWidths = new Map();
  const halfWidthsOf = async (archive) => {
    let hw = natureHalfWidths.get(archive);
    if (!hw) {
      const t = await getTexture(archive);
      hw = Float64Array.from({ length: t.recordCount }, (_, r) => classicBillboardSize(t, r).w / 2);
      natureHalfWidths.set(archive, hw);
    }
    return hw;
  };
  const {
    _DOWN, _wodFill, _wodLate, _wodLitCount, _wodSelect, _wodSetLights, _wodT, adoptWodCarry, carryWodSite,
    hitDistance, standWodPile, sweepWodLate, tickCityGates, tickWodSpawners, wodArrivalOf, wodForgetPeer,
    wodForgetPeerSites, wodOnLoad, wodOpened, wodPathsPoint, wodPeerHeldAgo, wodPeerSites, wodSprang, wodSprungList,
    wodUnsprang,
  } = createWodSites({
    destroyPixel, renderer, terrainGen, wod,
    get CITY_LIGHT_COLOR_F32() { return CITY_LIGHT_COLOR_F32; },
    get _lightT() { return _lightT; },
    get _litRanges() { return _litRanges; }, set _litRanges(v) { _litRanges = v; },
    get _loading() { return _loading; },
    get _partyArrivalPending() { return _partyArrivalPending; },
    get _recalling() { return _recalling; },
    get _sceneLights() { return _sceneLights; },
    get _seasonHoldKey() { return _seasonHoldKey; }, set _seasonHoldKey(v) { _seasonHoldKey = v; },
    get _seasonStraightening() { return _seasonStraightening; },
    get _wodArrival() { return _wodArrival; },
    get _wodInside() { return _wodInside; },
    get _wodPeerHeard() { return _wodPeerHeard; },
    get _wodPeerSprung() { return _wodPeerSprung; },
    get _wodSprung() { return _wodSprung; },
    get _wodSprungChanged() { return _wodSprungChanged; }, set _wodSprungChanged(v) { _wodSprungChanged = v; },
    get archAabb() { return archAabb; },
    get built() { return built; },
    get cam() { return cam; },
    get collider() { return collider; },
    get droppedLoot() { return droppedLoot; },
    get exteriorFoes() { return exteriorFoes; },
    get getTexture() { return getTexture; },
    get inFlight() { return inFlight; },
    get online() { return online; },
    get pipeline() { return pipeline; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; },
    get queue() { return queue; },
    get seatEdicts() { return seatEdicts; },
    get state() { return state; },
    get walkMode() { return walkMode; },
    get wodCarry() { return wodCarry; },
  });
  if (wod) wod.onLate = (region, keys) => { for (const k of keys) _wodLate.add(k); };
  const _sdLate = new Set();
  let _gateClearNow = () => null;
  const gateClearSweep = createGateClearSweep();
  const lightingOn = syncLightingLane(renderer);
  const farRing = (isEnhanced() && !ringDisabled()) ? new FarRingRenderer(renderer.gl, { renderer }) : null;
  const _ringOrigin = [0, 0, 0];

  status('indexing locations');
  const locationIndex = new Map();
  let bountyFarms = null;
  let quays = null;
  let lefay = null;
  let poiHost = null;
  let poiFeed = null;
  let poiEditor = null;
  let poiTest = null;
  let poiEditorLeave = null;
  let merchantYards = null;
  let portHost = null;
  let witches = null;
  let wardenShows = null, wagonWarden = null;
  const _bountyFarmLocs = [];
  const _bountyDungeonPixels = new Map();
  const _bountyGraveyardPixels = new Set();
  const _dungeonRegionPixels = new Map();
  const _bountyLocPixels = new Set();
  let _locIndexGen = 0;
  const _hubRows = [];
  const _bandPlacePixels = new Set();
  const _layoutKeyPixel = new Map();
  const _layoutKeyOfMapId = new Map();
  const _townOfMapId = new Map();
  for (let r = 0; r < maps.regionCount; r++) {
    const region = maps.getRegion(r);
    if (!region) continue;
    const baseCount = maps.baseLocationCount(r);
    for (let l = 0; l < region.locationCount; l++) {
      const loc = maps.getLocation(r, l);
      if (!loc || !loc.exterior || !loc.exterior.exteriorData) continue;
      const p = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude);
      locationIndex.set(`${p.x},${p.y}`, loc);
      if (l < baseCount) { _hubRows.push(loc); _bandPlacePixels.add(`${p.x},${p.y}`); }
      _layoutKeyPixel.set(makeLocationKey(r, l), `${p.x},${p.y}`);
      _layoutKeyOfMapId.set(loc.mapTableData.mapId >>> 0, makeLocationKey(r, l));
      _townOfMapId.set(loc.mapTableData.mapId >>> 0, { name: String(loc.name ?? ''), px: p.x, py: p.y, region: r, type: loc.mapTableData.locationType, location: l });
      if (l < baseCount) {
        _bountyLocPixels.add(`${p.x},${p.y}`);
        const lt = loc.mapTableData?.locationType;
        if (lt === LOCATION_TYPES.HomeFarms) _bountyFarmLocs.push({ px: p.x, py: p.y, loc });
        if (loc.hasDungeon && lt !== LOCATION_TYPES.TownCity && lt !== LOCATION_TYPES.TownHamlet && lt !== LOCATION_TYPES.TownVillage) {
          _bountyDungeonPixels.set(`${p.x},${p.y}`, String(loc.name ?? ''));
          _dungeonRegionPixels.set(`${p.x},${p.y}`, r);
          if (lt === LOCATION_TYPES.Graveyard || /graveyard|cemetery/i.test(String(loc.name ?? ''))) _bountyGraveyardPixels.add(`${p.x},${p.y}`);
        }
      }
    }
  }
  const classicRow = (row) => (maps.locationReplaced(row.regionIndex, row.locationIndex) ? maps.readClassicLocation(row.regionIndex, row.locationIndex) : row);
  let _classicRows = landform || params.has('online') ? _hubRows.map(classicRow).filter(Boolean) : null;
  if (landform) {
    _landformSites = landformSites(_classicRows.map((loc) => { const p = longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude); return { px: p.x, py: p.y, loc }; }));
    // Built after the boot's coastal dilation above, since the landform climates read the dilated climate index.
    _landformClimates = landformClimates((x, y) => maps.getClimateIndex(x, y));
    terrainGen.setLandformTables({ sites: _landformSites, climates: _landformClimates });
  }
  configureLayoutPins({
    locationKeyOfMapId: (mapId) => _layoutKeyOfMapId.get(Number(mapId) >>> 0) ?? null,
    locationKeyOfPixel: (x, y) => { const loc = locationIndex.get(`${x},${y}`); return loc && !loc.spawned ? makeLocationKey(loc.regionIndex, loc.locationIndex ?? 0) : null; },
    gridOf: (key) => locationIndex.get(_layoutKeyPixel.get(key))?.exterior?.exteriorData?.blockNames ?? null,
    locationTypeOf: (key) => locationIndex.get(_layoutKeyPixel.get(key))?.mapTableData?.locationType ?? null,
    locationKeyOfTown: (regionIndex, name) => { const l = maps.getRegion(regionIndex)?.mapNameLookup?.get(name); return l == null ? null : makeLocationKey(regionIndex, l); },
  });
  // These rows come from the game's own locations, read in their original form, so every client derives the same
  // ones.
  const _sdCityRows = params.has('online') ? _classicRows.filter((loc) => !!hubClaim(loc, maps.getRegionName(loc.regionIndex))) : [];
  const _sdTemplateRows = params.has('online') ? sdTemplates(_classicRows, isMainStoryDungeon) : [];
  const _etherTemplates = etherSea ? etherTemplates(_classicRows ?? _hubRows.map(classicRow).filter(Boolean), isMainStoryDungeon) : null;
  _classicRows = null;
  const regionHubs = pickRegionHubs(_hubRows, { regionNameOf: (r) => maps.getRegionName(r) });
  const townSeats = deriveTownSeats(_hubRows, { regionNameOf: (r) => maps.getRegionName(r), isHub: (k) => regionHubs.byMapId.has(k) });
  setSeatTitlePlaces((key) => seatAtMapId(townSeats, key));
  const boardSplitOf = (p) => (p._boardSplit ??= (() => {
    const all = p.boards ?? [];
    const split = questBoardIndices(all.filter((b) => !b.extra));
    all.forEach((b, i) => { if (b.extra) split.add(i); });
    return split;
  })());
  const {
    applyLayoutPins, askHomeLayoutsAgain, hearHomeLayouts, legacyOnlineHomesRead, lookOfHome, onlineHomes,
    previewHomeLook, refreshHomeLooks, takeHomeLayouts,
  } = createHomesWorld({
    _layoutKeyOfMapId, _layoutKeyPixel, _reskin, _townOfMapId, destroyPixel, homesApi, homesLearned, locationIndex,
    maps, moveArenaDeed, moveArenaHomesOnline, realmSession,
    get _heardAskedAt() { return _heardAskedAt; }, set _heardAskedAt(v) { _heardAskedAt = v; },
    get _hearing() { return _hearing; }, set _hearing(v) { _hearing = v; },
    get _homeLayoutsApplied() { return _homeLayoutsApplied; }, set _homeLayoutsApplied(v) { _homeLayoutsApplied = v; },
    get _homeLookV() { return _homeLookV; }, set _homeLookV(v) { _homeLookV = v; },
    get _legacyOnlineHomes() { return _legacyOnlineHomes; }, set _legacyOnlineHomes(v) { _legacyOnlineHomes = v; },
    get _locIndexGen() { return _locIndexGen; }, set _locIndexGen(v) { _locIndexGen = v; },
    get _lookPreview() { return _lookPreview; },
    get _lookPreviewGen() { return _lookPreviewGen; }, set _lookPreviewGen(v) { _lookPreviewGen = v; },
    get _serverLayoutRecords() { return _serverLayoutRecords; }, set _serverLayoutRecords(v) { _serverLayoutRecords = v; },
    get built() { return built; },
    get homeLayoutsOnline() { return homeLayoutsOnline; },
    get homesBoot() { return homesBoot; },
    get modes() { return modes; },
    get pipeline() { return pipeline; },
    get questBridge() { return questBridge; },
    get queue() { return queue; },
    get townTalk() { return townTalk; },
  });
  let _legacyOnlineHomes = null;
  const homeLayoutsOnline = !!homesApi;
  let _serverLayoutRecords = null;
  let _homeLayoutsApplied = false;
  let _homeLayoutsAsk = bootHomeLayoutsAsk;
  let _arenaHomesAsked = false;
  const homesBoot = createHomesBoot({
    homesApi, onlineHomes, realm: realmSession, giveOwn: arenaGiveOwn, player: () => playerEntity,
    loaded: () => playerSpawned && _bootLoaded && !_loading, stands: () => !!modes,
    say: (line) => townTalk.say(line),
  });
  // Declared above the boot's first landing: moveArenaHomesOnline reads playerSpawned when the homes' towns land.
  let playerSpawned = false, _bootLoaded = false;
  let _homeLookV = -1;
  let _lookPreviewGen = 0;
  /** @type {Map<string, any>} */
  const _lookPreview = new Map();
  const marksBook = params.has('online')
    ? createMarksBook({ door: accountMarks({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }), store: { get: (k) => _spoilsStore.get(k), set: (k, v) => _spoilsStore.set(k, v) }, character: () => characterIdOf(playerEntity),
      nowMs: () => Date.now() + _sharedOffsetMs })
    : null;
  const noticeBook = params.has('online')
    ? createNoticeBook({ door: accountBoard({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }), storage: appStorage() })
    : null;
  const seatPixels = new Set(townSeats.list.map((s) => `${s.pixel[0]},${s.pixel[1]}`));
  const _seatDoor = params.has('online') ? accountSeats({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;
  const seatBook = _seatDoor
    ? createTownSeatBook({
      door: _seatDoor, storage: appStorage(), me: _seatDoor.me, character: () => characterIdOf(playerEntity),
      isSeatPixel: (x, y) => seatPixels.has(`${x},${y}`),
      relayNowS: () => (_sharedClockHeard ? Math.floor((Date.now() + _sharedOffsetMs) / 1000) : null),
      onRed: (line) => (redChat ? redChat(line) : false),
      turnMs: dayTurnMs(),
    })
    : null;
  const hallDoor = params.has('online') ? accountRoll({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;
  const hallBook = hallDoor ? createHallBook({ door: hallDoor, storage: appStorage(), turnMs: dayTurnMs() }) : null;
  const chapterSheet = hallDoor ? createChapterSheet({ door: hallDoor }) : null;
  let redChat = null;
  let siegeSession = null;
  let siegeNpcs = null;
  let siegeClaims = null, royalClaims = null, siegeHud = null;
  let siegeHerald = null;
  const siegeFieldsByTown = new Map();
  let royalSession = null;
  const {
    atSeat, battleFoeBodies, battleNowMs, battleSpellRefusal, inSiegeRoom, leaveBattle, royalEnter, seatArmsOf,
    seatEdicts, seatHere, siegeEnter, siegeHealOut, siegeMeleeHit, siegeSpellMarks, siegeSpellOut, siegeStrikeOut,
    spectatingHere, spectatorFrame, townEcon,
  } = createSiegeWorld({
    _townOfMapId, chapterSheet, laneNet, locationIndex, mapDict, maps, playerTravelPixel, seatBook, siegeFieldsByTown,
    townSeats,
    get NO_BODIES() { return NO_BODIES; },
    get _lanesReady() { return _lanesReady; },
    get _livingTripMemo() { return _livingTripMemo; },
    get _musicLoc() { return _musicLoc; },
    get _sharedClockHeard() { return _sharedClockHeard; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _watchedFrom() { return _watchedFrom; }, set _watchedFrom(v) { _watchedFrom = v; },
    get built() { return built; },
    get campToScene() { return campToScene; },
    get campToWire() { return campToWire; },
    get collider() { return collider; },
    get duelBodyIn() { return duelBodyIn; },
    get guildBook() { return guildBook; },
    get modes() { return modes; },
    get online() { return online; },
    get peerName() { return peerName; },
    get peersNear() { return peersNear; },
    get player() { return player; },
    get royalSession() { return royalSession; },
    get siegeSession() { return siegeSession; },
    get townTalk() { return townTalk; },
    get weaponRig() { return weaponRig; },
    get wildMeleeHit() { return wildMeleeHit; },
    get wildSpellMarks() { return wildSpellMarks; },
    get wildSpellOut() { return wildSpellOut; },
    get wildStrikeOut() { return wildStrikeOut; },
  });
  const {
    _lodesSensed, cardStakes, carryHands, craftStation, firmBook, gambitClaims, gambitDoor, hallOfRecordsRead,
    iliacClaims, iliacDoor, marketBook, marketDrop, marketMint, marketPutBack, nodeMarksAt, noticeCountPoints,
    noticeTownHere, noticeTownOf, openGuildBoard, openNoticeBoard, profBook, profChoose, profClickPress,
    profHoverOver, profMint, profMintCraft, professionMarks, realmWallet, showNoticeWindow, toldBalance, writBook,
  } = createMarketWorld({
    _questRegionIndex, boardSplitOf, hallDoor, locationIndex, maps, marksBook, noticeBook, params, playerTravelPixel,
    realmSession, royalEnter, seatArmsOf, seatBook, seatHere, siegeEnter, townSeats, workbenchHere,
    get _letterPending() { return _letterPending; }, set _letterPending(v) { _letterPending = v; },
    get _mode() { return _mode; },
    get _pieceItems() { return _pieceItems; },
    get _pieceNames() { return _pieceNames; },
    get _sharedClockHeard() { return _sharedClockHeard; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _spoilsStore() { return _spoilsStore; },
    get built() { return built; },
    get chatNotice() { return chatNotice; },
    get cookFireHere() { return cookFireHere; },
    get craftWrits() { return craftWrits; },
    get csaIsPortTown() { return csaIsPortTown; },
    get duelCan() { return duelCan; },
    get duelChallenge() { return duelChallenge; },
    get duelNear() { return duelNear; },
    get enchantFeet() { return enchantFeet; },
    get exteriorFoes() { return exteriorFoes; },
    get gamePaused() { return gamePaused; },
    get gateOmen() { return gateOmen; },
    get gatherHost() { return gatherHost; },
    get hallsHere() { return hallsHere; },
    get mail() { return mail; },
    get marketGoods() { return marketGoods; },
    get marketHubs() { return marketHubs; },
    get modes() { return modes; },
    get motherlodeBook() { return motherlodeBook; },
    get online() { return online; },
    get onlineCheckpoint() { return onlineCheckpoint; },
    get onlineCheckpointLanded() { return onlineCheckpointLanded; },
    get pieceKept() { return pieceKept; },
    get renownAdopt() { return renownAdopt; },
    get renownRose() { return renownRose; },
    get renownSaid() { return renownSaid; },
    get renownXpAdopt() { return renownXpAdopt; },
    get rollTracker() { return rollTracker; },
    get saveSoon() { return saveSoon; },
    get sdHost() { return sdHost; },
    get seaPixel() { return seaPixel; },
    get socialPanel() { return socialPanel; },
    get state() { return state; },
    get townTalk() { return townTalk; },
    get vendorBoardHost() { return vendorBoardHost; },
  });
  // Assigned through a setter far below, so closures above it read `gatherHost?.` and see null until then.
  let gatherHost = null;
  const motherlodeDoor = profBook ? accountProf({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;
  const motherlodeBook = motherlodeDoor ? createMotherlodeBook({
    door: motherlodeDoor, character: () => characterIdOf(playerEntity), me: () => motherlodeDoor.account(),
    nowS: () => Math.floor((Date.now() + _sharedOffsetMs) / 1000),
    say: (text) => chatNotice(text), regionName: (r) => REGION_NAMES[r] ?? 'the Iliac Bay', oreName: (m) => materialLabel(m).replace(/ Ore$/, ''),
    onChange: (l) => gatherHost?.restandAt(l.x, l.y),
  }) : null;
  let huntBodies = () => [];
  const saveSoon = createSaveSoon();
  carryHands.embers = emberHands(playerEntity, saveSoon.changed);
  const BAG_DEPOSIT_KEPT_TEXT = BAG_PAGE_WORDS.kept;
  const _pieceNames = new Map();
  const _pieceItems = new Map();
  const pieceKept = (pv) => !!marketBook?.holdsPiece(pv) || !!writBook?.holdsPiece(pv); const marketGoods = createMarketGoods(playerEntity, { kept: (pv) => pieceKept(pv), say: (t) => townTalk.say(t) });
  const marketHubs = Object.fromEntries([...(regionHubs?.byRegion?.values?.() ?? [])].map((h) => [h.regionIndex, [h.pixel.x, h.pixel.y]]));
  const homeDecor = params.has('online') ? accountDecor({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;

  const _spawnSalt = WORLD_SALT;
  const _announcedSpawnPixels = new Set();
  const _spawnLedger = createSpawnLedger();
  // Returns NaN until `playerTicker`, declared far below, exists and this is reassigned.
  let _spawnClock = () => NaN;
  const {
    _dropRoadedSpawns, _insideSpawn, _liftLocationAt, _locationToBuild, _noteSpawnCleared, _owSay, _spawnCloneAt,
    _spawnGround, _spawnGuards, _spawnSeen, announceNearbySpawns, etherPlaceAt, etherPlaceClone, overworldLedgerFrame,
    overworldLedgerHeard, owSaySpent, tvLocationAt, tvSpawnGone,
  } = createOverworldSpawns({
    _announcedSpawnPixels, _etherTemplates, _spawnLedger, _spawnSalt, etherSea, locationIndex, maps, params,
    playerTravelPixel, terrainGen, tvSay,
    get _bandChase() { return _bandChase; },
    get _bandPeer() { return _bandPeer; },
    get _bandSpent() { return _bandSpent; },
    get _guardPool() { return _guardPool; },
    get _locIndexGen() { return _locIndexGen; }, set _locIndexGen(v) { _locIndexGen = v; },
    get _spawnClock() { return _spawnClock; },
    get bandNowMs() { return bandNowMs; },
    get built() { return built; },
    get cam() { return cam; },
    get cityGuards() { return cityGuards; },
    get modes() { return modes; },
    get online() { return online; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; },
    get raidNowMs() { return raidNowMs; },
    get spawnGroundPlace() { return spawnGroundPlace; },
    get state() { return state; },
    get tvDng() { return tvDng; },
    get tvRaid() { return tvRaid; },
    get tvSpawnAt() { return tvSpawnAt; },
    get walkMode() { return walkMode; },
    get wildHallStandOf() { return wildHallStandOf; },
    get woods() { return woods; },
  });
  let _wdunSkew = 0;
  const wdunDayNow = () => Math.floor((Date.now() + _wdunSkew) / WDUN_DAY_MS);
  const wildHallFree = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (_bountyLocPixels.has(`${x + dx},${y + dy}`)) return false;
    return maps.getClimateIndex(x, y) !== CLIMATES.Ocean && _spawnGround(x, y);
  };
  let _wdCache = null;
  const wildActiveOf = (mask) => {
    if (!mask) return null;
    const day = wdunDayNow();
    if (_wdCache?.day === day && _wdCache.mask === mask) return _wdCache.active;
    _wdCache = { day, mask, active: wildHallPicks(mask, wildHallFree, day) };
    return _wdCache.active;
  };
  let _wildHallTemplates = null;
  const _wildHallKeys = new Set();
  const wildHallStandOf = (mask, px, py) => {
    const hall = wildHallAt(wildActiveOf(mask), px, py);
    if (!hall) return null;
    const key = `${px},${py}`, day = wdunDayNow();
    const had = locationIndex.get(key);
    if (had?.wildHallDay === day) return had;
    _wildHallTemplates ??= spawnTemplates(locationIndex.values(), isMainStoryDungeon).filter(wildHallTemplateOk);
    const template = pickTemplate(_wildHallTemplates, WDUN_SALT, px, py);
    if (!template) return null;
    const regionIndex = maps.getRegionIndexAt(px, py);
    const loc = synthesizeDungeonLocation(template, { salt: WDUN_SALT, px, py, elite: true, where: {
      regionIndex, regionName: REGION_NAMES[regionIndex], politic: maps.getPoliticIndex(px, py), climate: getWorldClimateSettings(maps.getClimateIndex(px, py)),
    } });
    loc.wildHall = { ring: hall.ring, key };
    loc.wildHallDay = day;
    loc.name = `Elite ${template.name} (${px},${py})`;
    locationIndex.set(key, loc);
    _wildHallKeys.add(key);
    _locIndexGen += 1;
    return loc;
  };
  const spawnGroundPlace = createSpawnGroundPlace({
    maps,
    online: params.has('online'),
    etherSea,
    plateauDry: _spawnGround,
    terrainGen,
    cloneAt: _spawnCloneAt,
    spawnGone: tvSpawnGone,
  });
  const tvSpawnAt = spawnGroundPlace.spawnAt;

  let startLoc = null;
  const combatPreviewStart = params.get('test') === COMBAT_PREVIEW_PRESET && !params.has('load');
  if (combatPreviewStart) startLoc = [...locationIndex.values()].find(isPrivateersHold) ?? null;
  if (!startLoc && params.has('classic')) {
    const cell = `${getInt('Startup', 'StartCellX')},${getInt('Startup', 'StartCellY')}`;
    startLoc = locationIndex.get(cell) ?? null;
    if (!startLoc) console.warn(`[world] start cell ${cell} holds no location; falling back to ${regionName}/${locationName}`);
  }
  if (!startLoc && params.get('spawn') === 'random') {
    const towns = [...locationIndex.values()].filter((l) => [0, 1, 2].includes(l.mapTableData?.locationType));
    const pick = towns.length ? towns[Math.floor((Date.now() / 7919) % towns.length)] : null;
    if (pick) { startLoc = pick; console.info(`[world] random spawn: ${pick.regionName ?? pick.mapTableData?.regionName ?? '?'} / ${pick.name ?? '?'} (${params.get('season') ?? 'the calendar\u2019s season'})`); }
  }
  if (!startLoc) startLoc = maps.getLocationByName(regionName, locationName);
  if (!startLoc) throw new Error(`location not found: ${regionName}/${locationName}`);
  const startPixel = longitudeLatitudeToMapPixel(
    startLoc.mapTableData.longitude, startLoc.mapTableData.latitude);
  if (bootLoad({ locationIndex, toPixel: (mt) => longitudeLatitudeToMapPixel(mt.longitude, mt.latitude),
    online: params.has('online') && !realmNew, startCell: { x: getInt('Startup', 'StartCellX'), y: getInt('Startup', 'StartCellY') } }).place) setLoadingPlace(bootLoad().place);
  if (onlineHomes && realmBoot && bootSnapRead) {
    const at = bootSnapRead.locationKey === 'world' ? bootSnapRead.world?.pixel : null;
    const saved = at ? locationIndex.get(`${at.x},${at.y}`) : null;
    const as = typeof bootSnapRead.characterId === 'string' ? bootSnapRead.characterId : null;
    for (const loc of new Set(bootLoad().teleports ? [saved] : [startLoc, saved])) if (loc?.mapTableData) onlineHomes.ensure(loc.mapTableData.mapId, { character: as }).catch(() => {});
  }

  const CITY_LIGHT_COLOR_F32 = lanternColor(lightingOn, new Float32Array(CITY_LIGHT_COLOR));
  const sky = createSkyController(renderer.gl, params);
  const weatherOverride = WEATHER_TYPES.includes(params.get('weather'))
    ? params.get('weather') : null;
  if (weatherOverride) setWeather(weatherOverride);
  const weatherSeed = weatherRng(Number(params.get('wseed')) || 1);
  let weather = weatherOverride ?? currentWeather();
  const fogDistance = landViewRead();
  const weatherFogRow = (w) => (sky.dynamic ? fogForWeather(w, sky.fogSettings) : scaleFogForDistance(fogForWeather(w), fogDistance));
  let weatherFog = weatherFogRow(weather);
  let weatherSkyOffset = skyOffsetForWeather(weather, weatherSeed);
  let weatherSun = weatherSunlightScale(weather, season === SEASON.Winter);
  let precipMode = precipitationForWeather(weather);
  const precipOpts = { enhanced: sky.enhanced, countCap: Number(params.get('rain')) || null };
  if (sky.pixelSnow) precipOpts.pixelSnow = sky.pixelSnow;
  let precip = precipMode ? new PrecipitationRenderer(renderer.gl, precipOpts) : null;
  const {
    _gateStormC, _snowPixels, applyWeather, atmosphere, fieldCellsHere, fieldXZ, floorRecords, gateSkyTranslate,
    grassDensity, grassNormalScratch, grassRecords, groundDrawnMeans, groundMeanColour, groundPuddles, hazeGl,
    heatHaze, labGrass, refreshSeason, sand, shownWeather, snowBodies, snowNpcs, snowOutside, snowPlayer, snowfall,
    stirRipples, sunbabyGround, tickSeason, weatherTerms, windAudio, windfall, wisps, wxEye32,
  } = createWorldWeather({
    _reskin, blocks, destroyPixel, locationIndex, maps, params, precipOpts, renderer, seasonPin, seasons, sky,
    terrainGen, weatherFogRow, weatherSeed,
    get _fourSeason() { return _fourSeason; }, set _fourSeason(v) { _fourSeason = v; },
    get _livePersons() { return _livePersons; },
    get _onWeatherChange() { return _onWeatherChange; },
    get _planes() { return _planes; },
    get _rippleOnWater() { return _rippleOnWater; },
    get _seasonDay() { return _seasonDay; }, set _seasonDay(v) { _seasonDay = v; },
    get _seasonHoldKey() { return _seasonHoldKey; }, set _seasonHoldKey(v) { _seasonHoldKey = v; },
    get _seasonStraightening() { return _seasonStraightening; },
    get building() { return building; }, set building(v) { building = v; },
    get built() { return built; },
    get cam() { return cam; },
    get cityGuards() { return cityGuards; },
    get csaRuntime() { return csaRuntime; },
    get deepWaters() { return deepWaters; },
    get exteriorFoes() { return exteriorFoes; },
    get heightAt() { return heightAt; },
    get lightning() { return lightning; }, set lightning(v) { lightning = v; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; },
    get precip() { return precip; }, set precip(v) { precip = v; },
    get precipMode() { return precipMode; }, set precipMode(v) { precipMode = v; },
    get queue() { return queue; },
    get ripples() { return ripples; },
    get season() { return season; }, set season(v) { season = v; },
    get seasonsActive() { return seasonsActive; },
    get seenSystem() { return seenSystem; }, set seenSystem(v) { seenSystem = v; },
    get snowCover() { return snowCover; },
    get state() { return state; },
    get sunbaby() { return sunbaby; },
    get tileSide() { return tileSide; },
    get walkMode() { return walkMode; },
    get weather() { return weather; }, set weather(v) { weather = v; },
    get weatherFog() { return weatherFog; }, set weatherFog(v) { weatherFog = v; },
    get weatherSkyOffset() { return weatherSkyOffset; }, set weatherSkyOffset(v) { weatherSkyOffset = v; },
    get weatherSun() { return weatherSun; }, set weatherSun(v) { weatherSun = v; },
  });
  let labGrassField = null;
  if (labGrass) discSlotCount(LAB_GRASS.span);
  let gustPhase = 0, gustWind = [0, 0];
  let hccGroundMoved = null;
  let rideGround = null;
  const waterOn = waterSwitchOn();
  renderer.waterBed = waterOn;
  renderer.waterSimple = getPref('waterQuality') === 'simple';
  const ripples = waterOn && !renderer.waterSimple ? createRippleStir(createRipples()) : null;
  let _rippleOnWater = false;
  const distantStorms = createDistantStorms();
  const stormLights = createStormLights();
  const boltsGl = sky.enhanced ? new LightningBoltsRenderer(renderer.gl) : null;
  const duelWall = (() => { try { return new DuelWallRenderer(renderer.gl); } catch (e) { console.warn('[duel] the ring wall could not be built', e); return null; } })();
  const bannerPass = (() => {
    try {
      return new BannerRenderer(renderer.gl, {
        paint: (h) => { const c = document.createElement('canvas'); c.width = BANNER_TEX_W; c.height = BANNER_TEX_W * 3; const g = c.getContext('2d'); if (!g) return null; drawBanner(g, h, BANNER_TEX_W); return c; },
      });
    } catch (e) { console.warn('[guild] the banners could not be built', e); return null; }
  })();
  const shipFlagPass = (() => {
    try {
      return new ShipFlagRenderer(renderer.gl, {
        paint: (f) => { const c = document.createElement('canvas'); c.width = FLAG_TEX_W; c.height = Math.round((FLAG_TEX_W * 2) / 3); const g = c.getContext('2d'); return g && drawFlag(g, f, FLAG_TEX_W) ? c : null; },
      });
    } catch (e) { console.warn('[sea] the ship flags could not be built', e); return null; }
  })();
  const rainCurtains = isEnhanced() ? (() => { try { return new RainCurtainsRenderer(renderer.gl); } catch (e) { console.warn('[tv] the curtains could not be built', e); return null; } })() : null;
  let boltFrame = { bolts: [], flash: null };
  const dread = createDread();
  const sunbaby = createSunbaby();
  let seenSystem = weatherSystemStamp(); const weatherStale = () => shownWeather() !== weather || weatherSystemStamp() !== seenSystem;
  const sunbabyRain = createSunbabyRain();
  const dreadStorm = createDreadStorm();
  const gateStorm = createDreadStorm(GATE_STORM_RING);
  let seenArrival = 0;
  let lightning = weather === 'thunder'
    ? new LightningPlayer(Number(params.get('wseed')) || 1) : null;
  const weatherFront = createWeatherFront({ seed: Number(params.get('wseed')) || 7 });
  const FALL_LIGHT = Object.freeze({ sun: weatherSunlightScale('overcast', false), dim: LAB_DIM.overcast });
  let wxNow = weatherTerms();
  let wxFrom = wxNow;
  let seenJump = weatherJumpStamp();
  let seenCrossing = weatherCrossingStamp();
  const climateAt = (px, py) => maps.getClimateIndex(px, py); setAirGround(lawAirGround({ woods, maps, landforms: landform, climates: () => _landformClimates }));
  const mapGroundHere = mapGround(climateAt);
  let _onWeatherChange = null;
  {
    const bootTod = parseTimeOfDay(params.get('tod'));
    if (bootTod != null && !sharedClockOn()) setWorldMinutes(Math.floor(worldMinutes() / 1440) * 1440 + bootTod);
  }
  const timeScaleMult = params.has('timescale') && !sharedClockOn() ? Number(params.get('timescale')) / 12 : 1;
  const minuteNow = () => skyMinutes() % 1440;
  let livingRelations = characterRelations(null, ownMinutes, params.has('online'));
  const LEGACY_REMAINS_NEAR = 60 * 40;
  let legacyFirstSave = null;
  let legacyHost = null;
  let _legacyMade = () => {};
  const {
    _respawnAtSite, cancelRestArm, closeDeathScreen, legacyAtPlace, legacyAtRest, legacyBoot, legacyCarried,
    legacyDateText, legacyDeathReset, legacyHere, legacyInheritHouse, legacyMeetKin, legacyOpenRemains,
    legacyPassMantle, legacyReady, legacyRealmBirth, legacyRemainsFeet, legacySaid, legacyStep, legacyTopicRows,
    legacyUnionsRead, respawnOnlinePlayer, resurrectInPlace, transferToCemeteryArm,
  } = createLegacyWorld({
    _questRegionIndex, _teleportToPixel, _townOfMapId, applyWeather, climateAt, egLandAt, etherSea, fieldXZ, homesApi,
    landBeforeGate, LEGACY_REMAINS_NEAR, legacyOnlineHomesRead, legacyRealmLine, locationIndex, maps,
    ohTeleportToWorld, playerTravelPixel, realmCreateLegacy, realmFirstSave, realmIoNow, realmLost, realmSession,
    renderer, shownWeather, weatherOverride, worldMoveBusy,
    get _bootLoaded() { return _bootLoaded; },
    get _deadMark() { return _deadMark; }, set _deadMark(v) { _deadMark = v; },
    get _deathWasOnline() { return _deathWasOnline; }, set _deathWasOnline(v) { _deathWasOnline = v; },
    get _lastEncMinutes() { return _lastEncMinutes; }, set _lastEncMinutes(v) { _lastEncMinutes = v; },
    get _legacyInheriting() { return _legacyInheriting; },
    get _legacyMade() { return _legacyMade; }, set _legacyMade(v) { _legacyMade = v; },
    get _legacyOnlineHomes() { return _legacyOnlineHomes; }, set _legacyOnlineHomes(v) { _legacyOnlineHomes = v; },
    get _onlineWorldSession() { return _onlineWorldSession; },
    get _partyComposedAt() { return _partyComposedAt; }, set _partyComposedAt(v) { _partyComposedAt = v; },
    get _respawning() { return _respawning; }, set _respawning(v) { _respawning = v; },
    get _rezSeen() { return _rezSeen; }, set _rezSeen(v) { _rezSeen = v; },
    get _sdFallen() { return _sdFallen; },
    get _unionsAsking() { return _unionsAsking; }, set _unionsAsking(v) { _unionsAsking = v; },
    get _unionsAt() { return _unionsAt; }, set _unionsAt(v) { _unionsAt = v; },
    get _wodInside() { return _wodInside; }, set _wodInside(v) { _wodInside = v; },
    get anchorLanding() { return anchorLanding; },
    get arrestFlow() { return arrestFlow; },
    get cam() { return cam; },
    get collider() { return collider; },
    get gateVeil() { return gateVeil; },
    get groundFrameHeight() { return groundFrameHeight; },
    get hccRuntimeOn() { return hccRuntimeOn; },
    get heightAt() { return heightAt; },
    get legacyFaces() { return legacyFaces; },
    get legacyFirstSave() { return legacyFirstSave; }, set legacyFirstSave(v) { legacyFirstSave = v; },
    get legacyHost() { return legacyHost; },
    get legacyRemainsStand() { return legacyRemainsStand; },
    get livingRegardDay() { return livingRegardDay; },
    get livingRegardOf() { return livingRegardOf; },
    get makeInventoryWindow() { return makeInventoryWindow; },
    get modes() { return modes; },
    get ohAbyss() { return ohAbyss; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; },
    get playerTicker() { return playerTicker; },
    get questBridge() { return questBridge; },
    get state() { return state; },
    get townTalk() { return townTalk; },
    get wagonRiders() { return wagonRiders; },
    get walkMode() { return walkMode; },
    get wildClearSpawn() { return wildClearSpawn; },
    get wildGhostEnd() { return wildGhostEnd; },
    get wildRiseSite() { return wildRiseSite; },
  });
  let rollKept = null;
  registerModSaveData(ROLL_KEPT_VENDOR, {
    newSaveData: () => null,
    getSaveData: () => rollKept,
    restoreSaveData: (rec) => { rollKept = rollKeptOf(rec); },
  });
  registerModSaveData(LIVING_WORLD_VENDOR, {
    newSaveData: () => null,
    // Flushes before the snapshot so shelf changes made since the last step reach the saved record.
    getSaveData: () => { _caravanHost?.flush(); return livingRelations.snapshot(); },
    restoreSaveData: (rec) => { livingRelations = characterRelations(rec, ownMinutes, params.has('online')); },
    newGame: () => { livingRelations = characterRelations(null, ownMinutes, params.has('online')); legacyHost?.seedRegards(livingRelations); },
  });
  const livingRegardDay = () => livingRelations.today();
  const livingRegardOf = (res, day) => {
    const lt = livingRelations.known(res.id) ? null : livingTownOfMap(res.town);
    return lt ? lt.reputeAt().regard : livingRelations.regard(res.id, day);
  };

  const lightsOnAt = (minute) =>
    params.has('window') ? params.get('window') === 'night' : isCityLightsOn(minute);
  const worldLightAnimator = new CityLightAnimator(4096, CITY_LIGHT_RANGE);

  const pipeline = createDataPipeline({ renderer, arch, palette }); const holdPixel = (key) => ({ ...pipeline, ...pipeline.holdPlace('pixel', key) });
  const dataReady = ensureAudio(fetchBytes);
  seasonsReady = seasons ? (async () => {
    try {
      await dataReady;
      if (!(await seasonsInstalled())) return false;
      await seasons.onLoad();
      seasonsActive = true;
      return true;
    } catch (e) {
      console.warn('[seasons] not installed:', e?.message ?? e);
      return false;
    }
  })() : Promise.resolve(false);

  const { getTexture, uploadRecord, uploadRecordFrame, getGpuMesh, getWindmillMeshes, cpuModels } = pipeline;
  const jungle = jungleOn() ? createJungleHost({ renderer, maps, mapWidth: MAP_W, mapHeight: MAP_H, stateOf: () => state, builtOf: () => built, heightAt: (x, z) => heightAt(x, z), breathe: () => breather.breathe(), haze: jungleHazeOn() }) : null;
  const jungleFloor = jungle && labGrass ? createJungleFloorHost({ gl: renderer.gl, jungle, pictures: floorPictures({ getTexture, palette }), density: grassDensity / LAB_GRASS.density, provoke: pageParam('provoke') !== 'last', onArrive: () => { labGrassField = null; } }) : null;
  let _snowArrival = null;
  const snowCover = createSnowCoverHost({ renderer, climateAt, mapHeight: MAP_H, stateOf: () => state, builtOf: () => built, owns: precipLawOn, markReskin: (key) => _reskin.skin(key), markRebuild: (key) => _reskin.mark(key), now: () => (_snowArrival !== null && worldMinutes() < _snowArrival ? _snowArrival : ((_snowArrival = null), worldMinutes())), place: () => ({ px: state.current.x, py: state.current.y }), arriving: () => !playerSpawned });
  const trees = createTreesHost({ renderer, getTexture, seasons, seasonsActive: () => seasonsActive, lowPolyTreesOn: modSetting('low-poly-trees', 'Enabled') && params.get('trees') !== 'off', jungle, breathe: () => breather.breathe(), yards: () => yards });
  const { lowPolyTrees, lptSway: _lptSway, lptWindfall: _lptWindfall } = trees;
  mwViewAttachHorse(renderer);
  mwViewAttachWagon({ getGpuMesh, cpuModels }); const EOTB_WAGON_PACK = Object.freeze({ dungeon: Object.freeze({ wagonPrompt: true }) });
  let _surfPath = false;
  let millParts = null;

  const personArchives = [...new Set(Object.values(PERSON_TEXTURES).flatMap((r) => [...r.male, ...r.female]).concat(GUARD_TEXTURE))];
  const personTex = new Map();
  let _personTexLoad = null;
  const ensurePersonTex = () =>
    (_personTexLoad ??= Promise.all(personArchives.map(async (a) => personTex.set(a, await getTexture(a))))
      .catch((e) => { _personTexLoad = null; throw e; }));

  const {
    LIVING_CARRIED_SLICE_MS, _livingRoadsDoor, _livingTripMemo, _talkPersons, caravanStep, livingArmOf, livingAshore,
    livingBaseRate, livingCarriedOf, livingCarriedStep, livingChapterOf, livingCrews, livingCycleOf, livingDangers,
    livingDeadAt, livingDeedOf, livingDeepCleared, livingDiversStep, livingFlatOf, livingHideoutsHostOf,
    livingIndoorsStep, livingKilled, livingLaneWay, livingLinePoints, livingMemoFresh, livingPatronName,
    livingPatronsRegion, livingPatronsStep, livingPeerWatchStep, livingPlaceOf, livingQuarry, livingRate,
    livingRemainsStep, livingRoadsOf, livingRoomLines, livingSlainAt, livingSlay, livingStruckPool, livingTownOfId,
    livingTownOfMap, livingTownOfPort, livingTownsIndex, livingTravelEnemies, livingTravellerOf, livingTripLedBy,
    livingTripO, livingTripWorld, livingTripsOf, livingTurnsFresh, livingWatchStep, livingWays, makeFamilyBodies,
  } = createLivingWorldHost({
    _canvasSize, _hubRows, canvas, chapterSheet, cpuModels, duelEnemyNear, getGpuMesh, getTexture, laneNet, mapDict, maps,
    marketBook, palette, params, personTex, playerTravelPixel, renderer, terrainGen, townEcon, uploadRecordFrame,
    get _caravanT() { return _caravanT; }, set _caravanT(v) { _caravanT = v; },
    get _cardBarks() { return _cardBarks; },
    get _deepRoutes() { return _deepRoutes; }, set _deepRoutes(v) { _deepRoutes = v; },
    get _deepRoutesPool() { return _deepRoutesPool; }, set _deepRoutesPool(v) { _deepRoutesPool = v; },
    get _dungeonPool() { return _dungeonPool; },
    get _laneWays() { return _laneWays; },
    get _lanesReady() { return _lanesReady; },
    get _livePersons() { return _livePersons; },
    get _livingBerths() { return _livingBerths; },
    get _livingClassLoading() { return _livingClassLoading; },
    get _livingDiversAt() { return _livingDiversAt; }, set _livingDiversAt(v) { _livingDiversAt = v; },
    get _livingDiversList() { return _livingDiversList; }, set _livingDiversList(v) { _livingDiversList = v; },
    get _livingHideoutsHost() { return _livingHideoutsHost; }, set _livingHideoutsHost(v) { _livingHideoutsHost = v; },
    get _livingLaneCounts() { return _livingLaneCounts; },
    get _livingPatrons() { return _livingPatrons; },
    get _livingPatronsRead() { return _livingPatronsRead; },
    get _livingPeerWatch() { return _livingPeerWatch; },
    get _livingRemainsAt() { return _livingRemainsAt; }, set _livingRemainsAt(v) { _livingRemainsAt = v; },
    get _livingRemainsList() { return _livingRemainsList; }, set _livingRemainsList(v) { _livingRemainsList = v; },
    get _livingRemainsPlace() { return _livingRemainsPlace; },
    get _loading() { return _loading; },
    get _mode() { return _mode; },
    get _quarryOf() { return _quarryOf; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get built() { return built; },
    get cam() { return cam; },
    get caravanHostOf() { return caravanHostOf; },
    get cityGuards() { return cityGuards; },
    get collider() { return collider; },
    get crewSight() { return crewSight; },
    get droppedLoot() { return droppedLoot; },
    get exteriorFoes() { return exteriorFoes; },
    get familyRoom() { return familyRoom; }, set familyRoom(v) { familyRoom = v; },
    get gamePaused() { return gamePaused; },
    get hcc() { return hcc; },
    get hccThreats() { return hccThreats; },
    get laneOpen() { return laneOpen; },
    get laneOpenNative() { return laneOpenNative; },
    get legacyHost() { return legacyHost; },
    get livingDivers() { return livingDivers; }, set livingDivers(v) { livingDivers = v; },
    get livingIndoors() { return livingIndoors; }, set livingIndoors(v) { livingIndoors = v; },
    get livingRelations() { return livingRelations; },
    get livingRemains() { return livingRemains; }, set livingRemains(v) { livingRemains = v; },
    get livingRoads() { return livingRoads; }, set livingRoads(v) { livingRoads = v; },
    get modes() { return modes; },
    get naval() { return naval; },
    get navalHostileNear() { return navalHostileNear; },
    get ohAbyss() { return ohAbyss; },
    get online() { return online; },
    get peersNear() { return peersNear; },
    get player() { return player; },
    get playerAfloat() { return playerAfloat; },
    get playerSpawned() { return playerSpawned; },
    get raidNowMs() { return raidNowMs; },
    get state() { return state; },
    get townTalk() { return townTalk; },
    get tvSceneOf() { return tvSceneOf; },
    get walkMode() { return walkMode; },
    get weather() { return weather; },
    get woods() { return woods; },
  });
  // `lanesFrom` returns undefined until `_lanesReady` is set, far below, after the lane helpers exist.
  let _lanesReady = false;
  const _livingLaneCounts = new Map();
  const _livingLanesFrom = new Map();
  livingTripWorld.lanesFrom = (town) => {
    if (!town?.port) return [];
    if (!mapDict || (typeof _lanesReady !== 'undefined' && !_lanesReady)) return undefined;
    let got = _livingLanesFrom.get(town.mapId);
    if (!got) {
      const id = maskMapId(town.mapId);
      got = laneNet().filter((l) => l.a.id === id || l.b.id === id).flatMap((l) => {
        const way = livingLaneWay(l), to = livingTownOfPort(l.a.id === id ? l.b.id : l.a.id);
        return way && to ? [{ to, len: way.len, key: l.key }] : [];
      });
      _livingLanesFrom.set(town.mapId, got);
    }
    return got;
  };
  const _livingBerths = new Map();
  let livingDivers = null, _livingDiversAt = -Infinity, _livingDiversList = [];
  let _deepRoutes = new Map(), _deepRoutesPool = null;
  let livingRemains = null, _livingRemainsAt = -Infinity, _livingRemainsList = [];
  const _livingRemainsPlace = new Map();
  let livingIndoors = null;
  let familyStreet = null, familyRoom = null;
  const {
    crewFlatDrawn, folkStreet, offerCrews, offerStreetPerson, standingHorses, standingHorsesFrame, streetLook,
    streetPeople, yardFigureCtx,
  } = createStreetFolkWorld({
    _questRegionIndex, pipeline, renderer,
    get _crewDt() { return _crewDt; }, set _crewDt(v) { _crewDt = v; },
    get _crewEye() { return _crewEye; }, set _crewEye(v) { _crewEye = v; },
    get _mode() { return _mode; },
    get _questStore() { return _questStore; },
    get collider() { return collider; },
    get csa() { return csa; },
    get csaOn() { return csaOn; },
    get merchantYards() { return merchantYards; },
  });
  let _crewEye = [0, 0, 0], _crewDt = 0;
  let cardRegularBodies = null, _cardBarks = [];
  { let _ownDolls = null; eotbBody.useDolls({ archive: PEER_ARCHIVE, dolls: () => (_ownDolls ??= new RemotePlayers({ renderer, deps: { fetchBytes, palette, getTexture, uploadRecordFrame } })), look: () => composeLook(playerEntity) }); }
  const _livingClassLoading = new Set();
  _livingRoadsDoor.toned = (p, taste) => livingRoads?.toned(p, taste) ?? null;
  _livingRoadsDoor.regardCard = (p) => livingRoads?.regardCard(p) ?? null;
  /** @type {ReturnType<typeof createLivingRoads> | null} */
  let livingRoads = null;
  let _caravanHost = null, _caravanT = 0;
  const caravanHostOf = () => (_caravanHost ??= createCaravanHost({
    relations: () => livingRelations, clock: () => skyMinutes(), day: (t) => Math.floor((t - 240) / 1440), roads: () => livingRoads,
    findTrip: livingTripLedBy,
    tripById: (id, t) => tripOfId(id, t, livingTownOfId, (town, at) => tripsOfTown(town, at, livingTripWorld, livingTripO())),
    resOf: livingTravellerOf, slainAt: livingSlainAt,
    stock: (counter, trip) => stockShopShelf({ buildingType: counter.buildingType, quality: counter.quality }, playerEntity, { rolls: lwRng(textSeed(trip.id), 0x77617265) }),
    openTrade: (o) => !!modes?.openRoadTrade?.(o, o.mode ?? 'Buy'),
    openLoot: ({ items }) => {
      if (!inventoryDoorReady()) { townTalk.say('Inventory is still loading. Please try again.'); return false; }
      const w = makeInventoryWindow({ loot: { items: () => items, containerImage: () => CONTAINER_IMAGES.Chest, playerOwned: false, stolenFrom: new Set(items) } });
      if (!w) return false;
      townTalk.showOverlay(w);
      return true;
    },
    choose: (lines, options) => townTalk.showOverlay(new ChoiceWindow({ lines, options })),
    say: (text) => townTalk.say(text),
    regionAt: (x, z) => maps.getRegionIndexAt(Math.floor(x / 32768), 499 - Math.floor(z / 32768)),
    charge: (region, crime) => { lowerRepForCrime(playerEntity, region, crime); tallyCrimeGuildRequirements(playerEntity, false, 1); },
    deadAt: livingDeadAt,
    here: () => (playerSpawned && _mode() !== 'dungeon' ? state.worldCoords(walkMode ? player.pos : cam.pos) : null),
    level: () => playerEntity.level ?? 1,
    pay: (gold) => addGoldPieces(playerEntity, gold),
    goldItem: (n) => goldStack(n),
    online: () => params.has('online'),
    travelFree: () => _mode() === 'exterior' && !livingTravelEnemies(),
    travelWith: (trip, until) => {
      if (params.has('online')) return false;
      if (livingTravelEnemies()) { townTalk.say(travelEnemiesLine()); return false; }
      if (_mode() !== 'exterior') modes?.forceExitToExterior();
      advanceOwnMinutes(Math.max(0, until - skyMinutes()));
      const at = livingPartyAt(trip, Math.min(until, trip.outT1 - 1));
      if (at.x != null) ohTeleportToWorld(/** @type {number} */ (at.x) + 120, /** @type {number} */ (at.z)).catch(() => {});
      return true;
    },
  }));
  /** @type {Map<number, { v: number, told: { door: number, t: number, seed: number }[], traders: number[] }>} */
  const _livingPatrons = new Map();
  /** @type {Map<number, { at: number, failed: boolean, fails: number }>} */
  const _livingPatronsRead = new Map();
  let _livingHideoutsHost = null;

  const worldHeight = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE;
  const tileSide = TERRAIN_SIZE / 128;
  const built = new BuiltPixels();

  // Declared null here and assigned where the mod is built; the first pixel build reads it before then.
  let travelOptions = null;
  let tvFar = { at: null, near: -1, list: [] };
  let _tvListsReady = false;
  let tvDng = { at: null, dg: -1, list: [] };
  let tvFind = { at: null, dg: -1, n: -1, list: [] };
  let tvDngModels = { at: null, dg: -1, n: -1, list: [] };
  const _tvDngModel = new Map();
  pipeline.keepPlaces('owdungeon', TV_DUNGEON_MODELS_MAX);
  const _tvBountyHold = new Map();
  const _tvLodeHold = new Map();
  const _tvWaypointHold = new Map();
  const _tvPartyHold = new Map();
  let tvBandSeen = { at: null, life: -1, list: [] };
  const {
    TV_PLACE_GROW, TV_PLACE_LIFT, TV_SEA_EPS_M, _bandChase, _bandMake, _bandPeer, _bandPos, _bandSpent, _bandSpentAt,
    _travelUIHolder, _tvVendorHold, bandDrop, bandFrame, bandHear, bandMake, bandNowMs, bandPlace, bandWord,
    carriageTown, climbingNow, dungeonFindFrame, dungeonTierSay, laneOpen, laneOpenNative, laneShips, navalRaidersOn,
    onTravelViewContext, onTravelViewMark, onTravelViewPick, raidFrame, raidNowMs, seaRaidHear, seaRaidHeld,
    seaRaidPeerChase, seaRaidSpend, seaRaidWord, travelViewAllowed, travelViewBands, travelViewCamps, travelViewCanGo,
    travelViewDungeons, travelViewFarPlaces, travelViewFollowDist, travelViewGovern, travelViewKey, travelViewPlaces,
    travelViewRaiders, travelViewResume, travelViewRoute, travelViewRouteTo, travelViewWalkTo, travelViewWaypointWalk,
    travelViewWhere, travellerSent, travellingOutdoors, tvBandSpritesStep, tvDungeonAt, tvDungeonRowsAt,
    tvFiledSpawns, tvGroundAt, tvGroundGenNow, tvJourneyUp, tvKnownGen, tvLegMid, tvMapForcesRoads, tvOwnsJourneys,
    tvPlaceRect, tvPlaceSummary, tvRoutesJourneys, tvSceneKept, tvSceneOf, tvSeaCrosses, tvSeaFrame, tvSeaLandAlong,
    tvSeaWaterAt, tvSpawnFound, tvSpawnKnown, tvTrip, tvTripLive, tvWalkHoldsTimeScale, tvWater, viewSeen, wildBands,
    wildCampKeys, wildFoesFrame, wildGated, wildSeen, wildStealth, wildTravelling,
  } = createTravelViewWorld({
    _announcedSpawnPixels, _bandPlacePixels, _locationToBuild, _spawnSalt, _tvBountyHold, blocks, built, canvas,
    duelEnemyNear, etherPlaceClone, etherSea, getTexture, landform, laneNet, locationIndex, mapDict, maps, minuteNow,
    owSaySpent, params, partyTravelRefusal, partyTripFare, partyWalkBegin, playerTravelPixel, renderer, terrainGen,
    tvSay, tvSpawnAt, tvSpawnGone, uploadRecordFrame, waypointCtx, wod, worldMoveBusy,
    get TV_NEAR_REACH() { return TV_NEAR_REACH; },
    get _bandFeetHold() { return _bandFeetHold; },
    get _carriageOf() { return _carriageOf; },
    get _inAnyLocationRect() { return _inAnyLocationRect; },
    get _laneAt() { return _laneAt; }, set _laneAt(v) { _laneAt = v; },
    get _laneWays() { return _laneWays; },
    get _lastProj() { return _lastProj; },
    get _lastView() { return _lastView; },
    get _locIndexGen() { return _locIndexGen; },
    get _onlineWorldSession() { return _onlineWorldSession; },
    get _raidShipsAt() { return _raidShipsAt; }, set _raidShipsAt(v) { _raidShipsAt = v; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _slowSaidAt() { return _slowSaidAt; }, set _slowSaidAt(v) { _slowSaidAt = v; },
    get _slowWas() { return _slowWas; }, set _slowWas(v) { _slowWas = v; },
    get _standCampEncounter() { return _standCampEncounter; },
    get _strangerRateNow() { return _strangerRateNow; }, set _strangerRateNow(v) { _strangerRateNow = v; },
    get _travelDrive() { return _travelDrive; },
    get _tvAttack() { return _tvAttack; }, set _tvAttack(v) { _tvAttack = v; },
    get _tvGround() { return _tvGround; },
    get _tvListsReady() { return _tvListsReady; },
    get _tvTownRects() { return _tvTownRects; },
    get _tvUnbuilt() { return _tvUnbuilt; },
    get _tvWalkYaw() { return _tvWalkYaw; },
    get _wildGate() { return _wildGate; }, set _wildGate(v) { _wildGate = v; },
    get _wildStrangerIds() { return _wildStrangerIds; },
    get _wildStrangers() { return _wildStrangers; },
    get bandSprites() { return bandSprites; }, set bandSprites(v) { bandSprites = v; },
    get bountyFarms() { return bountyFarms; },
    get cam() { return cam; },
    get campMembers() { return campMembers; },
    get captainLedger() { return captainLedger; },
    get chatNotice() { return chatNotice; },
    get csa() { return csa; },
    get csaAboard() { return csaAboard; },
    get csaBoatUnderMe() { return csaBoatUnderMe; },
    get csaCall() { return csaCall; },
    get csaHoldsTimeScale() { return csaHoldsTimeScale; },
    get csaJourneyHelm() { return csaJourneyHelm; },
    get csaOn() { return csaOn; },
    get csaPassengersOn() { return csaPassengersOn; },
    get csaPixelAt() { return csaPixelAt; },
    get csaRuntime() { return csaRuntime; },
    get csaTerrainOf() { return csaTerrainOf; },
    get deepWaters() { return deepWaters; },
    get dwPlayer() { return dwPlayer; },
    get exteriorFoePool() { return exteriorFoePool; },
    get exteriorFoes() { return exteriorFoes; },
    get gamePaused() { return gamePaused; },
    get heightAt() { return heightAt; },
    get journeyMet() { return journeyMet; },
    get keys() { return keys; },
    get modes() { return modes; },
    get naval() { return naval; },
    get navalHostileNear() { return navalHostileNear; },
    get navalOn() { return navalOn; },
    get online() { return online; },
    get partyTravel() { return partyTravel; },
    get partyTravelJourney() { return partyTravelJourney; },
    get player() { return player; },
    get playerAfloat() { return playerAfloat; },
    get playerSpawned() { return playerSpawned; },
    get riteHost() { return riteHost; },
    get state() { return state; },
    get townTalk() { return townTalk; },
    get travelAsked() { return travelAsked; },
    get travelControlUI() { return travelControlUI; },
    get travelGovernor() { return travelGovernor; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get travellerOnRoad() { return travellerOnRoad; },
    get tvBandSeen() { return tvBandSeen; }, set tvBandSeen(v) { tvBandSeen = v; },
    get tvDng() { return tvDng; }, set tvDng(v) { tvDng = v; },
    get tvFar() { return tvFar; }, set tvFar(v) { tvFar = v; },
    get tvFind() { return tvFind; }, set tvFind(v) { tvFind = v; },
    get tvGroundGen() { return tvGroundGen; }, set tvGroundGen(v) { tvGroundGen = v; },
    get tvHeld() { return tvHeld; }, set tvHeld(v) { tvHeld = v; },
    get tvHeldWhy() { return tvHeldWhy; }, set tvHeldWhy(v) { tvHeldWhy = v; },
    get tvInTown() { return tvInTown; },
    get tvPlates() { return tvPlates; }, set tvPlates(v) { tvPlates = v; },
    get tvRaid() { return tvRaid; },
    get tvSea() { return tvSea; },
    get tvSeaY() { return tvSeaY; },
    get tvWalking() { return tvWalking; }, set tvWalking(v) { tvWalking = v; },
    get wagonRiders() { return wagonRiders; },
    get walkMode() { return walkMode; },
    get wildActiveNow() { return wildActiveNow; },
    get wildFoes() { return wildFoes; },
    get wildHallStand() { return wildHallStand; },
    get wildMapMask() { return wildMapMask; },
    get woods() { return woods; },
    get farmingMode() { return farmingMode; },
    get quays() { return quays; },
  });
  let tvPlates = { at: null, list: [] };
  const tvRaid = { list: [], at: -Infinity, chase: new Map(), spent: new Set(), clock: 0, life: -1, peer: new Map(), spentAt: [] };
  const tvSea = { means: null, helm: createSeaHelm(), phase: null, boat: null, probeAt: 0, best: Infinity, bestS: 0, legAt: -1, wasLive: false };
  let travelView = null;
  let travelAsked = 1;
  const travellerBook = createTravellerBook();
  let _travelRegionSeen = null;
  let _travelWeatherOff = false;
  let _travelSoundsOff = false;
  // Declared before the first pixel build, whose NPC pass reads it; assigned once the bridge is built far below.
  let questBridge = null;
  const { archAabb, dfMeshSize } = createModelMeshesWorld({
    arch,
  });
  const seaPixel = (x, y) => isWaterPixel(maps.getClimateIndex(x, y), woods.getHeightMapValue(x, y));
  const { modelFeetOf, openSea, portOnSea, townPlacesFor } = createTownPlacesWorld({
    archAabb, blocks, dfMeshSize, etherSea, maps, seaPixel, tamrielLand,
  });
  const wodCarry = new Map();
  const wodSlots = new TerrainSlots();
  let _wodArrival = { keys: new Set(), origin: [0, 0, 0], loadAt: null };
  let _wodInside = false;
  const _wodSprung = new Map();
  const _wodPeerSprung = new Set();
  let _wodSprungChanged = false;
  const _wodPeerHeard = new Map();

  const { MILL_SAIL_PAD, _stT, heightAt, heightCell } = createTerrainHeightWorld({
    built, worldHeight,
    get deepWaters() { return deepWaters; },
    get state() { return state; },
  });
  let groundEpoch = 0;
  const { collider, surfaceAt } = createTerrainSurfaceWorld({
    _stT, built, heightAt,
    get deepWaters() { return deepWaters; },
    get state() { return state; },
  });
  const dwRender = deepWatersOn() ? new DeepWatersRenderer(renderer) : null;
  latchModLoaded(DEEP_WATERS_VENDOR, !!dwRender);
  if (dwRender) renderer.prepareTerrainClip();
  if (dwRender) void warmPrograms(dwRender.warmSteps());
  let _dwOverlayUp = () => false;
  const deepWaters = dwRender ? createDeepWatersHost({
    woods, woodsBytes,
    locations: [...locationIndex].map(([k, loc]) => { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1), loc]; }),
    maps, blocks, built,
    climateAt: (x, y) => maps.getClimateIndex(x, y),
    currentPixel: () => state.current,
    collider, pixelTranslation: (px, py, o) => state.pixelTranslation(px, py, o), floatingFrame: () => state,
    gpu: { create: (entry, result) => dwCreate(entry, result), destroy: (h) => dwRender.destroy(h), setTilemap: dwSetTilemap, updateFloor: (h, f) => dwRender.updateFloor(h, f) },
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, dwPlaying()),
    onFloorRefreshed: (e) => dwDecor?.onFloorRefreshed(e),
    onSeafloorBuilt: (e) => oceanHoles?.seafloorBuilt(e),
    canMutateTerrainData: () => dwCanMutateTerrainData(performance.now() / 1000, dwPlaying()),
    ether: etherSea ? slicedEtherRects(_etherTemplates, locationRectReader(maps, blocks, { regionIndex: ETHER_REGION, locationIndex: -1000 })) : null,
  }) : null;
  let oceanHoles = null;
  let ohAbyss = null;
  const dwDecor = deepWaters ? createUnderwaterDecorations({
    terrainAt: (x, y) => built.get(`${x},${y}`) ?? null,
    currentPixel: () => state.current,
    settings: () => deepWatersDecorationSettings(),
    canRunLight: () => canRunLightRuntimeWork(dwPlaying()),
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, dwPlaying()),
    promoteMs: () => deepWaters.promoteMs,
    floorOf: (e) => deepWaters.floorOf(e),
    textures: createDecorTextureSource({
      getTexture, scaledSize: classicBillboardSize, replacementSize: billboardSize,
      replacementsOn: textureReplacementEnabled, hasReplacement: (a, r, f) => hasTextureReplacement(a, r, f),
      loadReplacement: (a, r, f) => preloadTextureRecord(a, r, f), createTexture: (frames) => dwRender.createDecorationTexture(frames),
    }),
    gpu: { create: (e, groups) => dwRender.createDecorations(groups), destroy: (h) => dwRender.destroyDecorations(h) },
    worldPoint: (e, l) => { const t = state.pixelTranslation(e.px, e.py, [0, 0, 0]); return [t[0] + l[0], t[1] + l[1], t[2] + l[2]]; },
    now: () => performance.now() / 1000,
  }) : null;
  if (dwDecor) {
    onTransientReset(() => dwDecor.reset());
    setPostTransitionRefresh(() => dwDecor.refreshPlayerArea());
  }
  const ohRender = deepWaters && oceanHolesOn(true) ? new OceanHolesRenderer(dwRender) : null;
  if (ohRender) void warmPrograms(ohRender.warmSteps());
  let _ohTime = 0;
  oceanHoles = ohRender ? createOceanHoles({
    deepWaters, decor: dwDecor, built,
    pixelTranslation: (px, py) => state.pixelTranslation(px, py, [0, 0, 0]),
    hasLocation: (e) => locationIndex.has(`${e.px},${e.py}`),
    worldClimateOf: (e) => maps.getClimateIndex(e.px, e.py),
    pits: { create: (e, pit) => ohCreatePit(e, pit), destroy: (h) => ohDestroyPit(h) },
    onEnterPit: (x, y) => { ohAbyss?.tryEnterPit(x, y); },
    now: () => _ohTime,
    inside: () => (modes?.mode ?? 'exterior') !== 'exterior',
  }) : null;
  async function ohTeleportToWorld(wx, wz) {
    const p = worldCoordToMapPixel(wx, wz);
    const c = mapPixelToWorldCoords(p.x, p.y);
    const y = state.compensation[1] + (deepWaters?.oceanLocalY ?? 0) + 1;
    await _teleportToPixel(p.x, p.y, [(wx - c.x) / SCENE_MAP_RATIO, y, (wz - c.z) / SCENE_MAP_RATIO], { grounded: true });
    return true;
  }
  const _ohDungeons = new WeakMap();
  let _ohGpsName = null;
  ohAbyss = oceanHoles ? createOceanHolesAbyss({
    settings: () => oceanHoles.settings,
    maps: { get regionCount() { return maps.regionCount; }, locationCount: (r) => maps.getRegion(r)?.locationCount ?? 0, location: (r, i) => maps.getLocation(r, i) },
    siteLinks: (siteType, mapId) => questBridge?.machine?.getSiteLinks(siteType, mapId) ?? [],
    isMainStoryDungeon,
    gps: {
      worldX: () => ohGpsWorld().x, worldZ: () => ohGpsWorld().z,
      currentMapPixel: () => playerTravelPixel(),
      currentLocation: () => { const p = playerTravelPixel(); return locationIndex.get(`${p.x},${p.y}`) ?? null; },
    },
    teleportToWorld: ohTeleportToWorld,
    renameGps: (name, mapId) => { const p = playerTravelPixel(); _ohGpsName = name ? { key: `${p.x},${p.y}`, name, mapId } : null; },
    player: {
      isInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
      isInsideDungeon: () => modes?.mode === 'dungeon',
      isSwimming: () => !!player.isPlayerSwimming,
      anchor: () => { const a = playerEntity.anchorPosition; return a ? { insideDungeon: !!a.insideDungeon, worldPosX: a.nativeX, worldPosZ: a.nativeZ, position: a.local ?? [0, 0, 0] } : null; },
      teleportedIntoDungeon: () => !!playerEntity.playerTeleportedIntoDungeon,
      isRespawning: () => _respawning || _recalling,
      loadInProgress: () => _loading,
      placeFeet: ([x, y, z]) => { player.spawn(x, y, z); playerSpawned = true; cam.pos = player.eyeAt(); },
      placeCentreY: (y) => { player.spawn(player.pos[0], y - player.height / 2, player.pos[2]); cam.pos = player.eyeAt(); },
      clearFallingDamage: () => { player.falling = false; player.fallStart = player.pos[1]; },
    },
    modes: {
      enterAbyss: (clone) => {
        const ci = maps.getClimateIndex(state.current.x, state.current.y);
        return modes?.enterAbyss?.(clone, { climateBase: getWorldClimateSettings(ci).climateType, season: INTERIOR_SEASON }) ?? false;
      },
      dungeon: () => ohDungeonOf(modes?.dungeonCtx) ?? ohLayingOutOf(modes?.layingOutLocation),
    },
    pitEntrance: (x, y) => { const e = built.get(`${x},${y}`); return e ? oceanHoles.entranceOf(e) : null; },
    oceanSurfaceY: (x, y) => (built.has(`${x},${y}`) ? state.pixelTranslation(x, y, [0, 0, 0])[1] + deepWaters.oceanLocalY : null),
    pitPlacement: (x, y) => {
      const t = state.pixelTranslation(x, y, [0, 0, 0]);
      return { x: Math.fround(t[0] + Math.fround(placementFraction(x, y, 88) * TILE_WORLD_SIZE_F32)), z: Math.fround(t[2] + Math.fround(placementFraction(x, y, 90) * TILE_WORLD_SIZE_F32)) };
    },
    terrainReady: () => { const p = playerTravelPixel(); return built.has(`${p.x},${p.y}`); },
    hud: (text, seconds) => townTalk.say(text, seconds),
    roster: () => enemyRoster(),
    nowSeconds: () => _ohTime,
  }) : null;
  if (ohAbyss) registerModSaveData(OCEAN_HOLES_VENDOR, ohAbyss);
  _ohLootOff?.();
  _ohLootOff = null;
  if (ohAbyss) _ohLootOff = ohLootUpgrades(ohAbyss, () => playerEntity);
  function ohCreatePit(entry, pit) {
    const h = { entry, pit, miasma: createMiasma({ count: pit.miasma.count, height: pit.miasma.height, radius: pit.miasma.radius }), bucket: `${entry.px},${entry.py}:oceanhole` };
    const [sx, sy, sz] = pit.entrance.size;
    const x = pit.marker.localX, y = pit.entrance.y, z = pit.marker.localZ;
    const bx = sx / 2, by = sy / 2, bz = sz / 2;
    const pos = [x - bx, y - by, z - bz, x + bx, y - by, z - bz, x + bx, y + by, z - bz, x - bx, y + by, z - bz,
      x - bx, y - by, z + bz, x + bx, y - by, z + bz, x + bx, y + by, z + bz, x - bx, y + by, z + bz];
    const idx = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
    const o = [0, 0, 0];
    collider.addMesh(h.bucket, pos, idx, _ohIdentity, onFloatingFrame(state, () => state.pixelTranslation(entry.px, entry.py, o)));
    const b = entry._box, reach = miasmaReach(pit.miasma), c = [x, pit.miasma.y, z];
    if (b) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], c[i] + reach[i]); b[3 + i] = Math.max(b[3 + i], c[i] + reach[3 + i]); }
    return h;
  }
  function ohDestroyPit(h) { if (h?.bucket) collider.removeBucket(h.bucket); h.bucket = null; }
  const _ohIdentity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const dwFishPictures = deepWaters ? createFishPictures({
    fetchBytes: async (name) => { const res = await fetch(fishPictureUrl(name)); if (!res.ok) throw new Error(`${name}: ${res.status}`); return new Uint8Array(await res.arrayBuffer()); },
    decode: decodePng, clean: clearEdgeBlackPixels, createTexture: (frames) => dwRender.createDecorationTexture(frames),
  }) : null;
  let _dwFishInventoryAt = 0;
  const dwEnemies = deepWaters ? createEnemySpawner({
    settings: () => deepWatersEnemySettingsNear(exteriorFoes.deepPuppetsNear(player.feetAt(), DEEP_SHARE_RADIUS)),
    pixelOrigin: (e) => state.pixelTranslation(e.px, e.py, [0, 0, 0]),
    spawnEnemy: (req, failed) => dwStandFoe(req, failed),
  }) : null;
  function dwStandFoe({ pos, type, team = null }, failed = () => {}) {
    const o = { foe: null, gone: false };
    const drop = () => { o.gone = true; if (o.foe) exteriorFoes.removeFoe(o.foe); };
    const floor = mustSpawnOnFloor(type);
    exteriorFoes.spawnFoe(type, pos, { yaw: 0, loose: true, transient: true, managed: true, team, transformY: (h) => (floor ? alignFloorEnemyY(pos[1], h) : pos[1]) }).then((f) => {
      if (!f) { o.gone = true; failed(); return; }
      if (o.gone) { exteriorFoes.removeFoe(f); return; }
      o.foe = f;
      f.ai.makeEnemyHostileToAttacker?.(PLAYER_TARGET, walkMode ? [...player.pos] : null);
    }, () => { o.gone = true; failed(); });
    return {
      destroyed: () => o.gone || !!o.foe?.dead,
      position: () => (o.foe ? centreFromFeet(o.foe.ai.feet, o.foe.idleH) : pos),
      destroy: drop,
      hide: drop,
    };
  }
  const dwFish = deepWaters ? createDeepWatersFish({
    settings: deepWatersFishSettings,
    canRunHeavy: () => canRunHeavyRuntimeWork(performance.now() / 1000, dwPlaying()),
    exteriorWaterContext: () => dwPlaying() && !_dwFishInside,
    playerPosition: () => (dwPlaying() ? dwPlayerObjectPosition() : null),
    loadedPixels: () => built.values(),
    isWaterPixel: (e) => { const t = deepWaters.tileOf(e); return !!t && t.isOceanConnected && t.hasDistanceField; },
    pixelOrigin: (e) => state.pixelTranslation(e.px, e.py, [0, 0, 0]),
    keyOf: (e) => `${e.px},${e.py}`,
    climateIndexOf: (e) => e.deepWaters?.biomeClimateIndex ?? 0,
    pictures: dwFishPictures,
    makeItem: createFishItem,
    enemies: dwEnemies ? { spawner: dwEnemies, canPopulate: dwEnemies.canPopulate, get attempts() { return _standsTheDeep() ? ENEMY_ATTEMPTS_PER_PIXEL_PER_TICK : 0; } } : null,
    updateInventoryState: () => {
      if (_dwFishTime < _dwFishInventoryAt) return;
      _dwFishInventoryAt = _dwFishTime + 2;
      normalizeFishItems(playerEntity.items ?? []);
      normalizeFishItems(playerEntity.wagonItems ?? []);
    },
  }) : null;
  if (dwFish) {
    dwFishPictures.start();
    installDeepWatersFishIcons();
    onTransientReset(() => dwFish.reset());
  }
  let _dwFishTime = 0, _dwFishFrameCount = 0, _dwFishInside = false;
  const _dwRubble = new Map();
  const _dwRubbleCarry = new Map();
  const _groundBefore = new Map();
  function dwFreeRubble(r) {
    if (r.gone) return;
    r.gone = true;
    if (r.h) { dwDecor.destroyBatch(r.h); r.h = null; }
    const list = _dwRubble.get(r.entry);
    const i = list ? list.indexOf(r) : -1;
    if (i >= 0) list.splice(i, 1);
    if (list && !list.length) _dwRubble.delete(r.entry);
  }
  const {
    _deepSuppressesSpawns, _dwBreathState, _dwEyeOffset, _dwGuards, _dwLootVel, _dwT, _inRock, _overDeepWater,
    _standsTheDeep, _underLook, beginDeepWatersFrame, drawDeepWatersDecorations, drawDeepWatersFish,
    drawDeepWatersFloors, drawDeepWatersLoot, drawDeepWatersSurfaces, drawOceanHolesOpaque, drawOceanHolesTransparent,
    dwClipLast, dwFishFrame, dwFishLootHooks, dwFlagColumnFlats, dwLocate, dwLoot, dwLootLetGoVelocity, dwLootTargets,
    dwPlayerObjectPosition, dwPlaying, dwSettings, dwSwimmableSeafloorY, dwVanillaGroundY, hostBed, ohDungeonOf,
    ohFrame, ohGpsWorld, ohLayingOutOf, pumpDeepWatersLoot, seaGroundArchive,
  } = createDeepWatersWorld({
    _dwRubble, _ohDungeons, built, canvas, collider, deepWaters, dwDecor, dwEnemies, dwFish, dwFishPictures,
    dwFreeRubble, dwRender, dwStandFoe, heightAt, ohRender, playerTravelPixel, renderer, snowCover, waterOn,
    get _dwFishFrameCount() { return _dwFishFrameCount; }, set _dwFishFrameCount(v) { _dwFishFrameCount = v; },
    get _dwFishIcons() { return _dwFishIcons; },
    get _dwFishInside() { return _dwFishInside; },
    get _dwFishTime() { return _dwFishTime; }, set _dwFishTime(v) { _dwFishTime = v; },
    get _dwFogP() { return _dwFogP; },
    get _dwFogU() { return _dwFogU; },
    get _dwFrame() { return _dwFrame; }, set _dwFrame(v) { _dwFrame = v; },
    get _dwIdentity() { return _dwIdentity; },
    get _dwNowMs() { return _dwNowMs; },
    get _dwOverlayUp() { return _dwOverlayUp; },
    get _dwSurfaceBuilt() { return _dwSurfaceBuilt; }, set _dwSurfaceBuilt(v) { _dwSurfaceBuilt = v; },
    get _dwSurfaceTex() { return _dwSurfaceTex; },
    get _dwUnderFogLatch() { return _dwUnderFogLatch; }, set _dwUnderFogLatch(v) { _dwUnderFogLatch = v; },
    get _waterU() { return _waterU; },
    get cam() { return cam; },
    get cityGuards() { return cityGuards; },
    get climbFeel() { return climbFeel; },
    get droppedLoot() { return droppedLoot; },
    get dwPlayer() { return dwPlayer; },
    get exteriorFoes() { return exteriorFoes; },
    get gamePaused() { return gamePaused; },
    get modes() { return modes; },
    get oceanHoles() { return oceanHoles; },
    get online() { return online; },
    get peersNear() { return peersNear; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; },
    get state() { return state; },
    get walkMode() { return walkMode; },
    get wxNow() { return wxNow; },
  });
  function dwCreate(entry, result) {
    const h = dwRender.create(result);
    if (h.surface) _dwSurfaceBuilt = true;
    const pos = result.floor?.positions;
    if (pos && entry._box) for (let i = 1; i < pos.length; i += 3) if (pos[i] < entry._box[1]) entry._box[1] = pos[i];
    const climate = result.biomeClimateIndex;
    const settings = getWorldClimateSettings(climate);
    const tex = seafloorTexture(climate, settings, groundIsSnowy(settings, snowCover.on ? SEASON.Summer : entry.season ?? season));
    h.material = { texture: null, strength: seafloorTextureStrength(climate), palette: seafloorPalette(climate) };
    dwTexture(tex.archive, tex.record).then((t) => { if (h.material) h.material.texture = t; });
    return h;
  }
  const _dwTextures = new Map();
  function dwTexture(archive, record) {
    const k = `${archive}_${record}`;
    let t = _dwTextures.get(k);
    if (!t) {
      t = getTexture(archive).then(() => { uploadRecord(archive, record, { opaque: true }); return renderer.textures.get(`${archive}_${record}#opaque`) ?? null; }).catch(() => null);
      _dwTextures.set(k, t);
    }
    return t;
  }
  function dwSetTilemap(entry, bytes) {
    renderer.writeTilemapTexture(entry.tilemapTex, bytes, TERRAIN_TILE_DIM);
    entry._dwBytes = bytes === entry.tilemapBytes ? null : bytes;
    dwRecarve(entry);
    dwClipTerrain(entry);
    dwWaterSurface(entry);
  }
  function bedBytesOf(p) { return p._dwBytes ?? p.tilemapBytes; }
  function dwRecarve(p) {
    if (!waterOn || !p._bed || !p.terrain) return;
    const stride = p._stride ?? 1;
    const halo = stride === 1 ? p._bed.halo : null;
    const fields = bedFields(bedBytesOf(p), { stride, halo });
    const g = 128 / stride + 1, same = (a, b) => a === b || (a && b && a.length === b.length && a.every((d, i) => d === b[i]));
    if (same(fields?.carve ?? null, p._bed.depths) && same(fields ? sheetDepthsOf(fields.depths, g, g) : null, p._bed.sheetDepths)) return;
    const grid = { positions: p._bed.sheet, normals: p._bed.normals };
    const bed = fields ? gridBed(grid, bedBytesOf(p), stride, halo) : null;
    renderer.destroyMesh(p.terrain);
    p.terrain = renderer.createTerrainSurface(bed?.positions ?? grid.positions, bed?.normals ?? grid.normals,
      stride === 1 ? TERRAIN_INDICES : TERRAIN_INDICES_LOD);
    p._bed = { sheet: grid.positions, normals: grid.normals, depths: bed?.depths ?? null, sheetDepths: bed?.sheetDepths ?? null, halo };
  }
  function dwWaterSurface(p) {
    if (!waterOn || !p.terrain) return;
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }
    const idx = buildWaterIndices(p._dwBytes ?? p.tilemapBytes, p._stride ?? 1);
    p.water = idx ? renderer.createWaterSheet(idx, waterSheetOf(p._bed, p.terrain)) : null;
  }
  function waterSheetOf(bed, terrain) { return bed?.depths ? { positions: bed.sheet, depths: bed.sheetDepths } : { terrain }; }
  function dwClipTerrain(p) {
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }
    const idx = p._dwBytes ? clippedTerrainIndices(p._dwBytes, p._stride ?? 1) : null;
    if (idx) { p.dwTerrain = renderer.createWaterSurface(p.terrain, idx); p.dwTerrain.bounds = p.terrain.bounds; }
  }
  let _dwUnderFogLatch = null, _dwSurfaceBuilt = false;
  let _dwFrame = null;
  const _dwIdentity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const _dwFishIcons = new Map();
  let _dwNowMs = 0;
  let _dwSurfaceTex = null;
  if (deepWaters) dwTexture(SURFACE_TEXTURE.archive, SURFACE_TEXTURE.record).then((t) => { _dwSurfaceTex = t; });
  const dwPlayer = deepWaters ? createDeepWatersPlayer({
    host: deepWaters, locate: dwLocate,
    seaY: () => deepWaters.oceanLocalY + state.pixelTranslation(state.current.x, state.current.y, _dwT)[1],
    terrainGroundAt: (x, z) => {
      const at = dwLocate(x, z);
      if (!at) return -Infinity;
      if (carvedFloorLocalY(at.entry.deepWaters, at.lx, at.lz) != null) return -Infinity;
      return surfaceHeightAt(at.entry.samples, at.lx, at.lz, at.entry._stride ?? 1) + at.baseY;
    },
    collider, settings: dwSettings,
    dismount: () => setTransportModeHere(TRANSPORT_MODES.Foot),
  }) : null;
  let _dwBreathTimer = 0;
  let _dwLastForward = 0;
  const dwSwimMove = createSwimMovement({ settings: dwSettings, collider });
  if (dwPlayer) setWaterBreathingRule((e) => e === playerEntity && dwSettings().argonianInfiniteBreath && e.raceId === RACES.Argonian);
  if (dwPlayer) dwSetColumnSource(() => {
    if (!dwPlayer.exteriorContext || !walkMode) return null;
    const c = dwPlayer.playerWaterColumn(player, cam.yaw);
    return c ? { terrain: c.entry, surfaceY: c.oceanY, seafloorY: c.seafloorY, depth: c.depth } : null;
  });
  const _dwSwimSound = new SwimSoundOdometer();
  let _dwTerrainPass = false;
  let _dwUnderFog = null;
  let _dwFogP = null;
  const _dwFogU = new Float32Array(20);
  let _waterU = null;
  const { buildingDoors, groundFrameHeight, groundFrameNative, restandHeight, scaleOf } = createLandformLiftWorld({
    _liftLocationAt, blocks, built, heightAt, heightCell, landform, landformsHere, maps, terrainGen,
    get state() { return state; },
    get woods() { return woods; },
  });
  let doorGeneration = 0;
  const {
    TERRAIN_INDICES, TERRAIN_INDICES_LOD, borderGround, ecoDraw, inFlight, loadGroundSet, strideFor, travelLookahead,
  } = createTerrainLodWorld({
    floorRecords, getTexture, grassRecords, groundDrawnMeans, groundMeanColour, groundPuddles, labGrass, renderer,
    snowCover,
    get breather() { return breather; },
    get player() { return player; },
    get state() { return state; },
  });

  async function buildPixel(px, py) {
    const key = `${px},${py}`;
    if (built.has(key)) return built.get(key);
    let flying = inFlight.get(key);
    if (flying) return flying;
    const _dwLoc = !!_locationToBuild(px, py);
    if (_dwLoc) dwLocationLoadBegan(performance.now() / 1000);
    flying = buildPixelNow(px, py)
      .catch((e) => { releaseFailedBuild(key); throw e; })
      .finally(() => inFlight.delete(key))
      .finally(() => { if (_dwLoc) dwLocationLoadEnded(); });
    inFlight.set(key, flying);
    return flying;
  }
  let _awaitedBuilds = 0;
  async function awaitedBuild(px, py) {
    _awaitedBuilds++;
    try { return await buildPixel(px, py); }
    finally { _awaitedBuilds--; }
  }
  const _building = new Map();
  function releaseFailedBuild(key) {
    const m = _building.get(key);
    _building.delete(key);
    if (built.has(key)) return;
    if (m) {   m.placeHold?.release();
      if (m.water) renderer.destroyWaterSurface(m.water);
      if (m.terrain) renderer.destroyMesh(m.terrain);
      if (m.staticBatch) renderer.destroyMesh(m.staticBatch);
      if (m.tilemapTex) renderer.gl.deleteTexture(m.tilemapTex);
      for (const b of m.batches ?? []) renderer.destroyBatch(b);
      trees.releasedBuild(m);
      for (const w of m.windmills ?? []) { w.hum?.stop(); w.hum = null; }
      if (m.personBatches) for (const b of m.personBatches.values()) renderer.destroyBatch(b);
      for (let i = 0; i <= (m.cityGates?.length ?? 0); i++) collider.removeBucket(`${key}:gate:${i}`);
    }
    collider.removeBucket(key);
    for (let i = buildingDoors.length - 1; i >= 0; i--) {
      if (buildingDoors[i].pixelKey === key) { buildingDoors.splice(i, 1); doorGeneration += 1; }
    }
  }

  let _streamSince = null;
  let _worldKeysLive = false;
  const breather = createBreather({
    budget: () => frameFitBudget({ intervalMs: frameInterval(), busyMs: lastBusy(), streamingMs: _streamSince == null ? 0 : performance.now() - _streamSince, awaited: _awaitedBuilds > 0, overworld: !!travelView?.active }),
    onSlice: (ms) => { lendFrame(ms); meterFor(renderer.gl)?.addCpu('build', ms); },
    frames: framesBegun,
    booting: () => !_worldKeysLive,
  });
  const { buildPixelNow } = createPixelBuild({
    MILL_SAIL_PAD, TERRAIN_INDICES, TERRAIN_INDICES_LOD, _building, _dwRubble, _dwRubbleCarry, _groundBefore,
    _livingPatrons, _locationToBuild, spawnGroundPlace, _lptSway, _lptWindfall, _reskin, adoptWodCarry, archAabb, blocks, boardSplitOf,
    breather, buildingDoors, built, chapterSheet, climates3x3, collider, cpuModels, deepWaters, destroyPixel,
    dfMeshSize, dwDecor, ecotones, ensurePersonTex, forests, gateClearSweep, getTexture, getWindmillMeshes,
    halfWidthsOf, heightAt, heightCell, holdPixel, hostBed, labGrass, landform, livingArmOf, livingAshore,
    livingBaseRate, livingCarriedOf, livingChapterOf, livingCrews, livingCycleOf, livingDeadAt, livingFlatOf,
    livingKilled, livingPlaceOf, livingRate, livingSlay, livingTownsIndex, livingTripsOf, loadGroundSet, lookOfHome,
    jungle, lowPolyTrees, maps, modelFeetOf, onlineHomes, personTex, playerTravelPixel, portOnSea, renderer, restrideTerrain,
    seasons, siegeFieldsByTown, snowCover, snowfall, standPixelNpcs, standWodPile, strideFor, terrainGen, tileSide,
    townEcon, townPlacesFor, townSeats, verges, waterOn, waterSheetOf, wod, wodForgetPeerSites, wodOpened, wodPathsPoint,
    worldHeight,
    get _gateClearNow() { return _gateClearNow; },
    get _homeLookV() { return _homeLookV; }, set _homeLookV(v) { _homeLookV = v; },
    get _lookPreviewGen() { return _lookPreviewGen; },
    get doorGeneration() { return doorGeneration; }, set doorGeneration(v) { doorGeneration = v; },
    get gatherHost() { return gatherHost; },
    get harbourBook() { return harbourBook; },
    get hccGroundMoved() { return hccGroundMoved; },
    get labGrassField() { return labGrassField; },
    get legacyHost() { return legacyHost; },
    get livingDangers() { return livingDangers; },
    get livingRelations() { return livingRelations; },
    get millParts() { return millParts; }, set millParts(v) { millParts = v; },
    get oceanHoles() { return oceanHoles; },
    get restridePending() { return restridePending; },
    get rideGround() { return rideGround; },
    get season() { return season; },
    get seasonsActive() { return seasonsActive; },
    get seasonsReady() { return seasonsReady; },
    get state() { return state; },
    get travelOptions() { return travelOptions; },
    get weather() { return weather; },
    get woods() { return woods; },
  });

  // Safe to rerun over built pixels once the quest bridge exists: the quest pass runs once per entry, and old
  // billboard batches are destroyed first.
  // It runs once more when the bridge lands and must not become a quest-change hook, since DFU has none.
  async function standPixelNpcs(entry) {
    if (!entry?.npcs?.length) return;
    const machine = questBridge?.machine ?? null;
    if (!entry.npcQuestPass) {
      entry.npcQuestPass = setupExteriorQuestStaticNpcs(entry.npcs, machine, makeStaticNpcHost);
    }
    for (const b of entry.npcBatches ?? []) {
      const i = entry.batches.indexOf(b);
      if (i >= 0) entry.batches.splice(i, 1);
      entry.flatAnims.remove(b);
      renderer.destroyBatch(b);
    }
    entry.npcBatches = [];
    for (const pn of entry.npcs) {
      pn.standBatch = null;
      if (!pn.active) continue;
      const archive = pn.drawArchive ?? pn.textureArchive, record = pn.drawRecord ?? pn.textureRecord;
      const t = await getTexture(archive);
      if (built.get(`${entry.px},${entry.py}`) !== entry) return;
      if (!t || record >= t.recordCount) continue;
      (entry.placeHold ?? pipeline).uploadRecord(archive, record);
      const size = billboardSize(t, record);
      const centers = [[pn.x, pn.y, pn.z]];
      const batch = renderer.createBillboardBatch(archive, record, size, centers);
      batch._box = flatBatchAabb(centers, size);
      armFlatAnim(batch, t, archive, record, entry.flatAnims, (entry.placeHold ?? pipeline).uploadRecordFrame);
      pn.standBatch = batch;
      entry.npcBatches.push(batch);
      entry.batches.push(batch);
    }
  }

  const restridePending = new Map();

  function restrideTerrain(p, stride, grid = restrideGrid({ woods, px: p.px, py: p.py, stride, samples: p.samples, landform, roads: terrainGen.roads(), sites: _landformSites, climates: _landformClimates, bed: waterOn ? bedBytesOf(p) : null })) {
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }
    renderer.destroyMesh(p.terrain);
    const bed = waterOn ? hostBed(grid, grid.bed) : null;
    p._bed = bed;
    p.terrain = renderer.createTerrainSurface(grid.bed?.positions ?? grid.positions, grid.bed?.normals ?? grid.normals,
      stride === 1 ? TERRAIN_INDICES : TERRAIN_INDICES_LOD); groundEpoch++;
    p.terrain.scorch = wasteScorch(p.wasteR ?? 0);
    const waterIndices = waterOn ? buildWaterIndices(p._dwBytes ?? p.tilemapBytes, stride) : null;
    p.water = waterIndices ? renderer.createWaterSheet(waterIndices, waterSheetOf(bed, p.terrain)) : null;
    p._stride = stride;
    p.groundNormals = labGrass && stride === 1 ? grid.normals : null;
    if (p._dwBytes) dwClipTerrain(p);
    if (stride === 1 && labGrassField) {
      const t = state.pixelTranslation(p.px, p.py);
      labGrassField.invalidate(t[0], t[2], t[0] + TERRAIN_SIZE, t[2] + TERRAIN_SIZE);
    }
  }


  /** @param {{collectLoose?:boolean}} [opts] */
  function destroyPixel(px, py, { collectLoose = true } = {}) {
    const key = `${px},${py}`;
    const p = built.get(key);
    if (!p) return;
    if (p.water) { renderer.destroyWaterSurface(p.water); p.water = null; }
    renderer.destroyMesh(p.terrain);
    if (p.staticBatch) { renderer.destroyMesh(p.staticBatch); p.staticBatch = null; }
    renderer.gl.deleteTexture(p.tilemapTex);
    gatherHost?.onDestroyed(p);
    for (const b of p.batches) renderer.destroyBatch(b);
    for (const w of p.windmills ?? []) { w.hum?.stop(); w.hum = null; }
    trees.released(p);
    if (deepWaters) deepWaters.destroyed(p);
    if (dwDecor) dwDecor.destroyed(p);
    if (oceanHoles) oceanHoles.destroyed(p);
    if (collectLoose) for (const r of [...(_dwRubble.get(p) ?? [])]) dwFreeRubble(r);
    else if (_dwRubble.has(p)) { _dwRubbleCarry.set(key, _dwRubble.get(p)); _dwRubble.delete(p); }
    if (!collectLoose && p.samples) {
      _groundBefore.delete(key);
      if (_groundBefore.size >= 64) _groundBefore.delete(_groundBefore.keys().next().value);
      _groundBefore.set(key, p.samples);
    }
    if (collectLoose && _dwGuards.has(key)) { for (const h of _dwGuards.get(key)) h.destroy(); _dwGuards.delete(key); }
    if (p.dwTerrain) { renderer.destroyWaterSurface(p.dwTerrain); p.dwTerrain._dead = true; p.dwTerrain = null; }
    if (p.personBatches) for (const b of p.personBatches.values()) renderer.destroyBatch(b);
    collider.removeBucket(key);
    for (const g of p.cityGates ?? []) collider.removeBucket(g.bucketKey);
    for (let i = buildingDoors.length - 1; i >= 0; i--) {
      if (buildingDoors[i].pixelKey === key) { buildingDoors.splice(i, 1); doorGeneration += 1; }
    }
    if (collectLoose) {
      if (p.wodSpawners && wodSlots.has(key)) {
        const t = state.pixelTranslation(px, py, _wodT);
        const piles = droppedLoot.takePixel(key, (pile) => pile.unsaved && !pile.owner).map((pile) => ({ items: pile.items, local: [pile.pos[0] - t[0], pile.pos[1] - t[1], pile.pos[2] - t[2]], archive: pile.archive, record: pile.record }));
        carryWodSite(p, key, { piles });
      }
    } else {
      if (p.wodSpawners || p.privateersHold) carryWodSite(p, key, { hold: p.privateersHold?.state ?? null });
    }
    if (collectLoose) droppedLoot.collectPixel(key);
    if (collectLoose) droppedTorches.collectPixel(key);
    if (collectLoose) { cityGuards.collectPixel(key); exteriorFoes.collectPixel(key); }
    if (collectLoose && p.privateersHold) { p.privateersHold.state.gone = true; for (const f of p.privateersHold.state.foes) exteriorFoes.removeFoe(f); }
    built.delete(key); p.placeHold?.release();
  }

  const state = new StreamingWorldState(fogDistance); pipeline.keepPlaces('pixel', (2 * state.terrainDistance + 1) ** 2);
  const {
    ARRIVAL_LIFT, ARRIVAL_REACH, OBSTRUCTED_ABOVE, _sceneCache, _streamedLanding, anchorLanding, boardOrDisembark,
    loadingLineNow, loadingPlaceNow, placeHere, positionPlayerAtLocationEntrance, shipPermanentScenes,
    shipTransportMode, spendRestrides, teleportPrompt, teleportTo, tvSeaY,
  } = createStreamWorld({
    _teleportToPixel, applyWeather, bedBytesOf, built, cacheExteriorScene, climateAt, deepWaters,
    enterLinkedBankCabin, fieldXZ, groundFrameHeight, landform, locationIndex, madeSay, maps, placeAtPixel,
    playerTravelPixel, restandHeight, restridePending, restrideTerrain, routByJump, scaleOf, shownWeather, state,
    strideFor, terrainGen, waterOn, weatherOverride, weatherStale, worldMoveBusy,
    get _loading() { return _loading; },
    get _loadingDest() { return _loadingDest; },
    get _partyWaitLine() { return _partyWaitLine; },
    get _questLoc() { return _questLoc; },
    get _recalling() { return _recalling; }, set _recalling(v) { _recalling = v; },
    get _respawning() { return _respawning; },
    get _teleporting() { return _teleporting; }, set _teleporting(v) { _teleporting = v; },
    get _traveling() { return _traveling; },
    get _unstreamedLanding() { return _unstreamedLanding; }, set _unstreamedLanding(v) { _unstreamedLanding = v; },
    get _wodInside() { return _wodInside; }, set _wodInside(v) { _wodInside = v; },
    get arenaBouts() { return arenaBouts; },
    get cam() { return cam; },
    get captainLedger() { return captainLedger; },
    get caravanDoorLanding() { return caravanDoorLanding; },
    get droppedLoot() { return droppedLoot; },
    get droppedTorches() { return droppedTorches; },
    get modes() { return modes; },
    get ohAbyss() { return ohAbyss; },
    get player() { return player; },
    get playerSpawned() { return playerSpawned; }, set playerSpawned(v) { playerSpawned = v; },
    get playerTicker() { return playerTicker; },
    get sdSay() { return sdSay; },
    get setTransportModeHere() { return setTransportModeHere; },
    get townTalk() { return townTalk; },
    get veilRefused() { return veilRefused; },
    get walkMode() { return walkMode; },
    get wildTeleportRefused() { return wildTeleportRefused; },
    get wildTravelGate() { return wildTravelGate; },
    get wildTravelPaid() { return wildTravelPaid; },
  });
  const queue = state.init(startPixel.x, startPixel.y);
  if (wod) wodSlots.step(startPixel.x, startPixel.y, state.terrainDistance, StreamingWorldState.onMap);
  _wodArrival = wodArrivalOf(queue);
  if (_homeLayoutsAsk) {
    status('reading the towns of the homes');
    const ask = _homeLayoutsAsk;
    const heard = await Promise.race([ask, new Promise((res) => setTimeout(() => res(null), HOME_LAYOUTS_WAIT_MS))]);
    _homeLayoutsAsk = null;
    const landing = takeHomeLayouts(heard);
    if (landing) await landing;
    else {
      ask.then((late) => { if (_serverLayoutRecords === null) takeHomeLayouts(late); });
      askHomeLayoutsAgain(1);
    }
  }
  let building = false;

  let _seasonDay = Math.floor(skyMinutes() / MINUTES_PER_DAY);
  // While set, the season reads from the latched `_seasonDay`, so building the arrival pixel cannot flip back to
  // the departure season.
  let _seasonStraightening = false;

  let _seasonHoldKey = null;

  const first = bootLoad().teleports ? null : queue.shift();
  if (first) status(`building player pixel ${startPixel.x},${startPixel.y}`);
  const playerPixel = first ? await awaitedBuild(first.px, first.py) : null;

  const cam = { pos: [TERRAIN_SIZE / 2, (playerPixel?.centerHeight ?? 0) + 40, TERRAIN_SIZE / 2], yaw: Math.PI, pitch: -0.1 };
  const lookFilter = new LookFilter();
  const moveAxes = new MoveAxes();
  const cameraRecoiler = new CameraRecoiler(); const doorToken = createDoorToken({ minter: () => identityMinter, session: () => online, modes: () => modes, player: () => player });
  const headBobber = new HeadBobber();
  const climbFeel = createClimbFeelHost(() => player, cam, lookFilter, { audio, strain: (r) => playerClimbStrain(playerEntity, r) });

  const setTransportModeHere = (mode) => mountRig.setMode(mode);
  let rightHeld = false;
  let swingKeyLatch = false;
  let swipeHeld = false;
  let _tapArmed = 0, _tapPoint = null, _tapDir = null, _tapLockOnly = false;
  let _tapClick = false;
  let _lastProj = null, _lastView = null, _lockChest = null;
  const frameProject = createFrameProjector(canvas, worldViewportRect, (take) => take(_lastProj, _lastView));
  const lockOn = createLockOn();
  const shotMode = params.has('shot');
  const walkMode = params.has('play') || (!params.has('fly') && !shotMode);
  const startKey = `${startPixel.x},${startPixel.y}`;
  const player = new PlayerMotor(collider, motorStats(playerEntity, () => (modes?.mode ?? 'exterior') === 'exterior'), { jumpBoost: () => jumpSpeedMultiplier(playerEntity), enhancedJumping: () => isEnhancedJumping(playerEntity), carriedWeight: () => carriedWeight(playerEntity), travelling: () => travellingOutdoors(), climbing: climbingDeps(playerEntity, (l) => townTalk?.say(l)), parkour: parkourDeps(playerEntity, (l) => townTalk?.say(l), { hold: () => !!gatherHost && (gatherHost.acting() || !!gatherHost.target) }) });
  let _inExhaustion = false;
  let _exhaustedBox = null;
  const exhaustedShowing = () => !!_exhaustedBox && !_exhaustedBox.done && townTalk.containsOverlay(_exhaustedBox);
  function onExhaustedExterior() {
    if (_inExhaustion || exhaustedShowing()) return;
    _inExhaustion = true;
    try {
      const out = exhaustionOutcome({
        enemiesNearby: areEnemiesNearby([...(cityGuards?.guards ?? []), ...(exteriorFoes?.foes ?? [])]),
        swimming: !!player.isPlayerSwimming, entity: playerEntity,
        day: !isNight(minuteNow()), inside: false,
      });
      if (out.kind === 'drown') { townTalk.say(out.line); hurtPlayer(playerEntity, out.damage, { bypassShield: true }); return; }
      if (out.kind === 'spent') { townTalk.say(out.line); hurtPlayer(playerEntity, out.damage, { bypassShield: true }); return; }
      if (csaRuntime) csaCall(() => csaRuntime.OnPlayerDeath());
      const lines = ['You collapse from exhaustion.'];
      _exhaustedBox = new ActionTextBox(lines);
      townTalk.pushOverlay(_exhaustedBox);
      if (out.kind === 'rest') {
        markOutCold(playerEntity);
        playerTicker.advance(60);
        runEncounterTick(walkMode && playerSpawned ? player.pos : cam.pos, true);
        playerEntity.health = Math.min(playerEntity.maxHealth, playerEntity.health + out.health);
        playerEntity.fatigue = Math.min(maxFatigue(playerEntity), (playerEntity.fatigue ?? 0) + out.fatigue);
        playerEntity.magicka = Math.min(playerEntity.maxMagicka ?? Infinity, (playerEntity.magicka ?? 0) + out.magicka);
        tallySkill(playerEntity, SKILLS.Medical);
        surfacePlayer();
      }
    } finally { _inExhaustion = false; }
  }
  const drainExteriorFatigue = (n) => {
    if (n <= 0) return;
    playerEntity.fatigue = clampFatigue(playerEntity, (playerEntity.fatigue ?? 0) - n);
    surfacePlayer();
    if (playerEntity.fatigue <= 0 && playerEntity.health > 0) onExhaustedExterior();
  };
  const survivalEnvNow = () => {
    const m = _mode();
    const feet = walkMode && playerSpawned ? player.pos : cam.pos;
    const wm = skyMinutes();
    const weather = shownWeather();
    const lyc = liveLycanthropy(playerEntity);
    const hour = (((wm % 1440) + 1440) % 1440) / 60;
    const sheltered = m === 'exterior' && !!playerEntity.isResting && !!camps.tentNear(feet);
    return {
      climateIndex: maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),
      month: dateFromClassicMinutes(wm).month, hour, weather, falling: fallingWeather(weather),
      insideBuilding: m === 'interior', insideDungeon: m === 'dungeon',
      inSunlight: m === 'exterior' && sunlit({ hour, weather, sheltered }),
      swimming: m === 'exterior' && !!(walkMode && playerSpawned && player.isPlayerSwimming), transport: !!player.riding,
      submerged: m === 'exterior' && !!dwPlayer?.submerged,
      byFire: m === 'exterior' && camps.byFire(feet), sheltered,
      resting: !!playerEntity.isResting, sleeping: playerEntity.isResting && !playerEntity.isLoitering ? (playerEntity.restKind ?? 'rough') : null,
      lycanthrope: !!lyc, beastForm: !!lyc?.isTransformed,
      fireResist: elementalResistanceChance(playerEntity, ELEMENTS.Fire), frostResist: elementalResistanceChance(playerEntity, ELEMENTS.Frost),
    };
  };
  const playerTicker = createPlayerTicker(playerEntity, {
    isInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    onExhausted: onExhaustedExterior,
    survivalEnv: () => (_mode() === 'dungeon' ? (playerEntity.isResting ? modes?.dungeonCtx?.survivalEnvNow?.() ?? null : null) : survivalEnvNow()),
    say: (msg, delay) => townTalk.say(msg, delay),
    onLevelUp: () => {
      console.log('[player] You have gained a level!');
      announceLevelUp(playerEntity, {
        say: (m) => townTalk.say(m),
        open: () => townTalk.showOverlay(makeCharSheetWindow()),
      });
    },
  });
  setDeathPresenter(() => {
    poiEditorLeave?.('back');
    if (csaRuntime) csaCall(() => csaRuntime.OnPlayerDeath());
    if (!(townTalk.overlay instanceof DeathScreen)) {
      _deathWasOnline = _onlineWorldSession();
      townTalk.showOverlay(new DeathScreen({ eyeHeight: player.eye[1] - player.pos[1], capsuleHeight: player.height, onReset: () => (legacyDeathReset() || (_deathWasOnline ? respawnOnlinePlayer() : endRunToTitleMenu(renderer))), rises: () => legacyHost?.willRise() ?? false }));
      // The journey stop runs after the death screen shows and inside a try, so a throw cannot leave a dead player
      // with no screen.
      try { travelOptions?.messages.pauseTravel(); } catch (e) { console.error('[travel] the journey did not stop at the death:', e?.message ?? e); }
    }
  });
  setAvoidDeathHook(() => {
    if (!avoidDeath(activeMemberships(playerEntity), { submerged: !!dwPlayer?.submerged })) return false;
    townTalk.say(avoidDeathText());
    return true;
  });

  _spawnClock = () => Math.floor(playerTicker.classicMinutes);
  const gameDaysNow = () => Math.floor(playerTicker.classicMinutes / 1440);

  let _musicLoc = null;
  let _wasInLocationRect = false;
  const {
    _holidayText, _inAnyLocationRect, _musicInLocationRect, _musicLocationIndex, _musicLocationType, _nearRoad,
    musicDirector, stillAt,
  } = createMusicPlaceWorld({
    cam, locationIndex, player, playerTravelPixel, state, terrainGen, walkMode,
    get _musicLoc() { return _musicLoc; },
    get _wasInLocationRect() { return _wasInLocationRect; },
  });
  ensureAudio(fetchBytes);
  let talkEngineRef = null;
  const undiscoverBuildingHere = (buildingKey, buildingName) => undiscoverBuilding(
    `${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`, buildingKey, true, buildingName ?? null);
  function homesLearned() {
    try {
      const n = questBridge?.machine?.reseatHomedSites?.() ?? 0;
      if (n) console.log(`[quest] ${n} quest site(s) chosen again: their building is a player's home now`);
    } catch (e) { console.error('[quest] homed sites:', e?.message ?? e); }
  }
  function questSiteMovedHere(place, was) {
    const town = `${was?.regionIndex ?? -1}:${was?.locationName ?? ''}`;
    const had = getDiscoveredBuilding(town, was?.buildingKey);
    const marked = !!had && had.displayName === was.buildingName;
    undiscoverBuilding(town, was?.buildingKey, true, was?.buildingName ?? null);
    const b = marked ? place.siteBuilding?.(questBridge?.machine?.deps?.world ?? null) : null;
    if (b) discoverBuilding(town, { ...b, name: '' }, place.siteDetails.buildingName, questBuildingSource);
  }
  // `topicTree` and `_questLoc` are declared below this object, so they are read inside closures only.
  const questBuildingSource = {
    currentMapID: () => _questLoc()?.mapTableData?.mapId ?? 0,
    isBuildingQuestResource: (mapID, buildingKey) => topicTree.isBuildingQuestResource(mapID, buildingKey),
    ownsHouse: (buildingKey) => isHouseOwned(playerEntity.houses ?? [], _questRegionIndex(), buildingKey),
  };
  const townTalk = createTownTalk({
    talkEngine: () => talkEngineRef,
    renderer, canvas, fetchBytes, playerEntity, palette,
    livingTalk: { refuses: (person) => person?.living?.town?.refuses(person) ?? null, talked: (person) => person?.living?.town?.talked(person), caught: (person) => person?.living?.town?.caught?.(person),
      regard: (person) => regardBadge(person?.living?.town?.regardCard?.(person) ?? null),
      friendsMade: () => friendCards(livingRelations.friendsMade(), livingTownOfId, legacyTopicRows),
      kin: (person, talk) => legacyMeetKin(person, talk),
      offers: (person, talk) => (livingWorldOn() ? caravanHostOf().offers(person, talk) || (_mode() === 'dungeon' && !!livingDivers?.offers(person, talk)) : false) },
    legacyTopics: (person) => legacyTopicRows(person),
    livingTone: (person, taste) => person?.living?.town?.toned?.(person, taste),
    regionIndex: () => _questRegionIndex(),
    onCrime: () => _crimeResponse(),
    onBuildingList: (buildings) => npcSession.buildQuestorPool(buildings),
    questBuildingSource,
    otherOverlayActive: () => modes?.overlayHeld ?? false,
    otherHudCovered: () => modes?.hudCovered ?? false,
    keysLive: () => _worldKeysLive,
    vampireFeed: { showBox: (b) => showQuestBox(b), showWindow: (w) => mountWindow(w) },
  });
  townTalk.ensureLoaded();
  let staffTeleportClient = null, staffTeleportHeld = false;
  let _staffGlyphs = [];
  // The key includes the relay address, so each relay has its own hub-shard flag.
  const HUB_SHARDS_SEEN_KEY = 'dfjs.hubShards';
  const hubShardsSeenKey = () => `${HUB_SHARDS_SEEN_KEY}@${online?.url ?? ''}`;
  const channelLinkRoom = (room) => {
    if (!isChannelBus(room)) return room;
    let seen = null;
    try { seen = appStorage()?.getItem?.(hubShardsSeenKey()) ?? null; } catch { seen = null; }
    return seen === '1' ? (shardOf(room, storedSession(appStorage())?.id) ?? room) : room;
  };
  let relayCfgLink = null, relayCfgTab = null;
  let findTab = null;
  const gamePaused = () => staffTeleportHeld || townTalk.overlayActive || (modes?.overlayHeld ?? false);
  _dwOverlayUp = () => gamePaused();
  preloadCharSheetArt({ renderer, fetchBytes, palette });
  warmLevelUpWindow();
  preloadBookArt({ renderer, fetchBytes, palette });
  preloadQuestJournalArt({ renderer, fetchBytes, palette });
  preloadTransportArt({ renderer, fetchBytes, palette });
  const mountRig = createMountRig({
    renderer, canvas, fetchBytes, palette, audio,
    player, playerEntity,
    showOverlay: (w) => townTalk.showOverlay(w),
    onShip: () => boardOrDisembark(),
    paused: () => gamePaused(),
    ridingVolumeScale: () => (_travelSoundsOff ? 0 : 1),
    shipLocation: () => { const loc = _questLoc(); return loc ? { locationLoaded: true, portTown: (loc.ether ? loc.etherKind === 'port' : modSetting('travel-options', 'Enabled') === true ? hasPortFor(loc.mapTableData?.mapId) : (loc.exterior?.exteriorData?.portTownAndUnknown ?? 0) !== 0), onShip: isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel()) } : { locationLoaded: false, onShip: false }; },
    lookPitch: () => cam.pitch, lookYaw: () => cam.yaw, groundHeightAt: (x, z) => heightAt(x, z),
    enhancedRiding: () => (rrRidingOn() ? { terrainFollowing: rrRidingSetting('followTerrainEnabled') === true, softenFollow: rrRidingSetting('followTerrainSoftenFactor') ?? 8 } : null),
    horseCart: () => hccRuntimeOn(),
    surfaceKind: () => _lastFootstepKind, foesNear: () => areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]), horseBreath: () => upkeep.bar(player.transportMode),
  });
  setRrHostSeams({ inTown: () => _isPlayerInTownStrict(), transportMode: () => player.transportMode, riding: () => player.riding });
  preloadPauseFlowArt({ renderer, fetchBytes, palette }).catch((e) => console.warn('[pause] pause/controls art unavailable:', e?.message ?? e));
  const openBookHook = makeOpenBookHook({ fetchBytes, showReader: (w) => { if (!townTalk.overlayActive || townTalk.overlayDone) townTalk.showOverlay(w); } });
  let hudArt = null;
  loadHud({ fetchBytes, ImgFile, palette, renderer }).then((a) => { hudArt = a; })
    .catch((e) => console.error('[hud]', e));
  setClassicDialSource({ fetchBytes, palette, entity: () => playerEntity });
  setDialOpenHook(() => refreshClassicDial());
  refreshClassicDial();
  initEscortFaces({
    fetchBytes, palette, renderer,
    getFactionData: (id) => _questStore()?.dict.get(id) ?? null,
  });
  preloadInventoryArt({ renderer, fetchBytes, palette });
  preloadChargenArt({ renderer, fetchBytes, palette });
  preloadMessageBoxArt({ renderer, fetchBytes, palette });
  preloadRestArt({ renderer, fetchBytes, palette });
  preloadTravelMapArt({ renderer, fetchBytes, palette })
    .catch((e) => console.warn('[travelmap] classic travel map art unavailable:', e?.message ?? e));
  if (tamrielTraceOn()) {
    preloadTamrielTrace({ fetchBytes, palette }).then((trace) => {
      if (!trace) { console.warn('[tamriel] the picture traced to nothing; the authored continent stands'); return; }
      const fit = fitBayToPicture({ bayLand: (x, y) => !isWaterPixel(maps.getClimateIndex(x, y), woods.getHeightMapValue(x, y)), trace });
      const fitPx = fit ? { ox: fit.ox * fit.ppu, oy: fit.oy * fit.ppu, ppu: fit.ppu } : null;
      terrainGen.setTamriel({ trace, fit: fitPx });
      StreamingWorldState.frame = tamrielLand ? tamrielFrameInBay() : null;
      console.log(`[tamriel] the picture traced: ${trace.land.reduce((n, v) => n + v, 0)} land pixels; the Bay fitted at picture (${fit?.ox}, ${fit?.oy}) x${fit?.ppu}, ${fit ? Math.round((100 * fit.score) / fit.cells) : 0}% of its cells and ${fit ? Math.round((100 * fit.seam) / fit.edge) : 0}% of its edge agreeing`);
    }).catch((e) => console.warn('[tamriel] TMAP00I0/TAMRIEL2 unavailable; the authored continent stands:', e?.message ?? e));
  }
  preloadTravelControlArt({ renderer, fetchBytes, palette }).catch(() => {});
  preloadSpellbookArt({ renderer, fetchBytes, palette })
    .catch((e) => console.warn('[spellbook] classic spellbook art unavailable:', e?.message ?? e));
  preloadPaperDollArt({ renderer, fetchBytes, palette, getTexture }, { where: paperDollWhere() });
  preloadPrisonScreenArt({ renderer, fetchBytes, palette })
    .catch((e) => console.warn('[court] prison screen art unavailable:', e?.message ?? e));
  preloadCourtScreenArt({ renderer, fetchBytes, palette })
    .catch((e) => console.warn('[court] court screen art unavailable:', e?.message ?? e));
  if (playerEntity.chargenDone) seedStartingEquipment(playerEntity);
  let spellsByIndex = null;
  // A save load awaits this promise when `spellsByIndex` is unset, so saved stock spells resolve against
  // SPELLS.STD.
  const _magicRegistries = loadMagicRegistries(bootReads().fetchBytes).then((r) => {
    spellsByIndex = spellsByIndex ?? r.spellsByIndex;
    const back = resolvePendingSpells(playerEntity, spellsByIndex);
    if (back) console.info(`[save] ${back} held spell(s) resolved once SPELLS.STD landed`);
    return r;
  });
  wireInfectionVideos(renderer, {
    textAt: (id) => townTalk.lines(id),
    factionDict: () => townTalk.factionDict ?? null,
    transferToCemetery: transferToCemeteryArm,
    cancelRest: cancelRestArm,
  });
  // The game-start quest init waits for the quest bridge: it sets `_questStartPending` and runs again once the
  // bridge exists.
  let _questStartPending = false, _questStarted = false;
  const questInitAtGameStart = () => {
    if (_questStarted) return;
    if (!questBridge) { _questStartPending = true; return; }
    _questStarted = true;
    questBridge.initAtGameStart();
    startTutorialTour();
    betterAmbience.onStartGame();
    reportModCompatibilityIssues({ showText: (lines) => messageBox(lines) });
  };
  const { _tactDoorSpots, rideOut, seaTest, shiftedDoor, spawnOutsideHold, testEntry, testPreset } = createWorldProbes({
    _teleportToPixel, buildingDoors, cam, collider, heightAt, inFlight, locationLandingFor, params, player, queue,
    setTransportModeHere, startPixel, state, townTalk, tvSeaLandAlong, tvSeaY,
    get ARRIVAL_LIFT() { return ARRIVAL_LIFT; },
    get ARRIVAL_REACH() { return ARRIVAL_REACH; },
    get building() { return building; },
    get csa() { return csa; },
    get csaCall() { return csaCall; },
    get csaPixelAt() { return csaPixelAt; },
    get csaRuntime() { return csaRuntime; },
    get csaTerrainOf() { return csaTerrainOf; },
    get doorGeneration() { return doorGeneration; },
    get naval() { return naval; },
    get navalIsWater() { return navalIsWater; },
    get navalOn() { return navalOn; },
    get rideOutWanted() { return rideOutWanted; }, set rideOutWanted(v) { rideOutWanted = v; },
    get seaTestStage() { return seaTestStage; }, set seaTestStage(v) { seaTestStage = v; },
    get seaTestWanted() { return seaTestWanted; }, set seaTestWanted(v) { seaTestWanted = v; },
  });
  if (!playerEntity.chargenDone && params.has('test') && !testPreset) {
    console.warn(`[testroom] no preset "${params.get('test')}" - the wizard stands`);
  }
  if (testEntry?.sea) enableTestSea();
  let rideOutWanted = false;
  let seaTestWanted = false, seaTestStage = 0;
  createTestPresetWorld({
    getTexture, legacyReady, legacyRealmBirth, palette, params, questInitAtGameStart, realmBirth, realmLost, realmNew,
    renderer, testEntry, testPreset, townTalk,
    get legacyHost() { return legacyHost; },
    get rideOutWanted() { return rideOutWanted; }, set rideOutWanted(v) { rideOutWanted = v; },
    get seaTestWanted() { return seaTestWanted; }, set seaTestWanted(v) { seaTestWanted = v; },
    get spellsByIndex() { return spellsByIndex; }, set spellsByIndex(v) { spellsByIndex = v; },
  });
  const droppedLoot = createDroppedLoot({ renderer, getTexture, uploadRecordFrame });
  const lootLines = createLootLines(renderer.gl);
  const npcMarks = createNpcMarks(renderer.gl), streetMarkCtx = { get dict() { return _questStore()?.dict ?? null; }, building: null,
    offersWork: (pn) => npcSession.isNpcOfferingQuest(pn._mwSeed ??= staticNpcData(pn, { locationIndex: _questLoc()?.locationIndex ?? 0 }).nameSeed) };
  const dropFeet = () => {
    const p0 = walkMode ? [...player.pos] : [...cam.pos];
    const d = collider.raycast(p0, [0, -1, 0], 10);
    if (Number.isFinite(d)) p0[1] -= d;
    return p0;
  };
  droppedLoot.physical.attach({
    collider: () => collider,
    corpses: () => [...exteriorFoes.physicalCorpses(), ...cityGuards.physicalCorpses()],
    identity: () => playerEntity,
    getQuest: (uid) => questBridge?.machine.getQuest(uid) ?? null,
    took: (moved, who) => showPickups(moved, who),
    say: (l) => townTalk.say(l),
    revealMap() { return useHooks.revealMap(); },
    paused: () => !!gamePaused(),
  });
  let _topicsKey = false;
  let _talkPlayerPos = () => null;
  let _portDocksWait = null;
  function syncTopics() {
    let cur = null;
    for (const p of built.values()) {
      const t = state.pixelTranslation(p.px, p.py);
      const lx = cam.pos[0] - t[0], lz = cam.pos[2] - t[2];
      if (lx >= 0 && lz >= 0 && lx < TERRAIN_SIZE && lz < TERRAIN_SIZE) { cur = p; break; }
    }
    const key = cur ? `${cur.px},${cur.py}` : null;
    if (key === _topicsKey) {
      if (_portDocksWait && cur && docksBerthOf(_portDocksWait)) { const loc = _portDocksWait; _portDocksWait = null; townTalk.setPorts(portPlacesOf(cur, loc)); }
      return;
    }
    _topicsKey = key;
    const dfLocation = key ? locationIndex.get(key) : null;
    _musicLoc = dfLocation ?? null;
    if (travelOptions) {
      travelOptions.onMapPixelChanged(playerTravelPixel());
      const _region = _questRegionIndex();
      if (_travelRegionSeen !== null && _region !== _travelRegionSeen) travelOptions.onRegionIndexChanged();
      _travelRegionSeen = _region;
    }
    if (rrEnabled()) { const _px = playerTravelPixel(); for (const line of rrFortProximityLines(_px.x, _px.y)) townTalk.say(line, 5); }
    if (dfLocation) setLastLocationKeyTo(dfLocation.regionIndex, dfLocation.locationIndex ?? 0);
    if (dfLocation) {
      discoverLocation(dfLocation.mapTableData.mapId, {
        regionName: maps.getRegionName(dfLocation.regionIndex), locationName: dfLocation.name,
      });
    }
    if (!cur || !dfLocation || !cur.locBlocks) { _talkPlayerPos = () => null; townTalk.setTopics(null); return; }
    const { px, py } = cur;
    const lo = cur.locOrigin;
    _talkPlayerPos = () => {
      const t = state.pixelTranslation(px, py);
      const pos = walkMode && playerSpawned ? player.pos : cam.pos;
      return [pos[0] - t[0] - lo[0], pos[1] - t[1] - lo[1], pos[2] - t[2] - lo[2]];
    };
    townTalk.setTopics({
      exteriorBuildings: dfLocation.exterior.buildings,
      locationIndex: dfLocation.locationIndex ?? 0,
      mapId: dfLocation.mapTableData?.mapId ?? 0,
      blocks: cur.locBlocks,
      doors: buildingDoors.filter((e) => e.pixelKey === key).map((e) => ({
        dfBlock: e.dfBlock, recordIndex: e.recordIndex,
        position: [e.door.matrix[12] - lo[0], e.door.matrix[13] - lo[1], e.door.matrix[14] - lo[2]],
      })),
      locationName: dfLocation.name,
      regionName: maps.getRegionName(dfLocation.regionIndex),
      regionIndex: dfLocation.regionIndex,
      playerPos: () => _talkPlayerPos(),
      yards: cur.merchantYards ?? null,
      ports: portPlacesOf(cur, dfLocation),
    });
    _portDocksWait = docksWaitOf(dfLocation, cur?.px, cur?.py);
  }
  function portPlacesOf(p, dfLocation) {
    const berth = dfLocation && p?.locOrigin ? docksBerthOf(dfLocation) : null;
    const docks = berth ? sceneToLocationXZ(berth, state.pixelTranslation(p.px, p.py), p.locOrigin) : null;
    return portPlaceRows(p?.portSites, SHIPYARD_LAYOUT.points.crewmaster, docks, dfLocation?.name);
  }
  function docksBerthOf(dfLocation) {
    try { return harbourBook.get(`port:${maskMapId(dfLocation.mapTableData?.mapId ?? 0)}`)?.harbour?.berths?.[0]?.pos ?? null; } catch { return null; }
  }
  function docksWaitOf(dfLocation, px, py) {
    if (!dfLocation || docksBerthOf(dfLocation)) return null;
    try { return csaIsPortTown(px, py) ? dfLocation : null; } catch { return null; }
  }
  const talkBuildingCompassDirection = (buildingKey) => buildingCompassDirection({
    listBuildings: townTalk.directory,
    playerPos: _talkPlayerPos(),
    isPlayerInside: (modes?.mode ?? 'exterior') !== 'exterior',
    currentBuildingKey: modes?.interiorBuilding?.buildingKey ?? 0,
  }, buildingKey);
  surfacePlayer();
  const _livePersons = [];
  // The pool is read at call time because `enchantFoes` is declared further down.
  const town = createTownScratch({ areEnemiesNearby, foes: () => enchantFoes() });
  const personTextureKey = createPersonTextureKeys();
  const bloodMarks = createBloodMarks({ renderer, collider: () => collider, settings: bloodDecalDeps });
  const hitEffects = createHitEffects({ renderer, getTexture, uploadRecordFrame, marks: bloodMarks });
  const droppedTorches = createDroppedTorches({
    renderer, audio, getTexture, uploadRecordFrame, collider: () => collider,
    foes: () => [...cityGuards.guards.filter((g) => !g.defender), ...exteriorFoes.foes.filter((f) => !sparedByPlayer(f))], foeSinks: (f) => foeSinks(f), makeEnemiesHostile: () => _makeEnemiesHostile(),
    entity: playerEntity, camera: () => ({ pos: player.eyeAt(), feet: player.pos, yaw: cam.yaw, pitch: cam.pitch,
      forward: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)], right: [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], up: [0, 1, 0] }),
    inside: () => false, waterLevel: () => null, pixelKeyAt: () => `${playerTravelPixel().x},${playerTravelPixel().y}`, say: (l) => townTalk.say(l),
  });
  let _torchesMode = 'exterior';
  const _hearthT = [0, 0, 0];
  const _hearthStore = [];
  const _hearthOut = [];
  const hearthsNear = () => {
    let n = 0;
    const eye = walkMode && playerSpawned ? player.pos : cam.pos;
    for (const p of built.values()) {
      if (!p.hearths?.length) continue;
      const t = state.pixelTranslation(p.px, p.py, _hearthT);
      for (const h of p.hearths) {
        const x = h[0] + t[0], y = h[1] + t[1], z = h[2] + t[2];
        if (Math.abs(x - eye[0]) > HEARTH_NEAR || Math.abs(z - eye[2]) > HEARTH_NEAR) continue;
        const e = _hearthStore[n] ?? (_hearthStore[n] = { x: 0, y: 0, z: 0, foot: 0, w: 0, h: 0 });
        e.x = x; e.y = y; e.z = z;
        e.foot = h[3] + t[1]; e.w = h[4]; e.h = h[5];
        _hearthOut[n] = e;
        n++;
      }
    }
    _hearthOut.length = n;
    return _hearthOut;
  };
  const camps = createCamps({
    renderer, getTexture, uploadRecordFrame, meshes: { getGpuMesh, cpuModels }, entity: playerEntity,
    hearths: hearthsNear,
    camera: () => ({ feet: walkMode && playerSpawned ? player.pos : cam.pos, yaw: cam.yaw }), collider: () => collider,
    place: () => ({ insideBuilding: _mode() === 'interior', insideDungeon: _mode() === 'dungeon', inTown: _isPlayerInTownStrict(), enemiesNearby: areEnemiesNearby(exteriorFoePool(), { resting: true }), inWater: !!player.isPlayerSwimming }),
    pixelKeyAt: () => `${playerTravelPixel().x},${playerTravelPixel().y}`, say: (l) => townTalk.say(l), showOverlay: (w) => townTalk.showOverlay(w),
    openRest: () => { townTalk.closeOverlay(); toggleRest(); },
    advanceMinutes: (n) => { playerTicker.advance(n); runEncounterTick(walkMode && playerSpawned ? player.pos : cam.pos, true); },
    selfId: () => online?.id ?? null, onChanged: () => { _foesFullAt = -Infinity; },
    fieldCook: () => fieldCookNow(),
    deck: { at: (pos) => campDeckAt(pos), resolve: (ref) => campDeckResolve(ref) },
  });
  let _portalRestores = 0; const portalGates = createPortalGates({
    renderer, audio, toScene: (p) => campToScene(p), toWire: (p) => campToWire(p),
    destOf: (x, y) => {
      const s = travelLocationSummaryAt(mapDict, x, y);
      const loc = s ? maps.getLocation(s.regionIndex, s.mapIndex) : null;
      return loc?.name ? { pixel: { x, y }, name: loc.name } : null;
    },
    groundAt: (s) => { const d = collider.surfaceHit([s[0], s[1] + PORTAL_REGROUND, s[2]], [0, -1, 0], PORTAL_REGROUND * 2)?.dist; return Number.isFinite(d) ? s[1] + PORTAL_REGROUND - d : null; },
    onEnter: (g) => portalArrive(g),
    onRefused: (hold) => townTalk.say(PORTAL_HOLD_TEXT[hold]),
  });
  function workbenchHere() {
    if (_mode() !== 'exterior') return modes?.workbenchHere?.() ?? null;
    return merchantYards?.workbenchNear?.(walkMode && playerSpawned ? player.feetAt() : null) ? YARD_BENCH : null;
  }
  function standSavedOuterCamps(extras) {
    const outer = extras?.world?.outerCamps;
    if (!Array.isArray(outer)) return;
    const savedScale = scaleOf(extras.terrainScale);
    const rows = savedScale === STREAMING_TERRAIN_SCALE && !landform ? outer : outer.map((r) => {
      const p = r?.pos;
      if (!Array.isArray(p)) return r;
      const [x, z] = state.localFromWorld(p[0], p[2]);
      return { ...r, pos: [p[0], restandHeight(p[1], x, z, savedScale), p[2]] };
    });
    camps.dropOwn(); camps.restore(rows, campFromNatives);
  }
  let _hccDirty = false;
  let _hccSettingsKey = null, _hccSettingsAt = -Infinity;
  let wagonRiders = null;
  let _driverSeat = null, _driverBodySeat = null;
  const {
    HCC_VENDOR, campFromNatives, campToNatives, campToRecord, campToScene, campToWire, cookFireHere, fieldCookNow,
    hcc, hccActionPressed, hccForward, hccOn, hccParkTick, hccPlayerCentre, hccRuntimeOn, hccSettings, hccThreats,
    hccTick,
  } = createHorseCartWorld({
    cam, camps, collider, cpuModels, gamePaused, getGpuMesh, groundFrameHeight, player, profBook, renderer, state,
    walkMode,
    get _driverBodySeat() { return _driverBodySeat; }, set _driverBodySeat(v) { _driverBodySeat = v; },
    get _driverSeat() { return _driverSeat; }, set _driverSeat(v) { _driverSeat = v; },
    get _hccDirty() { return _hccDirty; }, set _hccDirty(v) { _hccDirty = v; },
    get _hccSettingsAt() { return _hccSettingsAt; }, set _hccSettingsAt(v) { _hccSettingsAt = v; },
    get _hccSettingsKey() { return _hccSettingsKey; }, set _hccSettingsKey(v) { _hccSettingsKey = v; },
    get _hiddenPeers() { return _hiddenPeers; },
    get _loading() { return _loading; },
    get _mode() { return _mode; },
    get _parkRoom() { return _parkRoom; }, set _parkRoom(v) { _parkRoom = v; },
    get _parkSent() { return _parkSent; }, set _parkSent(v) { _parkSent = v; },
    get _parkSentAt() { return _parkSentAt; }, set _parkSentAt(v) { _parkSentAt = v; },
    get _parkWelcomes() { return _parkWelcomes; }, set _parkWelcomes(v) { _parkWelcomes = v; },
    get _peerMapPoses() { return _peerMapPoses; },
    get _veils() { return _veils; },
    get caravanEntryRow() { return caravanEntryRow; },
    get caravanEntryTurn() { return caravanEntryTurn; },
    get caravanEntryWord() { return caravanEntryWord; },
    get caravanRooms() { return caravanRooms; },
    get caravanVisitEnter() { return caravanVisitEnter; },
    get caravanVisitMay() { return caravanVisitMay; },
    get crewAshore() { return crewAshore; },
    get thralls() { return thralls; },
    get exteriorFoePool() { return exteriorFoePool; },
    get gateCrowd() { return gateCrowd; },
    get hccGroundMoved() { return hccGroundMoved; }, set hccGroundMoved(v) { hccGroundMoved = v; },
    get hccRuntime() { return hccRuntime; },
    get keys() { return keys; },
    get latch() { return latch; },
    get modes() { return modes; },
    get necro() { return necro; },
    get online() { return online; },
    get onlineToScene() { return onlineToScene; },
    get peerName() { return peerName; },
    get playerSpawned() { return playerSpawned; },
    get pointerSurfaces() { return pointerSurfaces; },
    get revenantAshore() { return revenantAshore; },
    get wagonRiders() { return wagonRiders; },
  });
  renderer.outsideViewDraws?.add(({ renderer: r }) => { if (!hccOn()) return; const room = modes?.caravanRoom ?? null; hcc.drawOutside(r, room ? caravanRooms.fromNative(room.origin) : null); });
  renderer.outsideViewDraws?.add(({ renderer: r }) => { portHost?.draw(r); });
  renderer.outsideViewDraws?.add(({ renderer: r }) => { merchantYards?.draw(r); });
  wagonRiders = createWagonRiders({
    selfId: () => online?.id ?? null, name: (id) => peerName(id) ?? 'Someone', now: () => performance.now(), say: (l) => townTalk.say(l), pool: hcc,
    pin: (feet) => player.pinFeet(feet[0], feet[1], feet[2]),
    unpin: (feet) => { if (feet) player.pinFeet(feet[0], repositionFeetY(player.collider.heightAt(feet[0], feet[2]), feet[1]), feet[2]); },
    feet: () => player.pos,
    world: (p) => { const w = state.worldCoords(p); return [w.x / SCENE_MAP_RATIO, p[1], w.z / SCENE_MAP_RATIO]; },
    changed: () => { _hccDirty = true; },
    jumpPressed: () => !gamePaused() && !pointerSurfaces.size && pressed(latch.edge, keys, 'Jump'),
    traveling: () => _traveling, canTravel: () => !partyTravelRefusal(),
    travel: (to, besideAt, ownerName) => {
      const fare = partyTripFare(to, travelMapPopUpState());
      const where = partyPlaceName(to);
      return partyTravelJourney({ pixel: { x: to.x, y: to.y }, name: where, besideAt, besideText: `You ride with ${ownerName} to ${where}.` }, fare.opts, { ...fare.computed, totalCost: 0, piecesCost: 0 });
    },
    prompt: { render: () => ridePrompt?.render() },
    drawAt: (feet, g = 1) => { player.drawFeet = feet; player.drawGrow = feet && g > 1 ? g : null; if (!feet) player.drawYaw = null; },
  });
  const upkeep = createUpkeep({
    items: () => playerEntity.items ?? [], now: () => ownMinutes(),
    horseCare: horseCareRules, wagonUpkeep: wagonUpkeepRules,
    where: () => horseWhereOf(hccRuntimeOn()?.stableView() ?? null),
    stores: () => (upkeepReach(hccRuntimeOn(), !!hccRuntimeOn()).wagonNear ? playerEntity.wagonItems ?? [] : []),
    say: (l) => townTalk.say(l),
  });
  const {
    drinkAtSpring, etherCrossStep, glassCuts, glassDpad, lowerGlass, rideOnTheRoad, saddleDrawPanel, shotWheel,
    springAt, springTargets, spyglassStep, spyglassWheel, upkeepPass, wagonLoadShare, withdrawCrossing,
  } = createTravelAidsWorld({
    _canvasSize, _travelUIHolder, built, cam, canvas, climbFeel, etherOut, etherSea, gamePaused, hccActionPressed,
    heightAt, player, playerTicker, playerTravelPixel, runEncounterTick, state, townTalk, tvSeaY, walkMode,
    worldMoveBusy,
    get _etherCrossing() { return _etherCrossing; },
    get _loading() { return _loading; },
    get _mode() { return _mode; },
    get _onlineWorldSession() { return _onlineWorldSession; },
    get _partyArrivalPending() { return _partyArrivalPending; },
    get crossGate() { return crossGate; },
    get crossLandPx() { return crossLandPx; },
    get csaKeyLabel() { return csaKeyLabel; },
    get csaPassengersOn() { return csaPassengersOn; },
    get csaRuntime() { return csaRuntime; },
    get etherCross() { return etherCross; },
    get glassDoorPress() { return glassDoorPress; }, set glassDoorPress(v) { glassDoorPress = v; },
    get modes() { return modes; },
    get naval() { return naval; },
    get navalHostileNear() { return navalHostileNear; },
    get navalKeyName() { return navalKeyName; },
    get navalOn() { return navalOn; },
    get online() { return online; },
    get playerSpawned() { return playerSpawned; },
    get pointerSurfaces() { return pointerSurfaces; },
    get saddleHost() { return saddleHost; },
    get spyglass() { return spyglass; },
    get touch() { return touch; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get veilParty() { return veilParty; },
  });
  setRideWalk((mode, runAsked) => !rideOnTheRoad() && upkeep.rideWalks(mode, runAsked));
  setGallopGate((mode, mods) => upkeep.gallopGate(mode, mods));
  registerUpkeepUses(upkeep, {
    reach: () => upkeepReach(hccRuntimeOn(), !!hccRuntimeOn()), horseCare: horseCareRules, wagonUpkeep: wagonUpkeepRules,
    pass: upkeepPass,
  });
  let _upkeepOdo = null;
  const saddleHost = createSaddleHost({
    upkeep, runtime: () => hccRuntimeOn(), items: () => playerEntity.items ?? [],
    wagonKg: () => totalWeight(playerEntity.wagonItems ?? []), wagonLimit: () => wagonKgFor(playerEntity),
    say: (l) => townTalk.say(l), pass: upkeepPass, openStable: () => hudCtx.togglePause({ at: 'holdings' }),
    canView: () => mwViewCanTogglePerspective(), toggleView: () => { mwViewTogglePerspective(); }, foot: () => setTransportModeHere(TRANSPORT_MODES.Foot),
  });
  const hccRuntime = createHorseCartRuntime({
    ready: () => walkMode && playerSpawned && !_teleporting && !_traveling,
    transport: {
      get: () => player.transportMode, set: (m) => setTransportModeHere(m),
      hasCart: () => hasTransport(TRANSPORT_SMALL_CART), hasHorse: () => hasTransport(TRANSPORT_HORSE),
      isOnShip: () => isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel()),
    },
    teamShort: () => wagonTeamShort(playerEntity.items ?? []),
    player: { position: hccPlayerCentre, forward: hccForward, movement: () => ({ position: hccPlayerCentre(), forward: hccForward() }) },
    gps: {
      worldX: () => state.worldCoords(player.pos).x, worldZ: () => state.worldCoords(player.pos).z,
      scenePosition: hccPlayerCentre, currentMapPixel: () => playerTravelPixel(),
    },
    streaming: { isReady: () => playerSpawned && !_teleporting, isInit: () => _teleporting, mapPixelX: () => state.current.x, mapPixelY: () => state.current.y, ratio: () => SCENE_MAP_RATIO },
    enterExit: {
      isPlayerInside: () => _mode() !== 'exterior', isPlayerInsideDungeon: () => _mode() === 'dungeon', isPlayerInsideBuilding: () => _mode() === 'interior',
      buildingKey: () => modes?.interiorBuilding?.buildingKey ?? 0, dungeonId: () => modes?.roomIdentity?.()?.mapId ?? null,
    },
    entity: { wagonWeight: () => totalWeight(playerEntity.wagonItems ?? []), wagonKgLimit: () => wagonKgFor(playerEntity) },
    activateMode: () => getInteractionMode(),
    fadeInProgress: () => false,
    say: (l) => townTalk.say(l), setMidScreenText: (t, seconds) => setMidScreenText(t, seconds), tooFarText: tooFarAwayText,
    settings: hccSettings, actionPressed: hccActionPressed, now: () => performance.now() / 1000,
    travelOptionsActive: () => (travelOptions ? !!travelOptions.isTravelActive : null),
    worldCoordToMapPixel: (x, z) => worldCoordToMapPixel(x, z),
    openInventoryWithWagon: () => {
      const w = inventoryDoorReady() ? makeInventoryWindow() : null;
      if (w) townTalk.showOverlay(w);
      else hccRuntime.consumeWagonSelectionRequest();
    },
    openNamePrompt: ({ label, value, maxCharacters, onSubmit }) => {
      const box = new InputMessageBoxWindow({ lines: [], label, value, maxCharacters, onSubmit: (text) => onSubmit(text) });
      townTalk.showOverlay(box);
      return { isOpen: () => townTalk.overlay === box && !townTalk.overlayDone };
    },
    phys: hcc.phys, presentation: hcc.presentation, log: console,
  });
  hcc.attach(hccRuntime);
  setEotbCartYields(() => hccOn() && hccRuntime.showTrailingWagon);
  const _csaOnAtLoad = latchModLoaded('come-sail-away', (() => { try { return modSetting('come-sail-away', 'Enabled') !== false; } catch { return false; } })());
  const csaOn = () => _csaOnAtLoad;
  const csa = createComeSailAwayPool({ renderer, pipeline, log: console, liveryOf: (boat) => (boat.uid ? fleetShip(boat.uid)?.livery ?? null : null), fittingsOf: (boat) => (boat.uid ? fleetShip(boat.uid)?.deck ?? [] : []),
    plaqueOf: (boat) => { const r = boat.uid ? fleetShip(boat.uid) : null; return r?.plaque && r.name ? r.name : null; }, plaqueFont: () => fetchBytes('FONT0003.FNT') });
  const shipPortraits = createShipPortraits({ renderer, canvas, doc: typeof document !== 'undefined' ? document : null, portrait: (hull) => (csaOn() ? csa.portrait(hull) : null) });
  let naval = null;
  const captainLedger = createCaptainLedger();
  let serpentHost = null;
  let _serpentStandIn = null;
  const serpentStandIn = () => {
    if (!_serpentStandIn) {
      const e = bossStandIn({ mobile: SERPENT_VOICE_ROWS.dreugh }, 'the sea serpent', () => serpentHost?.healthShare() ?? null);
      e.armor = 100; e.armorValues = new Array(7).fill(100); e.skills = 0;
      _serpentStandIn = e;
    }
    return _serpentStandIn;
  };
  const serpentSpell = createSerpentSpell({ player: playerEntity, standIn: serpentStandIn, land: (box, d) => serpentHost?.handStruck?.(box, d) });
  const csaPeers = createComeSailAwayPeers({ pool: csa, selfId: () => online?.id ?? null });
  csaPeers.setPeerLook((id) => (_hiddenPeers.has(id) || !gateCrowd.shows(id) ? 'hidden' : (_veils.get(id) ?? null)));
  const csaAboard = createComeSailAwayAboard({ peers: csaPeers, geometry: (c) => csaColliderMesh(c), selfId: () => online?.id ?? null });
  csaPeers.setKeepAboard((boat) => csaOn() && !(playerEntity.health <= 0)
    && (boat === _partyTravelOriginBoat || (!(_teleporting || _traveling || _loading)
      && (modes?.mode ?? 'exterior') === 'exterior' && csaAboard.aboard?.boat === boat)));
  const _csaTerrains = new WeakMap();
  const _csaBuckets = new Map();
  const _csaBoatIds = new WeakMap();
  function csaCarry(b, m) {
    let same = true;
    for (let i = 0; i < 16; i++) if (m[i] !== b.m[i]) { same = false; break; }
    if (same) { b.R = null; b.T[0] = 0; b.T[1] = 0; b.T[2] = 0; return true; }
    const v = b.inv, R = b.Rs, T = b.T;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R[c * 3 + r] = m[r] * v[c * 4] + m[4 + r] * v[c * 4 + 1] + m[8 + r] * v[c * 4 + 2];
    for (let i = 0; i < 3; i++) {
      for (let j = i; j < 3; j++) {
        const g = R[i * 3] * R[j * 3] + R[i * 3 + 1] * R[j * 3 + 1] + R[i * 3 + 2] * R[j * 3 + 2];
        if (Math.abs(g - (i === j ? 1 : 0)) > CSA_RIGID_EPS) return false;
      }
    }
    const det = R[0] * (R[4] * R[8] - R[5] * R[7]) - R[3] * (R[1] * R[8] - R[2] * R[7]) + R[6] * (R[1] * R[5] - R[2] * R[4]);
    if (!(det > 0)) return false;
    let turned = false;
    for (let i = 0; i < 9; i++) if (Math.abs(R[i] - (i % 4 === 0 ? 1 : 0)) > 1e-12) { turned = true; break; }
    b.R = turned ? R : null;
    for (let r = 0; r < 3; r++) T[r] = m[r] * v[12] + m[4 + r] * v[13] + m[8 + r] * v[14] + m[12 + r];
    return true;
  }
  function csaSyncColliders() {
    const col = modes?.sailingCabin ? collider : csaModeCollider();
    const want = new Set();
    const peers = (modes?.mode ?? 'exterior') === 'exterior' || modes?.sailingCabin ? csa.peerBoats : [];
    for (const boat of hullsStood(peers.length ? [...csaColliderBoats(), ...peers] : csaColliderBoats(), csaBoatUnderMe() ?? _csaBuckets.get(player.groundKey)?.boat ?? null, player.pos, csa, csaColliderMesh)) {
      if (!boat.GameObject?.activeSelf) continue;
      const id = csaBoatId(boat);
      let i = 0;
      for (const { collider: c, world: m } of colliderPoses(boat.GameObject)) {
        if (c.m_IsTrigger) continue;
        const key = `csaBoat:${id}:${i++}`;
        want.add(key);
        const had = _csaBuckets.get(key);
        const shape = csaShapeOf(c);
        if (had && had.col === col && had.c === c && had.shape === shape && csaCarry(had, m)) continue;
        had?.col?.removeBucket?.(key);
        const tri = c.type === 'BoxCollider' ? boxColliderTriangles(c) : csaColliderMesh(c);
        const inv = invertAffine(m);
        if (!tri || !inv || !col?.addMesh) { _csaBuckets.delete(key); continue; }
        const b = { col, m: Float64Array.from(m), inv, c, shape, R: null, Rs: new Float64Array(9), T: [0, 0, 0], boat };
        col.addMesh(key, tri.positions, tri.indices, m, () => b.T, () => b.R, true);
        _csaBuckets.set(key, b);
      }
    }
    for (const [key, b] of _csaBuckets) if (!want.has(key)) { b.col?.removeBucket?.(key); _csaBuckets.delete(key); }
    col?.posesMoved?.();
  }
  const _csaSlab = [0, 0, 0], _csaSweepSkip = new Set();
  function csaRaycast(o, d, reach, { triggers = true } = {}) {
    const mode = modes?.mode ?? 'exterior';
    let best = null;
    const take = (h) => { if (h && h.distance <= reach && (!best || h.distance < best.distance)) best = h; };
    const at = (t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const col = csaModeCollider();
    const h = col?.raycastHit(o, d, reach, _csaBuckets.size ? { skip: _csaBuckets.keys() } : null);
    if (h && Number.isFinite(h.dist)) take({ distance: h.dist, point: at(h.dist), name: 'StaticGeometry', terrain: null, root: null });
    if (mode === 'exterior') {
      const limit = best ? best.distance : reach;
      const vertical = d[0] === 0 && d[2] === 0, g0 = vertical ? surfaceAt(o[0], o[2]) : NaN;
      const below = vertical
        ? (t) => Number.isFinite(g0) && o[1] + d[1] * t < g0
        : (t) => { const q = at(t); const g = surfaceAt(q[0], q[2]); return Number.isFinite(g) && q[1] < g; };
      const start = !vertical ? 0 : !(Number.isFinite(g0) && d[1] < 0) ? limit : Math.max(0, Math.floor((g0 - o[1]) / d[1] / 0.25) - 2) * 0.25;
      if (!below(0)) {
        for (let t0 = start; t0 < limit; t0 += 0.25) {
          const t1 = Math.min(limit, t0 + 0.25);
          if (!below(t1)) continue;
          let lo = t0, hi = t1;
          for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (below(m)) hi = m; else lo = m; }
          const q = at(hi), p = csaPixelAt(q[0], q[2]);
          const tr = p ? state.pixelTranslation(p.px, p.py, _csaSlab) : null;
          const carved = !!(p?.deepWaters && deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
          take(carved ? { distance: hi, point: q, name: 'DeepWaters_Seafloor', terrain: null, root: null } : { distance: hi, point: q, name: 'DaggerfallTerrain', terrain: csaTerrainOf(p), root: null });
          break;
        }
      }
      if (triggers && deepWaters) {
        for (const p of built.values()) {
          if (!p.deepWaters?.surface) continue;
          const t = state.pixelTranslation(p.px, p.py, _csaSlab);
          const y = t[1] + deepWaters.oceanLocalY + 0.03;
          const e = rayBoxEntry(o, d, [t[0], y - 0.25, t[2]], [t[0] + TERRAIN_SIZE, y + 0.25, t[2] + TERRAIN_SIZE]);
          if (e != null) take({ distance: e, point: at(e), name: 'DeepWaters_Surface', terrain: null, root: null });
        }
      }
    }
    for (const f of mode === 'exterior' ? [...exteriorFoes.foes, ...cityGuards.guards] : (modes?.insideFoes?.() ?? [])) {
      const feet = f.dead ? null : f.ai?.feet;
      if (!feet || Math.abs(feet[0] - o[0]) > reach + 4 || Math.abs(feet[2] - o[2]) > reach + 4) continue;
      const c = rayUprightCapsule(o, d, reach, feet, BODY_CAPSULE_RADIUS, f.ai.height ?? CAPSULE_HEIGHT);
      if (c) take({ distance: c.dist, point: at(c.dist), name: 'DaggerfallEnemy', terrain: null, root: csaRuntime?.state?.parentedObjects?.get(f.ai)?.boat?.GameObject ?? null });
    }
    for (const boat of csaColliderBoats()) {
      const hit = raycastColliders(boat.GameObject, o, d, reach, { triggers, geometry: csaColliderMesh });
      if (hit) take({ distance: hit.distance, point: hit.point, name: hit.node.name, terrain: null, root: boat.GameObject, node: hit.node, collider: hit.collider });
    }
    return best;
  }
  function csaSphereCastAll(o, r, d, dist, opts = null) {
    const out = [];
    const col = csaModeCollider();
    const skip = _csaSweepSkip;
    skip.clear();
    if (opts?.boat) for (const [k, b] of _csaBuckets) if (b.boat === opts.boat) skip.add(k);
    for (const h of col?.hullSweepAll?.(o, r, d, dist, { keelY: opts?.keelY ?? -Infinity, skip }) ?? []) {
      const b = _csaBuckets.get(h.key);
      out.push({ point: h.point, distance: h.dist, name: b ? String(h.key) : String(h.key ?? 'StaticGeometry'), root: b ? b.boat.GameObject : null, terrain: false, entity: false, ...(h.start ? { start: true } : {}) });
    }
    if ((modes?.mode ?? 'exterior') === 'exterior') {
      for (let t = 0; t <= dist + 1e-9; t += 0.5) {
        const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        const g = surfaceAt(q[0], q[2]);
        if (!(Number.isFinite(g) && q[1] - r < g)) continue;
        const p = csaPixelAt(q[0], q[2]);
        const tr = p ? state.pixelTranslation(p.px, p.py, _csaSlab) : null;
        const carved = !!(p?.deepWaters && deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
        out.push({ point: t === 0 ? [0, 0, 0] : [q[0], g, q[2]], distance: t, name: carved ? 'DeepWaters_Seafloor' : 'DaggerfallTerrain', root: null, terrain: !carved, entity: false });
        break;
      }
    }
    return out;
  }
  const _csaEnemyHandles = new WeakMap();
  function csaEnemies() {
    const pool = (modes?.mode ?? 'exterior') === 'exterior' ? [...exteriorFoes.foes, ...cityGuards.guards] : (modes?.insideFoes?.() ?? []);
    const out = [];
    for (const f of pool) {
      const ai = f.dead || f.puppet || modes?.insideFoeIsPuppet?.(f) ? null : f.ai;
      if (!ai?.feet) continue;
      let h = _csaEnemyHandles.get(ai);
      if (!h) {
        h = {
          key: ai, hasController: true,
          get height() { return ai.height ?? CAPSULE_HEIGHT; },
          position: () => [ai.feet[0], ai.feet[1] + (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2), ai.feet[2]],
          setPosition: (c) => { ai.feet[0] = c[0]; ai.feet[1] = c[1] - (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2); ai.feet[2] = c[2]; },
          turn: (deg) => { ai.yaw = (ai.yaw ?? 0) + (deg * Math.PI) / 180; },
          grounded: () => !!ai.isGrounded,
        };
        _csaEnemyHandles.set(ai, h);
      }
      out.push(h);
    }
    return out;
  }
  const csaStandsOn = (boat) => !!player.grounded && typeof player.groundKey === 'string' && player.groundKey.startsWith(`csaBoat:${csaBoatId(boat)}:`);
  const sailingCabins = createSailingCabinAccess({
    available: () => !!csaRuntime && csaOn(),
    boats: () => csaRuntime?.AllBoats ?? [], mode: () => modes?.mode ?? 'exterior', busy: () => worldMoveBusy(),
    csa: () => csaRuntime, hostile: () => navalHostileNear() || !!naval?.pvp?.captainNear?.(),
    aboard: csaStandsOn,
    peerBoat: (owner, uid) => csaPeers.boatByUid(owner, uid),
    boardPeer: (boat) => csaAboard.board(boat, CSA_ABOARD_GRACE),
    nearby: (boat) => !!boat.MapPixel && Math.abs(boat.MapPixel.X - state.current.x) <= 1 && Math.abs(boat.MapPixel.Y - state.current.y) <= 1,
    feet: () => [...player.pos], yaw: () => cam.yaw,
    toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; },
    fromNative: (p) => { const [x, z] = state.localFromWorld(p[0], p[2]); return [x, p[1] + state.compensation[1], z]; },
    enterInterior: async (cabin) => { cabinHarbours.enter(cabin.uid); try { return (await modes?.enterSailingCabin(cabin)) || (cabinHarbours.cancel(), false); } catch (e) { cabinHarbours.cancel(); throw e; } },
    say: (line) => townTalk.say(line), log: (e) => console.error('[sailing cabin]', e),
  });
  const caravanRooms = createCaravanAccess({
    available: () => !!modes && hccOn(), mode: () => modes?.mode ?? 'exterior', busy: () => worldMoveBusy() || !!wagonRiders?.seated(),
    parked: () => hcc.parkedDoor(), ownsCaravan: () => activeWagonKind(playerEntity.items ?? []) === 'caravan',
    parkedAt: () => parkedCaravanAt(hccRuntime.view().state),
    look: () => wagonLookOf(activeWagonItem(playerEntity.items ?? [])),
    paint: (part, i) => { const r = paintDrivenWagon(playerEntity.items ?? [], part, i); if (r.ok) _hccDirty = true; return r; },
    toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; },
    fromNative: (p) => { const [x, z] = state.localFromWorld(p[0], p[2]); return [x, p[1] + state.compensation[1], z]; },
    ground: (p) => caravanStepOut(collider, p, tvSeaY),
    enterInterior: (room, visit = null) => modes?.enterCaravanRoom(room, null, visit), say: (line) => townTalk.say(line), log: (e) => console.error('[caravan]', e),
  });
  const _csaBoxes = new WeakMap();
  let _csaDt = 0;
  const csaHelmInput = { edges: new Set(), chord: new Set(), held: new Set() };
  const csaJourneyHelm = createJourneyHand();
  let _csaAxes = { h: 0, v: 0 };
  let _csaFootstepsOff = false;
  let _csaMovedPlayer = false;
  const csaSetPlayerPosition = (c) => { player.pinFeet(c[0], c[1] - player.height / 2, c[2]); _csaMovedPlayer = true; };
  const csaFinishBoarding = () => { player.spawn(...player.pos); };
  let _csaTime = 0;
  const _csaMapKeys = { down: new Set(), up: new Set(), downFrame: new Set(), upFrame: new Set(), held: new Set() };
  const csaInput = {
    keyDown: (k) => { const c = csaKeyCode(k); return !!latch.edge?.downFrame?.has(c) || _csaMapKeys.downFrame.has(c); },
    keyUp: (k) => { const c = csaKeyCode(k); return !!latch.edge?.upFrame?.has(c) || _csaMapKeys.upFrame.has(c); },
    key: (k) => { const c = csaKeyCode(k); return keys.has(c) || _csaMapKeys.held.has(c); },
  };
  let _csaMouse = [0, 0];
  const csaTrackMouse = (e) => {
    const r = canvas.getBoundingClientRect?.();
    if (!r?.width || !r?.height) return;
    _csaMouse = [(e.clientX - r.left) * (canvas.width / r.width), canvas.height - (e.clientY - r.top) * (canvas.height / r.height)];
  };
  for (const type of ['pointermove', 'pointerdown']) addEventListener(type, csaTrackMouse, true);
  let _csaMapWindow = null;
  function csaMapOpen() {
    if (_csaMapWindow) return;
    const win = {
      isChoiceWindow: true,
      get done() { return _csaMapWindow !== win; },
      input(code, e) { if (!e?.repeat) _csaMapKeys.down.add(code); _csaMapKeys.held.add(code); },
      keyup(code) { if (_csaMapKeys.held.delete(code)) _csaMapKeys.up.add(code); },
      hidesHud: true,
      click() {}, hover() {}, wheel() {}, tick() {},
      draw() { csaDrawMap(); },
      dispose() { if (_csaMapWindow === win) _csaMapWindow = null; hideEnhancedTextLayer(CSA_MAP_TEXT_LAYER); },
    };
    if (modes?.mountWindow?.(win)) _csaMapWindow = win;
  }
  function csaMapClose() {
    const w = _csaMapWindow;
    if (!w) return;
    _csaMapWindow = null;
    _csaMapKeys.held.clear();
    hideEnhancedTextLayer(CSA_MAP_TEXT_LAYER);
    modes?.closeWindow?.(w);
  }
  let _csaMapTex = null, _csaMapTexLoad = null, _csaLineTex = null, _csaLineTexLoad = null;
  function csaMapPictures() {
    _csaMapTexLoad ??= (async () => {
      const img = new ImgFile();
      img.load(await fetchBytes(TRAVEL_MAP_IMG), TRAVEL_MAP_IMG);
      const pal = new DFPalette();
      pal.load(await fetchBytes(img.paletteName), img.paletteName);
      _csaMapTex = renderer.uploadTexture('img', 'csa-map', csaToScreenOrder(travelMapPicture(img.getDFBitmap(0, 0), (i) => pal.get(i))));
    })().catch((e) => console.warn('[come-sail-away] the position reading\'s map did not build', e));
    _csaLineTexLoad ??= getTexture(CSA_LINE_TEXTURE.archive).then((t) => {
      _csaLineTex = renderer.uploadTexture('img', 'csa-line', t.getColor32(t.getDFBitmap(CSA_LINE_TEXTURE.record, CSA_LINE_TEXTURE.frame), 0));
    }).catch((e) => console.warn('[come-sail-away] the position reading\'s line texture did not load', e));
    return { map: _csaMapTex, line: _csaLineTex };
  }
  function csaDrawList(draws, layerId = null) {
    const pics = draws.some((d) => d.kind === 'quad') ? csaMapPictures() : null;
    const font = townTalk.font;
    const rgba = (c) => [c.r, c.g, c.b, c.a];
    const words = layerId && isEnhanced() && typeof document !== 'undefined' ? [] : null;
    for (const d of draws) {
      if (d.kind === 'quad') {
        const tex = d.tex === 'map' ? pics?.map : pics?.line;
        if (tex) renderer.drawScreenQuad(tex, d.rect, undefined, rgba(d.color));
      } else if (words) {
        words.push({ text: d.text, x: d.x, y: d.y, cell: (font?.fnt?.fixedHeight ?? 7) * d.scale, color: rgba(d.color), shadow: rgba(d.shadow), shadowPos: d.shadowPos });
      } else if (font) {
        drawText(renderer, font, d.text, d.x + d.shadowPos[0], d.y + d.shadowPos[1], d.scale, rgba(d.shadow));
        drawText(renderer, font, d.text, d.x, d.y, d.scale, rgba(d.color));
      }
    }
    if (words) drawEnhancedTextLayer(layerId, words, canvas);
  }
  function csaDrawMap() {
    if (!csaRuntime) return;
    csaCall(() => {
      const draws = csaRuntime.mapOverlay({ screenRect: { x: 0, y: 0, width: canvas.width, height: canvas.height }, screen: [canvas.width, canvas.height], unscaledTime: performance.now() / 1000 });
      if (draws) csaDrawList(draws, CSA_MAP_TEXT_LAYER);
    });
  }
  const csaPassengersOn = (boat, skip = null) => { const i = csaRuntime?.AllBoats.filter((b) => b.GameObject?.activeSelf).indexOf(boat) ?? -1; return i < 0 || !online?.id ? 0 : csaAboard.passengersOn(online.id, i, skip); };
  const packedItemsCodec = Object.freeze({ serialize: (items) => (items ?? []).map((it) => ({ ...it })), deserialize: (records) => (records ?? []).map((it) => setItemFields({ ...it })) });
  let fleetHost = null;
  const csaRuntime = csaOn() ? createComeSailAwayRuntime({
    pool: csa,
    passengersAboard: csaPassengersOn,
    player: () => ({ position: dwPlayerObjectPosition(), rotation: [0, Math.sin(cam.yaw / 2), 0, Math.cos(cam.yaw / 2)] }),
    camera: () => ({ position: [...cam.pos], forward: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)] }),
    currentMapPixel: () => { const px = playerTravelPixel(); return { X: px.x, Y: px.y }; },
    isPlayerInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    keepExteriorBoats: () => !!modes?.sailingCabin,
    isPlayerInsideDungeon: () => (modes?.mode ?? 'exterior') === 'dungeon',
    blockWaterLevel: () => {
      const mode = modes?.mode ?? 'exterior';
      if (mode === 'dungeon') return modes?.dungeonCtx?.blockWaterLevelAt?.(player.pos[0], player.pos[2]) ?? NO_WATER_LEVEL;
      if (mode === 'exterior') return dwPlayer?.blockWaterLevel ?? NO_WATER_LEVEL;
      return NO_WATER_LEVEL;
    },
    iliacPuddleNoMore: () => !!deepWaters,
    raycast: csaRaycast,
    playerTerrain: () => csaTerrainOf(built.get(`${state.current.x},${state.current.y}`)),
    terrainAt: (x, y) => csaTerrainOf(built.get(`${x},${y}`)),
    terrains: () => [...built.values()].map(csaTerrainOf),
    heightMapValue: (x, y) => woods.getHeightMapValue(x, y),
    worldCompensation: () => [...state.compensation],
    hudText: (text, seconds) => townTalk.say(text, seconds),
    wayScale: (underSail) => naval?.wayScale(underSail) ?? 1,
    sailRefused: () => naval?.sailRefused() ?? null,
    brake: () => naval?.brake() ?? 0,
    peaceWay() { return (this._peace ??= heldPeaceWay(() => peaceWayOf({ enemies: !!this.enemiesNearby() || !!naval?.threats?.().some((t) => t.chasing), boarding: !!naval?.boarding, aiming: !!naval?.aiming })))(); },
    warp: (boat, s) => passage.castOff(boat, s.dt) ?? naval?.warp?.(boat, s) ?? null,
    drift: (boat) => naval?.drift?.(boat) ?? null,
    gale: (boat) => naval?.gale?.(boat) ?? null,
    handling: () => getPref('naval-handling') ?? 'responsive',
    midScreenText: (text, seconds) => setMidScreenText(text, seconds),
    log: (text) => console.log(text),
    time: () => _csaTime,
    weatherType: () => WEATHER_TYPES.indexOf(seaStormShown() ?? currentWeather()),
    hour: () => Math.floor(minuteNow() / 60),
    persistentDungeonBoats: () => { try { return modSetting('come-sail-away', 'Compatibility.PersistentDungeonBoats') === true; } catch { return false; } },
    packedItems: packedItemsCodec,
    dt: () => _csaDt,
    setting: (key) => { try { return modSetting(COME_SAIL_AWAY_VENDOR, key); } catch { return undefined; } },
    input: passengerHelm({
      has: (action) => held(keys, action) || csaHelmInput.held.has(action) || csaHelmInput.chord.has(action) || csaJourneyHelm.held.has(action) || (!!HELM_RUDDER_ACTIONS[action] && helmTurnKeys() && held(keys, HELM_RUDDER_ACTIONS[action])),
      started: (action) => !(travelView?.active && [CSA_BOAT_ACTIONS.sailUp, CSA_BOAT_ACTIONS.sailDown, CSA_BOAT_ACTIONS.toggleSail, 'MoveForwards', 'MoveBackwards'].includes(action)) && (pressed(latch.edge, keys, action) || csaHelmInput.edges.has(action)),
      horizontal: () => (helmTurnKeys() ? Math.max(-1, Math.min(1, _csaAxes.h + (held(keys, 'TurnRight') ? 1 : 0) - (held(keys, 'TurnLeft') ? 1 : 0))) : _csaAxes.h),
      vertical: () => _csaAxes.v,
      get toggleAutorun() { return !!player.toggleAutorun || csaJourneyHelm.row; },
      set toggleAutorun(v) { player.toggleAutorun = v; },
      ...csaInput,
    }, () => csaRuntime?.state?.CurrentBoat, csaJourneyHelm),
    helm: {
      setPlayerPosition: csaSetPlayerPosition,
      finishBoarding: csaFinishBoarding,
      setFacing: (yawDeg, pitchDeg) => csaSetFacing(yawDeg, pitchDeg),
      turnPlayer: (deg) => { cam.yaw += (deg * Math.PI) / 180; player.carryTurn?.((deg * Math.PI) / 180); },
      freeze: (seconds) => { player.freezeMotor = seconds; },
      frozen: () => (player.freezeMotor ?? 0) > 0,
      stopRunning: () => { player.isRunning = false; },
      footsteps: (on) => { _csaFootstepsOff = !on; },
      alignToGround: (distance) => {
        const c = dwPlayerObjectPosition();
        const hit = csaRaycast([c[0], c[1] + 0.2, c[2]], [0, -1, 0], distance, { triggers: true });
        csaSetPlayerPosition([c[0], alignControllerToGround(c[1], hit ? hit.distance : null, player.height ?? CAPSULE_HEIGHT, distance), c[2]]);
      },
    },
    transport: {
      isFoot: () => isOnFoot(player.transportMode), setFoot: () => setTransportModeHere(TRANSPORT_MODES.Foot),
      hasHorse: () => hasTransport(TRANSPORT_HORSE), hasCart: () => hasTransport(TRANSPORT_SMALL_CART),
      isOnShip: () => isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel()),
    },
    ship: {
      owns: () => ownsShip(playerEntity),
      assign: (type) => assignShipToPlayer(playerEntity, SHIP_TYPES[type], { addPermanentScene: shipPermanentScenes }),
      removePermanentScene: (name) => removePermanentScene(_sceneCache(), name),
    },
    entity: {
      isFemale: () => playerEntity.gender === 'female',
      carriedWeight: () => carriedWeight(playerEntity), maxEncumbrance: () => entityMaxEncumbrance(playerEntity),
      wagonWeight: () => totalWeight(playerEntity.wagonItems ?? []),
      decreaseFatigue: (n) => { if (!modes?.drainPlayerFatigue?.(n)) playerTicker.sinks.drainFatigue(n); surfacePlayer(); },
    },
    cargoWeight: (items) => totalWeight(items ?? []),
    sphereCastAll: peerHullSweep(csaSphereCastAll, csa),
    enemies: csaEnemies,
    enemiesNearby: () => areEnemiesNearby((modes?.mode ?? 'exterior') === 'exterior' ? [...exteriorFoes.foes, ...cityGuards.guards] : (modes?.insideFoes?.() ?? [])) || navalHostileNear(),
    travelOptionsActive: () => (travelOptions ? !!travelOptions.isTravelActive : null),
    timeScale: () => worldTimeScale(),
    setTimeScale: (scale) => setWorldTimeScale(scale),
    timeLocked: () => sharedClockOn(),
    soundVolume: () => getFloat('Controls', 'SoundVolume', 0, 1),
    audio: { oneShot: csaSourceOneShot, dfOneShot: csaDfOneShot, dfClipAtPoint: csaDfClipAtPoint, uiOneShot: (soundIndex) => audio.playOneShot(soundIndex, 1) },
    messageBox: (text) => messageBox([text]),
    isPortTown: (x, y) => csaIsPortTown(x, y),
    nearestPort: () => csaNearestPort(),
    items: { create: (templateIndex) => mintBoatItem(templateIndex, csaNewItemUid()), addToPlayer: (item) => addItem((playerEntity.items ??= []), item), player: () => (playerEntity.items ??= []),
      titles: () => fleetBook(), retitle: (boat, parts) => { knowShip(boat.uid, boat.hull, boat.variant, parts?.value); setShipPort(boat.uid, null); return !!retitle(boat.uid); } },
    refit: (boat) => { const r = fleetHost?.refit(boat) ?? null, k = naval?.postsWay?.(boat) ?? 1; return k === 1 ? r : { ...(r ?? {}), speed: (Number(r?.speed) || 1) * k }; },
    closeInventory: () => { _csaInventoryClosed = true; },
    openCargo: (cargo) => csaOpenCargo(cargo),
    openListPicker: (rows, onPick) => csaOpenListPicker(rows, onPick),
    popWindow: () => { if (_csaPicker) { modes?.closeWindow?.(_csaPicker); _csaPicker = null; } },
    topWindowIsMessageBox: () => (modes?.topWindow?.() ?? null) instanceof ActionTextBox,
    gamePaused: () => gamePaused(),
    map: { open: () => csaMapOpen(), close: () => csaMapClose() },
    mousePosition: () => _csaMouse,
    screenRect: () => ({ x: 0, y: 0, width: canvas.width, height: canvas.height }),
    date: () => { const d = dateFromClassicMinutes(skyMinutes()); return { day: d.day, month: d.month }; },
    effects: {
      isWaterWalking: () => isEntityWaterWalking(playerEntity),
      bundleNames: () => liveBundles(playerEntity).map((b) => b.name),
      assignBundle: (spec) => csaAssignBundle(spec),
      removeBundle: (name) => removeBundleNamed(playerEntity, name),
    },
  }) : null;
  setEotbComeSailAway(csaRuntime ? { send: csaRuntime.MessageReceiver, colliderBounds: (go) => csaColliderBoundsInChildren({ models: csa.models }, go) } : null);
  if (csaRuntime) {
    if (bootLoadPick) void csa.preload(); else csa.preloadSoon();
    registerModSaveData(COME_SAIL_AWAY_VENDOR, csaRuntime);
    for (const k of ['giveboat', 'placeboat', 'printboats', 'identifyboat', 'purgeboat']) registerCommand(CSA_CONSOLE[k].name, CSA_CONSOLE[k].description, CSA_CONSOLE[k].usage, (args) => csaRuntime.console[k](args ?? []));
    const csaLiveList = (c) => (c === playerEntity.items ? () => playerEntity.items : c === playerEntity.wagonItems ? () => playerEntity.wagonItems : c);
    for (const [templateIndex, use] of [[CSA_PARTS_TEMPLATE, 'useBoatParts'], [CSA_DEED_TEMPLATE, 'useBoatDeed']]) {
      registerItemUseHandler(templateIndex, Object.assign((item, collection) => {
        if (!csaOn()) return null;
        _csaInventoryClosed = false;
        let used = false;
        csaCall(() => { used = csaRuntime[use](item, csaLiveList(collection)); });
        return used || _csaInventoryClosed ? { kind: 'comeSailAway', closesWindow: _csaInventoryClosed } : null;
      }, { usable: () => csaOn() }));
    }
    playerTicker.subscribe((from, to) => { if (to > from) csaCall(() => csaRuntime.OnNewMagicRound()); });
    _onWeatherChange = (w) => csaCall(() => csaRuntime.OnWeatherChange(WEATHER_TYPES.indexOf(w)));
  } else {
    registerModSaveData(COME_SAIL_AWAY_VENDOR, comeSailAwayCarrier({ ship: { assign: (type) => assignShipToPlayer(playerEntity, SHIP_TYPES[type], { addPermanentScene: shipPermanentScenes }), removePermanentScene: (name) => removePermanentScene(_sceneCache(), name) } }));
  }
  let _csaInventoryClosed = false;
  let _csaPicker = null;
  const holdDoor = createHoldDoor({
    csa: () => (csaOn() ? csaRuntime : null),
    aboard: () => (navalOn() ? naval?.boatInPlay?.() ?? null : null) ?? (csaRuntime?.AllBoats ?? []).find((b) => b?.uid != null && csaStandsOn(b)) ?? null,
    cabin: () => modes?.sailingCabin ?? null,
    partsOf: (uid) => (playerEntity.items ?? []).find((it) => it?.templateIndex === CSA_PARTS_TEMPLATE && it.UID === uid) ?? null, toPack: (it) => addItem((playerEntity.items ??= []), it),
    openHold: (loot) => {
      if (!inventoryDoorReady()) return false;
      const w = makeInventoryWindow({ loot, ...(loot.onClose ? { onClose: loot.onClose } : {}) });
      if (w && !modes?.mountWindow?.(w)) { (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.(); return false; }
      return !!w;
    },
    nameOf: (uid) => fleetHost?.nameOf?.({ uid }) ?? '',
    say: (text) => townTalk.say(text),
  });
  registerContainerLootHandler(COME_SAIL_AWAY_VENDOR, (a) => { if (a.containerType === LOOT_CONTAINER_TYPES.ShopShelves) csaShelfStocked(a.items); });
  function csaReanchor(offset) {
    if (csaRuntime) csaCall(() => csaRuntime.OnWorldReanchored(offset)); else csa.offsetAll(offset);
    csaPeers.rebase(offset);
    csaSyncColliders();
  }
  const csaRender = csaRuntime ? new ComeSailAwayRenderer(renderer) : null;
  if (csaRender) void warmPrograms(csaRender.warmSteps());
  let _csaWaveLoad = null;
  function csaWaveFrames() {
    _csaWaveLoad ??= (async () => {
      const r = await fetch(csaWaveDerivedUrl);
      if (!r.ok) throw new Error(`derived.json: ${r.status}`);
      const derived = await r.json();
      const names = [];
      const specs = Array.from({ length: CSA_WAVE_FRAME_COUNT }, (_, i) => {
        const d = derived[`112395_2-${i}`];
        if (!d || d.key !== 'ff00ffff' || d.from?.[0] !== 303 || d.from?.[1] !== 1) throw new Error(`112395_2-${i}: not a frame over TEXTURE.303 record 1 keyed ff00ffff`);
        if (!names.includes(d.paint)) names.push(d.paint);
        return { paint: names.indexOf(d.paint), scroll: d.scroll, tile: d.tile, size: d.size };
      });
      const paints = await Promise.all(names.map(async (n) => {
        const pr = await fetch(csaWavePaintUrl(n));
        if (!pr.ok) throw new Error(`${n}: ${pr.status}`);
        return decodePng(new Uint8Array(await pr.arrayBuffer()));
      }));
      const t = await getTexture(303);
      const bm = t?.getDFBitmap(1, 0);
      if (!bm?.width) throw new Error('TEXTURE.303 record 1 is not in this ARENA2');
      csaRender.setWaveFrames({ paints, snow: classicRecordRgba(bm, palette), specs });
    })().catch((e) => console.warn('[come-sail-away] the waves\' pictures did not load', e));
  }
  let _csaParticleLoad = null;
  function csaParticleTextures() {
    _csaParticleLoad ??= (async () => {
      const r = await fetch(new URL('../../vendor/come-sail-away/Textures/112395_0-0.png', import.meta.url).href);
      if (!r.ok) throw new Error(`112395_0-0.png: ${r.status}`);
      csaRender.setParticleTexture('112395_0-0', await decodePng(new Uint8Array(await r.arrayBuffer())));
      csaRender.setParticleTexture('Default-Particle', csaSoftParticleTexture(), { linear: true });
    })().catch((e) => console.warn('[come-sail-away] the particles\' pictures did not load', e));
  }
  const csaClipKey = (name) => `come-sail-away/${name}`;
  let _csaSoundLoad = null;
  function csaSounds() {
    _csaSoundLoad ??= Promise.all(CSA_AUDIO_CLIPS.map(async (name) => {
      const r = await fetch(csaSoundUrl(name));
      if (!r.ok) throw new Error(`${name}.ogg: ${r.status}`);
      await audio.registerSound(csaClipKey(name), new Uint8Array(await r.arrayBuffer()));
    })).catch((e) => console.warn('[come-sail-away] the boats\' sounds did not load', e));
    return _csaSoundLoad;
  }
  if (csaRuntime) csaSounds();
  if (csaRender) { csaWaveFrames(); csaParticleTextures(); }
  function csaSourceOneShot(src, node, clip, volumeScale = 1) {
    csaSounds();
    if (!node?.activeInHierarchy) return;
    audio.play3d(csaClipKey(clip), [...node.position], csaUnityGain((src.m_Volume ?? 1) * volumeScale), { refDistance: src.MinDistance ?? 1, maxDistance: src.MaxDistance ?? 500, distanceModel: 'inverse', pitch: src.m_Pitch ?? 1 });
  }
  const _csaLoops = new Map();
  const _csaSourceNodes = new WeakMap();
  const _csaSeaReach = new WeakMap();
  const navalIsWater = (x, z, hull = 0) => {
    const p = csaPixelAt(x, z);
    if (!p) return false;
    const t = csaTerrainOf(p);
    if (!p.deepWaters && csaTileMapIndexAtPosition([x, 0, z], t) !== 0) return false;
    if (!p.deepWaters) return true;
    const floor = surfaceAt(x, z);
    return Number.isFinite(floor) && floor < tvSeaY() - (hull < 0 ? 0.05 : navalDraftOf(hull));
  };
  let _navalHarbourAt = null;
  const navalHarbourNear = () => {
    const p = playerTravelPixel();
    const key = `${p.x},${p.y}`;
    if (_navalHarbourAt?.key !== key) {
      const towns = [];
      const isle = etherSea && inEther(p.x, p.y) ? etherPortNear(p.x, p.y) : null;
      const loc = isle ? etherPlaceAt(isle.px, isle.py) : null;
      if (loc?.exterior?.exteriorData) towns.push({ id: `ether:${isle.key}`, loc, x: isle.px, y: isle.py, name: isle.name, reach: ETHER_HARBOUR_REACH });
      for (const [dx, dy] of isle ? [] : HARBOUR_TOWN_ORDER) {
        if (!csaIsPortTown(p.x + dx, p.y + dy)) continue;
        const summary = travelLocationSummaryAt(mapDict, p.x + dx, p.y + dy);
        const loc = summary ? maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex) : null;
        if (loc?.exterior?.exteriorData) towns.push({ id: summary.id, loc, x: p.x + dx, y: p.y + dy, name: maps.getRegion(summary.regionIndex)?.mapNames?.[summary.mapIndex] ?? null });
      }
      _navalHarbourAt = { key, towns };
    }
    return _navalHarbourAt.towns.map((t) => harbourOf(t, { state, built: csaPixelAt, woods }));
  };
  const harbourBook = createHarbourBook({
    harbourNear: navalHarbourNear,
    isWater: navalIsWater,
  });
  const _deckBodies = new Set();
  function openEtherChart() {
    const heading = () => { const boat = csaRuntime?.isSailing?.() ? csaRuntime.state.CurrentBoat : null; if (!boat) return cam.yaw; const f = boatForward(boat, cam.yaw); return Math.atan2(f[0], f[2]); };
    const word = () => { const p = playerTravelPixel(); return { ...etherHost.chart(p.x, p.y, heading()), ...seaVentures.chartWord() }; };
    let why = 'close';
    const win = createEtherChartOverlay({ word, overworld: () => !!travelView && travelViewAllowed().ok, onClose: (reason) => { why = reason; } });
    if (!win) return false;
    townTalk.showOverlay(win, () => { if (why === 'overworld') travelView?.enter(); });
    return true;
  }
  const {
    CSA_MAP_TEXT_LAYER, CSA_RIGID_EPS, NAVAL_DECK_BODY_R, _csaFill, _csaWidgetFrames, actKeyWord, cabinHarbours, campDeckAt,
    campDeckResolve, captainSay, caravanDoorLanding, caravanDoorOpen, caravanEntryRow, caravanEntryTurn,
    caravanEntryWord, caravanVisitEnter, caravanVisitMay, csaAboardWord, csaActivate, csaActivationPick, csaBoatId,
    csaBoatUnderMe, csaBoatYaw, csaCall, csaCameraFilter, csaColliderBoats, csaColliderMesh, csaDeckWord,
    csaDrawHelmPanel, csaDrawParticlesBlended, csaDrawParticlesOpaque, csaDrawWaves, csaDrawWindWidget, csaFrame,
    csaHelmHold, csaHelmLeft, csaHelmPress, csaHoldsTimeScale, csaHoverName, csaInputFrame, csaIsPortTown, csaKeyCode,
    csaKeyLabel, csaModLoadFailed, csaModeCollider, csaNearestPort, csaNewItemUid, csaOnTeleport, csaOnTransition,
    csaOpenCargo, csaOpenListPicker, csaPixelAt, csaPoolFrame, csaPoseAhead, csaPreJump, csaSeaReach, csaSetFacing,
    csaShapeOf, csaShelfStocked, csaTerrainOf, csaUnityGain, csaUpdate, csaWord, ensureBankCabinLink, etherHost,
    etherPortNear, helmTurnKeys, legacyCabinItems, navalCapitals, navalCarry, navalCrew, navalCrewBars,
    navalCrewFrame, navalCrewLines, navalDeckBody, navalFlames, navalFrame, navalHostileNear, navalHud, navalKeyName,
    navalLeash, navalOn, navalPadCodes, navalRelease, navalRender, navalStow, navalTags, navalTransition, navalWord,
    openShipyard, passage, playerAfloat, shipFlags,
  } = createSeasWorld({
    _canvasSize, _csaBoatIds, _csaBoxes, _csaBuckets, _csaLoops, _csaMapKeys, _csaSeaReach, _csaSourceNodes, _csaTerrains,
    _deckBodies, _dwEyeOffset, _questRegionIndex, _travelUIHolder, built, cam, campToWire, canvas, captainLedger,
    caravanRooms, collider, csa, csaAboard, csaClipKey, csaDrawList, csaFinishBoarding, csaHelmInput, csaJourneyHelm,
    csaOn, csaParticleTextures, csaPassengersOn, csaPeers, csaRaycast, csaRender, csaRuntime, csaSetPlayerPosition,
    csaSounds, csaStandsOn, csaSyncColliders, csaWaveFrames, dwPlayerObjectPosition, etherCrossStep, etherOut,
    etherSea, gamePaused, getTexture, harbourBook, hccOn, hccRuntime, holdDoor, laneShips, livingLinePoints,
    lookFilter, lowerGlass, mapDict, maps, minuteNow, navalIsWater, openSea, packedItemsCodec, pipeline, player,
    playerTicker, playerTravelPixel, renderer, sailingCabins, seaRaidSpend, setTransportModeHere, shipFlagPass,
    shipPortraits, state, surfaceAt, townEcon, townTalk, travelViewCanGo, travelViewRouteTo, tvRaid, tvSeaY, upkeep,
    upkeepPass, uploadRecordFrame, walkMode, waRaidQuest, waterOn, withdrawCrossing, worldMoveBusy,
    get NO_HANDS_AWAY() { return NO_HANDS_AWAY; },
    get touchFxFrame() { return touchFxFrame; },
    get _crewKeys() { return _crewKeys; },
    get _csaDt() { return _csaDt; }, set _csaDt(v) { _csaDt = v; },
    get _csaMapWindow() { return _csaMapWindow; },
    get _csaMovedPlayer() { return _csaMovedPlayer; }, set _csaMovedPlayer(v) { _csaMovedPlayer = v; },
    get _csaPicker() { return _csaPicker; }, set _csaPicker(v) { _csaPicker = v; },
    get _csaTime() { return _csaTime; }, set _csaTime(v) { _csaTime = v; },
    get _etherCrossing() { return _etherCrossing; },
    get _foesSentAt() { return _foesSentAt; },
    get _hccDirty() { return _hccDirty; }, set _hccDirty(v) { _hccDirty = v; },
    get _insidePool() { return _insidePool; },
    get _loading() { return _loading; },
    get _mode() { return _mode; },
    get _officeTickT() { return _officeTickT; }, set _officeTickT(v) { _officeTickT = v; },
    get _onlineWorldSession() { return _onlineWorldSession; },
    get _partyArrivalPending() { return _partyArrivalPending; },
    get _restFromBed() { return _restFromBed; }, set _restFromBed(v) { _restFromBed = v; },
    get _sayKeys() { return _sayKeys; },
    get _sceneLights() { return _sceneLights; },
    get _tapClick() { return _tapClick; },
    get _teleporting() { return _teleporting; },
    get _traveling() { return _traveling; },
    get crewCount() { return crewCount; },
    get crewSight() { return crewSight; },
    get exteriorFoes() { return exteriorFoes; },
    get fleetHost() { return fleetHost; }, set fleetHost(v) { fleetHost = v; },
    get glassCuts() { return glassCuts; },
    get glassSight() { return glassSight; },
    get guildBook() { return guildBook; },
    get hasTransport() { return hasTransport; },
    get hitSend() { return hitSend; },
    get hudArt() { return hudArt; },
    get keys() { return keys; },
    get latch() { return latch; },
    get lightning() { return lightning; },
    get makeInventoryWindow() { return makeInventoryWindow; },
    get modeNow() { return modeNow; },
    get modes() { return modes; },
    get myGuildTag() { return myGuildTag; },
    get naval() { return naval; }, set naval(v) { naval = v; },
    get navalCompanions() { return navalCompanions; },
    get navalCrewCard() { return navalCrewCard; },
    get online() { return online; },
    get onlineOn() { return onlineOn; },
    get peerName() { return peerName; },
    get peersNear() { return peersNear; },
    get playerSpawned() { return playerSpawned; },
    get pointerSurfaces() { return pointerSurfaces; },
    get quays() { return quays; },
    get questBridge() { return questBridge; },
    get raidAshore() { return raidAshore; },
    get seaVentures() { return seaVentures; },
    get serpentHost() { return serpentHost; },
    get shipSight() { return shipSight; },
    get social() { return social; },
    get spyglass() { return spyglass; },
    get toggleRest() { return toggleRest; },
    get touch() { return touch; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get tvPlaceSummary() { return tvPlaceSummary; },
    get tvSeaCrosses() { return tvSeaCrosses; },
    get tvTrip() { return tvTrip; },
    get veilParty() { return veilParty; },
    get wagonRiders() { return wagonRiders; },
  });
  const { crossGate, crossLandPx, etherCross, veilParty } = createEtherCrossWorld({
    _teleportToPixel, cam, captainLedger, captainSay, csaAboard, csaCall, csaPixelAt, csaRuntime, csaTerrainOf,
    playerTicker, playerTravelPixel, seaPixel, state, townTalk, tvSeaY, walkMode, worldMoveBusy,
    get _etherCrossing() { return _etherCrossing; }, set _etherCrossing(v) { _etherCrossing = v; },
    get _mode() { return _mode; },
    get _partyArrivalPending() { return _partyArrivalPending; },
    get partyTravelJourney() { return partyTravelJourney; },
    get social() { return social; },
  });
  let _officeTickT = 0;
  const spyglass = { up: false, zoom: GLASS_ZOOM, lens: 1, near: GLASS_NEAR_MIN };
  let glassDoorPress = false;
  const glassSight = createSightCache();
  const shipSight = createSightCache();
  const crewSight = createSightCache();
  const _crewKeys = new WeakMap();
  const NO_HANDS_AWAY = new Set();
  const _sayKeys = new WeakMap();
  const _wildMarkKeys = new WeakMap();
  const _wildMarkAt = new WeakMap();
  const {
    clearSworn, courtSeatsHere, crewAshore, crewAshoreTick, crewCount, makePartyPanel, navalCompanions, navalCrewCard,
    necro, openCompanionPack, openRevenantFate, revenantAshore, revenantAshoreTick, thralls,
  } = createRetinue({
    cam, collider, csaOpenListPicker, csaRuntime, gamePaused, hcc, navalOn, palette, player, playerTicker, townTalk,
    walkMode,
    get _csaPicker() { return _csaPicker; }, set _csaPicker(v) { _csaPicker = v; },
    get _dungeonPool() { return _dungeonPool; },
    get _loading() { return _loading; },
    get _mode() { return _mode; },
    get _partyPose() { return _partyPose; },
    get chatLinks() { return chatLinks; },
    get egClient() { return egClient; },
    get exteriorFoes() { return exteriorFoes; },
    get makeInventoryWindow() { return makeInventoryWindow; },
    get modes() { return modes; },
    get naval() { return naval; },
    get partyPanel() { return partyPanel; }, set partyPanel(v) { partyPanel = v; },
    get playerSpawned() { return playerSpawned; },
    get _livePersons() { return _livePersons; },
    get _questRegionIndex() { return _questRegionIndex; },
    get _standLooseFoe() { return _standLooseFoe; },
    get livingIndoors() { return livingIndoors; },
    get regionHubs() { return regionHubs; },
    get social() { return social; },
    get travelView() { return travelView; },
    get wagonRiders() { return wagonRiders; },
    get showQuestBox() { return showQuestBox; },
  });
  const { foragingWait, keptBox } = createForagingWorld({
    duelEnemyNear, townTalk,
    get exteriorFoePool() { return exteriorFoePool; },
    get giveReward() { return giveReward; },
    get modes() { return modes; },
    get showQuestBox() { return showQuestBox; },
  });
  const peerInSight = (eye, dir) => {
    const hit = pickPeerInFront(eye, dir, openPeers((peersNear() ?? []).filter((q) => !q.vn), isPartyMate).filter(crowdDrawnHere), SOCIAL_REACH, rayPersonDistance);
    if (!hit) return null;
    const col = player?.collider ?? collider;
    const wall = col?.raycast ? col.raycast(eye, dir, hit.distance) : Infinity;
    return wall < hit.distance - 0.05 ? null : hit;
  };
  const {
    _hoverContents, _hoverModNamers, _hoverNamers, _hoverPeerPick, _hoverPersonPick,
  } = createHoverPickersWorld({
    _talkPersons, camps, csaHoverName, droppedLoot, droppedTorches, dwFish, hcc, peerInSight, springAt,
    get cityGuards() { return cityGuards; },
    get cromwark() { return cromwark; },
    get mines() { return mines; },
    get exteriorFoes() { return exteriorFoes; },
    get gatePool() { return gatePool; },
    get gatherHost() { return gatherHost; },
    get lefay() { return lefay; },
    get merchantYards() { return merchantYards; },
    get peerHoverName() { return peerHoverName; },
    get portHost() { return portHost; },
    get reachEvents() { return reachEvents; },
    get riteHost() { return riteHost; },
    get sigilBroker() { return sigilBroker; },
    get witches() { return witches; },
    get yards() { return yards; },
  });

  const _makeEnemiesHostile = () => makeEnemiesHostile(_liveEnemyDatabase());
  const cityGuards = createCityGuards({
    renderer, collider, fetchBytes, getTexture, uploadRecordFrame, playerEntity, audio, hitEffects, groundStands: (x, z) => Number.isFinite(heightAt(x, z)),
    playerWeaponSheathed: () => !!weaponRig.playerWeapon.sheathed,
    shake: (k) => betterAmbience.weaponKick(k),
    raidHere: () => raidDefendingHere(),
    guardScale: () => (wildHere() ? ZONE_WATCH_SCALE : 1),
    levelBonus: () => seatEdicts.guardLevelBonus(Math.floor(skyMinutes())),
    fightHere: () => fightNear([...cityGuards.guards, ...exteriorFoes.foes], player.pos),
    oneVoice: () => livingWorldOn(), windowUp: () => townTalk.overlayActive,
    viewYaw: () => cam.yaw,
    say: (l) => townTalk.say(l),
    currentMinute: () => Math.floor(playerTicker.ownMinutes),
    currentPixelKey: () => `${playerTravelPixel().x},${playerTravelPixel().y}`,
    makeAreaHostile: _makeEnemiesHostile,
    enterExitFlags: () => ({
      isPlayerInsideDungeon: (modes?.mode ?? 'exterior') === 'dungeon',
      isPlayerInside: (modes?.mode ?? 'exterior') !== 'exterior',
      insideOpenShop: modes?.insideOpenShop ?? false,
      insideTavern: modes?.insideTavern ?? false,
      insideResidence: modes?.insideResidence ?? false,
    }),
    onPlayerHurt: (dmg, wpn, hit) => {
      if (dmg <= 0) return;
      const held = heldPlayerBlow();
      const apply = () => {
        remarkPlayerBlow(held);
        hurtPlayer(playerEntity, dmg);
        audio.playOneShot(hitSoundFor(wpn), PLAYER_HIT_VOLUME);
        playPlayerVoice(audio, playerPainVoice(playerEntity, dmg));
        surfacePlayer();
      };
      if (!arrestFlow.onGuardHit(dmg, apply, hit)) apply();
      else playerBlowCameToNothing(playerEntity);
    },
  });
  const reachBlight = createCromwarkBlight({
    collider,
    onBlight: level => setMidScreenText(`Cromwark Blight: ${level}/3`),
    toward: (feet) => {
      const [x, , z] = state.pixelTranslation(823, 35);
      return Math.atan2(feet[0] - (x + 409.6), feet[2] - (z + 409.6));
    },
    hurt: share => {
      const damage = Math.ceil(playerEntity.maxHealth * share);
      hurtPlayer(playerEntity, damage);
      flashPlayerDamage(damage);
      surfacePlayer();
    },
    warn: () => setMidScreenText('Rodney strikes from Cromwark!'),
  });
  const exteriorFoes = createExteriorFoes({
    oneVoice: () => livingWorldOn(),
    inLocation: () => _musicInLocationRect(),
    skyMinute: () => Math.floor(skyMinutes()),
    renderer, collider, fetchBytes, getTexture, uploadRecordFrame, playerEntity, audio, hitEffects, groundStands: (x, z) => Number.isFinite(heightAt(x, z)),
    fates: true,
    cromwarkBlight: reachBlight.level,
    onCromwarkImpact: (hazard, dir) => {
      if (hazard.slow) player.blowRattle(powerKind(playerEntity, 'hazewalk') ? 2 : 4, .6);
      if (hazard.push) player.blowPush(dir[0] * hazard.push, dir[1] * hazard.push);
    },
    dropLoot: (items, feet) => droppedLoot.dropPile(items, feet, `${playerTravelPixel().x},${playerTravelPixel().y}`),
    shake: (k) => betterAmbience.weaponKick(k),
    playerWeaponSheathed: () => !!weaponRig.playerWeapon.sheathed,
    currentMinute: () => Math.floor(playerTicker.ownMinutes),
    currentPixelKey: () => `${playerTravelPixel().x},${playerTravelPixel().y}`,
    playerSinks: playerTicker.sinks,
    regionIndex: () => _questRegionIndex(),
    makeAreaHostile: _makeEnemiesHostile,
    waterLevelY: () => dwPlayer?.waterLevelY ?? null,
    say: (l) => townTalk.say(l),
    onPlayerHurt: (dmg, wpn) => {
      if (dmg <= 0) return;
      hurtPlayer(playerEntity, dmg);
      audio.playOneShot(hitSoundFor(wpn), PLAYER_HIT_VOLUME);
      playPlayerVoice(audio, playerPainVoice(playerEntity, dmg));
      surfacePlayer();
    },
    onArrow: (from, dir, f, aimFoe = null, extra = null) => {
      arrows.fire(from, dir, { enemy: true, shooterFoe: f, weapon: f.entity.weapon, aimFoe, ...(extra ?? {}) });
      audio.play3d(SOUND.ArrowShoot, from, 1, { maxDistance: 16 });
    },
    spellsByIndex: () => spellsByIndex,
    magicHooks: {
      explodeAt: (...a) => magic.explodeAt(...a),
      strikePlayer: (spell, casterLevel, foe) => { if (walkMode && playerSpawned) magic.strikePlayerFrom(spell, casterLevel, foe); },
      fireMissile: (from, spell, casterLevel, foe, aimAt = null) => {
        if (!(walkMode && playerSpawned)) return;
        magic.fireEnemyMissile(from, missileAimDirection(from, aimAt ?? targetAimPoint(null, player.pos, player.height)), spell, casterLevel, foe);
      },
    },
  });
  // Declared null early and assigned here once the pools exist; pixelBuild calls it as `rideGround?.()`.
  rideGround = (t, key, moved) => {
    for (const ride of [droppedLoot.groundMoved, droppedTorches.groundMoved, camps.groundMoved, exteriorFoes.groundMoved, cityGuards.groundMoved]) ride?.(t[0], t[2], t[0] + TERRAIN_SIZE, t[2] + TERRAIN_SIZE, moved);
    if (_seasonHoldKey === key && walkMode && playerSpawned && player.grounded) player.pos[1] += moved(player.pos[0], player.pos[2]);
  };

  const arenaSound = createArenaSound(audio); const arenaSessionBtn = createArenaSessionButton({ open: () => arenaGate.openWindow('bouts') });
  const {
    _arenaCityC, arenaBoutBegun, arenaHeal, arenaHeraldAct, ejectFromCourt, grantRaidSpoils, grantSerpentSpoils,
    grantSpoilsOutside, relayNowS,
  } = createArenaGrantsWorld({
    landBeforeGate, respawnOnlinePlayer, townTalk,
    get _arenaHourRun() { return _arenaHourRun; }, set _arenaHourRun(v) { _arenaHourRun = v; },
    get _sharedClockHeard() { return _sharedClockHeard; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get arenaBouts() { return arenaBouts; },
    get arenaGate() { return arenaGate; },
    get arenaOnline() { return arenaOnline; },
    get gateLink() { return gateLink; },
    get gateVeil() { return gateVeil; },
    get modes() { return modes; },
    get raidSpoils() { return raidSpoils; },
    get serpentSpoils() { return serpentSpoils; },
    get spoilsPool() { return spoilsPool; },
  });
  let arenaOnline = null;
  const arenaBouts = createArenaBouts({
    now: () => performance.now(), playerEntity, setPlayerBout,
    say: (l) => setMidScreenText(l, 2.6),
    notice: (lines) => { for (const l of lines) townTalk.say(l); },
    sound: arenaSound, drawHud: (m, o) => drawArenaHud(m, { ...o, hidden: !!o?.hidden || !hudRenderEnabled() }),
    renderer, getTexture, uploadRecordFrame,
    pay: (g) => addGold(playerEntity, g),
    heal: arenaHeal,
    crime: () => { setCrimeCommitted(playerEntity, CRIMES.Assault); _crimeResponse(); },
    gameMinutes: () => worldMinutes(),
    exhibitionVerdict: (hour, side) => arenaGate.verdictSeen(hour, side),
  });
  registerAttackResolutionListener('arena', (r) => arenaBouts.attackResolved(r));
  registerPlayerSwingListener('arena', (n) => arenaBouts.playerSwing(n));
  registerBlowDodgedListener('arena', (ai) => arenaBouts.blowDodged(ai));
  const arenaGate = createArenaGate({
    playerEntity, gameMinutes: () => worldMinutes(), showOverlay: (w) => townTalk.showOverlay(w), say: (l) => townTalk.say(l),
    liveHour: () => arenaBouts.hour(), begun: () => arenaBoutBegun(),
    heraldAct: (a) => arenaHeraldAct(a), atGate: () => (modes?.mode ?? 'exterior') === 'exterior' && nearArenaGate(player.pos, arenaHeraldAt()),
    onSand: () => (arenaBouts.stageKind() === 'city' ? arenaBouts.onSand() : null),
    online: () => arenaOnline,
  });
  const arenaCityPixel = () => { for (const p of built.values()) if (p.arena) return p; return null; };
  const arenaCityStage = {
    kind: 'city',
    centre: () => {
      const p = arenaCityPixel();
      if (!p) return _arenaCityC;
      const t = state.pixelTranslation(p.px, p.py), f = cityFloorCentre();
      _arenaCityC[0] = t[0] + p.arena[0] + f[0]; _arenaCityC[1] = t[1] + p.arena[1] + f[1]; _arenaCityC[2] = t[2] + p.arena[2] + f[2];
      return _arenaCityC;
    },
    spawn: (mobile, feet, o) => exteriorFoes.spawnFoe(mobile, feet, { yaw: o.yaw, gender: o.gender, level: o.level, loose: true, transient: true, managed: true, champion: null, ...(o.mirror ? { placed: true } : {}) })
      .then((f) => { if (f) { f.entity.bout = o.bout; f.entity.items = []; } return f; }),
    remove: (f) => exteriorFoes.removeFoe(f),
    heightAt: (x, z) => { const top = _arenaCityC[1] + 30; const d = collider.raycast([x, top, z], [0, -1, 0], 60); return Number.isFinite(d) ? top - d : null; },
  };
  function arenaHeraldAt() {
    const p = arenaCityPixel();
    const h = ARENA_GATE_PEOPLE.find((g) => g.role === 'herald');
    if (!p || !h) return null;
    const t = state.pixelTranslation(p.px, p.py);
    return [t[0] + p.arena[0] + h.x * 0.025, t[1] + p.arena[1], t[2] + p.arena[2] + (h.z + 4096) * 0.025];
  }
  const ARENA_NEAR_M = ARENA_GROUND_M, ARENA_FAR_M = 260;
  function arenaStageNow() {
    const mode = modes?.mode ?? 'exterior';
    if (mode === 'dungeon') return modes?.arenaFloorStage?.() ?? modes?.arenaPitStage?.() ?? null;
    if (mode !== 'exterior' || !walkMode || !playerSpawned || !arenaCityPixel()) return null;
    const c = arenaCityStage.centre();
    const d = Math.hypot(player.pos[0] - c[0], player.pos[2] - c[2]);
    if (d > (arenaBouts.stageKind() === 'city' ? ARENA_FAR_M : ARENA_NEAR_M)) return null;
    return arenaCityStage;
  }
  let _arenaFrames = 0;
  let _arenaHourRun = null;
  function arenaHerald() {
    const sand = arenaBouts.stageKind() === 'city' ? arenaBouts.onSand() : null;
    const ch = arenaGate.heraldChoice({ cityBout: sand, healthShare: (playerEntity.health ?? 0) / Math.max(1, playerEntity.maxHealth ?? 1), league: playerEntity.arenaLeague });
    townTalk.showOverlay(new ChoiceWindow({ lines: ch.lines, options: ch.options.map((o) => ({ code: o.code, label: o.label ?? undefined, action: () => arenaHeraldAct(o.act) })) }));
    return true;
  }

  let _lastEncMinutes = null;
  function runEncounterTick(playerFeet, isResting = false, { spawns = true } = {}) {
    const now = Math.floor(playerTicker.ownMinutes);
    if (_lastEncMinutes == null) _lastEncMinutes = now;
    revenantPresence(exteriorFoes.foes, { now });
    revenantSay(takeRevenantNotice(playerEntity), (l) => townTalk.say(l));
    // Jail, vampirism, the respawn clock skip, and deep sites set the flag; the encounter ticks clear it.
    const span = playerEntity.preventEnemySpawns ? 0 : Math.min(now - _lastEncMinutes, 1440);
    let _updatedGuards = false;
    // Online, the party rolls its wanderers once through the elected owner; a rest is always the rester's own roll.
    const _rollsForGroup = span <= 0 || !!playerEntity.isResting || amGroupRollOwner(online?.id ?? null, player.feetAt(), partyNear());
    for (let l = 0; l < span; l++) {
      const _m = modes?.mode ?? 'exterior';
      const hit = (!spawns || (walkMode && playerSpawned && player.isPlayerSwimming)) ? null : intermittentEnemySpawn({
        gameMinutes: _lastEncMinutes + l + 1, inside: _m !== 'exterior', inDungeon: _m === 'dungeon', isResting: false,
        skyMinutes: sharedClockOn() ? Math.floor(skyMinutes()) : null,
        restAsks: playerEntity.isResting ? playerEntity.restAsks : 1,
        inLocationRect: _musicInLocationRect() && !cromwarkDesolateAt(maps, playerTravelPixel().x, playerTravelPixel().y),
        climateIndex: maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),
        playerLevel: wildEncounterLevel(playerEntity, { night: isNight(minuteNow()) }),
      });
      if (hit && _m === 'exterior' && wildHere()) {
        if (hit.mobileType === WILD_GIANT) continue;
      }
      const _revenant = hit && _m === 'exterior' ? revenantToReturn(playerEntity, { now }) : null;
      if (_revenant) { Promise.resolve(_standEncounterFoe({ ...hit, mobileType: _revenant.mobileType, revenant: _revenant }, playerFeet)).then((f) => { if (!f) releaseRevenantStand(_revenant); }); break; }
      if (hit && _rollsForGroup) {
        const _road = getPref('roadEncounters') !== false && onTheRoad();
        if (_road && trivialOnRoad(hit.mobileType, effectiveLevel(playerEntity))) continue;
        const _company = _road ? roadCompany(hit.mobileType, effectiveLevel(playerEntity), Math.random()) : 0;
        for (let k = 0, n = wandererCount(hit.mobileType, partyExtraFoes(partySize()), _company); k < n; k++) _standEncounterFoe(hit, playerFeet);
        break;
      }
      if (!_updatedGuards) {
        _updatedGuards = true;
        // Guard conversion runs in exterior mode only, although this tick also runs in other modes, such as from
        // `advanceMinutes`.
        if (_m === 'exterior') cityGuards.makeNpcGuardsIntoEnemies({ pool: _guardPool(), playerFeet })
          .catch((e) => console.error('[guards]', e));
      }
    }
    _lastEncMinutes = now;
    if (playerEntity.preventEnemySpawns) playerEntity.preventEnemySpawns = false;
  }
  const _livingPeerWatch = new Set();
  const livingStrikeRoad = createRoadStrike({ roads: () => livingRoads, open: () => livingWorldOn() && _mode() === 'exterior', collider, cityGuards, hitEffects, playerEntity });
  const rrRiding = createRrRidingContacts({
    playerEntity,
    feet: () => player.pos, yaw: () => cam.yaw,
    livePersons: () => _livePersons.filter((seat) => !cityGuards.playerSparesPerson(seat.person)),
    foes: () => exteriorFoes.foes.filter((f) => !sparedByPlayer(f)), guards: () => cityGuards.guards.filter((g) => !cityGuards.playerSpares(g)),
    isGuardRecord: (f) => f._encounter === undefined && cityGuards.guards.includes(f),
    splashBlood: (pos, fwd) => hitEffects.showBloodSplash(0, pos, fwd, LETHAL_HIT),
    playClip: (clip, volume) => audio.playOneShot(clip, volume),
    ridingVolumeScale: () => (_travelSoundsOff ? 0 : RIDING_VOLUME_SCALE),
    spawnGuards: () => _spawnGuards(true),
    spawnCityGuard: (pos, yaw, feet) => cityGuards.spawnCityGuard(pos, yaw, feet),
    setCrime: (crime) => setCrimeCommitted(playerEntity, crime),
    retire: (person) => { livingDeedOf(person); for (const p of built.values()) if (p.population?.retire(person)) break; },
    hurtGuard: (f, damage, feet) => cityGuards.hurtGuard?.(f, damage, feet, null),
    damageFoe: (f, damage, feet) => exteriorFoes.damageFoe(f, damage, feet, null, { kind: 'melee' }),
    voice: (f) => enemyHeavyPainVoice(f),
    playVoice: (f, v) => audio.play3d(v.clip, [f.ai.feet[0], f.ai.feet[1] + 0.9, f.ai.feet[2]], monsterVolume(), { maxDistance: 16, pitch: 1 + v.pitchLift }),
  });
  function _crimeResponse() { _spawnGuards(true); }
  const arrestFlow = createArrestFlow({
    townTalk, playerEntity, regionIndex: () => _questRegionIndex(),
    onCourtScreen: () => cameraRecoiler.reset(),
    backButtonHeld: () => backButtonHeld,
    clearEnemies: () => { for (const f of [...exteriorFoes.foes]) { if (!f.dead) exteriorFoes.removeFoe(f); } lockOn.unlock(); },
    positionPlayerAtLocationEntrance: () => positionPlayerAtLocationEntrance(),
    say: (l) => townTalk.say(l),
    playSound: (clip) => audio.playOneShot(clip, 1),
    watchFlees: () => cityGuards.frighten(walkMode && playerSpawned ? player.pos : cam.pos) + (modes?.frightenWatch?.() ?? 0),
    warnsFirst: () => livingWorldOn(), regionName: (r) => REGION_NAMES[r] ?? 'this region', worldNow: () => trustedWorldMinutes(),
  });
  const standingWatch = createStandingWatch({
    playerEntity, townTalk, arrestFlow, cityGuards,
    guardPool: () => _guardPool(),
    playerFeet: () => [...(walkMode && playerSpawned ? player.pos : cam.pos)],
    regionIndex: () => _questRegionIndex(),
    regionName: (r) => REGION_NAMES[r] ?? 'this region',
    ownNow: () => ownMinutes(), worldNow: () => trustedWorldMinutes(),
    crimeResponse: () => _crimeResponse(),
    onStreet: () => (modes?.mode ?? 'exterior') === 'exterior' && playerSpawned,
    blocked: () => townTalk.overlayActive || !!modes?.overlayHeld || !!travelView?.active || !!raidDefendingHere()
      || duelEnemyNear() || areEnemiesNearby(exteriorFoes.foes)
      || !!naval?.hostileNear?.() || !!naval?.boarding,
  });
  installLegalNotices({ playerEntity, say: (l) => townTalk.say(l), regionName: (r) => REGION_NAMES[r] ?? 'this region' });
  const weaponRig = createWeaponRig({
    dropRefusal: () => poiTest?.dropRefusal() ?? null,
    activateHeld: () => held(keys, 'ActivateCenterObject') || _tapArmed > 0,
    renderer, canvas, fetchBytes, palette, audio, entity: playerEntity,
    collider: () => collider, missEffect: (k, p, o) => hitEffects.showMissEffect(k, p, o),
    actionDown: (action) => held(keys, action), torches: () => droppedTorches,
    say: (l) => townTalk.say(l),
    camera: () => ({ pos: player.eyeAt(), yaw: cam.yaw, pitch: cam.pitch, sneaking: !!player.isSneaking, feet: player.pos, climbing: !!(player.climb?.isClimbing || player.mantling || player.onWall),
      seat: _driverBodySeat ? { feet: _driverBodySeat.feet, yaw: _driverBodySeat.yaw, top: _driverBodySeat.top } : null,
      saddle: mwViewSaddle(),
      bob: [0, player.bobOffset ? player.bobOffset[1] : 0],
      move: motionBagOf(player),
      climb: climbRigInput(player, cam.yaw) }),
    spellArmed: () => magic.spellArmed(), readiedSpell: () => magic.readied?.() ?? null, abortSpell: () => magic.abortReadySpell(),
    sheetWindowUp: () => townTalk.overlay?.holdsScreen === true,
    actTool: () => gatherHost?.handTool() ?? null,
    technique: {
      motor: () => player,
      fireArrow: (from, dir, o) => arrows.fire(from, dir, { fromPlayer: true, weapon: o?.weapon ?? weaponRig.playerWeapon.weapon, muzzle: o?.sky ? { world: [...from] } : null, technique: o?.technique ?? null, ...(o?.speedScale ? { speedScale: o.speedScale } : {}), ...(o?.summoned ? { summoned: true } : {}) }),
      drainFatigue: (n) => drainExteriorFatigue(n),
      face: (p, from) => { if (!Array.isArray(p)) return; const o = Array.isArray(from) ? from : player.pos; cam.yaw = Math.atan2(p[0] - o[0], p[2] - o[2]); lookFilter.settle(); },
      blocked: () => gamePaused(),
      fx: (recipe, at, o) => magic.techniqueFx?.(recipe, at, o),
      shake: (k) => betterAmbience.weaponKick(k),
      sound: (clip, volume, pitch) => audio.playOneShot(clip, volume, pitch),
    },
  });
  createProfessionsBootWorld({
    actKeyWord, BAG_DEPOSIT_KEPT_TEXT, built, cam, canvas, collider, cookFireHere, craftStation, csaRuntime,
    deepWaters, exteriorFoes, gamePaused, getTexture, heightAt, locationIndex, maps, marksBook, motherlodeBook,
    onlineCheckpoint, pieceKept, player, playerTravelPixel, profBook, profChoose, profMint, profMintCraft,
    realmSession, renderer, saveSoon, seatHere, state, toldBalance, townTalk, uploadRecord, walkMode, workbenchHere,
    get _musicLoc() { return _musicLoc; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _storesReached() { return _storesReached; },
    get backButtonHeld() { return backButtonHeld; },
    get companyTerritory() { return companyTerritory; },
    get escRelock() { return escRelock; }, set escRelock(v) { escRelock = v; },
    get gatherHost() { return gatherHost; }, set gatherHost(v) { gatherHost = v; },
    get groundSampleAt() { return groundSampleAt; },
    get guildBook() { return guildBook; },
    get huntBodies() { return huntBodies; }, set huntBodies(v) { huntBodies = v; },
    get keys() { return keys; },
    get latch() { return latch; },
    get modeNow() { return modeNow; },
    get modes() { return modes; },
    get naval() { return naval; },
    get online() { return online; },
    get openBodyLoot() { return openBodyLoot; },
    get peerName() { return peerName; },
    get peersNear() { return peersNear; },
    get pointerSurfaces() { return pointerSurfaces; },
    get social() { return social; },
    get travelView() { return travelView; },
  });
  autoBuildArms(playerEntity);
  window.__weaponDebug = () => JSON.stringify({
    sheathed: weaponRig.playerWeapon.sheathed,
    weaponType: weaponTypeForItem(weaponRig.playerWeapon.weapon),
    weaponName: weaponRig.playerWeapon.weapon?.name ?? weaponRig.playerWeapon.weapon?.templateIndex ?? null,
    equipCountdown: playerEntity?.equipCountdown ?? 0,
    widgetOn: modSetting('weapon-widget', 'Enabled'),
    toggleSheathCalls: weaponRig.toggleSheathCalls,
    armBuiltFor: armBuiltFor(),
    armWantedFor: armIdentityOf(playerEntity),
    armState: armsReady() ? 'standing' : 'down',
  });
  const playerSpellSinks = {
    hurt: (n) => { if (n > 0) hurtPlayer(playerEntity, n); },
    heal: (n) => { if (n > 0) { playerEntity.health = Math.min(playerEntity.maxHealth, playerEntity.health + n); surfacePlayer(); } },
    drainMagicka: (n) => { if (n > 0) { playerEntity.magicka = Math.max(0, (playerEntity.magicka ?? 0) - n); surfacePlayer(); } },
    restoreMagicka: (n) => { if (n > 0) { playerEntity.magicka = Math.min(playerEntity.maxMagicka ?? Infinity, (playerEntity.magicka ?? 0) + n); surfacePlayer(); } },
    drainFatigue: (n, a = null) => drainExteriorFatigue(a?.bundleDuel ? Math.min(n, Math.max(0, (playerEntity.fatigue ?? 0) - 1)) : n),
    restoreFatigue: (n) => { if (n > 0) { playerEntity.fatigue = Math.min(maxFatigue(playerEntity), (playerEntity.fatigue ?? 0) + n); surfacePlayer(); } },
    say: (l) => townTalk.say(l),
  };
  const _castSeen = new Map();
  let _castFrame = 0;
  let _veilT = 0;
  const _peerMapPoses = new Map();
  const _veils = new Map();
  const _hiddenPeers = new Set();
  const gateCrowd = createGateCrowd();
  const peerRange = createPeerRange();
  const magic = createPlayerMagic({
    renderer, audio, getTexture, uploadRecord, uploadRecordFrame,
    lairHere: createLairDoor({ maps, blocks, arch, locations: locationIndex, dungeons: _bountyDungeonPixels, regions: _dungeonRegionPixels, here: playerTravelPixel }),
    allyMarks: (sp) => allyMarksNear(sp),
    peerBodies: () => peersNear(),
    companionBodies: () => [...crewAshore.bodies(), ...revenantAshore.bodies(), ...necro.bodies(), ...thralls.bodies()],
    duelMark: () => { if (!duelMgr.fighting) return siegeSpellMarks(); const b = duelBody(duelMgr.opponent); return b ? { ...b, name: peerName(b.id) ?? 'your opponent' } : null; },
    castAtDuel: (id, sp) => duelSpellOut(id, sp),
    boxMarks: () => serpentHost?.handBoxes?.() ?? null,
    castAtBox: (sp, q, caster) => serpentSpell.cast(sp, q, caster),
    castRefusal: () => modes?.castRefusal?.() ?? null,
    spellRefusal: (sp) => battleSpellRefusal(sp),
    collider: liveCollider(() => ((modes?.mode === 'interior' && modes?.interiorCollider) ? modes?.interiorCollider : collider)),
    playerEntity,
    playerSinks: playerSpellSinks,
    say: (l) => townTalk.say(l),
    now: () => playerTicker.ownMinutes,
    onNewReadySpell: (sp) => questBridge?.machine?.notifyNewReadySpell?.(sp),
    onCastReadySpell: (sp) => questBridge?.machine?.notifyCastReadySpell?.(sp),
    startCastAnim: (sp, onRelease) => !!(modes?.liveArm?.()?.rig ?? weaponRig)?.castSpellAnim?.(sp?.rangeType, sp?.element, onRelease),
    // Wrapped in an arrow because `allyTargetPick` is declared below this engine's build.
    allyTarget: (eye, dir, reach, sp) => allyTargetPick(eye, dir, reach, sp),
    castAtAlly: (id, frame) => castAtAllyDoor(id, frame),
    fallenTarget: (eye, dir, reach) => fallenTargetPick(eye, dir, reach),
    raiseFallen: (f) => raiseFallenDoor(f),
    rescueTarget: (eye, dir, reach) => allyTargetPick(eye, dir, reach), rescuePeer: (id) => rescueLink.send(id),
    surfacePlayer,
    // Enemies come from the exterior pools outdoors and from `_insidePool()` in interiors; dungeon mode gets none
    // from here.
    foes: () => (_mode() === 'exterior' ? [...cityGuards.guards, ...exteriorFoes.foes]
      : _mode() === 'interior' ? _insidePool()
        : []),
    foeSinks: (f, fromPlayer) => enchantFoeSinks(f, fromPlayer),
    absorbCtx: () => ((modes?.mode ?? 'exterior') === 'exterior'
      ? { inside: false, day: !isNight(minuteNow()) }
      : { inside: true, day: false }),
    onDispel: ({ group, chance, targets = null }) => {
      const list = getNearbyObjects(detectFeed.scanNow(), group) ?? [];
      const gone = dispelNearby(list.map((no) => no.ref).filter((f) => (!targets || targets.includes(f)) && !inBout(f) && !sparedByPlayer(f)), () => Math.floor(Math.random() * 100) < chance);
      for (const f of gone) (_mode() === 'interior' ? modes?.interiorPool?.() : exteriorFoes)?.removeFoe(f);
      if (gone.length) townTalk.say(`${gone.length} dispelled.`);
    },
    onDispelMagic: (d) => {
      if (!modes?.openDispelPicker?.({ chance: d.chance })) {
        townTalk.say('You cannot concentrate on that right now.');
      }
    },
    onIdentify: (d) => {
      if (!modes?.openIdentifyWindow?.({ chance: d.chance, refund: d.refund })) {
        townTalk.say('You cannot concentrate on that right now.');
      }
    },
    onCreateItem: (d) => {
      if (!modes?.openCreateItemPicker?.({ rounds: d.rounds })) {
        townTalk.say('You cannot concentrate on that right now.');
      }
    },
    onTeleport: (action) => teleportPrompt(action),
  });
  const _mode = () => (modes?.mode ?? 'exterior');
  const {
    FRAME_LIVE_MS, _dungeonPool, _foeSenses, _guardPool, _insidePool, _liveEnemyDatabase, _standBountyDungeonPack,
    _standBountyPack, _standCampEncounter, _standEncounterFoe, _standLooseFoe, bannersHung, campMembers,
    crowdDrawnHere, enchantFeet, enchantFoeSinks, enchantFoes, enchantReplaceFoe, enchantSpellToOwner,
    exteriorFoePool, festivalStage, foeSinks, hallBanners, journeyMet, onTheRoad, rrRidingContacts, seatBanners,
    sifritFrame, veilOf, yards,
  } = createFoesWorld({
    _bountyFarmLocs, _inAnyLocationRect, _inRock, _livePersons, _lptSway, _lptWindfall, _mode, _nearRoad,
    _overDeepWater, _veils, arch, bannerPass, blocks, built, cam, camps, canvas, chapterSheet, cityGuards, collider,
    cpuModels, csaPixelAt, exteriorFoes, gamePaused, gateCrowd, getGpuMesh, getTexture, harbourBook, homeDecor,
    homeLayoutsOnline, livingQuarry, lowPolyTrees, maps, navalOn, onlineHomes, peerRange, pipeline, player,
    playerTicker, previewHomeLook, realmSession, renderer, rrRiding, seasons, seatBook, seatHere, state, surfaceAt,
    townTalk, tvSeaY, uploadRecord, uploadRecordFrame, walkMode, yardCull,
    get _homeLayoutsApplied() { return _homeLayoutsApplied; },
    get homesApi() { return homesApi; },
    get bountyFarms() { return bountyFarms; }, set bountyFarms(v) { bountyFarms = v; },
    get campFeet() { return campFeet; },
    get gamepad() { return gamepad; },
    get keys() { return keys; },
    get modes() { return modes; },
    get naval() { return naval; },
    get onlineCheckpoint() { return onlineCheckpoint; },
    get partySize() { return partySize; },
    get playerSpawned() { return playerSpawned; },
    get quays() { return quays; }, set quays(v) { quays = v; },
    get season() { return season; },
    get seasonsActive() { return seasonsActive; },
    get sifritFight() { return sifritFight; },
    get starfall() { return starfall; },
    get touch() { return touch; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get wildFoes() { return wildFoes; },
    get wildGated() { return wildGated; },
    get wildStealth() { return wildStealth; },
    get wildTravelling() { return wildTravelling; },
  });
  let _farmSyncT = 0;
  let _noticeTown = /** @type {{ mapId: number|null, at: number } | null} */ (null);
  let _mailFrameAt = -Infinity;
  sifritFxFoes(() => exteriorFoes.foes);   // SIFRIT: a peer's summons get their portal too
  sifritFxFoes(() => _dungeonPool()?.foes ?? []);
  const sifritFight = createSifritFight({
    foes: () => exteriorFoes.foes,
    stand: (mt, at) => exteriorFoes.spawnFoe(mt, at, { loose: true, transient: true }),
    remove: (m) => exteriorFoes.damageFoe(m, 1e9, m.ai?.feet ?? [0, 0, 0], null, { fromPlayer: false, whole: true }),
  });
  function travelEnemiesLine() { return blockerLine(localizedText('cannotTravelWithEnemiesNearby', CANNOT_TRAVEL_ENEMIES_TEXT), exteriorFoePool(), player.feetAt()); }
  const detectFeed = createDetectFeed(playerEntity, {
    entities: () => (_mode() === 'interior' ? _insidePool() : exteriorFoePool()).filter((f) => !f.dead && f.ai).map(foeNearbyRecord),
    loot: () => nearbyLootRecords({ piles: droppedLoot._piles, foes: exteriorFoePool() }),
    feet: () => enchantFeet(),
  });
  {
    setDefaultEnchantCtx(createEnchantCtx({
      // `_travelUIHolder.ui` is assigned when the travel map is built, so the UI is read through the holder.
      travelUIShowing: () => !!_travelUIHolder.ui?.isShowing,
      playerEntity,
      spellsByIndex: () => spellsByIndex,
      now: () => Math.floor(playerTicker.ownMinutes),
      sinks: {
        hurt: (n) => { if (n > 0) hurtPlayer(playerEntity, n, arenaBouts.playerSpare() ?? {}); },
        heal: (n) => { if (n > 0) { playerEntity.health = Math.min(playerEntity.maxHealth, playerEntity.health + n); surfacePlayer(); } },
      },
      playerSpellSinks,
      say: (l) => townTalk.say(l),
      magic: () => liveCastEngine(_mode(), modes?.dungeonCtx ?? null, magic),
      foes: () => enchantFoes(),
      foeSinks: (f) => enchantFoeSinks(f),
      feet: () => enchantFeet(),
      standLooseFoe: _standLooseFoe,
      bossSpell: (record, target) => { modes?.dungeonCtx?.spellOnBoss?.(record, target); },
      spellToOwner: (f, record, level) => enchantSpellToOwner(f, record, level),
      messageBox: (id) => {
        const lines = plainLines(townTalk.lines(id));
        if (lines?.length) messageBox(lines);
      },
      openCharacterSheet: () => townTalk.showOverlay(makeCharSheetWindow()),
      replaceFoe: (targetEntity, mobileType) => enchantReplaceFoe(targetEntity, mobileType),
    }));
  }
  subscribeFoePools(playerTicker, [() => cityGuards.guards, () => exteriorFoes.foes], foeSinks);
  const _quarryOf = new WeakMap();
  const useHooks = {
    revealMap: () => { const r = revealLocation('readMap'); return r ? r.shown || r.name : null; },
    drinkPotion: (key, potent) => magic.drinkPotion(key, potent),
    getQuest: (uid) => questBridge?.machine.getQuest(uid) ?? null,
  };

  const packDoors = {
    openBook: openBookHook,
    placeCamp: (item, list) => camps.placeItem(item, list ?? playerEntity.items ?? []),
    openPortal: (item, list) => openPortalStone(item, list),
    openSpellbook: () => { const b = makeSpellbookWindow(); if (b) townTalk.showOverlay(b); },
  };
  const revealLocation = (noteKey) => {
    const dfLoc = locationIndex.get(`${playerTravelPixel().x},${playerTravelPixel().y}`);
    const region = dfLoc ? maps.getRegion(dfLoc.regionIndex) : null;
    if (!region) return null;
    const rows = region.mapTable.map((row, i) => ({
      mapId: row.mapId, discovered: row.discovered,
      name: region.mapNames[i], regionName: region.name,
    }));
    const picked = discoverRandomLocation(rows.filter((row) => !cromwarkSettlementRemoved(row.mapId)));
    if (!picked) return null;
    const shown = getLocalizedLocationName(picked.mapId, picked.name);
    questBridge?.notebook?.addNote(REVEAL_NOTE_TEXT[noteKey]?.replace('%map', noteKey === 'readMap' ? shown : picked.name) ?? '');
    _locationRevealedByMapItem = shown;
    return { name: picked.name, mapId: picked.mapId, shown };
  };
  let _locationRevealedByMapItem = null;

  let _spellbook = null;
  const {
    _foeInTownRect, _isPlayerInTownStrict, _questSyncSeen, _storesReached, _townWatchFrame, checkCanceledByFollower,
    makeCharSheetWindow, makeInventoryWindow, makeJournalWindow, makeSpellbookWindow, openBodyLoot, partyMembersHere,
    questSyncTick, quickOffHand, quickSpell, quickSwap, quickSwitchHand, quickUse, scryWhere, shareQuestWithParty,
    tickQuickHold, toggleSpellbook, useMagicItem,
  } = createPlayerWindows({
    _guardPool, _musicInLocationRect, _musicLocationType, cam, cityGuards, dropFeet, droppedLoot, exteriorFoes,
    gamePaused, getTexture, hccRuntimeOn, livingRegardDay, livingTownOfId, magic, mapDict, maps, packDoors, palette,
    player, playerTicker, playerTravelPixel, renderer, state, townTalk, uploadRecord, useHooks, walkMode, weaponRig,
    get _cancelSeen() { return _cancelSeen; },
    get _musicLoc() { return _musicLoc; },
    get _questLoc() { return _questLoc; },
    get _spellbook() { return _spellbook; }, set _spellbook(v) { _spellbook = v; },
    get canPostItemInChat() { return canPostItemInChat; },
    get keys() { return keys; },
    get linkItemInChat() { return linkItemInChat; },
    get livingRelations() { return livingRelations; },
    get modes() { return modes; },
    get nearAccount() { return nearAccount; },
    get pageShareHere() { return pageShareHere; },
    get pauseDoorHooks() { return pauseDoorHooks; },
    get playerSpawned() { return playerSpawned; },
    get poiTest() { return poiTest; },
    get postItemInChat() { return postItemInChat; },
    get questBridge() { return questBridge; },
    get showQuestPlace() { return showQuestPlace; },
    get social() { return social; },
    get socialLink() { return socialLink; },
    get toggleTravelMap() { return toggleTravelMap; },
  });
  let _cancelSeen = new Map();
  const outdoorRestDeps = createRestDeps(playerEntity, {
    onClosedUnrested: () => cancelPartyRestStart(),
    partyRest: () => partyRestHere(),
    topWindow: () => townTalk.overlay,
    box: (rows) => townTalk.showOverlay(new ActionTextBox(rows)),
        ask: (rows, onYes, onNo, opts = {}) => townTalk.showOverlay(new YesNoBoxWindow({ rows, onYes, onNo, ...opts })),
    advanceMinutes: (n) => { playerTicker.advance(n); runEncounterTick(walkMode && playerSpawned ? player.pos : cam.pos, true); },
    tickQuests: () => questBridge?.machine?.tick?.(),
    enemiesNearby: () => duelEnemyNear() || areEnemiesNearby(
      [...cityGuards.guards, ...exteriorFoes.foes], { resting: true }) || navalHostileNear(),
    onEnemyBreak: () => { playerEntity._restEnemyBreakAt = performance.now(); },
    canceledByFollower: () => checkCanceledByFollower(),
    camp: { open: (night) => campRest.open(night), verdict: () => campRest.verdict(), settle: () => campRest.settle(), close: () => campRest.close() },
    place: () => ({
      inTownOutside: _isPlayerInTownStrict(),
      inTownLocation: isPlayerInTown(_musicLocationType()),
      insideBuilding: false,
    }),
    commitCrime: (crime, spawnGuards) => {
      setCrimeCommitted(playerEntity, crime);
      if (spawnGuards) _crimeResponse();
    },
    endLines: (id) => townTalk.lines(id),
    onClose: () => { if (townTalk.overlay?.isRestWindow) townTalk.closeOverlay?.(); },
    say: (msg) => townTalk.say(msg),
    onLevelUp: () => {
      announceLevelUp(playerEntity, {
        say: (m) => townTalk.say(m),
        open: () => townTalk.showOverlay(makeCharSheetWindow()),
      });
    },
    day: () => !isNight(minuteNow()),
    inside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    restKind: () => (_restFromBed ? 'bed' : camps.fireNear(walkMode && playerSpawned ? player.pos : cam.pos) ? 'camp' : 'rough'),
    restPoint: () => (_restFromBed ? { kind: 'bed', where: null } : camps.restPointAt(walkMode && playerSpawned ? player.pos : cam.pos)),
    onNightSlept: () => camps.spendNightNear(walkMode && playerSpawned ? player.pos : cam.pos),
  });
  let _restFromBed = false;
  const { toggleRest } = createRestToggleWorld({
    collider, outdoorRestDeps, player, townTalk,
    get _restFromBed() { return _restFromBed; },
    get markPartyRestSpent() { return markPartyRestSpent; },
    get modes() { return modes; },
    get partyRestGate() { return partyRestGate; },
    get strangerRestGate() { return strangerRestGate; },
  });
  const arrows = new ArrowFlight({ getGpuMesh, collider: () => collider, effects: hitEffects, loot: droppedLoot, pixelKeyAt: () => `${playerTravelPixel().x},${playerTravelPixel().y}` });
  let _travelMap = null;
  // A function declaration, so the paper doll preload above this line can call it.
  function paperDollWhere() {
    const px = playerTravelPixel();
    return { region: maps.getPoliticIndex(px.x, px.y) - 128, regionCount: maps.regionCount };
  }

  // In dungeon mode the pixel is the streamer's current pixel, not one converted from dungeon-local coordinates.
  function playerTravelPixel() {
    if ((modes?.mode ?? 'exterior') === 'dungeon') return { x: state.current.x, y: state.current.y };
    const wc = state.worldCoords(walkMode ? player.pos : cam.pos);
    return worldCoordToMapPixel(wc.x, wc.z);
  }
  function playerTravelOrigin() {
    return playerTravelPosition(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel());
  }
  function travelOriginMapId() {
    const here = playerTravelPixel(), from = playerTravelOrigin();
    if (from.x === here.x && from.y === here.y) return _musicLoc?.mapTableData?.mapId ?? null;
    return locationIndex.get(`${from.x},${from.y}`)?.mapTableData?.mapId ?? null;
  }
  const { exteriorSurfaceNow, footsteps, groundSampleAt, playerGroundTile } = createGroundStepsWorld({
    built, cam, collider, heightAt, player, state, walkMode,
  });
  let _lastFootstepKind = 0;
  function locationLandingFor(px, py, { noMarkers = false, travelStart = null } = {}) {
    const key = `${px},${py}`;
    const dfLoc = locationIndex.get(key);
    if (!dfLoc?.exterior?.exteriorData) return null;
    const b = built.get(key);
    const tilePos = getLocationTerrainTileOrigin(dfLoc);
    const origin = b?.locOrigin
      ? [b.locOrigin[0], b.locOrigin[1], b.locOrigin[2]]
      : [tilePos.x * tileSide, 2.0 * 0.025, tilePos.y * tileSide];
    const startMarkers = b?.locBlocks && !noMarkers
      ? locationStartMarkers(b.locBlocks.map((bl) => ({
        originX: bl.originX, originZ: bl.originZ, flats: collectBlockFlats(bl.dfBlock, 0),
      })))
      : [];
    const at = locationArrivalLanding(dfLoc, {
      origin,
      startMarkers,
      travelStart,
      worldPos: travelStart ? mapPixelToWorldCoords(px, py) : null,
    });
    if (!at) return null;
    return { pos: [at.pos[0], at.pos[1] + state.compensation[1] + 2, at.pos[2]], yaw: at.yaw, grounded: at.grounded,
      edgePos: [at.edge[0], at.edge[1] + state.compensation[1] + 2, at.edge[2]] };
  }

  const partyLanding = createPartyArrivalHost({
    state, collider, seaY: tvSeaY,
    sync: () => { csaPeers.frame(0); csaSyncColliders(); },
    waiting: (line) => { _partyWaitLine = line; townTalk.say(line); },
  });
  let _unstreamedLanding = null;
  // modEvent is 'travel' for the popup, 'load' for a load, and null for any other jump, with no season event.
  async function _teleportToPixel(px, py, localPos = null, { grounded = false, arriveMinutes = null, reposition = REPOSITION.None, travelStart = null, modEvent = null, resolveArrival = null } = {}) {
    reachEvents.reset(); sealHost.clearSafe();
    cameraRecoiler.reset();
    climbFeel.reset();
    const unstreamed = _streamedLanding(px, py);
    if (unstreamed) { px = unstreamed.px; py = unstreamed.py; localPos = null; resolveArrival = null; }
    dwTeleported(performance.now() / 1000); doorToken.jumping();
    if (modEvent !== 'load') navalStow();
    if (modEvent == null && !resolveArrival) csaPreJump();
    csaOnTeleport();
    navalTransition();
    if (modEvent !== 'load' && travelOptions?.route && travelOptions.isTravelActive) travelOptions.messages.pauseTravel();
    modes?.abortTransition?.();
    // The arrival season is set from `arriveMinutes` before the destination builds, because fast travel advances
    // the clock only after the teleport.
    refreshSeason(arriveMinutes ?? skyMinutes());
    _snowArrival = arriveMinutes != null && Number.isFinite(arriveMinutes) ? eventMinuteOfSky(arriveMinutes) : null;
    _seasonStraightening = true;
    _reskin.clear();
    _seasonHoldKey = null;
    _wasInLocationRect = false;
    resetPlayerGpsState(modEvent);
    // Every jump but a load stops a route's walk, since the route aims at a leg the jump leaves behind.
    if (modEvent !== 'load') routByJump();
    // destroyPixel frees only corpse batches, so live enemies are handed over and cleared here.
    handOverSiteFoes();
    exteriorFoes.clearLive();
    wodCarry.clear();
    for (const list of _dwRubbleCarry.values()) for (const r of list) dwFreeRubble(r);
    _dwRubbleCarry.clear();
    _dwGuards.clear();
    wodSlots.clear();
    cityGuards.clearLive();
    lockOn.unlock();
    raidPoolCleared();
    magic.clearMissiles();
    arrows.arrows.length = 0;
    // state.init gives no offset to ride, so grass, blood, snow, wind, and haze are cleared or re-offset here.
    labGrassField = null;
    hitEffects.clear();
    _livingHideoutsHost?.clear();
    // Camps are snapshotted before `state.init` re-anchors the origin and restored after it.
    const campsHeld = camps.snapshot(campToNatives);
    camps.destroyAll();
    for (const key of [...built.keys()]) {
      const [bx, by] = key.split(',').map(Number);
      destroyPixel(bx, by);
      state.release(bx, by);
    }
    queue.length = 0;
    queue.push(...state.init(px, py));
    if (wod) wodSlots.step(px, py, state.terrainDistance, StreamingWorldState.onMap);
    _wodArrival = wodArrivalOf(queue);
    camps.restore(campsHeld, campFromNatives);
    // `state.init` re-anchors the origin without returning an offset, so the door cache generation is bumped here.
    doorGeneration += 1;
    bountyFarms?.destroyAll();
    quays?.destroyAll();
    lefay?.destroyAll();
    poiHost?.destroyAll();
    merchantYards?.destroyAll();
    portHost?.destroyAll();
    wardenShows?.destroyAll();
    riteHost?.destroyAll();
    starfall?.destroyAll();
    csaReanchor(state.initOffset);
    snowfall.offsetOrigin(state.initOffset);
    windfall.offsetOrigin(state.initOffset);
    atmosphere.offsetOrigin(state.initOffset);
    hazeGl?.offsetOrigin(state.initOffset);
    heatHaze.reset();
    _streamSince = null;
    // The camera is recentered into the new pixel's square before the build awaits.
    const eye = walkMode ? player.pos : cam.pos;
    if (!(eye[0] >= 0 && eye[0] < TERRAIN_SIZE && eye[2] >= 0 && eye[2] < TERRAIN_SIZE)) {
      if (walkMode) player.spawn(TERRAIN_SIZE / 2, player.pos[1], TERRAIN_SIZE / 2);
      cam.pos = walkMode ? player.eyeAt() : [TERRAIN_SIZE / 2, cam.pos[1], TERRAIN_SIZE / 2];
    }
    _loadingDest = { x: px, y: py }; setLoadingPlace(placeAtPixel(px, py));
    const first = queue.shift();
    if (seasonsActive && modEvent === 'travel') await seasons.onPostFastTravel().catch((e) => console.warn('[seasons] travel:', e?.message ?? e));
    if (seasonsActive && modEvent === 'load') await seasons.onLoad().catch((e) => console.warn('[seasons] load:', e?.message ?? e));
    let dest;
    try { dest = await awaitedBuild(first.px, first.py); }
    finally { _seasonStraightening = false; }
    if (seasonsActive && modEvent === 'travel') seasons.onUpdateTerrainsEnd();
    // The start-marker arm runs against the pixel just built, never the pixel being left.
    const wantsLanding = reposition === REPOSITION.RandomStartMarker
      || reposition === REPOSITION.DirectionFromStartMarker;
    const hint = reposition === REPOSITION.DirectionFromStartMarker ? travelStart : null;
    const landing = wantsLanding ? locationLandingFor(px, py, { travelStart: hint }) : null;
    const local = landing?.pos ?? localPos;
    const ground = landing ? landing.grounded : grounded;
    const raw = local ?? [TERRAIN_SIZE / 2, dest.centerHeight + state.compensation[1] + 2, TERRAIN_SIZE / 2];
    let pos = walkMode && (!local || ground) ? floorLanding(collider, raw, ARRIVAL_REACH, ARRIVAL_LIFT) : raw;
    if (walkMode && landing && pos[1] - raw[1] > OBSTRUCTED_ABOVE) {
      const eraw = landing.edgePos;
      pos = floorLanding(collider, eraw, ARRIVAL_REACH, ARRIVAL_LIFT);
      console.warn(`[travel] start marker at ${raw[0].toFixed(1)},${raw[2].toFixed(1)} stands in geometry (floor ${(pos[1] - raw[1]).toFixed(1)} above the flat) - landing at the edge instead`);
    }
    if (walkMode && (!local || ground) && heldInSolid(collider, pos)) {
      const open = openGroundNear(collider, pos[0], pos[2], { dry: (floor) => floor >= tvSeaY() });
      if (open) {
        console.warn(`[travel] landing at ${pos[0].toFixed(1)},${pos[2].toFixed(1)} stands inside a rock - on open ground ${Math.hypot(open[0] - pos[0], open[2] - pos[2]).toFixed(0)} away instead`);
        pos = open;
      }
    }
    const resolved = resolveArrival ? await resolveArrival(pos) : null;
    if (resolved) pos = resolved.pos;
    if (walkMode) { player.spawn(pos[0], pos[1], pos[2]); playerSpawned = true; }
    cam.pos = [pos[0], pos[1] + (walkMode ? 0 : 40), pos[2]];
    if (resolved?.yaw != null) cam.yaw = resolved.yaw;
    else if (landing) cam.yaw = landing.yaw;
    questBridge?.onInitWorld();
    if (_unstreamedLanding) {
      townTalk.say(_unstreamedLanding === 'ether' ? `${ETHER_SEA_TITLE} is closed. You wake in the Bay's waters.` : 'That land is not part of this game. You wake at the edge of the Iliac Bay.', 7);
      _unstreamedLanding = null;
    }

    npcSession.onWorldChanged();
    // The exterior frame alone syncs topics, so a restore landing inside a building needs this call.
    syncTopics();
  }


  let _teleporting = false;
  function cacheExteriorScene(pixel) {
    cacheScene(_sceneCache(), worldSceneName(pixel.x, pixel.y), {
      lootContainers: droppedLoot.snapshotWorld((pos) => state.worldCoords(pos))
        .map((sp) => ({ ...sp, containerType: LOOT_CONTAINER_TYPES.DroppedLoot, y: groundFrameNative(sp.nativeX, sp.nativeZ, sp.y - state.compensation[1]) })),
      droppedTorches: droppedTorches.snapshot((pos) => { const wc = state.worldCoords(pos); return [wc.x, groundFrameHeight(pos[1] - state.compensation[1], pos[0], pos[2]), wc.z]; }),
      terrainScale: STREAMING_TERRAIN_SCALE,
    });
  }
  async function enterLinkedBankCabin({ loading = false } = {}) {
    if (!csaOn() || !csaRuntime || (!loading && worldMoveBusy())) return false;
    const result = ensureBankCabinLink();
    if (result.status !== 'linked') return false;
    const link = result.link;
    if (link.type !== playerEntity.ownedShip) return false;
    const boat = csaRuntime.AllBoats.find((b) => b.uid === link.uid && b.hull === link.hull && !b.inside);
    if (!boat?.MapPixel) { townTalk.say('Summon your linked ship from Holdings > Fleet, or place its parts, first.'); return true; }
    if (!loading && (wildTeleportRefused(boatPixelOf(boat)) || veilRefused(boatPixelOf(boat)))) return true;
    if (csaRuntime.isSailing() || navalHostileNear()) { townTalk.say(csaRuntime.isSailing() ? CABIN_REFUSAL.helm : CABIN_REFUSAL.enemies); return true; }
    modes?.forceExitToExterior({ cacheScene: !loading });
    cabinLink.close();
    const wasMoving = _teleporting; _teleporting = true;
    hudFade.smashHUDToBlack();
    try {
      await _teleportToPixel(boat.MapPixel.X, boat.MapPixel.Y);
      const trigger = boat.BoardTriggers?.[0];
      if (!trigger) { townTalk.say('Your linked ship has no boarding point.'); return true; }
      csaSyncColliders();
      csaRuntime.activate(CSA_TRIGGER_MODEL.board, { node: trigger, root: boat.GameObject, distance: 0 }, 'grab');
      const origin = state.worldCoords(boat.GameObject.position);
      const cabin = { v: 1, uid: boat.uid, hull: boat.hull, origin: [origin.x, boat.GameObject.position[1] - state.compensation[1], origin.z],
        deck: csaLocalOf(csaDeckPose(boat), player.pos), yaw: cam.yaw };
      if (!await modes?.enterSailingCabin(cabin)) townTalk.say('Your linked ship cabin could not be entered.');
    } finally { _teleporting = wasMoving; hudFade.fadeHUDFromBlack(); }
    return true;
  }

  function madeSay(rule) { const t = madeSaysHere(rule); if (madeRuleHere('says') === 'hour') sdSay(t); else setMidScreenText(t); }

  let _recalling = false;
  function routByJump() {
    for (const { r, f } of revenantRoutSweep(playerEntity)) revenantSay(revenantRoutedEvent(r, { archive: f.archive ?? f.mobileArchive ?? null }), (l) => townTalk.say(l));
  }

  let _respawning = false;
  let _traveling = false;
  let _partyArrivalPending = false;
  let _partyTravelOriginBoat = null;
  function closeWindowsForLoad() {
    for (let n = 0; n < 16 && townTalk.overlay && !(townTalk.overlay instanceof DeathScreen); n++) townTalk.closeOverlay();
    if (townTalk.overlay instanceof DeathScreen) townTalk.discardBeneath(townTalk.overlay);
    modes?.discardBeneathDeath?.();
  }
  function landBeforeGate(g) {
    const l = gateLandingFor(g, { pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z) });
    if (!l) return false;
    player.spawn(l.pos[0], l.pos[1] + 0.15, l.pos[2]);
    cam.yaw = Math.atan2(l.normal[0], l.normal[2]); cam.pitch = 0;
    cam.pos = player.eyeAt();
    return true;
  }

  let _goLeadBusy = false;
  async function fastTravelTo(pick, opts, computed) {
    if (worldMoveBusy()) return;
    if (_traveling) return;
    if (_goLeadBusy) return;
    if (typeof pick.besideAt !== 'function' && wagonRiders?.seated()) { tvSay(TRAVEL_VIEW_TEXT.rider); hudFade.clearFade(); return false; }
    const wildTrip = wildTravelGate(pick.pixel, computed?.piecesCost ?? 0);
    if (!wildTrip.ok) { hudFade.clearFade(); return false; }
    const partyArrival = walkMode && typeof pick.besideAt === 'function';
    const departure = partyArrival ? {
      pixel: { ...playerTravelPixel() }, native: state.worldCoords(player.pos),
      y: player.pos[1] - state.compensation[1], yaw: cam.yaw,
      boat: csaBoatUnderMe(), local: null,
    } : null;
    if (departure?.boat) departure.local = csaLocalOf(csaDeckPose(departure.boat), player.pos);
    _partyTravelOriginBoat = departure?.boat ?? null;
    _partyArrivalPending = partyArrival;
    let hccPostDue = false;
    const upkeepWagonWent = hccOn() ? !!hccRuntimeOn()?.wagonGoesOnJourney?.() : hasTransport(TRANSPORT_SMALL_CART);
    if (!partyArrival && !hccRuntimeOn()?.wagonGoesOnJourney?.() && wagonRiders?.release()) _hccDirty = true;
    if (!partyArrival && wagonRiders?.announce(pick.pixel)) { _hccDirty = true; _goLeadBusy = true; try { await new Promise((r) => setTimeout(r, GO_LEAD_MS)); } finally { _goLeadBusy = false; } }
    try {
      // The mod's pre-travel hook runs before _traveling rises and before the fare is paid, as DFU orders it.
      hccRuntimeOn()?.handlePreFastTravel();
      hccPostDue = true;
      _traveling = true;
      navalStow();
      if (csaRuntime && !partyArrival) csaCall(() => csaRuntime.OnPreFastTravel());
      const payFare = () => {
        deductGoldPieces(playerEntity, computed.piecesCost ?? 0);
        deductGold(playerEntity, computed.totalCost - (computed.piecesCost ?? 0));
      };
      if (!partyArrival) payFare();
      wildTravelPaid(wildTrip);
      if (warmAshesOn()) warmAshesPreTravel({ oceanPixels: computed.oceanPixels ?? 0, travelShip: !!opts.travelShip });
      if (isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel())) cacheExteriorScene(playerTravelPixel());
      const travelStart = state.worldCoords(walkMode ? player.pos : cam.pos);
      let beside = null;
      try {
        await _teleportToPixel(pick.pixel.x, pick.pixel.y, null,
          { arriveMinutes: sharedClockOn() ? skyMinutes() : worldMinutes() + computed.minutes,
            reposition: REPOSITION.DirectionFromStartMarker,
            travelStart, modEvent: 'travel',
            resolveArrival: partyArrival ? async (fallback) => {
              const arrival = await partyLanding.land(pick, fallback);
              beside = arrival.beside;
              const resolved = arrival.landing;
              if (csaRuntime) csaCall(() => {
                const sameOwnedHull = departure.boat && csa.boats.includes(departure.boat)
                  && resolved.groundKey?.startsWith(`csaBoat:${csaBoatId(departure.boat)}:`);
                if (sameOwnedHull) csaRuntime.StopSailing();
                else csaRuntime.OnPreFastTravel();
              });
              return resolved;
            } : null });
      } catch (error) {
        if (!partyArrival) throw error;
        await _teleportToPixel(departure.pixel.x, departure.pixel.y, null, {
          resolveArrival: () => {
            csaSyncColliders();
            const local = state.localFromWorld(departure.native.x, departure.native.z);
            const pos = departure.boat && departure.local
              ? csaWorldOf(csaDeckPose(departure.boat), departure.local)
              : [local[0], departure.y + state.compensation[1], local[1]];
            return { pos, yaw: departure.yaw };
          },
        });
        if (departure.boat) csaAboard.board(departure.boat, CSA_ABOARD_GRACE);
        hudFade.clearFade();
        townTalk.say(PARTY_ARRIVAL_TEXT.returned);
        if (!(error instanceof PartyArrivalUnavailable)) console.warn('[party-travel] arrival failed:', error);
        return false;
      }
      if (partyArrival) {
        payFare();
        const boat = [...csa.peerBoats, ...csa.boats].find((b) => typeof beside?.groundKey === 'string'
          && beside.groundKey.startsWith(`csaBoat:${csaBoatId(b)}:`));
        if (boat) csaAboard.board(boat, CSA_ABOARD_GRACE);
      }
      hccPostDue = false; hccRuntimeOn()?.handlePostFastTravel();
      if (opts.speedCautious) {
        playerEntity.health = playerEntity.maxHealth;
        playerEntity.fatigue = maxFatigue(playerEntity);
        if (!hasSpecialAbility(playerEntity.career, SPECIAL_ABILITY.NoRegenSpellPoints)) {
          playerEntity.magicka = playerEntity.maxMagicka;
        }
      }
      // The synthetic-time flag is raised before each clock advance, and weather ticks after the trip's advance.
      setSyntheticTimeIncrease(true); playerTicker.advance(computed.minutes);
      if (upkeepWagonWent) upkeep.journey(travelDays(computed.minutes));
      if (!weatherOverride) {
        tickWeather(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(pick.pixel.x, pick.pixel.y));
        applyClimateWeather(maps.getClimateIndex(pick.pixel.x, pick.pixel.y), Math.floor(playerTicker.classicMinutes), fieldXZ(), climateAt);
        if (weatherStale()) applyWeather(shownWeather());
      }
      const clamp = arrivalClampMinutes(playerTicker.classicMinutes, {
        speedCautious: opts.speedCautious,
        sunAverse: racialSunAverse(playerEntity) || careerSunAverse(playerEntity),
      });
      if (clamp > 0 && !sharedClockOn()) { setSyntheticTimeIncrease(true); playerTicker.advance(clamp); }
      _lastEncMinutes = Math.floor(playerTicker.ownMinutes);
      // Skills raise after the arrival clamp, the HUD fades in after that, and the crime clear comes last.
      raisePlayerSkills(playerEntity, {
        say: (m) => townTalk.say(m),
        lines: (id) => townTalk.lines(id),
        box: (rows) => townTalk.showOverlay(new ActionTextBox(rows)),
        ask: (rows, onYes, onNo, opts = {}) => townTalk.showOverlay(new YesNoBoxWindow({ rows, onYes, onNo, ...opts })),
        onLevelUp: () => announceLevelUp(playerEntity, {
          say: (m) => townTalk.say(m),
          open: () => townTalk.showOverlay(makeCharSheetWindow()),
        }),
      });
      hudFade.fadeHUDFromBlack();
      // Fast travel clears the crime state here only; the guild teleport never reaches this line, as in DFU.
      setCrimeCommitted(playerEntity, CRIMES.None);
      arrestFlow.crimeCleared();
      townTalk.say(partyLanding.arrivalLine(pick, partyArrival, beside, `You arrive at ${getLocalizedLocationName(pick.mapId, pick.name)}.`));
      if (warmAshesOn()) warmAshesPostTravel();
      if (csaRuntime) csaCall(() => csaRuntime.OnPostFastTravel());
    } catch (e) {
      hudFade.clearFade();
      throw e;
    } finally {
      try { if (hccPostDue) hccRuntimeOn()?.handlePostFastTravel(); }
      finally {
        _traveling = false;
        _partyArrivalPending = false;
        _partyTravelOriginBoat = null;
      }
    }
    return true;
  }
  let _loading = false;
  let _loadingDest = null;
  let _partyWaitLine = '';
  function worldMoveBusy() {
    return _seasonStraightening || _traveling || _teleporting || _recalling || _respawning || _loading || !!ohAbyss?.entering;
  }
  let _hearing = null, _heardAskedAt = -Infinity;
  function arenaCityNow() {
    const city = maps.getLocation(ARENA_REGION, ARENA_LOCATION);
    const ed = city?.exterior?.exteriorData;
    if (!ed?.arenaTook) return null;
    const list = [];
    for (let y = 0; y < ed.height; y++) for (let x = 0; x < ed.width; x++) {
      const dfBlock = blocks.getBlockByName(maps.getRmbBlockName(city, x, y));
      if (dfBlock) list.push({ dfBlock, x, y });
    }
    const summaries = buildingSummaries(city.exterior.buildings, list, { locationIndex: city.locationIndex, locationName: city.name, regionName: city.regionName });
    const took = blocks.getBlockByName(ed.arenaTook);
    const locId = `${city.regionIndex}:${city.name}`;
    return {
      city, summaries, mapId: city.mapTableData.mapId, locId,
      oldTypeOf: (key) => took?.rmbBlock?.fldHeader?.buildingDataList?.[key & 0xff]?.buildingType ?? null,
      forgetCell: () => { for (const b of discoveredBuildings(locId)) if (inArenaCell(b.buildingKey)) undiscoverBuilding(locId, b.buildingKey); },
    };
  }
  function arenaGiveOwn(items) { for (const it of items) { if (isFurnishing(it)) (playerEntity.furnishings ??= []).push(it); else addItem(playerEntity.items ??= [], it); } }
  function arenaRefund(gold) {
    playerEntity.bankAccounts ??= createBankAccounts(BANK_REGION_COUNT);
    const a = playerEntity.bankAccounts[goldRegion(playerEntity.bankAccounts, ARENA_REGION)] ?? null;
    if (a) a.accountGold = (Number.isFinite(a.accountGold) ? a.accountGold : 0) + gold; else addGold(playerEntity, gold);
  }
  function moveArenaDeed() {
    try {
      const now = arenaCityNow();
      if (!now) return null;
      const { summaries, mapId, locId, forgetCell } = now;
      const held = new Set([
        ...(playerEntity.rentedRooms ?? []).filter((r) => r?.mapId === mapId).map((r) => r.buildingKey),
        ...(questBridge?.machine?.getAllActiveQuestSites?.() ?? []).filter((q) => q?.mapId === mapId).map((q) => q.buildingKey),
        ...(playerEntity.otherItems ?? []).map((it) => it?.repairData).filter((d) => d?.mapId === mapId).map((d) => d.buildingKey),
      ]);
      forgetCell();
      const moved = moveArenaRecords({
        houses: playerEntity.houses, summaries, held, scenes: (playerEntity.sceneCache ??= createSceneCache()),
        oldTypeOf: now.oldTypeOf,
        isActiveQuestBuilding: (b) => !!questBridge?.machine?.isActiveQuestBuilding?.(mapId, b.buildingKey, b.buildingType),
      }, {
        undiscoverCell: forgetCell,
        discover: (to) => discoverBuilding(locId, to, `${playerEntity.name ?? ''}'s residence`),
        addNote: (to) => questBridge?.notebook?.addNote(ARENA_TEXT.deedMovedNote.replace('%s', to.name || 'a house in Daggerfall')),
        notice: () => { const show = () => { try { townTalk.showOverlay(new ActionTextBox([...ARENA_TEXT.deedMoved])); } catch { setTimeout(show, 500); } }; show(); },
        giveOwn: arenaGiveOwn,
        refund: arenaRefund,
      });
      if (moved) console.log(`[arena] the deed to house ${moved.from} moved to ${moved.to} (${moved.name})`);
      return moved;
    } catch (e) {
      console.warn('[arena] the displaced deed could not be moved:', e?.message ?? e);
      return null;
    }
  }
  async function moveArenaHomesOnline() {
    if (_arenaHomesAsked || !onlineHomes || !homesApi) return null;
    _arenaHomesAsked = true;
    // `modes` is assigned far below this boot walk, so this loop polls until it exists.
    for (let i = 0; !(playerSpawned && modes && _bootLoaded && !_loading) && i < 1200; i++) await new Promise((r) => { setTimeout(r, 250); });
    try {
      const now = arenaCityNow();
      if (!playerSpawned || !_bootLoaded || _loading) { _arenaHomesAsked = false; return null; }
      const me = characterIdOf(playerEntity); if (!now || !me) return null;
      const scenes = (playerEntity.sceneCache ??= createSceneCache());
      const moved = await moveArenaHomes({
        homes: onlineHomes, api: homesApi, mapId: now.mapId >>> 0, character: me,
        realm: realmSession ? { act: (o) => realmGoldAct({ ...o, session: realmSession, checkpoint: () => onlineCheckpoint() }) } : null,
        pick: (from, held) => arenaHomeFor({ mapId: now.mapId, oldKey: from, oldType: now.oldTypeOf(from) }, now.summaries, {
          held, isActiveQuestBuilding: (b) => !!questBridge?.machine?.isActiveQuestBuilding?.(now.mapId, b.buildingKey, b.buildingType),
        }),
        nameOf: (key) => now.summaries.find((b) => b.buildingKey === key)?.name ?? '',
        emptyScene: (from, to) => emptyArenaScene(scenes, homeSceneName(now.mapId, from), homeSceneName(now.mapId, to), { layout: layoutStampOfMapId(now.mapId) }),
        hooks: {
          giveOwn: arenaGiveOwn, credit: arenaRefund,
          discover: (key, hall) => { now.forgetCell(); const b = now.summaries.find((x) => x.buildingKey === key); if (b) discoverBuilding(now.locId, b, hall ? null : `${playerEntity.name ?? ''}'s residence`); },
          notice: (lines) => { const show = () => { try { townTalk.showOverlay(new ActionTextBox([...lines])); } catch { setTimeout(show, 500); } }; show(); },
          note: (text) => questBridge?.notebook?.addNote(text),
          say: (line) => townTalk.say(line),
          checkpoint: () => onlineCheckpointLanded(),
        },
      });
      for (const m of moved) console.log(`[arena] the online home ${m.from} moved to ${m.to}${m.made ? '' : ' (read again)'}`);
      if (moved.length) legacyOnlineHomesRead();
      return moved;
    } catch (e) {
      console.warn('[arena] the displaced online home could not be moved:', e?.message ?? e);
      return null;
    }
  }
  let _travelGoto = null;
  const toggleTravelMap = (gotoPlace = null) => {
    if (!gotoPlace && townTalk.overlayActive) return false;
    if (gotoPlace) _travelGoto = gotoPlace;
    if ((modes?.mode ?? 'exterior') !== 'exterior') { townTalk.say(localizedText('cannotTravelIndoors', CANNOT_TRAVEL_INDOORS_TEXT)); return false; }
    { const p = playerTravelPixel(); if (etherSea && inEther(p.x, p.y)) return openEtherChart(); }
    if (!travelMapDoorReady()) { townTalk.say('(the travel map art is unavailable)'); return false; }
    if (duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear()) {
      townTalk.say(travelEnemiesLine());
      return false;
    }
    if (giveOffer()) return false;
    const nowMin = Math.floor(skyMinutes());
    const cfb = careerFastTravelBlock(playerEntity, nowMin);
    if (cfb) { sayWithNightfall(cfb.text); if (cfb.hint) townTalk.say(cfb.hint); return false; }
    const ftb = racialFastTravelBlock(playerEntity, nowMin);
    if (ftb) { sayWithNightfall(ftb.text); if (ftb.hint) townTalk.say(ftb.hint); return false; }
    if (!gotoPlace && partyTravel?.mapOffer()) return false;
    _travelMap = buildTravelMapWindow({ ...travelTown(), onTravel: (pick, opts, computed) => {
      if (TEST_GODMODE && staffPowers().god && pick?.pixel) { teleportTo(pick); return; }
      if (pick?.pixel && !pick.coords) {
        const at = playerTravelPixel();
        if (at && at.x === pick.pixel.x && at.y === pick.pixel.y && wildHallAt(wildActiveNow(), at.x, at.y)) { townTalk.say('You are already there.'); setMidScreenText('You are already there.', 3); hudFade.clearFade(); return; }
      }
      if (partyTravel?.propose(pick, opts, computed)) { hudFade.clearFade(); return; }
      if (opts?.playerControlled && beginAcceleratedTravel(pick, opts, { estimateMinutes: computed?.minutes ?? null })) return;
      if (opts?.playerControlled && tvRoutesJourneys()) return;
      if (isOnlinePage() && !opts?.travelShip) { townTalk.say(ONLINE_LAND_TRAVEL_REFUSAL); hudFade.clearFade(); } else fastTravelTo(pick, opts, computed);
    } });
    if (!_travelMap) { townTalk.say('(the travel map art is unavailable)'); return false; }
    _travelMap.openOnMe?.();
    if (_travelGoto) { _travelMap.gotoPlace(_travelGoto); _travelGoto = null; }
    townTalk.showOverlay(_travelMap);
    return true;
  };
  function itHere() {
    const px = playerTravelPixel();
    return {
      x: px.x, y: px.y,
      mapId: _musicLoc?.mapTableData?.mapId ?? 0,
      locationType: _musicLoc?.mapTableData?.locationType ?? LOCATION_TYPES.None,
      regionIndex: maps.getRegionIndexAt(px.x, px.y),
    };
  }
  function openImmersiveMap(kind) {
    if ((modes?.mode ?? 'exterior') !== 'exterior') { townTalk.say(localizedText('cannotTravelIndoors', CANNOT_TRAVEL_INDOORS_TEXT)); return null; }
    if (!travelMapDoorReady()) { townTalk.say('(the travel map art is unavailable)'); return null; }
    if (!immersiveTravelLoaded() || (kind !== IT_POPUP.carriage && kind !== IT_POPUP.seafarer)) return null;
    if (sharedClockOn()) {
      const nowMin = Math.floor(skyMinutes());
      const cfb = careerFastTravelBlock(playerEntity, nowMin);
      if (cfb) { sayWithNightfall(cfb.text); if (cfb.hint) townTalk.say(cfb.hint); return null; }
      const ftb = racialFastTravelBlock(playerEntity, nowMin);
      if (ftb) { sayWithNightfall(ftb.text); if (ftb.hint) townTalk.say(ftb.hint); return null; }
    }
    const settings = readImmersiveTravelSettings();
    const win = buildTravelMapWindow({
      immersive: { kind, settings },
      travelOptions: () => null,
      onTravel: (pick, opts, computed) => { fastTravelTo(pick, { ...opts, immersive: opts?.immersive ?? kind }, computed); },
    });
    if (!win) return null;
    townTalk.showOverlay(win);
    return win;
  }
  function openPortalStone(item, list) {
    const refuse = (line) => { townTalk.say(line); return false; };
    const why = portalDoorRefusal();
    if (why) return refuse(why);
    if (veilRefused()) return false;
    if (!travelMapDoorReady()) return refuse(PORTAL_TEXT.noMap);
    const live = list === playerEntity.wagonItems ? () => playerEntity.wagonItems
      : list === playerEntity.items || !Array.isArray(list) ? () => playerEntity.items : () => list;
    const win = buildTravelMapWindow({
      travelOptions: () => null,
      onTeleport: (pick) => { standPortal(pick, item, live); },
    });
    if (!win) return refuse(PORTAL_TEXT.noMap);
    win.activateTeleportationTravel();
    townTalk.showOverlay(win);
    return true;
  }
  function standPortal(pick, item, live) {
    if (hudFade.backgroundColor[3] > 0 && !hudFade.fadeInProgress) hudFade.fadeHUDFromBlack();
    if (!pick?.pixel) return;
    const why = portalDoorRefusal();
    if (why) { townTalk.say(why); return; }
    if (veilRefused(pick.pixel)) return;
    const feet = walkMode && playerSpawned ? player.feetAt() : cam.pos;
    const place = portalStonePlace(feet, cam.yaw, {
      ground: (o, d, m) => collider.surfaceHit(o, d, m)?.dist,
      wall: (o, d, m) => collider.raycastHit(o, d, m)?.dist,
    });
    if (place.refused) { townTalk.say(PORTAL_TEXT[place.refused]); return; }
    if (!spendPortalStone(item, live())) { townTalk.say(PORTAL_TEXT.gone); return; }
    portalGates.open(place.at, { pixel: { x: pick.pixel.x, y: pick.pixel.y }, name: pick.name });
    _foesFullAt = -Infinity;
    surfacePlayer();
    townTalk.say(PORTAL_TEXT.opened(pick.name));
  }
  function portalArrive(g) {
    hudFade.smashHUDToBlack();
    Promise.resolve().then(async () => {
      if (worldMoveBusy() || _teleporting) { hudFade.clearFade(); return; }
      hccRuntimeOn()?.handlePreFastTravel();
      try { await teleportTo(g.dest); }
      finally { hccRuntimeOn()?.handlePostFastTravel(); }
    }).catch((e) => { console.warn('[portal] the arrival failed:', e?.message ?? e); hudFade.clearFade(); });
  }

  let travelOptionsSettings = readTravelOptionsSettings();
  const travelOptionsBoot = travelOptionsSettings;
  let _travelOptionsGen = modSettingsGeneration();
  function refreshTravelOptionsSettings() {
    const g = modSettingsGeneration();
    if (g === _travelOptionsGen) return;
    _travelOptionsGen = g;
    travelOptionsSettings = readTravelOptionsSettings(modSetting, travelOptionsBoot);
    if (travelOptions) travelOptions.settings = travelOptionsSettings;
  }
  const travelOptionsOn = modSetting(TRAVEL_OPTIONS_VENDOR, 'Enabled');
  latchModLoaded(TRAVEL_OPTIONS_VENDOR, travelOptionsOn);
  const travelJunctionMap = travelOptionsOn && travelOptionsSettings.roadsJunctionMap
    ? createTravelJunctionMap({
      settings: () => travelOptionsSettings,
      pathsAt: (x, y, type) => {
        const net = terrainGen.roads();
        if (!net || net.source !== 'basic-roads') return 0;
        const arr = [net.roads, net.tracks, net.rivers, net.streams][type];
        return arr ? (arr[y * 1000 + x] & 0xff) : 0;
      },
      locationAt: (x, y) => {
        const summary = travelLocationSummaryAt(mapDict, x, y);
        return summary ? { locationType: summary.locationType, mapId: summary.mapID ?? summary.mapId, discovered: travelCheckDiscovered(summary) } : null;
      },
      locationColorOf: (t) => {
        const i = travelPixelColorIndex(t, travelMapFilters());
        if (i === -1) return null;
        const c = travelOptionsSettings.locationColors?.[i];
        return c ? (((c[3] << 24) >>> 0) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0 : null;
      },
      markedMapId: () => travelMapMarkedMapId(),
    })
    : null;
  if (travelJunctionMap) travelJunctionMap.deps = travelJunctionMap.deps ?? {};
  const {
    hasTransport, immersiveSettingsIfOn, openTeleportMap, portalDoorRefusal, portalHoldNow, portalWord,
    renameMapBuilding, revealMemberGuildHalls, rumorHere, showQuestPlace, townBoardMarks, townWalk, travelControlUI,
    travelFollowPressed, travelNav, travelNavFrame, travelNavProbe, travellerOnRoad, tvInTown,
  } = createTravelMapWorld({
    _mode, _questRegionIndex, _travelUIHolder, boardSplitOf, buildTravelMapWindow, built, cam, chapterSheet,
    cityGuards, collider, csaBoatUnderMe, duelEnemyNear, exteriorFoes, hallBook, homeLayoutsOnline, locationIndex,
    maps, navalHostileNear, noticeBook, noticeTownOf, player, playerTravelPixel, portalGates, state, teleportTo,
    terrainGen, toggleTravelMap, townTalk, travelOptionsOn, walkMode, worldMoveBusy,
    get _homeLayoutsApplied() { return _homeLayoutsApplied; },
    get _teleporting() { return _teleporting; },
    get egClient() { return egClient; },
    get inSiegeRoom() { return inSiegeRoom; },
    get keys() { return keys; },
    get latch() { return latch; },
    get modes() { return modes; },
    get naval() { return naval; },
    get playerSpawned() { return playerSpawned; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get veilRefused() { return veilRefused; },
  });
  travelOptions = travelOptionsOn ? createTravelOptions({
    townKey: townWalk.townKey, townWay: townWalk.townWay,
    settings: travelOptionsSettings,
    ui: travelControlUI,
    junctionMap: travelJunctionMap,
    roads: () => { const net = terrainGen.roads(); return net?.source === 'basic-roads' ? net : null; },
    onRoad: () => travellerOnRoad(),
    isWater: (x, y) => x < 0 || y < 0 || x >= 1000 || y >= 500 || woods.getHeightMapValue(x, y) <= WATER_BYTE,
    seaWaterAt: (x, z) => tvSeaWaterAt(...state.localFromWorld(x, z)),
    worldPos: () => { const wc = state.worldCoords(walkMode ? player.pos : cam.pos); return { x: wc.x, z: wc.z }; },
    mapPixel: playerTravelPixel,
    yaw: () => (cam.yaw * 180) / Math.PI,
    setFacing: (yawDeg, pitch) => { cam.yaw = (yawDeg * Math.PI) / 180; cam.pitch = pitch ?? 0; lookFilter.settle(); },
    setMouseLookEnabled: () => { },
    currentLocation: () => (_musicLoc ? { mapId: _musicLoc.mapTableData?.mapId, locationType: _musicLoc.mapTableData?.locationType, name: _musicLoc.name, regionName: _musicLoc.regionName } : null),
    hasCurrentLocation: () => !!_musicLoc,
    localizedCurrentLocationName: () => _musicLoc?.name ?? '',
    localizedLocationName: (summary) => summary?.name ?? '',
    locationTypeName: () => travelLocationTypeName(_musicLocationType()),
    climateIndex: () => { const px = playerTravelPixel(); return maps.getClimateIndex(px.x, px.y); },
    atSea: () => !!tvSea.means && (!!csaBoatUnderMe() || tvSea.phase === 'landing'),
    regionName: () => maps.getRegionName(_questRegionIndex()),
    entity: () => ({
      health: playerEntity.health, maxHealth: playerEntity.maxHealth, fatigue: playerEntity.fatigue,
      luck: liveStat(playerEntity, 'luck'), stealth: skillValue(playerEntity, SKILLS.Stealth),
    }),
    enemiesNearby: () => duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...wildSeen(exteriorFoes.foes)]) || navalHostileNear(),
    diseaseCount: () => diseaseCount(playerEntity),
    showHealthStatus: () => hudCtx.showStatus?.(),
    say: (line) => townTalk.say(line),
    messageBox: (line) => messageBox(line),
    setTimeScale: (n) => { const held = worldTimeScale() < travelAsked; travelAsked = n; if (!held || n < worldTimeScale()) setWorldTimeScale(n); },
    now: () => performance.now() / 1000,
    worldTimeNow: () => worldMinutes(),
    locationWorldRect: (summary) => {
      if (!summary?.pixel) return null;
      const spawned = (summary.locationIndex ?? summary.mapIndex ?? -1) < 0 ? (summary.loc ?? locationIndex.get(`${summary.pixel.x},${summary.pixel.y}`) ?? null) : null;
      const loc = spawned ?? maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex);
      if (!loc) return null;
      const r = locationWorldRect(loc, summary.pixel.x, summary.pixel.y);
      return { xMin: r.minX, xMax: r.maxX, zMin: r.minZ, zMax: r.maxZ };
    },
    locationTileRect: (pixel) => {
      const summary = travelLocationSummaryAt(mapDict, pixel.x, pixel.y);
      if (!summary) return null;
      const loc = maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex);
      if (!loc) return null;
      const r = built.get(`${pixel.x},${pixel.y}`)?.locationRect ?? null;
      if (!r) return null;
      return {
        tileRect: { x: r.xMin, y: r.yMin, width: r.xMax - r.xMin, height: r.yMax - r.yMin },
        locationType: loc.mapTableData?.locationType ?? summary.locationType,
        hasCustomPosition: hasCustomLocationPosition(loc),
      };
    },
    discoverLocation: (loc) => { if (loc?.mapId != null) discoverLocation(loc.mapId, { regionName: loc.regionName, locationName: loc.name }); },
    roll100: () => Math.floor(Math.random() * 100) + 1,
    binding: (action) => {
      const code = action === 'TravelExit' ? sequenceString(shortcutBinding('TravelExit')) : getBinding(bindings(), action);
      return String(code ?? '').replace(/^Key/, '');
    },
    text: (key) => (key === 'cannotTravelWithEnemiesNearby' ? travelEnemiesLine() : ''),
    pushWindow: (ui) => { ui.show(); },
    steer: (drive, worldX, worldZ, autopilot) => {
      travelNavFrame.speed = player.speed;
      travelNavFrame.scale = worldTimeScale();
      return steerDrive(travelNav, drive, worldX, worldZ, autopilot, travelNavFrame, travelNavProbe);
    },
    setWeatherEnabled: (on) => { _travelWeatherOff = !on; },
    setTravelSoundsEnabled: (on) => { _travelSoundsOff = !on; },
    setRealGrassEnabled: () => { },
  }) : null;
  // The travel update writes this each frame before the motor step reads it; null means no journey is running.
  let _travelDrive = null;

  // A function declaration: it is passed by value into `createOverworldSpawns` above, before this line runs.
  function tvSay(line, seconds = HUD_TEXT_POP_DELAY) { townTalk.say(line, seconds * Math.max(1, worldTimeScale())); }
  function beginAcceleratedTravel(pick, opts, { coords = false, estimateMinutes = null } = {}) {
    if (!travelOptions) return false;
    if (tvRoutesJourneys()) {
      const why = travelViewAllowed();
      if (!why.ok) { if (why.why) tvSay(why.why); return false; }
      if (!travelViewCanGo()) return false;
      if (!coords) {
        const summary = tvPlaceSummary(pick.pixel.x, pick.pixel.y);
        return summary ? travelViewRouteTo(summary, { roads: tvMapForcesRoads() }) : false;
      }
      const o = mapPixelToWorldCoords(pick.pixel.x, pick.pixel.y);
      const at = tvSceneOf(o.x + 16384, o.z + 16384, 0);
      if (tvWater(pick.pixel.x, pick.pixel.y) || at[1] <= tvSeaY() + TV_SEA_EPS_M) { tvSay(TRAVEL_VIEW_TEXT.water); return false; }
      return travelViewWalkTo(at, pick.pixel, { roads: tvMapForcesRoads() });
    }
    if (climbingNow()) { tvSay(TRAVEL_VIEW_TEXT.climbing); return true; }
    if (wagonRiders?.seated()) { tvSay(TRAVEL_VIEW_TEXT.rider); return true; }
    if (coords) travelOptions.beginTravelToCoords(pick.pixel, !!opts?.speedCautious);
    else {
      travelOptions.beginTravel({
        pixel: pick.pixel, name: pick.name, mapId: pick.mapId,
        regionIndex: pick.regionIndex, locationIndex: pick.locationIndex,
      }, !!opts?.speedCautious, estimateMinutes);
    }
    return true;
  }

  function travelFareDeps() {
    return {
      playerEntity: () => playerEntity,
      gold: () => totalGoldAmount(playerEntity),
      goldPieces: () => goldAmount(playerEntity),
      hasHorse: () => hasTransport(TRANSPORT_HORSE),
      hasCart: () => hasTransport(TRANSPORT_SMALL_CART),
      hasShip: () => {
        if (ownsShip(playerEntity)) return true;
        const km = joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.KnightlyOrder);
        const order = km?.guild?.startsWith('Order:') ? orderOf(km.guild.slice('Order:'.length)) : null;
        return !!order && freeShipTravel(order, km);
      },
      freeTavernRooms: () => {
        const km = joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.KnightlyOrder);
        const order = km?.guild?.startsWith('Order:') ? orderOf(km.guild.slice('Order:'.length)) : null;
        if (!order) return false;
        const px = playerTravelPixel();
        return freeTavernRooms(order, km, {
          regionIndex: locationIndex.get(`${px.x},${px.y}`)?.regionIndex ?? 0,
          orderRegion: townTalk.factionDict?.get(order.factionId)?.region ?? null,
        });
      },
      diseaseCount: () => diseaseCount(playerEntity),
      poisonCount: () => poisonCount(playerEntity),
      noWorldTime: () => sharedClockOn(),
      travelOptions: () => { refreshTravelOptionsSettings(); return travelOptions; },
      currentLocationMapId: () => travelOriginMapId(),
      isOnShip: () => isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel()),
    };
  }
  const { lodeMapMarksNow, lodeSense, lodeWords, oreMapAt } = createMotherlodeWorld({
    _lodesSensed, maps, motherlodeBook, profBook,
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get gatherHost() { return gatherHost; },
  });
  const _tierLabels = new Map();
  function buildTravelMapWindow(extra = {}) {
    mwViewFirstPerson();
    return createTravelMapWindow({
      maps, mapDict, woods,
      roads: () => terrainGen.roads(),
      getPlayerPixel: playerTravelOrigin,
      getClimateIndex: (x, yy) => maps.getClimateIndex(x, yy),
      ...travelFareDeps(),
      party: () => partyMarkers(),
      waypointCtx: () => waypointCtx(),
      travellers: () => travellerBook.live(Date.now()).filter((t) => !social?.inMyParty(social.accountOfPeer(t.id))).map((t) => ({ id: t.id, name: t.name, ...t.p, ship: isShipMark(t.p), kin: travellerKin({ friend: !!social?.isFriendPeer(t.id), gt: t.gt }, myGuildTag()), lv: t.lv ?? null })),
      travellerHidden: (t) => wildHidesPlayer({ kin: t.kin, pixel: t }),
      wildMask: () => wildMapMask(),
      territories: () => companyTerritory?.marks() ?? [],
      charters: () => companyTerritory?.charterMarks() ?? [],
      campPosts: () => cromwark?.campPosts?.() ?? [],
      blight: () => rodneyBlight?.shape() ?? null,
      blightSig: () => { rodneyBlight?.refresh(); return `${rodneyBlight?.sig() ?? ''}|${isOnlinePage() && garrisonBook ? (garrisonBook.all(), garrisonBook.sig()) : ''}`; },
      eliteDungeons: () => (isOnlinePage() ? eliteDungeonBook?.list() ?? [] : []),
      marches: () => {
        const sh = rodneyBlight?.shape();
        if (!sh || !isOnlinePage() || !garrisonBook) return [];
        const out = [];
        for (const g of garrisonBook.all()) {
          if (!(g.march > 0) || !Number.isSafeInteger(g.sector) || !sh.edge[g.sector]) continue;
          const tw = _townOfMapId.get(g.mapId >>> 0);
          if (!tw) continue;
          const a = blightSectorAngle(g.sector), r = sh.edge[g.sector].r;
          out.push({ x0: tw.px + 0.5, y0: tw.py + 0.5, x1: sh.centre.x + Math.cos(a) * r, y1: sh.centre.y + Math.sin(a) * r, n: g.march, fill: _FARM_COLOURS.find((c) => c.key === g.field)?.hex ?? null, ring: _FARM_COLOURS.find((c) => c.key === g.border)?.hex ?? null });
        }
        return out;
      },
      territorySig: () => { companyTerritory?.refresh(); farmBook?.refresh(); return `${companyTerritory?.sig() ?? ''}|${farmBook?.sig() ?? ''}`; },
      farms: () => (farmBook?.marks() ?? []).map((f) => ({ ...f, fill: heraldryHexOf(f.field) ?? heraldryHexOf(f.border) })),
      wildDungeons: () => wildActiveNow(),
      wildGiants: () => wildGiantMarks(),
      zoneFirst: () => wildHere() && !!wildMapMask() && modes?.mode !== 'dungeon',
      wildLocks: () => { const now = Date.now(), out = new Set(); for (const [h, u] of _wdunLocks) if (u > now && !(_wildMine?.dungeon === h && _wildMine.until > now)) out.add(h); return out.size ? out : null; },
      wildHallSummaries: () => wildHallSummaries(),
      wildCrows: () => (_wdunCrows.size ? new Set(_wdunCrows.keys()) : null),
      wildRemains: () => wildRemainsMarks(),
      gate: () => gateOmen?.mapMark() ?? null,
      raids: () => (raidingPartiesOn() ? [...raidMapMarks(raidState().raids, worldMinutes(), { regionName: (r) => REGION_NAMES[r] ?? '', localTime: sharedClockOn() ? eventLocalTime : null, relay: raidRelayState }), ...staffMapMarks(Date.now(), (r) => REGION_NAMES[r] ?? '')] : []),
      serpent: () => serpentOmen?.mapMark() ?? null,
      sd: () => sdHost?.mapMark() ?? null,
      stars: () => starfall?.mapMarks() ?? [],
      festivals: () => playerFestivals.mapMarks(),
      arch: () => egClient?.archMapMark() ?? null,
      ketch: () => ketch?.mapMark() ?? null,
      quests: () => (marksOn() ? questMapMarks(questTracker.views, questTracker.shown()?.id ?? null, questPixel) : []),
      bounties: () => [...(bountyHost?.mapMarks() ?? []), ...(legacyHost?.mapMarks() ?? [])],
      revenants: () => revenantMapMarks(),
      lodes: () => lodeMapMarksNow(),
      pois: () => poiMapMarks(poiHost?.marks() ?? []),
      mines: () => mineMapMarks?.(),
      vendor: () => { const wp = vendorWaypoint(); const t = wp ? _townOfMapId.get(wp.map) : null; return t ? { px: t.px, py: t.py, label: `Trader: ${wp.owner || 'a'}'s house`, town: t.name } : null; },
      hubAt: params.has('online') ? (summary) => hubAtMapId(regionHubs, summary?.mapID ?? summary?.mapId) : null,
      tierAt: params.has('online') ? (summary) => {
        if (!summary) return null;
        const key = `${summary.regionIndex}:${summary.locationIndex ?? summary.mapIndex}`;
        if (!_tierLabels.has(key)) _tierLabels.set(key, dungeonTierLabel(maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex)));
        return _tierLabels.get(key);
      } : null,
      seatAt: seatBook ? (summary) => seatHere(summary?.mapID ?? summary?.mapId) : null,
      townTipAt: (summary) => townEcon.tipAt(summary?.mapID ?? summary?.mapId),
      carriageAt: (summary) => carriageTown(summary?.mapID ?? summary?.mapId),
      oreAt: profBook ? oreMapAt : null,
      onTravelToCoords: (pick, opts) => { if (TEST_GODMODE && staffPowers().god && pick?.pixel) { teleportTo(pick); return; } if (!beginAcceleratedTravel(pick, opts, { coords: true }) && !tvRoutesJourneys()) townTalk.say('You cannot travel there now.'); },
      onResumeTravel: () => { travelViewResume(); },
      onForgetTravel: () => { travelOptions?.clearTravelDestination(); },
      helpRows: () => (travelOptions ? travelOptions.helpText().split('\n') : null),
      coordsAllowed: () => !!travelOptions,
      magesGuildRank: () => Math.max(joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.MagesGuild)?.rank ?? 0, seatRankHere(GUILD_FACTION_IDS.MagesGuild) ?? 0),
      payTeleport: (cost) => { deductGold(playerEntity, cost); },
      discoveredBuildings: (summary) => {
        if (!summary) return [];
        const loc = maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex);
        return loc?.name ? discoveredBuildings(`${summary.regionIndex}:${loc.name}`) : [];
      },
      buildingTypeName: (t) => (Object.keys(TALK_BUILDING_TYPES).find((k) => TALK_BUILDING_TYPES[k] === t) ?? String(t)).replace(/([a-z])([A-Z])/g, '$1 $2'),
      immersiveSettings: immersiveSettingsIfOn,
      itHere,
      holder: sheetHolderOf(() => weaponRig),
      ...extra,
      onTravelView: () => { travelView?.enter(); },
      travelViewAllowed: () => !extra.immersive && !!travelView && travelViewAllowed().ok,
    });
  }
  const { toggleExteriorAutomap, travelTown } = createExteriorAutomapToggle({
    built, cam, cpuModels, getGpuMesh, locationIndex, maps, onlineHomes, player, playerTravelPixel,
    questBuildingSource, state, townTalk, walkMode, weaponRig,
    get activeQuestIds() { return activeQuestIds; },
    get hudArt() { return hudArt; },
    get modes() { return modes; },
    get partyOnMaps() { return partyOnMaps; },
    get questBridge() { return questBridge; },
    get renameMapBuilding() { return renameMapBuilding; },
    get topicTree() { return topicTree; },
    get townBoardMarks() { return townBoardMarks; },
  });
  // `beginInputFrame` rotates the edge set once per frame, before the `frameHeld()` check.
  const latch = { edge: keyEdges() };
  if (playerPixel?.location) {
    const tilePos = getLocationTerrainTileOrigin(startLoc);
    const extentZ = startLoc.exterior.exteriorData.height * RMB_SIDE;
    cam.pos = [
      tilePos.x * tileSide + startLoc.exterior.exteriorData.width * RMB_SIDE / 2,
      playerPixel.avgY + 30,
      Math.min(tilePos.y * tileSide + extentZ + 120, TERRAIN_SIZE - 1),
    ];
  }

  const seasonBook = createSeasonBook(() => ({ arena: arenaOnline, eg: _accountEg, iliac: iliacDoor, gambit: gambitDoor, ledger: captainLedger }));
  let _timersSeatAsk = -Infinity;
  const timersSource = seatEventBoard(({ ask = false } = {}) => {
    // `online` is declared below this source, so an early read throws and the catch returns null.
    try {
      if (!online || !_sharedClockHeard) return null;
      const now = battleNowMs();
      if (ask && seatBook?.open !== false && now - _timersSeatAsk > 60_000) { _timersSeatAsk = now; seatBook?.read?.()?.catch?.(() => {}); }
      const relayOf = (minute) => { const ms = sharedWallMs(minute); return ms == null ? NaN : ms + _sharedOffsetMs; };
      return {
        now,
        pixel: playerTravelPixel(),
        gate: { place: gateOmen?.current?.()?.site?.place ?? null, site: gateOmen?.current?.()?.site ?? null, fellAt: (day) => gateLink?.fellAt?.(day) ?? null },
        serpent: { place: serpentOmen?.current?.()?.site?.near ?? null, site: serpentOmen?.current?.()?.site ?? null, fellAt: (day) => { const site = serpentOmen?.current?.()?.site; return site && site.day === day ? serpentLink?.fellAt?.(day, site) ?? null : null; } },
        sd: sdHost ? { rec: sdHost.record(), name: sdHost.hollow()?.loc?.name ?? null, site: sdHost.hollow()?.site ?? null } : null,
        stars: starfall?.timerRows() ?? null,
        elite: egClient?.timers() ?? null,
        doors: egClient ? { board: () => egBoardDoor() } : null,
        seatsOpen: seatBook?.open === true,
        seats: seatBook?.open === true ? (seatBook.data?.seats ?? null) : null,
        zero: seatBook?.open === true ? seatBook.zero : null,
        region: REGION_NAMES[raidRegionNow()] ?? null,
        raids: raidingPartiesOn() ? raidTimerList(relayOf, (r) => REGION_NAMES[r], EVENT_SOON_MS) : null,
      };
    } catch { return null; }
  }, (text) => chatNotice(text), townTalk);
  const keys = new Set();
  watchModifierKeys(keys, latch.edge);
  let backButtonHeld = false; let escRelock = null;
  // A Set, so the first surface to open frees the mouse and the last to close relocks it.
  const pointerSurfaces = new Set();
  let peerMenuReader = null;
  let peerMenuFor = null;
  addEventListener('keydown', (e) => {
    if (peerMenuReader && !isTextEntryTarget(e.target)) peerMenuReader.down(e.code, e.repeat);
    if (townTalk.overlayActive && townTalk.overlay?.loadsUnder === true && !isTextEntryTarget(e.target) && (modes?.mode ?? 'exterior') === 'exterior' && codeMeans(bindings(), e.code, 'QuickLoad') && !retroToggleKey(e, keys)) {
      e.preventDefault();
      if (e.repeat) return;
      if (townTalk.overlay instanceof DeathScreen && _deathWasOnline) townTalk.overlay.input('confirm');
      else hudCtx.quickLoad();
      return;
    }
    if (e.code === 'Escape') backButtonHeld = true;
    if (townTalk.keydown(e, keys)) return;
    // The browser-key swallow runs in every mode, ahead of every mode gate.
    swallowBrowserKey(e);
    if (isTextEntryTarget(e.target)) return;
    if (travelControlUI?.isShowing && !townTalk.overlayActive && (modes?.mode ?? 'exterior') === 'exterior') {
      if (travelControlUI.input(e.code, e)) { e.preventDefault(); return; }
      if (e.code === 'KeyH' && travelOptions) { e.preventDefault(); townTalk.showBox(travelOptions.helpText().split('\n')); return; }
    }
    // The ring fills before the ladder and only while `overlayHeld` is false, so a key under a window joins none.
    if (!modes?.overlayHeld) {
      keys.add(e.code);
      noteKeyDown(latch.edge, e.code, e.repeat);
    }
    const acts = retroToggleKey(e, keys) ? [] : actionsOf(e, keys);
    // Dispatch below waits until `_worldKeysLive` is set after the boot's last await.
    if (!_worldKeysLive) return;
    if ((!e.repeat && !gamePaused() && egClient?.key(e)) || (!gamePaused() && staffView.key(e))) { e.preventDefault(); return; }
    const windowUp = () => gamePaused() || (modes?.modalWindowUp?.() ?? false) || pointerSurfaces.size > 0;
    const upBefore = windowUp();
    const pass = acts.length ? acts : [null];
    let spent = false;
    for (let i = 0; i < pass.length; i++) {
      if (worldKeyAction(pass[i], i === 0)) spent = true;
      if (!upBefore && windowUp()) break;
    }
    if (spent) return;
    if (e.code === 'AltLeft') e.preventDefault();
    if (!gamePaused() && !pointerSurfaces.size && document.pointerLockElement !== canvas) requestLook(canvas);
    // Social, gather-cancel, and quick-loot arms sit above the mode gate; the modal contexts have no door for them.
    function worldKeyAction(act, first) {
      if (statusReadoutTakesAction(act)) { e.preventDefault(); return true; }
      if (!townTalk.overlayActive && !travelView?.active && act === 'SocialInteract' && socialMenuCanOpen() && socialInteract()) { e.preventDefault(); return true; }
      if (!townTalk.overlayActive && act === 'Escape' && gatherHost?.cancel()) { e.preventDefault(); e.profActEnded = true; return true; }
      if (!townTalk.overlayActive && !travelView?.active && socialMenuCanOpen() && quickLootArm(act)) { _tapArmed = 2; e.preventDefault(); return true; }
      if (!townTalk.overlayActive && (modes?.mode ?? 'exterior') === 'exterior' && QUICKSLOT_ACTIONS.has(act) && !POLLED_ACTIONS.has(act) && socialMenuCanOpen()) { if (!e.repeat && routeAction(act, hudCtx)) { e.preventDefault(); return true; } if (e.repeat) { e.preventDefault(); return true; } }
      if (!townTalk.overlayActive && act === 'TravelView') { if (e.repeat) return true; travelViewKey(); return true; }
      if (!townTalk.overlayActive && (modes?.mode ?? 'exterior') === 'exterior') {
        if (e.repeat && act && !POLLED_ACTIONS.has(act)) { e.preventDefault(); return true; }
        if (act === 'QuickDial' && hudCtx.toggleDial()) { e.preventDefault(); return true; }
        // `interior.js` answers these shortcut keys itself, so this arm sits inside the exterior gate.
        if (first && hudShortcutKey(e, keys)) { e.preventDefault(); return true; }
        if (act === 'CharacterSheet') { hudCtx.toggleCharSheet(); return true; }
        if (act === 'LogBook') { e.preventDefault(); hudCtx.toggleLogbook(); return true; }
        if (act === 'NoteBook') { e.preventDefault(); hudCtx.toggleNotebook(); return true; }
        if (act === 'Inventory' && inventoryDoorReady()) { hudCtx.toggleInventory(); return true; }
        if (act === 'CastSpell') { e.preventDefault(); hudCtx.toggleSpellbook(); return true; }
        if (act === 'RecastSpell') { e.preventDefault(); magic.recastSpell(); return true; }
        if (act === 'AbortSpell') { e.preventDefault(); magic.abortReadySpell(); return true; }
        if (act === 'Rest') { e.preventDefault(); hudCtx.toggleRest(); return true; }
        if (act === 'QuickSave') { e.preventDefault(); hudCtx.quickSave(); return true; }
        if (act === 'TravelMap') { hudCtx.openTravelMap(); return true; }
        if (act === 'AutoMap') { hudCtx.toggleAutomap(); return true; }
        if (act === 'Escape' && e.repeat) return true;
        if (act === 'Escape' && pauseDoorReady()) { hudCtx.togglePause(); return true; }
        // The routeAction dispatch stays the last arm, or it claims keys such as Escape before the arms above it.
        if (POLLED_ACTIONS.has(act)) { }
        else if (e.repeat) { e.preventDefault(); return true; }
        else if (routeAction(act, hudCtx)) { e.preventDefault(); return true; }
      }
      if (act === 'QuickLoad' && (modes?.mode ?? 'exterior') === 'exterior') {
        e.preventDefault();
        hudCtx.quickLoad();
        return true;
      }
      return false;
    }
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); noteKeyUp(latch.edge, e.code); peerMenuReader?.up(e.code); if (e.code === 'Escape') backButtonHeld = false; if (e.code === 'Escape' && escRelock) { const r = escRelock; escRelock = null; r(); } if (e.code === 'AltLeft') e.preventDefault(); townTalk.keyup(e); modes?.keyup?.(e); });
  bindCursorToggle(canvas, () => gamePaused() || (modes?.modalWindowUp?.() ?? false) || !!travelView?.active || !!poiEditor?.active(), (e) => actionsOf(e, keys));
  bindWalkMode((e) => actionsOf(e, keys), () => gamePaused() || (modes?.modalWindowUp?.() ?? false) || !!poiEditor?.active());
  // `modes` is a `var` assigned far below, so handlers above it read `modes?.`.
  canvas.addEventListener('pointerdown', (e) => {
    if (townTalk.pointerdown(e)) return;
    if (modes?.pointerdown?.(e)) return;
    const _r = canvas.getBoundingClientRect();
    if (routeLargeHudClick(
      (e.clientX - _r.left) * (canvas.width / _r.width),
      (e.clientY - _r.top) * (canvas.height / _r.height),
      e.button, hudCtx, { windowUp: gamePaused(), event: e })) return;
    if (stripTakesClick({ showing: travelControlUI?.isShowing, paused: gamePaused(), locked: document.pointerLockElement === canvas,
      button: e.button, enhancedDom: isEnhanced() && typeof document !== 'undefined' })) {
      const v = pointToNative(nativeMetrics(canvas),
        (e.clientX - _r.left) * (canvas.width / _r.width),
        (e.clientY - _r.top) * (canvas.height / _r.height));
      if (v && travelControlUI.click(v[0], v[1])) return;
    }
    if (e.pointerType !== 'touch' && document.pointerLockElement !== canvas) setClickDelay((latch.activate ??= createActivateGate()));
    requestLook(canvas);
  });
  canvas.addEventListener('wheel', (e) => { if (townTalk.wheel(e) || quickLootWheel(e.deltaY) || modes?.wheel?.(e) || spyglassWheel(e.deltaY) || shotWheel(e.deltaY) || mwViewWheel(e.deltaY)) e.preventDefault(); }, { passive: false });
  addEventListener('pointermove', (e) => { modes?.pointermove?.(e); });
  addEventListener('pointerup', (e) => { townTalk.pointer('up', e); modes?.pointerup?.(e); });
  installContextMenuGuard(canvas.ownerDocument ?? undefined);
  armUnloadGuard(() => playerSpawned);
  let _checkpointAt = -Infinity;
  function realmLost(why) {
    setRealmNotice(globalThis.sessionStorage, realmRefusalText(why));
    exitToTitleMenu();
  }
  if (realmSession) {
    whenPageGoes(globalThis, () => { legacyHost?.pageGone(); realmSession.leave({ keepalive: true }); }, () => { realmSession.rejoin(); });
  }

  addEventListener('mousemove', (e) => {
    trackHudPointer(canvas, e);
    trackLargeHudPointer(canvas, e);
    if (townTalk.hover(e) || modes?.hover?.(e)) return;
    if (document.pointerLockElement !== canvas) return;
    if (modeWheel.isOpen()) return;
    if (disciplineWheelOpen()) return;
    const routed = routeMouseDrag({ walkMode, buttons: e.buttons, keys, mode: modeNow() });
    const drag = routed === 'swing' && naval?.atGuns ? 'look' : routed;
    if (drag !== 'look') {
      if (gatherHost?.acting()) return;
      if (drag === 'swing' && !magic.interceptAttack(true)) {
        weaponRig.attackInput(e.movementX, e.movementY, true);
      }
      return;
    }
    lookFilter.add(e.movementX * lookScale() * glassLookScale(spyglass.lens), -e.movementY * lookScale() * lookInvert() * glassLookScale(spyglass.lens));
  });
  const {
    gamepad, hudCtx, modeNow, pauseDoorHooks, postSource, pump, surfaceClose, surfaceOpen, touch,
  } = createWorldKeys({
    arenaGate, buildPixel, canvas, csaCall, csaHelmHold, csaHelmPress, csaJourneyHelm, csaOn, csaRuntime,
    destroyPixel, exitAutosave, gamePaused, glassDpad, keys, latch, lockOn, lookFilter, magic, makeCharSheetWindow,
    makeInventoryWindow, makeJournalWindow, makeSpellbookWindow, mapDict, maps, mountRig, navalPadCodes, navalRelease,
    pointerSurfaces, queue, quickOffHand, quickSpell, quickSwap, quickUse, seasonBook, showQuestPlace, spyglass,
    state, timersSource, toggleExteriorAutomap, toggleRest, toggleSpellbook, toggleTravelMap, townTalk, travelViewKey,
    useMagicItem, walkMode, weaponRig, worldQuickLoad, worldQuickSave, yards,
    get _questLoc() { return _questLoc; },
    get _streamSince() { return _streamSince; }, set _streamSince(v) { _streamSince = v; },
    get _tapArmed() { return _tapArmed; }, set _tapArmed(v) { _tapArmed = v; },
    get _tapLockOnly() { return _tapLockOnly; }, set _tapLockOnly(v) { _tapLockOnly = v; },
    get _tapPoint() { return _tapPoint; }, set _tapPoint(v) { _tapPoint = v; },
    get _wodArrival() { return _wodArrival; },
    get arenaOnline() { return arenaOnline; },
    get building() { return building; }, set building(v) { building = v; },
    get egClient() { return egClient; },
    get gatherHost() { return gatherHost; },
    get glassDoorPress() { return glassDoorPress; }, set glassDoorPress(v) { glassDoorPress = v; },
    get modes() { return modes; },
    get naval() { return naval; },
    get online() { return online; },
    get poiTest() { return poiTest; },
    get postBox() { return postBox; },
    get questBridge() { return questBridge; },
    get rightHeld() { return rightHeld; }, set rightHeld(v) { rightHeld = v; },
    get socialInteract() { return socialInteract; },
    get swipeHeld() { return swipeHeld; }, set swipeHeld(v) { swipeHeld = v; },
    get travelView() { return travelView; },
  });

  const initialCount = queue.length + (first ? 1 : 0);
  console.log(`world: streaming from ${startPixel.x},${startPixel.y}, ${initialCount} initial pixels, ` +
    `player pixel ${playerPixel ? playerPixel.location || 'wilderness' : 'skipped for the load'}, ${playerPixel?.natureCount ?? 0} nature flats`);
  status(`streaming world - ${locationName}`);
  if (!params.has('load') && !(params.has('classicload') && peekPendingClassicSave())) setLoadingPlace(startLoc?.name || locationName);

  if (shotMode) {
    window.__farming = () => ({ mode: farmingMode, book: farmBook, here: locationIndex.get(`${state.current.x},${state.current.y}`)?.mapTableData?.mapId });
    window.__move = (dx, dy, dz) => {
      cam.pos[0] += dx; cam.pos[1] += dy; cam.pos[2] += dz;
    };
    window.__pose = (x, y, z, yaw, pitch) => {
      if (walkMode) { player.spawn(x, y, z); playerSpawned = true; } else cam.pos = [x, y, z];
      cam.yaw = yaw; cam.pitch = pitch;
    };
    window.__look = (yaw, pitch) => { cam.yaw = yaw; cam.pitch = pitch; lookFilter.settle(); };
    window.__streamIdle = () => queue.length === 0 && !building && inFlight.size === 0;
    window.__builtCount = () => built.size;
    window.__mineHeard = (w) => modes?.mineHeard?.(w);
    window.__mine = (px, py) => (px === undefined ? (mines?.frame(), mines?.stood() ?? []) : modes?.enterMine?.({ px, py, reset: 0, site: egSiteNow() }));
    window.__cromwarkEnvironment = () => [...built.values()].filter((p) => p.wasteR).map((p) => ({ px: p.px, py: p.py, damage: p.cromwarkDamage, models: p.models.length, lights: p.lights.length, animals: p.animals?.length ?? 0,
      ruins: p.models.filter((m) => m._ruin).map((m) => { const t = state.pixelTranslation(p.px, p.py); return { kind: m._ruin, box: m._box.map((v, i) => v + t[i % 3]) }; }) }));
    window.__cromwark = () => cromwark;
    window.__pixelT = (px, py) => [...state.pixelTranslation(px, py)];
    window.__pixelBuild = async (px, py, { again = false, swap = false } = {}) => {
      await Promise.allSettled([...inFlight.values()]);
      for (const k of [...built.keys()]) { const [bx, by] = k.split(',').map(Number); destroyPixel(bx, by, { collectLoose: false }); state.release(bx, by); }
      queue.length = 0;
      state.init(px, py);
      queue.length = 0;
      const t0 = performance.now();
      const one = async () => {
        try { await buildPixel(px, py); return null; } catch (e) {
          destroyPixel(px, py, { collectLoose: false }); state.release(px, py);
          return { message: String(e?.message ?? e), stack: String(e?.stack ?? '') };
        }
      };
      let error = await one();
      if (!error && (again || swap)) {
        destroyPixel(px, py, { collectLoose: false });
        const was = season;
        if (swap) season = season === SEASON.Winter ? SEASON.Summer : SEASON.Winter;
        try { error = await one(); } finally { season = was; }
      }
      const p = built.get(`${px},${py}`);
      return { error, ms: Math.round(performance.now() - t0), built: !!p, location: p?.location ?? null };
    };
    window.__locationPixels = () => [...locationIndex.keys()];
    window.__overworld = () => ({ entered: travelView?.enter() ?? false, allowed: travelViewAllowed(), danger: !!(duelEnemyNear() || areEnemiesNearby(viewSeen(exteriorFoePool()))), paused: gamePaused(), modal: modes?.modalWindowUp?.() ?? false });
    window.__journeyState = () => {
      let owed = 0;
      for (const k of state.loaded.keys()) if (!built.has(k)) owed++;
      return { scale: worldTimeScale(), held: tvHeld, why: tvHeldWhy, walking: tvWalking, view: travelView?.state ?? null, pixel: playerTravelPixel(), built: built.size, owed, failed: state.failed.size, queue: queue.length };
    };

    window.__ohStat = () => (oceanHoles ? [...built.values()].map((e) => ({ px: e.px, py: e.py, d: oceanHoles.stateOf(e)?.diagnostic ?? null, pit: e._ohPit ? oceanHoles.entranceOf(e) : null,
      sea: state.pixelTranslation(e.px, e.py, [0, 0, 0])[1] + deepWaters.oceanLocalY }))
      .filter((r) => r.d && r.d !== 'rejected:not-selected') : null);
    window.__currentPixel = () => `${state.current.x},${state.current.y}`;
    window.__arena = () => {
      const b = arenaBouts.bout(), c = arenaBouts.crowd();
      return {
        centre: arenaCityPixel() ? [...arenaCityStage.centre()] : null, herald: arenaHeraldAt(), stage: arenaBouts.stageKind(), kind: arenaBouts.kind(),
        phase: b?.phase ?? null, result: b?.result ?? null, fighters: b ? b.fighters.map((f) => ({ id: f.id, name: f.name, side: f.side, health: f.health, max: f.maxHealth, out: f.out })) : [],
        mood: c?.mood ?? null, crowd: arenaBouts.batches().length, ladder: arenaLadderRestore(playerEntity.arenaLadder), mode: modes?.mode ?? 'exterior',
        near: arenaCityPixel() ? Math.hypot(player.pos[0] - arenaCityStage.centre()[0], player.pos[2] - arenaCityStage.centre()[2]) : null, walk: !!walkMode && !!playerSpawned,
        hour: exhibitionFor(worldMinutes()), ran: _arenaHourRun, pending: arenaBouts.pending()?.kind ?? null,
        frames: _arenaFrames, paused: gamePaused(), stageNow: arenaStageNow()?.kind ?? null,
      };
    };
    window.__arenaHerald = () => arenaHerald();
    window.__arenaGate = { recruiter: (r) => arenaGate.recruiter(r), bookmaker: () => arenaGate.bookmaker(), open: (p) => arenaGate.openWindow(p), board: () => arenaGate.board() };
    window.__arenaLeague = () => ({ league: playerEntity.arenaLeague ?? null, gold: playerEntity.goldPieces ?? 0, pauseDoor: !!pauseDoorHooks().arenaJoined?.() });
    window.__arenaCloseOverlays = () => { let n = 0; while (townTalk.overlayActive && n < 40) { townTalk.closeOverlay?.(); n++; } return n; };
    window.__arenaStrike = (dmg = 20) => {
      const b = arenaBouts.bout();
      const st = (modes?.mode ?? 'exterior') === 'dungeon' ? modes?.arenaFloorStage?.() : null;
      if (!b || !st) return false;
      const ctx = modes?.dungeonCtx;
      const foe = (ctx?.foes ?? ctx?.enemies ?? []).find((f) => f?.entity?.bout && !f.entity.bout.out);
      if (!foe) return false;
      ctx.damageFoe?.(foe, dmg, player.pos, null, { fromPlayer: true });
      return true;
    };
    window.__csaSpawn = async (hull = 0, variant = 0, x = 0, y = 0, z = 0, yaw = 0) => {
      if (!csaRuntime || !(await csa.preload())) return null;
      csaRuntime.PlaceBoat([x, y, z], [Math.sin(yaw), 0, Math.cos(yaw)], hull, variant);
      return csa.stat();
    };
    window.__csaConsole = (line) => { const [name, ...args] = String(line).trim().split(/\s+/); return csaRuntime?.console[name]?.(args) ?? null; };
    window.__csaReady = () => !!csaRuntime && csa.ready();
    window.__csaNodes = () => csaRuntime?.AllBoats.map((b) => ({ pixel: b.MapPixel, nodes: [...b.NodeTileMapIndices], active: b.GameObject.activeSelf })) ?? null;
    window.__grassSpot = (r = 6, skip = 0, steep = 0) => {
      r = Math.max(1, r | 0);
      const cur = built.get(`${state.current.x},${state.current.y}`);
      for (const p of [cur, ...built.values()]) {
        const grass = p?.tilemapBytes ? grassRecords.get(p.groundArchive) : null;
        if (!grass?.size) continue;
        const t = state.pixelTranslation(p.px, p.py, [0, 0, 0]);
        for (let tz = r; tz < 128 - r * 3; tz += r) for (let tx = r; tx < 128 - r; tx += r) {
          let all = true;
          for (let dz = -r; dz <= r * 3 && all; dz++) for (let dx = -r; dx <= r && all; dx++) all = grass.has(p.tilemapBytes[(tz + dz) * TERRAIN_TILE_DIM + tx + dx] >> 2);
          if (!all) continue;
          const x = t[0] + (tx + 0.5) * 6.4, z = t[2] + (tz + 0.5) * 6.4;
          const n = steep > 0 && p.groundNormals ? surfaceNormalAt(p.groundNormals, (tx + 0.5) * 6.4, (tz + r * 2 + 0.5) * 6.4, [0, 1, 0]) : null;
          if (steep > 0 && !(n && Math.hypot(n[0], n[2]) >= steep)) continue;
          if (skip-- > 0) continue;
          return { feet: [x, heightAt(x, z), z], yaw: n ? Math.atan2(n[0], n[2]) : 0, pixel: [p.px, p.py], archive: p.groundArchive, normal: n };
        }
      }
      return null;
    };
    window.__grassTones = (tones, classic = false) => { if (labGrass) labGrass.setTones(tones ?? (classic ? GRASS_TONES_CLASSIC : GRASS_TONES), classic); return !!labGrass; };
    window.__forestSpot = (r = 10, here = false) => {
      r = Math.max(1, r | 0);
      let best = null;
      const cur = built.get(`${state.current.x},${state.current.y}`);
      for (const p of here ? [cur] : built.values()) {
        const grass = p?.tilemapBytes ? grassRecords.get(p.groundArchive) : null;
        if (!grass?.size) continue;
        for (let tz = r; tz < 128 - r; tz += r) for (let tx = r; tx < 128 - r; tx += r) {
          if (!grass.has(p.tilemapBytes[tz * TERRAIN_TILE_DIM + tx] >> 2)) continue;
          let w = 0, k = 0;
          for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) { w += forestAt(p.px * 128 + tx + dx, -p.py * 128 + tz + dz); k++; }
          if (!best || w / k > best.wood) best = { p, tx, tz, wood: w / k };
        }
      }
      if (!best) return null;
      const t = state.pixelTranslation(best.p.px, best.p.py, [0, 0, 0]);
      const x = t[0] + (best.tx + 0.5) * 6.4, z = t[2] + (best.tz + 0.5) * 6.4;
      return { feet: [x, heightAt(x, z), z], pixel: [best.p.px, best.p.py], wood: best.wood, origin: [t[0], t[2]] };
    };
    window.__csaShore = () => {
      const cur = built.get(`${state.current.x},${state.current.y}`);
      for (const p of [cur, ...built.values()]) {
        if (!p?.tilemapBytes) continue;
        const t = state.pixelTranslation(p.px, p.py, [0, 0, 0]);
        for (let tz = 4; tz < 124; tz += 2) for (let tx = 4; tx < 124; tx += 2) {
          if ((p.tilemapBytes[tz * TERRAIN_TILE_DIM + tx] >> 2) !== 0) continue;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const lx = tx + dx * 3, lz = tz + dz * 3;
            if ((p.tilemapBytes[lz * TERRAIN_TILE_DIM + lx] >> 2) === 0) continue;
            const x = t[0] + (lx + 0.5) * 6.4, z = t[2] + (lz + 0.5) * 6.4, wx = t[0] + (tx + 0.5) * 6.4, wz = t[2] + (tz + 0.5) * 6.4;
            return { feet: [x, heightAt(x, z), z], yaw: Math.atan2(wx - x, wz - z), water: [wx, wz], pixel: [p.px, p.py] };
          }
        }
      }
      return null;
    };
    window.__csaOpenWater = (r = 3) => {
      let best = null;
      for (const p of built.values()) {
        if (!p?.tilemapBytes) continue;
        const t = state.pixelTranslation(p.px, p.py, [0, 0, 0]);
        for (let tz = r; tz < TERRAIN_TILE_DIM - r; tz += 2) for (let tx = r; tx < TERRAIN_TILE_DIM - r; tx += 2) {
          let open = true;
          for (let dz = -r; dz <= r && open; dz++) for (let dx = -r; dx <= r; dx++) if ((p.tilemapBytes[(tz + dz) * TERRAIN_TILE_DIM + tx + dx] >> 2) !== 0) { open = false; break; }
          if (!open) continue;
          const x = t[0] + (tx + 0.5) * 6.4, z = t[2] + (tz + 0.5) * 6.4;
          const d = Math.hypot(x - player.pos[0], z - player.pos[2]);
          if (!best || d < best.d) best = { d, x, y: heightAt(x, z), z, pixel: [p.px, p.py] };
        }
      }
      return best;
    };
    window.__csaRoundTrip = () => { if (!csaRuntime) return null; const rec = JSON.parse(JSON.stringify(csaRuntime.getSaveData())); csaRuntime.restoreSaveData(rec); csaRuntime.OnLoad(); return { saved: rec.placedBoats.map((b) => ({ Hull: b.Hull, Variant: b.Variant, MapPixel: b.MapPixel, Position: b.Position })), stat: csa.stat() }; };
    window.__csaStat = () => csa.stat();
    window.__csaLights = (on) => { for (const b of csa.boats) csaSetLights(b, !!on); return csa.stat(); };
    window.__csaClear = () => { while (csaRuntime?.AllBoats.length) csaRuntime.console.purgeboat(['0']); csa.destroyAll(); return csa.stat(); };
    window.__csaHelm = () => {
      const b = csaRuntime?.state.CurrentBoat;
      const r = (v) => (v ? v.map((x) => +(+x).toFixed(3)) : null);
      return csaRuntime ? {
        sailing: csaRuntime.isSailing(), current: b ? csaRuntime.AllBoats.indexOf(b) : -1, boat: r(b?.GameObject.position), yaw: b ? +((Math.atan2(b.GameObject.worldMatrix()[8], b.GameObject.worldMatrix()[10]) * 180) / Math.PI).toFixed(2) : null,
        move: r(csaRuntime.state.MoveVectorCurrent), turn: +csaRuntime.state.TurnCurrent.toFixed(3), feet: r(player.pos), camYaw: +((cam.yaw * 180) / Math.PI).toFixed(2), frozen: +(player.freezeMotor ?? 0).toFixed(3),
        drive: r(b?.DrivePosition.position), nodes: b ? [...b.NodeTileMapIndices] : null, collision: r(csaRuntime.state.CollisionVector), buckets: _csaBuckets.size, cargoMod: csaRuntime.state.boatCargoMod,
        sail: csaRuntime.state.sailPosition, wind: r(csaRuntime.state.windVectorCurrent), windTarget: r(csaRuntime.state.windVectorTarget), widget: csaRuntime.state.windWidgetFrame,
        target: r(csaRuntime.state.MoveVectorTarget), sails: b ? b.Sails.map((n) => { const a = n.getComponent('Animator')?.animator; return a ? { state: a.stateName, next: a.nextStateName, stowed: a.GetBool('Stowed'), wind: +a.GetFloat('Wind').toFixed(3) } : null; }) : null,
        rudder: b?.RudderAnimator?.animator ? { state: b.RudderAnimator.animator.stateName, next: b.RudderAnimator.animator.nextStateName, sailing: b.RudderAnimator.animator.GetBool('Sailing') } : null,
        widgetFrames: _csaWidgetFrames.length,
      } : null;
    };
    window.__csaWaves = (rebuild = false) => {
      if (!csaRuntime) return null;
      if (rebuild) csaCall(() => csaRuntime.UpdateWaveMesh());
      const w = csaRuntime.waves();
      const r = (v) => (v ? v.map((x) => +(+x).toFixed(3)) : null);
      return { position: r(w.position), vertices: w.mesh ? w.mesh.vertices.length / 3 : 0, triangles: w.mesh ? w.mesh.indices.length / 3 : 0, frame: w.frame,
        pictures: !!csaRender?.hasWaveFrames, neighbors: csaRuntime.state.currentNeighbors, current: r(csaRuntime.state.currentVector), pixel: csaRuntime.state && [state.current.x, state.current.y],
        compensation: r(state.compensation), feet: r(player.pos) };
    };
    window.__csaFx = () => csaRuntime ? csaRuntime.AllBoats.map((b) => ({
      wake: b.WakeEmitter && { n: b.WakeEmitter.particleCount, playing: b.WakeEmitter.isPlaying, emitting: b.WakeEmitter.isEmitting },
      loops: [b.AudioSourceSlow?.isPlaying, b.AudioSourceFast?.isPlaying],
      live: (b.particleSystems ?? []).filter((p) => p.particleCount).map((p) => `${p.node.name}:${p.particleCount}`),
      flag: b.FlagObject ? csaQuatRotate(b.FlagObject.rotation, [0, 0, 1]).map((v) => +v.toFixed(2)) : null,
      bob: b.MeshObject ? b.MeshObject.localRotation.map((v) => +v.toFixed(4)) : null,
    })) : null;
    window.__csaTime = () => (csaRuntime ? {
      timeScale: worldTimeScale(), index: csaRuntime.state.timeScaleIndex, travelling: csaRuntime.state.isTravelling,
      loops: [..._csaLoops].map(([src, ch]) => ({ clip: src.clip, volume: +src.volume.toFixed(3), plays: src.plays, channel: !!ch.handle })),
      clips: CSA_AUDIO_CLIPS.map((n) => audio.buffers.get(csaClipKey(n)) != null), context: audio.ctx?.state ?? null,
      oarEvents: window.__csaOarCounts ?? null,
      enemies: areEnemiesNearby((modes?.mode ?? 'exterior') === 'exterior' ? [...exteriorFoes.foes, ...cityGuards.guards] : (modes?.insideFoes?.() ?? [])) || navalHostileNear(),
      overlay: townTalk?.overlay?.constructor?.name ?? null,
    } : null);
    window.__csaItems = () => (playerEntity.items ?? []).filter((it) => it.templateIndex === CSA_PARTS_TEMPLATE || it.templateIndex === CSA_DEED_TEMPLATE)
      .map((it) => ({ t: it.templateIndex, name: it.name, message: it.message, value: it.value, weight: it.weightInKg ?? null, UID: it.UID ?? null }));
    window.__csaUseItem = (templateIndex) => {
      const list = playerEntity.items ?? [];
      const item = list.find((it) => it.templateIndex === templateIndex);
      if (!item) return null;
      const r = useItem(item, list, { entity: playerEntity });
      return { result: r ? { kind: r.kind, closesWindow: !!r.closesWindow } : null, placing: !!csaRuntime?.placing };
    };
    window.__csaPicker = () => (_csaPicker ? { rows: [..._csaPicker.items] } : null);
    window.__csaPickerRow = (i) => { const w = _csaPicker; if (!w) return false; w.onPick(i); return true; };
    window.__csaBoatVariant = (i = 0) => csaRuntime?.AllBoats[i] ? { hull: csaRuntime.AllBoats[i].hull, variant: csaRuntime.AllBoats[i].variant, cargo: csaRuntime.AllBoats[i].Cargo.Items.length } : null;
    window.__csaNearPort = (range = 3) => (csaRuntime ? csaRuntime.IsNearPort(range) : null);
    window.__csaMapState = () => (csaRuntime ? { showing: csaRuntime.state.mapShowing, reading: csaRuntime.state.mapShowingPosition, running: csaRuntime.state.showingBoatPosition != null,
      mode: csaRuntime.state.mapMarkerMode, markers: csaRuntime.state.mapMarkers.map((m) => ({ position: m.position, label: m.label })), window: !!_csaMapWindow, mouse: _csaMouse.map((v) => +v.toFixed(1)),
      pictures: { map: !!_csaMapTex, line: !!_csaLineTex } } : null);
    window.__csaWaterWalk = () => ({ walking: isEntityWaterWalking(playerEntity), flag: !!player.waterWalking, bundles: liveBundles(playerEntity).map((b) => ({ name: b.name, icon: b.showIcon })) });
    window.__csaOverlay = () => { const o = townTalk?.overlay; return o ? { name: o.constructor?.name ?? null, keys: Object.keys(o).slice(0, 12), done: !!townTalk.overlayDone, active: !!townTalk.overlayActive } : null; };
    window.__csaOarWatch = (i = 0) => {
      const l = csaRuntime?.AllBoats[i]?.RudderObject?.getComponent?.('RudderAnimationEventListener');
      if (!l) return false;
      window.__csaOarCounts = { OarEvent_In: 0, OarEvent_Sweep: 0, OarEvent_Out: 0 };
      for (const n of Object.keys(window.__csaOarCounts)) { const f0 = l[n]; l[n] = () => { window.__csaOarCounts[n]++; f0(); }; }
      return true;
    };
    window.__csaWaveRays = (d = 2) => {
      const px = playerTravelPixel(), wc = state.compensation, out = [];
      for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
        const h = woods.getHeightMapValue(px.x + i, px.y + j);
        const rays = h > 2 ? null : [[204.8, 204.8], [614.4, 204.8], [204.8, 614.4], [614.4, 614.4]].map(([x, z]) => {
          const hit = csaRaycast([x + 819.2 * i, wc[1] + 500, z - 819.2 * j], [0, -1, 0], 1000, { triggers: true });
          return hit ? { y: +hit.point[1].toFixed(2), name: hit.name ?? null } : null;
        });
        out.push({ i, j, h, rays });
      }
      return out;
    };
    window.__csaWaveNearest = () => {
      const w = csaRuntime?.waves();
      if (!w?.mesh) return null;
      let best = null;
      for (let i = 0; i < w.mesh.vertices.length; i += 3) {
        const p = [w.position[0] + w.mesh.vertices[i] * w.scale, w.position[1], w.position[2] + w.mesh.vertices[i + 2] * w.scale];
        const d = Math.hypot(p[0] - player.pos[0], p[2] - player.pos[2]);
        if (!best || d < best.d) best = { d: +d.toFixed(1), point: p.map((x) => +x.toFixed(2)) };
      }
      return best;
    };
    window.__csaPick = (o, d) => { const p = csaActivationPick(o ?? cam.pos, d ?? [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)]); return p ? { key: p.key, distance: +p.distance.toFixed(3), modelId: p.modelId, node: p.hit.node?.name } : null; };
    window.__csaActivateAt = (i, part = 'drive', mode = 'grab') => {
      const b = csaRuntime?.AllBoats[i];
      const node = part === 'board' ? b?.BoardTriggers[0] : part === 'status' ? b?.StatusTrigger : part === 'bed' ? b?.BedObject : part === 'cargo' ? b?.CargoTrigger : part === 'variant' ? b?.VariantTrigger : part === 'position' ? b?.PositionTrigger : b?.DriveTrigger;
      if (!node) return null;
      const c = node.position, o = [c[0], c[1] + (part === 'bed' ? 1 : 2), c[2]];
      const p = csaActivationPick(o, [0, -1, 0]);
      if (p?.bed) csaActivate(p);
      else if (p) csaCall(() => csaRuntime.activate(p.modelId, p.hit, mode));
      return p ? { key: p.key, distance: +p.distance.toFixed(3), node: p.hit.node?.name ?? null } : null;
    };
    window.__csaWalkable = (x, z, top = 1000) => { const h = csaModeCollider()?.raycastHit([x, top, z], [0, -1, 0], 2000); return h && Number.isFinite(h.dist) ? { y: +(top - h.dist).toFixed(3), key: h.key } : null; };
    window.__cam = () => cam.pos.slice();
    window.__player = {
      get pos() { return [...player.pos]; },
      warp: (x, y, z) => { player.spawn(x, y, z); playerSpawned = true; },
    };
    window.__standing = () => JSON.stringify({
      spawned: playerSpawned, y: +player.pos[1].toFixed(2),
      ground: heightAt(player.pos[0], player.pos[2]), built: built.has(`${state.current.x},${state.current.y}`),
    });
    window.__tileHere = () => {
      const p = built.get(`${state.current.x},${state.current.y}`);
      if (!p?.tilemapBytes) return JSON.stringify({ built: false });
      const t = state.pixelTranslation(p.px, p.py);
      const tx = Math.floor((cam.pos[0] - t[0]) / 6.4), tz = Math.floor((cam.pos[2] - t[2]) / 6.4);
      if (tx < 0 || tz < 0 || tx >= TERRAIN_TILE_DIM || tz >= TERRAIN_TILE_DIM) return JSON.stringify({ offPixel: true });
      const byte = p.tilemapBytes[tz * TERRAIN_TILE_DIM + tx];
      return JSON.stringify({
        pixel: `${p.px},${p.py}`, tile: `${tx},${tz}`, archive: p.groundArchive,
        record: byte >> 2, transform: byte & 3, byte,
        drawnWet: waterCorners(byte, WATER_DRAW_MASK_TABLE), feetWet: waterCorners(byte),
        artWet: PUDDLE_RECORDS.includes(byte >> 2) && groundPuddles.get(p.groundArchive)?.[byte >> 2]
          ? puddleWetAt(groundPuddles.get(p.groundArchive)[byte >> 2], byte, (cam.pos[0] - t[0]) / 6.4 - tx, (cam.pos[2] - t[2]) / 6.4 - tz) : null,
        path: p.paths?.[tz * TERRAIN_TILE_DIM + tx] ? 1 : 0,
        location: p.location ?? null,
      });
    };
    window.__seaY = () => { const at = playerTravelPixel(); return deepWaters && at ? state.pixelTranslation(at.x, at.y, [0, 0, 0])[1] + deepWaters.oceanLocalY : null; };
    window.__ripple = (x, z, strength = 0.25) => { ripples?.field.disturb(x, z, strength, 1.2); return !!ripples; };
    window.__findTiles = (records, max = 40) => {
      const want = new Set(records), out = [];
      for (const p of built.values()) {
        if (!p.tilemapBytes) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (let i = 0; i < p.tilemapBytes.length && out.length < max; i++) {
          const byte = p.tilemapBytes[i];
          if (!want.has(byte >> 2)) continue;
          const x = t[0] + ((i % TERRAIN_TILE_DIM) + 0.5) * 6.4, z = t[2] + (Math.floor(i / TERRAIN_TILE_DIM) + 0.5) * 6.4;
          out.push({ pixel: `${p.px},${p.py}`, record: byte >> 2, byte, x: +x.toFixed(2), y: +heightAt(x, z).toFixed(2), z: +z.toFixed(2) });
        }
      }
      return out;
    };
    window.__climb = () => JSON.stringify({
      climbing: !!player.climb?.isClimbing, slipping: !!player.climb?.isSlipping,
      mantling: !!player.mantling, move: player._pkMove?.kind ?? null,
      wall: player._wall?.mode ?? null, grip: +player.grip.toFixed(3),
      y: +player.pos[1].toFixed(2), grounded: !!player.grounded,
    });
    window.__doorSpots = () => JSON.stringify(buildingDoors.slice(0, 80).map((e) => {
      const d = shiftedDoor(e);
      const m = d.matrix, c = d.centre, n = d.normal;
      const wc = [m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12], m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13], m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14]];
      const wn = [m[0] * n.x + m[4] * n.y + m[8] * n.z, m[1] * n.x + m[5] * n.y + m[9] * n.z, m[2] * n.x + m[6] * n.y + m[10] * n.z];
      const l = Math.hypot(wn[0], wn[2]) || 1;
      return { pos: wc.map((v) => +v.toFixed(2)), n: [+(wn[0] / l).toFixed(3), 0, +(wn[2] / l).toFixed(3)] };
    }));
    window.__frame = 0;
    window.__renderer = renderer;
    window.__playerEntity = playerEntity;
    window.__dwDecorDebug = () => dwDecor?.debug ?? null;
    window.__dwFishDebug = () => {
      if (!dwFish) return null;
      const e = walkMode ? player.pos : cam.pos, d = (o) => Math.hypot(o.fish.position[0] - e[0], o.fish.position[1] - e[1], o.fish.position[2] - e[2]);
      return { ...dwFish.debug, near: [...dwFish.fishes].sort((a, b) => d(a) - d(b)).slice(0, 6).map((o) => ({ key: o.key, s: o.species.itemName, p: o.fish.position.map((v) => +v.toFixed(2)), d: +d(o).toFixed(1), vis: o.fish.visible, size: [+o.size.w.toFixed(2), +o.size.h.toFixed(2)] })) };
    };
    window.__dwFoes = () => (dwEnemies ? {
      live: dwEnemies.liveCount, pending: dwEnemies.pendingCount, level: dwPlayer?.waterLevelY ?? null,
      foes: exteriorFoes.foes.filter((f) => f.transient && !f.dead).map((f) => ({ t: f.mobileType, team: f.entity.team, feet: f.ai.feet.map((v) => +v.toFixed(2)), hostile: !!f.ai.isHostile })),
    } : null);
    window.__dwFishLoot = (key) => {
      const o = dwFish?.fishFor(key);
      if (!o) return null;
      const w = makeInventoryWindow({ onClose: () => droppedLoot.releaseEmptied(), loot: dwFishLootHooks(o) });
      if (w) townTalk.showOverlay(w);
      return !!w;
    };
    window.__dwStat = () => ({
      on: !!deepWaters, bake: !!deepWaters?.bake, pending: deepWaters?.pendingCount ?? 0, queue: queue.length, building, built: built.size,
      decor: dwDecor ? { playing: dwPlaying(), light: canRunLightRuntimeWork(dwPlaying()), heavy: canRunHeavyRuntimeWork(performance.now() / 1000, dwPlaying()), tex: dwDecor.texturesReady, pend: dwDecor.pendingBatchCount, promoteMs: +deepWaters.promoteMs.toFixed(2), work: dwDecor.pendingWorkCount, batches: [...built.values()].filter((p) => dwDecor.batchOf(p)).length, billboards: [...built.values()].reduce((n, p) => n + (dwDecor.batchOf(p)?.groups ?? []).reduce((m, g) => m + g.count / 6, 0), 0) } : null,
      floors: [...built.values()].filter((p) => p.deepWaters?.floor).length, hidden: [...built.values()].filter((p) => p.deepWaters?.hide).length,
      clipped: [...built.values()].filter((p) => p.dwTerrain).length, surfaces: [...built.values()].filter((p) => p.deepWaters?.surface).length,
      cur: state.current,
      swim: dwPlayer?.decision ? { ...dwPlayer.decision } : null, feet: walkMode ? player.pos.map((v) => +v.toFixed(2)) : null, swimming: !!player.isPlayerSwimming, motorSwim: !!player.swimming, breath: playerEntity.currentBreath ?? 0, health: playerEntity.health, endurance: liveStat(playerEntity, 'endurance'), race: playerEntity.raceId,
      motor: { sunk: !!player.sunk, toggleSink: !!player.toggleSink, ha: player.heightAction, height: +(player.height ?? 0).toFixed(2), grounded: !!player.grounded, cancel: !!player.cancelMovement, surf: player.waterSurfaceY == null ? null : +player.waterSurfaceY.toFixed(2), onExt: !!player.onExteriorWater, speed: +(player.speed ?? 0).toFixed(2) },
      fog: _dwFogP ? { under: _dwFogP.under, oceanY: +_dwFogP.oceanY.toFixed(2), cam: +cam.pos[1].toFixed(2), dfu: _dwUnderFog ? { mode: _dwUnderFog.mode, density: _dwUnderFog.density } : null } : null,
      probe: (() => { const q = built.get(`${state.current.x},${state.current.y}`); const t = state.pixelTranslation(state.current.x, state.current.y); return { t, loc: q?.locOrigin, box: q?._box, h: [0, 200, 400, 600, 800].map((z) => +(heightAt(t[0] + 409.6, t[2] + z)).toFixed(1)) }; })(),
      pixels: [...built.values()].map((p) => `${p.px},${p.py}:${p.deepWaters ? (p.deepWaters.floor ? 'F' : '') + (p.deepWaters.hide ? 'H' : '') + (p.dwTerrain ? 'C' : '') + (p.deepWaters.surface ? 'S' : '') : '-'}`).join(' '),
    });
  }

  const { installTownProbes } = createTownProbes({
    _crimeResponse, built, cam, cityGuards, droppedLoot, minuteNow, state, townTalk, weaponRig,
  });

  const {
    _sdRiftSky, _sdScanRow, drawSdArenaReads, floorPool, hourRezOpen, hourScoreFrame, presenceFrame, sdAirFrame,
    sdAirNow, sdArenaHeld, sdBeamPassOf, sdCastBack, sdCompassMark, sdConcordHere, sdFightAway, sdFightHeard, sdFrame,
    sdHallHeard, sdHallWord, sdHaloPassOf, sdHollowDoorsOf, sdHomeAge, sdHomeAt, sdMotesPassOf, sdOmenNow,
    sdOmenPassOf, sdRiftLookOf, sdRiftOf, sdRiftPassOf, sdSkyClockNow, sdSkyLookNow, sdVeilAim, sdWayBack,
    sweepSdLate,
  } = createRealmWorld({
    _sdLate, _teleportToPixel, bossCountFell, buildingDoors, built, cam, collider, destroyPixel, gamePaused, heightAt,
    heightCell, inFlight, player, playerTravelPixel, queue, renderer, saveSoon, shiftedDoor, state, townTalk,
    walkMode, worldHeight,
    get SD_HELD_WALLS() { return SD_HELD_WALLS; },
    get _gateBannerWish() { return _gateBannerWish; },
    get _gateMarksWish() { return _gateMarksWish; },
    get _hourScore() { return _hourScore; },
    get _sdArenaModel() { return _sdArenaModel; },
    get _sdEntered() { return _sdEntered; },
    get _sdFallen() { return _sdFallen; },
    get _sdGlowMemo() { return _sdGlowMemo; },
    get _sdPillarLook() { return _sdPillarLook; },
    get _sdReceipts() { return _sdReceipts; },
    get _sdSayBody() { return _sdSayBody; },
    get _sdSkyClock() { return _sdSkyClock; },
    get _sdWalls() { return _sdWalls; },
    get _seasonHoldKey() { return _seasonHoldKey; }, set _seasonHoldKey(v) { _seasonHoldKey = v; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _spireScore() { return _spireScore; },
    get deadlandsSeconds() { return deadlandsSeconds; },
    get egClient() { return egClient; },
    get gateVeil() { return gateVeil; },
    get ketch() { return ketch; },
    get modes() { return modes; },
    get online() { return online; },
    get peerName() { return peerName; },
    get playerSpawned() { return playerSpawned; }, set playerSpawned(v) { playerSpawned = v; },
    get sdAir() { return sdAir; },
    get sdBeats() { return sdBeats; },
    get sdBlows() { return sdBlows; },
    get sdFightLink() { return sdFightLink; },
    get sdFx() { return sdFx; },
    get sdHost() { return sdHost; },
    get sdReceiptsLeft() { return sdReceiptsLeft; },
    get sdRemVoice() { return sdRemVoice; },
    get sdSay() { return sdSay; },
    get sdSpoilsBurst() { return sdSpoilsBurst; },
    get sdSpoilsPool() { return sdSpoilsPool; },
    get sdVoiceFrame() { return sdVoiceFrame; },
    get spoilsPool() { return spoilsPool; },
    get woods() { return woods; },
  });
  const questPack = await bootReads().quest;
  console.log(`[quest] pack loaded: ${questPack.questCount} quests`);
  let _ohGpsLoc = null;
  const _undercrofts = new WeakMap();
  // A function declaration, so the host bags built above this line can take it by value.
  function _questRegionIndex() {
    if (_questRegionPin != null) return _questRegionPin;
    const px = playerTravelPixel();
    return maps.getRegionIndexAt(px.x, px.y);
  }
  function placeAtPixel(px, py) {
    const key = `${px},${py}`;
    if (_ohGpsName?.key === key && _ohGpsName.name) return _ohGpsName.name;
    return locationIndex.get(key)?.name || (etherSea && inEther(px, py) ? ETHER_SEA_NAME : REGION_NAMES[maps.getRegionIndexAt(px, py)]) || '';
  }
  setShotPlace(placeHere);
  function waRaidQuest(name, factionId = 0) {
    const lists = questBridge?.questLists;
    if (!lists) return null;
    if (_questRegionIndex() !== WA_SEA_REGION) return lists.getQuest(name, factionId);
    const p = playerTravelPixel();
    _questRegionPin = navalCrownOf(p.x, p.y, navalCapitals(), WA_SEA_REGION).region;
    try { return lists.getQuest(name, factionId); } finally { _questRegionPin = null; }
  }
  setSearchClock(() => worldMinutes());
  const { activateGrave, frame: searchPartyFrame, heard: searchPartyHeard } = createSearchParty({
    dropFeet, droppedLoot, exteriorFoes, makeInventoryWindow, player, playerTravelPixel, townTalk,
    get partyNear() { return partyNear; }, get online() { return online; }, get social() { return social; },
  });
  const questWorld = {
    maps: Object.create(maps, {
      // Uses `params.has('online')` because `onlineOn` is declared below this object.
      getLocation: { value: (r, l) => dungeonLocationFor(maps.getLocation(r, l), { questMachine: questBridge?.machine, online: params.has('online') }) },
      getLocationByName: { value: (rn, ln) => dungeonLocationFor(maps.getLocationByName(rn, ln), { questMachine: questBridge?.machine, online: params.has('online') }) },
    }),
    getBlock: (name) => blocks.getBlockByName(name),
    flatCaption: (archive, record) => pipeline.flatCaption(archive, record),
    currentLocation: () => _questLoc(),
    currentRegionIndex: () => _questRegionIndex(),
    currentLocationIndex: () => _questLoc()?.locationIndex ?? -1,
    legalRepNow: () => legalRepOf(playerEntity, _questRegionIndex()),
    currentWeatherKey: () => weatherOverride ?? currentWeather() ?? null,
    currentBuildingName: () => {
      const b = modes?.interiorBuilding;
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
    townLayoutsKnown: () => !homeLayoutsOnline || _homeLayoutsApplied,
    buildingNameOpts: () => townTalk.nameOpts?.() ?? {},
    factionNPC: () => npcSession.npcData?.npcFactionName ?? '',
    factionNPCAlly: () => npcSession.npcData?.allyFactionName ?? '',
    factionNPCEnemy: () => npcSession.npcData?.enemyFactionName ?? '',
    factionPC: () => npcSession.npcData?.pcFactionName ?? '',
    factionName: () => {
      if (npcSession.npcData?.guildGroup === GUILD_GROUPS.HolyOrder) {
        const divine = getDivine(townTalk.factionDict, modes?.interiorBuilding?.factionId ?? 0);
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
    currentLocationType: () => _questLoc()?.mapTableData?.locationType ?? null,
    currentRegionName: () => maps.getRegion(_questRegionIndex())?.name ?? '',
    isPlayerInLocationRect: () => _musicInLocationRect(),
    playerPixel: () => playerTravelOrigin(),
    playerInside: () => {
      if ((modes?.mode ?? 'exterior') === 'dungeon') {
        return { dungeon: { name: modes?.dungeonLocation?.name ?? '' } };
      }
      const b = modes?.interiorBuilding;
      if (!b) return null;
      return { building: { buildingKey: b.buildingKey, buildingType: b.buildingType, factionId: b.factionId, name: b.name ?? '' } };
    },
    discoverLocation: (regionName, locationName) => {
      const loc = maps.getLocationByName(regionName, locationName) ?? (etherSea ? [...locationIndex.values()].find((l) => l?.ether && l.name === locationName && l.regionName === regionName) ?? null : null);
      if (!loc?.loaded && !loc?.ether) throw new Error(`Error finding location ${regionName} : ${locationName}`);
      return discoverLocation(loc.mapTableData.mapId, { regionName: loc.regionName, locationName: loc.name });
    },
    addNote: (text) => questBridge?.notebook?.addNote(text),
    addNoteTokens: (tokens) => questBridge?.notebook?.addNoteTokens(tokens),
    currentRegionRace: () => REGION_RACES[_questRegionIndex()] + 1,
    currentRegionPeople: () => getPeopleOfCurrentRegion(_questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    currentRegionCourt: () => getCourtOfCurrentRegion(_questStore()?.dict ?? null, _questRegionIndex())?.id ?? -1,
    currentRegionFaction: () => _regionFaction()?.id ?? -1,
    currentRegionVampireClan: () => _regionFaction()?.vam ?? -1,
    playerVampireClan: () => liveVampirism(playerEntity)?.clan ?? -1,
    playerVampireClanName: () => {
      const clan = liveVampirism(playerEntity)?.clan ?? 0;
      if (!clan) return null;
      return _questStore()?.dict.get(clan)?.name ?? '';
    },
    getRandomText: (id) => townTalk.randomText(id),
    showClocksAsCountdown: () => getBool('GUI', 'ShowQuestJournalClocksAsCountdown'),
    locationRevealedByMapItem: () => _locationRevealedByMapItem,
    getFactionData: (id) => _questStore()?.dict.get(id) ?? null,
    findFactionsOfType: (type) => { const s = _questStore(); return s ? [...s.dict.values()].filter((f) => f.type === type) : []; },
    findFactionByTypeAndRegion: (type, regionIndex) => {
      const s = _questStore();
      return s ? findFactionByTypeAndRegion(s.dict, type, regionIndex) : null;
    },
    locationCompassDirection: (place) => locationCompassDirection(
      { playerMapPixel: playerTravelPixel, maps },
      place?.siteDetails?.locationName ?? '',
    ),
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    changeLegalRep: (amount) => changeLegalRep(playerEntity, _questRegionIndex(), amount),
    mountCurrentSiteQuestResources: () => modes?.mountQuestResources?.(),
    staticNpcQuestBehaviours: () => {
      const out = modes?.activeStaticNpcQuestBehaviours?.() ?? [];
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
    createFoeGameObjects: (foe, count) => mintQuestFoeWave(questBridge.machine, foe, count),
    foeKeptOff: (foe) => ((modes?.mode ?? 'exterior') !== 'exterior'
      ? !!modes?.questFoeKeptOff?.(foe)
      : keptOffArenaGround({ questName: foe?.parentQuest?.questName, feet: player.pos, centre: arenaCityPixel() ? arenaCityStage.centre() : null })),
    tryPlaceFoe: (handle) => {
      const m = modes?.mode ?? 'exterior';
      if (m !== 'exterior') {
        if ((m === 'interior' || m === 'dungeon') && online?.ownOk && isWorldRoom(online.room) && partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => _liveSharer(q), inMyParty: (a) => !!social?.inMyParty(a), peers: peersNear(), accountOfPeer: (id) => social?.accountOfPeer(id), myFeet: player.pos, foes: modes?.insideFoes?.() ?? [] })) return true;
        return modes?.tryPlaceQuestFoe?.(handle) ?? false;
      }
      if (!(walkMode && playerSpawned)) return false;
      const _held = entityOccupancy((f) => f.ai?.feet, () => [...exteriorFoePool(), ...heldSpots(collider)], player.pos);
      const _deck = naval?.placeQuestFoe(handle.foe?.parentQuest ?? null, (s) => !_held({ x: s[0][0], y: s[0][1] + 0.9, z: s[0][2] }, NAVAL_DECK_BODY_R));
      if (_deck === false) return false;
      if (_deck) {
        holdSpotWhile(collider, { x: _deck[0][0], y: _deck[0][1] + 0.9, z: _deck[0][2] }, () => exteriorFoes.spawnFoe(handle.foe.foeType, _deck[0], { gender: questFoeGender(handle.foe), yaw: _deck[1], questBehaviour: handle.behaviour, feetGiven: true }))
          .then((f) => { if (!raidAshore.late(handle.foe?.parentQuest, f)) navalDeckBody(f, _deck[2]); })
          .catch((e) => console.error('[quest] naval deck foe stand failed:', e?.message ?? e));
        return true;
      }
      const feet = player.pos;
      if (partnerStandsQuestFoes({ questName: handle.foe?.parentQuest?.questName, symbol: handle.foe?.symbol?.name, sharerOf: (q) => _liveSharer(q), inMyParty: (a) => !!social?.inMyParty(a), peers: peersNear(), accountOfPeer: (id) => social?.accountOfPeer(id), myFeet: feet, foes: exteriorFoes.foes })) return true;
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
      })).then((f) => raidAshore.late(foe.parentQuest, f)).catch((e) => console.error('[quest] exterior foe stand failed:', e?.message ?? e));
      return true;
    },
    raiseOnEncounterEvent: () => { travelOptions?.onEncounter(); modes?.raiseOnEncounterEvent?.(); },
    respawnPlayerAtSite: (place) => {
      const sd = place?.siteDetails;
      if (!sd || _respawning) return false;
      const loc = maps.getLocationByName(sd.regionName, sd.locationName);
      if (!loc?.loaded) return false;
      _respawning = true;
      _respawnAtSite(loc)
        .catch((e) => console.error('[quest] respawn failed:', e?.message ?? e))
        .finally(() => { _respawning = false; });
      return true;
    },
    isRespawning: () => _respawning,
    setPlayerScenePosition: (p) => { if (p) modes?.setPlayerScenePosition?.(p); },
  };
  // Expands the tokens in place: the rumor mill passes its stored variant, so a rumor keeps its first wording,
  // while the answer pipeline clones first.
  const expandQuestTokens = (questID, tokens) => {
    expandQuestMessage(questBridge?.machine.getQuest(questID) ?? null, tokens, true);
    return tokensToString(tokens);
  };
  const rumorMill = new RumorMill({
    nowClassicMinutes: () => playerTicker.classicMinutes,
    getFactionData: (id) => _questStore()?.dict.get(id) ?? null,
    currentRegionIndex: () => _questRegionIndex(),
    getRandomTokens: (textId) => townTalk.variantTokens(textId),
    expandQuestTokens,
    questAway: (uid) => isShelved(questBridge?.machine.getQuest(uid)),
    expandCommonTokens: (tokens, ctx) => {
      setIdFactions(ctx?.faction1 ?? -1, ctx?.faction2 ?? -1);
      setIdRegion(ctx?.regionID ?? -1);
      try {
        expandQuestMessage(questBridge?.machine.macroContext() ?? null, tokens);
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
  const activeQuestIds = () => [...(questBridge?.machine.quests.values() ?? [])].filter((q) => !q.questTombstoned && !isShelved(q)).map((q) => q.uid);
  const topicTree = new TopicTree({
    getQuest: (questID) => questBridge?.machine.getQuest(questID) ?? null,
    getAllActiveQuestIds: activeQuestIds,
    currentRegionIndex: () => _questRegionIndex(),
    currentRegionName: () => questWorld.currentRegionName(),
    currentLocationName: () => _questLoc()?.name ?? '',
    currentMapId: () => _questLoc()?.mapTableData?.mapId ?? 0,
    isPlayerInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    isPlayerInsideBuilding: () => (modes?.mode ?? 'exterior') === 'interior',
    isPlayerInsideCastle: () => modes?.insideDungeonCastle ?? false,
    currentBuildingKey: () => modes?.interiorBuilding?.buildingKey ?? -1,
    getBuildingList: () => townTalk.directory,
    exteriorBuildings: () => _questLoc()?.exterior?.buildings ?? null,
    factionName: (id) => townTalk.factionDict?.get(id)?.name ?? '',
    addOrReplaceQuestProgressRumor: (uid, m) => rumorMill.addOrReplaceQuestProgressRumor(uid, m),
    undiscoverBuilding: undiscoverBuildingHere,
    talkPartner: () => npcSession.lastTargetStaticNPC ?? npcSession.lastTargetMobileNPC ?? null,
    onTopicListsUpdated: () => {},
  });
  const npcSession = new NPCSession({
    suppressTalk: () => racialSuppressTalk(playerEntity)?.text ?? null,
    factionData: (id) => _questStore()?.dict.get(id) ?? null,
    factionName: (id) => _questStore()?.dict.get(id)?.name ?? '',
    peopleOfCurrentRegion: () => getPeopleOfCurrentRegion(_questStore()?.dict ?? null, _questLoc()?.regionIndex ?? -1)?.id ?? 0,
    courtOfCurrentRegion: () => getCourtOfCurrentRegion(_questStore()?.dict ?? null, _questLoc()?.regionIndex ?? -1)?.id ?? 0,
    currentLocationIndex: () => _questLoc()?.locationIndex ?? 0,
    nameBankOfCurrentRegion: () => getNameBankOfRegion(_questRegionIndex()),
    fullName: (nameBank, gender) => nameHelperFullName(nameBank, gender),
    buildingType: () => (modes?.interiorBuilding?.buildingType === TALK_BUILDING_TYPES.Palace ? 'Palace' : null),
    isPlayerInsideCastle: () => modes?.insideDungeonCastle ?? false,
    guildMemberships: () => Object.entries(activeMemberships(playerEntity))
      .map(([factionId]) => ({ factionId: Number(factionId) })),
    guildOfBuildingFaction: () => null,
    sgroupReputation: (sgroup) => playerEntity.sGroupReputations?.[sgroup] ?? 0,
    reactionToPlayer: (faction) => (faction ? getReactionToPlayer(faction, playerEntity) : 0),
    expandRandomTextRecord: (id) => expandTalkRecord(id, talkMcp()),
    randomTokens: (id) => townTalk.variantTokens(id),
    questorPostMessages: () => rumorMill.dictQuestorPostQuestMessage,
    getQuest: (questID) => questBridge?.machine.getQuest(questID) ?? null,
    isNPCDataEqual: (a, b) => !!questBridge?.machine.isNPCDataEqual(a, b),
    isLastNPCClickedAnActiveQuestor: () => !!questBridge?.machine.isLastNPCClickedAnActiveQuestor(),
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
    fullName: (gender) => talkFullName(gender === 'female' ? GENDERS.Female : GENDERS.Male),
    localizedText: (key) => TALK_STRINGS[key] ?? '',
    hooks: questBridge?.machine.macroContext()?.hooks ?? null,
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
    getNewsOrRumors: (session) => sdHost?.rumor(rumorHere(), session) ?? revenantRumor(rumorHere(), session) ?? rumorMill.getNewsOrRumors(session),
    isPlayerInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    isPlayerInsideCastle: () => modes?.insideDungeonCastle ?? false,
    isPlayerInsideDungeon: () => (modes?.mode ?? 'exterior') === 'dungeon',
    currentLocationName: () => _questLoc()?.name ?? '',
    currentRegionName: () => questWorld.currentRegionName(),
    specialDungeonName: () => specialDungeonName(
      questWorld.currentRegionName(), _questLoc()?.name ?? '', (id) => {
        const r = townTalk.lines(id)?.[0];
        return r == null ? null : (typeof r === 'string' ? r : r.text ?? null);
      }),
    dungeonRegionName: () => questWorld.currentRegionName(),
    currentRegion: () => maps.getRegion(_questRegionIndex()) ?? null,
    getLocation: (r, i) => maps.getLocation(r, i),
    currentRegionIndex: () => _questRegionIndex(),
    currentExteriorDoorBuildingKey: () => modes?.interiorBuilding?.buildingKey ?? null,
    getAnyBuilding: (buildingKey) => discoveredBuildings(`${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`)
      .find((b) => b.buildingKey === buildingKey) ?? null,
    discoverBuilding: (buildingKey) => discoverBuilding(
      `${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`,
      (topicTree.listBuildings ?? []).find((b) => b.buildingKey === buildingKey) ?? { buildingKey },
      null, questBuildingSource),
    isFaction2RelatedToFaction1: (id1, id2) => {
      const d = _questStore()?.dict;
      return d ? isFaction2RelatedToFaction1(d, id1, id2) : false;
    },
    buildingCompassDirection: (buildingKey) => talkBuildingCompassDirection(buildingKey),
    setRandomQuestor: () => npcSession.setRandomQuestor(),
    toneIndex: () => townTalk.toneIndex(),
    reactionTier: (questionType, socialGroup) => townTalk.computeTier(questionType, socialGroup),
    rolls: Math.random,
  });
  talkEngineRef = { session: npcSession, pipeline: answerPipeline, tree: topicTree, mill: rumorMill };
  let renownQuestEnded = null;
  const {
    _questBoxHoldsFoes, _questLoc, _questStore, _regionFaction, giveReward, questCompassMark, questPixel,
    questShareSeam, raidAshore, showQuestBox, talkFullName, townQuestCompassMark, vendorCompassMark,
  } = createQuestsWorld({
    _foeInTownRect, _isPlayerInTownStrict, _makeEnemiesHostile, _mode, _musicInLocationRect, _musicLocationType,
    _questRegionIndex, _spawnGuards, _townOfMapId, actKeyWord, built, cam, cityGuards, collider, dropFeet,
    droppedLoot, duelEnemyNear, enchantFeet, etherSea, exteriorFoePool, exteriorFoes, foragingWait, keptBox,
    locationIndex, lockOn, makeInventoryWindow, mapDict, maps, npcSession, player, playerTicker, playerTravelPixel,
    profBook, questPack, questPlacePixel, questWorld, renderer, revealMemberGuildHalls, rumorHere, rumorMill,
    shipPermanentScenes, shipTransportMode, state, topicTree, townTalk, undiscoverBuildingHere, waRaidQuest,
    get _ohGpsLoc() { return _ohGpsLoc; }, set _ohGpsLoc(v) { _ohGpsLoc = v; },
    get _ohGpsName() { return _ohGpsName; },
    get bountyHost() { return bountyHost; },
    get chatLog() { return chatLog; },
    get claimStaffEventSilver() { return claimStaffEventSilver; },
    get eventPillar() { return eventPillar; },
    get gatherHost() { return gatherHost; },
    get keptKills() { return keptKills; },
    get legacyHost() { return legacyHost; },
    get modes() { return modes; },
    get naval() { return naval; },
    get online() { return online; },
    get onlineOn() { return onlineOn; },
    get peersNear() { return peersNear; },
    get questBridge() { return questBridge; }, set questBridge(v) { questBridge = v; },
    get raidClaims() { return raidClaims; },
    get raidSites() { return raidSites; },
    get raidSpoils() { return raidSpoils; },
    get renownQuestEnded() { return renownQuestEnded; },
    get social() { return social; },
  });
  for (const p of built.values()) await standPixelNpcs(p);
  townTalk.hudMessageSink = (t) => questBridge?.notebook?.addMessage(t);
  townTalk.notebookSink = (tokens) => questBridge?.notebook?.addNoteTokens(tokens);
  setRacialQuestHost({
    startQuest: (name) => questBridge.machine.startQuestByName(name),
    startQuestObject: (q) => questBridge.machine.startQuestImmediate(q),
    findQuests: (name) => [...questBridge.machine.quests.values()].filter((q) => q.questName === name),
    activeQuestNames: () => [...questBridge.machine.quests.values()].filter((q) => !q.questComplete && !q.questTombstoned).map((q) => q.questName),
    tombstoneQuestsByName: (name) => {
      for (const q of [...questBridge.machine.quests.values()]) {
        if (q.questName === name && !q.questTombstoned) questBridge.machine.tombstoneQuest(q, { ended: true });
      }
    },
    tombstoneQuestsByPrefix: (prefix) => {
      for (const q of [...questBridge.machine.quests.values()]) {
        if (!q.questComplete && !q.questTombstoned && q.questName?.startsWith(prefix)) questBridge.machine.tombstoneQuest(q, { ended: true });
      }
    },
    getVampireClanQuest: (clanFactionId, level) => questBridge.questLists.getGuildQuest(
      GUILD_GROUPS.Vampires, MEMBERSHIP_STATUS.Member, clanFactionId,
      (() => { const s = _questStore(); return s ? getReputation(s, clanFactionId) : 0; })(), level),
  });
  setCrimeGuildQuestHost({
    startQuest: (name, factionId) => questBridge.machine.startQuestByName(name, factionId),
  });
  setCrimeGuildClock(() => Math.floor(playerTicker.ownMinutes));
  if (_questStartPending) questInitAtGameStart();
  const onlineOn = params.has('online') && !realmNew;
  if (onlineOn) townTalk.ensureFactions?.().then(() => { if (townTalk.factionDict) setWorldPriceTilt(worldPriceTiltOf(townTalk.factionDict)); }).catch(() => {});
  let peerRiders = null;
  let peerWalkers = null;
  let online = null, remotePlayers = null, peerBodies = null, nameLayer = null, nameSight = null, _onlineLast = null, _onlineLastOn = null, _onlineKey = null, _onlineKeySince = 0, _onlineMovingUntil = 0, _onlineLookAt = -Infinity;
  let _deathWasOnline = null;
  let chatLog = null, chatPanel = null, chatLinks = null, staffHost = null;
  let seatLock = null, _seatOut = false, _seatLeft = false, _seatSaid = false;
  const _questSharer = new Map();
  const _questRefusalSaid = new Set();
  const _liveSharer = (q) => (questBridge?.machine?.hasSharedQuestNamed?.(q) ? (_questSharer.get(q) ?? null) : null);
  let _walkLead = null;
  let _walkMine = NO_WALK_ANSWER;
  let _walkCleared = 0;
  let _walkStopWhy = null;
  let bountyHost = null;
  let social = null, _partyComposedAt = -Infinity, _partyPose = null;
  let partyPing = null, _partyPingTry = -Infinity;
  const whispers = createWhisperHost({ log: () => chatLog, link: () => socialLink() });
  let touchFx = null, emoteWheel = null;
  const chatSafety = createChatSafetyHost({ log: () => chatLog, links: () => [...(chatLinks?.values?.() ?? []), online].filter(Boolean), social: () => social, minter: () => identityMinter, panel: () => chatPanel, glyphs: () => _staffGlyphs, teleport: (id) => runStaffCommand(chatLog?.active, { cmd: 'tp', player: { id } }), follow: () => staffFollow.follow });
  function isPartyMate(id) { return !!social?.party && social.isPartyPeer(id); }
  let _rezOut = null, _rezSeen = null;
  const rescueLink = createRescueLink({
    social: () => social, peers: () => peersNear(), accountOfPeer: (id) => social?.accountOfPeer?.(id) ?? null,
    feet: () => player.pos, moveTo: (p) => player.spawn(p[0], p[1], p[2]), say: (text) => townTalk.say(text), sent: () => { _partyComposedAt = -Infinity; },
  });
  const bardStage = createBardStage({ send: (tune) => online?.sendBard?.(tune) ?? false, say: (l) => chatLog.push(chatLog.active, { text: l, system: true }) });
  const tavernSocial = createTavernSocial({
    entity: () => playerEntity, online: () => !!online && online.status === 'open', peers: () => peersNear(), peerPose: (id) => online?.peers?.get(id)?.shown ?? null,
    accountOfPeer: (id) => social?.accountOfPeer?.(id) ?? null, myAccount: () => social?.acct ?? null, nameOf: (id) => peerName(id),
    feet: () => player.pos, indoors: () => modes?.mode === 'interior', say: (text) => townTalk.say(text), sent: () => {},
  });
  const playerFestivals = createPlayerFestivals({
    api: homesApi, on: () => !!online && online.status === 'open', entity: () => playerEntity, mapIdNow: () => _questLoc()?.mapTableData?.mapId ?? 0,
    townOf: (mapId) => _townOfMapId.get(mapId >>> 0) ?? null, hostName: () => playerEntity?.name ?? '', say: (text) => chatNotice(text),
    show: (w) => townTalk?.showOverlay?.(w), refusal: (word) => accountRefusalText(word),
  });
  let _deadMark = null;
  const _partyBodies = new Set();
  let _partyRestReady = false;
  let _partyRestReadyAt = 0;
  let _partyRestGateRefusedAt = -Infinity;
  let _partyRestVoteOrigin = null;
  const _strangerCastSaid = new Map();
  const _mateGiftGate = createGiftLineGate();
  let _partyRestJustStartedAt = -Infinity;
  let partyTravel = null;
  let partyPanel = null;
  let socialPanel = null;
  let mail = null;
  let postBox = null;
  let accountVault = null;
  let guildBook = null;
  let companyTerritory = null;
  let rodneyBlight = null;
  let garrisonBook = null;
  let eliteDungeonBook = null, eliteDungeonFight = null;
  let garrisonPatrols = null;
  let farmBook = null;
  let farmingMode = null;
  let staffCommands = null;
  let staffDock = null;
  if (homesApi) onHomeOrders((order) => { socialLink()?.sendHomeOrder?.(order); });
  function waypointCtx() {
    return {
      by: online?.name ?? playerEntity?.name ?? '',
      canKind: { party: (social?.party?.members?.length ?? 0) > 1, guild: !!myGuildTag() },
    };
  }
  setWaypointSender((ch, text) => socialLink()?.sendChat(text, { ch }) ?? false);
  let socialMenu = null;
  let profileWin = null;
  let pageWin = null;
  let ridePrompt = null;
  let duelPrompt = null;
  const pageOffers = new PageOffers();
  let _letterPending = null;
  let _profileAsk = null;
  const cardAnswers = createCardAnswerGate();
  let _worldPublishedAt = -Infinity;
  let _worldSaid = null, _worldSaidAt = -Infinity, _worldSaidKey = null;
  const worldPublish = (now, force = false) => {
    if (!online || !online.isHost() || online.status !== 'open' || !isWorldRoom(online.room)) return false;
    if (!force && now - _worldPublishedAt < WORLD_PUBLISH_MS) return false;
    const shared = modes?.placeSharedWorld?.();
    if (!shared) return false;
    _worldPublishedAt = now;
    const said = JSON.stringify(shared), key = `${online.room}|${online.welcomes}|${online.host ?? ''}`;
    if (!force && said === _worldSaid && key === _worldSaidKey && now - _worldSaidAt < WORLD_REPUBLISH_MS) return false;
    const ok = online.sendWorld(shared, { final: force });
    if (!ok) console.warn('[online] the room\'s memory did not go');
    else { _worldSaid = said; _worldSaidAt = now; _worldSaidKey = key; }
    return ok;
  };
  let _foesSentAt = -Infinity, _foesFullAt = -Infinity; const seatClock = createSeatClock(FOES_STALE_MS);
  const _foesQuiet = quietFoesGate();
  let _ownSentAt = -Infinity, _ownFullAt = -Infinity;
  const _duelRings = new Map();
  let _foesRoom = null;
  let _parkSent = null, _parkSentAt = -Infinity, _parkRoom = null, _parkWelcomes = -1;
  const CARAVAN_DECOR_MIN_MS = 1500;
  let _cvSent = null, _cvWelcomes = -1, _cvRoom = null, _cvReadAt = -Infinity;
  const caravanDecorTick = (now) => {
    if (!online || online.status !== 'open' || !online.caravanOk || !caravanKeyOf(online.room)) return;
    const fresh = online.welcomes !== _cvWelcomes || online.room !== _cvRoom;
    if (!fresh && now - _cvReadAt < CARAVAN_DECOR_MIN_MS) return;
    _cvReadAt = now;
    const d = modes?.myCaravanDecor?.() ?? null;
    const c = characterIdOf(playerEntity);
    if (!d || !c) return;
    const key = JSON.stringify(d);
    if (!fresh && key === _cvSent) return;
    if (!online.sendCaravan({ c, d })) return;
    _cvSent = key; _cvWelcomes = online.welcomes; _cvRoom = online.room;
  };
  const _actPend = new Set();
  const _actTooBig = new Set();
  const _hits = makeHitPend({
    send: (hit) => online?.sendHit(hit) ?? false,
    room: () => online?.room ?? null,
    now: () => performance.now(),
  });
  const _entryHold = createEntryHold();
  const dungeonEntryHold = () => { if (!onlineOn) return false; _entryHold.begin(performance.now()); return true; };
  const dungeonHoldFrame = (now) => {
    if (!_entryHold.held) return;
    const ident = modes?.mode === 'dungeon' ? modes?.roomIdentity?.() : null;
    const shared = ident?.kind === 'dungeon' && !ident.private;
    const joined = online.status === 'open' && seatStreams(online.room) && !!online.host;
    if (_entryHold.step({ now, shared, joined, mine: joined && online.isHost(), synced: !!modes?.dungeonEntrySynced?.() })) return;
    modes?.setDungeonHold?.(false);
    modes?.setDungeonAuthority?.(dungeonAuthority(now));
  };
  let onlineToScene = (p) => [p.x, p.y, p.z];
  let sceneToOnline = campToWire;
  const ONLINE_MOVE_HOLD_MS = SHOWN_MOVE_HOLD_MS;
  let renownXp = null, _auraHeard;
  const adoptIssued = (who) => {
    renownXpAdopt(who?.xp);
    who = { ...who, level: renownAdopt(who?.level) };
    _staffGlyphs = Array.isArray(who?.glyphs) ? who.glyphs : [];
    if (!isStaffT(_staffGlyphs)) setStaffPowers({ god: false, fly: false });
    chatSafety.adopt(who);
    const off = Array.isArray(who?.glyphsOff) ? who.glyphsOff : [];
    who = { ...who, glyphs: _staffGlyphs.filter((g) => !off.includes(g)) };
    online?.adoptIdentity?.(who); if (who && 'aura' in who) _auraHeard = who.aura ?? null;
    for (const link of chatLinks?.values?.() ?? []) link.adoptIdentity?.(who);
    const said = nameWhyText(who);
    if (said == null) _nameWhySaid = null;
    else if (said !== _nameWhySaid && chatLog) { _nameWhySaid = said; chatNotice(said); }
  };
  let _nameWhySaid = null;

  function staffLanding(d) {
    if (d.kind !== 'exterior' && d.kind !== 'interior') return [...d.pos];
    const [x, z] = state.localFromWorld(d.pos[0], d.pos[2]);
    return [x, d.pos[1] + state.compensation[1], z];
  }

  async function prepareStaffDestination(d, allowed = () => true) {
    modes?.forceExitToExterior();
    _wodInside = d.kind !== 'exterior';
    await _teleportToPixel(d.pixel.x, d.pixel.y); if (!allowed()) throw new Error('Teleport cancelled: your player is no longer ready.');
    let entered = d.kind === 'exterior';
    if (d.kind === 'interior') entered = await modes?.restoreInterior?.({ door: d.door, ...(d.layout != null ? { layout: d.layout } : {}), ...(d.privateRoom ? { privateRoom: d.privateRoom } : {}), ...(d.sailingCabin ? { sailingCabin: d.sailingCabin, cabinOwner: d.cabinOwner } : {}), ...(d.ins ? { ins: d.ins, staff: true } : {}) }, null, { strictDoor: true });
    else if (d.kind === 'dungeon') {
      entered = await modes?.startInDungeon?.({ locationKey: d.locationKey ?? null, holdOpen: true, recorded: { ins: d.ins ?? null, whole: d.whole === true, staff: true } });
      entered = entered && (modes?.dungeonLocation?.mapTableData?.mapId >>> 0) === d.mapId;
    } else if (d.kind === 'gate') entered = await modes?.enterGateArena?.(gateLink?.seatFor?.(d.gate) ?? d.gate);
    else if (d.kind === 'abyss') {
      entered = await modes?.startInDungeon?.();
      const loc = modes?.dungeonLocation;
      entered = entered && !!ohAbyss && loc?.regionIndex === d.abyss.TemplateRegionIndex && loc?.locationIndex === d.abyss.TemplateLocationIndex;
      if (entered) {
        const binding = ohAbyss.data?.RecallBinding ?? null;
        ohAbyss.restoreSaveData({ ...d.abyss, RecallBinding: binding });
        entered = ohAbyss.active;
      }
    }
    if (!allowed()) throw new Error('Teleport cancelled: your player is no longer ready.'); if (!entered) {
      _wodInside = false;
      modes?.forceExitToExterior();
      await _teleportToPixel(d.pixel.x, d.pixel.y);
      ohAbyss?.onRespawnerComplete();
      throw new Error('The target instance could not be entered. Exact teleport was not completed.');
    }
    const preview = d.pos ? staffLanding(d) : null;
    if (preview && !capsuleFits(player.collider, preview, player.height)) throw new Error('The target landing is blocked. Exact teleport was not completed.');
    if (preview) modes?.setPlayerLocalPosition?.(preview);
    playerSpawned = true;
    if (d.kind !== 'abyss') ohAbyss?.onRespawnerComplete();
    if (d.boat) {
      const end = performance.now() + 5000;
      while (!(d.boat.uid ? csaPeers.boatByUid(d.boat.owner, d.boat.uid) : csaPeers.boatAt(d.boat.owner, d.boat.slot))) {
        if (!allowed() || performance.now() >= end || seatOut() || !(playerEntity.health > 0)) throw new Error('The target boat did not load. Exact teleport was not completed.');
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }

  function placeStaffDestination(d) {
    let pos = staffLanding(d), boat = null;
    if (d.boat) {
      boat = d.boat.uid ? csaPeers.boatByUid(d.boat.owner, d.boat.uid) : csaPeers.boatAt(d.boat.owner, d.boat.slot);
      if (!boat) throw new Error('The target boat is no longer available.');
      pos = csaWorldOf(csaDeckPose(boat), d.boat.local);
      csaSyncColliders();
    }
    if (!capsuleFits(player.collider, pos, player.height)) throw new Error('The target landing is blocked. Exact teleport was not completed.');
    if (boat && !csaAboard.board(boat, CSA_ABOARD_GRACE)) throw new Error('The target boat is no longer available.');
    modes?.setPlayerLocalPosition?.(pos);
    cam.yaw = d.yaw; cam.pitch = d.pitch; lookFilter.settle();
    playerEntity.playerTeleportedIntoDungeon = !['exterior', 'interior'].includes(d.kind);
    surfacePlayer();
  }

  async function teleportToStaffPlayer(name) {
    if (!isStaffT(staffGlyphs()) || worldMoveBusy() || modes?.transitioning) throw new Error('You cannot teleport right now.');
    if (siegeSession?.active() || royalSession?.active() || modes?.roomIdentity?.()?.kind === 'arena') throw new Error('Leave your battle before using player teleport.');
    const client = staffTeleportClient, allowed = () => client === staffTeleportClient && !seatOut() && isStaffT(staffGlyphs()) && playerEntity.health > 0 && !modes?.deathUp?.();
    // The move latch and the motor hold are set before the first await and cleared in the finally block.
    _teleporting = true; staffTeleportHeld = true;
    hudFade.smashHUDToBlack();
    try {
      let preparedKey = null;
      return await followStaffPlayer(name, {
        ask: (target) => client.ask({ ...(typeof name === 'string' ? target : { id: name.id }), nt: 1 }),
        allowed,
        prepare: async (dest) => {
          const key = staffDestinationKey(dest);
          if (preparedKey !== key) { await prepareStaffDestination(dest, allowed); preparedKey = key; }
        },
        place: placeStaffDestination,
      });
    } finally {
      staffTeleportHeld = false; _teleporting = false;
      hudFade.fadeHUDFromBlack();
    }
  }

  function runStaffCommand(tabId, c) {
    const say = (line) => chatLog.push(tabId, { text: line, system: true });
    if ('error' in c) { say(c.error); return; }
    if (c.cmd === 'staff') { for (const line of STAFF_HELP_LINES) say(line); return; }
    if (c.cmd === 'relay') {
      if (!mayRelayCfg(staffGlyphs())) { say('Only a developer may change the relay\'s settings.'); return; }
      if (!c.k) { say(`Relay settings: ${RELAY_CFG_KEYS.join(', ')}. Use /relay <setting> <value>, or /relay <setting> - for the Worker’s own.`); return; }
      relayCfgTab = tabId;
      if (!relayCfgLink?.sendRelayCfg({ k: c.k, v: c.v })) say('The relay\'s settings need the hub online, on a relay that takes them.');
      return;
    }
    if (c.cmd === 'god' || c.cmd === 'fly') {
      setStaffPowers({ [c.cmd]: c.on });
      say(`${c.cmd === 'god' ? 'God mode' : 'Flying'} ${c.on ? 'on' : 'off'}.`);
      return;
    }
    if (c.cmd === 'heal') {
      playerEntity.health = playerEntity.maxHealth;
      playerEntity.fatigue = maxFatigue(playerEntity);
      playerEntity.magicka = playerEntity.maxMagicka ?? playerEntity.magicka;
      surfacePlayer();
      say('Healed.');
      return;
    }
    if (c.cmd === 'pos') {
      const { x, y } = state.current;
      const n = state.worldCoords(player.pos);
      say(`Map pixel ${x}, ${y}${locationIndex.get(`${x},${y}`)?.name ? ` (${locationIndex.get(`${x},${y}`).name})` : ''} - world ${Math.round(n.x)}, ${Math.round(n.z)}.`);
      return;
    }
    let pick = null;
    if (c.place != null) {
      const places = [...locationIndex.entries()].map(([k, loc]) => { const [px, py] = k.split(',').map(Number); return { name: loc.name, px, py }; });
      const hit = findPlace(places, c.place);
      if (!hit) { say(`No place called "${c.place}".`); return; }
      pick = { pixel: { x: hit.px, y: hit.py }, name: hit.name };
    } else if (c.player != null) {
      if (worldMoveBusy() || modes?.transitioning) { say('You cannot teleport right now.'); return; }
      if (!staffTeleportClient) { say('Exact player teleport requires an online connection.'); return; }
      teleportToStaffPlayer(c.player).then((who) => { say(staffTpLine(who)); staffFollow.follow(who.acct); })
        .catch((e) => { console.error('[staff] player teleport:', e); say(e.message || 'The player teleport failed.'); });
      return;
    } else {
      pick = { pixel: { x: c.px, y: c.py }, name: locationIndex.get(`${c.px},${c.py}`)?.name ?? `${c.px}, ${c.py}` };
    }
    if (_teleporting || worldMoveBusy()) { say('You cannot teleport right now.'); return; }
    hudFade.smashHUDToBlack();
    teleportTo(pick).catch((e) => { console.error('[staff] /tp failed:', e); hudFade.clearFade(); say('The teleport failed.'); });
  }
  const identityMinter = accountTokenMinter({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage(), onIssued: adoptIssued, now: steadyNow,
    character: () => (onlineOn ? realmSession?.id ?? null : null) });
  const renownAccount = accountRenown({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  let renownSaid = null;
  const {
    _onlineWorldSession, actSend, allyMarksNear, allyTargetPick, canPostItemInChat, castAtAllyDoor, chatLangFrame,
    chatNotice, chatRoll, chatRosterOf, chatSend, chatSessionOf, drawPeerBodies, drawPeerNames, drawVeiledPeerBodies,
    duelArrowTargets, duelBody, duelBodyIn, duelButtonFor, duelCan, duelChallenge, duelEnded, duelHpIn, duelHudSay,
    duelLeaveNow, duelMeleeHit, duelNear, duelRingsNow, duelSpellOut, duelStrikeOut, duelWorldOf, dungeonAuthority,
    fallenTargetPick, guildGone, handOverFoes, handOverRoomFoes, handOverSiteFoes, handOverWalkedAway, heartbeat, hitSend,
    keptKills, langOld, linkItemInChat, myGuildTag, myParkKey, offerRaidTowns, onRelayVersion, onlineFrame,
    openPeerMenu, optJoined, optSet, pageReadHow, pageShareHere, peerCandlesFrame, peerFxHurtShare, peerGrow,
    peerHoverName, peerIdByName, peerName, peerTorchLights, peersNear, plaquePeerAct, postItemInChat, raiseFallenDoor, renownAdopt,
    renownRose, renownXpAdopt, rollTracker, seatLostNow, seatOut, seatRankHere, seatedPeerFeet, socialFwd,
    socialInteract, socialLink, socialMenuCanOpen, socialRowActions, socialStart, staffDestination, staffGlyphs,
    touchFxFrame, tradeNear, tradeSay, wedAsk, wedButtonFor, wedCan, wedUnask,
  } = createOnlineWorld({
    _canvasSize,
    get tavernBridge() { return tavernBridge; },
    get touchFx() { return touchFx; }, set touchFx(v) { touchFx = v; },
    _actPend, _actTooBig, _bandChase, _bandSpentAt, _castSeen, _duelRings, _entryHold, _foesQuiet, _hiddenPeers,
    _hits, _mode, _partyBodies, _peerMapPoses, _questLoc, _questRefusalSaid, _questRegionIndex, _questSharer,
    _questSyncSeen, _storesReached, _veils, arenaBouts, arrows, bandNowMs, bandWord, battleFoeBodies, battleNowMs,
    cam, camps, campToScene, campToWire, canvas, caravanDecorTick, caravanDoorLanding, channelLinkRoom, chatSafety,
    collider, crowdDrawnHere, csaAboard, csaAboardWord, csaBoatUnderMe, csaBoatYaw, csaOn, csaPeers, csaPoseAhead,
    csaRuntime, csaWord, doorToken, dungeonHoldFrame, ejectFromCourt, enchantFeet, exteriorFoes, firmBook,
    FRAME_LIVE_MS, gamePaused, gateCrowd, glassCuts, hcc, hccOn, hccParkTick, hitEffects, hourRezOpen,
    hubShardsSeenKey, inSiegeRoom, isPartyMate, legacyUnionsRead, magic, makePartyPanel, maps, marksBook, navalWord,
    nodeMarksAt, noticeBook, noticeCountPoints, ONLINE_MOVE_HOLD_MS, onlineCheckpoint, onlineHomes, onlineOn,
    overworldLedgerFrame, pageOffers, peerInSight, peerRange, player, playerFestivals, playerTravelPixel, portalWord,
    profBook, raidNowMs, realmLost, realmSession, renderer, renownAccount, rescueLink, resurrectInPlace, saveSoon,
    sdArenaHeld, sdConcordHere, sdFrame, seaRaidHeld, seaRaidWord, searchPartyFrame, seatClock, seatEdicts,
    setTransportModeHere, siegeHealOut, siegeMeleeHit, siegeSpellOut, siegeStrikeOut, spectatorFrame, state,
    surfaceClose, surfaceOpen, tavernSocial, townTalk, travelControlUI, travellerBook, travellerSent, tvRaid, veilOf,
    walkMode, weaponRig, worldMoveBusy, worldPublish, writBook,
    get UNIONS_READ_MS() { return UNIONS_READ_MS; },
    get _auraDraw() { return _auraDraw; },
    get _auraHeard() { return _auraHeard; }, set _auraHeard(v) { _auraHeard = v; },
    get _auraLights() { return _auraLights; },
    get _auraPool() { return _auraPool; },
    get _auraWearers() { return _auraWearers; },
    get _castFrame() { return _castFrame; }, set _castFrame(v) { _castFrame = v; },
    get _checkpointAt() { return _checkpointAt; },
    get _chimeAt() { return _chimeAt; }, set _chimeAt(v) { _chimeAt = v; },
    get _chimeHeard() { return _chimeHeard; }, set _chimeHeard(v) { _chimeHeard = v; },
    get _courtArena() { return _courtArena; },
    get _deadMark() { return _deadMark; }, set _deadMark(v) { _deadMark = v; },
    get _deathWasOnline() { return _deathWasOnline; }, set _deathWasOnline(v) { _deathWasOnline = v; },
    get _duelFoe() { return _duelFoe; }, set _duelFoe(v) { _duelFoe = v; },
    get _duelSent() { return _duelSent; },
    get _duelWall() { return _duelWall; }, set _duelWall(v) { _duelWall = v; },
    get _foesFullAt() { return _foesFullAt; }, set _foesFullAt(v) { _foesFullAt = v; },
    get _foesRoom() { return _foesRoom; }, set _foesRoom(v) { _foesRoom = v; },
    get _foesSentAt() { return _foesSentAt; }, set _foesSentAt(v) { _foesSentAt = v; },
    get _gateFloor() { return _gateFloor; },
    get _gateInFor() { return _gateInFor; }, set _gateInFor(v) { _gateInFor = v; },
    get _hccDirty() { return _hccDirty; }, set _hccDirty(v) { _hccDirty = v; },
    get _lastFootstepKind() { return _lastFootstepKind; },
    get _letterPending() { return _letterPending; }, set _letterPending(v) { _letterPending = v; },
    get _mailFrameAt() { return _mailFrameAt; }, set _mailFrameAt(v) { _mailFrameAt = v; },
    get _musicLoc() { return _musicLoc; },
    get _noticeTown() { return _noticeTown; },
    get _onlineKey() { return _onlineKey; }, set _onlineKey(v) { _onlineKey = v; },
    get _onlineKeySince() { return _onlineKeySince; }, set _onlineKeySince(v) { _onlineKeySince = v; },
    get _onlineLast() { return _onlineLast; }, set _onlineLast(v) { _onlineLast = v; },
    get _onlineLastOn() { return _onlineLastOn; }, set _onlineLastOn(v) { _onlineLastOn = v; },
    get _onlineLookAt() { return _onlineLookAt; }, set _onlineLookAt(v) { _onlineLookAt = v; },
    get _onlineMovingUntil() { return _onlineMovingUntil; }, set _onlineMovingUntil(v) { _onlineMovingUntil = v; },
    get _ownFullAt() { return _ownFullAt; }, set _ownFullAt(v) { _ownFullAt = v; },
    get _ownSentAt() { return _ownSentAt; }, set _ownSentAt(v) { _ownSentAt = v; },
    get _partyComposedAt() { return _partyComposedAt; }, set _partyComposedAt(v) { _partyComposedAt = v; },
    get _peerCandleLights() { return _peerCandleLights; }, set _peerCandleLights(v) { _peerCandleLights = v; },
    get _peerHeights() { return _peerHeights; },
    get _peerLightPhase() { return _peerLightPhase; },
    get _pingHeard() { return _pingHeard; }, set _pingHeard(v) { _pingHeard = v; },
    get _pingRangAt() { return _pingRangAt; }, set _pingRangAt(v) { _pingRangAt = v; },
    get _profileAsk() { return _profileAsk; }, set _profileAsk(v) { _profileAsk = v; },
    get _profileSub() { return _profileSub; }, set _profileSub(v) { _profileSub = v; },
    get _profileView() { return _profileView; }, set _profileView(v) { _profileView = v; },
    get _realmArena() { return _realmArena; },
    get _realmArenaBridged() { return _realmArenaBridged; },
    get _realmArenaHeld() { return _realmArenaHeld; },
    get _relayKeepsCage() { return _relayKeepsCage; }, set _relayKeepsCage(v) { _relayKeepsCage = v; },
    get _relayKeepsRite() { return _relayKeepsRite; }, set _relayKeepsRite(v) { _relayKeepsRite = v; },
    get _respawning() { return _respawning; },
    get _rezOut() { return _rezOut; }, set _rezOut(v) { _rezOut = v; },
    get _rezSeen() { return _rezSeen; }, set _rezSeen(v) { _rezSeen = v; },
    get _sdFallen() { return _sdFallen; },
    get _seatLeft() { return _seatLeft; }, set _seatLeft(v) { _seatLeft = v; },
    get _seatOut() { return _seatOut; }, set _seatOut(v) { _seatOut = v; },
    get _seatSaid() { return _seatSaid; }, set _seatSaid(v) { _seatSaid = v; },
    get _serpentFight() { return _serpentFight; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _staffGlyphs() { return _staffGlyphs; },
    get _unionsAt() { return _unionsAt; },
    get _veilT() { return _veilT; }, set _veilT(v) { _veilT = v; },
    get _walkAwayAt() { return _walkAwayAt; }, set _walkAwayAt(v) { _walkAwayAt = v; },
    get _wdunInside() { return _wdunInside; },
    get _wildDeposits() { return _wildDeposits; },
    get _wildGhost() { return _wildGhost; },
    get _wildGhostEndAt() { return _wildGhostEndAt; },
    get _wodSprungChanged() { return _wodSprungChanged; }, set _wodSprungChanged(v) { _wodSprungChanged = v; },
    get accountVault() { return accountVault; }, set accountVault(v) { accountVault = v; },
    get arenaOnline() { return arenaOnline; },
    get arenaPvpLive() { return arenaPvpLive; },
    get auraPassOf() { return auraPassOf; },
    get cabinLink() { return cabinLink; },
    get caravanVisitLink() { return caravanVisitLink; },
    get chatLinks() { return chatLinks; },
    get chatLog() { return chatLog; },
    get chatPanel() { return chatPanel; },
    get companyTerritory() { return companyTerritory; },
    get duelClaims() { return duelClaims; },
    get duelMgr() { return duelMgr; },
    get duelPrompt() { return duelPrompt; }, set duelPrompt(v) { duelPrompt = v; },
    get duelRecords() { return duelRecords; },
    get effectVfx() { return effectVfx; },
    get egClient() { return egClient; },
    get egFrame() { return egFrame; },
    get familyRoom() { return familyRoom; },
    get familyStreet() { return familyStreet; },
    get farmBook() { return farmBook; },
    get garrisonBook() { return garrisonBook; },
    get gateCourt() { return gateCourt; },
    get gateFrame() { return gateFrame; },
    get gateLink() { return gateLink; },
    get gatherHost() { return gatherHost; },
    get mines() { return mines; },
    get guildBook() { return guildBook; }, set guildBook(v) { guildBook = v; },
    get ketch() { return ketch; },
    get legacyHost() { return legacyHost; },
    get mail() { return mail; }, set mail(v) { mail = v; },
    get modes() { return modes; },
    get nameLayer() { return nameLayer; },
    get nameSight() { return nameSight; },
    get naval() { return naval; },
    get nodeGlintPass() { return nodeGlintPass; },
    get ohAbyss() { return ohAbyss; },
    get online() { return online; },
    get onlineToScene() { return onlineToScene; }, set onlineToScene(v) { onlineToScene = v; },
    get pageWin() { return pageWin; }, set pageWin(v) { pageWin = v; },
    get partyFrame() { return partyFrame; },
    get partyLayerAt() { return partyLayerAt; },
    get partyNear() { return partyNear; },
    get partyPanel() { return partyPanel; },
    get partyPing() { return partyPing; },
    get partyRestFollowTick() { return partyRestFollowTick; },
    get partyTravel() { return partyTravel; },
    get peerBodies() { return peerBodies; },
    get peerConjured() { return peerConjured; },
    get peerFxPlayer() { return peerFxPlayer; },
    get peerHurtAt() { return peerHurtAt; },
    get peerMenuFor() { return peerMenuFor; }, set peerMenuFor(v) { peerMenuFor = v; },
    get peerMenuReader() { return peerMenuReader; },
    get peerRiders() { return peerRiders; },
    get peerWalkers() { return peerWalkers; },
    get playerSpawned() { return playerSpawned; },
    get postBox() { return postBox; }, set postBox(v) { postBox = v; },
    get profileWin() { return profileWin; }, set profileWin(v) { profileWin = v; },
    get questBridge() { return questBridge; },
    get remotePlayers() { return remotePlayers; },
    get renownQuestEnded() { return renownQuestEnded; }, set renownQuestEnded(v) { renownQuestEnded = v; },
    get renownSaid() { return renownSaid; }, set renownSaid(v) { renownSaid = v; },
    get renownXp() { return renownXp; }, set renownXp(v) { renownXp = v; },
    get repaintDuelProfile() { return repaintDuelProfile; },
    get ridePrompt() { return ridePrompt; }, set ridePrompt(v) { ridePrompt = v; },
    get rollKept() { return rollKept; }, set rollKept(v) { rollKept = v; },
    get royalSession() { return royalSession; },
    get sceneToOnline() { return sceneToOnline; }, set sceneToOnline(v) { sceneToOnline = v; },
    get seaVentures() { return seaVentures; },
    get seatLock() { return seatLock; },
    get serpentFrame() { return serpentFrame; },
    get siegeNpcs() { return siegeNpcs; },
    get siegeSession() { return siegeSession; },
    get social() { return social; }, set social(v) { social = v; },
    get socialMenu() { return socialMenu; }, set socialMenu(v) { socialMenu = v; },
    get socialPanel() { return socialPanel; }, set socialPanel(v) { socialPanel = v; },
    get staffCommands() { return staffCommands; },
    get staffDock() { return staffDock; },
    get staffFollow() { return staffFollow; },
    get staffTeleportClient() { return staffTeleportClient; },
    get staffView() { return staffView; },
    get takeGateSpoil() { return takeGateSpoil; },
    get tradeMgr() { return tradeMgr; },
    get travelView() { return travelView; },
    get wagonRiders() { return wagonRiders; },
    get wedMgr() { return wedMgr; },
    get wildArrowTargets() { return wildArrowTargets; },
    get wildAtWire() { return wildAtWire; },
    get wildDeathBegin() { return wildDeathBegin; },
    get wildFrame() { return wildFrame; },
    get wildGhostLeave() { return wildGhostLeave; },
    get wildNameMask() { return wildNameMask; },
    get withDuel() { return withDuel; },
  });
  const caravanVisitLink = createCaravanVisitLink({
    onGone: (why) => modes?.leaveCaravanVisit?.(why === 'shut' ? CARAVAN_VISIT_TEXT.closed(modes?.caravanVisit?.cabinOwner || 'Its owner') : CARAVAN_VISIT_TEXT.gone) ?? true,
    may: (w, visit) => caravanDoorOpen({ owner: visit.owner, entry: w.entry ?? 'private', guild: w.guild ?? null }),
    onLook: (look) => { modes?.repaintCaravanVisit?.(look); },
  });
  const cabinLink = createSailingCabinLink({
    frame: () => {
      const frame = exteriorFoes.emptyFoesFrame();
      csaWord(frame, true); frame.sa ??= { b: [] }; frame.sa.cabin = 1; frame.ab = null;
      return frame;
    },
    receive: (id, data) => {
      const at = performance.now();
      if (Object.hasOwn(data, 'sa')) csaPeers.applyOwner(id, data.sa, campToScene, at);
      if (Object.hasOwn(data, 'ab')) csaAboard.applyRider(id, data.ab, at);
    },
    sweep: (ids, now) => { csaPeers.sweepOwners(ids, now, FOES_STALE_MS); csaAboard.sweepRiders(ids, now, FOES_STALE_MS); },
  });
  const grants = createGrantHost({ session: () => online, climateAt: (x, y) => maps.getClimateIndex(x, y) });
  const onlineStart = () => {
    online = new OnlineSession({
      url: trustedServerParam(params.get('server'), getPref('onlineServer'), DEFAULT_SERVER) || getPref('onlineServer') || DEFAULT_SERVER,
      name: storedSession(appStorage())?.name || playerEntity.name || 'Traveller',
      look: composeLook(playerEntity),
      mintToken: identityMinter,
      wave: pageWave,
      wire2: true,
    });
    online.onArena = (w, room) => arenaOnline?.word(w, room);
    online.poseAboard = csaDeckWord;
    seatLock = createSeatLock({ onLost: () => seatLostNow() });
    if (online.url) seatLock.claim();
    online.onSuperseded = () => seatLostNow();
    online.onWorld = (shared) => { if (modes?.restorePlaceSharedWorld?.(shared)) console.info('[online] the room\'s memory restored'); };
    online.onHost = (id, mine) => { if (mine) { _worldPublishedAt = -Infinity; _foesFullAt = -Infinity; } else if (id && isWorldRoom(online.room)) seatClock.heard(performance.now()); modes?.setDungeonAuthority?.(!_entryHold.held && dungeonAuthority()); };
    online.onFoes = (id, data) => {
      if (isCellRoom(online.room)) {
        if ((modes?.mode ?? 'exterior') === 'exterior') exteriorFoes.applyFoes(id, data);
        else if (modes?.sailingCabin && data && (!data.k || online.inRoom(data.k))) {
          const at = performance.now();
          if (Object.hasOwn(data, 'sa')) csaPeers.applyOwner(id, data.sa, campToScene, at);
          if (Object.hasOwn(data, 'ab')) csaAboard.applyRider(id, data.ab, at);
        }
        return;
      }
      // The seat clock is stamped only when `applyDungeonFoes` accepts the frame in dungeon mode.
      if (modes?.applyDungeonFoes?.(id, data) && modes?.mode === 'dungeon') seatClock.heard(performance.now());
    };
    setSplashObserver((bloodIndex, pos, hit) => { peerFxPlayer.splashed(pos); if (hit?.fromPlayer) noteMyBlow(pos, bloodIndex, hit, (q) => sceneToOnline(q)); });
    setOneShotObserver((clip, volume) => { if (isHurtClip(clip, volume, PLAYER_HIT_VOLUME)) noteMyHurt(peerFxHurtShare()); });
    online.onHit = (id, data) => { if (isCellRoom(online.room) && data?.nv) { naval?.applyPeerHit(id, data); return; } if (isCellRoom(online.room)) exteriorFoes.applyHit(id, data); else if (data?.own === 1) modes?.applyOwnHit?.(id, data); else modes?.applyDungeonHit?.(id, data); };
    online.onOwnFoes = (id, data) => { modes?.applyOwnFoes?.(id, data); };
    exteriorFoes.setNet({
      room: () => online?.room ?? null,
      inRoom: (k) => online?.inRoom?.(k) ?? false,
      selfId: () => online?.id ?? null,
      peers: peersNear,
      grants,
      now: () => performance.now(),
      staleMs: FOES_STALE_MS,
      onPeerHit: (hit, fate) => hitSend(hit, fate),
      spellOnFoe: (f, spell, level, sinks, from) => { magic.applySpellToFoe(spell, level, f, { entity: { level } }, { peerCaster: from }, sinks); },
      watch: { list: () => cityGuards.guards, hurt: (g, dmg, at, dir, wc = null, kind = 'melee') => cityGuards.hurtGuard(g, dmg, at, dir, { fromPlayer: false, peer: true, wc, kind }) },
      toWire: (feet) => { const wc = state.worldCoords(feet); return [wc.x, feet[1] - state.compensation[1], wc.z]; },
      toScene: (p) => { const l = state.localFromWorld(p[0], p[2]); return [l[0], p[1] + state.compensation[1], l[1]]; },
    });
    exteriorFoes.setOnSites((from, sites) => wodPeerSites(from, sites), wodSprungList);
    exteriorFoes.setOnCamps((from, c, at) => camps.applyOwner(from, c, campToScene, at));
    exteriorFoes.setOnHcc((from, hv, at) => hcc.applyOwner(from, hv, campToScene, at), () => hcc.clearPeers());
    exteriorFoes.setOnRide((from, wr) => wagonRiders?.hear(from, wr));
    exteriorFoes.setPuppetSeatDraw((f) => (hccOn() && (f.companion != null || f.shipmate) ? hcc.puppetSeatDrawn(f.puppet, f.ai?.feet, f._pup?.wire ?? null) : null));
    exteriorFoes.setOnBands((from, bd) => bandHear(from, bd));
    exteriorFoes.setOnSeaRaiders((from, sr) => seaRaidHear(from, sr));
    exteriorFoes.setOnCsa((from, sa, at) => csaPeers.applyOwner(from, sa, campToScene, at), () => csaPeers.clearPeers());
    exteriorFoes.setOnCsaAboard((from, ab, at) => csaAboard.applyRider(from, ab, at), () => csaAboard.clearRiders());
    exteriorFoes.setOnNaval((from, nv) => naval?.applyWord(from, nv, campToScene), () => naval?.clearPeers());
    exteriorFoes.setOnRaids((from, rk, at, ro) => raidPeerWord(from, rk, at, ro));
    exteriorFoes.setQuestShare(partyOnlyQuestShare(questShareSeam));
    exteriorFoes.setOnEgArch((from, r) => { const p = online?.peers?.get(from); egClient?.archHeard(from, r, p?.shown ? onlineToScene(p.shown) : null); });
    exteriorFoes.setOnPortals((from, r) => { const p = online?.peers?.get(from); portalGates.applyOwner(from, r, p?.shown ? onlineToScene(p.shown) : null); });
    exteriorFoes.setOnDuel((from, r, at) => { const rec = r === null ? null : validRingRecord(r); if (rec) _duelRings.set(from, { rec, at }); else _duelRings.delete(from); }, () => _duelRings.clear());
    online.onPark = (room, e) => { wagonWarden?.keptWord(room, e); hcc.applyKept(room, e, campToScene, performance.now()); };
    online.onParkYeet = (room, y) => wagonWarden?.onParkYeet(room, y);
    online.onCaravan = (room, doc) => modes?.applyCaravanDecor?.(room, doc);
    online.onParks = (room, list) => hcc.replaceKept(room, list, campToScene, performance.now());
    online.onTrade = (id, data) => { tradeMgr.onFrame(id, data); };
    online.onPeerDeath = (peer, pose, room, how) => {
      remotePlayers?.peerDeath({ ...peer, acct: social?.accountOfPeer?.(peer.id) ?? null }, pose, room, how);
    };
    online.onCast = (id, d) => {
      const mate = !!social?.isPartyPeer(id);
      if (!mate && !getPref('acceptStrangerSpells')) return;
      if (playerEntity.health <= 0 || modes?.deathUp?.()) return;
      if (duelMgr.fighting && id === duelMgr.opponent) return;
      if (!mate && !(peersNear() ?? []).some((p) => p.id === id)) return;
      const spell = allyCastSpell(d?.spell, { stranger: !mate });
      if (!spell) return;
      if (!takeFeastGift(playerEntity, spell, d.level, mate)) return;
      const t = performance.now();
      const loud = mate || !(t - (_strangerCastSaid.get(id) ?? -Infinity) < STRANGER_CAST_SAY_MS);
      if (loud && !mate) _strangerCastSaid.set(id, t);
      const who = peerName(id) ?? (mate ? 'A party member' : 'Another player');
      const targetLine = allyCastTargetLine(who, spell.name);
      if (loud && (!mate || _mateGiftGate(targetLine))) townTalk.say(targetLine);
      const before = playerEntity.health;
      magic.applySpellToPlayer(spell, d.level, null, { allyCast: true, strangerCast: !mate }); egClient?.menderGrace?.(id, playerEntity.health - before);
      const healed = Math.max(0, Math.trunc(playerEntity.health - before));
      if (healed > 0 && loud) townTalk.say(`You are healed ${healed} points.`);
      if (healed > 0) gateCourt?.healedBy?.(id, healed);
      if (healed > 0) egClient?.healedBy?.(id, healed);
      surfacePlayer();
    };
    online.onCard = (id, d, sub = null) => {
      if (d?.ask) {
        if (!cardAnswers.pass(id, performance.now())) return;
        const card = composeCard(playerEntity);
        if (card) online.sendCard({ to: id, card });
        return;
      }
      if (!d?.card || _profileAsk?.peerId !== id) return;
      _profileAsk = null;
      _profileSub = sub;
      const p = online.peers.get(id) ?? null;
      profileWin?.update(id, withDuel(id, profileView({ name: peerName(id), peer: p, look: p?.look ?? null, card: d.card, state: 'answered' })));
    };
    online.onDuel = (id, d, sub = null) => { duelMgr.onFrame(id, d, sub); };
    online.onDuelRef = (g, room) => { if (g.k === 'bout') _duelRoom = room ?? null; duelMgr.onRef(g); };
    online.onWild = (id, d, sub = null) => { wildFight.onFrame(id, d, sub); };
    online.onWildRef = (g, room) => wildRefIn(g, room);
    // `setRooms` runs first because it drops piles of rooms that are not held, and the arriving word's room must
    // already be held.
    online.onWildRoom = (w, room) => {
      if (!online.heldRooms().includes(room)) return;
      wildRemains.setRooms(online.heldRooms());
      wildRemains.onWord(w, room);
      if (w?.k === 'gone') { remainsGone(w.r); forgetMine(w.r); }
    };
    online.onWed = (id, d, sub = null, sc = null) => { wedMgr.onFrame(id, d, sub, sc); };
    online.onGate = (g) => { if (g?.k === 'bd') bossCountFell(modes?.gateArenaDay?.() != null); else gateLink?.word(g); };
    online.onSdHall = (w) => sdHallHeard(w);
    online.onSdFight = (w) => sdFightHeard(w);
    online.onSdReceipt = (r, room) => { sdClaims?.add(r); sdSpoilsReceipt(r, room); };
    online.onEg = (w, room) => egClient?.word(w, room);
    online.onKetch = (w) => ketch?.word(w);
    online.onMine = (w) => modes?.mineHeard?.(w);
    online.onSerpent = (w) => { if (w?.k === 'bd') serpentHost?.wrecked?.(w); else serpentLink?.word(w); };
    online.onRaid = (f, room) => raidRelayWord(f, room);
    online.onRite = (w) => riteHost?.onBroken(w);
    online.onStar = (w) => starfall?.onStar(w);
    online.onGrant = (g) => grants.answer(g);
    online.onWatch = (r) => { seatBook?.keepWatch(r); motherlodeBook?.watch(r); townEcon.keepWatch(r); };
    if (seatBook) {
      const siegeMoveTo = (p) => { const q = onlineToScene(p); player.pos[0] = q[0]; player.pos[2] = q[2]; if (Number.isFinite(q[1])) player.pos[1] = Math.max(player.pos[1], q[1]); player._airVelX = 0; player._airVelZ = 0; };
      siegeClaims = createSiegeClaims({ claim: (r) => seatBook.claimSiege(r), me: () => _seatDoor?.me() ?? null, storage: appStorage(), nowMs: battleNowMs, onClaimed: (a, r) => siegeSession?.claimed(a, r) });
      siegeHud = createSiegeHud(document, { onClaim: () => siegeClaims.offer({ force: true }), onLeave: () => leaveBattle() });
      siegeSession = createSiegeSession({ online, pass: (seat, field) => seatBook.siegePass(seat, field), claims: siegeClaims, hud: siegeHud, movePlayer: siegeMoveTo, say: (t) => { if (t) townTalk.say(t); }, relayOk: () => online.siegeOk,
        nowMs: battleNowMs, here: (seat) => atSeat(seat) });
      siegeNpcs = createSiegeNpcs({ renderer, getTexture, uploadRecordFrame, audio, cam: () => cam.pos,
        toScene: (x, z) => { const q = onlineToScene({ x, y: 0, z }); const y = heightAt(q[0], q[2]); return [q[0], Number.isFinite(y) ? y : player.feetAt()[1], q[2]]; } });
      royalClaims = createRoyalClaims({ claim: (r) => seatBook.claimRoyal(r), me: () => _seatDoor?.me() ?? null, storage: appStorage(), nowMs: battleNowMs });
      royalSession = createRoyalSession({ online, pass: (seat, field, watch) => seatBook.royalPass(seat, field, watch), claims: royalClaims, hud: siegeHud, movePlayer: siegeMoveTo,
        say: (t) => { if (t) townTalk.say(t); }, relayOk: () => online.royalOk, name: (id) => peerName(id) ?? '', nowMs: battleNowMs, here: (seat) => atSeat(seat) });
      online.onSiege = (g, room) => { siegeSession?.onSiege(g, room); royalSession?.onSiege(g, room); };
      siegeClaims.offer();
      royalClaims.offer();
      siegeHerald = createSiegeHerald({
        seats: () => (seatBook.open === true ? seatBook.data?.seats ?? null : null),
        fightOf: (key) => seatBook.standings(key).then((r) => r?.data?.fight ?? null),
        nameOf: (key) => seatAtMapId(townSeats, key)?.name ?? null,
        say: (text, at) => (redChat ? redChat({ text, at }) : false),
        nowMs: battleNowMs,
      });
      seatBook.read();
    }
    online.onPage = (id, d) => {
      if (!socialMenu || !pageWin || !d?.page) return;
      if (!pageOffers.offer(id, d.page, peerName(id))) return;
      tradeSay(pageOfferText(peerName(id), pageReadHow()));
    };
    online.onAct = (id, data) => { modes?.applyPlaceActions?.(id, data); };
    const onlineArrival = () => { alignEntityClocks(playerEntity, worldMinutes()); rollClimateWeathersForDay(worldMinutes()); refreshSeason(skyMinutes()); };
    onlineArrival(); empireJoin({ entity: playerEntity, nowMinutes: ownMinutes(), say: (l, d) => townTalk.say(l, d) });
    alignSurvival(playerEntity, Math.floor(ownMinutes()), Math.floor(ownMinutes()));
    online.onClock = (offsetMs) => { const was = _sharedOffsetMs; _sharedOffsetMs = offsetMs; _sharedClockHeard = true; if (Math.abs(offsetMs - was) > 1000) onlineArrival(); hearSharedClock(); };
    online.onOverworld = (msg) => (msg?.k === 'gr' ? searchPartyHeard(msg) : overworldLedgerHeard(msg));
    remotePlayers = new RemotePlayers({ renderer, deps: { fetchBytes, palette, getTexture, uploadRecordFrame, audio } });
    const enhanced = isEnhanced();
    peerBodies = new PeerBodies({ renderer, enabled: () => enhanced && morrowindDataCount() > 0, generation: morrowindDataGeneration, collider: () => collider, gate: BODY_BUILD_GATE, horses: () => horseRigFor(renderer), buildOpts: playerBuildOpts });
    const eotbArt = createEotbArt({ renderer });
    peerRiders = createPeerRiders({ renderer, art: eotbArt });
    peerWalkers = createPeerWalkers({ renderer, art: eotbArt, enabled: () => getPref('peerClassSprites') !== false });
    if (nameLayerWanted()) nameLayer = createNameLayer({});
    nameLayer?.setArmsOf(seatArmsOf);
    nameSight = createSightCache();
    if (typeof document !== 'undefined') chatStart();
    globalThis.addEventListener?.('pagehide', () => handOverSiteFoes());
    globalThis.addEventListener?.('pagehide', () => {
      try { worldPublish(performance.now(), true); }
      catch (e) { console.error('[online] the farewell memory could not be collected - leaving anyway:', e); }
      cabinLink.close();
      online?.leave();
      for (const link of chatLinks?.values() ?? []) link.leave();
      peerBodies?.destroy();
      remotePlayers?.destroy();
      peerRiders?.destroy();
      peerWalkers?.destroy();
    });
    globalThis.addEventListener?.('pagehide', () => caravanVisitLink.close());
  };
  let tavernBridge = null;
  const chatStart = () => {
    if (!online.url) return;
    chatLog = new ChatLog();
    tavernBridge = realmSession ? discordTavern(chatLog, realmIoNow, realmSession.id, () => !seatOut()) : null;
    chatLinks = new Map();
    redChat = (line) => { if (!chatLog) return false; chatLog.pushAll({ text: line.text, at: line.at, red: true }); return true; };
    chatLog.push(chatLog.active, { text: CHAT_GREETING_TEXT, system: true }, { quiet: true });
    staffHost = createStaffFreezeHost(chatLog, socialLink, online, staffHost);
    const mutedOnce = mutedNotices();
    const onMuted = ({ until }) => {
      if (!mutedOnce(until, Date.now())) return;
      chatLog.push(chatLog.active, { text: mutedText(until, Math.floor(Date.now() / 1000)), system: true });
    };
    online.onMuted = onMuted;
    online.onBard = (m) => bardStage.heard(m);
    online.onChat = (line) => { if (localLineHeard(line, peersNear(), player.feetAt(), sayRangeOf(line))) { chatLog.push('local', voicedLine(line)); if (line.me) touchFx?.line(line.id, line.text, peerIdByName, performance.now(), { name: line.name, mine: !!line.mine, myName: online.name }); } };
    online.onRoll = (line) => { if (localLineHeard(line, peersNear(), player.feetAt())) chatLog.push('local', line); };
    online.onIliac = (f) => modes?.iliacOnlineFrame?.(f);
    online.onGambit = (f) => modes?.gambitOnlineFrame?.(f);
    online.onHoldem = (f) => modes?.cardOnlineFrame?.({ ...f, at: performance.now() });
    for (const tab of chatLog.tabs) {
      if (!tab.link) continue;
      const link = new OnlineSession({ url: online.url, name: online.name, look: online.look, id: online.id, secret: online.secret, presence: false, wave: pageWave, wire2: true });
      link.onChat = (line) => (tab.room === SOCIAL_ROOM && line.ch === 'whisper' && whispers.heard(line)) || (tab.room === SOCIAL_ROOM && (line.ch === 'party' || line.ch === 'guild') && receiveWaypointLine(line)) || chatLog.push(tab.room === SOCIAL_ROOM && (line.ch === 'party' || line.ch === 'guild') ? line.ch : tab.id, line);
      link.onRoll = (line) => chatLog.push(tab.room === SOCIAL_ROOM && (line.ch === 'party' || line.ch === 'guild') ? line.ch : tab.id, line);
      link.onRed = (line) => chatLog.pushAll({ text: line.text, at: line.at, red: true });
      link.onMuted = onMuted;
      link.onRelay = onRelayVersion;
      link.onGuildGone = guildGone;
      if (tab.room) link.join(channelLinkRoom(tab.room));
      chatLinks.set(tab.id, link);
      staffHost.wire(link);
      if (tab.room === SOCIAL_ROOM) {
        relayCfgLink = link;
        link.onRelayCfg = (m) => chatLog.push(relayCfgTab ?? tab.id, { text: m.error ? `Relay: ${m.error}.` : `Relay: ${m.k} is now ${m.v === '' ? 'unset' : m.v}.`, system: true });
        link.onFound = (f) => chatLog.push(findTab ?? tab.id, { text: foundText(f), system: true });
        staffTeleportClient?.cancel();
        const client = createStaffTeleportClient({ send: (m) => link.sendStaffTeleport(m), capture: staffDestination });
        staffTeleportClient = client;
        link.onStaffTeleport = (m) => client.receive(m);
        link.onStaffMessage = createStaffMessages(chatLog).heard;
      }
      if (tab.room === SOCIAL_ROOM) link.onGate = (g) => gateLink?.word(g);
      if (tab.room === SOCIAL_ROOM) link.onEg = (w, room) => egClient?.word(w, room);
      if (tab.room === SOCIAL_ROOM) link.onSerpent = (w) => serpentLink?.word(w);
      if (tab.room === SOCIAL_ROOM) { link.onRite = (w) => riteHost?.onBroken(w); link.onStar = (w) => starfall?.onStar(w); }
      if (tab.room === SOCIAL_ROOM) link.onSd = (w) => sdHost?.heard(w);
      if (tab.room === SOCIAL_ROOM) link.onKetch = (w) => ketch?.word(w);
      if (tab.room === SOCIAL_ROOM) link.onSdReceipt = (r, room) => { sdClaims?.add(r); sdSpoilsReceipt(r, room); };
      if (tab.room === SOCIAL_ROOM) link.onRaid = (f, room) => (f.k === 'tw' ? offerRaidTowns(link, f.h) : raidRelayWord(f, room));
      if (tab.id === 'region') {
        link.onTraveller = (f) => { travellerBook.put(f, Date.now()); regionChase.hear(f); };
        link.onTravellerRoom = (list) => { travellerBook.reset(list, Date.now()); travellerSent.last = null; travellerSent.at = 0; regionChase.room(list); };
        link.onTravellerLeft = (id) => { travellerBook.drop(id); regionChase.hear({ id, p: null }); };
      }
      link.mintToken = identityMinter;
      link.onDm = (line) => { chatLog.pushAll({ text: line.text, at: line.at, dm: true }); dmBanner.show(line.text, line.c ?? DM_DEFAULT); };
      // Set after `join`: the hello frame reads `acct`, `asecret`, and `claim` when it is built after the socket
      // opens.
      if (tab.room === SOCIAL_ROOM) { link.acct = accountId(); link.asecret = accountSecret(); }
      if (tab.room === SOCIAL_ROOM) link.claim = true;
      link.onSuperseded = () => seatLostNow();
      if (tab.room === SOCIAL_ROOM) link.onEvent = (ev, o) => { dread.set(ev, o); sunbaby.set(ev, o); };
      if (tab.room === SOCIAL_ROOM) link.onHome = (words) => { onlineHomes?.hearHome(words); };
      if (tab.room === SOCIAL_ROOM) link.onRestart = (ms) => hearRestart(ms, (text) => chatLog?.pushAll({ text, red: true }));
    }
    online.onRelay = onRelayVersion;
    online.onGuildGone = guildGone;
    void chatSafety.start();
    noteFirstUse('online');
    chatPanel = createChatPanel({
      log: chatLog,
      onSend: (tabId, text, opts = {}) => {
        if (tavernBridge?.link(text, tabId)) return true;
        { const at = pauseCommandOf(text); if (at) {
          if (!(at === 'season' ? timersSource() : postSource())) { chatLog.push(tabId, { text: pauseCommandRefusal(at), system: true }); return true; }
          if (!modes?.openPauseAt?.(at)) hudCtx.togglePause({ at });
          return true;
        } }
        if (cromwark.command(text, (line) => chatLog.push(tabId, { text: line, system: true }))) return true;
        if (staffCommands?.command(text, (line) => chatLog.push(tabId, { text: line, system: true }))) return true;
        if (staffHost?.claims(tabId)) return staffHost.send(tabId, text);
        { const arg = breachCommandOf(text); if (arg != null) { if (!egClient) chatLog.push(tabId, { text: 'Connect and sign in to use Elite Breaches.', system: true }); else egClient.command(arg); return true; } }
        if (/^\/unstuck(\s+cancel)?$/i.test(text.trim())) {
          const say = (t) => chatLog.push(tabId, { text: t, system: true });
          if (/cancel/i.test(text) || _unstuckWait) { if (_unstuckWait) { unstuckCancel('You stay where you are.'); } else say('Nothing to cancel.'); return true; }
          const madeUnstuck = madeRuleHere('unstuck');
          if (madeUnstuck === 'wayHome') { if (sdWayHome()) say('You find your way back outside.'); return true; }
          if (madeUnstuck === 'refused') { say(madeSaysHere('unstuck')); return true; }
          const reach = wildHere() && cromwarkPeace(wildZoneKind());
          const inZone = wildHere() && !(TEST_GODMODE && staffPowers().god);
          const _godU = TEST_GODMODE && staffPowers().god;
          if (inZone && !reach && (modes?.mode ?? 'exterior') === 'exterior') { say(zoneWord('unstuckOut')); return true; }
          const cool = reach ? CROMWARK_UNSTUCK_COOLDOWN_MS : inZone ? UNSTUCK_COOLDOWN_ZONE_MS : UNSTUCK_COOLDOWN_MS;
          const wait = cool - (Date.now() - _unstuckAt);
          if (!_godU && _unstuckAt && wait > 0) { say(`/unstuck can be used again in ${Math.ceil(wait / 60000)} minute${Math.ceil(wait / 60000) === 1 ? '' : 's'}.`); return true; }
          if (!_godU && !reach && wildStrangerWithin(UNSTUCK_ENEMY_M)) { say(`You cannot use /unstuck with another player within ${UNSTUCK_ENEMY_M} m in the open PvP zone.`); return true; }
          if (inZone) { unstuckBegin(say, reach ? CROMWARK_UNSTUCK_WAIT_MS : UNSTUCK_WAIT_MS); return true; }
          const moved = unstuckNow();
          if (moved) _unstuckAt = Date.now();
          say(moved ? 'You find your way free.' : 'There is nowhere to send you from out here.');
          return true;
        }
        const staffCmd = isStaffT(staffGlyphs()) ? parseStaffCommand(text.replace(/^\/godmode\b/i, '/god'), staffPowers()) : null;
        if (staffCmd) { runStaffCommand(tabId, staffCmd); return 'error' in staffCmd ? false : true; }
        const dm = /^\/dm\s+([\s\S]+)$/i.exec(text.trim());
        if (dm) { const d = dmLineOf(dm[1]); return d.text ? chatLinks.get('world')?.sendDm(d.text, d.colour) ?? false : false; }
        // The relay ignores `say` frames unless the sender's signed glyphs include `dev`, so this side sends
        // without a permission check.
        const red = /^\/red\s+([\s\S]+)$/i.exec(text.trim());
        if (red) return chatLinks.get('world')?.sendRed(red[1]) ?? false;
        const staged = parseEventCommand(text);
        if (staged) {
          const say = (line) => { chatLog.push(tabId, { text: line, system: true }); return true; };
          if ('error' in staged) return say(staged.error);
          const hub = chatLinks.get('world');
          if (!hub?.eventOk) return say('The server cannot stage live events yet.');
          if (staged.kind && !relayKnowsLiveEvent(hub.eventV, staged.kind)) return say('The server cannot stage that event yet.');
          return hub.sendStage(staged.kind);
        }
        if (isBattleLeaveCommand(text)) {
          if (!leaveBattle()) chatLog.push(tabId, { text: BATTLE_NONE_TEXT, system: true });
          return true;
        }
        const seatCmd = parseSeatCommand(text);
        if (seatCmd) {
          const say = (line) => chatLog.push(tabId, { text: line, system: true });
          if ('error' in seatCmd) { say(seatCmd.error); return true; }
          if (!seatBook) { say(accountRefusalText('seats-closed')); return true; }
          seatBook.strike(seatCmd.key).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const hallCmd = parseHallCommand(text); if (townEcon.command(text, (line) => chatLog.push(tabId, { text: line, system: true }))) return true;
        if (hallCmd) {
          const say = (line) => chatLog.push(tabId, { text: line, system: true });
          if ('error' in hallCmd) { say(hallCmd.error); return true; }
          if (!hallDoor) { say(accountRefusalText('chapters-closed')); return true; }
          if (hallCmd.op === 'strike') {
            hallDoor.strike(hallCmd.key).then((r) => say(r?.ok ? `Town ${hallCmd.key}'s guild halls are struck (${r.data?.reports ?? 0} reports).` : accountRefusalText(r?.error)),
              () => say(accountRefusalText('server')));
          } else {
            const px = playerTravelPixel();
            const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
            hallDoor.halls(region).then((r) => {
              if (!r?.ok) { say(accountRefusalText(r?.error)); return; }
              for (const line of hallAuditLines(r.data, (f) => hallPosterName(f) ?? String(f))) say(line);
            }, () => say(accountRefusalText('server')));
          }
          return true;
        }
        const siegeCmd = parseSiegeCommand(text);
        if (siegeCmd) {
          const say = (line) => chatLog.push(tabId, { text: line, system: true });
          if ('error' in siegeCmd) { say(siegeCmd.error); return true; }
          if (!seatBook) { say(accountRefusalText('seats-closed')); return true; }
          seatBook.voidSiege(siegeCmd.key).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const noteCmd = parseNoteCommand(text);
        if (noteCmd) {
          const say = (line) => chatLog.push(tabId, { text: line, system: true });
          if ('error' in noteCmd) { say(noteCmd.error); return true; }
          if (!noticeBook) { say(accountRefusalText('board-closed')); return true; }
          noticeBook.modRemoveAnywhere(noteCmd.id).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const mod = parseModCommand(text);
        if (mod) {
          const say = (line) => chatLog.push(tabId, { text: line, system: true });
          if ('error' in mod) { say(mod.error); return true; }
          const links = [...(chatLinks?.values?.() ?? []), online].filter(Boolean);
          const peers = new Map();
          for (const l of links) for (const [id, p] of l.peers ?? []) if (!peers.has(id) || (!peers.get(id).sub && p.sub)) peers.set(id, p);
          const mute = (sub, minutes) => {
            const session = storedSession(appStorage());
            if (!session) return Promise.resolve({ ok: false, error: 'auth' });
            return muteAccount({ fetch: (u, i) => globalThis.fetch(u, i), base: serviceBase(appStorage()), secret: session.secret }, sub, minutes);
          };
          runModCommand(mod, { session: { peers }, links, mute, refusal: accountRefusalText })
            .then(say, () => say(accountRefusalText('server')));
          return true;
        }
        { const w = whispers.onSend(tabId, text); if (w !== undefined) return w; }
        { const safe = chatSafety.onSend(tabId, text); if (safe != null) return safe; }
        if (/^\/mentor$/i.test(text.trim())) {
          chatLog.push(tabId, { text: mentorStatusText(playerEntity), system: true });
          return true;
        }
        if (/^\/ready$/i.test(text.trim())) {
          if (!social?.party) { chatLog.push(tabId, { text: NO_PARTY_TEXT, system: true }); return true; } if (sharedClockOn()) { chatLog.push(tabId, { text: REST_ACT_TEXT.noVote, system: true }); return true; }
          if (!restTogether()) { chatLog.push(tabId, { text: restAloneText(restsWithParty()), system: true }); return true; }
          if (!_partyRestReady && !social.leads() && !partyRoundActive()) { chatLog.push(tabId, { text: 'Only the leader can start a resting vote.', system: true }); return true; }
          _partyRestReady = !_partyRestReady;
          _partyRestReadyAt = social.now();
          chatLog.push(tabId, { text: _partyRestReady ? 'You are ready to rest.' : 'You are no longer marked ready.', system: true });
          return true;
        }
        const trip = /^\/(leader|travel)$/i.exec(text.trim());
        if (trip) { const line = partyTravel ? partyTravel.command(trip[1].toLowerCase()) : NO_PARTY_TEXT; if (line) chatLog.push(tabId, { text: line, system: true }); return true; }
        const cmd = parseChatLine(expandShortcodes(text));
        const note = (line) => chatLog.push(tabId, { text: line, system: true });
        if (cmd.kind === 'help') { for (const line of helpLines()) note(line); return 'read'; }
        if (cmd.kind === 'emotes') { for (const line of EMOTE_LINES) note(line); return 'read'; }
        if (cmd.kind === 'lang') {
          if (!cmd.code) { for (const line of LANG_LINES) note(line); return 'read'; }
          if (cmd.code === 'off') { setPref('chatLang', ''); note('Language channel left.'); return 'read'; }
          if (!chatLangRoom(cmd.code)) { note(unknownLangText(cmd.code)); return false; }
          setPref('chatLang', cmd.code);
          chatLangFrame();
          chatLog.select('lang');
          if (!chatLog.tab('lang').room) chatLog.push('lang', { text: langOld() ? LANG_OLD_RELAY_TEXT : langJoinedText(CHAT_LANGS[cmd.code]), system: true });
          return 'read';
        }
        if (cmd.kind === 'join' || cmd.kind === 'leave') {
          if (!cmd.chan) { note(badJoinText(cmd.kind)); return false; }
          const on = cmd.kind === 'join';
          if (optJoined(cmd.chan) === on) { note(on ? alreadyJoinedText(cmd.chan) : notJoinedText(cmd.chan)); return 'read'; }
          optSet(cmd.chan, on);
          return 'read';
        }
        if (cmd.kind === 'channel' && Object.hasOwn(OPT_CHANNELS, cmd.tab) && !optJoined(cmd.tab)) {
          optSet(cmd.tab, true, { say: true });
          return false;
        }
        if (cmd.kind === 'rp') return chatSend(tabId, cmd.text, tabId, opts);
        if (cmd.kind === 'find') { findTab = tabId; const hub = chatLinks?.get('world'); if (!hub?.sendFind(cmd.q)) note(hub?.welcomed && !hub.findOk ? FIND_RELAY_TEXT : FIND_OFFLINE_TEXT); return 'read'; }
        if (cmd.kind === 'me') return chatSend(tabId, cmd.text, tabId, { ...opts, me: true });
        if (cmd.kind === 'emote') return chatSend('local', cmd.text, tabId, { ...opts, me: true });
        if (cmd.kind === 'unknown') { note(unknownCommandText(cmd.name)); return false; }
        if (cmd.kind === 'empty') { note(emptyCommandText(cmd.name)); return false; }
        if (cmd.kind === 'host') { note(hostMisuseText(cmd.name)); return false; }
        if (cmd.kind === 'badroll') { note(badRollText(cmd.name)); return false; }
        if (cmd.kind === 'roll') return chatRoll(tabId, cmd.spec);
        if (cmd.kind === 'channel') return chatSend(cmd.tab, cmd.wrap === 'ooc' ? oocText(cmd.text) : cmd.text, tabId, { ...opts, vol: cmd.vol });
        return chatSend(tabId, cmd.text, tabId, opts);
      },
      roster: () => chatRosterOf(chatLog?.active),
      canOpen: () => {
        const paused = gamePaused();
        const covered = townTalk.hudCovered || (modes?.hudCovered ?? false);
        return !paused && !covered;
      },
      onOpen: () => surfaceOpen('chat'),
      onClose: () => surfaceClose('chat'),
      above: () => !!(socialPanel?.isOpen?.() || socialMenu?.isOpen?.() || profileWin?.isOpen?.() || pageWin?.isOpen?.()),
      // `social` and `socialPanel` stay null until `socialStart()` runs below, so these closures read them when
      // called.
      social: { onToggle: () => socialPanel?.toggle(), pending: () => social?.pendingCount() ?? 0 },
      nameColor: (id) => social?.cssColorOf(id) ?? null,
      rowActions: (peerId) => [...socialRowActions(peerId), ...chatSafety.rosterActions(peerId)],
      lineActions: (line) => chatSafety.lineActions(line),
      voice: chatSafety.voice,
      bagItems: () => playerEntity.items ?? [],
      badgeOf: (id) => chatSessionOf(chatLog?.active)?.badgeOf?.(id) ?? null,
      channels: { list: () => Object.entries(OPT_CHANNELS).map(([id, c]) => ({ id, name: c.name, hint: chatLog?.tab(id)?.hint ?? '', joined: optJoined(id) })), set: (id, on) => optSet(id, on) },
    });
    socialStart();
  };
  const tradePack = checkpointedTradePack(createTradePack(playerEntity, { stampIds: stampItemIds }), () => onlineCheckpoint());
  let tradeWin = null;
  const tradeMgr = createTradeManager({
    pack: tradePack,
    send: (d) => online?.sendTrade(d) === true,
    now: () => performance.now(),
    say: tradeSay,
    peerName: (id) => peerName(id),
    selfId: () => online?.id ?? '',
    near: tradeNear,
    escrow: realmSession ? realmTradeEscrow({ session: realmSession, checkpoint: () => onlineCheckpoint(), heldSaid: () => tradeHeldNotice(null, realmSession.tradeHeld, realmSession.tradeHeldWhy) }) : null,
    open: (session) => {
      tradeWin = createPlayerTradeWindow(session, { items: () => (playerEntity.items ??= []), entity: playerEntity, gold: () => tradePack.gold(),
        rows: (id, pick) => townTalk.lines(id, pick) });
      if (tradeWin) townTalk.pushOverlay(tradeWin); else session.cancel();
    },
  });
  tradeMgr.onChange = () => tradeWin?.repaint?.();

  function duelEnemyNear() { return !!duelMgr?.live || arenaBouts.holds(); }
  const duelAccount = accountDuels({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const wildAccount = accountWild({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const _duelSent = new Map();
  let _duelFoe = null;
  let _duelWall = null;
  let _duelRoom = null;
  const duelMgr = createDuelManager({
    send: (d) => online?.sendDuel(d, { room: duelMgr?.duel && _duelRoom ? _duelRoom : null }) === true,
    now: () => performance.now(),
    say: tradeSay,
    peerName: (id) => peerName(id),
    selfId: () => online?.id ?? '',
    near: duelNear,
    can: duelCan,
    ringFor: (peerId) => { const b = duelBody(peerId); const c = b ? ringCentre(player.feetAt(), b.feet) : null; return c ? campToWire(c) : null; },
    reaches: (peerId) => online?.reachesPeer(peerId) === true,
    myPos: () => ((modes?.mode ?? 'exterior') === 'exterior' ? campToWire(player.feetAt()) : null),
    peerPos: duelWorldOf,
    onPrompt: () => duelPrompt?.render(),
    onStart: (d) => {
      profileWin?.hide();
      _duelWall = { c: d.c, s: d.s, alpha: 0, live: true };
      _duelFoe = { entity: { name: peerName(d.peer) ?? 'Your opponent', health: 1, maxHealth: 1 }, dead: false, duel: true };
      duelHudSay(d);
      _duelSent.clear();
      audio.playOneShot(SOUND.Parry6, 1);
    },
    onHp: (g) => duelHpIn(g),
    onBout: (d) => duelHudSay(d),
    onEnd: (duel, end) => duelEnded(duel, end),
    onReceipt: (rc) => { if (duelClaims.keep(rc)) duelClaims.offer({ force: true }); },
  });
  duelMgr.onChange = () => { duelPrompt?.render(); repaintDuelProfile(); };

  const wedMgr = createWedManager({
    send: (d) => online?.sendWed(d) === true,
    now: () => performance.now(),
    say: tradeSay,
    peerName: (id) => peerName(id),
    selfId: () => online?.id ?? '',
    can: wedCan,
    peerCan: (id) => !!online?.peers.get(id)?.house,
    half: (sid, partner, partnerChar, opts) => (realmSession && !realmSession.lost ? realmSession.wed(sid, partner, partnerChar, opts) : Promise.resolve({ ok: false, error: 'realm-only' })),
    onPrompt: (id) => { wedAsk(id); },
    onUnprompt: (id) => wedUnask(id),
    onWed: (union) => { legacyHost?.wedPlayer(union); },
    refusalText: (e) => realmRefusalText(e),
  });
  wedMgr.onChange = () => repaintDuelProfile();
  const UNIONS_READ_MS = 10 * 60_000;
  let _unionsAt = -Infinity;
  let _unionsAsking = false;
  const NO_BODIES = Object.freeze([]);
  registerLevitateWard(() => inSiegeRoom() || madeRuleHere('levitate') === 'banned');
  const staffFollow = staffFollowOnPage({ main: () => online, prepare: (d) => prepareStaffDestination(d, () => staffFollow.locked()), mode: () => modes?.mode ?? 'exterior', pixel: () => state.current, toScene: (p) => onlineToScene(p), relink: () => relinkGame(identityMinter, online, chatLinks?.values()) });
  const staffView = createStaffViewHost({
    follow: staffFollow, glyphs: staffGlyphs, links: () => chatLinks, book: travellerBook, foes: exteriorFoes,
    overworld: travelViewKey, up: () => !!travelView?.active, canvas, say: townTalk.say,
    acts: (p, onFollow) => chatSafety.playerActions(p, onFollow),
    politicAt: (x, y) => maps.getPoliticIndex(x, y),
  });
  registerFreeFlight(() => spectatingHere());
  let _watchedFrom = null;
  const duelClaims = createDuelClaims({
    claim: (r) => duelAccount.claim(r), me: () => _seatDoor?.me() ?? null, storage: appStorage(), nowMs: () => Date.now(),
    onClaimed: (a) => {
      if (a?.ok && a.data?.recorded === false) { const line = duelUncountedText(a.data.why); if (line) tradeSay(line); }
      repaintDuelProfile();
    },
  });
  addEventListener('beforeunload', exitAutosave);
  saveSoon.ready(() => onlineCheckpoint());
  if (realmSession) {
    setBeforeTitleExit(async () => { if (!realmSession.lost) { try { duelLeaveNow(); } catch { } onlineCheckpoint(); await Promise.race([realmSession.leave(), new Promise((r) => { setTimeout(r, REALM_EXIT_WAIT_MS); })]); } });
    whenPageHides(globalThis.document, () => { if (online) onlineCheckpoint(); });
  }
  const _wdunLocks = new Map();
  const _wdunCrows = new Map();
  let _wdunWait = null;
  let _wdunInside = null;
  let _wdunEpoch = new Map();
  const seaVentures = createSeaVentures({
    live: () => etherSea && _onlineWorldSession() && !!online?.wildOk, day: wdunDayNow, pixel: playerTravelPixel, locks: _wdunLocks, crows: _wdunCrows, mine: () => _wildMine,
    clock: () => raidNowMs(), naval: () => naval, state, link: socialLink, ether: etherHost,
    session: realmSession, checkpoint: onlineCheckpoint, wallet: realmWallet, region: _questRegionIndex,
    cell: () => online, foe: (id) => wildIsStranger(id, online?.drawable?.()?.find((d) => d.id === id)?.gt),
  });
  const _giantsDown = new Map();
  const _giantsStood = new Map();
  const _giantFalls = new Map();
  const wildDungeonGate = async (hit, fromLoad = false) => {
    const mask = wildMapMask();
    if (!mask || fromLoad) return true;
    const p = playerTravelPixel();
    if (!wildInside(mask, p.x, p.y) && !seaVentures.vaultHere()) return true;
    const hall = wildHallHere();
    if (!hall) {
      if ((TEST_GODMODE && staffPowers().god) || bountyHost?.heldDungeonAt(p.x, p.y)) return true;
      townTalk.say('The way in is sealed. Only the halls marked on the map are open today.'); return false;
    }
    const lockSay = (left) => setMidScreenText(`You cannot enter this hall again for ${Math.max(1, Math.ceil(left / 60000))} minute${Math.ceil(left / 60000) === 1 ? '' : 's'}.`, 4);
    {
      const left = (_wdunLocks.get(hall.key) ?? 0) - Date.now();
      const myPile = !!_wildMine && _wildMine.dungeon === hall.key && _wildMine.until > Date.now();
      if (left > 0 && !myPile) { lockSay(left); return false; }
    }
    const link = socialLink();
    if (link?.wdunOk && link.status === 'open' && !_wdunWait) {
      const w = await new Promise((done) => {
        _wdunWait = { h: hall.key, done };
        if (!link.sendWdun({ k: 'in', h: hall.key })) { _wdunWait = null; done(null); return; }
        setTimeout(() => { if (_wdunWait?.done === done) { _wdunWait = null; done(null); } }, 4000);
      });
      if (w?.k === 'no') { _wdunLocks.set(hall.key, Date.now() + w.left); lockSay(w.left); return false; }
      if (w?.k === 'ok') { _wdunEpoch.set(hall.key, w.ep ?? 0); _wdunInside = { h: hall.key, hereAt: Date.now() }; return true; }
    }
    const left = (_wdunLocks.get(hall.key) ?? 0) - Date.now();
    const myPile = !!_wildMine && _wildMine.dungeon === hall.key && _wildMine.until > Date.now();
    if (left > 0 && !myPile) { lockSay(left); return false; }
    _wdunInside = { h: hall.key, hereAt: Date.now() };
    return true;
  };
  const {
    STRANGER_CAST_SAY_MS, _wildDeposits, _wildSeize, openWildBody, unstuckBegin, unstuckCancel, unstuckNow,
    veilRefused, wdunLeft, wildActiveNow, wildArrowTargets, wildAtWire, wildBodiesNow, wildBodyArrived, wildCan,
    wildClearSpawn, wildDeathBegin, wildDeposit, wildDungeonIsOpenHere, wildFair, wildFrame, wildGhostEnd,
    wildGhostLeave, wildGiantMarks, wildHallHere, wildHallStand, wildHallSummaries, wildHidesPlayer, wildIsStranger,
    wildMapMask, wildMarksFrame, wildMeleeHit, wildNameMask, wildOutdoors, wildRefIn, wildRemainsMarks, wildRiseSite,
    wildSpellMarks, wildSpellOut, wildStrangerWithin, wildStrikeOut, wildTravelPaid, wildWalkRow,
  } = createWildWorld({
    _canvasSize,
    _crimeResponse, _giantFalls, _giantsDown, _giantsStood, _hiddenPeers, _inAnyLocationRect, _insideSpawn,
    _isPlayerInTownStrict, _mode, _onlineWorldSession, _peerMapPoses, _questRegionIndex, _teleportToPixel, _veils,
    _wdunCrows, _wdunLocks, _wildHallKeys, _wildMarkAt, _wildMarkKeys, cam, campToWire, canvas, checkpointGateOpen,
    cityGuards, collider, droppedLoot, duelBody, duelEnemyNear, duelMgr, duelWorldOf, etherSea, exteriorFoes,
    gamePaused, hccOn, hccRuntime, heightAt, hitEffects, locationIndex, makeInventoryWindow, maps, myGuildTag,
    NO_BODIES, onlineCheckpoint, peerName, player, playerTravelPixel, realmSession, seaVentures, socialLink, state,
    townTalk, tradeSay, wdunDayNow, weaponRig, wildAccount, wildActiveOf, wildHallFree, wildHallStandOf,
    worldMoveBusy, worldQuickSave,
    get UNSTUCK_ENEMY_M() { return UNSTUCK_ENEMY_M; },
    get UNSTUCK_WAIT_MS() { return UNSTUCK_WAIT_MS; },
    get _checkpointAt() { return _checkpointAt; }, set _checkpointAt(v) { _checkpointAt = v; },
    get _deadMark() { return _deadMark; },
    get _foesRoom() { return _foesRoom; }, set _foesRoom(v) { _foesRoom = v; },
    get _locIndexGen() { return _locIndexGen; }, set _locIndexGen(v) { _locIndexGen = v; },
    get _teleporting() { return _teleporting; }, set _teleporting(v) { _teleporting = v; },
    get _tvAttack() { return _tvAttack; }, set _tvAttack(v) { _tvAttack = v; },
    get _unstuckAt() { return _unstuckAt; }, set _unstuckAt(v) { _unstuckAt = v; },
    get _unstuckWait() { return _unstuckWait; }, set _unstuckWait(v) { _unstuckWait = v; },
    get _wdunInside() { return _wdunInside; }, set _wdunInside(v) { _wdunInside = v; },
    get _wdunSkew() { return _wdunSkew; }, set _wdunSkew(v) { _wdunSkew = v; },
    get _wdunWait() { return _wdunWait; }, set _wdunWait(v) { _wdunWait = v; },
    get _wildGate() { return _wildGate; },
    get _wildGhost() { return _wildGhost; }, set _wildGhost(v) { _wildGhost = v; },
    get _wildGhostEndAt() { return _wildGhostEndAt; }, set _wildGhostEndAt(v) { _wildGhostEndAt = v; },
    get _wildMine() { return _wildMine; }, set _wildMine(v) { _wildMine = v; },
    get _wildStrangerIds() { return _wildStrangerIds; },
    get _wildStrangerSaid() { return _wildStrangerSaid; },
    get _wildStrangers() { return _wildStrangers; }, set _wildStrangers(v) { _wildStrangers = v; },
    get _wildTaking() { return _wildTaking; },
    get cromwark() { return cromwark; },
    get modes() { return modes; },
    get naval() { return naval; },
    get online() { return online; },
    get onlineToScene() { return onlineToScene; },
    get peersNear() { return peersNear; },
    get playerSpawned() { return playerSpawned; },
    get remotePlayers() { return remotePlayers; },
    get social() { return social; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get tvSceneOf() { return tvSceneOf; },
    get tvWater() { return tvWater; },
    get wildEscrow() { return wildEscrow; },
    get wildFight() { return wildFight; },
    get wildRemains() { return wildRemains; },
    get wildSeizeFrame() { return wildSeizeFrame; },
    get woods() { return woods; },
  });

  let _wildGhost = false;
  let _wildGhostEndAt = null;
  let _wildMine = null;
  const _wildTaking = new Set();
  const wildEscrow = createWildEscrowHost({ townTalk, session: realmSession, modes: () => modes, wildAccount, checkpoint: () => onlineCheckpoint() });
  const { wildSeizeFrame } = createWildSeizeHost({
    _wildSeize, campToWire, player, wildAccount, wildDeposit,
    get online() { return online; },
    get wildRemains() { return wildRemains; },
  });
  const UNSTUCK_COOLDOWN_MS = 30 * 60_000, UNSTUCK_ENEMY_M = 600;
  let _unstuckAt = 0;
  const UNSTUCK_COOLDOWN_ZONE_MS = 60 * 60_000, UNSTUCK_WAIT_MS = 5 * 60_000;
  let _unstuckWait = null;
  const CROMWARK_UNSTUCK_WAIT_MS = 30_000, CROMWARK_UNSTUCK_COOLDOWN_MS = 5 * 60_000;
  let _wildStrangers = [];
  let _strangerRateNow = 0;
  const _wildStrangerIds = new Set();
  const _wildStrangerSaid = new Map();
  const wildTeleportRefused = (to = null) => {
    if (TEST_GODMODE && staffPowers().god) return false;
    const m = online?.wildOk ? wildMapMask() : null;
    if (m && etherSea && (etherWildRingAt(playerTravelPixel()?.x, playerTravelPixel()?.y) > 0 || (to && etherWildRingAt(to.x, to.y) > 0))) { townTalk.say(ETHER_WILD_TEXT.teleport()); return true; }
    if (!m) return false;
    const from = playerTravelPixel();
    if (!(from && wildInside(m, from.x, from.y)) && !(to && wildInside(m, to.x, to.y))) return false;
    townTalk.say('You cannot teleport into or out of the Wrothgarian Mountains. Use the mountain roads between its heights.');
    return true;
  };
  const wildTravelGate = (to, spoken = 0) => {
    if (TEST_GODMODE && staffPowers().god) return { ok: true, fee: 0 };
    const j = wildJourney({ from: playerTravelPixel(), to, mask: online?.wildOk ? wildMapMask() : null, lastAt: playerEntity.wildTravelAt ?? null, gold: legacyGold(playerEntity) - spoken });
    if (!j.ok) townTalk.say(j.text);
    return j;
  };
  const wildFight = createWildFight({
    send: (d, o) => online?.sendWild(d, o) === true,
    now: () => performance.now(),
    can: wildCan,
    fair: wildFair,
    onBody: (from, body) => wildBodyArrived(from, body),
  });
  const wildRemains = createWildRemains({
    send: (d, room) => online?.sendWild(d, { room }) === true,
    pool: () => (wildOutdoors() ? droppedLoot : (modes?.droppedPool?.() ?? null)),
    toScene: (p) => onlineToScene({ x: p[0], y: p[1], z: p[2] }),
    canTake: (rec) => rec.mine || !(rec.oid && (social?.isPartyPeer(rec.oid) || sameGuild((online?.drawable?.() ?? []).find((d) => d.id === rec.oid)?.gt, myGuildTag()))),
    mine: (rec) => (!!rec.os && rec.os === (social?.acct ?? null)) || (!!rec.oid && rec.oid === online?.id) || rec.r === _wildMine?.r,
    pack: () => (playerEntity.items ??= []),
    mint: (list) => validLootList(list),
    addItem: (list, item) => (isGoldPieces(item) ? addGoldPieces(playerEntity, item.stackCount ?? 1) : addItem(list, item)),
    unpurse: (n) => { const h = playerEntity.goldPieces ?? 0; const t = Math.min(h, n); playerEntity.goldPieces = h - t; return t; },
    stacksWith: (a, b) => stacksWith(a, b),
    unequip: (item) => { if (isEquipped(item)) unequipItem(playerEntity, item); },
    say: (l) => townTalk.say(l),
    now: () => performance.now(),
    nameOf: (item) => itemLongName(item),
    me: () => social?.acct ?? null,
    collect: (cr, at) => wildEscrow.collectHeard(cr, at),
  });
  setHudZone(() => (wildHere() ? { name: `${WILD_TEXT.chip} - ${zoneRingName(wildRing())}, ${wildRingBonus(wildRing())}`, foot: `${wildRing()}/${WILD_RINGS}` } : null));
  setHudPauseAt((at) => { if (!modes?.openPauseAt?.(at)) hudCtx.togglePause({ at }); });
  setZoneEntity(playerEntity);
  let _profileSub = null;
  const duelRecords = createDuelRecords({ read: (id) => duelAccount.record(id), now: () => performance.now(), onRecord: () => repaintDuelProfile() });
  let _profileView = null;
  const withDuel = (peerId, v) => {
    _profileView = profileRenown(v, online?.renownOf?.(peerId) ?? null);
    v = _profileView;
    const rec = _profileSub ? duelRecords.get(_profileSub) : null;
    return { ...v, duel: duelButtonFor(peerId), wed: wedButtonFor(peerId), duels: _profileSub ? profileDuelLine(rec) : null, ...profileRecordLines(rec) };
  };
  const repaintDuelProfile = () => {
    const id = profileWin?.isOpen() ? profileWin.peerId() : null;
    if (!id || !_profileView) return;
    profileWin.update(id, withDuel(id, _profileView));
  };
  let _gateScan = null, _gateScanner = null;
  function eventLocalTime(minute) { const ms = sharedWallMs(minute); if (ms == null) return null; const d = new Date(ms); return `${_gateTwo(d.getHours())}:${_gateTwo(d.getMinutes())}`; }
  const _spoilsStore = spoilsStore(appStorage());
  const _accountGates = accountGates({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const _gateClaimsFrom = Date.now();
  const gateClaims = params.has('online') ? createGateClaims({
    claim: (r) => (gateClaimReady() ? _accountGates.claim(r, gateSeatWord(r)).then(rollHeard) : Promise.resolve({ ok: false, error: 'offline' })),
    me: _accountGates.me,
    nowS: relayNowS,
    store: _spoilsStore,
    say: (text) => chatNotice(text),
    onMarks: (marks, data) => { showHaul(claimHauls(data ?? { marks }, 'gate')); return marksBook?.claimLines(data ?? { marks }, 'gate') ?? null; },
  }) : null;
  arenaOnline = createArenaOnline({
    now: () => performance.now(),
    session: () => online, lane: () => onlineOn, nowS: () => relayNowS() ?? Date.now() / 1000,
    makeHall: () => {
      if (!online?.url) return null;
      const link = new OnlineSession({ url: online.url, name: online.name, look: online.look, id: online.id, secret: online.secret, presence: false, wave: pageWave, wire2: true });
      link.mintToken = identityMinter;
      link.onRelay = onRelayVersion;
      link.onSuperseded = () => seatLostNow();
      return chatSafety.adoptLink(link);
    },
    account: accountArena({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }),
    store: _spoilsStore,
    bouts: arenaBouts,
    enterFloor: (kind, o) => modes?.enterArenaFloor?.(kind, o) ?? false,
    standOnMark: (kind) => modes?.standOnArenaMark?.(kind) ?? false,
    leaveFloor: () => modes?.leaveArenaFloor?.() ?? false,
    closeWindow: () => closeArenaDoor(),
    say: (l) => chatNotice(l),
    notice: (lines) => { for (const l of lines) townTalk.say(l); },
    names: (seed) => (i, mobile) => fighterIdentity(seed, i, mobile),
    level: () => playerEntity.level ?? 1,
    guest: () => storedSession(appStorage())?.kind === 'guest', signedIn: () => !!storedSession(appStorage()),
    struck: (d) => { if (d > 0) { flashPlayerDamage(d); playPlayerVoice(audio, playerPainVoice(playerEntity, d)); } },
    myHealth: (hp) => { if (playerEntity.health > 0) { playerEntity.health = Math.max(1, hp); surfacePlayer(); } },
    heal: () => { arenaHeal(); arenaBouts.refundQuiver(); },
    inBout: () => arenaBouts.holds(),
    character: () => characterIdOf(playerEntity),
    characterName: () => (typeof playerEntity?.name === 'string' ? playerEntity.name : null),
    onRenown: (d) => {
      if (d?.renown?.character !== characterIdOf(playerEntity)) return;
      const a = renownAnswer({ ...d.renown, order: d.order ?? null }, d.renown.credited ?? 0, renownSaid);
      if (a.xp !== null) renownXpAdopt(a.xp);
      if (a.level !== null) renownAdopt(a.level);
      if (a.order) online?.sendRenownOrder?.(a.order, a.level);
      if (a.announce !== null) renownRose(a.announce);
    },
    verdictHeard: () => arenaGate.settle(),
  });
  const _accountRaids = accountRaids({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const raidClaims = params.has('online') ? createRaidClaims({
    claim: (r, ch, ...a) => _accountRaids.claim(r, ch, ...a).then((x) => {
      if (x?.ok && x.data?.recorded === true) {
        const w = readRaidReceipt(r)?.w;
        if (w) rodneyBlight?.raidCleared(w).then((p) => { if (p?.pushed) chatNotice(t('blight.pushed', 'The town held. Rodney\'s blight falls back from it.')); }, () => {});
      }
      return ch === characterIdOf(playerEntity) ? rollHeard(x) : x;
    }),
    me: _accountRaids.me,
    nowS: relayNowS,
    store: _spoilsStore,
    say: (text) => chatNotice(text),
    onSpoils: (entry) => grantRaidSpoils(entry),
    onMarks: (data) => { showHaul(claimHauls(data, 'raid')); return marksBook?.claimLines(data, 'raid') ?? null; },
    onRecorded: (data) => {
      if (data?.renown?.character !== characterIdOf(playerEntity)) return;
      const a = renownAnswer({ ...data.renown, order: data.order ?? null }, data.renown.credited ?? 0, renownSaid);
      if (a.xp !== null) renownXpAdopt(a.xp);
      if (a.level !== null) renownAdopt(a.level);
      if (a.order) online?.sendRenownOrder?.(a.order, a.level);
      if (a.announce !== null) renownRose(a.announce);
    },
  }) : null;
  const _accountSerpents = accountSerpents({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const serpentClaims = params.has('online') ? createSerpentClaims({
    claim: _accountSerpents.claim,
    me: _accountSerpents.me,
    nowS: relayNowS,
    store: _spoilsStore,
    say: (text) => chatNotice(text),
    onSpoils: (entry) => grantSerpentSpoils(entry),
    onMarks: (data) => { showHaul(claimHauls(data, 'serpent')); return marksBook?.claimLines(data, 'serpent') ?? null; },
    announce: (kind, key) => announceHonour(kind, key),
    onRecorded: (data) => {
      if (data?.renown?.character !== characterIdOf(playerEntity)) return;
      const a = renownAnswer({ ...data.renown, order: data.order ?? null }, data.renown.credited ?? 0, renownSaid);
      if (a.xp !== null) renownXpAdopt(a.xp);
      if (a.level !== null) renownAdopt(a.level);
      if (a.order) online?.sendRenownOrder?.(a.order, a.level);
      if (a.announce !== null) renownRose(a.announce);
    },
  }) : null;
  const _accountSds = accountSds({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const _accountLamp = params.has('online') ? accountLamp({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }) : null;
  const sdClaims = params.has('online') ? createSdClaims({
    claim: (r) => _accountSds.claim(r).then(weirHeard),
    me: _accountSds.me,
    nowS: relayNowS,
    store: _spoilsStore,
    say: (text) => chatNotice(text),
    announce: (kind, key) => announceHonour(kind, key),
  }) : null;
  if (marksBook) setWalletSilver(() => (marksBook.state.open === false ? false : marksBook.state.balance), () => marksBook.refresh());
  if (marksBook) {
    setSilverFinder((kind) => {
      marksBook.find(kind).then((finds) => {
        for (const f of finds) {
          if (!f.line) continue;
          const stands = walkMode && !gamePaused() && pointerSurfaces.size === 0 && !travelView?.active;
          if (!(stands && showHaul([findHaul(f.found, f.kind)]))) chatNotice(f.line);
        }
      }, (e) => console.warn('[silver] a find', e?.message ?? e));
    });
  }
  const gateLink = params.has('online') ? createGateLink({
    now: () => Date.now() + _sharedOffsetMs,
    say: (text) => setMidScreenText(text),
    onFell: (day, f) => { const site = gateOmen?.current?.()?.site; eventNotice('gate', (f.c != null ? courtFellLine : fellLine)({ ...f, near: site?.day === day ? site.near : null, boss: gateBossOf(day).name })); },
    onReceipt: (r) => { gateClaims?.add(r); grantSpoilsOutside(r); },
    onRefused: (why) => { if (modes?.gateArenaDay?.() != null) ejectFromCourt(gateRefusalText(why)); },
    place: bossPlace, watches: () => !!online?.courtWatchOk,
  }) : null;
  let _gateInFor = -1;
  const {
    _brokerNow, claimStaffEventSilver, holdGrantedDeed, insigniaAdopt, insigniaIo, insigniaLoad, insigniaSelf,
    openBroker, raidSpoils, resendSpentWords, sdNearArena, sdReceiptsLeft, sdSay, sdSpoilsPool, sdSpoilsReceipt,
    sdVoiceFrame, serpentSpoils, spoilsPool, spoilsRecoverFrame, takeGateSpoil, takeSpoil,
  } = createSpoilsWorld({
    _accountGates, _mode, _realmSaveHooks, _spoilsStore, getTexture, onlineCheckpointLanded, onlineHomes, player,
    realmSession, renderer, socialLink, townTalk, uploadRecordFrame,
    get _accountEg() { return _accountEg; },
    get _eventClaimed() { return _eventClaimed; },
    get _insignia() { return _insignia; }, set _insignia(v) { _insignia = v; },
    get _sdReceipts() { return _sdReceipts; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _spentResendAt() { return _spentResendAt; }, set _spentResendAt(v) { _spentResendAt = v; },
    get _spoilsAskedFor() { return _spoilsAskedFor; }, set _spoilsAskedFor(v) { _spoilsAskedFor = v; },
    get _spoilsInSave() { return _spoilsInSave; }, set _spoilsInSave(v) { _spoilsInSave = v; },
    get brokerOwed() { return brokerOwed; },
    get chatNotice() { return chatNotice; },
    get ketch() { return ketch; },
    get modes() { return modes; },
    get online() { return online; },
    get playerSpawned() { return playerSpawned; },
    get postBox() { return postBox; },
    get sigilBroker() { return sigilBroker; },
    get starfall() { return starfall; },
  });
  const _sdReceipts = new Map();
  const deadlandsPass = compiledPass(renderer.gl, [[DEAD_SKY_VS, DEAD_SKY_FS], [DEAD_SEA_VS, DEAD_SEA_FS]], () => new DeadlandsRenderer(renderer.gl), (e) => console.warn('[gate] the Deadlands would not build', e?.message ?? e));
  const deadlandsShared = anchoredClock({ perf: () => performance.now(), wall: () => Date.now() + _sharedOffsetMs });
  const deadlandsAir = createDeadlandsAir(audio);
  const soundscape = createSoundscapeHost({
    audio, music, boat: csaBoatUnderMe, aboard: () => !!naval?.aboard?.(), bow: boatForward, csa: csaRuntime, fight: () => !!naval?.battle?.(), pixel: playerTravelPixel,
    seaPixel: openSea, dw: dwPlayer, inTown: _isPlayerInTownStrict, towns: livingTownsIndex, doors: buildingDoors, doorAt: shiftedDoor,
  });
  const sdAir = createSdAir(audio);
  const _courtSea = courtToDungeon(0, LAVA_Y, 0), _courtCentre = courtToDungeon(0, 0, 0);
  const _courtBeds = courtBraziers().map(([, p]) => p);
  const courtFireBeds = courtBraziers().map(([, p]) => courtToDungeon(p[0], 1.2, p[2]));
  let _spoilsAskedFor = null;
  let _spoilsInSave = realmBoot?.held ?? null;
  onSlotLoaded((characterId) => { spoilsPool.loaded(characterId); raidSpoils.loaded(characterId); serpentSpoils.loaded(characterId); _spoilsAskedFor = null; });
  onSlotLoaded((characterId) => { sdSpoilsPool.loaded(characterId); });
  const _gateFloor = { xa: [], now: 0, none: Object.freeze([]) };
  const _courtArena = courtArena(_gateFloor.none, 0);
  const _realmArena = realmArena();
  const _realmArenaHeld = realmArena(SD_ARENA_FLOORS);
  const _realmArenaBridged = realmArena([...SD_REALM_FLOORS, ...SD_HALL_FLOORS, ...SD_STEPS_FLOORS]);
  const gateCourt = gateLink ? createGateCourt({
    renderer, gl: renderer.gl, getTexture, uploadRecordFrame, audio, link: gateLink, spoils: spoilsPool,
    now: () => Date.now() + _sharedOffsetMs, door: () => online?.busyAt ?? null,
    cam: () => cam.pos,
    feet: () => (playerSpawned && modes?.gateArenaDay?.() != null ? player.feetAt() : null),
    player: () => playerEntity,
    save: (e, el = 'fire') => { const w = GATE_SAVES[el] ?? GATE_SAVES.fire; return savingThrow(w[0], w[1], e); },
    strike: (dmg, how) => modes?.dungeonCtx?.strikePlayer?.(dmg, how),
    say: (text) => setMidScreenText(text, courtSaySeconds(text)),
    hudHidden: () => gamePaused() || !!townTalk.hudHidden,
    // `gateVeil` is created below, so it is read at frame time and never when the host is built.
    veiled: () => !!gateVeil?.busy,
    send: (hit) => !!online?.sendGate?.({ k: 'hit', ...hit }),
    sendCrystal: (hit) => !!online?.sendGate?.({ k: 'xhit', ...hit }),
    sendHost: (hit) => !!online?.sendGate?.({ k: 'ahit', ...hit }),
    sendHeal: (heal) => !!online?.sendGate?.({ k: 'heal', ...heal }),
    sendBody: (v) => !!online?.bossOk && !!online?.sendGate?.({ k: 'vt', v }),
    portalDoor: (door) => { modes?.dungeonCtx?.exitDoors?.push?.(door); },
    soulTrap: ({ chance, mobile }) => {
      const r = attemptSoulTrap({ activeEffects: [{ kind: 'soulTrap', chance }] }, mobile, playerEntity.items ?? [], Math.random());
      if (r.alert && SOUL_TRAP_TEXT[r.alert]) setMidScreenText(SOUL_TRAP_TEXT[r.alert]);
      if (r.filled) surfacePlayer();
    },
    me: () => online?.name ?? null,
    yaw: () => cam.yaw,
    ...arsenalSeams(player, () => online, BLOW_PUSH_DECAY),
    shake: (amount) => betterAmbience.weaponKick(amount),
  }) : null;
  const _accountEg = accountEg({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const egSave = (e, el = 'fire') => { const w = GATE_SAVES[el] ?? GATE_SAVES.fire; return savingThrow(w[0], w[1], e); };
  function egLandAt(l) {
    if (!l?.pos || !l?.normal) return false;
    player.spawn(l.pos[0], repositionFeetY(player.collider.heightAt(l.pos[0], l.pos[2]), l.pos[1]), l.pos[2]);
    cam.yaw = Math.atan2(l.normal[0], l.normal[2]); cam.pitch = 0;
    cam.pos = player.eyeAt();
    return true;
  }
  const {
    egCourtFrame, egFeet, egFrame, egKeyFacts, egMid, egNow, egPeers, egProbes, egSiteNow, egSpoilsPaid,
    egStartWindow, egWindowSlot, egWireNow, egWitnessEye,
  } = createEliteGatesWorld({
    _questRegionIndex, cam, collider, csaBoatUnderMe, maps, marksBook, onlineOn, player, playerTravelPixel,
    portalHoldNow, saveSoon, sdSpoilsPool, state, townTalk, walkMode,
    get _musicLoc() { return _musicLoc; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _wasInLocationRect() { return _wasInLocationRect; },
    get chatNotice() { return chatNotice; },
    get egBoardDoor() { return egBoardDoor; },
    get egClient() { return egClient; },
    get gatePool() { return gatePool; },
    get modes() { return modes; },
    get online() { return online; },
    get onlineToScene() { return onlineToScene; },
    get playerSpawned() { return playerSpawned; },
    get social() { return social; },
  });
  const egArchPool = params.has('online') && arcOn('eliteBreach') ? createEgArchPool({
    renderer, collider: () => collider, pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z), now: egNow,
    feet: egFeet, me: () => _accountEg.me(), say: (text) => setMidScreenText(text), onStep: (b) => egClient?.archStep(b), landAt: (l) => egLandAt(l),
    verifyKey: () => egClient?.relayKey() ?? Promise.resolve(null),
  }) : null;
  const _egCallPortal = params.has('online') && arcOn('eliteBreach') ? (await loadArc('eliteBreach')).createEgCallPortal({
    renderer, audio, toScene: (p) => campToScene(p), toWire: (p) => campToWire(p), hold: () => portalHoldNow(),
    groundAt: (s) => { const d = collider.surfaceHit([s[0], s[1] + PORTAL_REGROUND, s[2]], [0, -1, 0], PORTAL_REGROUND * 2)?.dist; return Number.isFinite(d) ? s[1] + PORTAL_REGROUND - d : null; },
    onEnter: () => egClient?.portalEntered(), onRefused: (hold) => townTalk.say(PORTAL_HOLD_TEXT[hold]),
  }) : null;
  if (_egCallPortal) portalGates.drawAlso(() => _egCallPortal.batches());
  const egCallPrompt = params.has('online') && arcOn('eliteBreach') ? (await loadArc('eliteBreach')).createEgCallPrompt({ onAnswer: () => egClient?.command(''), touch: isTouchDevice(), doc: document }) : null;
  const egBoardDoor = createEgBoardDoor({
    open: (o) => openEgBoard({ doc: document, classic: !isEnhancedPlus(), fetchBoard: () => _accountEg.board(), listPickerReady: listPickerArtLoaded, runs: () => egRecapsKept(appStorage()), ...o }),
    slot: egWindowSlot,
  });
  const egClient = params.has('online') && arcOn('eliteBreach') ? (await loadArc('eliteBreach')).createEgClient({
    modes: () => modes, online: () => online, hub: () => socialLink(), account: { ..._accountEg, claim: (r) => _accountEg.claim(r, characterIdOf(playerEntity)).then(weirHeard) }, now: egNow, entity: playerEntity, player, cam,
    keyFacts: egKeyFacts, startWindow: egStartWindow, arches: egArchPool, callPortal: _egCallPortal, prompt: egCallPrompt, feet: egFeet, probes: egProbes,
    party: () => (social?.party?.members ?? []).map((m) => ({ sub: m.acct, name: m.name, h: m.p?.h, hm: m.p?.hm })), windowUp: () => gamePaused(),
    questDue: () => questTracker.views.some((v) => Number.isFinite(v.clockSeconds) && v.clockSeconds < EG_LAST_WORD_MIN * 60),
    say: (text) => chatNotice(text), mid: (text) => egMid(text), veil: () => gateVeil,
    site: egSiteNow, wire: egWireNow, landAt: egLandAt,
    hurt: (n) => { if (playerEntity.health > 0) { hurtPlayer(playerEntity, n, { bypassShield: true, spare: () => {} }); flashPlayerDamage(n); } },
    store: appStorage(), saved: () => saveSoon.changed(), hudHidden: () => gamePaused() || !!townTalk.hudHidden, renderer, audio,
    fight: (link) => createEgFight({
      renderer, gl: renderer.gl, getTexture, uploadRecordFrame, audio, music, link, now: () => (egClient ? egClient.sharedNow() : egNow()), cam: () => cam.pos,
      feet: () => (playerSpawned && modes?.egHallBreach?.() != null ? player.feetAt() : null), player: () => playerEntity,
      save: (e, el) => egSave(e, el),
      strike: (d, how) => modes?.dungeonCtx?.strikePlayer?.(d, how), say: (text) => egMid(text),
      hudHidden: () => gamePaused() || !!townTalk.hudHidden,
      sendHit: (h) => !!online?.sendEg?.('hit', h),
      me: () => _accountEg.me(),
      push: (dx, dz, m) => egClient?.push(dx, dz, m), hold: (ms) => egClient?.hold(ms), ring: (x, z, r, inside) => egClient?.ring(x, z, r, inside),
      castBack: () => egClient?.castBack(),
      peerAt: (sub) => egPeers().find((q) => q.sub === sub)?.pos ?? null,
    }),
    peers: () => egPeers(),
    paid: (c, d) => egSpoilsPaid(c, d),
    redoubt: () => spireRedoubtTaken(),
    board: () => egBoardDoor(),
    accountOf: (id) => social?.accountOfPeer?.(id) ?? null,
  }) : null;
  registerPlayerDeathSave('eg-fall', () => !!egClient?.fallSave());
  registerMadeLevelHere(() => modes?.madeLevel?.() ?? null, () => !!egClient?.onTraverse?.() || !!ketch?.onTraverse?.());
  registerJumpForgiveness(() => madeRuleHere('jumpBuffer'), () => madeRuleHere('latePress'));
  registerPlayerDamageMod('eg-witness', (e, d) => (egClient?.witnessing() ? 0 : d));
  registerSpirePotionLaw(egClient ? { allowed: () => egClient.potionAllowed(), used: () => egClient.potionUsed() } : null);
  registerSpireFooting(egClient ? () => egClient.footing() : null);
  registerSpireWake(egClient ? () => { const E = egClient.state(); return { h: E.h | 0, hw: E.hw || 0, tm: E.tm || 0 }; } : null);
  registerSpireObjs(egClient ? () => egClient.objs() : null);
  registerSpireAct(egClient ? (key) => egClient.act(key) : null);
  setSetPowersAllies({
    near: (m) => { const f = player.feetAt(); return (allyMarksNear() ?? []).filter((p) => p.mate && p.feet && Math.hypot(p.feet[0] - f[0], p.feet[1] - f[1], p.feet[2] - f[2]) <= m); },
    shield: (a, sp) => castAtAllyDoor(a.id, allyCastFrame(sp, effectiveLevel(playerEntity), a.id)),
  });
  setSpireRecovery(() => modes?.egHallBreach?.() ?? null);
  if (params.has('online')) registerEgFind({
    ask: (t) => _accountEg.find(t), selfId: () => online?.id ?? null, online: () => !!online && online.status === 'open', say: (l) => chatNotice(l),
    placeNow: () => egFindPlace(_mode(), modes),
    throwKey: (e, n) => { egFindThrow(e, playerEntity.items ?? (playerEntity.items = []), n); saveSoon.changed(); },
  });
  egClient?.claimKeys();
  const ketch = params.has('online') ? createKetchClient({
    renderer, gl: renderer.gl, getTexture, uploadRecordFrame, audio, online: () => online, modes: () => modes, social: () => social,
    account: accountKetch({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }), entity: playerEntity, player, cam, now: egNow,
    maps, state, heightAt: (x, z) => heightAt(x, z), collider: () => collider, feetOutside: egFeet, site: egSiteNow, peers: () => egPeers(),
    say: (text) => chatNotice(text), mid: egMid, save: egSave, store: _spoilsStore, hudHidden: () => gamePaused() || !!townTalk.hudHidden,
    spent: (n) => socialLink()?.sendKetchSpent?.(n) === true, changed: () => saveSoon.changed(),
  }) : null;
  let _mineArtNow = { state: 'loading', art: null };
  if ((params.has('online') && bunnyGuildsOn()) || shotMode) loadMineArt(renderer).then((art) => { _mineArtNow = { state: art ? 'ready' : 'none', art }; });
  const _mineRides = new Map();
  const mineRide = (px, py) => { const k = py * 1000 + px; let r = _mineRides.get(k); if (!r) { const o = [0, 0, 0]; r = onFloatingFrame(state, () => state.pixelTranslation(px, py, o)); _mineRides.set(k, r); } return r; };
  const mines = (params.has('online') && bunnyGuildsOn()) || shotMode ? createMineMouths({
    renderer, getTexture, uploadRecord, billboardSize, flatBatchAabb, built: () => built, climateAt: (x, y) => maps?.getClimateIndex(x, y) ?? -1,
    occupiedAt: (x, y) => locationIndex.has(`${x},${y}`), pixelTranslation: (x, y, out) => state.pixelTranslation(x, y, out),
    feet: () => player.feetAt?.() ?? null, outside: () => (modes?.mode ?? 'exterior') === 'exterior' && !gamePaused(),
    art: () => _mineArtNow, collider: () => collider, riding: (px, py) => mineRide(px, py), storage: appStorage(),
    enter: (px, py) => { if (online && !online.mnOk) { chatNotice(MOUTH_TEXT.relayOld()); return; } void modes?.enterMine?.({ px, py, reset: mineHeardReset(px, py), site: egSiteNow() }); }, sealedFor: (px, py) => mineSealLeft(px, py, Math.floor(Date.now() / 1000)), say: (text) => chatNotice(text),
  }) : null;
  const mineMapMarks = mines ? createMineMapMarks(maps, locationIndex) : null;
  const _mineAccount = accountMine({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });
  const mineDoors = {
    send: (k, f) => online?.sendMine?.(k, f) === true, planks: (m) => profBook?.storesHeld?.(m) ?? 0, closeWindows: () => closeWindowsForLoad(),
    spend: async (m) => { try { return (await profBook?.withdraw?.(m, 1, () => {}))?.ok === true; } catch { return false; } },
    drillOk: () => online?.drillOk === true, me: () => _mineAccount.me(),
    claim: async (r) => { const a = await _mineAccount.claim(r, characterIdOf(playerEntity)); if (a?.ok) void profBook?.refresh?.({ force: true }); return a; },
    kit: async () => { if (!realmSession) return null; const r = await accountCall(realmIoNow(), '/v1/society', { character: characterIdOf(playerEntity) }); return r?.ok ? r.data.kit : null; },
    useKit: async (kit) => { if (!realmSession) return false; const r = await accountCall(realmIoNow(), '/v1/society/use', { character: characterIdOf(playerEntity), kit }); return r?.ok === true; },
    surveyor: () => profBook?.track?.('mining')?.specs?.[100] ?? null,
    crew: () => (social?.party?.members ?? []).map((m) => m?.acct).filter((x) => typeof x === 'string' && x && x !== _mineAccount.me()).slice(0, 7),
  };
  const _egLightList = [], NO_EG_LIGHTS = Object.freeze([]);
  let _omenClockAt = null;
  const gateOmen = params.has('online') && arcOn('dagonBreaches') ? createGateOmen({
    now: () => Date.now() + _sharedOffsetMs,
    site: (day) => {
      if (!maps) return null;
      try { const scan = gateScanOf(); return scan ? findGateSite(day, scan) : null; } catch (e) { console.warn('[gate] no site', e?.message ?? e); return null; }
    },
    say: (text) => eventNotice('gate', text),
    localTime: eventLocalTime,
    fellAt: (day) => gateLink?.fellAt(day) ?? null,
    ready: () => { if (!online?.clockRead) { _omenClockAt = null; return false; } if (_omenClockAt == null) { _omenClockAt = performance.now(); warmGateScan(); } return !!socialLink()?.clockRead || performance.now() - _omenClockAt > 8000; },
    settleMs: OMEN_SETTLE_MS,
    riteBroken: (day, s) => !!riteHost?.isBroken(day, s?.px, s?.py),
    riteReady: () => !!online?.riteOk,
  }) : null;
  let _gateClearOf = { day: null, site: null, clear: null };
  const _gateClearSetOf = gateClearMemo();
  if (gateOmen) _gateClearNow = () => {
    if (!_gateScan) return null;
    const day = gateAt(Date.now() + _sharedOffsetMs).day;
    if (_gateClearOf.day !== day) {
      let site = null;
      try { site = findGateSite(day, _gateScan); } catch (e) { console.warn('[gate] no clearing', e?.message ?? e); }
      _gateClearOf = { day, site, clear: gateClearFor(site) };
    }
    return _gateClearSetOf(_gateClearOf.clear, egClient?.archClears() ?? null, starfall?.starClears() ?? null);
  };
  let _spentResendAt = -Infinity;
  let _serpentClockAt = null;
  const serpentLink = params.has('online') ? createSerpentLink({
    now: () => Date.now() + _sharedOffsetMs,
    say: (text) => setMidScreenText(text, 5),
    site: () => serpentOmen?.current?.()?.site ?? null,
    onFell: (day, f, at) => { const site = serpentOmen?.current?.()?.site; if (!site || site.day !== day || !sameSerpentSite(site, at)) return; eventNotice('serpent', slainLine({ near: site.near, boss: serpentBossOf(day).name, top: f.top })); },
    onReceipt: (r) => { const c = readSerpentReceipt(r); serpentClaims?.add(r, characterIdOf(playerEntity), typeof playerEntity?.name === 'string' ? playerEntity.name : null, c?.l ?? playerEntity.level ?? 1); },
  }) : null;
  const serpentOmen = serpentLink && arcOn('seaSerpent') ? createSerpentOmen({
    now: () => Date.now() + _sharedOffsetMs,
    site: (day) => {
      if (!maps || !mapDict) return null;
      try {
        const wayOf = (lane) => { let way = _laneWays.get(lane.key); if (way === undefined) { way = laneWay(lane, laneOpen, laneOpenNative); _laneWays.set(lane.key, way); } return way; };
        return findSerpentSite(day, { lanes: laneNet(), wayOf, open: laneOpen });
      } catch (e) { console.warn('[serpent] no site', e?.message ?? e); return null; }
    },
    say: (text) => eventNotice('serpent', text),
    localTime: eventLocalTime,
    fellAt: (day, site) => serpentLink.fellAt(day, site),
    ready: () => { if (!online?.clockRead) { _serpentClockAt = null; return false; } _serpentClockAt ??= performance.now(); return !!socialLink()?.clockRead || performance.now() - _serpentClockAt > 8000; },
    settleMs: SERPENT_OMEN_SETTLE_MS,
  }) : null;
  serpentHost = serpentOmen ? createSerpentHost({
    now: () => Date.now() + _sharedOffsetMs,
    link: serpentLink,
    omen: serpentOmen,
    online: {
      ready: (cell) => navalOn() && !!online?.serpentReady?.(cell),
      send: (w, cell) => !!online?.sendSerpent?.(w, cell),
      acct: () => _accountSerpents.me(),
    },
    toScene: (sx, sz, x, z) => state.localFromWorld(sx + x * SERPENT_NATIVE_PER_M, sz + z * SERPENT_NATIVE_PER_M),
    toSite: (sx, sz, x, z) => { const w = state.worldCoords([x, 0, z]); return [(w.x - sx) / SERPENT_NATIVE_PER_M, (w.z - sz) / SERPENT_NATIVE_PER_M]; },
    seaY: () => tvSeaY(),
    feet: () => player.feetAt(),
    level: () => playerEntity.level ?? 1,
    boat: () => (navalOn() ? naval?.serpentBoat?.() ?? null : null),
    strike: (boat, hurt, o) => naval?.serpentStrike?.(boat, hurt, o),
    maxHealth: () => playerEntity.maxHealth ?? 0,
    hurt: (n) => {
      if (!(playerEntity.health > 0) || !(n > 0)) return;
      hurtPlayer(playerEntity, n);
      betterAmbience.weaponKick(0.5);
      playPlayerVoice(audio, playerPainVoice(playerEntity, n));
      surfacePlayer();
    },
    say: (text, seconds) => townTalk.say(text, seconds),
    mid: (text, seconds) => setMidScreenText(text, seconds),
    sound: (key, pos, vol) => playSerpentSound(audio, key, pos, vol),
    fx: (kind, pos, scale) => naval?.serpentFx?.(kind, pos, scale),
  }) : null;
  let _serpentDraw = null;
  let _serpentFight = false;
  const _courtScore = createCourtScore();
  const _hourScore = createHourScore();
  const _spireScore = createSpireScoreHost({ music, now: () => Date.now() + _sharedOffsetMs });
  const gateVeil = gateOmen ? createGateVeil() : null;
  const {
    _gateTwo, _lefaySite, _lefayT, arenaDoorTarget, arenaFrame, arenaPvpLive, arenaRivalBody, arenaScoreFrame,
    courtFogNow, deadlandsAirFrame, deadlandsSeconds, gateClaimReady, gateCompassMark, gateFrame, gateGroundAt,
    gateScanOf, gateScoreFrame, gateSeatWord, rollHeard, serpentArrowOn, serpentAway, serpentCompassMark,
    serpentFrame, serpentRenderer, sweepGateClear, warmGateScan, warmGateVeil, weirHeard,
  } = createGatesWorld({
    _courtScore, _gateClaimsFrom, _spawnSalt, _undercrofts, arenaBouts, arenaCityStage, arenaSessionBtn, arenaSound,
    arenaStageNow, built, cam, courtFireBeds, deadlandsAir, deadlandsShared, destroyPixel, egClient, ejectFromCourt,
    gambitClaims, gamePaused, gateClaims, gateClearSweep, gateCourt, gateLink, gateOmen, gateVeil, heightCell,
    iliacClaims, landform, landformsHere, leaveBattle, locationIndex, maps, motherlodeBook, player, playerTravelPixel,
    profBook, queue, raidClaims, renderer, resendSpentWords, rollTracker, sdClaims, seatBook, serpentClaims,
    serpentOmen, serpentSpell, serpentStandIn, socialLink, state, terrainGen, townTalk, walkMode, weaponRig,
    worldHeight,
    get _arenaFrames() { return _arenaFrames; }, set _arenaFrames(v) { _arenaFrames = v; },
    get _arenaHourRun() { return _arenaHourRun; }, set _arenaHourRun(v) { _arenaHourRun = v; },
    get _gateClearNow() { return _gateClearNow; },
    get _gateClearOf() { return _gateClearOf; },
    get _gateScan() { return _gateScan; }, set _gateScan(v) { _gateScan = v; },
    get _gateScanner() { return _gateScanner; }, set _gateScanner(v) { _gateScanner = v; },
    get _seasonHoldKey() { return _seasonHoldKey; }, set _seasonHoldKey(v) { _seasonHoldKey = v; },
    get _serpentFight() { return _serpentFight; }, set _serpentFight(v) { _serpentFight = v; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _watchedFrom() { return _watchedFrom; }, set _watchedFrom(v) { _watchedFrom = v; },
    get arenaOnline() { return arenaOnline; },
    get chatNotice() { return chatNotice; },
    get gatePool() { return gatePool; },
    get guildBook() { return guildBook; },
    get modes() { return modes; },
    get online() { return online; },
    get peersNear() { return peersNear; },
    get playerSpawned() { return playerSpawned; },
    get royalClaims() { return royalClaims; },
    get sdHost() { return sdHost; },
    get serpentHost() { return serpentHost; },
    get siegeClaims() { return siegeClaims; },
    get siegeHerald() { return siegeHerald; },
    get woods() { return woods; },
  });
  const gatePool = gateOmen ? createGatePool({
    renderer, gl: renderer.gl, collider: () => collider,
    standing: () => gateOmen.standing(),
    pixelTranslation: (px, py) => state.pixelTranslation(px, py),
    heightAt: (x, z) => heightAt(x, z),
    groundAt: (px, py, x, z) => gateGroundAt(px, py, x, z),
    now: () => Date.now() + _sharedOffsetMs,
    feet: () => (walkMode && playerSpawned ? player.feetAt() : null),
    say: (text) => setMidScreenText(text),
    banner: (text) => { _gateBannerWish = text; },
    marks: (card) => { _gateMarksWish = card; },
    ready: () => !!online?.gateOk,
    landBefore: (g) => landBeforeGate(g),
    enter: (g) => { modes?.enterGateArena?.(g); },
    arches: egArchPool,
  }) : null;
  const riteHost = gateOmen ? createRiteHost({
    renderer, gl: renderer.gl, meshes: { getGpuMesh, cpuModels }, getTexture, uploadRecordFrame,
    collider: () => collider,
    onBare: (x0, z0, x1, z1) => labGrassField?.invalidate(x0, z0, x1, z1),
    now: () => Date.now() + _sharedOffsetMs,
    omen: () => gateOmen.current(),
    fellAt: (day) => gateLink?.fellAt(day) ?? null,
    pixelTranslation: (px, py, out) => state.pixelTranslation(px, py, out),
    groundAt: (x, z) => surfaceAt(x, z),
    coarseGround: (px, py, x, z) => gateGroundAt(px, py, x, z),
    feet: () => (walkMode && playerSpawned ? player.feetAt() : null),
    online: () => !!online?.riteOk,
    foes: {
      spawn: (career, [x, z], { yaw, site, transient }) => {
        const y = surfaceAt(x, z);
        if (!Number.isFinite(y)) return Promise.resolve(null);
        const hit = collider.surfaceHit([x, y + 0.2, z], _DOWN, 3);
        return exteriorFoes.spawnFoe(career, [x, y, z], { yaw, placed: true, groundAlign: { hitDist: hitDistance(hit) }, site, transient });
      },
      list: () => exteriorFoes.foes,
      drop: (site) => exteriorFoes.dropSiteFoes(site),
      remove: (f) => exteriorFoes.removeFoe(f),
      reclaim: (site) => exteriorFoes.reclaimSite(site),
      campId: () => exteriorFoes.newCampId(),
    },
    peerSprang: (site) => _wodPeerSprung.has(site),
    peerHeldAgo: (site) => wodPeerHeldAgo(site),
    forgetPeer: (site) => wodForgetPeer(site),
    sprang: (site) => wodSprang(site),
    unsprang: (site) => wodUnsprang(site),
    struckAt: (f) => renownStruckAt(f),
    send: (w, cell) => !!online?.sendRite?.(w, cell),
    say: (text) => eventNotice('gate', text),
    sayNear: (text) => setMidScreenText(text),
    loot: { seed: (items, feet, pixelKey) => droppedLoot.seedPile(items, feet, { archive: RANDOM_TREASURE_ARCHIVE, record: 0 }, null, pixelKey, { unsaved: true, drawn: false }), keyOf: (p) => `droppedLoot:${p.id}` },
    level: () => playerEntity.level ?? 1,
  }) : null;
  const starfall = params.has('online') ? createStarfallHost({
    renderer, state, exteriorFoes, gateScanOf, warmGateScan, surfaceAt, gateGroundAt, player, gamePaused, townTalk,
    _wodPeerSprung, wodPeerHeldAgo, wodForgetPeer, wodSprang, wodUnsprang, _questRegionIndex,
    get chatNotice() { return chatNotice; },
    get collider() { return collider; }, get online() { return online; }, get walkMode() { return walkMode; }, get playerSpawned() { return playerSpawned; },
    get labGrassField() { return labGrassField; }, get _sharedOffsetMs() { return _sharedOffsetMs; },
    takeSpoil, relayNowS, marksBook, renownXpAdopt, renownAdopt, renownRose, get renownSaid() { return renownSaid; },
  }) : null;
  let _sdDoorAt = null;
  const sdHost = params.has('online') && arcOn('abyssDungeons') ? (await loadArc('abyssDungeons')).createSdHost({
    now: () => Date.now() + _sharedOffsetMs,
    scan: () => gateScanOf(_sdScanRow),
    warmScan: () => warmGateScan(),
    ground: (px, py) => _spawnGround(px, py),
    cities: (r) => sdCities(_sdCityRows, r, { regionNameOf: (i) => maps.getRegionName(i) }),
    templates: () => _sdTemplateRows,
    where: (px, py) => { const regionIndex = maps.getRegionIndexAt(px, py); return { regionIndex, regionName: REGION_NAMES[regionIndex], politic: maps.getPoliticIndex(px, py), climate: getWorldClimateSettings(maps.getClimateIndex(px, py)) }; },
    stand: (key, loc) => { _locIndexGen += 1; locationIndex.set(key, loc); _sdLate.add(key); warmGateVeil(); },
    unstand: (key) => { if (locationIndex.get(key)?.superTier) { _locIndexGen += 1; locationIndex.delete(key); } _sdLate.add(key); },
    inside: (loc) => (modes?.mode ?? 'exterior') === 'dungeon' && (modes?.dungeonLocation?.sdSlot === loc?.sdSlot || modes?.dungeonLocation?.sdRealm === loc?.sdSlot),
    door: (key) => {
      if (_sdDoorAt && _sdDoorAt.key === key && _sdDoorAt.gen === doorGeneration) return _sdDoorAt.at;
      const e = buildingDoors.find((d) => d.pixelKey === key && d.door?.doorType === DOOR_TYPE.DUNGEON_ENTRANCE);
      _sdDoorAt = { key, gen: doorGeneration, at: e ? doorWorldPosition(shiftedDoor(e)) : null };
      return _sdDoorAt.at;
    },
    feet: () => (walkMode && playerSpawned && _mode() === 'exterior' ? player.feetAt() : null),
    sendFound: (word, cell) => !!online?.sendSdFound?.(word, cell),
    say: (text) => eventNotice('super', text),
    regionName: (r) => (r >= 0 ? maps.getRegionName(r) : ''),
    castOut: () => {
      if (!(playerEntity.health > 0) || modes?.deathUp?.()) return false;
      const hour = modes?.sdRealmSlot?.() != null;
      if (!modes?.unstuck?.()) return false;
      if (hour) gateVeil?.flash('hourCast');
      sdSay(SD_CAST_OUT_LINE);
      return true;
    },
    standing: () => ((modes?.mode ?? 'exterior') === 'dungeon' ? (modes?.dungeonLocation?.sdSlot ?? modes?.dungeonLocation?.sdRealm ?? null) : null),
    warn: (text) => sdSay(text, SD_VOICE_RANK.readout),
    inHour: () => modes?.sdRealmSlot?.() != null,
  }) : null;
  const sdSkyPassOf = compiledPass(renderer.gl, [[SD_SKY_VS, SD_SKY_FS]], () => new SdSkyRenderer(renderer.gl), (e) => console.warn('[sd] the Hour\'s sky could not be built', e));
  const _sdHollowHaze = Object.freeze({ color: SD_REALM_FOG.color });

  const _sdEntered = sdSlotsKept(SD_ENTERED_KEY, () => _accountSds.me());
  const _sdFallen = sdSlotsKept(SD_FALLEN_KEY, () => _accountSds.me());
  function sdWayHome() {
    if (!isSdRealm(modes?.dungeonLocation) || !(playerEntity.health > 0) || modes?.deathUp?.()) return false;
    gateVeil?.flash('hourHome');
    if (!modes?.unstuck?.()) return false;
    sdSay(SD_HOME_TEXT.taken);
    return true;
  }
  const sdFightLink = params.has('online') ? createSdFightLink({ now: () => Date.now() + _sharedOffsetMs, say: (t, key) => { if (sdNearArena()) sdSay(t, SD_VOICE_RANK.turn, key); } }) : null;
  const sdBeats = createSdBeats();
  const sdBlows = sdFightLink ? createSdRemnantBlows({
    gl: renderer.gl, audio, link: sdFightLink,
    feet: () => (playerSpawned && modes?.sdRealmSlot?.() != null ? player.feetAt() : null),
    grounded: () => !!player.grounded,
    player: () => playerEntity,
    strike: (dmg, how) => { modes?.dungeonCtx?.strikePlayer?.(dmg, how); },
    say: (t, everyone = false, key = null) => { if (everyone || sdNearArena()) sdSay(t, SD_VOICE_RANK.turn, key); },
    me: () => (online ? online.name ?? null : null),
    hudHidden: () => gamePaused() || !!townTalk.hudHidden,
    save: (e, el) => { const w = GATE_SAVES[el]; return w ? savingThrow(w[0], w[1], e) : 100; },
    bodyMarks: () => sdArenaMarksAt(sdFightLink.state(), sdFightLink.now()),
  }) : null;
  const sdRemVoice = sdFightLink ? createSdRemnantVoice({ audio, link: sdFightLink, feet: () => (playerSpawned && modes?.sdRealmSlot?.() != null ? player.feetAt() : null) }) : null;
  const NO_SD_LIGHTS = Object.freeze([]), _sdHourLights = [], _sdStoneLight = { x: 0, y: 0, z: 0, range: 0, color: [0, 0, 0], stone: -1 };
  const _sdPillarLook = sdPillarLook(), _sdLampDim = new Float64Array(1);
  const _sdGlowMemo = { flood: -1, floodK: 0, reset: -1, end: 0, pulseAt: -Infinity }, _sdWalls = sdStompWallRecords(), SD_HELD_WALLS = Object.freeze([SD_HOLD_WALL]);
  const _sdSkyClock = new Float32Array(4);
  const _sdArenaModel = (() => { const m = identity(), c = sdRealmToDungeon(SD_ARENA.x, 0, SD_ARENA.z); m[12] = c[0]; m[13] = c[1]; m[14] = c[2]; return m; })();
  const sdFx = sdFightLink ? createSdFx({
    link: sdFightLink,
    feet: () => (playerSpawned && modes?.sdRealmSlot?.() != null ? player.feetAt() : null),
    shake: (k) => betterAmbience.weaponKick(k),
    arrived: () => modes?.dungeonCtx?.sdEndPulse?.('exhale'),
    ready: () => !gateVeil?.busy,
  }) : null;
  const sdSpoilsBurst = sdFightLink ? createSdSpoils({
    link: sdFightLink, pool: sdSpoilsPool,
    slot: () => modes?.sdRealmSlot?.() ?? null,
    receipt: (slot) => _sdReceipts.get(slot) ?? null,
    level: () => playerEntity.level ?? 1,
    feet: () => (playerSpawned && modes?.sdRealmSlot?.() != null ? player.feetAt() : null),
    say: (t) => sdSay(t, SD_VOICE_RANK.note),
  }) : null;
  function bossCountFell(inFight) {
    if (!inFight || !(playerEntity.health > 0)) return;
    setMidScreenText(BOSS_COUNT_FELL_TEXT);
    forcePlayerDeath(playerEntity);
  }
  const _sdSayBody = bodySayer((v) => !!online?.sendSdBlow?.('vt', { v }));
  let _gateBannerWish = null, _gateMarksWish = null;
  let _relayKeepsRite = null, _relayKeepsCage = null;
  let _insignia = { loaded: false, busy: false, held: [], title: null, aura: null };
  const _eventClaimed = new Set();
  connectSkins(insigniaIo); onSkinsChange(() => { try { refreshPaperDoll(playerEntity); } catch { } });
  const brokerOwed = brokerOwedDoor(playerEntity, saveSoon, panoplyPieceById, insigniaIo, settleBrokerSale);
  const sigilBroker = gateOmen ? (await loadArc('dagonBreaches')).createSigilBroker({
    renderer, getTexture, uploadRecordFrame, collider: () => collider,
    site: () => gateOmen.cageSite(),
    pixelTranslation: (px, py, out) => state.pixelTranslation(px, py, out),
    heightAt: (x, z) => surfaceAt(x, z),
    now: _brokerNow,
    freed: (day, px, py) => _relayKeepsRite === false || !!riteHost?.isCleared(day, px, py, _relayKeepsCage !== true),
    freedAt: (day, px, py) => riteHost?.clearedAt(day, px, py) ?? NaN,
    feet: () => (walkMode && playerSpawned ? player.feetAt() : null),
    cam: () => cam.pos,
    say: (text) => townTalk.say(text),
    open: openBroker,
    gone: () => closeBrokerDoor(),
  }) : null;
  const worldAddons = createWorldAddons();
  worldAddons.register(createStreetRigs({ livingRoads: () => livingRoads, familyStreet: () => familyStreet, folkStreet, streetPeople, standingHorses }));
  const sealHost = createCromwarkSealHost({
    exteriorData: locationIndex.get('823,35')?.exterior?.exteriorData, state, built, worldHeight, landformsHere, player, cam, walkMode, renderer,
    woods: () => woods, playerSpawned: () => playerSpawned, bootLoaded: () => _bootLoaded, loading: () => _loading,
    teleporting: () => _teleporting, modes: () => modes, mode: _mode, teleportToPixel: _teleportToPixel, beacons: () => reachEvents.beacons(),
  });
  worldAddons.register(sealHost);
  const reachEvents = createCromwarkReachHost({
    blight: reachBlight, mask: wildMaskOf(maps), now: () => performance.now(), utc: () => Date.now(),
    ready: () => CROMWARK_ON && !params.has('nofoes') && walkMode && playerSpawned && _bootLoaded && !_loading && !_teleporting && !modes?.transitioning && _mode() === 'exterior' && !gamePaused() && wildZoneKind() === 'wroth',
    feet: () => player.feetAt(), pixel: () => playerTravelPixel(),
    translation: (px,py) => state.pixelTranslation(px,py), ground: (x,z) => surfaceAt(x,z),
    dry: p => p[1] > tvSeaY()+.2 && !heldInSolid(collider,p),
    allowed: (px,py) => !locationIndex.has(`${px},${py}`),
    foes: {
      list: () => exteriorFoes.foes, reclaim: site => exteriorFoes.reclaimSite(site),
      campId: () => exteriorFoes.newCampId(), drop: site => exteriorFoes.dropSiteFoes(site), remove: f => exteriorFoes.removeFoe(f),
      spawn: (career,[x,z],o) => {
        const y=surfaceAt(x,z); if(!Number.isFinite(y)||y<=tvSeaY()+.2||heldInSolid(collider,[x,y,z])) return Promise.resolve(null);
        const hit=collider.surfaceHit([x,y+.2,z],_DOWN,3);
        return exteriorFoes.spawnFoe(career,[x,y,z],{...o,placed:true,groundAlign:{hitDist:hitDistance(hit)}});
      },
    },
    peerSprang: site => _wodPeerSprung.has(site), peerHeldAgo: wodPeerHeldAgo, forgetPeer: wodForgetPeer,
    sprang: wodSprang, say: text => setMidScreenText(text), save: () => surfacePlayer(),
    loot: {
      items: () => generateLootItems(DUNGEON_LOOT_KEYS[WOD_LOOT_LOCATION_INDEX],{level:playerEntity.level,gender:playerEntity.gender}),
      seed: (items,p,key) => {
        return droppedLoot.seedPile(items,p,{archive:RANDOM_TREASURE_ARCHIVE,record:0},null,key,{unsaved:true,owner:'cromwark-reach'});
      }, remove: p => droppedLoot.removePile(p),
    },
  });
  let reachFireArt = null;
  const reachFireBatches = [];
  const drawReachFires = (batches) => {
    const points = wildZoneKind() === 'wroth' ? reachEvents.fires() : [];
    if (points.length && !reachFireArt) {
      reachFireArt = getTexture(210).then(tex => { if (tex) uploadRecordFrame(210, 1, 0); }).catch(() => { reachFireArt = null; });
    }
    if (!renderer.textures.has('210_1#0')) return;
    while (reachFireBatches.length > points.length) renderer.destroyBatch(reachFireBatches.pop());
    for (let i = 0; i < points.length; i++) {
      const fire = reachFireBatches[i] ??= renderer.createBillboardBatch(210, '1#0', { w: 1.6, h: 1.6 }, [[0, 0, 0]]);
      fire.origin = points[i];
      fire.tint = [.55, .14, 1];
      fire.glint = [.8, .2, 1, .85];
      fire.noShadow = true;
      batches.push(fire);
    }
  };
  if (params.has('shot')) {
    globalThis.__cromwarkBarrier = () => sealHost.sealInScene();
    globalThis.__cromwarkBarrierState = () => ({walkMode,playerSpawned,boot:_bootLoaded,loading:_loading,pending:sealHost.pending(),mode:_mode(),feet:player.feetAt(),pixel:{...state.current}});
    globalThis.__cromwarkReach = () => reachEvents.state();
  }
  const cromwark = createCromwarkHost({
    poiNpcs: () => poiHost?.npcs ?? null,
    renderer, meshes: { getGpuMesh, cpuModels }, getTexture, uploadRecordFrame, maps, roads: () => terrainGen.roads(),
    pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => surfaceAt(x, z),
    feet: () => (walkMode && playerSpawned ? player.feetAt() : null), cam: () => cam.pos,
    kind: () => wildZoneKind(), ring: () => wildRing(), mode: () => _mode(), alive: () => playerEntity.health > 0 && !modes?.deathUp?.(),
    entity: playerEntity, items: () => (playerEntity.items = playerEntity.items || []), gender: () => playerEntity.gender,
    canCarry: (item) => planTake(item, { bag: playerEntity.items ?? [], entity: playerEntity, dryRun: true }).ok,
    saved: () => surfacePlayer(), clink: () => audio.playOneShot(SOUND.GoldPieces, 1),
    say: (text) => townTalk.say(text), mid: (text) => setMidScreenText(text), show: (w) => townTalk.showOverlay(w),
    io: insigniaIo, wardrobe: () => _insignia, adopt: insigniaAdopt, self: insigniaSelf, loadWardrobe: insigniaLoad,
    boardReady: () => walkMode && playerSpawned && !gamePaused(),
    audio, shake: (k) => betterAmbience.weaponKick(k),
  });
  const hoverPicks = createWorldHoverTargets({
    cityGuards, exteriorFoes, dwLootTargets, droppedTorches, hcc, camps, reachEvents, yards, springTargets, gatePool, riteHost,
    sigilBroker, cromwark, csaActivationPick, collider, hoverPersonPick: _hoverPersonPick, hoverPeerPick: _hoverPeerPick,
    mines,
    modes: () => modes,
  });
  companyTerritory = createCompanyTerritory({
    io: () => (isOnlinePage() ? insigniaIo() : null),
    townOf: (mapId) => _townOfMapId.get(mapId),
    capitalOf: (region) => { const h = hubOfRegion(regionHubs, region); return h ? { mapId: h.mapId, name: String(h.name ?? '') } : null; },
    myGuildId: () => guildBook?.guild?.id ?? null,
    character: () => characterIdOf(playerEntity),
    here: () => playerTravelPixel(),
  });
  setLootGoldMult(() => companyTerritory?.yieldMult() ?? 1);
  rodneyBlight = createRodneyBlight({
    io: () => (isOnlinePage() ? insigniaIo() : null),
    mask: () => wildMapMask(),
    territory: () => companyTerritory,
    here: () => playerTravelPixel(),
    townPixel: (region, location) => { const loc = maps.getLocation(region, location); return loc?.mapTableData ? longitudeLatitudeToMapPixel(loc.mapTableData.longitude, loc.mapTableData.latitude) : null; },
  });
  setBlightProbe(() => !!rodneyBlight?.here());
  eliteDungeonBook = createEliteDungeonBook({ io: () => (isOnlinePage() ? insigniaIo() : null), onCleansed: (c) => chatNotice(c.by ? t('ed.heardBy', '{name} has been cleansed by {by}.', { name: c.name, by: c.by }) : t('ed.heard', '{name} has been cleansed.', { name: c.name })) });
  setCorruptProbe(() => { if (_mode() !== 'exterior' || !isOnlinePage()) return false; const p = playerTravelPixel(); return eliteDungeonBook.spreadDepth(p.x + 0.5, p.y + 0.5) > 0; });
  eliteDungeonFight = createEliteDungeonFight({
    io: () => (isOnlinePage() ? insigniaIo() : null), book: () => eliteDungeonBook,
    loc: () => (_mode() === 'dungeon' ? modes?.dungeonLocation ?? null : null), foes: () => _dungeonPool()?.foes ?? [],
    standNear: (mt) => _standLooseFoe(mt), standAt: (mt, at) => _dungeonPool()?.spawnLooseFoe?.(mt, at) ?? null,
    feet: () => (walkMode && playerSpawned && playerEntity.health > 0 ? player.pos : null), say: (text) => chatNotice(text),
    bar: (b) => drawGateBossBar(b ? sifritBarModel(b) : null, { hidden: gamePaused() || !!townTalk.hudHidden }),
  });
  garrisonBook = createGarrisonBook({
    io: () => (isOnlinePage() ? insigniaIo() : null),
    character: () => characterIdOf(playerEntity),
    sectorOf: (mapId) => { const tw = _townOfMapId.get(mapId >>> 0); return tw ? rodneyBlight?.sectorAt(tw.px, tw.py) ?? null : null; },
  });
  let _farmPlaces = null;
  farmBook = createFarmBook({
    io: () => (isOnlinePage() ? insigniaIo() : null),
    character: () => characterIdOf(playerEntity),
    territory: () => companyTerritory,
    places: () => (_farmPlaces ??= [..._townOfMapId].filter(([, tw]) => tw.type === LOCATION_TYPES.HomeFarms).map(([mapId, tw]) => ({ mapId, px: tw.px, py: tw.py, name: tw.name || 'A farm', region: tw.region }))),
    climateAt: (px, py) => maps.getClimateIndex(px, py),
    here: () => playerTravelPixel(),
    realm: () => (realmSession ? (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }) : null), wallet: (region) => homeYardWallet(playerEntity, region),
  });
  farmingMode = createFarmingMode({ renderer, canvas, collider, built, getTexture, uploadRecord, uploadRecordFrame, state: () => state, farms: () => farmBook,
    viewAvailable: () => playerSpawned && _mode() === 'exterior',
    cam, feet: () => player.feetAt(), heightAt: (x, z) => heightAt(x, z), say: (s) => townTalk.say(s), show: (w) => townTalk.showOverlay(w), alive: () => frameAlive(_frameToken),
    available: () => walkMode && playerSpawned && _mode() === 'exterior' && playerEntity.health > 0 && !player.riding && !travelView?.active && !spyglass.up,
    blocked: () => townTalk.overlayActive || gamePaused() || !!modes?.hudCovered });
  garrisonPatrols = createGarrisonPatrols({
    built: () => built.values(),
    garrisons: () => (isOnlinePage() ? garrisonBook.all() : []),
    townPixel: (mapId) => _townOfMapId.get(mapId >>> 0) ?? null,
    fieldOf: (mapId) => (siegeFieldsByTown.get(mapId) ?? siegeFieldsByTown.get(mapId | 0) ?? siegeFieldsByTown.get(mapId >>> 0))?.field ?? null,
    renderer,
    frameCount: (rec, a) => personTex.get(a)?.getFrameCount(rec) ?? 1,
    draw: (person, batch, out, p) => {
      const pt = personTex.get(person.archive);
      if (!pt) return false;
      if (!renderer.textures.has(personTextureKey(person.archive, out.record, out.frame))) uploadRecordFrame(person.archive, out.record, out.frame);
      const sz = mobileBillboardSize(pt, out.record);
      const t = state.pixelTranslation(p.px, p.py);
      batch.archive = person.archive;
      batch.record = `${out.record}#${out.frame}`;
      batch.size = { w: out.flip ? -sz.w : sz.w, h: sz.h };
      batch.origin = [person.pos[0] + p.locOrigin[0] + t[0], person.pos[1] + t[1], person.pos[2] + p.locOrigin[2] + t[2]];
      return true;
    },
  });
  staffCommands = createStaffCommands({
    io: () => (isOnlinePage() ? insigniaIo() : null),
    relink: () => relinkGame(identityMinter, online, chatLinks?.values()),
    spawn: (mobileType) => _standLooseFoe(mobileType),
    entity: () => playerEntity,
    saved: () => surfacePlayer(),
  });
  heartbeat.add('greed', staffCommands.heartbeatPart());
  staffDock = createStaffDock({ io: () => (isOnlinePage() ? insigniaIo() : null), ready: () => walkMode && playerSpawned });
  lefay = createLefayMonument({
    renderer, getTexture, uploadRecord, billboardSize, collider: () => collider,
    site: () => {
      if (_mode() !== 'exterior') return null;
      for (const p of built.values()) {
        if (!p.lefay || !p.locOrigin) continue;
        const t = state.pixelTranslation(p.px, p.py, _lefayT);
        _lefaySite[0] = t[0] + p.locOrigin[0] + p.lefay.x; _lefaySite[1] = t[2] + p.locOrigin[2] + p.lefay.z;
        _lefaySite[2] = state.compensation[1];
        return _lefaySite;
      }
      return null;
    },
    groundAt: (x, z) => surfaceAt(x, z),
    eye: () => cam.pos, feet: () => (walkMode && playerSpawned ? player.feetAt() : null),
    tribute: () => playerEntity.lefayTribute, keep: (next) => { playerEntity.lefayTribute = next; },
    say: (text) => townTalk.say(text), midText: (text) => setMidScreenText(text),
    sound: () => audio.playOneShot(SOUND.SwingHighPitch, 0.4),
    restores: restoresSoFar,
  });
  const _poiRides = new Map();
  let poiLive = null;
  const { startPoiEditor } = createPoiEditorWorld({
    _mode, _teleportToPixel, arch, blocks, buildTravelMapWindow, built, cam, canvas, climbFeel, collider, cpuModels,
    csaRuntime, deepWaters, exteriorFoes, gamePaused, getGpuMesh, getTexture, keys, latch, palette, pipeline, player,
    playerTicker, pointerSurfaces, renderer, state, surfaceAt, townTalk, tvSeaY, walkMode,
    // `_frameToken` is declared later, so an early read throws and counts as alive.
    alive: () => { try { return frameAlive(_frameToken); } catch { return true; } },
    get _lastProj() { return _lastProj; },
    get _lastView() { return _lastView; },
    get _traveling() { return _traveling; },
    get groundEpoch() { return groundEpoch; },
    get modes() { return modes; },
    get playerSpawned() { return playerSpawned; }, set playerSpawned(v) { playerSpawned = v; },
    get poiDmCursor() { return poiDmCursor; },
    get poiEditor() { return poiEditor; }, set poiEditor(v) { poiEditor = v; },
    get poiEditorLeave() { return poiEditorLeave; }, set poiEditorLeave(v) { poiEditorLeave = v; },
    get poiFeed() { return poiFeed; }, set poiFeed(v) { poiFeed = v; },
    get poiHost() { return poiHost; },
    get poiTest() { return poiTest; }, set poiTest(v) { poiTest = v; },
    get spellsByIndex() { return spellsByIndex; },
    get travelView() { return travelView; },
  });
  const {
    _portSites, _portT, _wardenT, _yardSites, _yardT, cannonSmoke, climbLighthouse, mendAtYard, openYardBench,
    poiDmCursor, portBatchesInto, portBodies, portGlows, portLightsInto, wardenTownAt,
  } = createYardsPortsWorld({
    _mode, built, cam, canvas, CITY_LIGHT_COLOR_F32, cromwark, csaRuntime, gamePaused, hccRuntimeOn, hudCtx,
    livingTravelEnemies, lookFilter, navalRender, offerStreetPerson, player, pointerSurfaces, state,
    surfaceAt, townTalk, upkeep, walkMode,
    get _hccDirty() { return _hccDirty; }, set _hccDirty(v) { _hccDirty = v; },
    get modes() { return modes; },
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get portHost() { return portHost; },
    get travelView() { return travelView; },
  });
  createPoiHostWorld({
    _mode, _poiRides, _teleportToPixel, built, collider, exteriorFoes, getTexture, onlineCheckpoint, params, player,
    poiDmCursor, realmIoNow, realmSession, renderer, startPoiEditor, state, surfaceAt, townTalk, uploadRecord,
    uploadRecordFrame, walkMode,
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get poiFeed() { return poiFeed; },
    get poiHost() { return poiHost; }, set poiHost(v) { poiHost = v; },
    get poiLive() { return poiLive; }, set poiLive(v) { poiLive = v; },
    get poiTest() { return poiTest; },
  });
  createPortHostsWorld({
    _mode, _portSites, _portT, _yardSites, _yardT, built, cam, climbLighthouse, collider, getTexture, hcc, lightsOnAt,
    mendAtYard, minuteNow, openShipyard, openYardBench, player, renderer, state, surfaceAt, townTalk,
    uploadRecordFrame, walkMode,
    get merchantYards() { return merchantYards; }, set merchantYards(v) { merchantYards = v; },
    get modes() { return modes; },
    get playerSpawned() { return playerSpawned; },
    get portHost() { return portHost; }, set portHost(v) { portHost = v; },
  });
  // Per-frame work goes in host functions like this one, not inline in `frame`, to stay under the ceilings in
  // `tools/worldBudget.json`.
  function portFrame() { try { portHost?.frame(); } catch (e) { console.warn('[port] the port', e?.message ?? e); } }
  const { eventPillar, nodeGlintPass, partyLayerAt, raidSites, raidSmoke } = createRaidsWardenWorld({
    _mode, _townOfMapId, _wardenT, built, cam, campToScene, campToWire, cityGuards, enchantFeet, exteriorFoes,
    getTexture, hcc, hccRuntime, heightAt, myParkKey, playerTravelPixel, renderer, state, surfaceAt, townTalk, upkeep,
    uploadRecordFrame, wardenTownAt,
    get _loading() { return _loading; },
    get online() { return online; },
    get social() { return social; },
    get wagonWarden() { return wagonWarden; }, set wagonWarden(v) { wagonWarden = v; },
    get wardenShows() { return wardenShows; }, set wardenShows(v) { wardenShows = v; },
  });
  const eliteDungeonPresence = createEliteDungeonPresence({ gl: renderer.gl, book: () => (isOnlinePage() ? eliteDungeonBook : null), location: (r, l) => maps.getLocation(r, l), translation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z), pixel: () => playerTravelPixel(), outside: () => _mode() === 'exterior' });
  let _walkAwayAt = -Infinity;
  const {
    PARTY_REST_FAR_SECONDS, PARTY_REST_RADIUS, campFeet, campRest, cancelPartyRestStart, distanceToPartyAccount,
    markPartyRestSpent, nearAccount, nearPartyMembers, partyCompass, partyFrame, partyMarkers, partyMateLevels,
    partyNear, partyOnMaps, partyPlaceName, partyRestFollowTick, partyRestGate, partyRestHere, partyRoundActive,
    partySize, partyTravelJourney, restTogether, restsWithParty, strangerRestGate, walkNow,
  } = createPartyWorld({
    _hiddenPeers, _isPlayerInTownStrict, _musicLocationType, cam, collider, csaAboard, duelEnemyNear, exteriorFoePool,
    fastTravelTo, gamePaused, hourRezOpen, keptKills, locationIndex, outdoorRestDeps, player, playerTicker,
    playerTravelPixel, pointerSurfaces, rescueLink, runEncounterTick, socialLink, state, townTalk, travelViewAllowed,
    travelViewRouteTo, travelViewWalkTo, tvLocationAt, tvPlaceSummary, tvSay, tvSceneOf, tvWater, veilRefused,
    walkMode, wildTeleportRefused, wildWalkRow, worldMoveBusy,
    get _cancelSeen() { return _cancelSeen; }, set _cancelSeen(v) { _cancelSeen = v; },
    get _deadMark() { return _deadMark; },
    get _partyComposedAt() { return _partyComposedAt; }, set _partyComposedAt(v) { _partyComposedAt = v; },
    get _partyMapSender() { return _partyMapSender; },
    get _partyPingTry() { return _partyPingTry; }, set _partyPingTry(v) { _partyPingTry = v; },
    get _partyPose() { return _partyPose; }, set _partyPose(v) { _partyPose = v; },
    get _partyRestGateRefusedAt() { return _partyRestGateRefusedAt; }, set _partyRestGateRefusedAt(v) { _partyRestGateRefusedAt = v; },
    get _partyRestJustStartedAt() { return _partyRestJustStartedAt; }, set _partyRestJustStartedAt(v) { _partyRestJustStartedAt = v; },
    get _partyRestReady() { return _partyRestReady; }, set _partyRestReady(v) { _partyRestReady = v; },
    get _partyRestReadyAt() { return _partyRestReadyAt; }, set _partyRestReadyAt(v) { _partyRestReadyAt = v; },
    get _partyRestVoteOrigin() { return _partyRestVoteOrigin; }, set _partyRestVoteOrigin(v) { _partyRestVoteOrigin = v; },
    get _rezOut() { return _rezOut; },
    get _walkCleared() { return _walkCleared; }, set _walkCleared(v) { _walkCleared = v; },
    get _walkLead() { return _walkLead; }, set _walkLead(v) { _walkLead = v; },
    get _walkMine() { return _walkMine; }, set _walkMine(v) { _walkMine = v; },
    get _walkStopWhy() { return _walkStopWhy; }, set _walkStopWhy(v) { _walkStopWhy = v; },
    get bountyHost() { return bountyHost; },
    get chatLog() { return chatLog; },
    get chatNotice() { return chatNotice; },
    get legacyHost() { return legacyHost; },
    get modes() { return modes; },
    get online() { return online; },
    get partyPing() { return partyPing; },
    get partyTravel() { return partyTravel; },
    get peersNear() { return peersNear; },
    get playerSpawned() { return playerSpawned; },
    get social() { return social; },
    get travelOptions() { return travelOptions; },
    get wagonRiders() { return wagonRiders; },
  });
  function partyTripFare(to, opts) {
    const pop = new TravelPopUpWindow({ x: to.x, y: to.y }, {
      ...travelFareDeps(),
      getPlayerPixel: playerTravelOrigin,
      getClimateIndex: (x, yy) => maps.getClimateIndex(x, yy),
      locationSummary: () => travelLocationSummaryAt(mapDict, to.x, to.y),
    });
    pop.speedCautious = !!opts?.speedCautious; pop.sleepModeInn = !!opts?.sleepModeInn; pop.travelShip = !!opts?.travelShip;
    pop.enforceShipRestriction();
    pop.refresh();
    return {
      opts: { speedCautious: pop.speedCautious, sleepModeInn: pop.sleepModeInn, travelShip: pop.travelShip },
      computed: { ...pop.trip, minutes: guildFastTravel(playerEntity, pop.trip.minutes) },
      afford: pop.enoughGoldCheck(),
      coinsShort: (pop.deps.gold?.() ?? 0) >= pop.trip.totalCost && (pop.deps.goldPieces?.() ?? 0) < pop.trip.piecesCost,
      unwell: diseaseCount(playerEntity) + poisonCount(playerEntity) > 0,
    };
  }
  function withNightfall(text) { const nf = worldNightfallText(); return nf ? `${text} ${nf}` : text; }
  function sayWithNightfall(text) { townTalk.say(text); const nf = worldNightfallText(); if (nf) townTalk.say(nf); }
  function partyTravelRefusal() {
    if (poiTest?.active()) return t('poi.test.noTravel', 'Stop the POI test before you travel.');
    if ((modes?.mode ?? 'exterior') !== 'exterior') return PARTY_TRAVEL_TEXT.inside;
    if (!(playerEntity.health > 0) || worldMoveBusy()) return PARTY_TRAVEL_TEXT.off;
    if (duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear()) return travelEnemiesLine();
    const nowMin = Math.floor(skyMinutes());
    const sun = (careerFastTravelBlock(playerEntity, nowMin) ?? racialFastTravelBlock(playerEntity, nowMin))?.text ?? null;
    return sun ? withNightfall(sun) : null;
  }
  partyTravel = createPartyTravel({
    social: () => social,
    gathered: () => nearPartyMembers(),
    nearLeader: (row) => nearAccount(row.acct, row.p),
    here: () => playerTravelPixel(),
    outdoors: () => (modes?.mode ?? 'exterior') === 'exterior',
    alive: () => playerEntity.health > 0,
    busy: () => gamePaused(),
    moving: () => worldMoveBusy() || !!travelControlUI?.isShowing,
    journeying: () => worldMoveBusy(),
    refusal: () => partyTravelRefusal(),
    fare: (to, opts) => partyTripFare(to, opts),
    canAfford: (c) => totalGoldAmount(playerEntity) >= c.totalCost && goldAmount(playerEntity) >= (c.piecesCost ?? 0),
    myToggles: () => travelMapPopUpState(),
    feet: () => { const wc = state.worldCoords(walkMode ? player.pos : cam.pos); return { x: wc.x / SCENE_MAP_RATIO, z: wc.z / SCENE_MAP_RATIO }; },
    radius: PARTY_REST_RADIUS,
    placeName: (to, fallback) => partyPlaceName(to, fallback),
    prompt: (rows, onYes, onNo) => { const box = new YesNoBoxWindow({ rows, onYes, onNo }); townTalk.showOverlay(box); return box; },
    closePrompt: (box) => { if (box.done) return; box.onYes = null; box.onNo = null; box.answer(false); },
    say: (text) => chatNotice(text),
    mid: (text, seconds = PARTY_REST_FAR_SECONDS) => setMidScreenText(text, seconds),
    tabOpen: () => !!socialPanel?.showing?.('party'),
    travel: (pick, opts, computed) => partyTravelJourney(pick, opts, computed),
    openMap: () => toggleTravelMap(),
    clock: () => performance.now(),
    relayOk: () => !!socialLink()?.partyTravelOk,
    poseDirty: () => { _partyComposedAt = -Infinity; },
  });
  createBountyHostWorld({
    _bountyDungeonPixels, _bountyGraveyardPixels, _bountyLocPixels, _spawnSalt, _standBountyDungeonPack,
    _standBountyPack, exteriorFoes, gamePaused, locationIndex, maps, params, player, playerAfloat, playerTicker,
    playerTravelPixel, saveSoon, townTalk, walkMode,
    get bountyHost() { return bountyHost; }, set bountyHost(v) { bountyHost = v; },
    get modes() { return modes; },
    get playerSpawned() { return playerSpawned; },
    get social() { return social; },
    get travelOptions() { return travelOptions; },
    get woods() { return woods; },
  });
  const legacyRemainsStand = createRemainsStand({
    pool: () => ((modes?.mode ?? 'exterior') === 'exterior' ? droppedLoot : (modes?.droppedPool?.() ?? null)),
    feetOf: legacyRemainsFeet,
    pixelKeyOf: (place) => (place?.mode === 'exterior' && place.pixel ? `${place.pixel.x},${place.pixel.y}` : null),
    icon: REMAINS_FLAT,
    label: (r) => LEGACY_TEXT.remainsName(r.name),
  });
  const legacyFaces = createFaceLoader({ fetchBytes, palette });
  const _legacyInheriting = new Map();
  if (legacyRealmRead) {
    if (!legacyRealmHeard) status('Reading the family');
    await legacyRealmRead;
  }
  legacyHost = createLegacyHost({
    entity: playerEntity,
    residentNow: (id) => residentOfId(id, livingTownOfId),
    storage: () => appStorage(),
    tab: () => tabStorage(),
    on: () => legacyOn(),
    online: () => isOnlinePage(),
    now: () => Math.floor(playerTicker.classicMinutes),
    own: () => Math.floor(playerTicker.ownMinutes),
    here: legacyHere,
    town: (h) => (h && h.mode !== 'dungeon' && h.loc && isTownEntry({ locationType: h.locationType }) ? { region: h.region, loc: h.loc, ...(h.mapId != null ? { mapId: h.mapId } : {}) } : null),
    nearestTown: (h) => {
      if (!h) return null;
      const hit = nearestTown(maps.getRegion(h.regionIndex), h.region, h.pixel) ?? nearestTownAnywhere(maps, REGION_NAMES, h.pixel);
      return hit ? { region: hit.region, loc: hit.loc } : null;
    },
    gold: () => legacyGold(playerEntity),
    say: (line) => townTalk.say(line),
    boot: (search) => { legacyBoot(search); },
    search: () => location.search,
    loadCharacter: (cid) => {
      if (legacyRealmLine) {
        if (legacyRealmRoster && !legacyRealmRoster.has(String(cid))) return false;
        legacyBoot(realmBootSearch(location.search, String(cid), BOOT_DOOR_KEYS));
        return true;
      }
      const key = newestSaveOf(enumerateSaves().info, cid);
      if (key < 0) return false;
      releaseUnloadGuard();
      location.replace(`${location.pathname}${loadSearch(location.search, key)}`);
      return true;
    },
    saveNow: () => (legacyFirstSave ? legacyFirstSave() : !!(modes ? modes?.quickSaveNow(QUICK_SAVE_NAME, { quiet: true }) : worldQuickSave(QUICK_SAVE_NAME, { quiet: true }))),
    inFight: () => duelEnemyNear() || areEnemiesNearby((modes?.mode ?? 'exterior') === 'exterior' ? exteriorFoePool() : (modes?.insideFoes?.() ?? [])) || navalHostileNear(),
    payEstate: (n) => legacyAddItem(playerEntity.items ??= [], letterOfCredit(n)),
    giveItems: (items) => { for (const it of items) legacyAddItem(playerEntity.items ??= [], it); },
    killer: () => { const e = playerHarmMark(); return e ? (e.revenant?.name ?? e.displayName ?? (Number.isInteger(e.mobileType) ? enemyDisplayName(e.mobileType) : null)) : null; },
    atPlace: legacyAtPlace,
    openRemains: legacyOpenRemains,
    letGoRemains: () => legacyRemainsStand.clear(),
    carried: legacyCarried,
    atRest: legacyAtRest,
    askRest: (name, yes) => {
      if (townTalk.overlayActive && !townTalk.overlayDone) return false;
      townTalk.showOverlay(new YesNoBoxWindow({ rows: [`Lay ${name} to rest here?`], onYes: () => { yes(); computeEntityMods(playerEntity); }, onNo: () => {} }));
      return true;
    },
    heldHouses: () => (isOnlinePage() ? (realmSession ? _legacyOnlineHomes : null) : (playerEntity.houses ?? []).filter((h) => (h?.buildingKey | 0) > 0 && deedStands(h))),
    heldHousesWhole: () => isOnlinePage(),
    inheritHouse: legacyInheritHouse,
    regards: () => livingRelations, regardDay: livingRegardDay, sky: () => skyMinutes(),
    killerOf: (cid, ownAt) => revenantKillerOf(cid, ownAt), inheritFoe: (rec) => inheritRevenant(playerEntity, rec),
    stored: (f) => { legacyRealmLine?.push(f); },
    tombstone: (why, o) => (realmSession ? realmSession.die(why, o) : false), raiseDeath: (at) => (realmSession ? realmSession.raise(at) : { ok: true }),
    realmId: () => realmSession?.id ?? null,
    look: () => composeLook(playerEntity),
    houseHere: () => { const b = (modes?.mode ?? 'exterior') === 'interior' ? modes?.interiorBuilding : null; return b?.buildingKey > 0 && b.townMapId ? { mapId: b.townMapId >>> 0, buildingKey: b.buildingKey } : null; },
    hasSave: (cid) => (legacyRealmLine ? !legacyRealmRoster || legacyRealmRoster.has(String(cid)) : newestSaveOf(enumerateSaves().info, cid) >= 0),
    livingWorld: () => livingWorldOn(),
    templeOf: () => { const b = (modes?.mode ?? 'exterior') === 'interior' ? modes?.interiorBuilding : null; return b?.buildingType === TALK_BUILDING_TYPES.Temple ? (b.townMapId >>> 0) : null; },
    askWed: (name, house, done) => {
      if (townTalk.overlayActive && !townTalk.overlayDone) return false;
      townTalk.showOverlay(new YesNoBoxWindow({ rows: [`Be wed to ${name} here, before the gods?`], onYes: () => {
        townTalk.showOverlay(new YesNoBoxWindow({ rows: [`Will ${name.split(' ')[0]} take the name ${house}?`], onYes: () => done(true), onNo: () => done(false) }));
      }, onNo: () => {} }));
      return true;
    },
    takeItem: (it) => { for (const k of ['items', 'wagonItems', 'bagItems']) if (Array.isArray(playerEntity[k])) playerEntity[k] = playerEntity[k].filter((x) => x !== it); },
  });
  setDeathListener('projectLegacy', () => legacyHost?.onDeath());
  setFamilyProvider({
    on: () => legacyOn(),
    family: () => legacyHost?.family ?? null,
    lived: () => legacyHost?.lived() ?? 0,
    past: () => legacyHost?.past ?? null,
    faces: legacyFaces,
    switchRefusal: (id) => legacyHost?.switchRefusal(id) ?? 'none',
    switchTo: (id) => legacySaid(legacyHost?.switchTo(id) ?? { ok: false }),
    mantleRefusal: () => legacyHost?.mantleRefusal() ?? 'none',
    passMantle: () => legacySaid(legacyPassMantle()),
    hall: () => listFamilies(appStorage()),
    date: (m) => legacyDateText(m),
    inWorld: () => legacySettings().familyInWorld && livingWorldOn(),
    livingWorld: () => livingWorldOn(),
    markHome: (h) => !!legacyHost?.markHome(h),
    adoptionOffers: () => legacyHost?.adoptionOffers() ?? [],
    adoptionRefusal: () => legacyHost?.adoptionRefusal() ?? 'Not here.',
    adopt: (spec) => legacyHost?.adopt(spec) ?? { ok: false, why: 'Not here.' },
    familySeatHere: () => legacyHost?.familySeatHere() ?? null,
    moveFamilySeat: () => legacyHost?.moveFamilySeat() ?? { ok: false, why: 'Not here.' },
    choice: () => playerEntity.legacyChoice ?? null,
    online: () => isOnlinePage(),
  });
  if (params.has('legacyborn')) legacyHost.takeBorn(params.get('legacyborn'));
  _legacyMade(legacyHost);
  const craftWrits = createCraftWritHost({ player: () => playerEntity, session: () => realmSession, checkpoint: () => onlineCheckpoint(), saved: () => saveSoon.changed(), book: () => profBook });
  const hallsHere = () => new Set((townTalk.directory ?? []).map((b) => b.bunnyHall).filter(Boolean));
  const { openHomeVendorWindow, vendorBoardHost, vendorCollectGold, vendorItemStats, vendorMarketOpen, vendorNameOf, vendorReachable, vendorRegionHere, vendorTake, vendorTownOf, vendorWaypointOn } = createVendorHost({
    _townOfMapId, maps, marketBook, marketDrop, marketGoods, marketHubs, marketMint, marketPutBack, marksBook,
    noticeBook, playerTravelPixel, profBook, showNoticeWindow, townTalk,
    checkpointGateOpen,
    get social() { return social; },
  });
  setVendorPage({
    shown: () => vendorMarketOpen() && marketBook.goldOk === true,
    mine: () => marketBook.myVendors(), search: (region) => vendorReachable(region),
    patronName: (pt) => livingPatronName(pt),
    regionHere: vendorRegionHere, regionNames: REGION_NAMES, nameOf: vendorNameOf, townOf: vendorTownOf, stats: vendorItemStats,
    picture: (it, wake) => itemPicture(it, { onReady: wake }),
    take: (row) => vendorTake(row), collectGold: vendorCollectGold,
    waypoint: vendorWaypointOn, waypointKey: () => vendorWaypointKey(), waypoint0: () => vendorWaypoint(), clearWaypoint: () => clearVendorWaypoint(),
  });
  function partyWalkBegin(dest) {
    const prev = _walkLead;
    _walkLead = null;
    if (!social?.party || !social.leads?.() || !socialLink()?.partyWalkOk) return;
    const gathered = social.others().filter((m) => memberPresent(m) && distanceToPartyAccount(m.acct) <= PARTY_WALK_RADIUS_M);
    _walkLead = walkBegin(prev, dest, walkNow(), gathered.length);
    _walkCleared = travelOptions?.cleared ?? 0;
  }
  setMasterSkillsGate(() => ((modes?.mode ?? 'exterior') === 'dungeon' ? MASTER_SKILLS_DUNGEON_TEXT : null));
  const _partyMapSender = createPartyMapSender();
  partyPing = createWorldPartyPing({
    now: () => social?.now?.() ?? Date.now(),
    pressed: () => pressed(latch.edge, keys, 'PartyPing'),
    blocked: () => gamePaused() || !playerSpawned,
    mode: () => modes?.mode ?? 'exterior',
    identity: () => modes?.roomIdentity?.() ?? null,
    pixel: () => playerTravelPixel(),
    collider: () => csaModeCollider(),
    feet: () => player.feetAt?.() ?? player.pos,
    worldOf: (p) => { const wc = state.worldCoords(p); return { x: wc.x, y: p[1] - state.compensation[1], z: wc.z }; },
    sceneOf: (pg) => { const [x, z] = state.localFromWorld(pg.x, pg.z); return [x, pg.y + state.compensation[1], z]; },
    sound: () => { try { audio.playOneShot(SOUND.MakeItem, 0.275); } catch { } },
    navMesh: () => modes?.dungeonCtx?.navMesh?.() ?? null,
    actions: () => modes?.dungeonCtx?.actions ?? null,
    ground: (x, z) => surfaceAt(x, z),
    subject: (eye, dir, reach) => pingSubject(eye, dir, {
      collider: csaModeCollider(), reach,
      foes: (modes?.mode ?? 'exterior') === 'exterior' ? exteriorFoePool() : (modes?.insideFoes?.() ?? []),
      objects: (modes?.mode === 'interior' ? modes?.interiorCtx?.actions?.objects : modes?.mode === 'dungeon' ? modes?.dungeonCtx?.actions?.objects : null) ?? null,
      look: modes?.pingLook?.() ?? null,
      crowd: pingCrowd(eye, dir, reach, _talkPersons(), openPeers(peersNear(), isPartyMate).filter(crowdDrawnHere), (p) => mobilePersonName(p?.person?.nameNPC), (p) => peerName(p?.id), csaModeCollider()),
    }),
    buildings: () => modes?.buildingBoxes?.() ?? [],
    project: frameProject.front,
    travel: () => !!travelView?.active,
    author: () => (typeof playerEntity?.name === 'string' ? playerEntity.name : ''),
    mateName: (acct) => social?.party?.members?.find((m) => m.acct === acct)?.name ?? '',
  });
  let _pingHeard = 0, _pingRangAt = -Infinity, _chimeHeard = 0, _chimeAt = -Infinity;
  const _peerHeights = new Map();
  const peerHurtAt = new Map();
  const peerConjured = createPeerConjured({ engine: () => (modes?.mode === 'dungeon' ? modes?.dungeonCtx?.conjured : null) ?? magic.conjured, toWire: (q) => sceneToOnline(q), toScene: (p) => onlineToScene(p), me: () => ({ feet: player.pos, radius: CAPSULE_RADIUS, height: player.height }), moveTo: (p) => player.spawn(p[0], p[1], p[2]) });
  const peerFxPlayer = createPeerFxPlayer({
    toScene: (p) => onlineToScene(p),
    play: {
      flinch: (id) => { peerHurtAt.set(id, performance.now() / 1000); },
      blow: ({ at, bloodIndex, share }) => {
        audio.play3d(hitSoundFor({}), at, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        (modes?.liveHitEffects?.() ?? hitEffects).showBloodSplash(bloodIndex, at, null, bloodHit(share, { maxHealth: 1 }));
      },
      hurt: ({ at, share }) => {
        audio.play3d(hitSoundFor({}), at, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        (modes?.liveHitEffects?.() ?? hitEffects).showBloodSplash(0, at, null, bloodHit(share, { maxHealth: 1 }));
      },
    },
  });
  let _peerCandleLights = [];
  const _peerLightPhase = new Map();
  peerMenuReader = createPeerMenuReader({ onFire: () => openPeerMenu(), enabled: () => !!social && !gamePaused() });
  hudCtx.socialInteract = socialInteract;
  const effectVfx = createEffectVfxHost({ renderer, self: () => (playerSpawned ? { feet: player.feetAt(), height: player.height, entity: playerEntity } : null), foes: () => (_mode() === 'exterior' ? [...cityGuards.guards, ...exteriorFoes.foes] : _insidePool()), peerAt: (d) => (_veils.has(d.id) || !d.shown ? null : onlineToScene(d.shown)), off: () => !!travelView?.active });
  const _auraWearers = [], _auraDraw = [], _auraPool = new Map(), _auraLights = [];
  const auraPassOf = compiledPass(renderer.gl, [], () => new AuraRingRenderer(renderer.gl), (e) => console.warn('[online] the aura would not build', e?.message ?? e));
  const { outsideView } = await createOutsideViewWorld({
    _mode, built, cam, chatNotice, CITY_LIGHT_COLOR_F32, deepWaters, drawDeepWatersFloors, drawDeepWatersSurfaces,
    ecoDraw, lightsOnAt, minuteNow, onlineHomes, pipeline, player, renderer, saveSoon, sky, snowCover, state,
    townTalk, waterOn, weatherTerms, worldLightAnimator,
    get _lightT() { return _lightT; },
    get _litRanges() { return _litRanges; }, set _litRanges(v) { _litRanges = v; },
    get _sceneLights() { return _sceneLights; },
    get _waterRows() { return _waterRows; },
    get _waterU() { return _waterU; },
    get online() { return online; },
    get witches() { return witches; }, set witches(v) { witches = v; },
  });
  // `var`, not `const`: code above this line reads `modes?.` and sees undefined until it is assigned.
  var modes = createWorldModes({
    mine: mineDoors,
    climbFeel: staffFollow.indoors(climbFeel, player, cam),
    outsideView,
    grabLook: () => { setCursorActive(false); requestLook(canvas); },
    seatedPeers: () => seatedPeerFeet(),
    cardOnline: { ok: () => !!online?.holdemOk, send: (w) => !!online?.sendHoldem(w), id: () => online?.id ?? null, welcomes: () => online?.holdemWelcomes ?? 0, room: () => online?.room ?? null },
    cardStakes,
    gambitOnline: { ok: () => !!online?.gambitOk, send: (w) => !!online?.sendGambit(w), id: () => online?.id ?? null, now: () => Date.now() + _sharedOffsetMs, welcomes: () => online?.holdemWelcomes ?? 0 },
    iliacOnline: { ok: () => !!online?.iliacOk, send: (w) => !!online?.sendIliac(w), id: () => online?.id ?? null, now: () => Date.now() + _sharedOffsetMs, welcomes: () => online?.holdemWelcomes ?? 0 },
    iliacRanked: {
      why: () => (!realmSession ? 'Only a realm character can play ranked games.' : !iliacDoor.me() ? 'Sign in to play ranked.' : iliacDoor.guest() ? iliacRefusalText('ranked-needs-account') : null),
      vouch: async (deck) => {
        if (!realmSession) return { ok: false, why: 'Only a realm character can play ranked games.' };
        // With `read: true`, a lost answer reports as offline instead of unknown.
        const r = await realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), read: true, call: (realm) => iliacDoor.deck({ character: characterIdOf(playerEntity), realm, deck }) });
        if (r?.ok && typeof r.data?.order === 'string') return { ok: true, order: r.data.order };
        return { ok: false, why: iliacRefusalText(r?.error, r?.card) };
      },
      board: () => iliacDoor.board(),
    },
    iliacClaims,
    gambitSeason: { board: () => gambitDoor.board() },
    gambitClaims,
    sailingCabin: sailingCabins,
    caravanRoom: caravanRooms,
    linkedBankCabin: () => readBankCabinLink(playerEntity.boatCabinLink),
    enterLinkedBankCabin: () => enterLinkedBankCabin(),
    weatherIndoors: () => {
      if (weatherOverride) return;
      const p = playerTravelPixel(), e = built.get(`${p.x},${p.y}`);
      sampleWeatherIndoors(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(p.x, p.y), [...fieldOfPixelLocal(p.x, p.y, TERRAIN_SIZE / 2, TERRAIN_SIZE / 2), e ? altitudeOfWorldY(e.location ? e.avgY : e.centerHeight) : null], climateAt);
    },
    restandSceneHeight: (y, x, z, was) => restandHeight(y - state.compensation[1], x, z, was) + state.compensation[1],
    weaponPose: () => weaponPoseOf(weaponRig.playerWeapon),
    applyWeaponPose: (p) => applyWeaponPose(weaponRig.playerWeapon, p),
    partyRestGate: () => partyRestGate(),
    questBoxHoldsFoes: () => _questBoxHoldsFoes(),
    markPartyRestSpent: () => markPartyRestSpent(),
    cancelPartyRestStart: () => cancelPartyRestStart(),
    partyRestHere: () => partyRestHere(),
    strangerRestGate: () => strangerRestGate(),
    campRest,
    onEnemyBreak: () => { playerEntity._restEnemyBreakAt = performance.now(); },
    canceledByFollower: () => checkCanceledByFollower(),
    extraBillboards: () => [...(remotePlayers?.batches() ?? []), ...(peerRiders?.batches() ?? []), ...(peerWalkers?.batches() ?? []), ...(gateCourt?.batches() ?? []), ...(sdSpoilsPool?.batches() ?? []), ...(csaOn() && !modes?.sailingCabin ? csa.batches() : []), ...((modes?.mode ?? 'exterior') === 'dungeon' ? arenaBouts.batches() : [])],
    drawModeMeshes: () => { if (csaOn() && !modes?.sailingCabin) { csa.draw(renderer); csaDrawParticlesOpaque(); } },
    csaDrawParticlesBlended: () => { if (csaOn() && !modes?.sailingCabin) csaDrawParticlesBlended(); },
    modeLights: () => (csaOn() && !modes?.sailingCabin ? csa.lights(cam.pos) : []),
    csaActivationPick: (eye, dir) => csaActivationPick(eye, dir),
    csaActivate: (pick) => csaActivate(pick),
    livingBillboards: () => (livingIndoors?.batches() ?? []),
    drawLivingBodies: (canvas, proj, view, eye, dt) => { livingIndoors?.drawBodies(canvas, proj, view, eye, dt); },
    cardRegularBillboards: () => cardRegularBodies?.batches() ?? [],
    drawCardRegulars: ({ proj, view, eye }) => cardRegularBodies?.draw(canvas, { proj, view, eye }),
    cardRegulars: (list, dt, eye) => {
      if (!list?.length) { if (cardRegularBodies) { cardRegularBodies.destroy(); cardRegularBodies = null; } _cardBarks = []; return; }
      cardRegularBodies ??= makeFamilyBodies();
      cardRegularBodies.begin();
      for (const m of list) cardRegularBodies.stand(m.res, m.feet, m.yaw, false, m.st);
      cardRegularBodies.end(dt, eye);
      _cardBarks = list.filter((m) => m.say).map((m) => ({ id: m.res.id, name: m.res.name, feet: m.feet, text: m.say }));
    },
    livingInteriorWitnesses: () => livingIndoors?.seats() ?? [],
    livingPersonsAct: (eye, dir, nearer) => !!livingIndoors?.size && townTalk.tryActivate(eye, dir, livingIndoors.seats(), Math.min(nearer, modes?.interiorCollider?.raycast(eye, dir, 80) ?? Infinity)),
    vampireBeds: createVampireBeds({ entity: playerEntity, mode: getInteractionMode, now: ownMinutes, showBox: (b) => showQuestBox(b), showWindow: (w) => mountWindow(w), say: (l) => townTalk.say(l), onCrime: () => _crimeResponse(), region: () => _questRegionIndex(),
      building: () => { const b = modes?.interiorBuilding; const town = b && !modes?.interiorCtx?.ownedRoom ? livingTownOfMap(b.townMapId ?? 0) : null; return town ? { key: b.buildingKey, town } : null; } }),
    livingSpeech: ({ proj, view, eye, dt }) => livingRoomLines(proj, view, eye, dt),
    csaDrawWindWidget: () => csaDrawWindWidget(),
    csaOnPlayerDeath: () => { if (csaRuntime) csaCall(() => csaRuntime.OnPlayerDeath()); },
    csaFrame: (dt, axes) => { _csaAxes = axes; csaFrame(dt); },
    onTransitionInterior: () => { navalStow(); csaOnTransition(); navalTransition('in'); },
    onTransitionExterior: () => { navalStow(); csaOnTransition(); navalTransition('out'); },
    raidLate: (quest, f) => raidAshore.late(quest, f),
    gateCourtLights: () => gateCourt?.lights() ?? [],
    gateBoss: () => gateCourt?.target() ?? null,
    gateFloor: () => { _gateFloor.xa = gateLink?.state()?.xa ?? _gateFloor.none; _gateFloor.now = Date.now() + _sharedOffsetMs; return _gateFloor; },
    onBossHit: (hit) => !!gateCourt?.hit(hit),
    onBossTrap: (trap) => !!gateCourt?.trapped(trap),
    bossTrapNow: () => gateCourt?.trapNow?.() ?? null,
    gateCrystals: () => gateCourt?.crystalTargets() ?? null,
    onCrystalHit: (hit) => !!gateCourt?.crystalHit(hit),
    gateHost: () => gateCourt?.hostTargets() ?? null,
    onHostHit: (hit) => !!gateCourt?.hostHit(hit),
    arenaRival: () => arenaRivalBody(),
    wildBodies: () => wildBodiesNow(),
    wildStrike: (id, weapon, swing, o) => wildStrikeOut(id, 'melee', weapon, swing, 0, o),
    wildSpellMarks: () => wildSpellMarks(), wildSpellOut: (id, sp) => wildSpellOut(id, sp),
    onArenaHit: (hit) => !!arenaOnline?.hit(hit),
    spoilTargets: () => floorPool()?.targets() ?? null,
    spoilName: (key) => floorPool()?.nameOf(key) ?? null,
    spoilContents: (key) => floorPool()?.contentsOf(key) ?? null,
    takeSpoil: (key) => !!floorPool()?.pick(key),
    sdLampDim: () => (sdFightLink ? sdLampDimInto(sdFightLink.state(), sdFightLink.now(), _sdLampDim) : null),
    sdRealmLights: () => {
      const lit = sdSpoilsPool?.lights() ?? NO_SD_LIGHTS, fx = sdFx && sdFightLink ? sdFx.lights(sdFightLink.now()) : NO_SD_LIGHTS;
      const stone = sdEndingStoneLight(modes?.sdRealmSlot?.() ?? null, deadlandsSeconds(), _sdStoneLight);
      const hearts = modes?.dungeonCtx?.sdRemnantLights?.() ?? NO_SD_LIGHTS;
      if (!fx.length && !stone && !hearts.length) return lit;
      _sdHourLights.length = 0;
      for (let i = 0; i < hearts.length; i++) _sdHourLights.push(hearts[i]);
      for (let i = 0; i < lit.length; i++) _sdHourLights.push(lit[i]);
      for (let i = 0; i < fx.length; i++) _sdHourLights.push(fx[i]);
      if (stone) _sdHourLights.push(stone);
      return _sdHourLights;
    },
    drawGateBackdrop: ({ proj, view }) => {
      const d = deadlandsPass();
      if (d?.draw(proj, view, _courtSea, deadlandsSeconds(), courtFogNow(), skyGain(renderer._fogColor, COURT_FOG.color))) renderer.markForeignPass();
    },
    drawSdSky: ({ proj, view }) => {
      const p = sdSkyPassOf();
      p?.paint(deadlandsSeconds(), courtFogNow(), sdSkyLookNow(), renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight]);
      if (p?.draw(proj, view, deadlandsSeconds(), courtFogNow(), skyGain(renderer._fogColor, SD_REALM_FOG.color), sdSkyClockNow())) renderer.markForeignPass();
    },
    drawSdRift: ({ proj, view, eye, end }) => {
      const sky = sdSkyPassOf(), pass = sdRiftPassOf(), fog = courtFogNow(), inHour = modes?.sdRealmSlot?.() != null;
      if (sky && !inHour) sky.paint(deadlandsSeconds(), _sdHollowHaze, sdSkyLookNow(), renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight]);
      if (sky) { _sdRiftSky.map = sky.map.texture; _sdRiftSky.seconds = deadlandsSeconds(); _sdRiftSky.gain = inHour ? skyGain(renderer._fogColor, SD_REALM_FOG.color) : 1; }
      const look = end.sdEndLook?.(eye, sky ? _sdRiftSky : null, minuteNow() / 60);
      const through = end.sdThroughLook?.(eye, sky ? _sdRiftSky : null, minuteNow() / 60) ?? null;
      sdVeilAim(proj, view, sdVeilModelOf(eye, through, look));
      let drew = !!sky && !inHour;
      for (const l of sdRingsFarFirst(eye, through, look)) if (l && pass?.draw(proj, view, l, fog, renderer.lightingLane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic)) drew = true;
      if (sdHaloPassOf()?.draw(proj, view, end.sdEndHalos?.() ?? [], fog, renderer.lightingLane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) drew = true;
      if (drew) renderer.markForeignPass();
    },
    drawGateBodies: (canvas, proj, view, eye, dt) => { gateCourt?.drawBodies(canvas, proj, view, eye, dt); },
    drawGateCourt: ({ proj, view, eye }) => {
      const fog = courtFogNow();
      const told = gateCourt?.drawPass(proj, view, eye, performance.now() / 1000, fog);
      const glow = skyGain(renderer._fogColor, COURT_FOG.color);
      const lived = deadlandsPass()?.drawLife(proj, view, _courtCentre, deadlandsSeconds(), fog, glow, _courtBeds, renderer.worldViewportPx?.[3]);
      if (told || lived) renderer.markForeignPass();
    },
    drawSdTelegraph: ({ proj, view, eye }) => { const t = performance.now() / 1000, fog = courtFogNow(); const blows = !!sdBlows?.drawPass(proj, view, eye, t, fog), lines = !!sdSpoilsPool?.drawPass(proj, view, eye, t, fog); const motes = !!sdMotesPassOf()?.draw(proj, view, deadlandsSeconds(), fog, skyGain(renderer._fogColor, SD_REALM_FOG.color), renderer.worldViewportPx?.[3]); const sparks = !!(sdFx && sdFightLink && sdFx.draw(renderer.gl, proj, view, eye, sdFightLink.now(), fog, renderer.worldViewportPx?.[3])); const beams = sdFightLink ? sdBeamDraws(sdFightLink.state(), sdFightLink.now(), _sdBeamDraws) : NO_SD_BEAMS; const beam = beams.length > 0 && !!sdBeamPassOf()?.draw(beams, proj, view, eye, t, fog); const reads = drawSdArenaReads(proj, view, fog); if (blows || lines || motes || sparks || beam || reads) renderer.markForeignPass(); },
    deadlandsSeconds: () => deadlandsSeconds(),
    staffTeleportHeld: () => staffTeleportHeld,
    canVisitPrivateRoom: () => !seatOut() && isStaff(_staffGlyphs) && !!chatLinks.get('world')?.staffTeleportOk,
    gateVeil: () => gateVeil,
    gateRefusal: (g) => (!online?.gateOk || online?.terminal || (!!gatePortentsOf(g.day) && !online?.portentsOk) ? GATE_TEXT.notYet
      : Number.isFinite(gateLink?.fellAt(g.day)) ? GATE_NO_TEXT['the gate is closing']
        : !gateAdmits(g.day, Date.now() + _sharedOffsetMs) ? GATE_TEXT.sealed : null),
    drawPeerNames: ({ proj, view, eye }) => drawPeerNames(proj, view, eye),
    drawCompanionBars: ({ proj, view, eye }) => navalCrewBars(proj, view, eye),
    drawPeerBodies: ({ proj, view, eye }) => drawPeerBodies(proj, view, eye),
    drawLootLines: ({ proj, view, eye, finds }) => {
      if (lootLines.draw(finds, proj, view, eye, performance.now() / 1000, { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze })) renderer.markForeignPass();
    },
    peerLights: (o) => peerTorchLights(o),
    drawDungeonBanners: ({ banners, proj, view, eye }) => {
      if (banners?.length && bannerPass?.draw(banners, proj, view, new Float32Array(eye), performance.now() / 1000, {
        light: { sunDir: renderer._lightDir, amb: renderer._ambient, sunCol: renderer._sunColor, sunScale: renderer._sunScale, moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonCol: renderer._moonColor },
        wind: 0,
        fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, haze: renderer._haze, focus: renderer._focus },
      })) renderer.markForeignPass();
    },
    drawVeiledPeerBodies: () => drawVeiledPeerBodies(),
    peerHoverPick: () => _hoverPeerPick(cam.pos, socialFwd()),
    peerHoverName: (key) => peerHoverName(key),
    allyTarget: allyTargetPick,
    castAtAlly: castAtAllyDoor,
    fallenTarget: (eye, dir, reach) => fallenTargetPick(eye, dir, reach),
    raiseFallen: (f) => raiseFallenDoor(f),
    rescueTarget: (eye, dir, reach) => allyTargetPick(eye, dir, reach), rescuePeer: (id) => rescueLink.send(id),
    plaquePeerAct: (eye, dir) => plaquePeerAct(eye ?? cam.pos, dir ?? socialFwd()),
    pointerSurfaceUp: () => pointerSurfaces.size > 0,
    wildDungeonGate: (hit, fromLoad) => wildDungeonGate(hit, fromLoad),
    wildDungeonElite: () => wildDungeonIsOpenHere(),
    wildHallRing: () => wildHallHere()?.ring ?? 0,
    eliteDungeonMark: (dfLocation) => { const e = isOnlinePage() && dfLocation ? eliteDungeonBook?.at(dfLocation.regionIndex, dfLocation.locationIndex) : null; if (e) { dfLocation.eliteDungeon = e; dfLocation.elite = true; } },
    wildHallEpoch: () => { const h = wildHallHere(); return h ? (_wdunEpoch.get(h.key) ?? 0) : 0; },
    wildNoBank: () => { if (!wildHere()) return false; townTalk.say('There are no banks in the mountains.'); return true; },
    wildNoHouse: () => { if (!wildHere()) return false; townTalk.say('No house is for sale in the Wrothgarian Mountains.'); return true; },
    onDungeonLeave: () => { if (_wdunInside) wdunLeft(false); const n = handOverRoomFoes(); if (n) console.info(`[foes] handed ${n} quest foe(s) at the dungeon's door`); doorToken.leaving(); gatherHost?.leaveDungeon(); worldPublish(performance.now(), true); },   // WORLD1: the room's memory goes out while the dungeon still stands; QUEST-PARTY phase 3c: my shared quest's foes to the party who stay   // DOOR-TOKEN: the cell outside's token, if the walk to the door did not mint it
    onSetDungeon: (ctx) => ohAbyss?.onDungeonSet(ohDungeonOf(ctx)),
    onTransitionDungeonInterior: (ctx) => { navalStow(); ohAbyss?.onDungeonEntered(ohDungeonOf(ctx)); csaOnTransition(); dungeonTierSay(); navalTransition(); },
    onFailedTransition: () => { ohAbyss?.onTransitionFailed(); },
    onTransitionDungeonExterior: () => { navalStow(); ohAbyss?.onDungeonExited(); csaOnTransition(); navalTransition(); },
    onEnemySpawn: (rec) => { const d = ohDungeonOf(modes?.dungeonCtx); if (d) ohAbyss?.onEnemySpawned(d, d.foeView(rec)); },
    abyssPresentation: (ctx) => {
      const fog = ohAbyss && ctx?.abyss?.waterFog?.();
      if (!fog) return null;
      const p = ohAbyss.presentation({ fogColor: [...fog.color].slice(0, 3).concat(1), dungeonAmbient: [...DUNGEON_AMBIENT, 1] }, getFloat('Enhancements', 'DungeonAmbientLightScale', 0, 1));
      return p ? { ...p, fogColor: p.fogColor.slice(0, 3) } : null;
    },
    onInteriorLeave: () => { const n = handOverRoomFoes(); if (n) console.info(`[foes] handed ${n} foe(s) at the building's door`); doorToken.leaving(); worldPublish(performance.now(), true); },   // WORLD6a: and a building's while the building still stands; QUEST-PARTY phase 3b: my foes there to the players who stay   // DOOR-TOKEN: and the street's token
    interiorFoesNet: () => (online ? {
      room: () => online?.room ?? null,
      inRoom: (k) => online?.inRoom?.(k) ?? false,
      selfId: () => online?.id ?? null,
      peers: peersNear,
      now: () => performance.now(),
      staleMs: FOES_STALE_MS,
      onPeerHit: (hit, fate) => hitSend({ ...hit, own: 1 }, fate),
      grants,
      toWire: (feet) => [feet[0], feet[1] - state.compensation[1], feet[2]],
      toScene: (p) => [p[0], p[1] + state.compensation[1], p[2]],
    } : null),
    grants: () => (online ? grants : null),
    foesQuestShare: () => partyOnlyQuestShare(questShareSeam),
    onFoeHit: (hit, fate) => hitSend(hit, fate),
    onActions: actSend,
    // Resetting `_worldPublishedAt` lets the next world publish go out at once.
    onLootClaimed: () => { _worldPublishedAt = -Infinity; },
    partyLevels: () => partyMateLevels(),
    roomHost: () => online?.host ?? null,
    peers: peersNear,
    postItem: (text, item) => postItemInChat(text, item), linkItem: (item) => linkItemInChat(item), canPostItem: () => canPostItemInChat(),
    partyNear: () => partyOnMaps(), professionMarks: (feet) => professionMarks(feet),
    allyMarks: (sp) => allyMarksNear(sp),
    companionBodies: () => [...crewAshore.bodies(), ...revenantAshore.bodies(), ...necro.bodies(), ...thralls.bodies()],
    openCompanionPack: (rec) => openCompanionPack(rec),
    openRevenantFate: (rec) => openRevenantFate(rec),
    shakeCamera: (k) => betterAmbience.weaponKick(k),
    selfId: () => online?.id ?? null,
    dungeonAuthority,
    dungeonEntryHold,
    // `onDungeonSpawned` fires only for spawned dungeons; `onDungeonCleared` fires for any dungeon, so
    // `_noteSpawnCleared` checks the location.
    onDungeonSpawned: () => { const p = playerTravelPixel(); _spawnSeen(`${p.x},${p.y}`); },
    onDungeonCleared: _noteSpawnCleared,
    spawnLedger: () => _spawnLedger,
    legacyWillRise: () => legacyHost?.willRise() ?? false,
    legacyRiseLine: () => { const o = legacyHost?.deathOutcome(); return o?.kind === 'rise' ? o.line : null; },
    dungeonOnline: () => onlineOn,
    superRift: (s) => sdRiftOf(s),
    superRiftLook: (s) => sdRiftLookOf(s),
    sdWayBack: () => sdWayBack(),
    sdWayHome: () => sdWayHome(),
    sdHomeAt: () => sdHomeAt(),
    sdHomeAge: () => sdHomeAge(),
    sdTurn: (i, a) => !!online?.sendSdTurn?.(i, a),
    sdSay: (t, rank) => sdSay(t, rank),
    sdHallWord: () => sdHallWord(),
    sdCastBack: () => sdCastBack(),
    egBoss: () => egClient?.fight()?.target() ?? null,
    egBossHit: (hit) => !!egClient?.fight()?.hit(hit),
    egRifts: () => egClient?.fight()?.riftTargets() ?? null,
    egRiftHit: (hit) => !!egClient?.fight()?.riftHit(hit),
    egHost: () => egClient?.fight()?.hostTargets() ?? null,
    egHostHit: (hit) => !!egClient?.fight()?.hostHit(hit),
    egBatches: () => egClient?.batches() ?? [],
    egLights: () => { _egLightList.length = 0; for (const L of egClient?.lights() ?? NO_EG_LIGHTS) _egLightList.push(L); for (const L of sdSpoilsPool?.lights() ?? NO_EG_LIGHTS) _egLightList.push(L); return _egLightList; },
    drawEgFight: ({ proj, view, eye }) => { const t = performance.now() / 1000, fog = courtFogNow(); const a = !!egClient?.drawPass(proj, view, eye, t, fog), b = !!sdSpoilsPool?.drawPass(proj, view, eye, t, fog); if (a || b) renderer.markForeignPass(); },
    drawEgSky: ({ proj, view, eye }) => { if (egClient?.drawSky(proj, view, eye, deadlandsSeconds(), courtFogNow(), skyGain(renderer._fogColor, egHallFog(modes?.egHallCircle?.()).color))) renderer.markForeignPass(); },
    egWayHome: () => egClient?.wayHome(),
    ketch: () => ketch,
    drawKtFight: ({ proj, view, eye, fog }) => { if (ketch?.drawPass(proj, view, eye, performance.now() / 1000, fog ?? courtFogNow())) renderer.markForeignPass(); },
    egCastBack: () => egClient?.castBack(),
    egWitness: () => !!egClient?.witnessing(),
    egWitnessEye: (v, dt, cast) => egWitnessEye(v, dt, cast),
    egGateOpen: (h) => !!egClient?.gateOpen(h),
    sdFight: () => sdFightLink,
    sdFightIn: () => !!online?.sendSdIn?.(playerEntity.level),
    sdBlow: (k, f) => !!online?.sendSdBlow?.(k, f),
    sdHollowDoors: (h) => sdHollowDoorsOf(h),
    duelHolds: () => duelEnemyNear(),
    onlineRespawn: () => { if (legacyDeathReset()) return true; if (!(_deathWasOnline ?? _onlineWorldSession())) return false; respawnOnlinePlayer(); return true; },
    exteriorSubmerged: () => !!dwPlayer?.submerged,
    activateDir: () => _tapDir,
    activateLockOnly: () => _tapLockOnly,
    profDungeonEntered: (ctx) => {
      if (!gatherHost) return;
      const id = ctx?.profIdentity?.();
      gatherHost.enterDungeon({
        id: id?.id ?? null, climate: id?.climate ?? null, region: id?.region ?? null, wall: (m, b) => ctx.veinWall(m, b),
        stand: (a, r, s, c, o) => ctx.standProfFlats(a, r, s, c, o), drop: (b) => ctx.dropProfFlats(b),
      });
    },
    profPress: () => gatherHost?.press() ?? false,
    profClick: () => profClickPress(),
    profHoverPick: (ray) => gatherHost?.hoverHit?.(ray) ?? null,
    profHoverName: (key) => gatherHost?.hoverName?.(key) ?? null,
    profNeed: () => gatherHost?.sayNeed() ?? false,
    profActTool: () => gatherHost?.handTool() ?? null,
    profActing: () => gatherHost?.acting() ?? false,
    profClickTaken: (down) => gatherHost?.clickTaken(down) ?? false,
    currentRegionIndex: () => _questRegionIndex(),
    climateIndex: () => maps.getClimateIndex(playerTravelPixel().x, playerTravelPixel().y),
    survivalEnv: () => survivalEnvNow(),
    fieldCook: () => fieldCookNow(),
    currentLocation: () => _questLoc(),
    activateDown: () => _tapArmed > 0,
    lockToggle: (foe) => lockOn.toggle(foe),
    unlockOn: () => { lockOn.unlock(); touch?.setLockDot(null); },
    stickAxes: () => touch?.axes() ?? gamepad?.axes() ?? null,
    reportFrame: (proj, view) => {
      _lastProj = proj; _lastView = view;
      if (touch) {
        const _dp = _lockChest ? projectToScreen(_lockChest, _canvasSize().w, _canvasSize().h, proj, view, worldViewportRect(_canvasSize().w, _canvasSize().h)) : null;
        touch.setLockDot(_dp && _dp.front ? _dp.x : null, _dp?.y);
      }
    },
    transferToCemetery: transferToCemeteryArm,
    cancelRest: cancelRestArm,
    onTeleport: (action) => teleportPrompt(action),
    standLooseFoe: (mobileType, opts) => _standLooseFoe(mobileType, opts),
    canvas, renderer, player, cam, keys, latch, blocks,
    gps: { locationType: () => _musicLocationType(), inLocationRect: () => _musicInLocationRect() },
    buildingDirectory: () => {
      const loc = _questLoc();
      if (!loc) return null;
      const px = built.get(`${playerTravelPixel().x},${playerTravelPixel().y}`);
      return {
        buildings: px?.locBlocks ? locationBuildings(loc.exterior?.buildings ?? [], px.locBlocks, { locationIndex: loc.locationIndex ?? 0 }) : [],
        mapId: loc.mapTableData?.mapId ?? 0,
        regionIndex: loc.regionIndex ?? 0, townBlocks: homeTownBlocks(loc),
        locationName: loc.name ?? '',
        regionName: maps.getRegionName(loc.regionIndex ?? 0) ?? '',
        portTownAndUnknown: loc.exterior?.exteriorData?.portTownAndUnknown ?? 0,
      };
    },
    spawnCityGuards: (immediate) => _spawnGuards(!!immediate),
    encounterTick: () => runEncounterTick(walkMode && playerSpawned ? player.pos : cam.pos),
    cameraRecoilReset: () => cameraRecoiler.reset(),
    onGuardHit: (dmg, apply, hit) => arrestFlow.onGuardHit(dmg, apply, hit),

    questBridge,
    inTownLocation: () => isPlayerInTown(_musicLocationType()),
    questSceneCtx: () => ({ mapId: _questLoc()?.mapTableData?.mapId ?? 0, locationIndex: _questLoc()?.locationIndex ?? 0 }),
    onlineHomes,
    homesApi,
    seatShopFactor: (b) => seatEdicts.shopFactor(b),
    townShopFactor: (b, mode) => townEcon.shopFactor(b, mode, seatEdicts.shopFactor(b)),
    guildId: () => { const g = guildBook; if (g?.stale?.()) g.refresh().catch(() => {}); return g?.guild?.id ?? null; },
    chapterHere: (faction) => {
      const px = playerTravelPixel();
      const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
      const c = Number.isInteger(region) ? chapterSheet?.chapterOf(faction, region) ?? null : null;
      if (c?.patron && guildBook?.stale?.()) guildBook.refresh().catch(() => {});
      return c;
    },
    chapterSeatRank: (faction) => seatRankHere(faction),
    chapterRoll: (faction) => {
      const px = playerTravelPixel();
      const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
      const c = Number.isInteger(region) ? chapterSheet?.chapterOf(faction, region) ?? null : null;
      const title = c ? chapterRollTitle(faction, region) : null;
      return title ? { title, lines: [...chapterRollLines(faction, c), ...chapterSeasonLines(faction, /** @type {number} */ (region), c)] } : null;
    },
    rollPace: (f) => rollPaceOf(rollTracker, f, Math.floor(Date.now() / 1000)),
    hallOfRecords: {
      here: (mapId) => !!seatHere(mapId),
      read: async (mapId) => {
        const seat = seatHere(mapId);
        if (!seat || !seatBook) return null;
        return hallOfRecordsRead(seat);
      },
    },
    seatHall: {
      here: (mapId) => {
        const seat = seatHere(mapId);
        const g = seat?.tier === 'palace' ? seat.holder?.guild ?? null : null;
        if (!g?.id) return null;
        const mine = guildBook?.guild ?? null;
        const member = seatHallOf(seat, mine?.id ?? null);
        return { key: seat.key, name: g.name ?? '', member, keeper: member && hallMay(Number(mine?.rank), 'decorate') };
      },
      crown: (mapId) => {
        const seat = seatHere(mapId);
        const g = seat?.tier === 'crown' ? seat.holder?.guild ?? null : null;
        if (!g?.id) return null;
        return { key: seat.key, name: g.name ?? '', member: seatHallOf(seat, guildBook?.guild?.id ?? null), heraldry: seatBannerOf(seat) };
      },
    },
    homeVendor: { open: (o) => openHomeVendorWindow(o) },
    courtDoor: createCourtDoor({ entity: playerEntity, seats: () => courtSeatsHere(), open: (c) => mountWindow(openCourtWindow({ entity: playerEntity, clan: c.clan, seat: c.name, now: () => Math.floor(playerTicker.ownMinutes), seats: () => courtSeatsHere() })) }),
    haven: { rows: () => havenDoorRows(playerEntity), open: () => mountWindow(openHavenWindow({ entity: playerEntity, now: () => Math.floor(playerTicker.ownMinutes) })) },
    guestbookApi: homesApi,
    bardStage,
    tavernSocial,
    playerFestivals,
    guildHall: {
      info: () => {
        const g = guildBook;
        if (!g) return null;
        if (g.stale()) g.refresh().catch(() => {});
        const v = g.guild;
        return v ? { name: v.name, rank: v.rank, hall: !!v.hall, treasury: v.treasury } : null;
      },
      buy: (o) => (guildBook ? guildBook.buyHall(o) : Promise.resolve({ ok: false, error: 'no-guild' })),
      setEntry: (e) => (guildBook ? guildBook.setHallEntry(e) : Promise.resolve({ ok: false, error: 'no-guild' })),
      sell: (at) => (guildBook ? guildBook.sellHall(at) : Promise.resolve({ ok: false, error: 'no-guild' })),
      openStores: () => socialPanel?.openGuild?.('vault') === true,
      openBoard: (name) => openGuildBoard(name),
    },
    homeLayoutsHeard: () => !homeLayoutsOnline || (_homeLayoutsApplied && !worldDataPacksMissing().length),
    homeTownsMissing: () => homeLayoutsOnline && worldDataPacksMissing().length > 0,
    hearHomeLayouts,
    holdRealmDeed: onlineHomes ? (d) => holdGrantedDeed(d) : null,
    marks: marksBook,
    gearUpgradeRid: mintMarksRid, gearBalance: toldBalance,
    accountVault: () => accountVault,
    accountVaultPack: () => ({ pack: () => (playerEntity.items ??= []), refuses: (it) => !!packTradeRefusal(it, playerEntity) }),
    saveSoon: () => saveSoon.changed(),
    homeDecor,
    accountCharacters: homesApi ? async () => { const r = await realmList(realmIoNow()); return r.ok ? r.characters : []; } : null,
    decorCharacter: () => characterIdOf(playerEntity),
    realmAct: realmSession ? (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }) : null,
    societyCall: realmSession ? (path, body) => accountCall(realmIoNow(), path, { ...body, character: characterIdOf(playerEntity), realm: realmSession?.id ?? null }) : null,
    societyKit: realmSession ? (body, gold) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), needsAnswer: true,
      reserve: () => { playerEntity.goldPieces = Math.max(0, (playerEntity.goldPieces ?? 0) - gold); return () => { playerEntity.goldPieces = (playerEntity.goldPieces ?? 0) + gold; }; },
      call: (at) => accountCall(realmIoNow(), '/v1/society/kit', { ...body, ...at, character: characterIdOf(playerEntity) }) }) : null,
    societyStores: () => { void profBook?.refresh?.({ force: true }); void marksBook?.refresh?.(); },
    favorBuy: realmSession ? (body, apply) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), needsAnswer: true, apply, call: (at) => accountCall(realmIoNow(), '/v1/tavern/favor', { ...body, ...at }) }) : null,
    bardAct: realmSession ? (body, apply) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), needsAnswer: true, apply, call: (at) => accountCall(realmIoNow(), '/v1/bards/service', { ...body, ...at }) }) : null,
    bardHomes: homesApi ? async () => { const r = await homesApi.mine(); return (r?.ok ? r.data?.homes ?? [] : []).filter((h) => !h.deed).map((h) => ({ mapId: h.mapId, buildingKey: h.buildingKey, title: h.title ?? '', town: _townOfMapId.get(h.mapId >>> 0)?.name ?? '' })); } : null,
    tavernAct: realmSession ? (body, apply) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), needsAnswer: true, apply, read: body.op === 'read', call: (at) => accountCall(realmIoNow(), '/v1/tavern/service', { ...body, ...at }) }) : null,
    partyNames: () => (social?.others?.() ?? []).map((m) => m.name).filter((n) => typeof n === 'string' && n.length > 0),
    npcSession,
    talkSave: { mill: rumorMill, tree: topicTree, session: npcSession },
    onQuestRestored: () => { _questStarted = true; },
    layoutPinsLoaded: (extras) => applyLayoutPins(extras).catch((e) => console.warn('[layout] pins on a dungeon load:', e?.message ?? e)),
    // This key must match the one `undiscoverBuildingHere` builds above.
    discoveryLocationId: () => `${_questLoc()?.regionIndex ?? -1}:${_questLoc()?.name ?? ''}`,
    questBuildingSource,
    openTeleportMap,
    openImmersiveMap,
    travelEnemiesNearby: () => duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear(),
    get travelEnemiesText() { return travelEnemiesLine(); },
    makeInventory: (extra) => (inventoryDoorReady() ? makeInventoryWindow(extra) : null),
    quickUse: (n, rig) => quickUse(n, rig),
    quickSwap: (rig) => quickSwap(rig),
    quickOffHand: () => quickOffHand(),
    quickSpell: () => quickSpell(),
    abortRestForEnemySpawn: () => {
      ambushNight();
      if (townTalk.overlay?.isRestWindow) townTalk.overlay.abortForEnemySpawn?.();
    },
    makeCharSheet: (doors) => (charSheetDoorReady() ? makeCharSheetWindow(doors) : null),
    makeJournal: (mode) => makeJournalWindow(mode),
    partyMembers: () => partyMembersHere(),
    shareQuest: (uid, questName, displayName) => shareQuestWithParty(uid, questName, displayName),
    pageShare: () => pageShareHere(),
    questCanFindPlace: (regionName, name) => canFindPlace(maps, mapDict, regionName, name),
    questLocationName: () => _questLoc()?.name ?? '',
    useMagicItem: (item) => useMagicItem(item),
    setTransportMode: (mode) => setTransportModeHere(mode),
    horseCart: hccRuntimeOn,
    savesHeld: () => !!poiTest?.active(),
    onPreTransition: () => { poiTest?.end('door'); const n = handOverFoes(); if (n) console.info(`[foes] handed ${n} foe(s) at the door`); doorToken.entering(); },   // AUDIT PSCALE1 NET-3: a door out of the open country hands my foes to the players outside   // DOOR-TOKEN: and the room behind it has its token minted while the place builds
    horseCartSave: () => hccRuntime.getSaveData(),
    deepCleared: (loc, stops, entry) => livingDeepCleared(loc, stops, entry),
    openLivingDiver: (rec) => (livingWorldOn() && rec?.living ? !!livingDivers?.offers(rec, () => modes?.dungeonCtx?.hudSay?.(`${firstNameOf(rec.living.res?.name ?? '')}: "Keep your blade up down here."`)) : false),
    outerCampsSave: () => camps.snapshot(campToRecord),
    outerCampsLoad: (extras) => standSavedOuterCamps(extras),
    horseCartLoad: (rec) => { hccRuntime.handleStartLoad(); upkeep.reset(); if (rec) hccRuntime.restoreSaveData(rec); },
    modSaveRecords: () => modSaveRecords(),
    // Runs before `restorePlayer`, ahead of the save's player data.
    modStartLoad: () => { crewAshore.clear(); clearSworn(); if (csaRuntime) csaCall(() => csaRuntime.OnStartLoad()); },
    modSaveLoad: (modData) => { restoreModSaveRecords(modData, csaModLoadFailed); },
    modLoaded: () => { if (csaRuntime) csaCall(() => csaRuntime.OnLoad()); },
    pauseQuestMessages: () => questBridge?.machine.getAllQuestLogMessages() ?? [],
    pauseQuestLog: () => questBridge?.questLog() ?? { active: [], finished: [] },
    repairQuests: () => questBridge?.repair?.() ?? null,
    journalClean: () => questBridge?.journalClean ?? null,
    revealLocation, revealMap: () => useHooks.revealMap(),
    openCompany: () => {
      const t0 = performance.now();
      const tryOpen = () => {
        if (socialPanel?.openGuild?.() === true) return;
        if (performance.now() - t0 < 2000) requestAnimationFrame(tryOpen);
        else townTalk.say(t('bguild.adv.companyLater', 'The Company ledger cannot be opened right now. Try again in a moment.'));
      };
      tryOpen();
      return true;
    },
    openHallBoard: (focus) => { const p = playerTravelPixel(); return openNoticeBoard(noticeTownOf(p.x, p.y), [], focus); },
    openBounties: () => { const p = playerTravelPixel(); return bountyHost?.openBoard({ px: p.x, py: p.y, name: noticeTownOf(p.x, p.y)?.name ?? '' }) ?? false; },
    scryWhere,
    magic, spellsByIndex: () => spellsByIndex,
    townTalk,
    voxelfolk: params.has('voxelfolk'),
    foes: !params.has('nofoes'),
    playerClass: params.has('class') ? Number(params.get('class')) : undefined,
    playerSpell: params.has('spell') ? Number(params.get('spell')) : undefined,
    playerWeapon: params.get('weapon') ?? undefined,
    paint: params.has('paint'),
    piece: params.has('piece') ? Number(params.get('piece') || 102) || 102 : 0,
    pipeline: { ...pipeline, arch, palette },
    doorTargets: () => buildingDoors.map((e) => ({
      ...e, door: shiftedDoor(e), localDoor: e.door,
      ...arenaDoorTarget(e),
    })),
    arenaHerald: () => arenaHerald(),
    arenaRecruiter: (role) => arenaGate.recruiter(role),
    arenaBookmaker: () => arenaGate.bookmaker(),
    makeArenaWindow: (page) => arenaGate.windowOverlay(arenaOnline?.inSession?.() ? 'bouts' : page),
    arenaJoined: () => arenaGate.joined() || !!arenaOnline?.inSession?.(),
    arenaHall: () => arenaGate.hall(),
    arenaHallPlaques: () => arenaGate.plaques(),
    arenaPractice: () => {
      if (arenaBouts.holds() || arenaBouts.pending()) return false;
      arenaBouts.ask({ where: 'pit', kind: 'practice', next: practiceBout(playerEntity.arenaLadder) });
      return true;
    },
    arenaBusy: () => arenaBouts.holds() || !!arenaBouts.pending(),
    arenaPlayerSpare: () => arenaBouts.playerSpare(),
    arenaHolds: () => arenaBouts.holds(),
    arenaFloorBanners: () => arenaBouts.floorBanners(), drawSky: (yaw, pitch, fov, aspect, vp) => { sky.draw(yaw, pitch, fov, aspect, vp, minuteNow(), playerTicker.classicMinutes, skyMinutes()); renderer.markForeignPass(); },
    arenaLanding: () => {
      const at = arenaHeraldAt();
      if (!at) return null;
      const x = at[0], z = at[2] + 2.5;
      const y = heightAt(x, z);
      return Number.isFinite(y) ? { pos: [x, y, z], normal: [0, 0, 1] } : null;
    },
    arenaCity: () => { try { return maps.getLocation(ARENA_REGION, ARENA_LOCATION); } catch { return null; } },
    gateArenaSite: (g) => {
      const ci = maps.getClimateIndex(g.px, g.py);
      const climateType = getWorldClimateSettings(ci).climateType;
      const site = gateOmen?.current?.()?.site;
      const mine = site?.day === g.day;
      return { climateBase: climateType, season: INTERIOR_SEASON, climate: { worldClimate: ci, climateType }, regionIndex: mine ? site.region : -1, regionName: mine ? site.regionName : '' };
    },
    gateLanding: (g) => gateLandingFor(g, { pixelTranslation: (px, py) => state.pixelTranslation(px, py), heightAt: (x, z) => heightAt(x, z) }),
    dungeonStartSite: () => {
      const p = playerTravelPixel();
      const key = `${p.x},${p.y}`;
      const dfLocation = locationIndex.get(key) ?? null;
      if (!dfLocation?.hasDungeon) return null;
      return { dfLocation, climateBase: getWorldClimateSettings(maps.getClimateIndex(p.x, p.y)).climateType, season: INTERIOR_SEASON, group: key, door: null, dfBlock: null, recordIndex: -1 };
    },
    doorGeneration: () => doorGeneration,
    quickSave: (saveName, opts) => worldQuickSave(saveName, opts),
    loadRebuilds: (snap) => ohAbyss?.loadRebuilds(snap?.modData?.[OCEAN_HOLES_VENDOR] ?? null) ?? false,
    loadSave: (key) => worldQuickLoad(key != null ? { key } : {}),
    quickLoad: () => worldQuickLoad(),
    relock: () => requestLook(canvas),
    loadingPrevented: () => !!online,
    timers: timersSource,
    post: postSource,
    season: seasonBook.source,
    playerName: () => playerEntity.name, playerId: () => playerEntity.characterId ?? null,
    saveAs: (saveName) => worldQuickSave(saveName),
    loadKey: (key) => worldQuickLoad({ key }),
    npcTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.npcs?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (const pn of p.npcs) {
          if (!pn.active) continue;
          out.push({ ...pn, x: pn.x + t[0], y: pn.y + t[1], z: pn.z + t[2] });
        }
      }
      return out;
    },
    graveTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.graves?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (const g of p.graves) out.push({ min: [g.box[0] + t[0], g.box[1] + t[1], g.box[2] + t[2]], max: [g.box[3] + t[0], g.box[4] + t[1], g.box[5] + t[2]], loc: `g${p.px},${p.py}`, key: String(g.n) });
      }
      return out;
    },
    activateGrave: (g, mode) => activateGrave(g, mode),
    lampClaim: _accountLamp ? () => _accountLamp.claim() : undefined,
    lampAccount: _accountLamp ? () => _accountLamp.account() : undefined,
    monumentTargets: () => lefay?.targets() ?? [],
    activateMonument: (key, mode, verb) => lefay?.activate(key, mode, verb) ?? false,
    yardTargets: () => merchantYards?.targets() ?? [],
    activateYard: (key, mode, verb) => merchantYards?.activate(key, mode, verb) ?? false,
    portTargets: () => portHost?.targets() ?? [],
    activatePort: (key, mode, verb) => portHost?.activate(key, mode, verb) ?? false,
    witches,
    farmDoor: createFarmDoor({ farms: () => farmBook, say: (s) => townTalk.say(s), show: (w) => townTalk.showOverlay(w), begin: (f) => farmingMode.enter(f) }),
    boardTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.boards?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        const bountyAt = p.location ? boardSplitOf(p) : new Set();
        const noticeTown = noticeBook && p.location ? noticeTownOf(p.px, p.py, bountyAt.size > 0) : null;
        p.boards.forEach((b, i) => {
          out.push({
            min: [b.box[0] + t[0], b.box[1] + t[1], b.box[2] + t[2]],
            max: [b.box[3] + t[0], b.box[4] + t[1], b.box[5] + t[2]],
            ...(bountyAt.has(i) ? { bounty: { px: p.px, py: p.py, name: p.location } } : {}),
            ...(!bountyAt.has(i) && noticeTown ? { notice: noticeTown, named: noticeBook.open === true } : {}),
          });
        });
      }
      return out;
    },
    buildingTargets: () => {
      const out = [];
      for (const p of built.values()) {
        if (!p.buildings?.length) continue;
        const t = state.pixelTranslation(p.px, p.py);
        for (const bl of p.buildings) {
          out.push({
            ...bl, pixelKey: `${p.px},${p.py}`,
            aabb: {
              min: [bl.aabb.min[0] + t[0], bl.aabb.min[1] + t[1], bl.aabb.min[2] + t[2]],
              max: [bl.aabb.max[0] + t[0], bl.aabb.max[1] + t[1], bl.aabb.max[2] + t[2]],
            },
          });
        }
      }
      return out;
    },
    bulletinBoardNews: () => rumorMill.getNewsOrRumorsForBulletinBoard(),
    openBountyBoard: (town) => (!bunnyGuildsOn() ? bountyHost?.openBoard(town) ?? false : townTalk.say(hallsHere().has(BOARD_HOMES.bounties) ? t('bguild.moved.bounties', 'Bounties are posted at the Hunters\' Lodge in this town.')
      : t('bguild.moved.noBounties', 'There is no Hunters\' Lodge here. Bounties are posted in towns that have one.')), true),
    openNoticeBoard: (town, rumour) => openNoticeBoard(town, rumour),
    baseCollider: () => collider,
    buildingDataForDoor: (hit) => {
      if (!hit?.pixelKey) return null;
      const dfLoc = locationIndex.get(hit.pixelKey);
      const p = built.get(hit.pixelKey);
      if (!dfLoc || !p?.locBlocks || !p.locOrigin) return null;
      // The position comes from the hit's own matrix, not from a door-list lookup.
      const m = (hit.pixelLocal ? hit.door : hit.localDoor).matrix;
      setLastLocationKeyTo(dfLoc.regionIndex, dfLoc.locationIndex ?? 0);
      const d = buildingDataForDoor(dfLoc.exterior.buildings, p.locBlocks, {
        dfBlock: hit.dfBlock, recordIndex: hit.recordIndex,
        position: [m[12] - p.locOrigin[0], m[13] - p.locOrigin[1], m[14] - p.locOrigin[2]],
      }, { locationIndex: dfLoc.locationIndex ?? 0 });
      if (!d) return null;
      return { ...d, regionIndex: dfLoc.regionIndex, townMapId: (dfLoc.mapTableData?.mapId ?? 0) >>> 0, townBlocks: homeTownBlocks(dfLoc), name: townTalk.directory.find((e) => e.buildingKey === d.buildingKey)?.name ?? '' };
    },
  });
  registerPlace((at) => ({ climateIndex: maps.getClimateIndex(state.current.x, state.current.y), underground: modes.mode === 'dungeon',
    season: modes.mode === 'interior' ? INTERIOR_SEASON : snowCover.footSeason(at, season),
    dungeonWall: modes.mode === 'dungeon' ? modes.dungeonCtx?.wallTexture?.(at) ?? null : null }));
  wireOwnerClock([exteriorFoes, cityGuards], modes, () => online?.status === 'open' && online.othersHere > 0);
  setAmbientTextHost({
    paused: () => gamePaused(),
    say: (text, seconds) => townTalk.say(text, seconds),
    insideBuilding: () => _mode() === 'interior',
    where: () => {
      const inside = modes?.insideContext?.() ?? { insideDungeon: false, dungeonType: 255 };
      const px = playerTravelPixel();
      return {
        insideDungeon: inside.insideDungeon,
        dungeonType: inside.dungeonType,
        inLocationRect: _musicInLocationRect(),
        locationType: _musicLocationType(),
        isDay: !isNight(minuteNow()),
        climateIndex: maps.getClimateIndex(px.x, px.y),
        weather: currentWeather(),
      };
    },
  });
  let _loadedGame = false;
  if (params.has('classicload') && peekPendingClassicSave()) {
    status('importing the classic save');
    await classicLoadBoot();
    _loadedGame = true;
  } else if (params.has('load')) {
    _loadedGame = true;
    status('loading the saved game');
    const snap = bootSnap();
    bootSnapRead = null;
    await worldQuickLoad({ ...bootLoadPick, snap });
  } else if (combatPreviewStart) {
    if (walkMode && isPrivateersHold(startLoc) && spawnOutsideHold()) {
      playerSpawned = true;
      dwTeleported(performance.now() / 1000);
      csaOnTeleport();
    }
  } else if (params.has('classic') && getBool('Startup', 'StartInDungeon') && startLoc.hasDungeon) {
    status('entering the dungeon');
    const entered = await modes.startInDungeon({ holdOpen: true });
    if (!entered) console.warn('[world] no dungeon entrance at the start cell; starting outside');
    if (entered) playerSpawned = true;
  }
  _bootLoaded = true; if (testRoomOffline) townTalk.say(TEST_ROOM_OFFLINE_TEXT);
  if (realmRefused) townTalk.say(REALM_OFFLINE_TEXT);
  if (realmBoot?.restored && realmBoot.missed) townTalk.say(REALM_RESTORED_TEXT);
  if (realmBoot?.stranded) townTalk.say(realmStrandedText());
  if (releveled) townTalk.say(LEVELING_CROSS_LINE.switched);
  for (const line of reclaimLines(realmGiven)) townTalk.say(line);
  for (const line of loanAmnestyLines(loansForgiven)) townTalk.say(line);
  for (const line of empireAccountLines(empireFolded)) townTalk.say(line);
  if (!_loadedGame) mwViewNewGame((modes?.mode ?? 'exterior') !== 'exterior');
  if (!_loadedGame) hccRuntime.handleNewGame();
  if (!_loadedGame) upkeep.reset();
  if (!_loadedGame) newGameModSaveRecords();
  legacyHost?.afterBoot();
  if (legacyRealmLine) legacyOnlineHomesRead();
  registerExteriorAutomapConsoleCommands({ isPlayerInside: () => (modes?.mode ?? 'exterior') !== 'exterior' });
  registerTravelMapConsoleCommands({
    isPlayerInside: () => (modes?.mode ?? 'exterior') !== 'exterior',
    discoverLocation: (regionName, locationName) => questWorld.discoverLocation(regionName, locationName),
  });
  if (!params.has('online')) installConsoleProbe();
  if (shotMode) { modes.installShotProbes(); installTownProbes(); }
  if (shotMode) {
    window.__quickSave = (name) => modes.quickSaveNow(name);
    window.__quickLoad = () => worldQuickLoad();
    window.__loadSave = (key) => worldQuickLoad({ key });
    window.__saveKeys = () => JSON.stringify(saveKeysOfCharacter(playerEntity.name).map((key) => ({ key, name: saveInfoOf(key)?.saveName ?? null })));
    window.__hudLines = () => JSON.stringify(townTalk._debug().hud ?? null);
  }
  if (shotMode) window.__magic = () => JSON.stringify({ mp: playerEntity.magicka, readied: magic.readied()?.name ?? null, armed: magic.spellArmed(), missiles: magic.missileCount(), mode: modes?.mode ?? 'exterior', book: (playerEntity.spells ?? []).map((sp) => ({ name: sp.name, range: sp.rangeType })) });
  if (shotMode) {
    window.__travelProbe = () => JSON.stringify({ pixel: playerTravelPixel(), minutes: Math.floor(playerTicker.ownMinutes), gold: goldAmount(playerEntity) });
    window.__spellbook = () => JSON.stringify(_spellbook && !_spellbook.done ? {
      buyMode: _spellbook.buyMode, selected: _spellbook.selectedIndex,
      scroll: _spellbook.scrollIndex, top: _spellbook.top,
      name: _spellbook.selected?.name ?? null,
      effects: [0, 1, 2].map((i) => _spellbook.effectLabels(i)),
      rows: _spellbook._rows.map((r) => ({ text: r.text, dim: r.dim })),
    } : null);
    window.__travelMap = () => JSON.stringify(_travelMap && !_travelMap.done && _travelMap.regionLabelText ? {
      regionSelected: _travelMap.regionSelected, region: _travelMap.selectedRegion,
      label: _travelMap.regionLabelText(), top: _travelMap.top,
      picker: _travelMap.picker ? _travelMap.picker.items.length : 0,
      popUp: !!_travelMap.popUp, identifying: _travelMap.identifying,
      locationSelected: _travelMap.locationSelected, find: _travelMap.findBox?.value ?? '',
      days: _travelMap.popUp?.countdownValueTravelTimeDays ?? null,
      cost: _travelMap.popUp?.trip?.totalCost ?? null,
      armed: _travelMap.teleportationTravel,
      telePopUp: _travelMap.telePopUp
        ? { name: _travelMap.telePopUp.destination.name, pixel: _travelMap.telePopUp.destination.pixel }
        : null,
      save: _travelMap.getTravelMapSaveData(),
    } : null);
    window.__openTeleportMap = () => {
      const win = openTeleportMap();
      if (!win) return null;
      _travelMap = win;
      townTalk.showOverlay(win);
      return window.__travelMap();
    };
    window.__teleportAnswer = (yes) => {
      if (!_travelMap?.telePopUp) return null;
      _travelMap.telePopUp.input(yes ? 'KeyY' : 'KeyN');
      if (_travelMap.telePopUp?.done) _travelMap.telePopUp = null;
      return window.__travelMap();
    };
    window.__encounters = () => JSON.stringify({ active: exteriorFoes.activeCount(), foes: exteriorFoes.foes.filter((f) => !f.dead).map((f) => ({ type: f.mobileType, dist: +f.ai._dist.toFixed(1), detected: f.ai.detected })) });
    window.__spawnEncounter = (type, dist = 10) => {
      const pf = walkMode && playerSpawned ? player.pos : cam.pos;
      return exteriorFoes.spawnFoe(type, [pf[0] + dist, pf[1] + 1, pf[2]]).then((f) => (f ? f.mobileType : null));
    };
    window.__cromwark = () => ({ foes: exteriorFoes.foes, player: playerEntity, motor: player,
      spawn: (type, pos, elite = false) => exteriorFoes.spawnFoe(type, pos, { eliteFoe: elite, feetGiven: true, loose: true }),
      marks: exteriorFoes.cromwarkMarks });
    window.__x23 = () => JSON.stringify({
      hp: playerEntity.health,
      enemyArrows: arrows.arrows.filter((a) => !a.dead && a.enemy).length,
      missiles: magic.missileCount(),
      foes: exteriorFoes.foes.filter((f) => !f.dead).map((f) => ({
        type: f.mobileType, dist: +f.ai._dist.toFixed(1), detected: f.ai.detected,
        bow: !!f.attack.rangedAttack, caster: !!f.caster, spells: f.entity.spells?.length ?? 0, mp: f.entity.magicka ?? 0,
      })),
    });
    window.__travelNearest = () => {
      const p0 = playerTravelPixel();
      let best = null, bd = Infinity;
      for (const summary of mapDict.values()) {
        if (!summary.discovered && !hasDiscoveredLocationId(summary.id)) continue;
        const pixel = getPixelFromPixelID(summary.id);
        const d = Math.max(Math.abs(pixel.x - p0.x), Math.abs(pixel.y - p0.y));
        if (d >= 2 && d < bd) { bd = d; best = { summary, pixel }; }
      }
      if (!best) return JSON.stringify(null);
      const region = maps.getRegion(best.summary.regionIndex);
      return JSON.stringify({
        name: region?.mapNames?.[best.summary.mapIndex] ?? '',
        region: maps.getRegionName(best.summary.regionIndex),
        pixel: best.pixel, type: best.summary.locationType,
        mapId: best.summary.mapID, discovered: true,
      });
    };
  }
  if (shotMode) window.__readyRanged = () => { const sp = rangedDamageSpells(spellsByIndex).map((x) => [calculateCastCost(x, playerEntity).sp, x]).sort((a, b) => a[0] - b[0])[0]?.[1]; magic.setReadied(sp); return sp ? `${sp.name}:${calculateCastCost(sp, playerEntity).sp}` : null; };

  const ambience = new AmbientEffects(EXTERIOR_AMBIENT_WAITS);
  let ambientWord = weather;
  ambience.onPlayEffect = (clip, playerPos) => sky.onAmbientEffect(playerPos, ambientWord === 'thunder');
  let skyInside = false;
  let _lastPlayerPos = null, _playerStill = false;
const _pixelOrder = [];
  const _camRight = new Float32Array(3);
  const _waterRows = [];
  const cullOn = !cullDisabled();
  const _planes = new Float32Array(24);
  const _pv = new Float32Array(16);
  const _yardPlanes = new Float32Array(24), _yardPv = new Float32Array(16);
  let _yardPlanesOf = null;
  function yardCull(box) {
    if (!cullOn || !_lastProj || !_lastView) return DECOR_DRAW;
    if (_yardPlanesOf !== _lastView) { spherePlanes(multiply(_lastProj, _lastView, _yardPv), _yardPlanes); _yardPlanesOf = _lastView; }
    return decorCullVerdict(_yardPlanes, box, _yardReach);
  }
  const _yardReach = (box) => renderer.shadowReach(box);
  const _sceneLights = [];
  const _lightT = [0, 0, 0];
  const _yardRows = [];
  let _litRanges = new Float32Array(64);
  const billboardOutside = (b) => !batchVisible(_planes, b);
  const _shipFlatSphere = new Float64Array(4);
  function pushSeenShipFlats(list, out) {
    const P = renderer._proj, eye = renderer._camPos;
    const pxPerM = P ? P[5] * (renderer.gl?.drawingBufferHeight ?? 0) / 2 : 0;
    for (const b of list) {
      const sp = pxPerM > 0 ? batchSphere(b, _shipFlatSphere) : null;
      if (sp && sp[3] > 0 && 2 * sp[3] * pxPerM < CULL_DETAIL_PX * Math.hypot(sp[0] - eye[0], sp[1] - eye[1], sp[2] - eye[2])) continue;
      out.push(b);
    }
  }
  const animalAmbience = createAnimalAmbience(audio, () => {
    const out = [];
    for (const p of built.values()) {
      if (!p.animals || !p.animals.length) continue;
      const t = state.pixelTranslation(p.px, p.py);
      for (const a of p.animals) out.push({ pos: [a.pos[0] + t[0], a.pos[1] + t[1], a.pos[2] + t[2]], sound: a.sound });
    }
    return out;
  });
  let last = performance.now();
  const TV_NEAR_REACH = TV_PLACE_GROW * 2;
  onTravelSpeedCautious((on) => { if (travelOptions?.state) travelOptions.state.destinationCautious = on; });
  const _carriageOf = new Map();
  const tvPixelMid = tvLegMid;
  const _tvTownRects = new Map();
  let _tvAttack = null;
  const { drawTvDungeonModels, dropTvDungeonModels } = createTravelViewDungeonModels({
    _tvDngModel, arch, archAabb, blocks, built, cpuModels, locationIndex, maps, pipeline, playerTravelPixel,
    renderer, state, tileSide, tvDungeonAt, tvDungeonRowsAt, tvFiledSpawns, tvGroundAt, tvGroundGenNow, tvKnownGen,
    tvPlaceSummary, tvSpawnFound, tvSpawnGone, tvSpawnKnown,
    get _locIndexGen() { return _locIndexGen; },
    get _tvListsReady() { return _tvListsReady; },
    get season() { return season; },
    get tvDngModels() { return tvDngModels; }, set tvDngModels(v) { tvDngModels = v; },
  });
  _tvListsReady = true;
  const wildFoes = createWildAlert({ weak: true });
  let _wildGate = false;
  let bandSprites = null;
  const _bandFeetHold = new Map();
  const regionChase = createRegionChaseHearing({ bandHear, seaRaidHear, bands: () => _bandPeer, raids: () => tvRaid.peer, me: () => playerTravelPixel(), wildHides: wildHidesPlayer, social: () => social, guildTag: myGuildTag });
  const _tvGround = [NaN, NaN, NaN, NaN, NaN, NaN, -Infinity];
  let tvGroundGen = 0;
  const owForecast = createOverworldForecast({ climateAt, ground: mapGroundHere, minuteNow: () => playerTicker.classicMinutes, here: () => state.worldCoords(player.pos), alt: () => fieldXZ()[2], tvTrip, tvTripLive, travel: () => travelOptions, shared: sharedClockOn, rateNow: worldTimeScale, held: () => sunbaby.on });
  const buildingNames = createBuildingNameMarks({ buildings: () => modes?.buildingBoxes?.() ?? [], identify: (b) => modes?.buildingIdentity?.(b), locationOf: (k) => locationIndex.get(k) });
  const { travelViewMarks } = createTravelViewMarks({
    TV_PLACE_LIFT, _bandChase, _bandSpent, _hiddenPeers, _lodesSensed, _peerMapPoses, _townOfMapId, _tvBountyHold,
    _tvLodeHold, _tvPartyHold, _tvVendorHold, _tvWaypointHold, _veils, _wildStrangerIds, bandMake, bandNowMs,
    bandPlace, cam, carriageTown, csaOn, exteriorFoes, livingHideoutsHostOf, lodeSense, lodeWords, motherlodeBook,
    myGuildTag, owForecast, params, player, playerTravelPixel, questPixel, seaRaidPeerChase, townEcon, state, travelViewBands,
    travelViewCamps, travelViewDungeons, travelViewFarPlaces, travelViewPlaces, travelViewRaiders, travellerBook, tvPlaceRect, tvPlaceSummary,
    tvRaid, tvSceneKept, tvTrip, tvTripLive, walkMode, wildCampKeys, wildHidesPlayer,
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get bountyHost() { return bountyHost; },
    get gatherHost() { return gatherHost; },
    mines,
    get livingRoads() { return livingRoads; },
    get merchantYards() { return merchantYards; },
    get buildingNames() { return buildingNames; },
    get naval() { return naval; },
    get navalRaidersOn() { return navalRaidersOn; },
    get online() { return online; },
    get onlineToScene() { return onlineToScene; },
    get peerBodies() { return peerBodies; },
    get peerRiders() { return peerRiders; },
    get peerWalkers() { return peerWalkers; },
    get portHost() { return portHost; },
    get quays() { return quays; },
    get social() { return social; },
  });
  let _laneAt = -Infinity, _laneNet = null;
  const _laneWays = new Map();
  _lanesReady = true;
  function laneNet() {
    if (!_laneNet) {
      const ports = [];
      for (const id of new Set(PORT_LOCATION_IDS)) {
        const summary = mapDict?.get(id & 0x000fffff);
        if (!summary) continue;
        const at = getPixelFromPixelID(summary.id);
        ports.push({ id: summary.id, name: maps.getRegion(summary.regionIndex)?.mapNames?.[summary.mapIndex] ?? null, px: at.x, py: at.y, region: summary.regionIndex });
      }
      _laneNet = laneNetwork(ports, laneOpen);
    }
    return _laneNet;
  }
  let _raidShipsAt = -Infinity;
  let _slowWas = null, _slowSaidAt = -Infinity;
  const travelGovernor = createLoadGovernor({ max: MAX_TIME_SCALE });
  let tvHeld = null;
  let tvHeldWhy = null;
  let tvWalking = 0;
  let _tvWalkYaw = null;
  const _tvUnbuilt = unbuiltCount();
  const _tvFootMemo = { gen: -1, map: new Map() };
  let tvCursorWas = false;
  travelView = createTravelView({
    canvas,
    feet: () => player.feetAt(),
    headView: () => ({ eye: [...cam.pos], fwd: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)] }),
    yaw: () => cam.yaw,
    setYaw: (y) => { cam.yaw = y; },
    heightAt: (x, z) => heightAt(x, z),
    cloudBase: () => VC_PROFILE[weather]?.base ?? null,
    allowed: travelViewAllowed,
    openMap: () => toggleTravelMap(),
    onLower: (why) => { if ((why === 'button' || why === 'escape' || why === 'key') && travelOptions?.isTravelActive && tvOwnsJourneys()) travelOptions.messages.pauseTravel(); },
    windowUp: () => gamePaused() || (modes?.modalWindowUp?.() ?? false),
    overlayUp: () => overlayOpen() || travelViewConfirmOpen() || waypointMenuOpen(),
    danger: () => duelEnemyNear() || (!playerEntity.staffHidden && areEnemiesNearby(viewSeen(exteriorFoePool()))) || navalHostileNear(),
    actionsOf: (e) => actionsOf(e, keys),
    movementHeld: () => TV_MOVE_ACTIONS.some((a) => held(keys, a)),
    movementAxes: () => ({ forward: (held(keys, 'MoveForwards') ? 1 : 0) - (held(keys, 'MoveBackwards') ? 1 : 0), strafe: (held(keys, 'MoveRight') ? 1 : 0) - (held(keys, 'MoveLeft') ? 1 : 0) }),
    autopilot: () => !!travelOptions?.state?.autopilot,
    holdBody: (on) => mwViewHoldThird(on),
    freeCursor: (free) => { if (free) { tvCursorWas = cursorActive(); setCursorActive(true); releaseLook(); } else { setCursorActive(tvCursorWas); if (!tvCursorWas && !gamePaused() && !pointerSurfaces.size && !(modes?.modalWindowUp?.() ?? false) && !overlayOpen()) requestLook(canvas); } },
    where: travelViewWhere,
    project: frameProject.behind,
    hud: { show: showTravelViewHud, hide: hideTravelViewHud, update: updateTravelViewHud, pickAt: travelViewHudPickAt },
    say: (t) => townTalk.say(t === TRAVEL_VIEW_TEXT.enemies ? blockerLine(t, viewSeen(exteriorFoePool()), player.feetAt()) : t),
    touch: !!touch,
    alive: () => frameAlive(_frameToken),
    onPick: (x, y, e) => onTravelViewPick(x, y, e),
    onMark: (key, e) => staffView.mark(key) || onTravelViewMark(key, e),
    onContext: (x, y, key) => onTravelViewContext(x, y, key),
    onPing: (x, y) => {
      const eye = travelView?.eye;
      if (!eye || !_lastProj || !_lastView) return;
      const [sx, sy] = canvasPoint(x, y, canvas.getBoundingClientRect());
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const dir = rayDirFromScreen(sx, sy, w, h, _lastProj, _lastView, eye, worldViewportRect(w, h));
      if (dir) partyPing?.cast({ eye, dir, reach: PING_TRAVEL_M });
    },
    onWaypointGo: (id) => travelViewWaypointWalk(id),
    followDist: () => travelViewFollowDist(),
    marks: () => staffView.marks(travelViewMarks()),
    route: travelViewRoute,
    sky: () => owForecast.line(performance.now()),
    trip: () => (tvWalking ? TRAVEL_VIEW_TEXT.travelling(tvWalking, tvHeld) : tvTripLive() ? tvTrip.line : ''),
    hintKeys: () => {
      const store = bindings();
      const k = (a) => { const c = codeForAction(store, a); return c ? buttonText(c, true) : null; };
      const mv = ['MoveForwards', 'MoveLeft', 'MoveBackwards', 'MoveRight'].map(k);
      return { move: mv.every((x) => x && x.length === 1) ? mv.join('') : 'the movement keys', out: k('Escape') ?? 'the pause key' };
    },
  });
  const lookGate = makeLookGate(canvas);
  _worldKeysLive = true;
  const _stopPace = onTravelPace(() => { if (!frameAlive(_frameToken)) { _stopPace(); return; } travelOptions?.reapplyRate?.(); });
  const _frameToken = claimFrame();
  status(null);
  const _fr = {
    fwd: null, right: null, paralyzed: null, worldAspect: null, tvf: null, mwv: null, viewFwd: null, proj: null,
    tvFace: null, view: null, minute: null, enhancedFront: null, jump: null, fx: null, wd: null, windClock: null,
    windfallLaw: null, fogNow: null, fogColor: null, windNow: null, allBatches: null, castBatches: null, bbUp: null,
    camRight: null, foeDt: null,
  };
  const { frameAbovePhase, frameInputPhase, frameOnlinePhase } = createInputFrame({
    _canvasSize, _fr, _holidayText, _livingRemainsPlace, _mode, _musicInLocationRect, _musicLocationIndex, _musicLocationType,
    _questBoxHoldsFoes, _questRegionIndex, arenaBouts, arenaFrame, arenaScoreFrame, cam, cameraRecoiler, canvas,
    cromwark, csaDrawHelmPanel, csaHoldsTimeScale, csaRuntime, deadlandsAirFrame, droppedTorches, egCourtFrame,
    ejectFromCourt, festivalStage, gameDaysNow, gamepad, gamePaused, gateCourt, gateScoreFrame, hccActionPressed,
    headBobber, helmTurnKeys, holdDoor, hourScoreFrame, keys, latch, loadingLineNow, loadingPlaceNow, lockOn,
    lookFilter, lookGate, minuteNow, modeNow, modes, musicDirector, navalOn, onlineFrame, onlineOn, onlineStart,
    peerCandlesFrame, player, portalGates, questSyncTick, renderer, saddleDrawPanel, sdAirFrame, sdFightAway, seatOut,
    serpentAway, shipFlags, sigilBroker, soundscape, spoilsRecoverFrame, spyglass, talkMcp, townTalk, travelControlUI,
    tvWalkHoldsTimeScale, walkMode, weaponRig, worldMoveBusy, yards,
    get _bootLoaded() { return _bootLoaded; },
    get _lastProj() { return _lastProj; },
    get _lastView() { return _lastView; },
    get _loadingDest() { return _loadingDest; }, set _loadingDest(v) { _loadingDest = v; },
    get _lockChest() { return _lockChest; }, set _lockChest(v) { _lockChest = v; },
    get _musicLoc() { return _musicLoc; },
    get _ohTime() { return _ohTime; }, set _ohTime(v) { _ohTime = v; },
    get _partyWaitLine() { return _partyWaitLine; }, set _partyWaitLine(v) { _partyWaitLine = v; },
    get _peerCandleLights() { return _peerCandleLights; },
    get _portalRestores() { return _portalRestores; }, set _portalRestores(v) { _portalRestores = v; },
    get _tapArmed() { return _tapArmed; }, set _tapArmed(v) { _tapArmed = v; },
    get _tapClick() { return _tapClick; }, set _tapClick(v) { _tapClick = v; },
    get _tapDir() { return _tapDir; }, set _tapDir(v) { _tapDir = v; },
    get _tapLockOnly() { return _tapLockOnly; }, set _tapLockOnly(v) { _tapLockOnly = v; },
    get _tapPoint() { return _tapPoint; }, set _tapPoint(v) { _tapPoint = v; },
    get _torchesMode() { return _torchesMode; }, set _torchesMode(v) { _torchesMode = v; },
    get last() { return last; }, set last(v) { last = v; },
    get lefay() { return lefay; },
    get livingDivers() { return livingDivers; },
    get livingRemains() { return livingRemains; },
    get naval() { return naval; },
    get oceanHoles() { return oceanHoles; },
    get ohAbyss() { return ohAbyss; },
    get online() { return online; },
    get partyPing() { return partyPing; },
    get playerSpawned() { return playerSpawned; },
    get poiHost() { return poiHost; },
    get poiTest() { return poiTest; },
    get rightHeld() { return rightHeld; },
    get siegeHud() { return siegeHud; },
    get siegeNpcs() { return siegeNpcs; },
    get swingKeyLatch() { return swingKeyLatch; },
    get swipeHeld() { return swipeHeld; },
    get travelView() { return travelView; },
    get weather() { return weather; },
  });
  const { frameIndoorsPhase, frameStreetPhase } = createIndoorsFrame({
    _bandChase, _dwSwimSound, _fr, _snowPixels, ambience, bandDrop, built, canvas, caravanStep, crewAshoreTick,
    crewFlatDrawn, csa, dwFish, dwFishFrame, dwLoot, dwLootLetGoVelocity, dwPlayer, dwPlaying,
    foragingWait, frame, gamePaused, gateVeil, hccTick, heatHaze, legacyStep, LIVING_CARRIED_SLICE_MS,
    livingCarriedStep, livingDiversStep, livingIndoorsStep, livingMemoFresh, livingRemainsStep, livingWays, maps,
    minuteNow, modes, player, playerTravelPixel, renderer, revenantAshoreTick, sky, snowBodies, snowCover, snowfall,
    soundscape, townTalk, windAudio, windfall, wodArrivalOf, worldAddons, worldMoveBusy,
    get _dwFishInside() { return _dwFishInside; }, set _dwFishInside(v) { _dwFishInside = v; },
    get _farmSyncT() { return _farmSyncT; }, set _farmSyncT(v) { _farmSyncT = v; },
    get _wodArrival() { return _wodArrival; }, set _wodArrival(v) { _wodArrival = v; },
    get _wodInside() { return _wodInside; }, set _wodInside(v) { _wodInside = v; },
    get bountyFarms() { return bountyFarms; },
    get bountyHost() { return bountyHost; },
    get eliteDungeonFight() { return eliteDungeonFight; },
    get gatherHost() { return gatherHost; },
    get oceanHoles() { return oceanHoles; },
    get questBridge() { return questBridge; },
    get season() { return season; },
    get skyInside() { return skyInside; }, set skyInside(v) { skyInside = v; },
    get weather() { return weather; },
  });
  const { frameMotorPhase } = createMotorFrame({
    mines,
    _dwBreathState, _dwSwimSound, _fr, _makeEnemiesHostile, _musicLocationType, _talkPersons, built, cam, camps,
    cityGuards, climbFeel, collider, cromwark, csaActivate, csaActivationPick, csaHoldsTimeScale, csaOnTeleport,
    csaRuntime, csaUpdate, drinkAtSpring, droppedLoot, droppedTorches, dwFish, dwFishLootHooks, dwLootTargets,
    dwPlayer, dwPlaying, dwSwimmableSeafloorY, dwSwimMove, dwVanillaGroundY, EOTB_WAGON_PACK, exteriorFoes,
    exteriorSurfaceNow, footsteps, gamepad, gamePaused, gatePool, hcc, hccRuntimeOn, heightAt, hitEffects, inFlight,
    keys, latch, lockOn, magic, makeInventoryWindow, maps, modeNow, modes, moveAxes, navalFrame, navalOn,
    navalRelease, openBodyLoot, openCompanionPack, openRevenantFate, openWildBody, plaquePeerAct, player,
    playerGroundTile, playerTicker, playerTravelPixel, profClickPress, queue, raidFrame, refreshTravelOptionsSettings,
    reachEvents, rideOut, riteHost, saddleHost, seaTest, sigilBroker, snowCover, springTargets, staffFollow, startKey,
    tickQuickHold, timeScaleMult, touch, townTalk, travelControlUI, travelFollowPressed, travelLookahead,
    travelNavFrame, travelViewGovern, tvSeaFrame, tvWalkHoldsTimeScale, upkeep, wagonLoadShare, walkMode, weaponRig,
    worldAddons, worldMoveBusy, yards,
    get _csaAxes() { return _csaAxes; }, set _csaAxes(v) { _csaAxes = v; },
    get _csaFootstepsOff() { return _csaFootstepsOff; },
    get _driverSeat() { return _driverSeat; },
    get _dwBreathTimer() { return _dwBreathTimer; }, set _dwBreathTimer(v) { _dwBreathTimer = v; },
    get _dwLastForward() { return _dwLastForward; }, set _dwLastForward(v) { _dwLastForward = v; },
    get _lastFootstepKind() { return _lastFootstepKind; }, set _lastFootstepKind(v) { _lastFootstepKind = v; },
    get _partyArrivalPending() { return _partyArrivalPending; },
    get _rippleOnWater() { return _rippleOnWater; }, set _rippleOnWater(v) { _rippleOnWater = v; },
    get _seasonHoldKey() { return _seasonHoldKey; }, set _seasonHoldKey(v) { _seasonHoldKey = v; },
    get _seasonStraightening() { return _seasonStraightening; },
    get _surfPath() { return _surfPath; }, set _surfPath(v) { _surfPath = v; },
    get _tapArmed() { return _tapArmed; },
    get _tapDir() { return _tapDir; },
    get _tapLockOnly() { return _tapLockOnly; },
    get _travelDrive() { return _travelDrive; }, set _travelDrive(v) { _travelDrive = v; },
    get _travelMap() { return _travelMap; },
    get _travelSoundsOff() { return _travelSoundsOff; },
    get _tvWalkYaw() { return _tvWalkYaw; }, set _tvWalkYaw(v) { _tvWalkYaw = v; },
    get _upkeepOdo() { return _upkeepOdo; }, set _upkeepOdo(v) { _upkeepOdo = v; },
    get _walkStopWhy() { return _walkStopWhy; }, set _walkStopWhy(v) { _walkStopWhy = v; },
    get building() { return building; },
    get gatherHost() { return gatherHost; },
    get naval() { return naval; },
    get playerSpawned() { return playerSpawned; }, set playerSpawned(v) { playerSpawned = v; },
    get poiEditor() { return poiEditor; },
    get questBridge() { return questBridge; },
    get rideOutWanted() { return rideOutWanted; },
    get seaTestWanted() { return seaTestWanted; },
    get season() { return season; },
    get staffTeleportHeld() { return staffTeleportHeld; },
    get swingKeyLatch() { return swingKeyLatch; }, set swingKeyLatch(v) { swingKeyLatch = v; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get tvWalking() { return tvWalking; },
    get wagonRiders() { return wagonRiders; },
  });
  const { frameHostsPhase, frameStreamPhase } = createStreamFrame({
    _deepSuppressesSpawns, _dwLootVel, _dwSwimSound, _inAnyLocationRect, _standCampEncounter, announceNearbySpawns,
    arrows, atmosphere, built, cam, campMembers, camps, cityGuards, csa, csaCall, csaPeers, csaRuntime,
    csaSyncColliders, deepWaters, destroyPixel, droppedLoot, droppedTorches, dwDecor, dwFish, dwFishFrame, dwLoot,
    dwPlaying, exteriorFoes, folkStreet, footsteps, harbourBook, hazeGl, hcc, heatHaze, hitEffects, inFlight,
    legacyStep, magic, maps, minuteNow, modes, navalCrew, navalFlames, noticeBook, noticeTownHere, ohFrame, peersNear,
    player, playerTicker, pump, pumpDeepWatersLoot, queue, reachBlight, renderer, restridePending, restrideTerrain, sky, snowfall,
    spendRestrides, state, streetPeople, strideFor, terrainGen, walkMode, windfall, wod, wodCarry, wodOpened,
    wodSlots, yards,
    get _dwFishInside() { return _dwFishInside; }, set _dwFishInside(v) { _dwFishInside = v; },
    get _dwTerrainPass() { return _dwTerrainPass; }, set _dwTerrainPass(v) { _dwTerrainPass = v; },
    get _farmSyncT() { return _farmSyncT; }, set _farmSyncT(v) { _farmSyncT = v; },
    get _lastPlayerPos() { return _lastPlayerPos; },
    get _livingHideoutsHost() { return _livingHideoutsHost; },
    get _noticeTown() { return _noticeTown; }, set _noticeTown(v) { _noticeTown = v; },
    get _onlineLast() { return _onlineLast; },
    get _partyRestVoteOrigin() { return _partyRestVoteOrigin; },
    get _wodArrival() { return _wodArrival; },
    get bountyFarms() { return bountyFarms; },
    get bountyHost() { return bountyHost; },
    get building() { return building; },
    get doorGeneration() { return doorGeneration; }, set doorGeneration(v) { doorGeneration = v; },
    get familyStreet() { return familyStreet; },
    get farmingMode() { return farmingMode; },
    get gatherHost() { return gatherHost; },
    get gustPhase() { return gustPhase; }, set gustPhase(v) { gustPhase = v; },
    get gustWind() { return gustWind; },
    get labGrassField() { return labGrassField; },
    get livingRoads() { return livingRoads; },
    get naval() { return naval; },
    get oceanHoles() { return oceanHoles; },
    get ohAbyss() { return ohAbyss; },
    get online() { return online; },
    get peerBodies() { return peerBodies; },
    get peerRiders() { return peerRiders; },
    get peerWalkers() { return peerWalkers; },
    get playerSpawned() { return playerSpawned; },
    get quays() { return quays; },
    get remotePlayers() { return remotePlayers; },
    get siegeNpcs() { return siegeNpcs; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
  });
  const { frameSkyPhase, frameViewPhase, frameWeatherPhase } = createSkyFrame({
    _canvasSize, _dwEyeOffset, _fr, _gateStormC, _mode, _sdLate, _snowPixels, _wodLate, ambience, animalAmbience, applyWeather,
    atmosphere, built, cam, canvas, climateAt, climbFeel, collider, cromwark, csaCameraFilter, csaOn, csaRuntime,
    csaSeaReach, distantStorms, dread, dreadStorm, dwPlayer, dwPlaying, egWitnessEye, etherSea, eventPillar,
    FALL_LIGHT, fieldCellsHere, fieldXZ, gamePaused, gateOmen, gateSkyTranslate, gateStorm, hcc, hccActionPressed,
    hccTick, jungle, magic, mapGroundHere, maps, minuteNow, modes, params, peerGrow, player, playerTicker,
    playerTravelPixel, refreshHomeLooks, renderer, roadSweep, sdAirNow, sdHost, seasons, seaVentures, shownWeather, sky,
    snowBodies, snowCover, snowfall, snowNpcs, snowPlayer, soundscape, spyglass, spyglassStep, state, stormLights,
    sunbaby, sunbabyGround, sunbabyRain, sweepGateClear, sweepSdLate, sweepWodLate, tickCityGates,
    tickSeason, tickWodSpawners, touch, townTalk, tvBandSpritesStep, tvJourneyUp, walkMode, weatherFront,
    weatherOverride, weatherStale, weatherTerms, windAudio, windfall, yards,
    get _driverBodySeat() { return _driverBodySeat; }, set _driverBodySeat(v) { _driverBodySeat = v; },
    get _driverSeat() { return _driverSeat; }, set _driverSeat(v) { _driverSeat = v; },
    get _dwFogP() { return _dwFogP; }, set _dwFogP(v) { _dwFogP = v; },
    get _dwUnderFog() { return _dwUnderFog; }, set _dwUnderFog(v) { _dwUnderFog = v; },
    get _lastProj() { return _lastProj; }, set _lastProj(v) { _lastProj = v; },
    get _lastView() { return _lastView; }, set _lastView(v) { _lastView = v; },
    get _loading() { return _loading; },
    get _lockChest() { return _lockChest; },
    get _sharedOffsetMs() { return _sharedOffsetMs; },
    get _surfPath() { return _surfPath; },
    get ambientWord() { return ambientWord; }, set ambientWord(v) { ambientWord = v; },
    get boltFrame() { return boltFrame; }, set boltFrame(v) { boltFrame = v; },
    get building() { return building; },
    get farmingMode() { return farmingMode; },
    get gustPhase() { return gustPhase; },
    get gustWind() { return gustWind; }, set gustWind(v) { gustWind = v; },
    get lightning() { return lightning; },
    get naval() { return naval; },
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get season() { return season; },
    get seasonsActive() { return seasonsActive; },
    get seenArrival() { return seenArrival; }, set seenArrival(v) { seenArrival = v; },
    get seenCrossing() { return seenCrossing; }, set seenCrossing(v) { seenCrossing = v; },
    get seenJump() { return seenJump; }, set seenJump(v) { seenJump = v; },
    get skyInside() { return skyInside; }, set skyInside(v) { skyInside = v; },
    get travelView() { return travelView; },
    get wagonWarden() { return wagonWarden; },
    get wardenShows() { return wardenShows; },
    get weather() { return weather; },
    get weatherSkyOffset() { return weatherSkyOffset; },
    get wxFrom() { return wxFrom; }, set wxFrom(v) { wxFrom = v; },
    get wxNow() { return wxNow; }, set wxNow(v) { wxNow = v; },
  });
  const { frameBatchesPhase, frameFlatsPhase, frameOpenPhase, framePoolsPhase, frameRingPhase } = createSceneFrame({
    _camRight, _canvasSize, _csaFill, _fr, _holidayText, _lightT, _mode, _musicInLocationRect, _musicLocationType, _pixelOrder,
    _planes, _pv, _ringOrigin, _sceneLights, _tvDngModel, _waterRows, _wodFill, _wodLitCount, _wodSelect,
    _wodSetLights, _yardRows, ambience, arenaBouts, beginDeepWatersFrame, billboardOutside, bloodMarks, built, cam,
    mines, camps, canvas, CITY_LIGHT_COLOR_F32, climbFeel, crewAshoreTick, cromwark, csa, csaDrawParticlesOpaque,
    csaDrawWaves, csaOn, csaPoolFrame, cullOn, deepWaters, drawDeepWatersDecorations, drawDeepWatersFish,
    drawDeepWatersFloors, drawDeepWatersLoot, drawOceanHolesOpaque, drawPeerBodies, drawReachFires, drawTvDungeonModels,
    droppedTorches, dropTvDungeonModels, dwClipLast, dwDecor, dwFish, dwLoot, dwRender, ecoDraw, etherSea, exteriorFoes, farRing,
    festivalStage, gamePaused, gatePool, harbourBook, hcc, jungle, ketch, landform, lightsOnAt, magic, maps, modes,
    npcMarks, offerCrews, offerStreetPerson, onlineHomes, onlineOn, params, peerGrow, peerTorchLights, player, portBodies,
    portFrame, portLightsInto, presenceFrame, reachBlight, reachEvents, regionHubs, renderer, revealMemberGuildHalls, revenantAshoreTick,
    riteHost, sdHost, seaGroundArchive, seatBook, seatEdicts, seatHere, serpentRenderer, sigilBroker, sky, snowCover,
    snowfall, snowOutside, spyglass, standingHorses, standingHorsesFrame, starfall, state, stillAt, stirRipples,
    streetLook, streetMarkCtx, streetPeople, syncTopics, tamrielLand, topicTree, townEcon, townTalk, trees, tvSeaY,
    walkMode, warmGateVeil, waterOn, wod, worldLightAnimator, yardCull, yardFigureCtx, yards,
    get _dwFogP() { return _dwFogP; },
    get _dwFrame() { return _dwFrame; },
    get _dwNowMs() { return _dwNowMs; }, set _dwNowMs(v) { _dwNowMs = v; },
    get _litRanges() { return _litRanges; }, set _litRanges(v) { _litRanges = v; },
    get _livingHideoutsHost() { return _livingHideoutsHost; },
    get _loading() { return _loading; },
    get _musicLoc() { return _musicLoc; },
    get _teleporting() { return _teleporting; },
    get _serpentDraw() { return _serpentDraw; }, set _serpentDraw(v) { _serpentDraw = v; },
    get _wasInLocationRect() { return _wasInLocationRect; }, set _wasInLocationRect(v) { _wasInLocationRect = v; },
    get _waterU() { return _waterU; }, set _waterU(v) { _waterU = v; },
    get bandSprites() { return bandSprites; },
    get boltFrame() { return boltFrame; },
    get bountyFarms() { return bountyFarms; },
    get farmingMode() { return farmingMode; },
    get lefay() { return lefay; },
    get livingRoads() { return livingRoads; },
    get merchantYards() { return merchantYards; },
    get millParts() { return millParts; },
    get naval() { return naval; },
    get oceanHoles() { return oceanHoles; },
    get peerRiders() { return peerRiders; },
    get peerWalkers() { return peerWalkers; },
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get poiHost() { return poiHost; },
    get portHost() { return portHost; },
    get precipMode() { return precipMode; },
    get quays() { return quays; },
    get remotePlayers() { return remotePlayers; },
    get serpentHost() { return serpentHost; },
    get siegeNpcs() { return siegeNpcs; },
    get travelOptions() { return travelOptions; },
    get travelView() { return travelView; },
    get wardenShows() { return wardenShows; },
    get witches() { return witches; },
    get woods() { return woods; },
  });
  const { framePeoplePhase } = createPeopleFrame({
    _deckBodies, _deepSuppressesSpawns, _foeSenses, _fr, _livePersons, _mode, _questBoxHoldsFoes, _tactDoorSpots,
    _townWatchFrame, bandFrame, billboardOutside, built, cam, camps, cannonSmoke, canvas, caravanStep, cityGuards,
    collider, cromwark, csa, csaDrawParticlesBlended, csaOn, cullOn, deepWaters, drawDeepWatersSurfaces,
    drawOceanHolesTransparent, droppedLoot, droppedTorches, dungeonFindFrame, dwFlagColumnFlats, exteriorFoes,
    folkStreet, foragingWait, gamePaused, handOverWalkedAway, hcc, hitEffects, LIVING_CARRIED_SLICE_MS,
    livingCarriedStep, livingHideoutsHostOf, livingMemoFresh, livingPatronsRegion, livingPatronsStep,
    livingPeerWatchStep, livingRoadsOf, livingTurnsFresh, livingWatchStep, livingWays, makeFamilyBodies, modes,
    navalCarry, navalCrew, navalCrewFrame, navalFlames, navalHud, navalLeash, navalRender, personTex,
    personTextureKey, player, playerAfloat, portalGates, portalHoldNow, portBatchesInto, portGlows, pushSeenShipFlats,
    renderer, riteHost, runEncounterTick, serpentRenderer, sifritFrame, sigilBroker, standingWatch, state, town,
    townTalk, tvSeaY, uploadRecordFrame, walkMode, weaponRig, wildFoesFrame,
    get _lastPlayerPos() { return _lastPlayerPos; }, set _lastPlayerPos(v) { _lastPlayerPos = v; },
    get _livingHideoutsHost() { return _livingHideoutsHost; },
    get _playerStill() { return _playerStill; }, set _playerStill(v) { _playerStill = v; },
    get _serpentDraw() { return _serpentDraw; },
    get eliteDungeonFight() { return eliteDungeonFight; },
    get familyStreet() { return familyStreet; }, set familyStreet(v) { familyStreet = v; },
    get garrisonPatrols() { return garrisonPatrols; },
    get lefay() { return lefay; },
    get livingDivers() { return livingDivers; }, set livingDivers(v) { livingDivers = v; },
    get livingIndoors() { return livingIndoors; },
    get livingRemains() { return livingRemains; }, set livingRemains(v) { livingRemains = v; },
    get livingRoads() { return livingRoads; },
    get merchantYards() { return merchantYards; },
    get naval() { return naval; },
    get oceanHoles() { return oceanHoles; },
    get playerSpawned() { return playerSpawned; },
    get poiHost() { return poiHost; },
    get wardenShows() { return wardenShows; },
  });
  const { frameAirPhase } = createAirFrame({
    _fr, _tvFootMemo, atmosphere, bannerPass, bannersHung, boltsGl, borderGround, built, cam, cityGuards,
    drawVeiledPeerBodies, droppedLoot, duelRingsNow, duelWall, eliteDungeonPresence, eventPillar, exteriorFoes, fieldCellsHere,
    floorRecords, folkStreet, gamePaused, gatePool, grassDensity, grassNormalScratch, grassRecords, groundMeanColour,
    groundPuddles, hallBanners, hazeGl, hcc, heatHaze, jungleFloor, labGrass, lootLines, maps, navalCrew, npcMarks,
    player, playerTravelPixel, raidSmoke, rainCurtains, renderer, riteHost, sand, sdHost, sdOmenNow, sdOmenPassOf,
    seatBanners, shipFlagPass, shipFlags, sky, snowCover, starfall, state, streetPeople, tvGroundAt, tvGroundGenNow,
    walkMode, windfall, wisps, worldAddons, wxEye32, yardCull,
    get _dwFogP() { return _dwFogP; },
    get _travelWeatherOff() { return _travelWeatherOff; },
    get boltFrame() { return boltFrame; },
    get labGrassField() { return labGrassField; }, set labGrassField(v) { labGrassField = v; },
    get livingRoads() { return livingRoads; },
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get poiHost() { return poiHost; },
    get precip() { return precip; },
    get precipMode() { return precipMode; },
    get tvGroundGen() { return tvGroundGen; },
    get weather() { return weather; },
  });
  const { frameArrowsPhase, frameRigPhase } = createCombatFrame({
    _crimeResponse, _deckBodies, _fr, _guardPool, _underLook, arrows, cam, cityGuards, deepWaters, drainExteriorFatigue,
    duelArrowTargets, duelMeleeHit, duelStrikeOut, dwRender, exteriorFoes, gamePaused, hitEffects, livingStrikeRoad,
    livingStruckPool, magic, modes, navalLeash, player, playerTicker, renderer, serpentArrowOn, townTalk, walkMode, weaponRig,
    get _dwFogP() { return _dwFogP; },
    get _dwFrame() { return _dwFrame; },
    get playerSpawned() { return playerSpawned; },
    get serpentHost() { return serpentHost; },
  });
  const { frameHudPhase, frameUiPhase } = createHudFrame({
    _fr, _hoverContents, _hoverModNamers, _hoverNamers, _hoverPeerPick, _hoverPersonPick, _mode, cam, camps, canvas,
    cityGuards, collider, cromwark, csaActivationPick, csaBoatUnderMe, csaDrawWindWidget, csaRuntime, detectFeed,
    drawPeerNames, droppedTorches, duelMgr, dwLootTargets, egClient, enchantFeet, exteriorFoes, frame, gamePaused,
    gateCompassMark, gatePool, gateVeil, hcc, hoverPicks, magic, modes, mountRig, myGuildTag, navalCrewBars, navalCrewLines,
    navalOn, navalTags, palette, partyCompass, player, playerTravelPixel, pointerSurfaces, professionMarks,
    profHoverOver, questCompassMark, queue, quickOffHand, quickSpell, quickSwap, quickSwitchHand, quickUse, renderer,
    rideOnTheRoad, riteHost, rrRidingContacts, sdCompassMark, serpentCompassMark, shipPortraits, shotMode,
    sigilBroker, socialLink, springTargets, starfall, state, toggleTravelMap, townQuestCompassMark, townTalk,
    travelControlUI, travelJunctionMap, travellerOnRoad, upkeep, vendorCompassMark, walkMode, weaponRig,
    wildMarksFrame, yards,
    get _strangerRateNow() { return _strangerRateNow; },
    get building() { return building; },
    get farmingMode() { return farmingMode; },
    get hudArt() { return hudArt; },
    get naval() { return naval; },
    get online() { return online; },
    get playerSpawned() { return playerSpawned; },
    get poiEditor() { return poiEditor; },
    get social() { return social; },
    get travelOptions() { return travelOptions; },
    get travelOptionsSettings() { return travelOptionsSettings; },
    get travelView() { return travelView; },
    get tvHeld() { return tvHeld; },
    get tvHeldWhy() { return tvHeldWhy; },
  });
  function frame(now) {
    if (!frameAlive(_frameToken)) { farmingMode?.dispose(); destroyWorldPlaque(); worldAddons.dispose(); return; }
    if (frameCapSkip(now)) { requestAnimationFrame(frame); return; }
    frameBegin(now); _canvasSize();
    beginInputFrame(latch.edge); csaInputFrame();
    if (frameHeld()) { frameAbort(); hideWorldPlaque(); last = now; requestAnimationFrame(frame); drawGateBanner(null); drawGateMarksCard(null); drawGateDamageChart(null); drawGateGround(null); travelView?.exit('video', true); if (spyglass.up) lowerGlass(); return; }
    bootFrameDrawn(bootLoading);
    const dt = Math.min(0.1, (now - last) / 1000);
    if (worldAddons.preModal()) { last = now; requestAnimationFrame(frame); return; }
    farmingMode?.frame();
    frameInputPhase(now, dt);
    frameOnlinePhase(now, dt);
    frameAbovePhase(now, dt);
    if (!frameIndoorsPhase(now, dt)) return;
    frameStreetPhase(now, dt);
    frameMotorPhase(now, dt);
    frameStreamPhase(now, dt);
    frameHostsPhase(now, dt);
    frameViewPhase(now, dt);
    frameWeatherPhase(now, dt);
    frameSkyPhase(now, dt);
    framePoolsPhase(now, dt);
    frameOpenPhase(now, dt);
    frameBatchesPhase(now, dt);
    frameRingPhase(now, dt);
    frameFlatsPhase(now, dt);
    framePeoplePhase(now, dt);
    frameAirPhase(now, dt);
    frameArrowsPhase(now, dt);
    frameRigPhase(now, dt);
    frameHudPhase(now, dt);
    frameUiPhase(now, dt);
  }
  requestAnimationFrame(frame); warmDungeonModulesWhenIdle();
}
