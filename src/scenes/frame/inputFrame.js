import { bazaarScoreFrame } from '../../audio/bazaarAudio.js';
import { legendScoreFrame } from '../../audio/legendScore.js';
import { combatScoreFrame } from '../../audio/combatScore.js';
import { music } from '../../audio/music.js';
import { closeBrokerDoor } from '../../ui/brokerDoor.js';
import { COURT_TEXT, courtRing } from '../../world/gateArena.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { expandMessageBoxTokens } from '../../talk/talkMacros.js';
import { foeFrameDt } from '../../characters/enemyMotor.js';
import { glassLookScale } from '../../ui/spyglassView.js';
import { isNight } from '../../world/worldClock.js';
import { keyboardLook, pressed } from '../../ui/input.js';
import { keyboardLookRate, lookInvert } from '../../ui/lookSettings.js';
import { lastHealthLost, lastHealthLostPercent } from '../../ui/hudVitals.js';
import { madeRuleHere } from '../../characters/madeLevel.js';
import { messageBox } from '../../ui/notify.js';
import { meterFor } from '../../render/perfMeter.js';
import { noteLocalPlayer, tickTactics } from '../../ai/tactics.js';
import { plainLines } from '../shared.js';
import { playerEntity, presentPlayerDeath } from '../../characters/playerEntity.js';
import { PORTAL_TEXT } from '../../travel/portalStone.js';
import { rayDirFromScreen } from '../../player/tapRay.js';
import { skinRidersFor } from '../../net/skinRiders.js';
import { resetTimeScale, timeScale as worldTimeScale } from '../../world/timeScale.js';
import { restoresSoFar } from '../../saves/save.js';
import { setCourtRules } from '../../worldEvents/courtRules.js';
import { setFlatLean } from '../../render/bounds.js';
import { setLoadingAside, syncLoading } from '../../ui/loadingScreen.js';
import { skyMinutes } from '../../world/worldTick.js';
import { successionOpen } from '../../ui/legacyDoor.js';
import { swingSuppressesLook } from '../../player/lookFilter.js';
import { syncInteriorLoad } from '../../ui/interiorLoadMark.js';
import { takePortalGiftNotice } from '../../worldEvents/gateSpoils.js';
import { tickAmbientText } from '../../mods/ambientText.js';
import { tokenRows } from '../../ui/messageBox.js';
import { windowHoldsDungeon } from '../../net/windowWorld.js';
import { worldViewportRect } from '../../ui/hudLarge.js';

