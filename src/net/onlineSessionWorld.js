import { audio, setOneShotObserver } from '../audio/audio.js';
import { createCombatLog } from '../ui/combatLog.js';
import { PLAYER_HIT_VOLUME } from '../audio/soundClips.js';
import { madeRuleHere, madeSaysHere } from '../characters/madeLevel.js';
import { mentorStatusText } from '../characters/mentorMode.js';
import { playerEntity, staffPowers, surfacePlayer } from '../characters/playerEntity.js';
import { setSplashObserver } from '../combat/hitEffects.js';
import { seatAtMapId } from '../guilds/townSeats.js';
import { allyCastSpell, allyCastTargetLine, ALLY_CAST_LEVEL_MAX } from '../magic/allyCast.js';
import { receiveWaypointLine } from '../maps/mapWaypoints.js';
import { restAloneText } from '../party/partyRestLaw.js';
import { appStorage } from '../platform/appStorage.js';
import { takeFeastGift } from '../professions/cookItems.js';
import { morrowindDataCount, morrowindDataGeneration } from '../scenes/dataSource.js';
import { fetchBytes } from '../scenes/shared.js';
import { partyOnlyQuestShare } from '../systems/quest/questFoeHost.js';
import { alignSurvival } from '../systems/survival/needs.js';
import { REST_ACT_TEXT } from '../systems/survival/restAct.js';
import { createStaffFreezeHost } from '../tools/staffFreezeHost.js';
import { installRpRolls } from '../rp/rolls/rpRolls.js';   // BUNNYFALL RP-ROLLS
import { CARAVAN_VISIT_TEXT } from '../travel/caravanVisit.js';
import { createChatPanel } from '../ui/chatPanel.js';
import { createDmBanner } from '../ui/dmBanner.js';
import { createNameLayer, nameLayerWanted } from '../ui/nameLayer.js';
import { startTalk } from './talk/talkHost.js';   // BUNNYFALL RP-TALK
import { profileView } from '../ui/profileWindow.js';
import { installRpProfile, rpCommand, rpRowActions } from '../rp/rpProfileHost.js';   // BUNNYFALL RP suite
import { hearRestart } from '../ui/restartCountdown.js';
import { createSiegeHud } from '../ui/siegeHud.js';
import { NO_PARTY_TEXT } from '../ui/socialPanel.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { openOnLastTab } from '../ui/chatTabs.js';
import { rollClimateWeathersForDay } from '../weather/weatherSim.js';
import { horseRigFor } from '../world/horseRig.js';
import { cromwarkPeace } from '../world/wild/cromwark.js';
import { forgetMine, remainsGone } from '../world/wild/wildRemainsWaypoint.js';
import { wildHere, wildZoneKind, zoneWord } from '../world/wildZone.js';
import {
  alignEntityClocks, empireJoin, hearSharedClock, ownMinutes, sharedClockOn, skyMinutes, worldMinutes,
} from '../world/worldTick.js';
import { raidPeerWord, raidRelayWord } from '../worldEvents/raidingParties.js';
import { createSiegeNpcs } from '../worldEvents/siegeNpcs.js';
import { accountRefusalText, muteAccount, serviceBase, storedSession } from './accountClient.js';
import { createCaravanVisitLink } from './caravanVisitLink.js';
import {
  alreadyJoinedText, ChatLog, LANG_OLD_RELAY_TEXT, langJoinedText, localLineHeard, notJoinedText, oocText,
  OPT_CHANNELS, sayRangeOf, voicedLine,
} from './chat.js';
import {
  badJoinText, badRollText, breachCommandOf, CHAT_GREETING_TEXT, EMOTE_LINES, emptyCommandText, expandShortcodes,
  FIND_OFFLINE_TEXT, FIND_RELAY_TEXT, foundText, helpLines, hostMisuseText, LANG_LINES, parseChatLine,
  parseEventCommand, pauseCommandOf, pauseCommandRefusal, unknownCommandText, unknownLangText,
} from './chatCommands.js';
import { discordTavern } from './discordTavern.js';
import { DM_DEFAULT, dmLineOf, dmColourOf } from './dmLaw.js';
import { validRingRecord } from './duelSession.js';
import { createGrantHost } from './grantHost.js';
import { pageOfferText } from './journalPage.js';
import { mutedNotices, mutedText, parseModCommand, runModCommand } from './moderation.js';
import { parseNoteCommand } from './noticeBook.js';
import { hallPosterName } from './npcChapterLaw.js';
import { hallAuditLines, parseHallCommand } from './npcHallBook.js';
import { createSeatLock } from './oneSeat.js';
import { DEFAULT_SERVER, FOES_STALE_MS, OnlineSession } from './online.js';
import { BODY_BUILD_GATE, PeerBodies, playerBuildOpts } from './peerBodies.js';
import { isHurtClip, noteMyBlow, noteMyHurt } from './peerFx.js';
import { createEotbArt, createPeerRiders, createPeerWalkers } from './peerRiders.js';
import { composeCard } from './profileCard.js';
import { pageWave } from './reconnectWave.js';
import { composeLook, createSightCache, RemotePlayers } from './remotePlayers.js';
import { createRoyalSession } from './royalSession.js';
import { createSailingCabinLink } from './sailingCabinLink.js';
import { createRoyalClaims, createSiegeClaims } from './siegeClaims.js';
import { createSiegeHerald } from './siegeHerald.js';
import { BATTLE_NONE_TEXT, createSiegeSession, isBattleLeaveCommand } from './siegeSession.js';
import { accountId, accountSecret } from './social.js';
import { parseStaffCommand } from './staffCommands.js';
import { createWrittenWorld } from '../written/writtenWorld.js';   // WRITTEN WORLD
import { createStaffMessages } from './staffMessages.js';
import { createStaffTeleportClient } from './staffTeleport.js';
import { parseSeatCommand, parseSiegeCommand } from './townSeatBook.js';
import { trustedServerParam } from './trustedServer.js';
import { storytellerCommand } from '../rp/storyteller/storytellerHost.js';   // BUNNYFALL RP
import { venueCommand } from '../homes/venueHost.js';   // BUNNYFALL RP: /venues
import { clueCommand } from '../rp/clues/clueCommand.js';   // BUNNYFALL RP: /clues
import { CHAT_LANGS, chatLangRoom, isCellRoom, isWorldRoom, relayKnowsLiveEvent, SOCIAL_ROOM } from './wire.js';
import { setAwarenessSelfId } from '../combat/foeAwareness.js';
import { ownGroundPose } from '../rp/groundPoseHost.js';   // RP5: sitting on the ground and kneeling

