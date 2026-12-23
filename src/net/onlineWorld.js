// Online play for the world: the social link, the act and hit sends, enemies and renown in the room,
// and the chat frames. It also holds trade, duels, weddings, letters, peer menus, lights, auras,
// bodies, names, and seats. The online session, the chat panel, onlineStart, chatStart, and the
// trade and duel managers stay in the world.
import { wireQuestParty } from '../quests/partyWire.js';
import {
  accountGuilds, accountLegend, accountDailyRoad, accountRefusalText, accountRoll, accountVaultDoor, serviceBase, storedSession,
} from './accountClient.js';
import { mountOnlinePsijicSeals } from './psijicSealsClient.js';
import {
  actFrameFits, cellHaloFor, CHAT_LANGS, chatLangRoom, chatRegionRoom, GATE_BRAIN_V, isCellRoom, isWorldRoom,
  parkKeyOf, POSE_RIDE, POSE_STRIKES, poseHandsOf, relaySupportsCage, relaySupportsRite, seaVaultRoomId, SOCIAL_ROOM,
} from './wire.js';
import { activeMemberships } from '../guilds/guilds.js';
import { addGold, payUndoable, totalGoldAmount } from '../justice/court.js';
import { addItem, carriedWeight, addGoldPieces } from '../items/inventory.js';
import { allyCastable, allyCastPlaqueLine, allyReachFor, strangerCastable } from '../magic/allyCast.js';
import { announceRenownRise } from '../ui/levelNotice.js';
import { appStorage } from '../platform/appStorage.js';
import { installLegendHost, legendHeld } from '../systems/legend/legendHost.js';
import { installDailyRoad } from '../systems/dailyRoad/dailyRoadHost.js';   // BUNNYFALL (2026-12-22, Daily Road)
import { arenaFloorRoomOf } from './arenaLaw.js';
import { audio } from '../audio/audio.js';
import {
  AURA_FORGET_S, AURA_KINDLE_S, auraBeastStep, auraCapeStep, auraLookOf, auraMotionStep, auraSpriteBones,
  auraSpritePosed, auraWearers, auraWingLights, CLOAK_BONES,
} from '../render/auraRing.js';
import { BAND_LIFE_MS, bandWordOf } from '../travel/travelBands.js';
import { BANK_REGION_COUNT, createBankAccounts, goldRegion } from '../trade/banking.js';
import { bindings } from '../ui/input.js';
import { bloodHit } from '../combat/bloodDecals.js';
import {
  BUILD_POLL_MS, buildUpdateSeen, buildUpdateText, liveBuildTag, relayRestartText, relayVersionSeen,
} from './updateNotice.js';
import { BUILD_TAG } from '../buildTag.js';
import { CAMP_CULL_DISTANCE, ENCOUNTER_CULL_DISTANCE } from '../characters/exteriorFoes.js';
import { CAPSULE_HEIGHT, climbPoseOf, RIDE_EYE_HEIGHT } from '../player/motor.js';
import {
  caravanKeyOf, caravanRoomOf, privateBoatRoom, privateInteriorOf, privateInteriorPrefix, privateInteriorRoom,
} from './privateInterior.js';
import { CARD_WAIT_MS } from './profileCard.js';
import {
  CHAN_OLD_RELAY_TEXT, CHAT_REJOIN_MS, EMOTE_OLD_RELAY_TEXT, GUILD_OLD_RELAY_TEXT, LANG_OLD_RELAY_TEXT,
  langJoinedText, nextRegionRoom, NO_GUILD_TEXT, NO_LANG_TEXT, notJoinedText, OPT_CHANNELS, optJoinedSayText,
  optJoinedText, optLeftText, optWaitText, partyNoteTab, regionJoinedText, ROLL_OLD_RELAY_TEXT, tradeChanOldText,
} from './chat.js';
import { channelOf, hubShardsSupported, isChannelShard } from './hubShards.js';
import { characterIdOf } from '../characters/characterId.js';
import { checkpointWhenDue } from '../saves/onlineCheckpoint.js';
import { chooseTable, tableMoveSpeed } from '../player/eotbBillboard.js';
import { combatVisualsOn, peerDraw } from '../combat/combatVisuals.js';
import { composeLook, peerWearsSkin } from './remotePlayers.js';
import { createFallenBeacon, fallenBeaconMarks } from '../party/fallenBeacon.js';
import { skinRidersFor } from './skinRiders.js';
import { createSkinSwapPuff, createOwnPuffGate } from '../render/skinSwapPuff.js';
import { lookSkinId, lookSkinKnown, skinArtState } from '../characters/customSkins.js';
import { computeEntityMods } from '../characters/entityMods.js';
import { concealBits, hasActiveEffect, lookConcealBits } from '../magic/effects.js';
import { COURT_TEXT, courtArenaAt } from '../world/gateArena.js';
import { createAccountVaultBook } from './accountVaultBook.js';
import { createDuelPrompt } from '../ui/duelPrompt.js';
import { createEmoteWheel } from '../ui/emoteWheel.js';
import { createTouchFx } from '../scenes/touchFx.js';
import { getBazaarGothwayHost } from '../scenes/bazaarBetwixtRoom.js';
import { emoteText } from './chatCommands.js';
import { ownGroundPose } from '../rp/groundPoseHost.js';
import { portraitNode } from '../rp/rpPortrait.js';   // RP7: the inspect window's portrait   // RP5: sitting on the ground and kneeling
import { createHeartbeat, whileLive } from './heartbeat.js';
import { createPageWindow, pageView } from '../ui/pageWindow.js';
import { createProfileWindow, profileView, setProfilePortrait } from '../ui/profileWindow.js';
import { setPortraitComposer } from '../ui/playerPortraits.js';
import {
  createRenownTracker, renownAnswer, renownFoeLevel, renownReportSoon, setRenownKillHandler,
} from './renownTracker.js';
import { createRollTracker, rollEntityDoors } from './npcRollTracker.js';
import { createSiegeHud } from '../ui/siegeHud.js';
import { createSocialMenu, plaqueRowFor, socialPlaqueRows } from '../ui/socialMenu.js';
import { createSocialPanel, LETTERS_SIGNED_OUT_TEXT, NO_PARTY_TEXT, TRY_AGAIN_TEXT } from '../ui/socialPanel.js';
import { creditKeptKills, isPrivateQuestFoe, KeptKillLedger } from '../systems/quest/questFoeHost.js';
import { cromwarkPeace } from '../world/wild/cromwark.js';
import { crowdKept, gateCrowdMax } from './gateCrowd.js';
import { deckPose as csaDeckPose, localOf as csaLocalOf } from '../systems/naval/comeSailAwayAboard.js';
import { DeathScreen } from '../ui/deathScreen.js';
import { dfuBlowWear, lowerCondition } from '../characters/equip.js';
import { drawEnhancedStatusLine } from '../ui/enhancedHudText.js';
import { drawText } from '../ui/text.js';
import { drinkWorn, setsDueling, setSetsDueling } from '../items/sigilSets.js';
import { DUEL_RADIUS_M, DUEL_RANGE_M } from './duelSession.js';
import { SIEGE_HIT as DUEL_REF_KIND } from './siegeRef.js';
import {
  duelAttackerOf, duelStandIn, duelSwingOf, duelWeaponOf, duelWearDamage, resolveDuelStrike,
} from '../combat/duelCombat.js';
import { effectVfxBits } from '../magic/effectVisuals.js';
import { egRoomKey } from './eliteGates/egLaw.js';
import { ENEMY_HIT_VOLUME, hitSoundFor, PLAYER_HIT_VOLUME, SOUND } from '../audio/soundClips.js';
import { enhancedHudScale } from '../ui/enhancedHud.js';
import { entityMaxEncumbrance, reportPlayerAttack } from '../combat/formulas.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { FOES_FULL_MS, FOES_MS, FOES_STALE_MS, roomKeyFor } from './online.js';
import { gateRoomKey, isGateRoom } from './gateLaw.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { glyphMarks } from '../ui/playerBadge.js';
import { GuildBook } from './guildBook.js';
import { guildRosterSource, localRosterSource, partyRosterSource, placedRosterSource } from './roster.js';
import { hasDaggerfallArrows } from '../combat/fpArm.js';
import { HIT_FLASH_S, hitFlashStrength, setBatchHitFlash } from '../combat/hitFlash.js';
import { horseRigFor } from '../world/horseRig.js';
import { houseLine } from './houseLaw.js';
import { hudScale } from '../ui/hud.js';
import { inTradeRange, TRADE_RANGE_M, tradeDistance } from './tradeSession.js';
import { isRiding, TRANSPORT_MODES } from '../travel/transport.js';
import { isTouchDevice } from '../ui/touchDevice.js';
import { itemLongName } from '../items/itemInfo.js';
import { keepsQuestItem } from '../items/itemTransfer.js';
import {
  keptLetterTokens, keptPageTokens, letterOfPage, PAGE_GONE_TEXT, PAGE_NO_READERS_TEXT, PAGE_UNSUPPORTED_TEXT,
  pageShownText, pageTooFarText,
} from './journalPage.js';
import { legacyOn } from '../systems/legacy/settings.js';
import { liveLycanthropy } from '../afflictions/lycanthropy.js';
import { madeRuleHere } from '../characters/madeLevel.js';
import { MailBox, mailNoticeText } from './mail.js';
import { markFoeStruck } from '../ui/hudFoeTarget.js';
import { materialCountLabel } from '../professions/profItems.js';
import { mergePartyAutomap } from '../maps/automap.js';
import { modSetting } from '../mods/modSettings.js';
import { auraVisualIntensity } from '../magic/spellVisualSettings.js';
import { mwViewBodyBones, mwViewSpriteFacing, mwViewSpriteFigure, mwViewThirdPerson } from '../player/mwView.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { createEmbraceHost } from '../systems/vampire/embraceHost.js';
import { openPeers, peerIdOfKey, peerRelationText, pickPeerInFront, SOCIAL_REACH } from '../player/socialPick.js';
import { ownAura, ownNameAsAt } from '../characters/ownGlyphs.js';
import { packTradeRefusal } from '../trade/tradePack.js';
import { peerBodyYaw } from './peerClimb.js';
import { peerIsWolf } from './peerBodies.js';
import { peerRangeOf } from './peerRange.js';
import { peerTorchLight, torchPoseByte, waistLanternPoseBit } from '../player/playerTorch.js';
import { performingTag } from '../trade/tavernSocial.js';
import { rpPoseField, rpNameTag } from '../rp/rpProfileHost.js';   // BUNNYFALL RP suite
import { plaqueActionSelection, plaqueLightFirst } from '../items/quickLoot.js';
import { PLAY_HERE_LABEL, SEAT_MID_TEXT, SEAT_NOTICE } from './oneSeat.js';
import { playerEntity } from '../characters/playerEntity.js';
import { playerMeleeCanHit } from '../combat/playerWeapon.js';
import { playerPainVoice, playPlayerVoice } from '../combat/hostCombat.js';
import { playerTradeReady } from '../ui/playerTradeDoor.js';
import { poseFx } from './peerFx.js';
import { gadgetPose, createGadgetPeers } from '../systems/gadgets/gadgetRuntime.js';
import { druidPose, createDruidPeers } from '../systems/druid/druidRuntime.js';
import { PostBox, postNoticeText } from './serverPost.js';
import { projectToScreen } from '../player/tapRay.js';
import {
  questBusyAgain, receiveSharedQuest, sayShareRefusal, shareReceivedLine, shareRefusedLine, shareSomeone,
  syncBaselineAfter,
} from '../systems/quest/questShare.js';
import { quickslotTag } from '../ui/quickslotTags.js';
import { RAIDER_LIFE_MS, raiderWordOf } from '../systems/naval/seaRaiders.js';
import { raidObjWord, raidTownsFor, raidWireWord } from '../worldEvents/raidingParties.js';
import { rayPersonDistance } from '../talk/townTalk.js';
import { realmDoorShut, realmGoldAct } from '../saves/realmSaves.js';
import { realmLetterOfCredit } from './realmGoldLaw.js';
import { RECEIVER_MARKS } from './realmTradeLaw.js';
import { regionChaseWords } from '../travel/regionChase.js';
import { renownKillXp, renownPartyXp, renownQuestXp, renownText } from './renown.js';
import { RESURRECT_HOLD_MS, rezFor, rezSnapshot } from '../magic/resurrect.js';
import { riddenHorseLook } from '../travel/horseCoats.js';
import { RIDE_ASK_TTL_MS, RIDE_TEXT } from '../travel/wagonSeats.js';
import { rollNoticeDoors } from '../guilds/rollNoticeHost.js';
import { sdRoomKey } from './sdLaw.js';
import { seatLinesOf, seatRankAt } from './npcChapterLaw.js';
import { sellProceeds } from '../trade/tradeModes.js';
import { sendRaiseWord } from './raiseWord.js';
import { setFirmamentOnline } from '../characters/firmamentLive.js';
import { setHudRenown } from '../ui/hudRenown.js';
import { setItemFields } from '../items/itemTemplates.js';
import { setMidScreenText } from '../ui/midScreenText.js';
import { setRenownLayer } from '../characters/renownLayer.js';
import { setSigilOnline, setSigilRenown } from '../items/sigil.js';
import { shownSpellName } from '../items/loot.js';
import { SIEGE_DISMOUNT_TEXT, siegeCastClamp, siegeSpellNumbers } from '../combat/siegeCombat.js';
import { SocialState } from './social.js';
import { standsRail } from '../world/arenaFloor.js';
import { starsFor } from './firmament/firmamentLaw.js';
import { startPlayClock } from './playClock.js';
import { travellerDue, travellerMarkOf } from '../travel/travellerMarks.js';
import { tvOwnGrow } from '../player/travelCamera.js';
import { validStaffDestination } from './staffTeleport.js';
import { wedMineText, wedWhyText } from './wedSession.js';
import { wildHere, wildZoneKind } from '../world/wildZone.js';
import { withoutFirmament } from '../characters/firmamentPowers.js';
import { worldCoordToMapPixel } from '../world/streamingWorld.js';
import { worldPlaqueOn } from '../ui/worldPlaque.js';
import { timeScale as worldTimeScale } from '../world/timeScale.js';
import { worldViewportRect } from '../ui/hudLarge.js';
import { YesNoBoxWindow } from '../ui/yesNoBox.js';
import { createCoopThrow } from './coopThrowHost.js';
import { playCoopSound } from '../audio/coopSounds.js';
import { setCrosshairCoop } from '../ui/hudCrosshair.js';
import { stanceBits } from '../combat/coopStance.js';
import { setCoverSource } from '../combat/shieldCover.js';
import { guardState } from '../combat/shieldGuard.js';
import { heldShield } from '../combat/meleeRework.js';
import { tellDiary } from '../systems/diary/diaryBus.js';   // BUNNYFALL: the adventure diary

