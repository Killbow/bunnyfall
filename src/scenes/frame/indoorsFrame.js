import { audio } from '../../audio/audio.js';
import { betterAmbience } from '../../audio/betterAmbience.js';
import { bountyDoorOpen, closeBountyDoor } from '../../ui/bountyDoor.js';
import { capturePendingScreenshot } from '../../saves/saveSlots.js';
import { centreFromFeet } from '../../characters/enemyAnchor.js';
import { closeNoticeDoor, noticeDoorOpen } from '../../ui/noticeDoor.js';
import { cromwarkDesolateAt } from '../../world/wild/cromwarkTowns.js';
import { deliverOwedShots } from '../../ui/screenshot.js';
import { flushStateChange as dwFlushStateChange } from '../../underwater/deepWaterPlayer.js';
import { entityIsParalyzed } from '../../magic/effects.js';
import { frameEnd } from '../../platform/frameClock.js';
import { heardWeather } from '../../weather/weatherSim.js';
import { hideEnhancedTravelControl } from '../../ui/enhancedTravelControl.js';
import { hidePaceBox } from '../../ui/travelPaceControls.js';
import { streetHeld } from '../streetHold.js';
import { createWorldMapRest } from '../../ui/worldMap3d/worldMapRest.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { isNight } from '../../world/worldClock.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { meterFor } from '../../render/perfMeter.js';
import { playerEntity, staffFrozen } from '../../characters/playerEntity.js';
import { presetForExterior } from '../../audio/ambientEffects.js';
import { raidFrame as raidingPartiesFrame } from '../../worldEvents/raidingParties.js';
import { SEASON } from '../../world/climateSwaps.js';
import { skyMinutes, worldMinutes } from '../../world/worldTick.js';
import { SWIM_SOUND_CLIP, SWIM_SOUND_VOLUME } from '../../world/deepWaterSwim.js';
import { frame as warmAshesFrame } from '../../systems/naval/warmAshesShips.js';
import { timeScale as worldTimeScale } from '../../world/timeScale.js';