const dmBanner = createDmBanner();

/** @param {any} shared */
export function createOnlineSessionWorld(shared) {
  const {
    _duelRings, _entryHold, _mateGiftGate, _seatDoor, _strangerCastSaid, atSeat, bandHear, bardStage, battleNowMs,
    cam, camps, campToScene, caravanDoorOpen, cardAnswers, channelLinkRoom, chatLangFrame, chatRoll, chatRosterOf,
    chatSafety, chatSend, chatSessionOf, cityGuards, collider, csaAboard, csaDeckWord, csaPeers, csaWord, dread,
    dungeonAuthority, exteriorFoes, gamePaused, getTexture, guildGone, hallDoor, handOverSiteFoes, hcc, hccOn,
    heightAt, hitSend, hudCtx, identityMinter, isStaffT, langOld, leaveBattle, magic, maps, motherlodeBook,
    noticeBook, offerRaidTowns, onlineHomes, onRelayVersion, optJoined, optSet, overworldLedgerHeard, pageOffers,
    pageReadHow, palette, params, peerFxHurtShare, peerIdByName, peerName, peersNear, player, playerTravelPixel,
    portalGates, postSource, questShareSeam, realmIoNow, realmSession, refreshSeason, renderer, runStaffCommand,
    sdFightHeard, sdHallHeard, seaRaidHear, searchPartyHeard, seatArmsOf, seatBook, seatClock, seatLostNow,
    seatOut, socialLink, socialRowActions, socialStart, staffDestination, staffGlyphs, state, sunbaby,
    surfaceClose, surfaceOpen, TEST_GODMODE, timersSource, townEcon, townSeats, townTalk, tradeSay, travellerBook,
    travellerSent, uploadRecordFrame, whereBook, whispers, wodPeerSites, wodSprungList, worldPublish,
  } = shared;
  const caravanVisitLink = createCaravanVisitLink({
    onGone: (why) => { const owner = shared.modes?.caravanVisit?.cabinOwner || 'Its owner'; return shared.modes?.leaveCaravanVisit?.(why === 'shut' ? CARAVAN_VISIT_TEXT.closed(owner) : why === 'refused' ? CARAVAN_VISIT_TEXT.turnedAway(owner) : CARAVAN_VISIT_TEXT.gone) ?? true; },
    may: (w, visit) => caravanDoorOpen({ owner: visit.owner, entry: w.entry ?? 'private', guild: w.guild ?? null }),
    onLook: (look) => { shared.modes?.repaintCaravanVisit?.(look); },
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
  const grants = createGrantHost({ session: () => shared.online, climateAt: (x, y) => maps.getClimateIndex(x, y) });
  const onlineStart = () => {
    installRpProfile(shared);
    shared.online = new OnlineSession({
      url: trustedServerParam(params.get('server'), getPref('onlineServer'), DEFAULT_SERVER) || getPref('onlineServer') || DEFAULT_SERVER,
      name: storedSession(appStorage())?.name || playerEntity.name || 'Traveller',
      look: composeLook(playerEntity),
      mintToken: identityMinter,
      wave: pageWave,
      wire2: true,
    });
    shared.online.onArena = (w, room) => shared.arenaOnline?.word(w, room);
    shared.online.poseAboard = csaDeckWord;
    shared.seatLock = createSeatLock({ onLost: () => seatLostNow() });
    if (shared.online.url) shared.seatLock.claim();
    shared.online.onSuperseded = () => seatLostNow();
    shared.online.onWorld = (worldSnap) => { if (shared.modes?.restorePlaceSharedWorld?.(worldSnap)) console.info('[online] the room\'s memory restored'); };
    shared.online.onHost = (id, mine) => { if (mine) { shared._worldPublishedAt = -Infinity; shared._foesFullAt = -Infinity; } else if (id && isWorldRoom(shared.online.room)) seatClock.heard(performance.now()); shared.modes?.setDungeonAuthority?.(!_entryHold.held && dungeonAuthority()); };
    shared.online.onFoes = (id, data) => {
      if (isCellRoom(shared.online.room)) {
        if ((shared.modes?.mode ?? 'exterior') === 'exterior') exteriorFoes.applyFoes(id, data);
        else if (shared.modes?.sailingCabin && data && (!data.k || shared.online.inRoom(data.k))) {
          const at = performance.now();
          if (Object.hasOwn(data, 'sa')) csaPeers.applyOwner(id, data.sa, campToScene, at);
          if (Object.hasOwn(data, 'ab')) csaAboard.applyRider(id, data.ab, at);
        }
        return;
      }
      // The seat clock is stamped only when `applyDungeonFoes` accepts the frame in dungeon mode.
      if (shared.modes?.applyDungeonFoes?.(id, data) && shared.modes?.mode === 'dungeon') seatClock.heard(performance.now());
    };
    setSplashObserver((bloodIndex, pos, hit) => { shared.peerFxPlayer.splashed(pos); if (hit?.fromPlayer) noteMyBlow(pos, bloodIndex, hit, (q) => shared.sceneToOnline(q)); });
    setOneShotObserver((clip, volume) => { if (isHurtClip(clip, volume, PLAYER_HIT_VOLUME)) noteMyHurt(peerFxHurtShare()); });
    shared.online.onHit = (id, data, via) => { if (isCellRoom(shared.online.room) && data?.nv) { shared.naval?.applyPeerHit(id, data); return; } if (isCellRoom(shared.online.room)) exteriorFoes.applyHit(id, data, via); else if (data?.own === 1) shared.modes?.applyOwnHit?.(id, data, via); else shared.modes?.applyDungeonHit?.(id, data, via); };   // R5.1: `via`, the relay's stamps (wire.js hitViaOf)
    shared.online.onOwnFoes = (id, data) => { shared.modes?.applyOwnFoes?.(id, data); };
    setAwarenessSelfId(() => shared.online?.id ?? null);   // a puppet fighting me stays aware (combat/foeAwareness.js)
    exteriorFoes.setNet({
      room: () => shared.online?.room ?? null,
      inRoom: (k) => shared.online?.inRoom?.(k) ?? false,
      selfId: () => shared.online?.id ?? null,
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
    exteriorFoes.setOnRide((from, wr) => shared.wagonRiders?.hear(from, wr));
    exteriorFoes.setPuppetSeatDraw((f) => (hccOn() && (f.companion != null || f.shipmate) ? hcc.puppetSeatDrawn(f.puppet, f.ai?.feet, f._pup?.wire ?? null) : null));
    exteriorFoes.setOnBands((from, bd) => bandHear(from, bd));
    exteriorFoes.setOnSeaRaiders((from, sr) => seaRaidHear(from, sr));
    exteriorFoes.setOnCsa((from, sa, at) => csaPeers.applyOwner(from, sa, campToScene, at), () => csaPeers.clearPeers());
    exteriorFoes.setOnCsaAboard((from, ab, at) => csaAboard.applyRider(from, ab, at), () => csaAboard.clearRiders());
    exteriorFoes.setOnNaval((from, nv) => shared.naval?.applyWord(from, nv, campToScene), () => shared.naval?.clearPeers());
    exteriorFoes.setOnRaids((from, rk, at, ro) => raidPeerWord(from, rk, at, ro));
    exteriorFoes.setQuestShare(partyOnlyQuestShare(questShareSeam));
    exteriorFoes.setOnEgArch((from, r) => { const p = shared.online?.peers?.get(from); shared.egClient?.archHeard(from, r, p?.shown ? shared.onlineToScene(p.shown) : null); });
    exteriorFoes.setOnPortals((from, r) => { const p = shared.online?.peers?.get(from); portalGates.applyOwner(from, r, p?.shown ? shared.onlineToScene(p.shown) : null); });
    exteriorFoes.setOnDuel((from, r, at) => { const rec = r === null ? null : validRingRecord(r); if (rec) _duelRings.set(from, { rec, at }); else _duelRings.delete(from); }, () => _duelRings.clear());
    shared.online.onPark = (room, e) => { shared.wagonWarden?.keptWord(room, e); hcc.applyKept(room, e, campToScene, performance.now()); };
    shared.online.onParkYeet = (room, y) => shared.wagonWarden?.onParkYeet(room, y);
    shared.online.onCaravan = (room, doc) => shared.modes?.applyCaravanDecor?.(room, doc);
    shared.online.onParks = (room, list) => hcc.replaceKept(room, list, campToScene, performance.now());
    shared.online.onTrade = (id, data) => { shared.tradeMgr.onFrame(id, data); };
    shared.online.onPeerDeath = (peer, pose, room, how) => {
      shared.remotePlayers?.peerDeath({ ...peer, acct: shared.social?.accountOfPeer?.(peer.id) ?? null }, pose, room, how);
    };
    shared.online.onCast = (id, d) => {
      const mate = !!shared.social?.isPartyPeer(id);
      if (!mate && !getPref('acceptStrangerSpells')) return;
      if (playerEntity.health <= 0 || shared.modes?.deathUp?.()) return;
      if (shared.duelMgr.fighting && id === shared.duelMgr.opponent) return;
      if (!mate && !(peersNear() ?? []).some((p) => p.id === id)) return;
      const spell = allyCastSpell(d?.spell, { stranger: !mate });
      if (!spell) return;
      if (!takeFeastGift(playerEntity, spell, d.level, mate)) return;
      const t = performance.now();
      const loud = mate || !(t - (_strangerCastSaid.get(id) ?? -Infinity) < shared.STRANGER_CAST_SAY_MS);
      if (loud && !mate) _strangerCastSaid.set(id, t);
      const who = peerName(id) ?? (mate ? 'A party member' : 'Another player');
      const targetLine = allyCastTargetLine(who, spell.name);
      if (loud && (!mate || _mateGiftGate(targetLine))) townTalk.say(targetLine);
      const before = playerEntity.health;
      magic.applySpellToPlayer(spell, Math.min(ALLY_CAST_LEVEL_MAX, d.level), null, { allyCast: true, strangerCast: !mate }); shared.egClient?.menderGrace?.(id, playerEntity.health - before);
      const healed = Math.max(0, Math.trunc(playerEntity.health - before));
      if (healed > 0 && loud) townTalk.say(`You are healed ${healed} points.`);
      if (healed > 0) shared.gateCourt?.healedBy?.(id, healed);
      if (healed > 0) shared.egClient?.healedBy?.(id, healed);
      surfacePlayer();
    };
    shared.online.onCard = (id, d, sub = null) => {
      if (d?.ask) {
        if (!cardAnswers.pass(id, performance.now())) return;
        const card = composeCard(playerEntity);
        if (card) shared.online.sendCard({ to: id, card });
        return;
      }
      if (!d?.card || shared._profileAsk?.peerId !== id) return;
      shared._profileAsk = null;
      shared._profileSub = sub;
      const p = shared.online.peers.get(id) ?? null;
      shared.profileWin?.update(id, shared.withDuel(id, profileView({ name: peerName(id), peer: p, look: p?.look ?? null, card: d.card, state: 'answered' })));
    };
    shared.online.onDuel = (id, d, sub = null) => { shared.duelMgr.onFrame(id, d, sub); };
    shared.online.onDuelRef = (g, room) => { if (g.k === 'bout') shared._duelRoom = room ?? null; shared.duelMgr.onRef(g); };
    shared.online.onWild = (id, d, sub = null) => { shared.wildFight.onFrame(id, d, sub); };
    shared.online.onWildRef = (g, room) => shared.wildRefIn(g, room);
    // `setRooms` runs first because it drops piles of rooms that are not held, and the arriving word's room must
    // already be held.
    shared.online.onWildRoom = (w, room) => {
      if (!shared.online.heldRooms().includes(room)) return;
      shared.wildRemains.setRooms(shared.online.heldRooms());
      shared.wildRemains.onWord(w, room);
      if (w?.k === 'gone') { remainsGone(w.r); forgetMine(w.r); }
    };
    shared.online.onWed = (id, d, sub = null, sc = null) => { shared.wedMgr.onFrame(id, d, sub, sc); };
    shared.online.onGate = (g) => { if (g?.k === 'bd') shared.bossCountFell(shared.modes?.gateArenaDay?.() != null); else shared.gateLink?.word(g); };
    shared.online.onSdHall = (w) => sdHallHeard(w);
    shared.online.onSdFight = (w) => sdFightHeard(w);
    shared.online.onSdReceipt = (r, room) => { shared.sdClaims?.add(r); shared.sdSpoilsReceipt(r, room); };
    shared.online.onEg = (w, room) => shared.egClient?.word(w, room);
    shared.online.onKetch = (w) => shared.ketch?.word(w);
    shared.online.onMine = (w) => shared.modes?.mineHeard?.(w);
    shared.online.onSerpent = (w) => { if (w?.k === 'bd') shared.serpentHost?.wrecked?.(w); else shared.serpentLink?.word(w); };
    shared.online.onRaid = (f, room) => raidRelayWord(f, room);
    shared.online.onRite = (w) => shared.riteHost?.onBroken(w);
    shared.online.onGrant = (g) => grants.answer(g);
    shared.online.onWatch = (r) => { seatBook?.keepWatch(r); motherlodeBook?.watch(r); townEcon.keepWatch(r); };
    if (seatBook) {
      const siegeMoveTo = (p) => { const q = shared.onlineToScene(p); player.pos[0] = q[0]; player.pos[2] = q[2]; if (Number.isFinite(q[1])) player.pos[1] = Math.max(player.pos[1], q[1]); player._airVelX = 0; player._airVelZ = 0; };
      shared.siegeClaims = createSiegeClaims({ claim: (r) => seatBook.claimSiege(r), me: () => _seatDoor?.me() ?? null, storage: appStorage(), nowMs: battleNowMs, onClaimed: (a, r) => shared.siegeSession?.claimed(a, r) });
      shared.siegeHud = createSiegeHud(document, { onClaim: () => shared.siegeClaims.offer({ force: true }), onLeave: () => leaveBattle() });
      shared.siegeSession = createSiegeSession({ online: shared.online, pass: (seat, field) => seatBook.siegePass(seat, field), claims: shared.siegeClaims, hud: shared.siegeHud, movePlayer: siegeMoveTo, say: (t) => { if (t) townTalk.say(t); }, relayOk: () => shared.online.siegeOk,
        nowMs: battleNowMs, here: (seat) => atSeat(seat) });
      shared.siegeNpcs = createSiegeNpcs({ renderer, getTexture, uploadRecordFrame, audio, cam: () => cam.pos,
        toScene: (x, z) => { const q = shared.onlineToScene({ x, y: 0, z }); const y = heightAt(q[0], q[2]); return [q[0], Number.isFinite(y) ? y : player.feetAt()[1], q[2]]; } });
      shared.royalClaims = createRoyalClaims({ claim: (r) => seatBook.claimRoyal(r), me: () => _seatDoor?.me() ?? null, storage: appStorage(), nowMs: battleNowMs });
      shared.royalSession = createRoyalSession({ online: shared.online, pass: (seat, field, watch) => seatBook.royalPass(seat, field, watch), claims: shared.royalClaims, hud: shared.siegeHud, movePlayer: siegeMoveTo,
        say: (t) => { if (t) townTalk.say(t); }, relayOk: () => shared.online.royalOk, name: (id) => peerName(id) ?? '', nowMs: battleNowMs, here: (seat) => atSeat(seat) });
      shared.online.onSiege = (g, room) => { shared.siegeSession?.onSiege(g, room); shared.royalSession?.onSiege(g, room); };
      shared.siegeClaims.offer();
      shared.royalClaims.offer();
      shared.siegeHerald = createSiegeHerald({
        seats: () => (seatBook.open === true ? seatBook.data?.seats ?? null : null),
        fightOf: (key) => seatBook.standings(key).then((r) => r?.data?.fight ?? null),
        nameOf: (key) => seatAtMapId(townSeats, key)?.name ?? null,
        say: (text, at) => (shared.redChat ? shared.redChat({ text, at }) : false),
        nowMs: battleNowMs,
      });
      seatBook.read();
    }
    shared.online.onPage = (id, d) => {
      if (!shared.socialMenu || !shared.pageWin || !d?.page) return;
      if (!pageOffers.offer(id, d.page, peerName(id))) return;
      tradeSay(pageOfferText(peerName(id), pageReadHow()));
    };
    shared.online.onAct = (id, data) => { shared.modes?.applyPlaceActions?.(id, data); };
    const onlineArrival = () => { alignEntityClocks(playerEntity, worldMinutes()); rollClimateWeathersForDay(worldMinutes()); refreshSeason(skyMinutes()); };
    onlineArrival(); empireJoin({ entity: playerEntity, nowMinutes: ownMinutes(), say: (l, d) => townTalk.say(l, d) });
    alignSurvival(playerEntity, Math.floor(ownMinutes()), Math.floor(ownMinutes()));
    shared.online.onClock = (offsetMs) => { const was = shared._sharedOffsetMs; shared._sharedOffsetMs = offsetMs; shared._sharedClockHeard = true; if (Math.abs(offsetMs - was) > 1000) onlineArrival(); hearSharedClock(); };
    shared.online.onOverworld = (msg) => (msg?.k === 'gr' ? searchPartyHeard(msg) : overworldLedgerHeard(msg));
    shared.remotePlayers = new RemotePlayers({ renderer, deps: { fetchBytes, palette, getTexture, uploadRecordFrame, audio } });
    shared.written = createWrittenWorld({ shared, renderer, getTexture, uploadRecordFrame });   // WRITTEN WORLD: notes, gossip, /note
    const enhanced = true;
    shared.peerBodies = new PeerBodies({ renderer, enabled: () => enhanced && morrowindDataCount() > 0, generation: morrowindDataGeneration, collider: () => collider, gate: BODY_BUILD_GATE, horses: () => horseRigFor(renderer), buildOpts: playerBuildOpts });
    const eotbArt = createEotbArt({ renderer });
    shared.peerRiders = createPeerRiders({ renderer, art: eotbArt });
    shared.peerWalkers = createPeerWalkers({ renderer, art: eotbArt, enabled: () => getPref('peerClassSprites') !== false });
    if (nameLayerWanted()) shared.nameLayer = createNameLayer({});
    shared.nameLayer?.setArmsOf(seatArmsOf);
    shared.nameSight = createSightCache();
    if (typeof document !== 'undefined') chatStart();
    globalThis.addEventListener?.('pagehide', () => handOverSiteFoes());
    globalThis.addEventListener?.('pagehide', () => {
      try { worldPublish(performance.now(), true); }
      catch (e) { console.error('[online] the farewell memory could not be collected - leaving anyway:', e); }
      cabinLink.close();
      shared.online?.leave();
      for (const link of shared.chatLinks?.values() ?? []) link.leave();
      shared.peerBodies?.destroy();
      shared.remotePlayers?.destroy();
      shared.peerRiders?.destroy();
      shared.peerWalkers?.destroy();
    });
    globalThis.addEventListener?.('pagehide', () => caravanVisitLink.close());
  };
  shared.tavernBridge = null;
  let combatLogOff = /** @type {(() => void) | null} */ (null);
  const chatStart = () => {
    if (!shared.online.url) return;
    shared.chatLog = new ChatLog();
    openOnLastTab(shared.chatLog);
    shared.talk = startTalk({ shared, peersNear, feet: () => player.feetAt(), socialLink });
    shared.tavernBridge = realmSession ? discordTavern(shared.chatLog, realmIoNow, realmSession.id, () => !seatOut()) : null;
    shared.chatLinks = new Map();
    shared.redChat = (line) => { if (!shared.chatLog) return false; shared.chatLog.pushAll({ text: line.text, at: line.at, red: true }); return true; };
    shared.chatLog.push(shared.chatLog.active, { text: CHAT_GREETING_TEXT, system: true }, { quiet: true });
    shared.staffHost = createStaffFreezeHost(shared.chatLog, socialLink, shared.online, shared.staffHost);
    combatLogOff?.();
    combatLogOff = createCombatLog(shared.chatLog, { peerName });
    const mutedOnce = mutedNotices();
    const onMuted = ({ until }) => {
      if (!mutedOnce(until, Date.now())) return;
      shared.chatLog.push(shared.chatLog.active, { text: mutedText(until, Math.floor(Date.now() / 1000)), system: true });
    };
    shared.online.onMuted = onMuted;
    shared.online.onBard = (m) => bardStage.heard(m);
    shared.online.onChat = (line) => { if (localLineHeard(line, peersNear(), player.feetAt(), sayRangeOf(line))) { const kept = shared.chatLog.push('local', shared.talk?.heard(voicedLine(line)) ?? voicedLine(line)); if (line.me && kept) shared.touchFx?.line(line.id, line.text, peerIdByName, performance.now(), { name: line.name, mine: !!line.mine, myName: shared.online.name, reach: () => shared.chatSafety?.reach?.('touch', line.sub ?? null, line.name) ?? 'yes' }); } };
    shared.online.onRoll = (line) => { if (localLineHeard(line, peersNear(), player.feetAt())) shared.chatLog.push('local', line); };
    shared.rpRolls = installRpRolls(shared);   // BUNNYFALL RP-ROLLS: /check, /contest, /fortune
    shared.online.onIliac = (f) => shared.modes?.iliacOnlineFrame?.(f);
    shared.online.onGambit = (f) => shared.modes?.gambitOnlineFrame?.(f);
    shared.online.onHoldem = (f) => shared.modes?.cardOnlineFrame?.({ ...f, at: performance.now() });
    for (const tab of shared.chatLog.tabs) {
      if (!tab.link) continue;
      const link = new OnlineSession({ url: shared.online.url, name: shared.online.name, look: shared.online.look, id: shared.online.id, secret: shared.online.secret, presence: false, wave: pageWave, wire2: true });
      link.onChat = (line) => {
        if (tab.room === SOCIAL_ROOM && line.ch === 'whisper' && whispers.heard(line)) return;
        if (tab.room === SOCIAL_ROOM && (line.ch === 'party' || line.ch === 'guild')) {
          if (!receiveWaypointLine(line) && shared.chatLog.push(line.ch, line)) shared.talk?.groupHeard(line);
          return;
        }
        shared.chatLog.push(tab.id, line);
      };
      link.onRoll = (line) => shared.chatLog.push(tab.room === SOCIAL_ROOM && (line.ch === 'party' || line.ch === 'guild') ? line.ch : tab.id, line);
      link.onRed = (line) => shared.chatLog.pushAll({ text: line.text, at: line.at, red: true });
      link.onMuted = onMuted;
      link.onRelay = onRelayVersion;
      link.onGuildGone = guildGone;
      if (tab.room) link.join(channelLinkRoom(tab.room));
      shared.chatLinks.set(tab.id, link);
      shared.staffHost.wire(link);
      if (tab.room === SOCIAL_ROOM) {
        link.onChatTyping = (frame) => shared.talk?.groupTyping.receive(frame);
        link.talkOut = shared.talk?.groupOut ?? null;
        shared.relayCfgLink = link;
        link.onRelayCfg = (m) => shared.chatLog.push(shared.relayCfgTab ?? tab.id, { text: m.error ? `Relay: ${m.error}.` : `Relay: ${m.k} is now ${m.v === '' ? 'unset' : m.v}.`, system: true });
        link.onFound = (f) => shared.chatLog.push(shared.findTab ?? tab.id, { text: foundText(f), system: true });
        shared.staffTeleportClient?.cancel();
        const client = createStaffTeleportClient({ send: (m) => link.sendStaffTeleport(m), capture: staffDestination });
        shared.staffTeleportClient = client;
        link.onStaffTeleport = (m) => client.receive(m);
        link.onStaffMessage = createStaffMessages(shared.chatLog).heard;
      }
      if (tab.room === SOCIAL_ROOM) { whereBook.clear(); link.onWhere = (f) => whereBook.put(f, Date.now()); }   // players on the map
      if (tab.room === SOCIAL_ROOM) link.onGate = (g) => shared.gateLink?.word(g);
      if (tab.room === SOCIAL_ROOM) link.onEg = (w, room) => shared.egClient?.word(w, room);
      if (tab.room === SOCIAL_ROOM) link.onSerpent = (w) => shared.serpentLink?.word(w);
      if (tab.room === SOCIAL_ROOM) { link.onRite = (w) => shared.riteHost?.onBroken(w); }
      if (tab.room === SOCIAL_ROOM) link.onSd = (w) => shared.sdHost?.heard(w);
      if (tab.room === SOCIAL_ROOM) link.onKetch = (w) => shared.ketch?.word(w);
      if (tab.room === SOCIAL_ROOM) link.onSdReceipt = (r, room) => { shared.sdClaims?.add(r); shared.sdSpoilsReceipt(r, room); };
      if (tab.room === SOCIAL_ROOM) link.onRaid = (f, room) => (f.k === 'tw' ? offerRaidTowns(link, f.h) : raidRelayWord(f, room));
      if (tab.id === 'region') {
        link.onTraveller = (f) => { travellerBook.put(f, Date.now()); shared.regionChase.hear(f); };
        link.onTravellerRoom = (list) => { travellerBook.reset(list, Date.now()); travellerSent.last = null; travellerSent.at = 0; shared.regionChase.room(list); };
        link.onTravellerLeft = (id) => { travellerBook.drop(id); shared.regionChase.hear({ id, p: null }); };
      }
      link.mintToken = identityMinter;
      link.onDm = (line) => { shared.chatLog.pushAll({ text: line.text, at: line.at, dm: true }); dmBanner.show(line.text, line.c ?? DM_DEFAULT); };
      // DM-LINES: a staff event's own lines, shown as a /dm line is (worldEvents/raidingParties.js say).
      shared.dmSay = (text, colour) => { if (!text) return false; shared.chatLog.pushAll({ text, at: Date.now(), dm: true }); dmBanner.show(text, dmColourOf(colour) ?? DM_DEFAULT); return true; };
      // Set after `join`: the hello frame reads `acct`, `asecret`, and `claim` when it is built after the socket
      // opens.
      if (tab.room === SOCIAL_ROOM) { link.acct = accountId(); link.asecret = accountSecret(); }
      if (tab.room === SOCIAL_ROOM) link.claim = true;
      link.onSuperseded = () => seatLostNow();
      if (tab.room === SOCIAL_ROOM) link.onEvent = (ev, o) => { dread.set(ev, o); sunbaby.set(ev, o); };
      if (tab.room === SOCIAL_ROOM) link.onHome = (words) => { onlineHomes?.hearHome(words); };
      if (tab.room === SOCIAL_ROOM) link.onRestart = (ms) => hearRestart(ms, (text) => shared.chatLog?.pushAll({ text, red: true }));
    }
    shared.online.onRelay = onRelayVersion;
    shared.online.onGuildGone = guildGone;
    void chatSafety.start();
    noteFirstUse('online');
    shared.chatPanel = createChatPanel({
      log: shared.chatLog,
      onSend: (tabId, text, opts = {}) => {
        if (shared.tavernBridge?.link(text, tabId)) return true;
        { const at = pauseCommandOf(text); if (at) {
          if (!(at === 'season' ? timersSource() : postSource())) { shared.chatLog.push(tabId, { text: pauseCommandRefusal(at), system: true }); return true; }
          if (!shared.modes?.openPauseAt?.(at)) hudCtx.togglePause({ at });
          return true;
        } }
        if (shared.cromwark.command(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;
        if (shared.staffCommands?.command(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;
        if (/^\/roleplay$/i.test(text.trim())) { if (!shared.modes?.openPauseAt?.('roleplay')) hudCtx.togglePause({ at: 'roleplay' }); return true; }   // BUNNYFALL RP tab
        if (rpCommand(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;
        if (shared.written?.command(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;   // WRITTEN WORLD
        if (storytellerCommand(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;
        if (venueCommand(text) || clueCommand(text)) return true;
        if (shared.staffHost?.claims(tabId)) return shared.staffHost.send(tabId, text);
        { const arg = breachCommandOf(text); if (arg != null) { if (!shared.egClient) shared.chatLog.push(tabId, { text: 'Connect and sign in to use Elite Breaches.', system: true }); else shared.egClient.command(arg); return true; } }
        if (/^\/unstuck(\s+cancel)?$/i.test(text.trim())) {
          const say = (t) => shared.chatLog.push(tabId, { text: t, system: true });
          if (/cancel/i.test(text) || shared._unstuckWait) { if (shared._unstuckWait) { shared.unstuckCancel('You stay where you are.'); } else say('Nothing to cancel.'); return true; }
          const madeUnstuck = madeRuleHere('unstuck');
          if (madeUnstuck === 'wayHome') { if (shared.sdWayHome({ unstuck: true })) say('You find your way back outside.'); return true; }
          if (madeUnstuck === 'refused') { say(madeSaysHere('unstuck')); return true; }
          const reach = wildHere() && cromwarkPeace(wildZoneKind());
          const inZone = wildHere() && !(TEST_GODMODE && staffPowers().god);
          const _godU = TEST_GODMODE && staffPowers().god;
          if (inZone && !reach && (shared.modes?.mode ?? 'exterior') === 'exterior') { say(zoneWord('unstuckOut')); return true; }
          const cool = reach ? shared.CROMWARK_UNSTUCK_COOLDOWN_MS : inZone ? shared.UNSTUCK_COOLDOWN_ZONE_MS : shared.UNSTUCK_COOLDOWN_MS;
          const wait = cool - (Date.now() - shared._unstuckAt);
          if (!_godU && shared._unstuckAt && wait > 0) { say(`/unstuck can be used again in ${Math.ceil(wait / 60000)} minute${Math.ceil(wait / 60000) === 1 ? '' : 's'}.`); return true; }
          if (!_godU && !reach && shared.wildStrangerWithin(shared.UNSTUCK_ENEMY_M)) { say(`You cannot use /unstuck with another player within ${shared.UNSTUCK_ENEMY_M} m in the open PvP zone.`); return true; }
          if (inZone) { shared.unstuckBegin(say, reach ? shared.CROMWARK_UNSTUCK_WAIT_MS : shared.UNSTUCK_WAIT_MS); return true; }
          const moved = shared.unstuckNow();
          if (moved) shared._unstuckAt = Date.now();
          say(moved ? 'You find your way free.' : 'There is nowhere to send you from out here.');
          return true;
        }
        const staffCmd = isStaffT(staffGlyphs()) ? parseStaffCommand(text.replace(/^\/godmode\b/i, '/god'), staffPowers()) : null;
        if (staffCmd) { runStaffCommand(tabId, staffCmd); return 'error' in staffCmd ? false : true; }
        const dm = /^\/dm\s+([\s\S]+)$/i.exec(text.trim());
        if (dm) { const d = dmLineOf(dm[1]); return d.text ? shared.chatLinks.get('world')?.sendDm(d.text, d.colour) ?? false : false; }
        // The relay ignores `say` frames unless the sender's signed glyphs include `dev`, so this side sends
        // without a permission check.
        const red = /^\/red\s+([\s\S]+)$/i.exec(text.trim());
        if (red) return shared.chatLinks.get('world')?.sendRed(red[1]) ?? false;
        const staged = parseEventCommand(text);
        if (staged) {
          const say = (line) => { shared.chatLog.push(tabId, { text: line, system: true }); return true; };
          if ('error' in staged) return say(staged.error);
          const hub = shared.chatLinks.get('world');
          if (!hub?.eventOk) return say('The server cannot stage live events yet.');
          if (staged.kind && !relayKnowsLiveEvent(hub.eventV, staged.kind)) return say('The server cannot stage that event yet.');
          return hub.sendStage(staged.kind);
        }
        if (isBattleLeaveCommand(text)) {
          if (!leaveBattle()) shared.chatLog.push(tabId, { text: BATTLE_NONE_TEXT, system: true });
          return true;
        }
        const seatCmd = parseSeatCommand(text);
        if (seatCmd) {
          const say = (line) => shared.chatLog.push(tabId, { text: line, system: true });
          if ('error' in seatCmd) { say(seatCmd.error); return true; }
          if (!seatBook) { say(accountRefusalText('seats-closed')); return true; }
          seatBook.strike(seatCmd.key).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const hallCmd = parseHallCommand(text); if (townEcon.command(text, (line) => shared.chatLog.push(tabId, { text: line, system: true }))) return true;
        if (hallCmd) {
          const say = (line) => shared.chatLog.push(tabId, { text: line, system: true });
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
          const say = (line) => shared.chatLog.push(tabId, { text: line, system: true });
          if ('error' in siegeCmd) { say(siegeCmd.error); return true; }
          if (!seatBook) { say(accountRefusalText('seats-closed')); return true; }
          seatBook.voidSiege(siegeCmd.key).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const noteCmd = parseNoteCommand(text);
        if (noteCmd) {
          const say = (line) => shared.chatLog.push(tabId, { text: line, system: true });
          if ('error' in noteCmd) { say(noteCmd.error); return true; }
          if (!noticeBook) { say(accountRefusalText('board-closed')); return true; }
          noticeBook.modRemoveAnywhere(noteCmd.id).then((r) => say(r.text), () => say(accountRefusalText('server')));
          return true;
        }
        const mod = parseModCommand(text);
        if (mod) {
          const say = (line) => shared.chatLog.push(tabId, { text: line, system: true });
          if ('error' in mod) { say(mod.error); return true; }
          const links = [...(shared.chatLinks?.values?.() ?? []), shared.online].filter(Boolean);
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
        { const r = shared.rpRolls?.onSend(tabId, text); if (r !== undefined) return r; }   // BUNNYFALL RP-ROLLS
        { const w = whispers.onSend(tabId, text); if (w !== undefined) return w; }
        { const safe = chatSafety.onSend(tabId, text); if (safe != null) return safe; }
        { const k = shared.talk?.onSend(tabId, text, chatSend, opts); if (k !== undefined) return k; }   // BUNNYFALL RP-TALK: /orcish, /say [lang], /speak, /voice
        if (/^\/mentor$/i.test(text.trim())) {
          shared.chatLog.push(tabId, { text: mentorStatusText(playerEntity), system: true });
          return true;
        }
        if (/^\/ready$/i.test(text.trim())) {
          if (!shared.social?.party) { shared.chatLog.push(tabId, { text: NO_PARTY_TEXT, system: true }); return true; } if (sharedClockOn()) { shared.chatLog.push(tabId, { text: REST_ACT_TEXT.noVote, system: true }); return true; }
          if (!shared.restTogether()) { shared.chatLog.push(tabId, { text: restAloneText(shared.restsWithParty()), system: true }); return true; }
          if (!shared._partyRestReady && !shared.social.leads() && !shared.partyRoundActive()) { shared.chatLog.push(tabId, { text: 'Only the leader can start a resting vote.', system: true }); return true; }
          shared._partyRestReady = !shared._partyRestReady;
          shared._partyRestReadyAt = shared.social.now();
          shared.chatLog.push(tabId, { text: shared._partyRestReady ? 'You are ready to rest.' : 'You are no longer marked ready.', system: true });
          return true;
        }
        const trip = /^\/(leader|travel)$/i.exec(text.trim());
        if (trip) { const line = shared.partyTravel ? shared.partyTravel.command(trip[1].toLowerCase()) : NO_PARTY_TEXT; if (line) shared.chatLog.push(tabId, { text: line, system: true }); return true; }
        const cmd = parseChatLine(expandShortcodes(text));
        const note = (line) => shared.chatLog.push(tabId, { text: line, system: true });
        if (cmd.kind === 'help') { for (const line of helpLines()) note(line); return 'read'; }
        if (cmd.kind === 'emotes') { for (const line of EMOTE_LINES) note(line); return 'read'; }
        if (cmd.kind === 'lang') {
          if (!cmd.code) { for (const line of LANG_LINES) note(line); return 'read'; }
          if (cmd.code === 'off') { setPref('chatLang', ''); note('Language channel left.'); return 'read'; }
          if (!chatLangRoom(cmd.code)) { note(unknownLangText(cmd.code)); return false; }
          setPref('chatLang', cmd.code);
          chatLangFrame();
          shared.chatLog.select('lang');
          if (!shared.chatLog.tab('lang').room) shared.chatLog.push('lang', { text: langOld() ? LANG_OLD_RELAY_TEXT : langJoinedText(CHAT_LANGS[cmd.code]), system: true });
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
        if (cmd.kind === 'find') { shared.findTab = tabId; const hub = shared.chatLinks?.get('world'); if (!hub?.sendFind(cmd.q)) note(hub?.welcomed && !hub.findOk ? FIND_RELAY_TEXT : FIND_OFFLINE_TEXT); return 'read'; }
        if (cmd.kind === 'me') return chatSend(tabId, cmd.text, tabId, { ...opts, me: true });
        if (cmd.kind === 'emote') { const sent = chatSend('local', cmd.text, tabId, { ...opts, me: true }); if (sent) ownGroundPose.fromEmote(cmd.verb); return sent; }   // RP5: /sit and /kneel pose the body
        if (cmd.kind === 'unknown') { note(unknownCommandText(cmd.name)); return false; }
        if (cmd.kind === 'empty') { note(emptyCommandText(cmd.name)); return false; }
        if (cmd.kind === 'host') { note(hostMisuseText(cmd.name)); return false; }
        if (cmd.kind === 'badroll') { note(badRollText(cmd.name)); return false; }
        if (cmd.kind === 'roll') return chatRoll(tabId, cmd.spec);
        if (cmd.kind === 'channel') return chatSend(cmd.tab, cmd.wrap === 'ooc' ? oocText(cmd.text) : cmd.text, tabId, { ...opts, vol: cmd.vol });
        return chatSend(tabId, cmd.text, tabId, opts);
      },
      roster: () => chatRosterOf(shared.chatLog?.active),
      canOpen: () => {
        const paused = gamePaused();
        const covered = townTalk.hudCovered || (shared.modes?.hudCovered ?? false);
        return !paused && !covered;
      },
      onOpen: () => surfaceOpen('chat'),
      onClose: () => surfaceClose('chat'),
      above: () => !!(shared.socialPanel?.isOpen?.() || shared.socialMenu?.isOpen?.() || shared.profileWin?.isOpen?.() || shared.pageWin?.isOpen?.()),
      // `social` and `socialPanel` stay null until `socialStart()` runs below, so these closures read them when
      // called.
      social: { onToggle: () => shared.socialPanel?.toggle(), pending: () => shared.social?.pendingCount() ?? 0 },
      nameColor: (id) => shared.social?.cssColorOf(id) ?? null,
      rowActions: (peerId, row) => [...(row?.me ? [] : [...socialRowActions(peerId), ...chatSafety.rosterActions(peerId)]), ...rpRowActions(peerId, row)],
      lineActions: (line) => chatSafety.lineActions(line),
      voice: chatSafety.voice,
      bagItems: () => playerEntity.items ?? [],
      badgeOf: (id) => chatSessionOf(shared.chatLog?.active)?.badgeOf?.(id) ?? null,
      channels: { list: () => Object.entries(OPT_CHANNELS).map(([id, c]) => ({ id, name: c.name, hint: shared.chatLog?.tab(id)?.hint ?? '', joined: optJoined(id) })), set: (id, on) => optSet(id, on) },
    });
    socialStart();
  };
  return { cabinLink, caravanVisitLink, grants, onlineStart };
}
