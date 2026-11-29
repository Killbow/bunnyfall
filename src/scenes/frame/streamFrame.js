import { adjustFallStart, offsetArrows } from '../shared.js';
import { amGroupRollOwner, rollCampEncountersOnChunkLoad } from '../../characters/campEncounters.js';
import { betterAmbience } from '../../audio/betterAmbience.js';
import { clearSceneCache } from '../../world/sceneCache.js';
import {
  terrainUpdateBegan as dwTerrainUpdateBegan, terrainUpdateEnded as dwTerrainUpdateEnded, pumpDeepWaterRuntime,
} from '../../world/deepWaterRuntime.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { getPref } from '../../ui/uiPrefs.js';
import { gustPhaseAfterShift } from '../../weather/windDrive.js';
import { isNight } from '../../world/worldClock.js';
import { meterFor } from '../../render/perfMeter.js';
import { mwViewRebase } from '../../player/mwView.js';
import { offsetTactics } from '../../ai/tactics.js';
import { offsetTechniques } from '../../combat/techniques.js';
import { offsetAbilities } from '../../combat/abilities/rig.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { raidOffsetAll } from '../../worldEvents/raidingParties.js';
import { shipCoords } from '../../trade/banking.js';
import { skyMinutes } from '../../world/worldTick.js';
import { StreamingWorldState } from '../../world/streamingWorld.js';
import { wildEncounterLevel } from '../../characters/wildLevel.js';