/** @param {any} shared */
export function createIndoorsFrame(shared) {
  const {
    _bandChase, _dwSwimSound, _fr, _snowPixels, ambience, bandDrop, built, canvas, caravanStep, crewAshoreTick,
    crewFlatDrawn, csa, dwFish, dwFishFrame, dwLoot, dwLootLetGoVelocity, dwPlayer, dwPlaying,
    foragingWait, frame, gamePaused, gateVeil, hccTick, heatHaze, legacyStep, LIVING_CARRIED_SLICE_MS,
    livingCarriedStep, livingDiversStep, livingIndoorsStep, livingMemoFresh, livingRemainsStep, livingWays, maps,
    minuteNow, modes, player, playerTravelPixel, renderer, revenantAshoreTick, sky, snowBodies, snowCover, snowfall,
    soundscape, townTalk, windAudio, windfall, wodArrivalOf, worldAddons, worldMoveBusy,
  } = shared;
  const worldMapRests = createWorldMapRest();   // BUNNYFALL: the world rests under the 3D World Map
  function frameIndoorsPhase(now, dt) {
    if (modes.frame(dt, now)) {
      // The UI phase that hides the travel panel never runs indoors, so a journey that walked into a door or a mine
      // mouth would leave the panel standing over the room with nothing behind it.
      hideEnhancedTravelControl(); hidePaceBox();
      if (shared._wodInside) { shared._wodInside = false; shared._wodArrival = wodArrivalOf([]); }
      if (!shared.skyInside) { shared.skyInside = true; sky.setInside(true); }
      // Indoors the mills fall silent, as DFU stops their sources, and the per-frame retry restarts them on exit.
      for (const p of built.values()) for (const w of p.windmills) { w.hum?.stop(); w.hum = null; }
      windAudio.stop(); soundscape.stop();
      // The street's ambience keeps its clock indoors: the hour is live, and underground the crickets stop.
      // The weather front does not tick indoors, so the rain is the street's last, at INDOOR_RAIN_GAIN in a
      // building.
      const _keepStreetRigs = !!modes.inBazaarBetwixt?.();
      if (_keepStreetRigs) ambience.stop?.();
      else {
        ambience.setPreset(presetForExterior(heardWeather(), isNight(minuteNow()), cromwarkDesolateAt(maps, playerTravelPixel().x, playerTravelPixel().y)));
        ambience.update(dt, { inside: true, underground: modes.mode === 'dungeon', indoorRainSource: betterAmbience.rainPlaying() });
        worldAddons.run('indoorFrame');
      }
      livingWays.frame(); livingMemoFresh();
      try { livingDiversStep(now); } catch (e) { console.warn('[divers] step', e); }
      try { livingRemainsStep(now); } catch (e) { console.warn('[remains] step', e); }
      livingIndoorsStep(townTalk.overlayActive ? 0 : dt);
      if (dwPlayer) {
        audio.setListenerLowPass(0);
        const sw = modes.mode === 'dungeon' ? modes.dungeonCtx?.swimmer?.() ?? null : null;
        if (sw && dwPlaying() && sw.swimming && !sw.waterWalking) { if (_dwSwimSound.step(centreFromFeet(sw.feet, sw.height))) audio.playOneShot(SWIM_SOUND_CLIP, SWIM_SOUND_VOLUME); }
        else _dwSwimSound.reset();
        dwPlayer.insideFrame(player, now / 1000); dwFlushStateChange();
      }
      if (dwFish) {
        shared._dwFishInside = true;
        const f = dwFishFrame(dt);
        dwFish.pulse.pump(f);
        dwLoot?.pump(f);
        dwLootLetGoVelocity();
      }
      if (shared.oceanHoles) shared.oceanHoles.processOneTerrain();
      // Bounties tick indoors too: this modal arm returns before the exterior frame's tick.
      try { shared.bountyHost?.tick(dt); } catch (e) { console.warn('[bounty] tick', e); }
      try { shared.gatherHost?.tick(dt); } catch (e) { console.warn('[prof] tick', e); }
      try { legacyStep(dt); } catch (e) { console.warn('[legacy] tick', e); }
      shared._farmSyncT -= dt;
      if (shared._farmSyncT <= 0) { shared._farmSyncT = 0.5; try { shared.bountyFarms?.sync(shared.bountyHost?.farmsWanted() ?? []); } catch (e) { console.warn('[bounty] farms', e); } }
      foragingWait.tick();
      if (modes?.deathUp?.() && (bountyDoorOpen() || noticeDoorOpen())) { closeBountyDoor(); closeNoticeDoor(); }
      // townTalk.frame also ticks the HUD text layer, so it ticks and draws above the modal render,
      // unconditionally.
      warmAshesFrame(gamePaused() ? 0 : dt * worldTimeScale());
      raidingPartiesFrame(gamePaused() ? 0 : dt);
      if (_bandChase.size) bandDrop();
      caravanStep(dt);
      if (livingWorldOn()) livingCarriedStep(LIVING_CARRIED_SLICE_MS);
      try { shared.eliteDungeonFight?.frame(); } catch (e) { console.warn('[elite dungeon] frame', e?.message ?? e); }
      // Indoors, a boat's crew is drawn as flats again (extraBillboards).
      csa.people(crewFlatDrawn);
      heatHaze.suppress();
      { const _wfPx = playerTravelPixel(); windfall.frame({ dt: gamePaused() ? 0 : dt * worldTimeScale(), outside: false, weather: shared.weather, minutes: skyMinutes(), climate: maps.getClimateIndex(_wfPx.x, _wfPx.y), mapPixel: _wfPx, feet: player.pos, height: player.height }); }
      { const _snPx = playerTravelPixel(); _snowPixels.clear(); snowfall.frame({ now: now / 1000, inside: true, player: null, weather: shared.weather, seconds: worldMinutes() * 60, winter: snowCover.winterNear(shared.season === SEASON.Winter), climate: maps.getClimateIndex(_snPx.x, _snPx.y), corpses: snowBodies }); }
      crewAshoreTick();
      revenantAshoreTick();
      hccTick(dt, now);
      townTalk.frame(dt);
      renderer.resolveFrame();
      capturePendingScreenshot(canvas);
      deliverOwedShots();
      gateVeil?.frameDrawn();
      frameEnd();
      requestAnimationFrame(frame);
      return;
    }
    if (streetHeld() || worldMapRests(townTalk.overlay)) { meterFor(renderer.gl)?.stopCpu(); frameEnd(); requestAnimationFrame(frame); return; }
    return true;
  }
  function frameStreetPhase(now, dt) {

    // The quest machine ticks on real seconds; ?timescale does not touch it and the pause law holds it.
    if (!townTalk.overlayActive && !worldMoveBusy() && !hudFade.fadeInProgress) shared.questBridge.tick(dt);
    // The street quest behaviors update outside the pause gate, as Unity updates a MonoBehaviour at any timeScale.
    for (const entry of built.values()) {
      for (const pn of entry.npcs ?? []) pn.questBehaviour?.update();
    }

    // Paralysis applies above ground too: DFU's gates read IsParalyzed with no interior or exterior test.
    const paralyzed = entityIsParalyzed(playerEntity) || staffFrozen();
    player.paralyzed = paralyzed;
    meterFor(renderer.gl)?.markCpu('motor');
    _fr.paralyzed = paralyzed;
  }
  return { frameIndoorsPhase, frameStreetPhase };
}
