import { boatCompassPoints } from '../../ui/boatMarks.js';
import { capturePendingScreenshot } from '../../saves/saveSlots.js';
import { deliverOwedShots } from '../../ui/screenshot.js';
import { drawEnhancedTravelControl, hideEnhancedTravelControl } from '../../ui/enhancedTravelControl.js';
import { drawHud } from '../../ui/hud.js';
import { duelVitality } from '../../net/duelBar.js';
import { fetchBytes } from '../shared.js';
import { frameEnd } from '../../platform/frameClock.js';
import { getBazaarGothwayHost } from '../bazaarBetwixtRoom.js';
import { getInteractionMode } from '../../player/interactionMode.js';
import { hidePaceBox, showPaceBox } from '../../ui/travelPaceControls.js';
import { isEnhanced } from '../../ui/uiSkin.js';
import { largeHudOptions } from '../../ui/hudLarge.js';
import { meterFor } from '../../render/perfMeter.js';
import { mwViewWagonTargets } from '../../player/mwView.js';
import { peacefulFoePass, pickActivatableHit, RAY_DISTANCE } from '../../player/activate.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { raceActivation } from '../../player/activationRace.js';
import { rrRidingOn } from '../../mods/rrRealism.js';
import { SD_COMPASS_M } from '../../worldEvents/sdOmen.js';
import { setPaceGround } from '../../travel/travelPace.js';
import { syncWaypointGroups } from '../../maps/mapWaypoints.js';
import { TERRAIN_SIZE } from '../../world/terrainSampler.js';
import { worldHoverFrame } from '../../ui/worldPlaque.js';
import { stealthIndicatorState } from '../../ui/stealthIndicator.js';