/** @param {any} shared */
export function createStreamFrame(shared) {
  const {
    _deepSuppressesSpawns, _dwLootVel, _dwSwimSound, _inAnyLocationRect, _standCampEncounter, announceNearbySpawns,
    arrows, atmosphere, built, cam, campMembers, camps, cityGuards, csa, csaCall, csaPeers, csaRuntime,
    csaSyncColliders, deepWaters, destroyPixel, droppedLoot, droppedTorches, dwDecor, dwFish, dwFishFrame, dwLoot,
    dwPlaying, exteriorFoes, folkStreet, footsteps, harbourBook, hazeGl, hcc, heatHaze, hitEffects, inFlight,
    legacyStep, magic, maps, minuteNow, modes, navalCrew, navalFlames, noticeBook, noticeTownHere, ohFrame, peersNear,
    player, playerTicker, pump, pumpDeepWatersLoot, queue, reachBlight, renderer, restridePending, restrideTerrain, sky, snowfall,
    spendRestrides, state, streetPeople, strideFor, terrainGen, walkMode, windfall, wod, wodCarry, wodOpened,
    wodSlots, yards,
  } = shared;
  function frameStreamPhase(now, dt) {

    meterFor(renderer.gl)?.markCpu('stream');
    spendRestrides();
    const frameDwTerrainPass = () => {
    if (deepWaters) {
      const _dwPass = !!(shared.building || queue.length || inFlight.size);
      if (_dwPass !== shared._dwTerrainPass) { shared._dwTerrainPass = _dwPass; if (_dwPass) dwTerrainUpdateBegan(); else dwTerrainUpdateEnded(); }
      if (deepWaters.pump() && dwDecor) dwDecor.refreshPlayerArea();
      pumpDeepWaterRuntime(performance.now() / 1000, dwPlaying());
      if (dwDecor) { dwDecor.process(); deepWaters.flushPromoteTiming(); }
      if (dwFish) {
        shared._dwFishInside = false;
        const f = dwFishFrame(dt);
        dwFish.pump(f);
        if (dwLoot) pumpDeepWatersLoot(f, dt);
      }
      // ohFrame runs last in this pass, after every deep-water update.
      if (shared.oceanHoles) ohFrame(dt);
    }
    };
    frameDwTerrainPass();
    const wasMapPixel = { x: state.current.x, y: state.current.y };
    const r = state.update(cam.pos);
    const frameOriginShift = () => {
    if (r.offset) {
      // OffsetPlayerController adjusts the fall start first, or a mid-air recenter bills the whole shift as a fall.
      adjustFallStart(player, r.offset[1]);
      cam.pos[0] += r.offset[0]; cam.pos[1] += r.offset[1]; cam.pos[2] += r.offset[2];
      player.offsetOrigin(r.offset);
      sky.offsetOrigin(r.offset);
      renderer.shadowOriginShift?.(r.offset);
      // The next replay reads flats at p._t and a townsman's place, so both follow the origin that frame.
      for (const p of built.values()) {
        if (p._t) state.pixelTranslation(p.px, p.py, p._t);
        if (p.personBatches) for (const b of p.personBatches.values()) { const o = b.origin; if (o) { o[0] += r.offset[0]; o[1] += r.offset[1]; o[2] += r.offset[2]; } }
      }
      // Everything else holding a world position must follow the origin too, or it strands 819.2 units behind.
      shared.doorGeneration += 1;
      cityGuards.offsetAll(r.offset);
      exteriorFoes.offsetAll(r.offset); reachBlight.offset(r.offset); raidOffsetAll(r.offset);
      shared.labGrassField?.shiftOrigin(r.offset);
      offsetTactics(r.offset);
      offsetTechniques(r.offset);
      offsetAbilities(r.offset, playerEntity);
      hazeGl?.offsetOrigin(r.offset);
      heatHaze.offsetOrigin(r.offset);
      atmosphere.offsetOrigin(r.offset);
      windfall.offsetOrigin(r.offset);
      snowfall.offsetOrigin(r.offset);
      droppedLoot.offsetAll(r.offset);
      dwFish?.offsetAll(r.offset);
      droppedTorches.offsetAll(r.offset);
      shared._livingHideoutsHost?.offsetAll(r.offset);
      camps.offsetAll(r.offset);
      hcc.offsetAll(r.offset);
      if (csaRuntime) csaCall(() => csaRuntime.OnPositionUpdate(r.offset)); else csa.offsetAll(r.offset);
      csaPeers.rebase(r.offset);
      // The harbor berths and the sea's lists shift before the sea and the quays read them.
      harbourBook.offsetAll(r.offset);
      shared.naval?.offsetAll(r.offset); navalFlames.offsetAll(r.offset);
      shared.quays?.offsetAll();
      // The boats' buckets are synced to the shifted spots before any motor step meets them.
      csaSyncColliders(); yards?.rebase();
      hitEffects.offsetAll(r.offset);
      for (const q of [shared._wodArrival.origin, shared._wodArrival.loadAt]) if (q) { q[0] += r.offset[0]; q[1] += r.offset[1]; q[2] += r.offset[2]; }
      offsetArrows(arrows, r.offset);
      magic.offsetAll(r.offset);
      shared.gustPhase = gustPhaseAfterShift(shared.gustPhase, r.offset, shared.gustWind);
      footsteps.rebase();
      betterAmbience.rebase();
      shared.remotePlayers?.rebaseFootsteps?.();
      shared.remotePlayers?.rebaseSounds?.(r.offset);
      shared.gatherHost?.rebase(r.offset);
      _dwSwimSound.rebase(r.offset);
      if (shared._partyRestVoteOrigin) { shared._partyRestVoteOrigin[0] += r.offset[0]; shared._partyRestVoteOrigin[1] += r.offset[1]; shared._partyRestVoteOrigin[2] += r.offset[2]; }
      mwViewRebase(r.offset);
      shared.farmingMode?.rebase(r.offset);
      shared.travelView?.rebase(r.offset);
      if (shared._lastPlayerPos) { shared._lastPlayerPos[0] += r.offset[0]; shared._lastPlayerPos[1] += r.offset[1]; shared._lastPlayerPos[2] += r.offset[2]; }
      if (_dwLootVel.last) for (let i = 0; i < 3; i++) _dwLootVel.last[i] += r.offset[i];
      if (shared.remotePlayers) for (const b of shared.remotePlayers.batches()) { b.origin[0] += r.offset[0]; b.origin[1] += r.offset[1]; b.origin[2] += r.offset[2]; }
      shared.peerRiders?.offsetAll(r.offset);
      shared.peerWalkers?.offsetAll(r.offset);
      if (shared._onlineLast) { shared._onlineLast[0] += r.offset[0]; shared._onlineLast[1] += r.offset[1]; shared._onlineLast[2] += r.offset[2]; }
      if (shared.peerBodies) shared.peerBodies.offsetAll(r.offset);
      shared.familyStreet?.offsetAll(r.offset);
      folkStreet.offsetAll(r.offset);
      streetPeople.offsetAll(r.offset);
      shared.livingRoads?.offsetBodies(r.offset);
      navalCrew.offsetBodies(r.offset); shared.siegeNpcs?.offsetBodies(r.offset);
    }
    };
    frameOriginShift();
    const framePixelChanged = () => {
    if (r.pixelChanged) {
      // A permanent scene (rented room, bought house, ship) keeps its loot across the cache clear.
      // DFU skips the clear when either end of the move is the ship's own pixel.
      const ship = shipCoords(playerEntity);
      const toOrFromShip = !!ship && ((r.current.x === ship.x && r.current.y === ship.y)
        || (wasMapPixel.x === ship.x && wasMapPixel.y === ship.y));
      if (!toOrFromShip && playerEntity.sceneCache) {
        clearSceneCache(playerEntity.sceneCache, { start: false });
      }
      queue.push(...r.load);
      announceNearbySpawns(r.current.x, r.current.y, walkMode ? player.pos : cam.pos);
      if (dwDecor) dwDecor.onMapPixelChanged(r.current);
      shared.ohAbyss?.onMapPixelChanged();
      if (wod) { const region = maps.getRegionIndexAt(r.current.x, r.current.y); wodOpened.then((ok) => { if (ok) wod.noteRegion(region); }); }
      if (wod) for (const k of wodSlots.step(r.current.x, r.current.y, state.terrainDistance, StreamingWorldState.onMap).recycled) wodCarry.delete(k);
      for (const u of r.unload) {
        destroyPixel(u.px, u.py);
        state.release(u.px, u.py);
        shared._wodArrival.keys.delete(`${u.px},${u.py}`);
      }
      // Promotions to full-resolution terrain are queued and spent on a per-frame budget; demotions stay inline.
      for (const p of built.values()) {
        const want = strideFor(p.px, p.py);
        if (want === p._stride) continue;
        if (want === 1) restridePending.set(`${p.px},${p.py}`, p);
        else { restridePending.delete(`${p.px},${p.py}`); restrideTerrain(p, want); }
      }
      if (terrainGen.threaded) spendRestrides();
      console.log(`stream: entered ${r.current.x},${r.current.y} (load ${r.load.length}, unload ${r.unload.length})`);
      // The chunk-load encounter roll adds to runEncounterTick's timer, with the same town gate, and only outdoors.
      if ((modes?.mode ?? 'exterior') === 'exterior' && !playerEntity.isResting && !shared.travelOptions?.isTravelActive && getPref('wildernessCamps') !== false && amGroupRollOwner(shared.online?.id ?? null, player.feetAt(), peersNear())) {
        const chunkCampHits = rollCampEncountersOnChunkLoad({
          inside: false, inLocationRect: _inAnyLocationRect(walkMode ? player.pos : cam.pos),
          climateIndex: maps.getClimateIndex(r.current.x, r.current.y),
          playerLevel: wildEncounterLevel(playerEntity, { night: isNight(minuteNow()) }),
          preventEnemySpawns: playerEntity.preventEnemySpawns || _deepSuppressesSpawns() || !!(walkMode && shared.playerSpawned && player.isPlayerSwimming),
          gameMinutes: Math.floor(playerTicker.classicMinutes),
          skyMinutes: Math.floor(skyMinutes()),
        }, Math.random, { fovDegrees: fieldOfView() * 180 / Math.PI });
        if (chunkCampHits) {
          // A group is placed whole or none, never as a one-enemy remnant, so it is skipped when the cap is full.
          let room = exteriorFoes.encounterRoom?.() ?? Infinity;
          for (const h of chunkCampHits) {
            const size = campMembers(h.mobileTypes, h.kind).length;
            if (size > room) continue;
            room -= size;
            _standCampEncounter(h, player.feetAt());
          }
        }
      }
    }
    };
    framePixelChanged();
  }
  function frameHostsPhase(now, dt) {
    meterFor(renderer.gl)?.markCpu('hosts');
    try { shared.bountyHost?.tick(dt); } catch (e) { console.warn('[bounty] tick', e); }
    try { legacyStep(dt); } catch (e) { console.warn('[legacy] tick', e); }
    try { shared.gatherHost?.tick(dt); } catch (e) { console.warn('[prof] tick', e); }
    const stampAt = performance.now();
    if (noticeBook && (!shared._noticeTown || stampAt - shared._noticeTown.at >= 1000)) { const town = noticeTownHere(); shared._noticeTown = { mapId: town ? town.mapId : null, at: stampAt }; }
    shared._farmSyncT -= dt;
    if (shared._farmSyncT <= 0) { shared._farmSyncT = 0.5; try { shared.bountyFarms?.sync(shared.bountyHost?.farmsWanted() ?? []); } catch (e) { console.warn('[bounty] farms', e); } }
    if (state.failed.size) queue.push(...state.retryDue(performance.now()));
    pump();
  }
  return { frameHostsPhase, frameStreamPhase };
}