/** @param {any} shared */
export function createOnlineWorld(shared) {
  const {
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
  } = shared;
  mountOnlinePsijicSeals();
  const peerRidesIn3d = (d) => !!shared.peerBodies?.enabled() && horseRigFor(renderer).ready() && d.shown?.rd === POSE_RIDE.Horse && !d.shown?.wb && !shared.peerBodies.failureOf(d.look, d.shown, d.glyphs);

  let _hsLatch = false;

  const seatOut = () => shared._seatOut || !!shared.online?.superseded || !!shared.chatLinks?.get('world')?.superseded;

  const socialLink = () => { const tab = shared.chatLog?.tabs.find((t) => t.room === SOCIAL_ROOM); return tab ? (shared.chatLinks?.get(tab.id) ?? null) : null; };

  let _raidTownsSent = false;
  const offerRaidTowns = (link, h, tries = 3) => {
    if (_raidTownsSent) return;
    void raidTownsFor(h).then((text) => {
      if (text) { if (link.sendRaidTowns(h, text)) _raidTownsSent = true; return; }
      if (tries > 1) setTimeout(() => offerRaidTowns(link, h, tries - 1), 10_000);
    }).catch((e) => console.warn('[raid] towns table', e?.message ?? e));
  };
  const guildGone = () => { shared.guildBook?.refresh(); };
  const myGuildTag = () => socialLink()?.gt ?? null;

  const guildOld = () => { const world = shared.chatLinks?.get('world'); return world?.status === 'open' && !world.guildOk; };
  const socialRowActions = (peerId) => {
    if (!shared.social || !peerId) return [];
    const a = shared.social.actionsFor(peerId);
    return [
      { label: 'Add friend', enabled: a.canFriend, why: a.whyNotFriend, run: () => socialLink()?.sendSocial({ k: 'friend.request', peer: peerId }) ?? false },
      { label: 'Invite to party', enabled: a.canInvite, why: a.whyNotInvite, run: () => socialLink()?.sendSocial({ k: 'party.invite', peer: peerId }) ?? false },
    ];
  };

  let peerAct = null;
  let peerNote = null;

  let _duelRingSaid = null;

  const DUEL_RING_STALE_MS = 6000;

  const foesStream = (now) => {
    if (!shared.online || shared.online.status !== 'open') return false;
    // In a cell everyone streams their own enemies; in a world room only the host does.
    const cell = isCellRoom(shared.online.room);
    if (!cell && (!shared.online.isHost() || !isWorldRoom(shared.online.room))) return false;
    // With nobody else in the room the stream is quiet and its next frame is owed full, so a joiner sees all.
    // A raid I run or have kills in still streams: the relay credits raid kills only up to the raider corpses it
    // sees in these frames, so a quiet stream would leave the raid open and spawning until it timed out.
    if (shared.online.othersHere === 0 && !(cell && raidWireWord())) { shared._foesFullAt = -Infinity; return false; }
    if (now - shared._foesSentAt < FOES_MS) return false;
    shared._foesSentAt = now;
    const full = now - shared._foesFullAt >= FOES_FULL_MS;
    const csaMoved = cell && csaWord(null, full);
    const csaAboardMoved = cell && csaAboardWord(null, full);
    const bandMoved = cell && bandWord(null, full);
    const navalMoved = cell && navalWord(null, full);
    const seaRaidMoved = cell && seaRaidWord(null, full);
    const bazaarMoved = cell && !!getBazaarGothwayHost(shared)?.isWireDirty();
    const frame = cell ? ((shared.modes?.mode ?? 'exterior') === 'exterior' ? exteriorFoes.foesFrame(full, shared._hccDirty || csaMoved || csaAboardMoved || bandMoved || navalMoved || seaRaidMoved || bazaarMoved) : null) : shared.modes?.dungeonFoesFrame?.(full);
    if (!frame) return false;
    if (cell && full) frame.c = camps.wireRecords(campToWire); if (cell && (full || shared._hccDirty)) { frame.hv = hcc.wireRecord(campToWire); shared._hccDirty = false; } if (cell) duelRingWord(frame, full); if (cell) csaWord(frame, full); if (cell) csaAboardWord(frame, full); if (cell) bandWord(frame, full); if (cell) navalWord(frame, full); if (cell) seaRaidWord(frame, full); if (cell) { const rk = raidWireWord(), ro = raidObjWord(); if (rk) frame.rk = rk; if (ro) frame.ro = ro; } if (cell) portalWord(frame, full); if (cell) { const bz = getBazaarGothwayHost(shared)?.wireWord(full); if (bz) frame.bz = bz; } if (cell && frame.hv !== undefined) frame.wr = shared.wagonRiders?.word() ?? null;
    const said = { full, cell, room: shared.online.room };
    if (_foesQuiet.skip(frame, said)) { shared._foesFullAt = now; return false; }
    if (!shared.online.sendFoes(frame)) { shared._foesFullAt = -Infinity; _foesQuiet.sent(frame, said, false); return false; }
    if (full) shared._foesFullAt = now;
    _foesQuiet.sent(frame, said);
    return true;
  };
  const ownStream = (now) => {
    if (!shared.online || shared.online.status !== 'open' || !shared.online.ownOk || !isWorldRoom(shared.online.room)) return false;
    const m = shared.modes?.mode ?? 'exterior';
    if (m !== 'interior' && m !== 'dungeon') return false;
    if (shared.online.othersHere === 0) { shared._ownFullAt = -Infinity; return false; }
    if (now - shared._ownSentAt < FOES_MS) return false;
    shared._ownSentAt = now;
    const full = now - shared._ownFullAt >= FOES_FULL_MS;
    const frame = shared.modes?.ownFoesFrame?.(full);
    if (!frame) return false;
    if (!shared.online.sendOwnFoes(frame)) { shared._ownFullAt = -Infinity; return false; }
    if (full) shared._ownFullAt = now;
    return true;
  };

  const _actLive = () => !!(shared.online && shared.online.status === 'open' && isWorldRoom(shared.online.room));
  const _onlineWorldSession = () => onlineOn || !!(shared.online && shared.online.status === 'open' && (isWorldRoom(shared.online.room) || isCellRoom(shared.online.room)));
  // The pending act set outlives the socket and is flushed on return; it clears only outside a world room.
  const _actRoom = () => !!(shared.online && (isWorldRoom(shared.online.room) || isWorldRoom(shared._onlineKey)));

  const actTooBig = (keys) => { for (const k of keys) if (!_actTooBig.has(k)) { _actTooBig.add(k); console.warn(`[online] act frame too large to send, dropped: ${k}`); } };
  const actSend = (data) => {
    if (!_actRoom()) { _actPend.clear(); return false; }
    if (!_actLive()) { for (const k of [...((data?.a ?? []).map((r) => r.key)), ...((data?.l ?? []).map((r) => r.k))]) _actPend.add(k); return false; }
    // A camp frame is self-contained: it goes now or not at all, since the next change says every camp again.
    if (Array.isArray(data?.c) && !(data?.a?.length) && !(data?.l?.length)) return actFrameFits(data) ? shared.online.sendAct(data) : false;
    // A rest ask is self-contained too: it goes now or is dropped, and the next hour rolls again.
    if (data?.rs && !(data?.a?.length) && !(data?.l?.length)) return actFrameFits(data) ? shared.online.sendAct(data) : false;
    // Dungeon Systems records too: each change sends the records it touched, and the room's memory carries them all.
    if (data?.ds && !(data?.a?.length) && !(data?.l?.length)) return actFrameFits(data) ? shared.online.sendAct(data) : false;
    const keys = [...((data?.a ?? []).map((r) => r.key)), ...((data?.l ?? []).map((r) => r.k))];
    if (!keys.length) return false;
    let out = _actPend.size ? (shared.modes?.placeActionRecords?.([...new Set([..._actPend, ...keys])]) ?? data) : data;
    if (out !== data && !actFrameFits(out)) out = data;
    if (!actFrameFits(out)) { actTooBig(keys); return false; }
    if (!shared.online.sendAct(out)) { for (const k of keys) _actPend.add(k); return false; }
    _actPend.clear();
    return true;
  };

  const hitSend = (hit, fate = null) => _hits.send(hit, fate);
  const hitFlush = (now) => _hits.flush(now);
  const actFlush = () => {
    if (!_actPend.size) return false;
    if (!_actRoom()) { _actPend.clear(); return false; }
    if (!_actLive()) return false;
    const data = shared.modes?.placeActionRecords?.([..._actPend]);
    if (!data) { _actPend.clear(); return false; }
    if (!actFrameFits(data)) { actTooBig([..._actPend]); _actPend.clear(); return false; }
    if (!shared.online.sendAct(data)) return false;
    _actPend.clear();
    return true;
  };
  const dungeonAuthority = (now = performance.now()) => !(shared.online?.room && isWorldRoom(shared.online.room) && shared.online.status === 'open' && shared.online.host && !shared.online.isHost() && seatClock.live(now));

  const ROOM_HOLD_MS = 500;
  const ONLINE_LOOK_CHECK_MS = 250;

  // One shared minter caches no token, so each socket mints a fresh one, as the relay's spend-once rule needs.
  // Each mint's answer names this device's player, and every live session adopts it.
  // `chatLinks` is read at answer time, since the links are built later and rebuilt on rejoin.
  // The Renown level only ever rises here, since a token minted before a rise must not take it back.
  let renownNow = null;

  const renownXpAdopt = (xp) => {
    if (onlineOn && Number.isSafeInteger(xp) && xp >= 0 && (shared.renownXp === null || xp > shared.renownXp)) shared.renownXp = xp;
  };
  const renownAdopt = (level) => {
    if (!onlineOn || !Number.isSafeInteger(level) || level < 1) return renownNow;
    if (renownNow !== null && level <= renownNow) return renownNow;
    renownNow = level;
    firmBook?.read().catch(() => {});
    if (!seatOut()) setRenownLayer(playerEntity, level);
    setSigilRenown(level);
    computeEntityMods(playerEntity);
    return renownNow;
  };

  let _nameAsAtSeen;
  const nameAsFrame = () => {
    const at = ownNameAsAt();
    if (at === _nameAsAtSeen) return;
    const first = _nameAsAtSeen === undefined;
    _nameAsAtSeen = at;
    if (first || !shared.online) return;
    shared.online.rehello?.();
    for (const link of shared.chatLinks?.values?.() ?? []) link.rehello?.();
  };
  const staffGlyphs = () => shared._staffGlyphs;
  let _privateSource = null, _privatePrefix = null;
  function privateRoomHere(identity) {
    if (shared.modes?.caravanRoom) {
      if (caravanRelayOk()) return caravanRoomHere(identity);
      if (caravanKeyOf(identity?.privateRoom)) return null;
    }
    // Old relays accept arbitrary room names without this room's owner gate.
    // Never advertise personal presence through one of those relays.
    if (!shared.chatLinks.get('world')?.staffTeleportOk || !shared.social?.acct || !realmSession?.id) return null;
    if (identity?.privateRoom) return identity.privateRoom;
    const source = `${shared.social.acct}:${realmSession.id}`;
    if (_privateSource !== source) {
      _privateSource = source; _privatePrefix = null;
      privateInteriorPrefix(shared.social.acct, realmSession.id).then((prefix) => {
        if (_privateSource === source) _privatePrefix = prefix;
      }).catch(() => { if (_privateSource === source) _privateSource = null; });
    }
    if (identity?.boatUid) return privateBoatRoom(_privatePrefix, identity.boatUid);
    return privateInteriorRoom(_privatePrefix, _questLoc()?.mapTableData?.mapId, identity?.buildingKey);
  }
  // The relay room for a caravan is `caravan:<k>`, with `k` the owner park key.
  // An older relay keeps no caravan room and is asked for none.
  let _caravanKeyFor = null, _caravanKey = null;
  function myParkKey() {
    const c = characterIdOf(playerEntity);
    if (!shared.social?.acct || !c) return null;
    const source = `${shared.social.acct}\n${c}`;
    if (_caravanKeyFor !== source) {
      _caravanKeyFor = source; _caravanKey = null;
      parkKeyOf(shared.social.acct, c).then((k) => { if (_caravanKeyFor === source) _caravanKey = k; }).catch(() => { if (_caravanKeyFor === source) _caravanKeyFor = null; });
    }
    return _caravanKey;
  }
  function myCaravanRoom() { return caravanRoomOf(myParkKey()); }
  const caravanRelayOk = () => !!(shared.online?.caravanOk || shared.chatLinks?.get('world')?.caravanOk);
  function caravanRoomHere(identity) {
    return caravanKeyOf(identity?.privateRoom) ? identity.privateRoom : myCaravanRoom();
  }
  // x and z are native world coordinates outdoors and in buildings; dungeon and court positions are local.
  // y is never grounded.
  function staffDestination() {
    if (!walkMode || !shared.playerSpawned || worldMoveBusy() || shared.modes?.transitioning || seatOut() || !(playerEntity.health > 0)) return { error: 'busy' };
    if (shared.siegeSession?.active() || shared.royalSession?.active()) return { error: 'battle' };
    const mode = shared.modes?.mode ?? 'exterior';
    const identity = shared.modes?.roomIdentity?.();
    if (identity?.kind === 'arena') return { error: 'battle' };
    const caravanRoom = mode === 'interior' ? shared.modes?.caravanRoom ?? null : null;
    const caravanOut = caravanRoom ? caravanDoorLanding({ caravanRoom }) : null;
    if (caravanRoom && !caravanOut) return { error: 'private' };
    const privateRoom = identity?.private && !caravanOut ? privateRoomHere(identity) : null;
    if (mode === 'interior' && !caravanOut && (!identity?.buildingKey || (identity.private && !privateRoom))) return { error: 'private' };
    const inside = shared.modes?.anchorContext?.();
    const inDungeon = mode === 'dungeon';
    const wc = inDungeon ? null : state.worldCoords(player.pos);
    const pixel = inDungeon ? { ...state.current } : playerTravelPixel();
    let dest = {
      kind: mode, pixel, ...(inDungeon ? inside?.dungeon ?? {} : {}),
      pos: inDungeon ? [...player.pos] : [wc.x, player.pos[1] - state.compensation[1], wc.z],
      yaw: cam.yaw, pitch: cam.pitch,
    };
    if (caravanOut) {
      const c = state.worldCoords(caravanOut.position);
      dest = { ...dest, kind: 'exterior', pos: [c.x, caravanOut.position[1] - state.compensation[1], c.z], yaw: caravanOut.yaw };
    } else if (mode === 'interior') {
      const door = inside?.interior?.door;
      dest.door = door && { ...door, buildingKey: door.buildingKey >>> 0 };
      dest.layout = identity?.layout ?? 'classic';
      if (privateRoom) dest.privateRoom = privateRoom;
      if (shared.modes?.sailingCabin) { dest.sailingCabin = shared.modes?.sailingCabin; dest.cabinOwner = shared.modes?.cabinOwner ?? shared.online?.id; }
    }
    if (inDungeon) {
      const gate = shared.modes?.gateArenaGate?.();
      if (gate) dest = { ...dest, kind: 'gate', gate: shared.gateLink?.withCourt?.(gate) ?? gate };
      else if (shared.ohAbyss?.active) dest = { ...dest, kind: 'abyss', abyss: shared.ohAbyss.data };
      else {
        const loc = shared.modes?.dungeonLocation, id = loc?.mapTableData?.mapId;
        dest.mapId = Number.isInteger(id) ? id >>> 0 : null;
        const dungeonId = loc?.dungeon?.recordElement?.header?.locationId;
        if (Number.isInteger(dungeonId) && dungeonId >= 0) dest.locationKey = `dungeon:${dungeonId}`;
      }
    }
    if (mode === 'exterior' && csaOn()) {
      const ab = csaAboard.aboard;
      const boat = ab?.boat ?? (csaRuntime?.isSailing() ? csaRuntime.state.CurrentBoat : null);
      if (boat) {
        const owner = ab?.owner ?? shared.online?.id;
        const slot = ab?.slot ?? csaRuntime.AllBoats.filter((b) => b.GameObject?.activeSelf).indexOf(boat);
        // The ordinary aboard word rounds to centimeters; a staff landing does not.
        const local = csaLocalOf(csaDeckPose(boat), player.pos);
        dest.boat = { owner, slot, local, ...(boat.uid ? { uid: boat.uid } : {}) };
      }
    }
    dest = validStaffDestination(dest);
    return dest ? { dest } : { error: 'unavailable' };
  }

  const renownRose = (level) => {
    const was = shared.renownSaid ?? level - 1;
    shared.renownSaid = level;
    announceRenownRise(level, { stars: starsFor(level) - starsFor(was), say: (t) => townTalk.say(t) });
    tellDiary('renown', { level });
  };
  const renownTracker = onlineOn ? createRenownTracker({
    report: (c, xp, name, rid, region) => renownAccount.report(c, xp, name, rid, region),
    leave: (c, xp, name, rid, region) => renownAccount.leave(c, xp, name, rid, region),
    character: () => characterIdOf(playerEntity),
    region: () => { const px = playerTravelPixel(); const r = maps.getRegionIndexAt(px.x, px.y); return Number.isSafeInteger(r) ? r : null; },
    name: () => (typeof playerEntity?.name === 'string' ? playerEntity.name : null),
    earning: () => !!shared.online && !seatOut(),
    onAnswer: (data, sent) => {
      const a = renownAnswer(data, sent, shared.renownSaid);
      renownXpAdopt(a.xp);
      renownAdopt(a.level);
      if (a.order) shared.online?.sendRenownOrder?.(a.order, a.level);
      if (a.announce !== null) renownRose(a.announce);
    },
    onStop: (error) => tradeSay(`${accountRefusalText(error)} This character is earning no Renown.`),
    soon: () => renownReportSoon({ xp: shared.renownXp, pending: renownTracker?.pending() ?? 0 }),
  }) : null;
  const rollTracker = onlineOn && realmSession ? createRollTracker({
    io: accountRoll({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }),
    character: () => realmSession.id,
    lease: () => realmSession.lease,
    ...rollEntityDoors(() => playerEntity),
    kept: () => shared.rollKept,
    keep: (k) => { shared.rollKept = k; },
    ...rollNoticeDoors({ entityOf: () => playerEntity, say: (text) => chatNotice(text) }),
    onSeats: (seats, before) => { for (const line of seatLinesOf(before, seats)) chatNotice(line); },
    onStop: (error) => {
      if (error === 'roll-seed' || error === 'roll-claim') chatNotice(accountRefusalText(error));
      else if (error !== 'chapters-closed') console.warn('[roll] the Roll stopped:', error);
    },
  }) : null;
  const seatRankHere = (/** @type {number} */ faction) => {
    if (!rollTracker?.held || rollTracker.stopped) return null;
    const px = playerTravelPixel();
    const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
    return seatRankAt(rollTracker.seats, faction, region);
  };
  const sigilDrinks = (xp) => {
    const held = (shared.modes?.liveArm?.()?.rig ?? weaponRig).playerWeapon?.strikingWeapon ?? null;
    const drank = drinkWorn(playerEntity, held, xp, itemLongName);
    for (const line of drank.lines) townTalk.say(line);
    if (drank.rose) computeEntityMods(playerEntity);
  };
  // BUNNYFALL (2026-12-22): the Daily Road's three errands, on Notices of the Realm (systems/dailyRoad)
  installDailyRoad({ api: accountDailyRoad({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }), online: () => !!shared.online, legend: legendHeld,
    xp: () => (Number.isSafeInteger(shared.renownXp) ? shared.renownXp : null), say: (text) => chatNotice(text), maps, here: () => playerTravelPixel(),
    running: () => [...(shared.questBridge?.machine?.quests?.values?.() ?? [])].filter((q) => !q.questComplete && !q.questTombstoned).map((q) => String(q.questName ?? '').toUpperCase()) });
  if (renownTracker) {
    // BUNNYFALL: Legend ranks - starts chapters once their gate is reached and claims finished ones (systems/legend)
    installLegendHost({ chapter: accountLegend({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }).chapter, character: () => characterIdOf(playerEntity), xp: () => shared.renownXp, machine: () => shared.questBridge?.machine, questLists: () => shared.questBridge?.questLists, say: (text) => chatNotice(text), online: () => !!shared.online && !seatOut(), room: () => shared.social?.party?.leader ?? shared.social?.acct ?? null });
    setHudRenown(() => ({ level: renownNow, xp: shared.renownXp, pending: renownTracker.pending() }));
    globalThis.addEventListener?.('pagehide', () => { renownTracker.leave(); });
    setRenownKillHandler((foe) => { const party = 1 + (shared.partyNear()?.length ?? 0); const xp = renownPartyXp(renownKillXp(renownFoeLevel(foe), renownNow), Number.isInteger(foe?._fightN) ? Math.min(party, foe._fightN) : party); renownTracker.earn(xp); sigilDrinks(xp); seatEdicts.campCleared(foe?.site).catch(() => {}); });
    const paid = new Set();
    shared.renownQuestEnded = (q) => {
      if (!q?.questSuccess) return;
      const key = String(q.uid ?? q.questName ?? '');
      if (!key || paid.has(key)) return;
      paid.add(key);
      const xp = renownQuestXp(playerEntity.level, renownNow);
      renownTracker.earn(xp);
      sigilDrinks(xp);
    };
  }
  // The play clock starts here, once, since bootWorld runs once per page; a hidden page does not knock.
  const heartbeat = createHeartbeat({
    fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage(),
    visible: () => globalThis.document?.visibilityState !== 'hidden',
  });
  // A knock waiting as the page hides is sent at once and kept alive past the page.
  globalThis.document?.addEventListener?.('visibilitychange', () => { heartbeat.tick(); });
  startPlayClock({
    beat: () => heartbeat.beat(),
    visible: () => globalThis.document?.visibilityState !== 'hidden',
  });
  let emoteWheel = null;
  heartbeat.add('festivals', shared.playerFestivals.heartbeatPart());
  if (noticeBook) heartbeat.add('board', noticeBook.heartbeatPart(() => (shared._noticeTown && performance.now() - shared._noticeTown.at < FRAME_LIVE_MS ? shared._noticeTown.mapId : null)));
  const keptKills = new KeptKillLedger();

  const socialStart = () => {
    const link = socialLink();
    if (!link) return;
    const tab = shared.chatLog.tabs.find((t) => t.room === SOCIAL_ROOM);
    if (!link.acct) {
      if (!_noAccountSaid) { _noAccountSaid = true; shared.chatLog.push(tab.id, { text: NO_ACCOUNT_TEXT, system: true }); }
      return;
    }
    shared.social = new SocialState({ acct: [storedSession(appStorage())?.id, link.acct].filter(Boolean) });
    chatSafety.adoptSocial();
    link.onSocial = (f) => { shared.social.apply(f); };
    shared.social.askHonorFriends = () => !!shared.social?.honorShop && !!socialLink()?.sendSocial({ k: 'honor.friends' });
    shared.social.buyHonor = (reward) => !!shared.social?.honorShop && !!socialLink()?.sendSocial({ k: 'honor.buy', reward });
    link.onParty = (acct, p) => {
      shared.social.applyParty(acct, p);
      shared.partyPing?.hear(acct, p);
      if (p?.qk && shared.social.inMyParty(acct)) creditKeptKills(shared.questBridge?.machine, keptKills, acct, p.qk, Date.now());
    };
    link.onAmap = (acct, _name, k, r) => { if (shared.social.inMyParty(acct)) mergePartyAutomap(k, r); };
    wireQuestParty({ link, inMyParty: (acct) => shared.social.inMyParty(acct), machine: () => shared.questBridge?.machine, inParty: () => !!shared.social?.party,   // QUEST-FILES
      metresTo: (acct) => { const m = shared.partyNear?.()?.find((x) => x.acct === acct); return m ? tradeDistance(player.feetAt(), m.feet) : null; },
      nameOf: (acct) => shared.social?.party?.members.find((x) => x.acct === acct)?.name ?? acct });
    // The receiver gates all run inside receiveSharedQuest; this reads only the result and says it in a word.
    link.onQuestShared = (acct, name, quest) => {
      if (!shared.social.inMyParty(acct)) return;
      const who = name || shareSomeone();
      const result = receiveSharedQuest(shared.questBridge?.machine, shared.questBridge?.questLists, quest.questName, quest.data, {
        memberships: activeMemberships(playerEntity),
        carriesQuestItem: (res) => keepsQuestItem(playerEntity, res),
        from: acct,
      });
      const label = quest.displayName || quest.questName;
      if (result.ok) {
        if (!result.resync && acct) _questSharer.set(quest.questName, acct);
        // A resync stays quiet; only the first, fresh receipt of a shared quest gets an on-screen note.
        if (!result.resync) setMidScreenText(shareReceivedLine(who, label));
        // What was just received is recorded as seen, so a resync's log change is not shared back to the party.
        const q = shared.questBridge?.machine?.sharedCandidateNamed(quest.questName);
        if (q) _questSyncSeen.set(quest.questName, syncBaselineAfter(q, result, _questSyncSeen.get(quest.questName)));
        if (quest.data?.final === 1) _questSharer.delete(quest.questName);
        return;
      }
      if (result.reason === 'finished') return;
      if (result.reason === 'shelved' && quest.data?.sync === 1) return;
      // A refusal is never said for a final: a partner's finish is no offer.
      if (quest.data?.final === 1 || (quest.data?.sync === 1 && result.reason === 'done')) return;
      if (!sayShareRefusal(_questRefusalSaid, acct, quest.questName, result, quest.data?.sync === 1, `${quest.data?.shareId ?? ''}|${quest.data?.build ?? ''}`)) return;
      setMidScreenText(shareRefusedLine(result, who, label, quest.data?.build ?? null));
    };
    // A final refused as 'busy' goes back on the pending finals; an ordinary sync never does,
    // since sent as a final it would end the party's copies early.
    link.onQuestBusy = (quest) => { questBusyAgain(shared.questBridge?.machine, quest, _questSyncSeen); };
    shared.social.onNote = (note, text) => {
      if (text) shared.chatLog.push(partyNoteTab(note, shared.social, tab.id), { text, system: true });
      // BUNNYFALL (2026-12-23): someone else joining my party, or a friend request answered, goes in the adventure diary
      if (note?.acct !== shared.social.acct && (note?.code === 'party.joined' || note?.code === 'friend.accepted')) tellDiary(note.code === 'party.joined' ? 'party' : 'friend', { who: note.name });
    };
    shared.social.onError = (text) => { shared.chatLog.push(tab.id, { text: `Social: ${text}`, system: true }); };
    shared.mail = new MailBox({
      ioOf: () => {
        const st = appStorage();
        const s = storedSession(st);
        return s ? { fetch: (u, i) => globalThis.fetch(u, i), base: serviceBase(st), secret: s.secret, storage: st } : null;
      },
      onLetter: (event) => { shared.chatLog.push(tab.id, { text: mailNoticeText(event), system: true }); },
    });
    heartbeat.add('mail', whileLive(shared.mail.heartbeatPart(), () => performance.now() - shared._mailFrameAt < FRAME_LIVE_MS));
    shared.postBox = new PostBox({
      ioOf: () => {
        const st = appStorage();
        const s = storedSession(st);
        return s ? { fetch: (u, i) => globalThis.fetch(u, i), base: serviceBase(st), secret: s.secret, storage: st } : null;
      },
      onPost: (event) => { shared.chatLog.push(tab.id, { text: postNoticeText(event), system: true }); },
      character: () => characterIdOf(playerEntity),
      realm: realmSession && { act: (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }), abandon: (why) => realmSession.abandon(why) },
      pack: { add: (rec) => { playerEntity.items ??= []; shared.takeGateSpoil({ kind: 'item', item: setItemFields(rec) }); }, gold: (n) => { addGoldPieces(playerEntity, n); }, changed: () => { saveSoon.changed(); } },
    });
    heartbeat.add('post', whileLive(shared.postBox.heartbeatPart(), () => performance.now() - shared._mailFrameAt < FRAME_LIVE_MS));
    shared.guildBook = new GuildBook({
      door: accountGuilds({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }),
      pack: { items: () => (playerEntity.items ??= []), add: (rec) => { const it = { ...rec }; for (const k of RECEIVER_MARKS) delete it[k]; addItem((playerEntity.items ??= []), setItemFields(it), 'back'); }, changed: () => { saveSoon.changed(); },
        reach: () => _storesReached(), refuses: (it) => packTradeRefusal(it, playerEntity) },
      marks: marksBook,
      profStores: writBook ? {
        writs: writBook, open: () => profBook?.state.open === true, mine: () => profBook?.state.stores ?? new Map(), name: materialCountLabel,
        character: () => characterIdOf(playerEntity),
      } : null,
      character: () => characterIdOf(playerEntity),
      onOrders: ({ order, outOrder }) => {
        if (outOrder) socialLink()?.sendGuildOut(outOrder);
        if (order) { shared.online?.sendGuildOrder(order); for (const link of shared.chatLinks?.values?.() ?? []) link.sendGuildOrder(order); }
      },
      wallet: () => {
        playerEntity.bankAccounts ??= createBankAccounts(BANK_REGION_COUNT);
        const account = playerEntity.bankAccounts[goldRegion(playerEntity.bankAccounts, _questRegionIndex() ?? 0)] ?? null;
        return {
          gold: () => totalGoldAmount(playerEntity) + (account?.accountGold ?? 0),
          pay: (n) => payUndoable(playerEntity, n, account),
          credit: (n, { letter = false } = {}) => { if (letter) (playerEntity.items ??= []).unshift(realmLetterOfCredit(n)); else addGold(playerEntity, n); },
          paper: (n) => sellProceeds(n, { carriedWeightKg: carriedWeight(playerEntity), maxEncumbranceKg: entityMaxEncumbrance(playerEntity) }).kind === 'letterOfCredit',
          region: () => _questRegionIndex() ?? 0,
        };
      },
      realm: realmSession ? { act: (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }), abandon: (why) => realmSession.abandon(why) } : null,
      onHall: (mapId) => { onlineHomes?.ensure?.(mapId, { force: true }); },
      onRank: () => { onlineHomes?.bump?.(); onlineHomes?.ensure?.(shared._musicLoc?.mapTableData?.mapId, { force: true })?.catch?.(() => {}); },
    });
    shared.accountVault = realmSession ? createAccountVaultBook({
      door: accountVaultDoor({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }),
      character: () => characterIdOf(playerEntity),
      realm: { act: (o) => realmGoldAct({ session: realmSession, checkpoint: () => onlineCheckpoint(), ...o }), abandon: (why) => realmSession.abandon(why) },
      pack: { items: () => (playerEntity.items ??= []), add: (rec) => { const it = { ...rec }; for (const k of RECEIVER_MARKS) delete it[k]; addItem((playerEntity.items ??= []), setItemFields(it), 'back'); }, changed: () => { saveSoon.changed(); }, refuses: (it) => !!packTradeRefusal(it, playerEntity) },
      wallet: () => shared.guildBook.wallet(),
    }) : null;
    shared.socialPanel = createSocialPanel({
      social: shared.social,
      mail: shared.mail,
      guild: shared.guildBook,
      territory: () => shared.companyTerritory,
      garrison: () => shared.garrisonBook,
      farms: () => shared.farmBook,
      send: (act) => socialLink()?.sendSocial(act) ?? false,
      keepLetter: (letter) => keepLetterInJournal(letter),
      journey: () => shared.partyTravel,
      canLead: () => !!socialLink()?.partyLeadOk,
      canOpen: () => !gamePaused() && !(townTalk.hudCovered || (shared.modes?.hudCovered ?? false)),
      onOpen: () => surfaceOpen('social'),
      onClose: () => surfaceClose('social'),
      above: () => !!(shared.socialMenu?.isOpen?.() || shared.profileWin?.isOpen?.() || shared.pageWin?.isOpen?.()),
    });
    shared.partyPanel?.destroy?.();
    makePartyPanel(shared.social);
    // Acts leave through `socialLink()`, not a captured `link`, since a reconnect replaces the session object.
    shared.socialMenu = createSocialMenu({
      doc: document, win: globalThis,
      canOpen: socialMenuCanOpen,
      onOpen: () => surfaceOpen('menu'),
      onClose: () => surfaceClose('menu'),
      onAct: (act) => peerAct(act),
    });
    peerNote = (text) => { if (text) shared.chatLog.push(tab.id, { text, system: true }); };
    peerAct = (act) => {
      if (act.k === 'emote.wheel') { emoteWheel?.show({ peerId: act.peer, name: peerName(act.peer) ?? 'Someone' }); return; }
      if (act.k === 'page.read') { readPage(act.peer); return; }
      if (act.k === 'coop.throw') { coopThrow().throwAt(act.peer); return; }
      if (act.k === 'embrace.offer') { embrace().offer(act.peer); return; }
      if (act.k === 'embrace.accept') { embrace().accept(act.peer); return; }
      if (act.k === 'profile.inspect') { inspectPeer(act.peer); return; }
      if (act.k === 'duel.accept') { const r = shared.duelMgr.accept(act.peer); if (!r.ok) tradeSay(r.why === 'try again' ? TRY_AGAIN_TEXT : `You cannot accept: ${r.why}.`); return; }
      if (act.k === 'duel.decline') { shared.duelMgr.decline(act.peer); return; }
      if (act.k === 'duel.yield') { shared.duelMgr.yieldDuel(); return; }
      if (act.k === 'trade.request') {
        const r = shared.tradeMgr.request(act.peer);
        if (!r.ok) tradeSay(r.why === 'try again' ? TRY_AGAIN_TEXT : `You cannot trade with them: ${r.why}.`);
        return;
      }
      const who = peerName(act.peer) ?? shared.social?.friends.get(act.acct)?.name ?? 'them';
      const hub = socialLink();
      const went = hub?.sendSocial(act) === true;
      shared.chatLog.push(tab.id, { text: went ? socialActText(act.k, who) : (hub?.status === 'open' ? TRY_AGAIN_TEXT : NOT_CONNECTED_TEXT), system: true });
    };
    shared.touchFx ??= createTouchFx({
      doc: document,
      play: (verb, involvesMe) => {
        const warm = ['hug', 'embrace', 'cuddle', 'hold', 'nuzzle', 'comfort', 'kiss', 'handkiss'], brisk = ['highfive', 'handshake', 'fistbump', 'bump', 'pat', 'headpat', 'poke', 'tickle', 'clap'];
        const v = involvesMe ? 0.5 : 0.22;
        if (warm.includes(verb)) audio.playOneShot(SOUND.MakePotion, v, verb === 'kiss' || verb === 'handkiss' ? 1.25 : 0.95);
        else if (brisk.includes(verb)) audio.playOneShot(SOUND.ButtonClick, v, 1);
        else if (verb === 'toast' || verb === 'cheer') audio.playOneShot(SOUND.GoldPieces, v, 1);
      },
    });
    emoteWheel = createEmoteWheel({
      doc: document, win: globalThis,
      canOpen: socialMenuCanOpen,
      onOpen: () => surfaceOpen('wheel'),
      onClose: () => surfaceClose('wheel'),
      onPick: (verb, peerId) => {
        const who = peerName(peerId);
        if (!who) { peerNote?.('They are no longer here.'); return; }
        chatSend('local', emoteText(verb, who) ?? '', 'local', { me: true });
      },
    });
    setProfilePortrait((peerId, doc) => portraitNode(doc, shared.online?.peers?.get?.(peerId)?.look ?? null, (look) => shared.remotePlayers?.portrait(look) ?? Promise.resolve(null)));   // RP7
    setPortraitComposer((look) => shared.remotePlayers?.portrait(look) ?? Promise.resolve(null));   // players on the map: their portraits
    shared.profileWin = createProfileWindow({
      doc: document, win: globalThis,
      canOpen: socialMenuCanOpen,
      onOpen: () => surfaceOpen('profile'),
      onClose: () => { surfaceClose('profile'); shared._profileAsk = null; shared._profileSub = null; shared._profileView = null; },
      onDuel: (peerId) => duelChallenge(peerId),
      onWed: (peerId) => wedPropose(peerId),
    });
    shared.duelPrompt = createDuelPrompt({
      asks: () => { const a = shared.duelMgr.asks(); if (a?.length) noteFirstUse('duel'); return a; }, now: () => performance.now(), name: (id) => peerName(id) ?? 'Someone', touch: isTouchDevice(), doc: document,
      accept: (id) => { const r = shared.duelMgr.accept(id); if (!r.ok) tradeSay(r.why === 'try again' ? TRY_AGAIN_TEXT : `You cannot accept: ${r.why}.`); },
      decline: (id) => { shared.duelMgr.decline(id); },
    });
    shared.ridePrompt = createDuelPrompt({
      asks: () => shared.wagonRiders?.asks() ?? [], now: () => performance.now(), name: (id) => peerName(id) ?? 'Someone', touch: isTouchDevice(), doc: document,
      accept: (id) => { shared.wagonRiders?.accept(id); shared._hccDirty = true; }, decline: (id) => { shared.wagonRiders?.decline(id); shared._hccDirty = true; },
      line: (_peer, who) => RIDE_TEXT.asked(who), ttlMs: RIDE_ASK_TTL_MS, second: true,
    });
    shared.pageWin = createPageWindow({
      doc: document, win: globalThis,
      canOpen: socialMenuCanOpen,
      onOpen: () => surfaceOpen('page'),
      onClose: () => surfaceClose('page'),
      onKeep: (peerId, view) => keepPage(peerId, view),
    });
  };
  // C4 co-op throw (net/coopThrowHost.js): made on first use. Each frame hands the live session's coop frames to it
  // (a reconnect makes a new session), so no other module needs to know about it.
  let _coopThrow = null, _coverSet = false;
  const coopThrow = () => (_coopThrow ??= createCoopThrow({
    send: (d) => shared.online?.sendCoop?.(d) === true, isPartyMate, motor: player, yaw: () => cam.yaw,
    peerFeet: (id) => peersNear()?.find((p) => p.id === id)?.feet ?? null, name: (id) => peerName(id) ?? 'Someone',
    say: (l) => townTalk.say(l), sound: (kind) => playCoopSound(kind), now: () => performance.now() / 1000,
    mates: () => (peersNear() ?? []).filter((p) => isPartyMate(p.id)), entity: playerEntity,
  }));
  // The Embrace (systems/vampire/embraceHost.js): a vampire's offer to turn a willing player, over the coop frame.
  let _embrace = null;
  const embrace = () => (_embrace ??= createEmbraceHost({
    online: () => shared.online, entity: playerEntity, myFeet: () => player.feetAt(),
    peerFeet: (id) => peersNear()?.find((p) => p.id === id)?.feet ?? null, name: (id) => peerName(id) ?? 'Someone',
    say: (l) => tradeSay(l), saved: () => saveSoon.changed(), regionIndex: () => _questLoc()?.regionIndex ?? -1, doc: document,
  }));
  const coopStanceBits = () => stanceBits({ crouching: !!player.crouching, guardUp: guardState().up, shield: heldShield(playerEntity)?.templateIndex ?? null });
  const coopFrame = () => {
    const s = shared.online;
    if (s && !s.onCoop) s.onCoop = (id, d) => { if (!embrace().receive(id, d)) coopThrow().receive(id, d); };
    _embrace?.frame((id) => !!s?.reachesPeer?.(id));
    // C3: the jump asks the springboard first (motor.js multiplies its jumpBoost into the launch); wrapped once
    if (!player._coopJump) { const base = player.jumpBoost; player.jumpBoost = () => (base ? base() : 1) * (shared.online ? coopThrow().springBoost() : 1); player._coopJump = true; }
    // C2: party mates' shields cover me; a covered blow goes to its holder
    if (!_coverSet) { _coverSet = true; setCoverSource(() => (shared.online ? coopThrow().mates() : []), (id, dmg) => coopThrow().covered(id, dmg)); }
    _coopThrow?.frame();
    // The reticle's co-op marks (hudCrosshair.js): only while online with a party
    setCrosshairCoop(s ? coopThrow().marks(guardState().up) : null);
  };
  let _noAccountSaid = false;
  const socialMenuCanOpen = () => !gamePaused() && !(townTalk.hudCovered || (shared.modes?.hudCovered ?? false));
  const peerName = (peerId) => (peerId ? (shared.online?.peers.get(peerId)?.name || null) : null);
  const tradeSay = (text) => {
    const t = shared.chatLog?.tabs.find((x) => x.room === SOCIAL_ROOM);
    if (t) shared.chatLog.push(t.id, { text, system: true }); else townTalk.say(text);
  };
  // Trade range is meters between two bodies in this scene's frame, never a map pixel or a relay room.
  const tradeNear = (peerId) => {
    const p = peersNear()?.find((x) => x.id === peerId);
    return !!p && inTradeRange(player.feetAt(), p.feet, TRADE_RANGE_M);
  };

  const tradeActionsFor = (peerId) => {
    if (!shared.online || !playerTradeReady()) return {};
    if (!shared.online.tradeOk) return { canTrade: false, whyNotTrade: 'relay not updated' };
    if (!shared.online.reachesPeer(peerId)) return { canTrade: false, whyNotTrade: 'no link to them' };
    const far = { canTrade: false, whyNotTrade: `too far away (max ${TRADE_RANGE_M} m)` };
    switch (shared.tradeMgr.stateFor(peerId)) {
      case 'incoming': return tradeNear(peerId) ? { canTrade: true, tradeLabel: 'Accept trade' } : far;
      case 'outgoing': return { canTrade: false, whyNotTrade: 'request sent' };
      case 'active': return { canTrade: false, whyNotTrade: 'already trading' };
      case 'busy': return { canTrade: false, whyNotTrade: 'you are trading' };
      default: return tradeNear(peerId) ? { canTrade: true } : far;
    }
  };
  const peerActsFor = (peerId) => ({ ...shared.social.actionsFor(peerId), ...tradeActionsFor(peerId), canInspect: true, canReadPage: !!pageOffers.get(peerId), canEmote: !!emoteWheel, ...duelActionsFor(peerId), ...coopThrow().actionsFor(peerId), ...embrace().actionsFor(peerId) });
  const tradeFrame = () => {
    const s = shared.tradeMgr.session;
    if (s && (!shared.online || !shared.online.reachesPeer(s.peer))) shared.tradeMgr.peerGone(s.peer, 'left');
    shared.tradeMgr.tick();
  };

  const duelBody = (peerId) => (peerId ? (peersNear()?.find((x) => x.id === peerId) ?? shared.siegeNpcs?.body(peerId) ?? null) : null);
  const duelBodyIn = (near, peerId) => (peerId ? (near?.find((x) => x.id === peerId) ?? shared.siegeNpcs?.body(peerId) ?? null) : null);
  const duelWorldOf = (peerId) => { const q = peerId ? shared.online?.peers.get(peerId)?.shown : null; return q && Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) ? [q.x, q.y, q.z] : null; };
  const duelCan = () => {
    if (playerEntity.health <= 0 || shared.modes?.deathUp?.()) return 'dead';
    if ((shared.modes?.mode ?? 'exterior') !== 'exterior') return 'outdoors';
    if (!shared.online || shared.online.status !== 'open' || !shared.online.duelOk) return 'busy';
    return null;
  };
  const duelNear = (peerId) => { const b = duelBody(peerId); return !!b && tradeDistance(player.feetAt(), b.feet) <= DUEL_RANGE_M; };

  let _duelLastWeapon = null;

  const wedCan = () => (playerEntity.health <= 0 || shared.modes?.deathUp?.() ? 'busy'
    : shared.online?.status === 'open' && shared.online.wedOk ? (shared.legacyHost ? shared.legacyHost.wedRefusal() : 'house') : 'busy');
  let _wedBox = null;
  let _wedBoxPeer = null;
  const wedAsk = (peerId) => {
    if ((townTalk.overlayActive && !townTalk.overlayDone) || (shared.modes?.overlayHeld ?? false) || (shared.modes?.deathUp?.() ?? false)) return false;
    const p = shared.online?.peers.get(peerId);
    const house = p?.house ? houseLine(p.house) : null;
    _wedBoxPeer = peerId;
    _wedBox = new YesNoBoxWindow({
      rows: [`${peerName(peerId) ?? 'Someone'}${house ? `, ${house},` : ''} asks for your hand,`, 'here before the gods. Be wed?'],
      onYes: () => { _wedBox = null; _wedBoxPeer = null; shared.wedMgr.accept(peerId).then((r) => { if (!r.ok && r.why === 'gone') tradeSay('That proposal no longer stands.'); }); },
      onNo: () => { _wedBox = null; _wedBoxPeer = null; shared.wedMgr.decline(peerId); },
    });
    townTalk.showOverlay(_wedBox);
    return true;
  };
  const wedUnask = (peerId) => {
    if (_wedBoxPeer !== peerId || !_wedBox) return;
    townTalk.closeOverlay(_wedBox);
    _wedBox = null; _wedBoxPeer = null;
  };

  const wedButtonFor = (peerId) => {
    if (!shared.online || !peerId || !realmSession || !legacyOn()) return null;
    const label = 'Propose marriage';
    if (!shared.online.wedOk) return { label, enabled: false, why: 'The server does not support weddings yet.' };
    const st = shared.wedMgr.stateFor(peerId);
    if (st === 'incoming') return { label: 'Answer their proposal', enabled: true };
    if (st === 'outgoing') return { label: 'Proposal sent', enabled: false, why: 'Waiting for their answer.' };
    if (st === 'waiting') return { label: 'Before the altar', enabled: false, why: 'The temple\'s book is being written.' };
    if (st === 'busy') return { label, enabled: false, why: 'Another proposal stands.' };
    const no = wedCan();
    if (no) return { label, enabled: false, why: wedMineText(no) };
    if (!shared.online.peers.get(peerId)?.house) return { label, enabled: false, why: wedWhyText('house') };
    if (!shared.online.reachesPeer(peerId)) return { label, enabled: false, why: 'No link to them.' };
    return { label, enabled: true };
  };
  const wedPropose = (peerId) => {
    if (shared.wedMgr.stateFor(peerId) === 'incoming') { shared.profileWin?.hide(); if (!wedAsk(peerId)) tradeSay('Close the window you have open, then answer.'); return; }
    const r = shared.wedMgr.request(peerId);
    if (!r.ok) tradeSay(r.why === 'link' ? TRY_AGAIN_TEXT : r.why === 'sent' ? 'Your proposal stands. Wait for their answer.' : wedMineText(r.why));
    shared.repaintDuelProfile();
  };

  const wedFrame = () => {
    shared.wedMgr.tick();
    for (const p of shared.wedMgr.peers()) if (!shared.online?.reachesPeer(p)) shared.wedMgr.gone(p);
    if (performance.now() - shared._unionsAt > shared.UNIONS_READ_MS) legacyUnionsRead();
  };
  let _duelHud = null;
  const duelHudSay = (d) => {
    if (!d) { _duelHud?.hide(); return; }
    _duelHud ??= createSiegeHud(document, { onLeave: () => shared.duelMgr.yieldDuel() });
    const me = shared.online?.id ?? '', h = d.h ?? [];
    const mine = h.find((x) => x[0] === me), theirs = h.find((x) => x[0] !== me);
    const name = peerName(d.peer) ?? 'your opponent';
    _duelHud.update({ bar: [`Duel with ${name}`, theirs ? `${name}: ${theirs[1]} / ${theirs[2]}` : 'The referee sets the bout...'], sides: '', self: mine ? [`Your vitality: ${mine[1]} / ${mine[2]}`] : [], works: '', arms: null, card: null });
  };
  const duelStrikeOut = (by, weapon, swing, drawMs = 0, to = null, { off = false } = {}) => {
    if (!shared.duelMgr.fighting) return siegeStrikeOut(to, by, weapon, swing, drawMs, { off });
    const a = withoutFirmament(playerEntity, () => duelAttackerOf(playerEntity, weapon)), w = duelWeaponOf(weapon), sw = duelSwingOf(swing);
    const at = drawMs > 0 ? { at: Math.min(60000, Math.trunc(drawMs)) } : {};
    const r = resolveDuelStrike({ by, a, ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at, ...(off ? { off } : {}) }, duelStandIn(playerEntity));
    if (!(r.dmg > 0)) { reportPlayerAttack({ hit: false, damage: 0, critical: false, backstab: false, ineffective: false }); return true; }
    const n = shared.duelMgr.blow('strike', { by, p: campToWire(player.feetAt()), d: Math.trunc(r.dmg), ...(w ? { w } : {}), ...(sw ? { sw } : {}), ...at });
    if (n) { shared._duelSent.set(n, { kind: 'strike', weapon }); _duelLastWeapon = weapon ?? null; if (shared._duelSent.size > 64) shared._duelSent.delete(shared._duelSent.keys().next().value); }
    return !!n;
  };
  const duelSpellOut = (peerId, sp) => {
    if (!shared.duelMgr.fighting) return siegeSpellOut(peerId, sp);
    if (peerId !== shared.duelMgr.opponent) return false;
    const { harm } = withoutFirmament(playerEntity, () => siegeSpellNumbers(sp, Math.max(1, Math.trunc(playerEntity.level || 1)), duelStandIn(), playerEntity));
    if (!(harm > 0)) return false;
    const n = shared.duelMgr.blow('spell', { p: campToWire(player.feetAt()), d: siegeCastClamp(harm, false) });
    if (n) { shared._duelSent.set(n, { kind: 'spell', weapon: null }); if (shared._duelSent.size > 64) shared._duelSent.delete(shared._duelSent.keys().next().value); }
    return !!n;
  };
  const duelMeleeHit = (eye, inViewFn) => {
    if (!shared.duelMgr.fighting) return siegeMeleeHit(eye, inViewFn);
    const b = duelBody(shared.duelMgr.opponent);
    if (!b) return false;
    const c = [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]];
    const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
    const dist = Math.hypot(dx, dy, dz), l = dist || 1;
    const wall = collider.raycast(eye, [dx / l, dy / l, dz / l], dist);
    if (!playerMeleeCanHit(dist, !!inViewFn?.(c), !Number.isFinite(wall) || wall >= dist - 1e-3)) return false;
    return duelStrikeOut('melee', weaponRig.playerWeapon.strikingWeapon, weaponRig.playerWeapon.machine?.state, 0, null, { off: weaponRig.playerWeapon.offStrike });
  };

  const duelArrowTargets = () => {
    if (!shared.duelMgr.fighting) {
      const bodies = battleFoeBodies(shared.royalSession?.active() ? shared.royalSession : shared.siegeSession);
      return bodies.length ? bodies.map((b) => ({ feet: b.feet, ref: { duel: true, id: b.id, dead: false, ai: { feet: b.feet, height: b.height ?? CAPSULE_HEIGHT } } })) : shared.wildArrowTargets();
    }
    const b = duelBody(shared.duelMgr.opponent);
    return b ? [{ feet: b.feet, ref: { duel: true, id: b.id, dead: false, ai: { feet: b.feet, height: b.height ?? CAPSULE_HEIGHT } } }] : [];
  };

  const duelHpIn = (g) => {
    const d = shared.duelMgr.duel;
    if (!d) return;
    duelHudSay(d);
    const theirs = (g.h ?? []).find((x) => x[0] === d.peer);
    if (shared._duelFoe && theirs) { shared._duelFoe.entity.health = theirs[1]; shared._duelFoe.entity.maxHealth = theirs[2]; }
    const mine = g.by === (shared.online?.id ?? '');
    if (mine) {
      if (shared._duelFoe) markFoeStruck(shared._duelFoe);
      reportPlayerAttack({ hit: true, damage: g.d, critical: false, backstab: false, ineffective: false });
      const b = duelBody(d.peer);
      if (g.r !== DUEL_REF_KIND.Spell && b) {
        audio.play3d(hitSoundFor(_duelLastWeapon), b.feet, ENEMY_HIT_VOLUME, { maxDistance: 16 });
        (shared.modes?.liveHitEffects?.() ?? hitEffects).showBloodSplash(0, [b.feet[0], b.feet[1] + (b.height ?? CAPSULE_HEIGHT) / 2, b.feet[2]], null, bloodHit(g.d, { maxHealth: theirs?.[2] ?? 1 }, { fromPlayer: true, weapon: _duelLastWeapon }));
      }
      if (g.r !== DUEL_REF_KIND.Spell && _duelLastWeapon) {
        let amount = Math.trunc((10 * duelWearDamage(g.d, _duelLastWeapon, playerEntity) + 50) / 100);
        if (amount === 0 && Math.random() < 0.2) amount = 1;
        if (amount > 0) lowerCondition(_duelLastWeapon, dfuBlowWear(amount), playerEntity, (l) => townTalk.say(l));
      }
      return;
    }
    if (g.to === (shared.online?.id ?? '') && g.d > 0) {
      if (g.r !== DUEL_REF_KIND.Spell) audio.playOneShot(hitSoundFor(null), PLAYER_HIT_VOLUME);
      flashPlayerDamage(g.d);
      playPlayerVoice(audio, playerPainVoice(playerEntity, g.d));
    }
  };
  const duelEnded = (duel) => {
    if (shared._duelWall) shared._duelWall.live = false;
    if (shared._duelFoe) { shared._duelFoe.dead = true; shared._duelFoe = null; }
    duelHudSay(null);
    if (duel.sub) shared.duelRecords.forget(duel.sub);
    shared.repaintDuelProfile();
  };

  const duelLeaveNow = () => { shared.duelMgr.reset(); };

  const duelActionsFor = (peerId) => {
    if (!shared.online) return {};
    const st = shared.duelMgr.stateFor(peerId);
    if (st === 'incoming') {
      const why = duelCan() === 'outdoors' ? 'a duel is fought outdoors' : !duelNear(peerId) ? `too far away (max ${DUEL_RANGE_M} m)` : null;
      return { duelRow: { label: 'Accept duel', k: 'duel.accept', enabled: !why && !duelCan(), why: why ?? 'not now' }, canDeclineDuel: true };
    }
    if (st === 'live') return { duelRow: { label: 'Yield the duel', k: 'duel.yield', enabled: true } };
    return {};
  };
  const duelButtonFor = (peerId) => {
    if (!shared.online || !peerId) return null;
    if (!shared.online.duelOk) return { label: 'Challenge to a duel', enabled: false, why: 'The server does not support duels yet.' };
    const st = shared.duelMgr.stateFor(peerId);
    if (st === 'incoming') return { label: 'Accept duel', enabled: !duelCan() && duelNear(peerId), why: duelCan() === 'outdoors' ? 'A duel is fought outdoors.' : `Stand within ${DUEL_RANGE_M} m of them.` };
    if (st === 'outgoing') return { label: 'Challenge sent', enabled: false, why: 'Waiting for their answer.' };
    if (st === 'live' || st === 'waiting') return { label: 'Duelling', enabled: false, why: null };
    if (st === 'busy') return { label: 'Challenge to a duel', enabled: false, why: 'You are already in a duel.' };
    const no = duelCan();
    if (no === 'outdoors') return { label: 'Challenge to a duel', enabled: false, why: 'A duel is fought outdoors.' };
    if (no === 'dead') return { label: 'Challenge to a duel', enabled: false, why: 'You have fallen.' };
    if (no) return { label: 'Challenge to a duel', enabled: false, why: 'Not connected.' };
    if (!shared.online.reachesPeer(peerId)) return { label: 'Challenge to a duel', enabled: false, why: 'No link to them.' };
    if (!duelNear(peerId)) return { label: 'Challenge to a duel', enabled: false, why: `Stand within ${DUEL_RANGE_M} m of them.` };
    return { label: 'Challenge to a duel', enabled: true };
  };
  const duelChallenge = (peerId) => {
    if (shared.royalSession?.active()) { if (!shared.royalSession.challenge(peerId)) tradeSay('You cannot challenge them now.'); shared.repaintDuelProfile(); return; }
    const r = shared.duelMgr.request(peerId);
    if (!r.ok) tradeSay(r.why === 'try again' ? TRY_AGAIN_TEXT : `You cannot duel them: ${r.why}.`);
    shared.repaintDuelProfile();
  };

  const duelFrame = () => {
    shared.duelMgr.tick();
    if (shared.duelClaims.due()) shared.duelClaims.offer();
    const setsWere = setsDueling();
    setSetsDueling(!!shared.duelMgr.live || shared.arenaPvpLive());
    if (setsDueling() !== setsWere) computeEntityMods(playerEntity);
    if (shared.online && isCellRoom(shared.online.room) && (shared.duelMgr.live?.s ?? null) !== _duelRingSaid) shared._foesFullAt = -Infinity;
    const live = shared.duelMgr.live;
    player.arena = live && (shared.modes?.mode ?? 'exterior') === 'exterior' ? { centre: campToScene(live.c), radius: DUEL_RADIUS_M } : null;
    const royalRing = !player.arena && (shared.modes?.mode ?? 'exterior') === 'exterior' ? shared.royalSession?.ring() : null;
    if (royalRing) player.arena = { centre: campToScene([royalRing.centre[0], campToWire(player.feetAt())[1], royalRing.centre[1]]), radius: royalRing.radius };
    if (!player.arena && shared.modes?.gateArenaDay?.() != null) player.arena = courtArenaAt(shared._courtArena, shared.gateLink?.state()?.xa ?? shared._gateFloor.none, Date.now() + shared._sharedOffsetMs, shared.modes?.gateArenaDay?.());
    if (!player.arena && shared.modes?.sdRealmSlot?.() != null) player.arena = sdArenaHeld() ? shared._realmArenaHeld : sdConcordHere() ? shared._realmArenaBridged : shared._realmArena;
    if (!player.arena) player.arena = arenaBouts.ring(); if (!player.arena) { const s = shared.arenaOnline?.session?.(); player.arena = standsRail(shared.modes?.arenaFloorStage?.()?.centre?.() ?? null, player.feetAt()[1], !!s && (s.state ? s.state.h === 1 : !!s.host)); }
    shared.duelPrompt?.render();
  };
  const duelRingWord = (frame, full) => {
    const d = shared.duelMgr.live;
    const key = d?.s ?? null;
    if (!full || (key === null && _duelRingSaid === null)) return;
    frame.du = d ? { s: d.s, c: d.c, p: d.peer } : null;
    _duelRingSaid = key;
  };
  const duelRingsNow = (dt) => {
    const out = [], seen = new Set();
    const w = shared._duelWall;
    if (w) {
      w.alpha = w.live ? Math.min(1, w.alpha + dt / 0.6) : Math.max(0, w.alpha - dt / 1.2);
      if (!w.live && w.alpha <= 0) shared._duelWall = null;
      else { out.push({ centre: campToScene(w.c), radius: DUEL_RADIUS_M, alpha: w.alpha }); seen.add(w.s); }
    }
    const t = performance.now();
    for (const [id, e] of _duelRings) {
      if (t - e.at > DUEL_RING_STALE_MS) { _duelRings.delete(id); continue; }
      if (seen.has(e.rec.s)) continue;
      seen.add(e.rec.s);
      out.push({ centre: campToScene(e.rec.c), radius: DUEL_RADIUS_M, alpha: 0.85 });
    }
    const rc = shared.royalSession?.ringCentre();
    if (rc) out.push({ centre: campToScene([rc[0], campToWire(player.feetAt())[1], rc[1]]), radius: DUEL_RADIUS_M, alpha: 0.85 });
    return out;
  };
  const NOT_CONNECTED_TEXT = 'You are not connected';
  const NO_ACCOUNT_TEXT = 'Friends and parties are off because this browser keeps no storage';
  const socialActText = (k, who) => (k === 'friend.request' ? `Friend request sent to ${who}`
    : k === 'party.invite' ? `Party invite sent to ${who}`
      : k === 'friend.remove' ? `${who} is no longer your friend` : 'Sent');

  // `managed` sea enemies and bodies on a deck are not handed over: they go with their spawner or boarder.
  const handOverFoes = () => {
    const near = shared.online?.room && isCellRoom(shared.online.room) && (shared.modes?.mode ?? 'exterior') === 'exterior' ? (peersNear() ?? []) : [];
    if (!near.length) return 0;
    const heirOf = (f) => { if (f.entity?.team === 'PlayerAlly' || f.managed || f.deckBoat != null) return null; const at = f.ai?.feet; if (!at) return null; let id = null, best = f.site ? CAMP_CULL_DISTANCE : Infinity; for (const q of near) { if ((isPrivateQuestFoe(f) || f._keptTag) && !shared.social?.isPartyPeer(q.id)) continue; const d = Math.hypot(at[0] - q.feet[0], at[2] - q.feet[2]); if (d < best) { best = d; id = q.id; } } return id; };
    return exteriorFoes.handOver(heirOf, (frame) => shared.online.sendFoes(frame));
  };
  const handOverSiteFoes = () => {
    try {
      const near = shared.online?.room && isCellRoom(shared.online.room) && (shared.modes?.mode ?? 'exterior') === 'exterior' ? (peersNear() ?? []) : [];
      if (!near.length) return 0;
      const heirOf = (f) => {
        if (!f.site || f.puppet || f.dead || f.managed || f.deckBoat != null || f.entity?.team === 'PlayerAlly') return null;
        const at = f.ai?.feet;
        if (!at) return null;
        let id = null, best = CAMP_CULL_DISTANCE;
        for (const q of near) { const d = Math.hypot(at[0] - q.feet[0], at[2] - q.feet[2]); if (d < best) { best = d; id = q.id; } }
        return id;
      };
      if (!exteriorFoes.foes.some((f) => heirOf(f))) return 0;
      const n = exteriorFoes.handOver(heirOf, (frame) => shared.online.sendFoes(frame));
      if (n) console.info(`[foes] handed ${n} camp foe(s) on leaving`);
      return n;
    } catch (e) { console.warn('[foes] the camps\' handover', e?.message ?? e); return 0; }
  };
  // An enemy is handed to a nearer player once it is past FOE_WALK_AWAY_SHARE of its cull distance from me;
  // otherwise the cull takes it.
  const FOE_WALK_AWAY_MS = 500;
  const FOE_WALK_AWAY_SHARE = 0.75;

  const foeWalkAwayM = (f) => FOE_WALK_AWAY_SHARE * (f.campId != null ? CAMP_CULL_DISTANCE : ENCOUNTER_CULL_DISTANCE);
  function handOverWalkedAway(now) {
    if (now - shared._walkAwayAt < FOE_WALK_AWAY_MS) return 0;
    shared._walkAwayAt = now;
    if (!shared.online?.room || !isCellRoom(shared.online.room) || (shared.modes?.mode ?? 'exterior') !== 'exterior' || !shared.playerSpawned) return 0;
    const near = peersNear() ?? [];
    if (!near.length) return 0;
    const me = player.feetAt();
    const heirOf = (f) => {
      if (f.puppet || f.dead || f.placed || f.managed || f.deckBoat != null || f.entity?.team === 'PlayerAlly' || isPrivateQuestFoe(f) || f._keptTag) return null;
      const at = f.ai?.feet;
      if (!at) return null;
      const mine = Math.hypot(at[0] - me[0], at[2] - me[2]);
      if (mine < foeWalkAwayM(f)) return null;
      let id = null, best = mine;
      for (const q of near) { const d = Math.hypot(at[0] - q.feet[0], at[2] - q.feet[2]); if (d < best) { best = d; id = q.id; } }
      return id;
    };
    if (!exteriorFoes.foes.some((f) => heirOf(f))) return 0;
    return exteriorFoes.handOver(heirOf, (frame) => shared.online.sendFoes(frame));
  }
  const handOverRoomFoes = () => {
    const m = shared.modes?.mode ?? 'exterior';
    const near = shared.online?.room && isWorldRoom(shared.online.room) && shared.online.ownOk && (m === 'interior' || m === 'dungeon') ? (peersNear() ?? []) : [];
    if (!near.length) return 0;
    const heirOf = (f) => { if (f.entity?.team === 'PlayerAlly' || f.deckBoat != null) return null; const at = f.ai?.feet; if (!at) return null; let id = null, best = Infinity; for (const q of near) { if ((isPrivateQuestFoe(f) || f._keptTag) && !shared.social?.isPartyPeer(q.id)) continue; const d = Math.hypot(at[0] - q.feet[0], at[2] - q.feet[2]); if (d < best) { best = d; id = q.id; } } return id; };
    const frame = shared.modes?.ownHandOverFrame?.(heirOf);
    return frame && shared.online.sendOwnFoes(frame) ? (shared.modes?.dropOwnHanded?.() ?? 0) : 0;
  };

  const chatNotice = (text) => {
    // `chatLog` can be null when the build poll fires from a later `.then`; a throw there would crash the page.
    if (!shared.chatLog) return;
    shared.chatLog.pushAll({ text });
  };
  const channelLinksOffShards = () => { for (const link of shared.chatLinks?.values?.() ?? []) if (isChannelShard(link.room) && !link.welcomed) link.join(channelOf(link.room)); };
  const onRelayVersion = (v) => { const keeps = hubShardsSupported(v); try { appStorage()?.setItem?.(hubShardsSeenKey(), keeps ? '1' : '0'); } catch { } if (!keeps) channelLinksOffShards(); shared._relayKeepsRite = relaySupportsRite(v); shared._relayKeepsCage = relaySupportsCage(v); if (relayVersionSeen(v) === 'changed') chatNotice(relayRestartText()); };
  let _buildPolledAt = 0;
  const buildPoll = (now) => {
    // The first poll also waits a full interval from the page load, since a freshly loaded page is current.
    // The poll stamp is taken when the poll starts, so this check alone refuses a second poll within BUILD_POLL_MS.
    if (now - _buildPolledAt < BUILD_POLL_MS) return;
    _buildPolledAt = now;
    const href = globalThis.location?.href ?? '';
    liveBuildTag(href).then((tag) => {
      if (buildUpdateSeen(tag, BUILD_TAG) === 'changed') chatNotice(buildUpdateText());
    }, () => {});
  };
  const chatSessionOf = (tabId) => (tabId === 'local' ? shared.online : tabId === 'party' || tabId === 'guild' ? shared.chatLinks?.get('world') : shared.chatLinks?.get(tabId)) ?? shared.online ?? null;
  const chatRosterOf = (tabId) => {
    const s = chatSessionOf(tabId);
    if (tabId === 'party') return partyRosterSource(shared.social?.party, s, shared.social?.acct ?? null);
    if (tabId === 'guild') { s?.sendGuildWho?.(); return guildRosterSource(s, myGuildTag()); }
    if (tabId === 'local') return localRosterSource(s, openPeers(peersNear(), isPartyMate), player.feetAt());
    if (tabId === 'world' || tabId === 'region') s?.sendHubWho?.();
    const place = shared.chatLog?.tab(tabId)?.place ?? null;
    return place && s ? placedRosterSource(s, place) : s;
  };
  const chanOld = () => { const world = shared.chatLinks?.get('world'); return world?.status === 'open' && !world.chanOk; };
  const chatLangCode = () => (chatLangRoom(getPref('chatLang')) ? getPref('chatLang') : null);
  const langOld = () => { const world = shared.chatLinks?.get('world'); return world?.status === 'open' && !world.langOk; };
  const tradeChanOld = () => { const world = shared.chatLinks?.get('world'); return world?.status === 'open' && !world.tradeChanOk; };
  const optJoined = (tabId) => (Object.hasOwn(OPT_CHANNELS, tabId) ? getPref(OPT_CHANNELS[tabId].pref) === true : false);
  const optWhy = (tabId) => (!Object.hasOwn(OPT_CHANNELS, tabId) || shared.chatLog?.tab(tabId)?.room ? null : tradeChanOld() ? tradeChanOldText() : optJoined(tabId) ? null : notJoinedText(tabId));
  const chatStatus = (tabId) => {
    const tab = shared.chatLog?.tab(tabId);
    if ((tabId === 'party' || tabId === 'region') && chanOld()) return CHAN_OLD_RELAY_TEXT;
    if (tabId === 'party' && !shared.social?.party) return NO_PARTY_TEXT;
    if (tabId === 'guild' && guildOld()) return GUILD_OLD_RELAY_TEXT;
    if (tabId === 'guild' && !myGuildTag()) return NO_GUILD_TEXT;
    if (tabId === 'lang' && !tab?.room) return langOld() ? LANG_OLD_RELAY_TEXT : chatLangCode() ? null : NO_LANG_TEXT;
    if ((tabId === 'trade' || tabId === 'lfg') && !tab?.room) return optWhy(tabId);
    const s = tabId === 'region' && !tab?.room ? shared.chatLinks?.get('world') : chatSessionOf(tabId);
    return s?.statusLine(tab?.label ?? 'chat') ?? null;
  };
  const canPostItemInChat = () => !!(shared.chatLog?.active && shared.chatPanel);
  const postItemInChat = (text, item) => (canPostItemInChat() ? chatSend(shared.chatLog.active, text, shared.chatLog.active, { item }) === true : false);
  const linkItemInChat = (item) => (canPostItemInChat() ? shared.chatPanel.linkItem?.(item) === true : false);
  const chatSend = (tabId, text, from = tabId, { me = false, item = null, items = null, vol = null } = {}) => {
    const why = (line) => { shared.chatLog.push(from, { text: line, system: true }); return false; };
    if ((tabId === 'party' || tabId === 'region') && chanOld()) return why(CHAN_OLD_RELAY_TEXT);
    if (tabId === 'guild' && guildOld()) return why(GUILD_OLD_RELAY_TEXT);
    if (tabId === 'lang' && !shared.chatLog.tab('lang')?.room) return why(langOld() ? LANG_OLD_RELAY_TEXT : NO_LANG_TEXT);
    if ((tabId === 'trade' || tabId === 'lfg') && !shared.chatLog.tab(tabId)?.room) return why(optWhy(tabId) ?? optWaitText(tabId));
    if (tabId === 'tavern') return !item && !items?.length && !me && (shared.tavernBridge?.send(text, from) ?? false);
    // An action goes only down a session whose relay carries one; an older relay would say the words bare.
    const s = tabId === 'local' ? shared.online : tabId === 'party' || tabId === 'guild' ? socialLink() : shared.chatLinks.get(tabId);
    if (me && s?.status === 'open' && !s.emoteOk) return why(EMOTE_OLD_RELAY_TEXT);
    if (tabId === 'local') return shared.online?.sendChat(text, { me, item, items, vol }) ?? false;
    if (tabId === 'party') {
      if (!shared.social?.party) return why(NO_PARTY_TEXT);
      // The relay fans a party line to the party's members, my own tabs too; the echo is the receipt.
      return socialLink()?.sendChat(text, { ch: 'party', me, item, items }) ?? false;
    }
    if (tabId === 'guild') {
      // The relay fans a guild line to the sockets wearing my guild, my own tabs too; the echo is the receipt.
      if (!myGuildTag()) return why(NO_GUILD_TEXT);
      return socialLink()?.sendChat(text, { ch: 'guild', me, item, items }) ?? false;
    }
    return shared.chatLinks.get(tabId)?.sendChat(text, { me, item, items }) ?? false;
  };
  const chatRoll = (tabId, spec) => {
    const why = (line) => { shared.chatLog.push(tabId, { text: line, system: true }); return false; };
    if ((tabId === 'party' || tabId === 'region') && chanOld()) return why(CHAN_OLD_RELAY_TEXT);
    if (tabId === 'guild' && guildOld()) return why(GUILD_OLD_RELAY_TEXT);
    if (tabId === 'lang' && !shared.chatLog.tab('lang')?.room) return why(langOld() ? LANG_OLD_RELAY_TEXT : NO_LANG_TEXT);
    if ((tabId === 'trade' || tabId === 'lfg') && !shared.chatLog.tab(tabId)?.room) return why(optWhy(tabId) ?? optWaitText(tabId));
    const s = tabId === 'local' ? shared.online : tabId === 'party' || tabId === 'guild' ? socialLink() : shared.chatLinks.get(tabId);
    if (s?.status === 'open' && !s.rollOk) return why(ROLL_OLD_RELAY_TEXT);
    if (tabId === 'party' && !shared.social?.party) return why(NO_PARTY_TEXT);
    if (tabId === 'guild' && !myGuildTag()) return why(NO_GUILD_TEXT);
    return s?.sendRoll(spec, tabId === 'party' || tabId === 'guild' ? { ch: tabId } : {}) ?? false;
  };
  const _regionHold = { room: null, since: 0 };
  const chatRegionFrame = (now) => {
    if (seatOut()) return;
    const link = shared.chatLinks?.get('region');
    if (!link || !shared.chatLinks.get('world')?.chanOk) return;
    const index = _questRegionIndex();
    const room = nextRegionRoom(_regionHold, chatRegionRoom(index), shared.chatLog.tab('region').room, now);
    if (!room) return;
    const place = maps.getRegionName(index) || 'this region';
    shared.chatLog.setRoom('region', room, place);
    link.join(channelLinkRoom(room));
    shared.chatLog.push('region', { text: regionJoinedText(place), system: true });
  };
  const chatLangFrame = () => {
    if (seatOut()) return;
    const link = shared.chatLinks?.get('lang');
    if (!link) return;
    const code = chatLangCode();
    shared.chatLog.setShown('lang', !!code);
    const room = code ? chatLangRoom(code) : null;
    const tab = shared.chatLog.tab('lang');
    if (room === tab.room) return;
    if (!room) { shared.chatLog.setRoom('lang', null, null); link.leave(); return; }
    if (!shared.chatLinks.get('world')?.langOk) return;
    shared.chatLog.setRoom('lang', room, CHAT_LANGS[code]);
    link.join(room);
    shared.chatLog.push('lang', { text: langJoinedText(CHAT_LANGS[code]), system: true });
  };
  const chatOptFrame = () => {
    if (seatOut()) return;
    for (const id in OPT_CHANNELS) {
      const c = OPT_CHANNELS[id], link = shared.chatLinks?.get(id);
      if (!link) continue;
      const joined = optJoined(id);
      shared.chatLog.setShown(id, joined);
      const room = joined ? c.room : null;
      if (room === shared.chatLog.tab(id).room) continue;
      if (!room) { shared.chatLog.setRoom(id, null, null); link.leave(); continue; }
      if (!shared.chatLinks.get('world')?.tradeChanOk) continue;
      shared.chatLog.setRoom(id, room, c.name);
      link.join(room);
    }
  };
  const optSet = (id, on, { say = false } = {}) => {
    const c = OPT_CHANNELS[id];
    if (!c || !shared.chatLog) return;
    setPref(c.pref, !!on);
    chatOptFrame();
    if (on) { shared.chatLog.select(id); shared.chatLog.push(id, { text: tradeChanOld() ? tradeChanOldText() : say ? optJoinedSayText(id) : optJoinedText(id), system: true }); }
    else shared.chatLog.push(shared.chatLog.active, { text: optLeftText(id), system: true });
  };

  const chatPingFrame = (now) => {
    shared.chatLog.self = shared.online?.name ?? '';
    if ((shared.chatLog.heardSeq ?? 0) > shared._chimeHeard) {
      shared._chimeHeard = shared.chatLog.heardSeq;
      if (shared.chatLog.pingSeq <= shared._pingHeard && getPref('chatChimeSound') !== false && now - shared._chimeAt >= 2000 && now - shared._pingRangAt >= 2000) { shared._chimeAt = now; audio.playOneShot(SOUND.PageTurn, 0.35); }
    }
    if (shared.chatLog.pingSeq <= shared._pingHeard) return;
    shared._pingHeard = shared.chatLog.pingSeq;
    if (getPref('chatPingSound') === false || now - shared._pingRangAt < 2500) return;
    shared._pingRangAt = now;
    audio.playOneShot(SOUND.MakeItem, 0.6);
  };
  const travellerFrame = (now) => {
    const link = shared.chatLinks?.get('region');
    shared.honorFriendsVisible = false;
    if (!link?.travOk || seatOut()) return;
    if (link.room !== travellerSent.room) { travellerSent.room = link.room; travellerSent.last = null; travellerSent.at = 0; travellerBook.clear(); }
    const outdoors = (shared.modes?.mode ?? 'exterior') === 'exterior' && walkMode && shared.playerSpawned && (playerEntity.health ?? 0) > 0;
    const wildHidden = outdoors && !myGuildTag() && shared.wildAtWire(campToWire(player.feetAt()), true);
    const shown = outdoors && getPref('showToTravellers') !== false && channelOf(link.room) === chatRegionRoom(_questRegionIndex()) && !concealBits(playerEntity);
    shared.honorFriendsVisible = shown && !wildHidden;
    const n = shared.honorFriendsVisible ? state.worldCoords(player.pos) : null;
    const ship = n ? csaBoatUnderMe() : null;
    const mark = n ? travellerMarkOf({ x: n.x, z: n.z, yaw: ship ? csaBoatYaw(ship) : cam.yaw, mode: ship ? TRANSPORT_MODES.Ship : player.transportMode, journey: !!travelControlUI?.isShowing }) : null;
    if (mark) Object.assign(mark, regionChaseWords(bandWordOf(_bandChase, _bandSpentAt), raiderWordOf(seaRaidHeld(), tvRaid.spentAt), Math.floor(bandNowMs() / BAND_LIFE_MS), Math.floor(raidNowMs() / RAIDER_LIFE_MS)));
    const due = travellerDue(travellerSent, { now, mark, alone: link.othersHere === 0, shown, chasing: _bandChase.size > 0 || tvRaid.chase.size > 0 });
    if (due === 'send' && link.sendTraveller(mark)) { travellerSent.last = mark; travellerSent.at = now; }
    else if (due === 'clear' && link.sendTraveller(null)) { travellerSent.last = null; travellerSent.at = now; }
  };
  const chatFrame = () => {
    if (!shared.chatLinks) return;
    buildPoll(performance.now());
    shared.chatLog.setShown('party', !!shared.social?.party);
    shared.chatLog.setShown('guild', !!myGuildTag());
    shared.tavernBridge?.frame(performance.now());
    chatRegionFrame(performance.now());
    travellerFrame(performance.now());
    chatLangFrame();
    chatOptFrame();
    chatPingFrame(performance.now());
    for (const [tabId, link] of shared.chatLinks) {
      const room = shared.chatLog.tab(tabId).room;
      if (room) link.rejoin(room, CHAT_REJOIN_MS);
      link.tick();
    }
    shared.chatPanel.render({
      // `covered` is the host's word (a window over the HUD), never the player's `hidden`;
      // sharing a name undid the Hide button.
      covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused(),
      status: chatStatus(shared.chatLog.active),
      typing: shared.talk?.groupTyping.names(shared.chatLog.active),
      here: seatOut() ? { label: PLAY_HERE_LABEL, run: takeSeat } : null,
    });
    shared.talk?.groupTyping.tick();
    if (shared._letterPending) {
      if (shared.socialPanel?.openLetters({ draft: shared._letterPending.draft })) shared._letterPending = null;
      else if (performance.now() - shared._letterPending.at > LETTER_PENDING_MS) { tradeSay(shared._letterPending.lost ?? 'Your letters could not be opened. The page is still in your journal.'); shared._letterPending = null; }
    }
    shared.partyTravel?.tick();
    shared.partyRestFollowTick();
    shared.partyFrame(performance.now());
    shared.socialPanel?.render({ covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused() });
    shared.profileWin?.render({ covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused() });
    shared.pageWin?.render({ covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused() });
    shared.socialMenu?.render({ covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused() });
    shared.partyPanel?.render({ covered: townTalk.hudCovered || (shared.modes?.hudCovered ?? false) || gamePaused() });
  };

  const seatedPeerFeet = () => {
    if (!shared.online || !shared.online.room || shared.online.status !== 'open') return [];
    const out = [];
    for (const p of shared.online.peers.values()) if (p.shown?.st && shared.online.visible(p)) out.push(shared.onlineToScene(p.shown));
    return out;
  };
  const peerIdByName = (name) => {
    const q = String(name ?? '').toLowerCase().trim();
    if (!q || !shared.online) return null;
    let part = null;
    for (const [id, p] of shared.online.peers) { const n = String(p.name ?? '').toLowerCase(); if (n === q) return id; if (n.startsWith(q)) part = part ?? id; }
    return part;
  };
  function touchFxFrame(proj, view) {
    if (!shared.touchFx) return;
    const covered = townTalk.overlayActive || gamePaused() || !!townTalk.hudHidden || !!shared.travelView?.active;
    const heads = new Map();
    if (!covered) {
      const { w, h } = shared._canvasSize(), rect = worldViewportRect(w, h);
      for (const p of peersNear() ?? []) {
        if (!p.feet) continue;
        const at = projectToScreen([p.feet[0], p.feet[1] + (p.height || 1.8) + 0.15, p.feet[2]], w, h, proj, view, rect);
        if (at.front) heads.set(p.id, at);
      }
    }
    shared.touchFx.frame(performance.now(), (id) => heads.get(id) ?? null, covered ? { w: 0, h: 0 } : shared._canvasSize());
  }
  const peersNear = ({ presenceOnly = false } = {}) => {
    if (!shared.online || !shared.online.room || shared.online.status !== 'open') return null;
    const out = [];
    for (const p of shared.online.peers.values()) {
      if (!presenceOnly && !shared.modes?.sailingCabin && csaPeers.isBelowDeck(p.id)) continue;
      if (!shared.online.visible(p, undefined, true)) continue;
      const h = shared.peerBodies?.heightOf(p.id) || 0;
      if (h > 0) shared._peerHeights.set(p.id, h);
      out.push({ id: p.id, feet: shared.onlineToScene(p.shown), height: shared._peerHeights.get(p.id), cv: p.shown?.cv | 0, ...(p.shown?.gd ? { gd: p.shown.gd } : {}), ...(p.vn ? { vn: true } : {}), ...(p.look?.pa ? { pa: p.look.pa } : {}) });
    }
    if (shared._peerHeights.size > shared.online.peers.size) for (const id of [...shared._peerHeights.keys()]) if (!shared.online.peers.has(id)) shared._peerHeights.delete(id);
    return out;
  };
  function castPlaqueLine(id) {
    const underground = shared.modes?.mode === 'dungeon';
    const sp = (underground ? shared.modes?.dungeonCtx?.readiedSpell?.() : magic?.readied?.()) ?? null;
    const giftable = sp && (shared.social?.isPartyPeer(id) ? allyCastable(sp) : strangerCastable(sp));
    const reach = giftable ? allyReachFor(sp.rangeType) : null;
    const pick = reach !== null ? (underground ? shared.modes?.dungeonCtx?.allyInReach?.(cam.pos, socialFwd(), reach) : magic?.allyInReach?.(cam.pos, socialFwd(), reach)) ?? null : null;
    const name = pick?.id === id ? peerName(id) : null;
    return name ? allyCastPlaqueLine(shownSpellName(sp), name) : null;
  }
  const peerHoverName = (key) => {
    const id = peerIdOfKey(key);
    if (!id) return null;
    if (shared.peerMenuFor !== id) {
      const cast = castPlaqueLine(id);
      const name = cast ? peerName(id) : null;
      return name ? { title: name, renown: null, subs: [cast], actions: [], actionsUnlit: true } : null;
    }
    const name = peerName(id);
    if (!name) return null;
    const badge = shared.online?.badgeOf?.(id) ?? null;
    const marks = badge ? glyphMarks(badge) : '';
    const acts = shared.social ? peerActsFor(id) : null;
    const cast = castPlaqueLine(id);
    const renown = shared.online?.renownOf?.(id) ?? null;
    return { title: marks ? `${name} ${marks}` : name, renown, subs: [cast, peerRelationText(acts)].filter(Boolean), actions: acts ? socialPlaqueRows(id, acts) : [], actionsUnlit: !acts };
  };
  const fallenTargetPick = (eye, dir, reach) => {
    if (!shared.social?.party || !shared.remotePlayers) return null;
    const at = eye ?? cam.pos;
    const out = [];
    for (const c of shared.remotePlayers.corpseMarks(shared.onlineToScene)) {
      const cAcct = c.acct ?? (c.id ? shared.social.accountOfPeer(c.id) : null);
      const mate = cAcct ? shared.social.others().find((m) => m.acct === cAcct) : null; if (!mate) continue;
      if (Math.hypot(c.feet[0] - at[0], c.feet[1] - at[1], c.feet[2] - at[2]) > reach + 1) continue;
      const acct = cAcct;
      out.push({ id: c.id, acct, feet: c.feet, name: (c.id && peerName(c.id)) || shared.social.party.members.find((m) => m.acct === acct)?.name || null, gone: mate.p?.fg === 1 });
    }
    return out;
  };

  const raiseFallenDoor = (f) => {
    if (!shared.social?.party || !f?.acct) return false;
    shared._rezOut = { to: f.acct, at: Date.now(), until: performance.now() + RESURRECT_HOLD_MS };
    shared._partyComposedAt = -Infinity;
    sendRaiseWord(shared.online, f.acct);
    return true;
  };
  // A spell whose every effect is on the stranger-castable list may be aimed at any reachable player;
  // the receiver decides again on its side.
  const allyTargetPick = (eye, dir, reach, sp = null) => {
    if (!shared.online) return null;
    const strangers = !!sp && strangerCastable(sp);
    if (!shared.social?.party && !strangers) return null;
    const hit = pickPeerInFront(eye ?? cam.pos, dir ?? socialFwd(), giftablePeers(peersNear()), reach, rayPersonDistance);
    if (!hit || !shared.online.reachesPeer?.(hit.peer.id)) return null;
    const mate = !!shared.social?.party && shared.social.isPartyPeer(hit.peer.id);
    if (!mate && !strangers) return null;
    return { id: hit.peer.id, name: peerName(hit.peer.id) ?? (mate ? 'a party member' : 'another player'), distance: hit.distance };
  };
  const allyMarksNear = (sp = null) => {
    if (!shared.online?.castOk) return null;
    const strangers = !!sp && strangerCastable(sp);
    if (!shared.social?.party && !strangers) return null;
    const near = peersNear();
    if (!near) return null;
    const mateOf = (id) => !!shared.social?.party && shared.social.isPartyPeer(id);
    // Mates come first in the gift list, since an area gift's burst (CAST_BURST) goes to the first marks.
    const marks = giftablePeers(near).filter((p) => shared.online.reachesPeer?.(p.id) && (mateOf(p.id) || strangers))
      .map((p) => ({ ...p, mate: mateOf(p.id), name: peerName(p.id) ?? (mateOf(p.id) ? 'a party member' : 'another player') }));
    return [...marks.filter((m) => m.mate), ...marks.filter((m) => !m.mate)];
  };
  const giftablePeers = (list) => openPeers(list, isPartyMate).filter((p) => !(shared.duelMgr.fighting && p.id === shared.duelMgr.opponent) && crowdDrawnHere(p));
  const castAtAllyDoor = (id, frame) => siegeHealOut(id, frame) || !!shared.online?.sendCast?.(frame);
  const socialFwd = () => [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
  const inspectPeer = (peerId) => {
    const p = shared.online?.peers.get(peerId) ?? null;
    if (!p || !shared.profileWin) return false;
    const can = !!shared.online?.cardOk;
    shared._profileAsk = can ? { peerId, at: performance.now(), sent: false } : null;
    if (shared._profileAsk) shared._profileAsk.sent = shared.online.sendCard({ to: peerId, ask: true }) === true;
    shared._profileSub = null;
    return shared.profileWin.show(peerId, shared.withDuel(peerId, profileView({ name: peerName(peerId), peer: p, look: p.look ?? null, state: can ? 'asking' : 'unsupported' })));
  };
  const profileFrame = () => {
    if (shared._profileView && shared.profileWin?.isOpen()) { const lv = renownText(shared.online?.renownOf?.(shared.profileWin.peerId()) ?? null); if (lv && lv !== shared._profileView.level) shared.repaintDuelProfile(); }
    if (!shared._profileAsk) return;
    if (!shared._profileAsk.sent) shared._profileAsk.sent = shared.online?.sendCard({ to: shared._profileAsk.peerId, ask: true }) === true;
    if (performance.now() - shared._profileAsk.at < CARD_WAIT_MS) return;
    const id = shared._profileAsk.peerId;
    shared._profileAsk = null;
    const p = shared.online?.peers.get(id) ?? null;
    shared.profileWin?.update(id, shared.withDuel(id, profileView({ name: peerName(id), peer: p, look: p?.look ?? null, state: 'silent' })));
  };
  const LETTER_PENDING_MS = 60000;
  const pageReadHow = () => {
    if (isTouchDevice()) return 'face them and press \u263a';
    const tag = quickslotTag('SocialInteract', { bindings: bindings() });
    return tag?.kind === 'key' ? `press ${tag.text} on them` : null;
  };
  const pageReaders = () => {
    if (!shared.online?.pageOk) return [];
    const near = peersNear();
    if (!near) return [];
    const me = player.feetAt();
    return openPeers(near, isPartyMate).filter(crowdDrawnHere).map((p) => ({ id: p.id, name: peerName(p.id) ?? 'Someone', d: tradeDistance(me, p.feet) }))
      .filter((p) => p.d <= SOCIAL_REACH && shared.online.reachesPeer(p.id))
      .sort((a, b) => a.d - b.d)
      .map(({ id, name }) => ({ id, name }));
  };
  const showPage = (id, page) => {
    const name = peerName(id);
    if (!shared.online || shared.online.status !== 'open') return `${NOT_CONNECTED_TEXT}.`;
    if (!shared.online.pageOk) return PAGE_UNSUPPORTED_TEXT;
    if (!pageReaders().some((p) => p.id === id)) return pageTooFarText(name);
    return shared.online.sendPage({ to: id, page }) ? pageShownText(name) : `${TRY_AGAIN_TEXT}.`;
  };
  const letterPage = (page) => {
    if (!shared.mail || !shared.socialPanel) return accountRefusalText('mail-needs-account');
    if (shared.mail.state === 'signed-out') return LETTERS_SIGNED_OUT_TEXT;
    if (shared.mail.state === 'guest') return accountRefusalText('mail-needs-account');
    shared._letterPending = { draft: letterOfPage(page), at: performance.now() };
    return true;
  };
  const pageShareHere = () => {
    if (!shared.online && !shared.mail) return null;
    const readers = pageReaders();
    const why = readers.length ? null
      : (!shared.online || shared.online.status !== 'open') ? `${NOT_CONNECTED_TEXT}.`
        : (!shared.online.pageOk ? PAGE_UNSUPPORTED_TEXT : PAGE_NO_READERS_TEXT);
    return { readers, why, show: showPage, letter: shared.mail ? letterPage : null };
  };
  const readPage = (peerId) => {
    const o = pageOffers.get(peerId);
    if (!o || !shared.pageWin) { tradeSay(PAGE_GONE_TEXT); return false; }
    return shared.pageWin.show(peerId, pageView({ name: o.name ?? peerName(peerId), page: o.page, kept: o.kept, canKeep: !!shared.questBridge?.notebook }));
  };
  const keepPage = (peerId, view) => {
    const nb = shared.questBridge?.notebook;
    if (!nb || !view?.page) return false;
    nb.addNoteTokens(keptPageTokens(view.name, view.page));
    pageOffers.markKept(peerId, view.page);
    return true;
  };
  const keepLetterInJournal = (letter) => {
    const nb = shared.questBridge?.notebook;
    if (!nb || !letter) return false;
    nb.addNoteTokens(keptLetterTokens(letter));
    return true;
  };
  const pageFrame = () => {
    if (!pageOffers.held.size) return;
    if (!shared.online) { pageOffers.clear(); return; }
    pageOffers.keepOnly(shared.online.peers);
  };
  const plaquePeerAct = (eye = cam.pos, dir = socialFwd()) => {
    const sel = plaqueActionSelection();
    const id = sel?.id != null ? peerIdOfKey(sel.key) : null;
    if (!id || !shared.social) return false;
    if (peerInSight(eye, dir)?.peer?.id !== id) return false;
    const row = plaqueRowFor(sel.id, id, peerActsFor(id));
    if (!row) return false;
    if (row.act) { peerAct?.(row.act); shared.peerMenuFor = null; }
    else peerNote?.(row.refusal);
    return true;
  };

  const PEER_FLINCH_S = 0.25;
  const peerHurtAge = (id) => { const t = shared.peerHurtAt.get(id); return t == null ? Infinity : performance.now() / 1000 - t; };
  const peerFlashOf = (id) => hitFlashStrength(peerHurtAge(id));
  const skinPuff = createSkinSwapPuff({ renderer, effects: () => shared.modes?.liveHitEffects?.() ?? hitEffects });
  const ownPuff = createOwnPuffGate();
  const skinPuffFrame = (list, dt) => {
    for (const d of list) if (d._skinSwapAt > (d._skinPuffAt ?? 0) && d.shown) { d._skinPuffAt = d._skinSwapAt; skinPuff.at(shared.onlineToScene(d.shown), CAPSULE_HEIGHT); }
    const mine = lookSkinId();
    if (ownPuff.step(mine, lookSkinKnown(), !!mine && skinArtState(mine) === 'ready')) skinPuff.at(player.pos, CAPSULE_HEIGHT);
    skinPuff.frame(dt);
  };
  const peerFlashFrame = () => {
    for (const id of [...shared.peerHurtAt.keys()]) {
      const age = peerHurtAge(id);
      const k = hitFlashStrength(age);
      for (const layer of [shared.remotePlayers, shared.peerRiders, shared.peerWalkers]) setBatchHitFlash(layer?.batchOf?.(id), k);
      if (age > PEER_FLINCH_S && age > HIT_FLASH_S) shared.peerHurtAt.delete(id);
    }
  };

  let _peerFxHp = null;
  const peerFxHurtShare = () => {
    const max = playerEntity?.maxHealth, now = playerEntity?.health;
    if (!(max > 0) || !Number.isFinite(now) || !Number.isFinite(_peerFxHp)) return null;
    const lost = _peerFxHp - now;
    return lost > 0 ? lost / max : null;
  };
  const PEER_LIGHTS_MAX = 4, PEER_LIGHT_RANGE = 64;

  const peerCandlesFrame = (list, dt) => {
    const want = [];
    if (shared.online && cam?.pos) {
      for (const p of list ?? []) {
        const s = p?.shown;
        if (!s?.lc || s.dd || !shared.online.visible(p)) continue;
        const feet = shared.onlineToScene(s);
        if (!feet) continue;
        const cp = Math.cos(s.pitch || 0);
        const d = Math.hypot(feet[0] - cam.pos[0], feet[1] - cam.pos[1], feet[2] - cam.pos[2]);
        if (d > PEER_LIGHT_RANGE + 15) continue;
        want.push({ id: p.id, feet, height: shared.peerBodies?.heightOf(p.id) || CAPSULE_HEIGHT, forward: [Math.sin(s.yaw) * cp, Math.sin(s.pitch || 0), Math.cos(s.yaw) * cp], _d: d });
      }
      if (want.length > PEER_LIGHTS_MAX) { want.sort((a, b) => a._d - b._d); want.length = PEER_LIGHTS_MAX; }
    }
    const dc = shared.modes?.mode === 'dungeon' ? shared.modes?.dungeonCtx : null;
    try {
      if (dc?.peerCandles) { magic.peerCandles?.([], dt); shared._peerCandleLights = dc.peerCandles(want, dt) ?? []; }
      else shared._peerCandleLights = magic.peerCandles?.(want, dt) ?? [];
    } catch (err) { shared._peerCandleLights = []; console.warn(`[online] a peer's candle threw: ${err?.message ?? err}`); }
  };
  const _peerLights = [];

  const peerTorchLights = ({ torches = true } = {}) => {
    _peerLights.length = 0;
    if (!shared.online || !cam?.pos) return _peerLights;
    const now = performance.now() / 1000;
    for (const p of torches ? shared.online.peers.values() : []) {
      if (!(p?.shown?.lt > 1) || !shared.online.visible(p) || p.shown.dd || !gateCrowd.shows(p.id)) continue;
      const feet = shared.onlineToScene(p.shown);
      if (!feet) continue;
      let ph = shared._peerLightPhase.get(p.id);
      if (ph == null) { ph = Math.random() * 6.283; shared._peerLightPhase.set(p.id, ph); }
      const l = peerTorchLight(p.shown, feet, now + ph);
      if (!l) continue;
      const d = Math.hypot(l.x - cam.pos[0], l.y - cam.pos[1], l.z - cam.pos[2]);
      if (d > PEER_LIGHT_RANGE + l.range) continue;
      l._d = d;
      _peerLights.push(l);
    }
    if (_peerLights.length > PEER_LIGHTS_MAX) { _peerLights.sort((a, b) => a._d - b._d); _peerLights.length = PEER_LIGHTS_MAX; }
    for (const l of shared._peerCandleLights) _peerLights.push(l);
    if (shared._peerLightPhase.size > 64) shared._peerLightPhase.clear();
    for (const l of auraWingLights(shared._auraWearers, cam.pos, shared._auraLights, auraVisualIntensity(mwViewThirdPerson()))) _peerLights.push(l); return _peerLights;
  };
  const peerFxFrame = () => {
    _peerFxHp = playerEntity?.health ?? null;
    if (!shared.online) return;
    shared.gadgetPeers ??= createGadgetPeers({ toScene: (q) => shared.onlineToScene(q) });
    shared.druidPeers ??= createDruidPeers();
    for (const p of shared.online.peers.values()) {
      if (!p?.shown || !shared.online.visible(p) || !gateCrowd.shows(p.id) || !peerRange.shows(p.id)) { shared.peerFxPlayer.forget(p?.id); shared.gadgetPeers.forget(p?.id); shared.druidPeers.forget(p?.id); continue; }
      shared.peerFxPlayer.update(p.id, p.shown, shared.onlineToScene(p.shown), shared.peerBodies?.heightOf?.(p.id) || 0);
      shared.gadgetPeers.update(p.id, p.shown, shared.onlineToScene(p.shown));
      shared.druidPeers.update(p.id, p.shown, shared.onlineToScene(p.shown));
    }
    shared.peerFxPlayer.frame();
    shared.gadgetPeers.frame();
    shared.druidPeers.frame();
  };
  const openPeerMenu = () => {
    if (!shared.social || gamePaused() || !socialMenuCanOpen()) return false;
    const hit = peerInSight(cam.pos, socialFwd());
    if (!hit) return false;
    const id = hit.peer.id;
    if (worldPlaqueOn()) { shared.peerMenuFor = shared.peerMenuFor === id ? null : id; return true; }
    if (shared.socialMenu?.isOpen()) { shared.socialMenu.hide(); return true; }
    return shared.socialMenu?.show({ name: peerName(id) ?? 'Someone', peerId: id, actions: peerActsFor(id) }) === true;
  };

  const peerMenuFrame = () => {
    shared.peerMenuReader?.frame();
    if (shared.peerMenuFor && (!shared.social || peerInSight(cam.pos, socialFwd())?.peer?.id !== shared.peerMenuFor)) shared.peerMenuFor = null;
  };
  const socialInteract = () => {
    if (!shared.social) return false;
    if (shared.profileWin?.isOpen()) { shared.profileWin.hide(); return true; }
    if (shared.pageWin?.isOpen()) { shared.pageWin.hide(); return true; }
    if (shared.socialMenu?.isOpen()) { shared.socialMenu.hide(); return true; }
    if (worldPlaqueOn()) {
      if (plaquePeerAct()) return true;
      const inFront = peerInSight(cam.pos, socialFwd());
      if (inFront && shared.peerMenuFor !== inFront.peer.id) { shared.peerMenuFor = inFront.peer.id; return true; }
      const lit = plaqueActionSelection();
      if (lit && lit.id == null && peerIdOfKey(lit.key) && plaqueLightFirst(lit.key)) return true;
    }
    const hit = peerInSight(cam.pos, socialFwd());
    if (!hit) { shared.socialPanel?.toggle?.(); return true; }
    return shared.socialMenu?.show({ name: peerName(hit.peer.id) ?? 'Someone', peerId: hit.peer.id, actions: peerActsFor(hit.peer.id) }) === true;
  };

  const leaveSeat = (now) => {
    if (shared._seatLeft) return;
    shared._seatLeft = true;
    // A throw while publishing the seat's last word must not skip the sessions below, so it is caught and logged.
    if (shared.online?.room) {
      try {
        const handed = handOverFoes() || handOverRoomFoes();
        if (handed) console.info(`[foes] handed ${handed} foe(s) to the room - another tab has the seat`);
        worldPublish(now, true);
      } catch (e) { console.error('[online] the seat\'s last word could not be said - leaving anyway:', e); }
    }
    try { duelLeaveNow(); } catch { }
    shared.staffTeleportClient?.cancel();
    shared.cabinLink.close();
    shared.online?.supersede();
    for (const link of shared.chatLinks?.values?.() ?? []) link.supersede();
    try { shared.arenaOnline?.leaveAll(); } catch (e) { console.warn('[online] leaving the arena\'s rooms', e?.message ?? e); }
    travellerBook.clear(); travellerSent.last = null;
    exteriorFoes.clearPuppets(); shared.modes?.clearOwnPuppets?.(); shared._foesRoom = null;
    camps.sweepOwners(new Set(), now); hcc.pruneKept([], now);
    setFirmamentOnline(false);
    setSigilOnline(false); setRenownLayer(playerEntity, null); computeEntityMods(playerEntity);
    shared.wagonRiders?.clear();
    shared.caravanVisitLink.close();
    shared.seatLock?.release();
    console.info('[online] another tab, window or device has the seat - this one is offline');
  };
  const seatLostNow = () => {
    shared._seatOut = true;
    try { leaveSeat(performance.now()); } catch (e) { console.warn('[online] leaving the seat', e?.message ?? e); }
  };
  const takeSeat = () => {
    if (!seatOut()) return;
    shared._seatOut = false; shared._seatLeft = false; shared._seatSaid = false;
    setFirmamentOnline(true);
    firmBook?.read().catch(() => {});
    setSigilOnline(true); setSigilRenown(renownNow); setRenownLayer(playerEntity, renownNow); computeEntityMods(playerEntity);
    shared.online?.resume();
    for (const [tabId, link] of shared.chatLinks ?? []) {
      const room = shared.chatLog?.tab(tabId)?.room ?? null;
      link.resume({ claim: room === SOCIAL_ROOM });
      if (room) link.join(channelLinkRoom(room));
    }
    shared.seatLock?.claim();
  };
  const onlineFrame = (now, dt) => {
    dungeonHoldFrame(now);
    if (!shared.modes?.sailingCabin || seatOut() || playerEntity.health <= 0 || shared.modes?.deathUp?.()) shared.cabinLink.close();
    chatFrame();
    tradeFrame();
    duelFrame(); shared.wildFrame();
    wedFrame();
    profileFrame();
    pageFrame();
    shared._mailFrameAt = performance.now();
    shared.gateFrame();
    shared.serpentFrame();
    sdFrame();
    shared.egFrame();
    try { shared.ketch?.frame(); } catch (e) { console.warn('[kt] frame', e?.message ?? e); }
    try { shared.mines?.frame(); } catch (e) { console.warn('[mine] frame', e?.message ?? e); }
    renownTracker?.tick();
    rollTracker?.tick();
    peerMenuFrame();
    coopFrame();
    peerFxFrame();
    nameAsFrame();
    // The relay shut its door on this token (no realm character for the account): go to the Online door.
    if (realmSession && !realmSession.lost && realmDoorShut(shared.online)) { realmLost('no-realm-character'); return; }
    // Another tab holds the seat: leave every room once, then draw nobody and send nothing until Play online here.
    if (seatOut()) {
      if (!shared._seatLeft) leaveSeat(now);
      if (!shared._seatSaid) {
        shared._seatSaid = true;
        if (shared.modes?.gateArenaDay?.() != null) ejectFromCourt(COURT_TEXT.lost);
        chatNotice(SEAT_NOTICE);
        setMidScreenText(SEAT_MID_TEXT);
      }
      // Out of the seat a realm character still saves as it plays: the service's lease, not the seat,
      // decides whose save lands.
      checkpointWhenDue(now, shared._checkpointAt, realmSession, () => onlineCheckpoint());
      shared.peerBodies.destroy(); shared.remotePlayers.sync([], shared.onlineToScene); shared.peerRiders?.destroy(); skinRidersFor(renderer).destroy(); shared.peerWalkers?.destroy(); peerCandlesFrame([], dt); return;
    }
    if (townTalk.overlay instanceof DeathScreen || shared.modes?.deathUp?.()) {
      if (shared._deathWasOnline == null) shared._deathWasOnline = _onlineWorldSession();
      { const hourSlot = shared.modes?.sdRealmSlot?.() ?? null; if (hourSlot != null) shared._sdFallen.add(hourSlot); }
      if (shared._wildGhost && shared.online.room) shared.online.tick();
      if (shared._wildGhost && shared._wildGhostEndAt != null && Date.now() >= shared._wildGhostEndAt && !shared._wildDeposits.length) shared.wildGhostLeave();
      if (shared.online.room && !shared._wildGhost) {
        // The body is left where it fell: one last pose, flagged, before the leave takes the living figure.
        shared._deadMark = shared.online._pose ? { k: shared.online.room, x: shared.online._pose.x, y: shared.online._pose.y, z: shared.online._pose.z, at: Date.now() } : null;
        shared._partyComposedAt = -Infinity;
        // My enemies are handed over (handOverFoes) and named on my last frame before the death pose.
        const _handed = handOverFoes() || handOverRoomFoes();
        if (_handed) console.info(`[foes] handed ${_handed} foe(s) to the survivors`);
        shared.online.sendDeath?.();
        shared.wildDeathBegin();
      }
      if (shared.online.room && !shared._wildGhost) { worldPublish(now, true); shared.online.leave(); exteriorFoes.clearPuppets(); shared.modes?.clearOwnPuppets?.(); shared._foesRoom = null; }
      // A party call is taken only while dead and only if new since I fell. A respawn's teleport keeps this up
      // with the player healed, and an old snapshot would read as a new call.
      if (!shared._respawning) {
        if (!shared._rezSeen) shared._rezSeen = rezSnapshot(shared.social?.others() ?? []);
        const rez = shared.social?.acct && madeRuleHere('resurrect') !== 'refused' && hourRezOpen() ? rezFor(shared.social.others(), shared.social.acct, shared._rezSeen) ?? shared.legacyHost?.raised() ?? null : null;
        if (rez && shared.legacyHost?.raise(rez) !== false) { resurrectInPlace(rez); return; }
      }
      shared.peerBodies.destroy(); shared.remotePlayers.sync([], shared.onlineToScene); shared.peerRiders?.destroy(); skinRidersFor(renderer).destroy(); shared.peerWalkers?.destroy(); peerCandlesFrame([], dt); return;
    }
    shared._rezSeen = null;
    tavernSocial.frame();
    playerFestivals.frame();
    shared.written?.frame();   // WRITTEN WORLD: notes in the room, the region's gossip
    rescueLink.frame();
    checkpointWhenDue(now, shared._checkpointAt, realmSession, () => onlineCheckpoint());
    const mode = shared.modes?.mode ?? 'exterior';
    const cabin = shared.modes?.sailingCabin;
    const overworld = mode === 'exterior';
    const wc = state.worldCoords(player.pos);
    let key;
    const mp = overworld ? worldCoordToMapPixel(wc.x, wc.z) : null;
    if (overworld) key = shared.siegeSession?.room() ?? shared.royalSession?.room() ?? roomKeyFor({ host: 'world', mode: 'exterior', mapPixel: mp });
    else if (shared.modes?.roomIdentity?.()?.kind === 'gate') key = (shared.gateLink?.room ?? gateRoomKey)(shared.modes?.roomIdentity?.()?.day);
    else if (shared.modes?.roomIdentity?.()?.kind === 'sd') key = sdRoomKey(shared.modes?.roomIdentity?.()?.s);
    else if (shared.modes?.roomIdentity?.()?.kind === 'eg') key = egRoomKey(shared.modes?.roomIdentity?.()?.b);
    else if (shared.modes?.roomIdentity?.()?.kind === 'kt') key = shared.modes?.roomIdentity?.()?.key;
    else if (shared.modes?.roomIdentity?.()?.kind === 'arena') key = arenaFloorRoomOf(shared.modes?.roomIdentity?.()?.o);
    else {
      const ident = shared.modes?.roomIdentity?.();
      const loc = _questLoc();
      key = ident?.private ? privateRoomHere(ident) : roomKeyFor({
        host: 'world', mode,
        mapId: ident?.kind === 'dungeon' ? seaVaultRoomId(ident.mapId ?? null, shared._wdunInside?.h ?? shared.seaVentures.vaultHere()?.key) : (ident?.sharedMapId ?? loc?.mapTableData?.mapId ?? null),
        regionIndex: ident?.kind === 'dungeon' ? ident.regionIndex : (loc?.regionIndex ?? -1),
        locationName: ident?.kind === 'dungeon' ? ident.name : (loc?.name ?? ''),
        buildingKey: ident?.buildingKey ?? 0,
        layout: ident?.layout ?? null,
        size: ident?.kind === 'dungeon' ? (ident.size ?? null) : null,
      });
    }
    const shedY = overworld || mode === 'interior';
    const nativeFrame = overworld || !!privateInteriorOf(key);
    const pose = nativeFrame
      ? { x: wc.x, y: player.pos[1] - state.compensation[1], z: wc.z, yaw: cam.yaw, pitch: cam.pitch, mv: 0 }
      : { x: player.pos[0], y: shedY ? player.pos[1] - state.compensation[1] : player.pos[1], z: player.pos[2], yaw: cam.yaw, pitch: cam.pitch, mv: 0 };
    shared.onlineToScene = nativeFrame
      ? (p) => { const l = state.localFromWorld(p.x, p.z); return [l[0], p.y + state.compensation[1], l[1]]; }
      : (p) => [p.x, shedY ? p.y + state.compensation[1] : p.y, p.z];
    shared.sceneToOnline = nativeFrame ? campToWire : (q) => [q[0], shedY ? q[1] - state.compensation[1] : q[1], q[2]];
    const _hallAt = shared.modes?.roomIdentity?.()?.sharedOrigin ?? null;
    if (_hallAt) { pose.x = player.pos[0] - _hallAt[0]; pose.y = player.pos[1] - _hallAt[1]; pose.z = player.pos[2] - _hallAt[2]; shared.onlineToScene = (p) => [p.x + _hallAt[0], p.y + _hallAt[1], p.z + _hallAt[2]]; shared.sceneToOnline = (q) => [q[0] - _hallAt[0], q[1] - _hallAt[1], q[2] - _hallAt[2]]; }
    const seated = shared.modes?.seatPose?.() ?? null;
    if (seated) { const w = shared.sceneToOnline(seated.feet); pose.x = w[0]; pose.y = w[1]; pose.z = w[2]; pose.yaw = seated.yaw; }
    // `moved` reads true for ONLINE_MOVE_HOLD_MS after the last frame that moved, so one stray still sample
    // cannot restart the receiver's walk cycle.
    // On a deck, movement is measured in the boat's frame, not by its way, so a helmsman or passenger
    // is not sent as walking.
    const carrier = csaOn() ? (csaAboard.aboard?.boat ?? (csaRuntime?.isSailing() ? csaRuntime.state.CurrentBoat : null) ?? shared.naval?.deckBoat?.() ?? null) : null;
    const here = (carrier && csaLocalOf(csaDeckPose(carrier), [player.pos[0], player.pos[1] + player.height / 2, player.pos[2]])) || player.pos;
    const movedThisFrame = shared._onlineLast && shared._onlineLastOn === carrier ? (here[0] - shared._onlineLast[0]) ** 2 + (here[2] - shared._onlineLast[2]) ** 2 > 1e-6 : false;
    if (movedThisFrame) { shared._onlineMovingUntil = now + ONLINE_MOVE_HOLD_MS; _hsLatch = player.slowRide; }
    const moved = now < shared._onlineMovingUntil;
    shared._onlineLast = [here[0], here[1], here[2]]; shared._onlineLastOn = carrier;
    if (key !== shared._onlineKey) { shared._onlineKey = key; shared._onlineKeySince = now; }
    if (now - shared._onlineLookAt >= ONLINE_LOOK_CHECK_MS) { shared._onlineLookAt = now; shared.online.setLook(composeLook(playerEntity)); }
    // In the saddle the run bit is the gallop, as the rider's own sprite shows it; the motor never runs a mount.
    const riding = (shared.modes?.mode ?? 'exterior') === 'exterior' && isRiding(player.transportMode);
    const mv = !moved ? 0 : riding ? (chooseTable({ riding: true, stopped: false, moveSpeed: tableMoveSpeed(player.moveForward, player.moveStrafe, player.moveSpeed) }) === 'GallopHorse' ? 2 : 1) : (player.isRunning ? 2 : 1);
    const live = shared.modes?.liveArm?.() ?? null;
    const rig = live?.rig ?? weaponRig;
    const wm = rig.playerWeapon.machine;
    const arm = {
      mv,
      fk: (shared.modes?.mode ?? 'exterior') === 'exterior' ? shared._lastFootstepKind : (shared.modes?.footstepKind ?? 0),
      wd: rig.playerWeapon.sheathed ? 0 : (wm?.isBow && wm.state === 'StrikeUp' ? 2 : 1),
      an: rig.swing.n, as: Math.max(0, POSE_STRIKES.indexOf(rig.swing.strike)),
      am: hasDaggerfallArrows(playerEntity.items) ? 1 : 0, sr: (live ? live.armed : magic.spellArmed()) ? 1 : 0,
      cn: rig.cast.n, cr: rig.cast.rangeType | 0, ce: rig.cast.element ?? 4,
      ar: rig.shot?.n ?? 0,
      ...(rig.shot?.bl ? { bl: 1 } : {}),
      rd: !riding ? 0 : player.transportMode === TRANSPORT_MODES.Cart ? 2 : 1,
      rv: Math.max(0, Math.min(4, (() => { try { return modSetting('eye-of-the-beholder', 'Graphics.OnHorse') | 0; } catch { return 0; } })())),
      rc: riding ? riddenHorseLook(playerEntity.items ?? []) || undefined : undefined,
      hs: riding && moved && _hsLatch ? 1 : undefined,
      // The hand in use and the beast form are absent rather than 0, the wire's omission law.
      ...poseHandsOf(rig.playerWeapon.usingRightHand, rig.swing.hand),
      wb: (() => { const l = liveLycanthropy(playerEntity); return l?.isTransformed ? (l.infectionType | 0) || undefined : undefined; })(),
      ...tavernSocial.poseField(),
      ...(shared.talk?.poseField() ?? {}),   // BUNNYFALL RP-TALK: typing dots
      ...rpPoseField(),
      ef: effectVfxBits(playerEntity) || undefined,
      cv: lookConcealBits(playerEntity) || undefined,
      gd: coopStanceBits() || undefined,   // C2/C3: crouch and the raised shield, for party mates
      hl: waistLanternPoseBit(playerEntity.lightSource),
      lc: hasActiveEffect(playerEntity, 'light') ? 1 : undefined,
      lt: torchPoseByte(playerEntity),
      ...(shared.gatherHost?.poseAct() ?? {}),
      ...climbPoseOf(player),
      ...shared.peerConjured.out(),
      ...gadgetPose((q) => shared.sceneToOnline(q)),
      ...druidPose(),
    };
    if (seated) { arm.st = seated.st; ownGroundPose.stand(); }   // RP5: a chair ends a ground pose
    else if (ownGroundPose.step({ pos: player.pos, an: arm.an, cn: arm.cn, ar: arm.ar, hp: playerEntity.health, room: key, riding, climbing: !!arm.cl })) Object.assign(arm, ownGroundPose.poseField());   // RP5
    shared.staffCommands?.tick(Date.now(), (line) => chatNotice(line));
    shared.staffDock?.frame();
    if (shared.staffFollow.frame()) key = null;
    shared.online.haloWhole = !!shared.duelMgr.duel || shared._serpentFight;
    if (!shared.modes?.caravanVisit) shared.caravanVisitLink.close();
    if (!key) { if (shared.online.room) shared.online.leave(); }
    // A world room's edge is never a churn: a hold would delay handovers and let one dungeon's stream hit another.
    else if (key !== shared.online.room) { if (!shared.online.room || isWorldRoom(key) || isWorldRoom(shared.online.room) || (isGateRoom(key) && isGateRoom(shared.online.room)) || (isCellRoom(key) && shared.online.crossesNow(key)) || now - shared._onlineKeySince >= ROOM_HOLD_MS) { shared.online.setLook(composeLook(playerEntity)); shared.online.layerHint = shared.partyLayerAt(key); shared.online.join(key, { ...pose, ...arm }); } }
    else shared.online.sendPose(pose, arm, poseFx);
    shared.siegeSession?.tick();
    if (shared.siegeNpcs) { if (inSiegeRoom()) shared.siegeNpcs.frame(shared.siegeSession.npcs(), battleNowMs()); else shared.siegeNpcs.leave(); }
    shared.royalSession?.tick();
    if (inSiegeRoom() && isRiding(player.transportMode)) { setTransportModeHere(TRANSPORT_MODES.Foot); townTalk.say(SIEGE_DISMOUNT_TEXT); }
    spectatorFrame();
    // The court room hears my level claim once per welcome. A reconnect says it again; the relay keeps my first.
    if (shared.gateLink && shared.online.gateOk && isGateRoom(shared.online.room) && (shared.online.welcomes !== shared._gateInFor || shared.gateCourt?.askAgain()) && shared.online.sendGate({ k: 'in', lv: Math.max(1, playerEntity.level | 0), bv: GATE_BRAIN_V })) shared._gateInFor = shared.online.welcomes;
    // The peersNear() memo is per frame and lazy, so the owner sweeps share one list and other rooms build nothing.
    let _ownerIds;
    const ownerIds = () => {
      if (_ownerIds !== undefined) return _ownerIds;
      const near = peersNear({ presenceOnly: true });
      _ownerIds = near ? new Set(near.map((p) => p.id)) : null;
      return _ownerIds;
    };
    const wantHalo = mp && isCellRoom(shared.online.room) ? cellHaloFor(mp.x, mp.y, { current: shared.online.haloRooms() }) : [];
    if (mp && isCellRoom(shared.online.room) && isCellRoom(key) && key !== shared.online.room) wantHalo.push(key);
    if (wantHalo.some((r) => !shared.online.haloRooms().includes(r))) shared.online.setLook(composeLook(playerEntity));
    shared.online.setHalo(wantHalo);
    shared.online.tick();
    if (cabin && key) shared.cabinLink.tick(shared.online, cabin, worldCoordToMapPixel(cabin.origin[0], cabin.origin[2]), now);
    if (shared.online.room !== shared._foesRoom) { const seam = isCellRoom(shared.online.room) && isCellRoom(shared._foesRoom); shared._foesRoom = shared.online.room; shared._foesFullAt = -Infinity; shared._ownFullAt = -Infinity; if (!seam) { exteriorFoes.clearPuppets(); shared.modes?.clearOwnPuppets?.(); } }
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) exteriorFoes.pruneOwners(ids, now); } else if (isWorldRoom(shared.online.room)) { const ids = ownerIds(); if (ids) shared.modes?.pruneOwnOwners?.(ids, now, FOES_STALE_MS); }
    worldPublish(now);
    if (shared._wodSprungChanged) { shared._wodSprungChanged = false; shared._foesFullAt = -Infinity; }
    foesStream(now);
    ownStream(now);
    actFlush();
    hitFlush(now);
    seatClock.frame(now); shared.modes?.setDungeonAuthority?.(!_entryHold.held && dungeonAuthority(now));
    hccParkTick(now); doorToken.frame();
    overworldLedgerFrame(now); searchPartyFrame(now);
    caravanDecorTick(now);
    shared.caravanVisitLink.tick(key ? shared.online : null, shared.modes?.caravanVisit ?? null);
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) camps.sweepOwners(ids, now, FOES_STALE_MS); }
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) hcc.sweepOwners(ids, now, FOES_STALE_MS); }
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) csaPeers.sweepOwners(ids, now, FOES_STALE_MS); }
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) shared.wagonRiders?.sweep(ids); }
    if (isCellRoom(shared.online.room)) { const ids = ownerIds(); if (ids) csaAboard.sweepRiders(ids, now, FOES_STALE_MS); }
    hcc.pruneKept(isCellRoom(shared.online.room) ? [shared.online.room, ...shared.online.haloRooms()] : [], now);
    // A magically concealed peer (`cv`) is drawn as no rider, body, walker, sprite, or name; its casts show.
    const peerYaw = shared.travelView?.active && shared.travelView.camera ? shared.travelView.camera.yaw : cam.yaw;
    const peerEye = shared.travelView?.eye ?? cam.pos, peerRight = [Math.cos(peerYaw), 0, -Math.sin(peerYaw)];
    const tvGrow = shared.travelView?.active ? peerGrow : null;
    const drawable = isCellRoom(shared.online.room) && csaOn() ? csaAboard.glue(shared.staffFollow.drawable(), { poseOf: (o, i) => csaPoseAhead(o, i, dt) ?? shared.naval?.deckAhead?.(o, gamePaused() ? 0 : dt * worldTimeScale()) ?? null, toWire: campToWire, dt }) : shared.staffFollow.drawable(); if (hccOn()) hcc.seatGlue(drawable, { toWire: campToWire });
    _peerMapPoses.clear();
    for (const d of drawable) if (d?.shown) _peerMapPoses.set(d.id, d.shown);
    if (hccOn()) hcc.driverGlue(drawable, { toWire: campToWire });
    const ranged = peerRange.cut(cabin ? drawable : drawable.filter((d) => !csaPeers.isBelowDeck(d.id)), { on: !shared.travelView?.active, me: player.pos, at: (d) => shared.onlineToScene(d.shown), range: peerRangeOf(getPref('peerRange')), mate: (id) => !!shared.social?.isPartyPeer(id) || id === shared.duelMgr.opponent || shared.online?.peers?.get?.(id)?.shown?.bp === 1 });
    const visiblePeers = gateCrowd.cut(ranged, { on: shared.modes?.gateArenaDay?.() != null || !(shared.travelView?.active || (wildHere() && !cromwarkPeace(wildZoneKind())) || shared.siegeSession?.active() || shared.royalSession?.active() || shared.modes?.roomIdentity?.()?.kind === 'arena'), me: player.pos, at: (d) => shared.onlineToScene(d.shown), max: gateCrowdMax(getPref('gateCrowd')), mate: crowdKept(shared.social?.partyPeers?.(), [shared.duelMgr.opponent, shared.tradeMgr.session?.peer], shared.wagonRiders?.ridingWithMe(), csaAboard.shipmates(), _duelRings.keys()) });
    shared.peerConjured.frame(drawable, dt);
    peerCastVisuals(visiblePeers);
    if (shared.modes?.gateArenaDay?.() != null) shared.gateCourt?.stepsIn(drawable, (d) => (d?.shown ? shared.onlineToScene(d.shown) : null));
    shared._veilT += dt > 0 ? dt : 0;
    _veils.clear(); _hiddenPeers.clear();
    for (const d of drawable) if (!cabin && csaPeers.isBelowDeck(d.id)) _hiddenPeers.add(d.id);
    const veilOn = combatVisualsOn();
    const seen = [];
    for (const d of visiblePeers) {
      const look = peerDraw(d.shown?.cv | 0, veilOn, shared._veilT, d.id);
      if (look.kind === 'hidden') { _hiddenPeers.add(d.id); continue; }
      const veil = look.kind === 'conceal' ? look.visual : shared.egClient?.allyVeil(shared.social?.accountOfPeer?.(d.id), d.shown, shared.onlineToScene) ?? null; if (veil) _veils.set(d.id, veil);
      seen.push(d);
    }
    peerCandlesFrame(seen, dt);
    // The rider layer draws mounted and beast-form peers first, so bodies and dolls below draw nothing for them.
    const skinnedPeer = (d) => !(d.shown?.wb | 0) && peerWearsSkin(d);
    const bare = seen.filter((d) => !skinnedPeer(d));
    skinRidersFor(renderer).sync(tvGrow ? [] : seen.filter(skinnedPeer), shared.onlineToScene, dt, { conceal: veilOf });
    shared.peerRiders.sync(bare, shared.onlineToScene, { eye: peerEye, right: peerRight, dt, defer: (d) => peerIsWolf(d.shown), yields: peerRidesIn3d, conceal: veilOf, grow: tvGrow });
    const afoot = bare.filter((d) => (peerRidesIn3d(d) || !shared.peerRiders.isRiding(d.id)) && !d.shown?.wb || (peerIsWolf(d.shown) && !d.shown.rd));
    shared.peerBodies.sync(afoot, shared.onlineToScene, dt, player.pos, { priority: (id) => !!shared.social?.isPartyPeer(id), conceal: veilOf });
    shared.peerWalkers.sync(bare, shared.onlineToScene, { eye: peerEye, right: peerRight, dt, skip: (id) => shared.peerBodies.heightOf(id) > 0, hurt: (id) => peerHurtAge(id) < PEER_FLINCH_S, conceal: veilOf, grow: tvGrow });
    shared.peerRiders.settle((id) => shared.peerBodies.wolfStands(id), (id) => shared.peerBodies.has(id));
    auraFrame(seen); shared.effectVfx.peers(seen);
    if (shared.social?.party) {
      const others = shared.social.others();
      for (const m of others) {
        const dd = m.p?.dd;
        if (!dd) { if (_partyBodies.delete(m.acct)) shared.remotePlayers.partyRose(m.acct); continue; }
        _partyBodies.add(m.acct);
        const id = m.peers?.[0] ?? null;
        const here = dd.k === shared.online.room || (isCellRoom(dd.k) && isCellRoom(shared.online.room));
        shared.remotePlayers.partyBody(m.acct, id, (id && (shared.online.peers.get(id)?.look ?? shared.online._known?.get?.(id)?.look)) ?? null, dd, here);
      }
      for (const acct of [..._partyBodies]) if (!others.some((m) => m.acct === acct)) { _partyBodies.delete(acct); shared.remotePlayers.partyForget(acct); }
    }
    if (shared.online.room) shared.remotePlayers.keepCorpses((r) => r === shared.online.room || ((isWorldRoom(r) || isCellRoom(r)) && (isWorldRoom(shared.online.room) || isCellRoom(shared.online.room))));
    shared.remotePlayers.sync(visiblePeers, shared.onlineToScene, { bodyHeight: (id) => shared.peerRiders.heightOf(id) || shared.peerBodies.heightOf(id) || shared.peerWalkers.heightOf(id), dt, eye: shared.travelView?.eye ?? player.pos, poseAgeMs: (p) => shared.online.poseAgeMs(p), conceal: veilOf, hidden: (id) => _hiddenPeers.has(id), grow: tvGrow, room: drawable, seat: (id) => skinRidersFor(renderer).seatOf(id) });
    skinPuffFrame(visiblePeers, dt);
    peerFlashFrame();
  };
  // A cast count that moves on a peer seen last frame is one cast; a peer not seen then is re-read silently,
  // so no cast is replayed on arrival.
  function peerCastVisuals(list) {
    shared._castFrame++;
    const dc = shared.modes?.mode === 'dungeon' ? shared.modes?.dungeonCtx : null;
    const fx = dc?.spellVisual ?? magic.spellVisual;
    for (const p of list) {
      const s = p?.shown;
      if (!s) continue;
      const cn = s.cn | 0, ar = s.ar | 0, was = _castSeen.get(p.id);
      _castSeen.set(p.id, { cn, ar, frame: shared._castFrame });
      if (!was || was.frame !== shared._castFrame - 1 || (was.cn === cn && was.ar === ar)) continue;
      const feet = shared.onlineToScene(s), h = shared.peerBodies?.heightOf(p.id) || CAPSULE_HEIGHT;
      const eye = [feet[0], feet[1] + (s.rd ? RIDE_EYE_HEIGHT : h - 0.2), feet[2]];
      const dir = [Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)];
      if (was.cn !== cn) {
        try { fx({ from: eye, dir, element: s.ce ?? 4, rangeType: s.cr | 0, casterId: p.id }); } catch (err) { console.warn(`[online] a peer's cast visual threw: ${err?.message ?? err}`); }
      }
      if (was.ar !== ar) {
        const from = [eye[0] + dir[0] * 0.6, eye[1] + dir[1] * 0.6, eye[2] + dir[2] * 0.6];
        try { if (!shared.modes?.visualArrow?.(from, dir, !!s.bl)) arrows.fire(from, dir, { visual: true, peerBolt: !!s.bl }); } catch (err) { console.warn(`[online] a peer's arrow visual threw: ${err?.message ?? err}`); }
      }
    }
    if (_castSeen.size > (shared.online?.peers.size ?? 0) + 16) for (const [id, v] of _castSeen) if (v.frame !== shared._castFrame) _castSeen.delete(id);
  }
  const peerGrow = (f) => { const e = shared.travelView?.active ? shared.travelView.eye : null; return e ? tvOwnGrow(Math.hypot(e[0] - f[0], e[1] - f[1], e[2] - f[2])) : 1; };
  const drawPeerBodies = (proj, view, eye, face = null) => { if (shared.peerBodies) shared.peerBodies.draw(canvas, { proj, view, eye, flashOf: peerFlashOf, grow: face ? peerGrow : null, up: face?.up ?? null, scaleOf: (id) => (shared.gadgetPeers?.scaleOf(id) ?? 1) * (shared.druidPeers?.scaleOf(id) ?? 1) }); shared.peerWalkers?.drawLanterns(); (_mode() === 'interior' ? shared.familyRoom : _mode() === 'exterior' ? shared.familyStreet : null)?.draw(canvas, { proj, view, eye }); };

  const drawVeiledPeerBodies = () => { shared.peerBodies?.drawVeiled(); drawAuras(); shared.effectVfx.draw(); shared.nodeGlintPass.draw(shared.travelView?.active ? null : nodeMarksAt(enchantFeet())); shared.partyPing?.draw(renderer); shared.objectiveLine?.draw(renderer); fallenBeacon.draw(renderer); };
  // FALLEN BEACON: a raisable party mate's body under a golden column and a skull (src/party/fallenBeacon.js).
  const fallenBeacon = createFallenBeacon({ marks: () => (shared.social?.party && shared.remotePlayers && !shared.travelView?.active ? fallenBeaconMarks(shared.remotePlayers.corpseMarks(shared.onlineToScene), shared.social.others(), (id) => shared.social.accountOfPeer(id)) : []) });

  const _auraSelf = { id: 'self', at: [0, 0, 0], aura: null, seed: 0.37, kindle: 1, since: 0, yaw: 0 };

  const auraSeedOf = (id) => { let h = 2166136261; for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 997) / 997; };
  function auraFrame(seen) {
    shared._auraWearers.length = 0;
    if (!shared.online || shared.travelView?.active) return;
    if (shared.egClient?.quiet?.()) return;
    const t = performance.now() / 1000;
    const mine = ownAura(); if (shared._auraHeard !== undefined && mine !== shared._auraHeard && shared.online.rehello?.()) shared._auraHeard = mine;
    if (!auraVisualIntensity(mwViewThirdPerson())) return;
    if (mine && shared.playerSpawned) {
      const f = player.feetAt();
      if (_auraSelf.aura !== mine) _auraSelf.since = t;
      _auraSelf.at[0] = f[0]; _auraSelf.at[1] = f[1]; _auraSelf.at[2] = f[2]; _auraSelf.aura = mine; _auraSelf.yaw = mwViewSpriteFacing()?.yaw ?? player.bodyYawFor(cam.yaw); auraBeastStep(_auraSelf, !!liveLycanthropy(playerEntity)?.isTransformed, t);
      _auraSelf.kindle = Math.min(1, (t - _auraSelf.since) / AURA_KINDLE_S); _auraSelf.mounted = !!player.riding;
      shared._auraWearers.push(_auraSelf);
    } else _auraSelf.aura = null;
    for (const d of seen) {
      if (_veils.has(d.id) || !d.shown) continue;
      const au = shared.online.auraOf?.(d.id) ?? null;
      if (!au) { shared._auraPool.delete(d.id); continue; }
      let w = shared._auraPool.get(d.id);
      if (!w || w.aura !== au) { w = { id: d.id, at: [0, 0, 0], aura: au, seed: auraSeedOf(d.id), kindle: 0, since: t }; shared._auraPool.set(d.id, w); }
      const p = shared.onlineToScene(d.shown);
      w.at[0] = p[0]; w.at[1] = p[1]; w.at[2] = p[2]; w.yaw = (shared.peerWalkers?.faceOf?.(d.id) ?? shared.peerRiders?.faceOf?.(d.id))?.yaw ?? peerBodyYaw(d.shown) ?? 0; auraBeastStep(w, !!d.shown.wb, t);
      w.kindle = Math.min(1, (t - w.since) / AURA_KINDLE_S); w.seen = t; w.mounted = !!d.shown.rd;
      shared._auraWearers.push(w);
    }
    if (shared._auraPool.size) for (const [id, w] of shared._auraPool) if (t - w.seen > AURA_FORGET_S) shared._auraPool.delete(id);
  }
  function drawAuras() {
    if (!shared._auraWearers.length) return;
    const proj = renderer._proj, view = renderer._view, eye = renderer._camPos;
    if (proj && view && eye && auraWearers(shared._auraWearers, eye, shared._auraDraw).length) {
      const _auraPass = shared.auraPassOf();
      const auraNow = performance.now() / 1000; for (const w of shared._auraDraw) if (auraLookOf(w.aura).mesh) { auraCapeStep(w, w === _auraSelf ? { feet: player.bodyFeetAt(), yaw: mwViewSpriteFacing()?.yaw ?? player.bodyYawFor(cam.yaw), turn: mwViewSpriteFacing()?.turn, bones: mwViewBodyBones(CLOAK_BONES) ?? auraSpriteBones(mwViewSpriteFigure()) } : shared.peerBodies?.bonesOf(w.id, CLOAK_BONES) ?? auraSpritePosed(w, shared.peerWalkers?.figureOf(w.id) ?? shared.peerRiders?.figureOf?.(w.id), shared.peerWalkers?.faceOf?.(w.id) ?? shared.peerRiders?.faceOf?.(w.id)), w === _auraSelf ? player.height / CAPSULE_HEIGHT : 1); auraMotionStep(w, auraNow); } _auraPass?.draw(shared._auraDraw, proj, view, eye, auraNow, { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze }, auraVisualIntensity(mwViewThirdPerson()));
      if (_auraPass?.drawn) renderer.markForeignPass();
    }
    shared._auraWearers.length = 0;
  }
  const sayNetStatus = (line) => {
    if (typeof document !== 'undefined') { drawEnhancedStatusLine(line ?? ''); return; }
    if (!line || !townTalk.font) return;
    const scale = hudScale(canvas.width, canvas.height);
    drawText(renderer, townTalk.font, line, Math.round(8 * scale), Math.round(8 * scale), scale, [1, 0.85, 0.6, 1]);
  };
  const drawPeerNames = (proj, view, eye) => {
    if (!shared.remotePlayers) { sayNetStatus(null); return; }
    const covered = townTalk.hudCovered || (shared.modes?.hudCovered ?? false);
    const namesOff = covered || !!shared.travelView?.active;
    shared.staffView.frame(proj, view, eye, covered);
    const blocked = (head, id) => glassCuts(projectToScreen(head, 1, 1, proj, view)) || shared.nameSight.blocked(player.collider, eye, id, head);
    const scale = hudScale(canvas.width, canvas.height);
    shared.remotePlayers.nameFrame({
      proj, view, eye, toScene: shared.onlineToScene, covered: namesOff,
      w: shared.nameLayer ? shared._canvasSize().w : canvas.width,
      h: shared.nameLayer ? shared._canvasSize().h : canvas.height,
      rect: worldViewportRect(shared._canvasSize().w, shared._canvasSize().h),
      layer: shared.nameLayer, log: shared.chatLog, colorOf: (id) => shared.social?.colorOf(id) ?? null, blocked,
      renderer, font: townTalk.font, scale, hudScale: enhancedHudScale(),
      extra: noticeCountPoints,
      mask: (p) => { const q = shared.wildNameMask(p); return q ? rpNameTag(performingTag(q, (id) => shared.online?.peers?.get(id)?.shown ?? null)) : q; },
    });
    if (covered) { sayNetStatus(null); return; }
    sayNetStatus(shared.online?.statusLine());
  };
  return {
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
  };
}