/** @param {any} shared */
export function createHudFrame(shared) {
  const {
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
  } = shared;
  function frameHudPhase(now, dt) {
    const { paralyzed, tvf, mwv, proj, view } = _fr;
    meterFor(renderer.gl)?.markCpu('hud');
    const frameHud = () => {
    {
      const _hfw = [-view[2], -view[10]];
      const _detected = detectFeed.tick(dt);
      // The mount draws before drawHud: OnGUI puts it at depth 2, under the HUD's own elements.
      if (shared.hudArt) {
        mountRig.frame(dt);
        // A journey driving the ride skips trample contacts, so townsfolk under hooves charge no Assault.
        if (rrRidingOn() && player.riding && player.isRunning && !rideOnTheRoad()) rrRidingContacts();
      }
      // The weapons draw over the mount, after it and before drawHud.
      if (!shared.poiEditor?.active()) { if (walkMode && shared.playerSpawned && !tvf && !shared.farmingMode?.active) weaponRig.draw({ paralyzed }); }
      drawPeerNames(proj, view, mwv.eye);
      navalTags(proj, view, mwv.eye);
      navalCrewBars(proj, view, mwv.eye);
      navalCrewLines(proj, view, mwv.eye, dt);
      wildMarksFrame(proj, view, mwv.eye);
      {
        const _hd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
        worldHoverFrame({
          eye: cam.pos,
          dir: _hd,
          collider,
          canvas,
          cursorActive: gamePaused() || pointerSurfaces.size > 0 || !!tvf,
          pick: () => {
            const _hp = hoverPicks(cam.pos, _hd);
            const _bz = pickActivatableHit(cam.pos, _hd, getBazaarGothwayHost(shared)?.targets() ?? [], collider);
            if (_bz && (!_hp.broker || _bz.distance < _hp.broker.distance)) _hp.broker = _bz;
            return profHoverOver(modes.exteriorHoverPick(cam.pos, _hd, _hp));
          },
          name: (key) => getBazaarGothwayHost(shared)?.hoverName(key) ?? modes.exteriorHoverName(key, { eye: cam.pos, dir: _hd, names: _hoverNamers, modNames: _hoverModNamers }),
          contents: _hoverContents,
        });
      }
      // drawHud is called even before hudArt loads: its damage flash and enhanced HUD run above its own art check.
      drawHud(renderer, canvas, shared.hudArt, playerEntity,
        ((Math.atan2(_hfw[0], _hfw[1]) / (Math.PI * 2)) % 1 + 1) % 1, dt,
        { font: townTalk.font, cursorActive: gamePaused(), reticleHidden: !!tvf,
          windowCoversHud: townTalk.hudCovered || (modes?.hudCovered ?? false),
          hudHidden: townTalk.hudHidden,
          detected: _detected, playerXZ: [enchantFeet()[0], enchantFeet()[2]],
          stealth: stealthIndicatorState({ sneaking: !!player.isSneaking, crouching: !!player.crouching,
            foes: _mode() === 'exterior' ? [...cityGuards.guards, ...exteriorFoes.foes] : (modes?.insideFoes?.() ?? []) }),
          gate: gateCompassMark(),
          arch: egClient?.archCompass() ?? null,
          serpent: serpentCompassMark(),
          star: starfall?.compassMark() ?? null,
          sd: sdCompassMark(),
          eventBoss: _mode() === 'exterior' ? shared.eventPillar?.bossMark?.(enchantFeet()) ?? null : null,
          quest: vendorCompassMark() ?? townQuestCompassMark() ?? questCompassMark(),
          party: partyCompass(),
          ships: navalOn() && _mode() === 'exterior' ? shared.naval?.compassShips() ?? null : null, boats: csaRuntime && _mode() === 'exterior' ? boatCompassPoints(csaRuntime.AllBoats, csaBoatUnderMe(), enchantFeet(), state, TERRAIN_SIZE) : null,
          nodes: professionMarks(),
          largeHud: largeHudOptions({ renderer, fetchBytes, palette }, playerEntity),
          readied: magic?.readied?.() ?? null,
          weapon: weaponRig.playerWeapon.restingWeapon ?? null,
          quickUse: (n) => quickUse(n), quickSwap: () => quickSwap(), quickOffHand: () => quickOffHand(), quickSpell: () => quickSpell(), quickSwitchHand: () => quickSwitchHand(),
          grip: player.gripShown,
          steed: _mode() === 'exterior' ? upkeep.bar(player.transportMode) : null,
          healthBar: duelVitality(duelMgr.live, shared.online?.id ?? ''),
          weaponSheathed: !!weaponRig.playerWeapon.sheathed });
      csaDrawWindWidget();
    }
    };
    frameHud();
  }
  function frameUiPhase(now, dt) {
    meterFor(renderer.gl)?.markCpu('ui');
    // The travel panel is not in the overlay slot: an overlay holds the motor and the clock, and a journey must
    // not.
    const _junctionUp = !!(travelJunctionMap && shared.travelOptions?.junctionMapOn);
    const _junctionState = _junctionUp ? {
      on: true, buf: travelJunctionMap.buf, settings: shared.travelOptionsSettings,
      mapPixel: travelJunctionMap.lastDrawn ?? playerTravelPixel(),
      direction: travelJunctionMap.lastDrawn?.direction ?? 0,
      deps: travelJunctionMap.deps,
    } : { on: false };
    if (travelControlUI?.isShowing) travelControlUI.tick(dt);
    if (socialLink()?.status === 'open' && shared.social) syncWaypointGroups({ party: shared.social.party?.id ?? null, guild: myGuildTag() });
    if (travelControlUI?.isShowing) setPaceGround(!!travelControlUI.onRoad);
    else if (shared.travelView?.state === 'up') setPaceGround(travellerOnRoad());
    const framePace = () => {
    if (isEnhanced() && typeof document !== 'undefined') {
      hidePaceBox();
      if (travelControlUI?.isShowing || _junctionUp) {
        drawEnhancedTravelControl({
          showing: !!travelControlUI?.isShowing,
          covered: townTalk.hudCovered || (modes?.hudCovered ?? false) || gamePaused(),
          destination: travelControlUI?.destinationName ?? '',
          following: !shared.travelOptions?.destinationName,
          accel: travelControlUI?.timeAcceleration ?? 1,
          onRoad: !!travelControlUI?.onRoad,
          held: shared.tvHeld,
          heldWhy: shared.tvHeldWhy,
          stranger: shared._strangerRateNow,
          message: travelControlUI?.message ?? '',
          minutesLeft: shared.travelOptions?.minutesLeft ?? null,
          from: playerTravelPixel(),
          to: shared.travelOptions?.route?.summary?.pixel ?? shared.travelOptions?.route?.point?.pixel ?? shared.travelOptions?.state?.autopilot?.destinationMapPixel ?? null,
          junction: _junctionState,
        }, {
          map: () => toggleTravelMap(),
          camp: () => travelControlUI?.closeWindow(),
          exit: () => travelControlUI?.cancelWindow(),
        });
      } else hideEnhancedTravelControl();
    } else {
      if (travelControlUI?.isShowing && typeof document !== 'undefined') showPaceBox(); else hidePaceBox();
      if (travelControlUI?.isShowing) travelControlUI.draw(renderer, canvas, townTalk.font);
      if (travelJunctionMap) {
        travelJunctionMap.enabled = _junctionUp;
        travelJunctionMap.drawPanel(renderer, canvas);
      }
    }
    };
    framePace();
    townTalk.frame(dt);
    renderer.resolveFrame();
    // A pending save screenshot is delivered while the buffer is still readable, since preserveDrawingBuffer is
    // false.
    capturePendingScreenshot(canvas);
    deliverOwedShots();
    // Panel passes run last, after the frame is shown and its shots are taken.
    // Each is its own beginFrame, and drawn amid the world pass it would leave its camera and light bound.
    yards?.drawPreview();
    shipPortraits.draw();

    if (shotMode) {
      window.__frame++;
      if (queue.length === 0 && !shared.building && !window.__shotReady) {
        window.__shotReady = true;
      }
    }
    gateVeil?.frameDrawn();
    meterFor(renderer.gl)?.stopCpu();
    frameEnd();
    requestAnimationFrame(frame);
  }
  return { frameHudPhase, frameUiPhase };
}