/** @param {any} shared */
export function createInputFrame(shared) {
  const {
    _canvasSize, _fr, _holidayText, _livingRemainsPlace, _mode, _musicInLocationRect, _musicLocationIndex, _musicLocationType,
    _questBoxHoldsFoes, _questRegionIndex, arenaBouts, arenaFrame, arenaScoreFrame, cam, cameraRecoiler, canvas,
    cromwark, csaDrawHelmPanel, csaHoldsTimeScale, csaRuntime, deadlandsAirFrame, droppedTorches, egCourtFrame,
    ejectFromCourt, festivalStage, gameDaysNow, gamepad, gamePaused, gateCourt, gateScoreFrame, hccActionPressed,
    headBobber, helmTurnKeys, holdDoor, hourScoreFrame, keys, latch, loadingLineNow, loadingPlaceNow, lockOn,
    lookFilter, lookGate, minuteNow, modeNow, modes, musicDirector, navalOn, onlineFrame, onlineOn, onlineStart,
    peerCandlesFrame, player, portalGates, questSyncTick, renderer, saddleDrawPanel, sdAirFrame, sdFightAway, seatOut,
    serpentAway, shipFlags, sigilBroker, soundscape, spoilsRecoverFrame, spyglass, talkMcp, townTalk, travelControlUI,
    tvWalkHoldsTimeScale, walkMode, weaponRig, worldMoveBusy, yards,
  } = shared;
  function frameInputPhase(now, dt) {
    // The pad ticks before the paused gate, so a window still sees Back and a lifted thumb still releases.
    gamepad?.tick(dt);
    // Paused, the owed look waits; a held swing drops it; otherwise smoothing pays it out before the camera reads.
    const frameLook = () => {
    if (!gamePaused()) {
      if (swingSuppressesLook({ swingHeld: shared.rightHeld || shared.swipeHeld || shared.swingKeyLatch, weaponIsBow: weaponRig.playerWeapon.machine?.isBow }) && walkMode && modeNow() === 'exterior' && !shared.naval?.atGuns) lookFilter.settle();
      else lookFilter.tick(dt, cam);
      const kb = keyboardLook(keys);
      if (helmTurnKeys()) kb.x = 0;
      if (kb.x || kb.y) lookFilter.add(kb.x * keyboardLookRate() * dt * glassLookScale(spyglass.lens), kb.y * keyboardLookRate() * dt * lookInvert() * glassLookScale(spyglass.lens));
      if (pressed(latch.edge, keys, 'CenterView')) lookFilter.centerPitch(cam);
      shared._lockChest = lockOn.tick(dt, cam, cam.pos, lookFilter);
    }
    };
    frameLook();
    // A player at zero is dying whatever took the screen: the damage door raises a death only when a blow crosses
    // zero.
    if (shared.playerSpawned && playerEntity.health <= 0 && !worldMoveBusy() && !(townTalk.overlay instanceof DeathScreen) && !modes?.deathUp?.() && !successionOpen()) presentPlayerDeath(playerEntity);
    // A door cuts the travel view here, above the mode return, since indoors the view would stay up until its
    // heartbeat.
    if (shared.travelView?.active && (modes?.mode ?? 'exterior') !== 'exterior') { shared.travelView.exit('door', true); setFlatLean(0); }
    // Under the travel view the keys are camera-relative, so it steers before the motor reads the heading.
    shared.travelView?.steer(dt);
    // The timeScale net sits above every mode gate: a building door clicked mid-journey must not leave the scale
    // raised.
    if (travelControlUI?.isShowing && (modes?.mode ?? 'exterior') !== 'exterior') travelControlUI.closeWindow();
    if (!travelControlUI?.isShowing && worldTimeScale() !== 1 && !csaHoldsTimeScale() && !tvWalkHoldsTimeScale()) resetTimeScale();
    shared._tapClick = shared._tapArmed === 1 && !!shared._tapPoint && !shared._tapLockOnly;
    if (shared._tapArmed > 0 && --shared._tapArmed === 0) {
      shared._tapDir = (shared._tapPoint && shared._lastProj) ? rayDirFromScreen(shared._tapPoint[0], shared._tapPoint[1], _canvasSize().w, _canvasSize().h, shared._lastProj, shared._lastView, cam.pos, worldViewportRect(_canvasSize().w, _canvasSize().h)) : null;
    } else if (shared._tapArmed === 0 && shared._tapPoint) { shared._tapPoint = null; shared._tapDir = null; shared._tapLockOnly = false; }
    cameraRecoiler.update(dt, cam, { healthLost: lastHealthLost(), healthLostPercent: lastHealthLostPercent(), paused: gamePaused() });
    {
      const bob = headBobber.update(dt, cam, {
        health: playerEntity.health, paused: gamePaused(), climbing: !!player.climb?.isClimbing, grounded: !!player.grounded,
        swimming: !!player.isPlayerSwimming, running: !!player.isRunning, crouching: !!player.crouching, riding: !!player.riding, levitating: !!player.levitating,
        velocity: player.moveSpeed || 0, moving: !!(player.moveForward || player.moveStrafe), out: player,
      });
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      player.bobOffset = [cy * bob[0], bob[1], -sy * bob[0]];
    }
    shared.last = now;
  }
  function frameOnlinePhase(now, dt) {
    meterFor(renderer.gl)?.markCpu('online');
    // The OceanHoles dungeon half runs above the modal gate, as a MonoBehaviour's Update does.
    // It also runs before onlineFrame: a Recall reactivation renames the dungeon, and its map id keys the room.
    if (shared.oceanHoles) { shared._ohTime += gamePaused() ? 0 : dt * worldTimeScale(); shared.oceanHoles.checkSettings(); shared.ohAbyss?.update(); }
    holdDoor.frame();
    if (csaRuntime && walkMode && shared.playerSpawned && !modes?.transitioning && !shared.travelView?.active && hccActionPressed('ShipHold')) holdDoor.press();
    if (navalOn() && hccActionPressed('ShotCycle')) shared.naval?.cycleShot?.(1);
    shipFlags.frame();
    saddleDrawPanel();
    csaDrawHelmPanel();
    // A boss's spoils no save holds return to their character before it can save, online or not.
    spoilsRecoverFrame();
    if (onlineOn && shared.playerSpawned) { if (!shared.online) onlineStart(); onlineFrame(now, dt); } else { skinRidersFor(renderer).destroy(); if (shared._peerCandleLights.length) peerCandlesFrame([], dt); serpentAway(!onlineOn); sdFightAway(); if (!onlineOn && modes?.gateArenaDay?.() != null) { ejectFromCourt(COURT_TEXT.collapse); gateCourt?.leave(); } if (player.arena) player.arena = modes?.gateArenaDay?.() != null ? courtRing() : null; if (!player.arena) player.arena = arenaBouts.ring(); shared.siegeHud?.hide(); }
    cromwark.holdFrame();
    if (!(onlineOn && shared.playerSpawned)) cromwark.cannonFrame();
    // The Deadlands air runs after the court's ways out, online or not, so it falls silent that frame.
    deadlandsAirFrame();
    sdAirFrame();
    if (onlineOn && shared.playerSpawned && (seatOut() || townTalk.overlay instanceof DeathScreen || modes?.deathUp?.())) { shared.siegeHud?.hide(); shared.siegeNpcs?.leave(); }
    // The bout runs before the modal return, so the instance's bout runs too.
    arenaFrame(dt);
    // Court rules are set before any magic round of this frame and cleared the frame the court is gone.
    setCourtRules(madeRuleHere('regen') === 'held');
    egCourtFrame();
    // The loading screen check sits above the mode return so every drawn frame asks, and below the video wait.
    // It runs before the hold ends, so a finished building's screen stays hidden through its fade.
    syncInteriorLoad(!!modes?.transitioning);
    const _moving = worldMoveBusy() || !!modes?.transitioning;
    setLoadingAside('window', townTalk.overlayActive || !!modes?.overlayHeld);
    syncLoading(_moving, { place: loadingPlaceNow, line: loadingLineNow });
    if (!_moving) { shared._loadingDest = null; shared._partyWaitLine = ''; }
  }
  function frameAbovePhase(now, dt) {
    meterFor(renderer.gl)?.markCpu('sim');
    lookGate(gamePaused());
    const fwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    // The party ping runs before the modal return, in every mode.
    shared.partyPing?.frame({ eye: (shared.travelView?.active && shared.travelView.eye) || cam.pos, dir: (shared.travelView?.active && shared.travelView.fwd) || fwd });
    const right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
    noteLocalPlayer(walkMode && shared.playerSpawned ? player.pos : cam.pos, fwd);
    tickTactics(foeFrameDt(_questBoxHoldsFoes() || (_mode() === 'dungeon' && windowHoldsDungeon(modes?.dungeonCtx?.uiOverlayActive, playerEntity.health > 0 && !modes?.deathUp?.())) ? 0 : dt));

    // The modal return also freezes streaming, so the music context is fed before it, not after.
    const frameMusic = () => {
    // The Legend fights' scores (audio/legendScore.js) come first: a chapter's boss holds the music while it lasts.
    if (!legendScoreFrame(music) && !hourScoreFrame() && !gateScoreFrame() && !arenaScoreFrame() && !soundscape.scoreFrame() && !bazaarScoreFrame(!!modes?.inBazaarBetwixt?.()) && !combatScoreFrame(music, { deep: _mode() === 'dungeon' })) musicDirector.update({
      inside: false,
      inLocationRect: _musicInLocationRect(),
      locationType: _musicLocationType(),
      locationIndex: _musicLocationIndex(),
      weather: shared.weather,
      night: isNight(minuteNow()),
      gameDays: gameDaysNow(),
      // The music-arrested check comes first in AssignPlaylist and overrides the environment.
      arrested: Boolean(playerEntity.arrested),
      festival: festivalStage?.festive(shared._musicLoc?.mapTableData?.mapId) === true,
    }, modes?.musicContext?.() ?? null);
    };
    frameMusic();

    // The holiday text drain sits above the modal gate, since DFU runs it in Update.
    _holidayText.update(dt, {
      currentLocation: () => shared._musicLoc,
      onHUD: () => !gamePaused(),
      gameMinutes: () => Math.floor(skyMinutes()),
      regionIndex: () => _questRegionIndex(),
      showRecord: (id) => {
        const rows = plainLines(tokenRows(expandMessageBoxTokens(townTalk.recordTokens(id), talkMcp()))) ?? [];
        if (rows.length) messageBox(rows);
      },
    });


    yards?.frame({ dt, cam, overlayUp: !!townTalk.overlayActive });
    // Ambient text ticks above the modal gate, one call for all three modes, as DFU does not suspend Update at
    // doors.
    tickAmbientText();
    // The quest live-sync watch sits above the modal gate, so one call covers exterior, interior, and dungeon
    // modes.
    questSyncTick();
    // The torch sweep runs above the modal return, because that is where the transition is.
    if (restoresSoFar() !== shared._portalRestores) { shared._portalRestores = restoresSoFar(); portalGates.clear(); shared.livingDivers?.clear(); shared.livingRemains?.clear(); _livingRemainsPlace.clear(); }
    if (shared._bootLoaded) { const gift = takePortalGiftNotice(); if (gift) townTalk.say(PORTAL_TEXT.gift(gift)); }
    if (_mode() !== shared._torchesMode) { droppedTorches.destroyAll(); weaponRig.silenceTorch(); if (shared._torchesMode === 'exterior') { closeBrokerDoor(); sigilBroker?.destroyAll(); } if (shared._torchesMode === 'exterior') shared.lefay?.destroyAll(); if (shared._torchesMode === 'exterior') shared.poiHost?.standDown(); portalGates.forgetSteps(); shared._torchesMode = _mode(); }
    shared.poiTest?.frame();
    _fr.fwd = fwd;
    _fr.right = right;
  }
  return { frameAbovePhase, frameInputPhase, frameOnlinePhase };
}
