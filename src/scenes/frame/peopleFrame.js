import { clearDoorways, spaceAcross, spacingSkips } from '../../characters/foeSpacing.js';
import { foeFrameDt } from '../../characters/enemyMotor.js';
import { folkActor } from '../../characters/folkBodies.js';
import { getBazaarGothwayHost } from '../bazaarBetwixtRoom.js';
import { isInvisible } from '../../magic/effects.js';
import { isNight } from '../../world/worldClock.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { markFoeReach } from '../../characters/foeReach.js';
import { meterFor } from '../../render/perfMeter.js';
import { mobileBillboardSize } from '../../world/rmbFlats.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { raidFrame as raidingPartiesFrame } from '../../worldEvents/raidingParties.js';
import { residentWalkerActor } from '../../characters/rosterBodies.js';
import { UP_Y } from '../../world/mat4.js';
import { inViewOf } from '../../characters/fishers/fishersHost.js';

/** @param {any} shared */
export function createPeopleFrame(shared) {
  const {
    _deckBodies, _deepSuppressesSpawns, _foeSenses, _fr, _livePersons, _mode, _questBoxHoldsFoes, _tactDoorSpots,
    _townWatchFrame, bandFrame, billboardOutside, built, cam, camps, cannonSmoke, canvas, caravanStep, cityGuards,
    collider, cromwark, csa, csaDrawParticlesBlended, csaOn, cullOn, deepWaters, drawDeepWatersSurfaces,
    drawOceanHolesTransparent, droppedLoot, droppedTorches, dungeonFindFrame, landmarkFindFrame, landmarkMoods, dwFlagColumnFlats, exteriorFoes,
    folkStreet, foragingWait, gamePaused, handOverWalkedAway, hcc, hitEffects, LIVING_CARRIED_SLICE_MS,
    livingCarriedStep, livingHideoutsHostOf, livingMemoFresh, livingPatronsRegion, livingPatronsStep,
    livingPeerWatchStep, livingRoadsOf, livingTurnsFresh, livingWatchStep, livingWays, makeFamilyBodies, modes,
    navalCarry, navalCrew, navalCrewFrame, navalFlames, navalHud, navalLeash, navalRender, personTex,
    personTextureKey, player, playerAfloat, portalGates, portalHoldNow, portBatchesInto, portGlows, pushSeenShipFlats,
    renderer, riteHost, runEncounterTick, serpentRenderer, sifritFrame, sigilBroker, standingWatch, state, town,
    townTalk, tvSeaY, uploadRecordFrame, walkMode, weaponRig, wildFoesFrame, worldAddons,
  } = shared;
  function framePeoplePhase(now, dt) {
    const { tvf, mwv, proj, view, minute, castBatches, bbUp, camRight } = _fr;
    // The standing-still test uses the motor's own standing flag, not camera movement, which carries the head bob.
    // The fly camera keeps the position test, having no motor to ask.
    shared._playerStill = walkMode && shared.playerSpawned ? !!player.standing : (shared._lastPlayerPos &&
      Math.hypot(cam.pos[0] - shared._lastPlayerPos[0], cam.pos[2] - shared._lastPlayerPos[2]) < 0.001);
    shared._lastPlayerPos = [cam.pos[0], cam.pos[1], cam.pos[2]];
    const isDay = !isNight(minute);
    const livePersonBatches = [];
    meterFor(renderer.gl)?.markCpu('people');
    _livePersons.length = 0;
    shared.familyStreet?.begin();
    const _folkOn = folkStreet.frame();
    const framePopulation = () => {
    for (const p of built.values()) {
      if (!p.population) continue;
      const t = state.pixelTranslation(p.px, p.py);
      const local = town.local;
      local[0] = cam.pos[0] - t[0] - p.locOrigin[0];
      local[1] = cam.pos[1] - t[1];
      local[2] = cam.pos[2] - t[2] - p.locOrigin[2];
      town.gate(shared._playerStill, weaponRig.playerWeapon.sheathed, isInvisible(playerEntity), !!playerEntity.isInBeastForm);
      // The population freezes under the talk overlay, as DFU pauses the sim under UI windows.
      const live = p.population.update(townTalk.overlayActive ? 0 : dt, local, cam.yaw, local, isDay, town.stops);
      for (const { person, out } of live) {
        const batch = p.personBatches.get(person);
        batch.archive = person.archive;
        const pt = personTex.get(person.archive);
        const rkey = `${out.record}#${out.frame}`;
        if (!renderer.textures.has(personTextureKey(person.archive, out.record, out.frame))) uploadRecordFrame(person.archive, out.record, out.frame);
        const sz = mobileBillboardSize(pt, out.record);
        batch.record = rkey;
        const bs = batch.size, bo = batch.origin;
        if (bs && bo) {
          bs.w = out.flip ? -sz.w : sz.w; bs.h = sz.h;
          bo[0] = person.pos[0] + p.locOrigin[0] + t[0];
          bo[1] = person.pos[1] + t[1];
          bo[2] = person.pos[2] + p.locOrigin[2] + t[2];
        } else {
          batch.size = { w: out.flip ? -sz.w : sz.w, h: sz.h };
          batch.origin = [
            person.pos[0] + p.locOrigin[0] + t[0],
            person.pos[1] + t[1],
            person.pos[2] + p.locOrigin[2] + t[2],
          ];
        }
        const seat = town.seat(_livePersons.length);
        seat.person = person; seat.pos = batch.origin;
        _livePersons.push(seat);
        const kin = person.living?.res;
        if (kin?.look && (shared.familyStreet ??= makeFamilyBodies()).stand(kin, batch.origin, person.yaw, person.state === 'move')) continue;
        livePersonBatches.push(batch);
        if (_folkOn) { const a = person.living?.res ? residentWalkerActor(person, batch.origin) : folkActor(person, batch.origin, p.population.race); if (a) folkStreet.offer(a, batch); else batch.castOnly = false; }
        else batch.castOnly = false;
      }
    }
    };
    framePopulation();
    if (shared.garrisonPatrols) livePersonBatches.push(...shared.garrisonPatrols.frame(townTalk.overlayActive ? 0 : dt, (p) => { const t = state.pixelTranslation(p.px, p.py); return [cam.pos[0] - t[0] - p.locOrigin[0], cam.pos[1] - t[1], cam.pos[2] - t[2] - p.locOrigin[2]]; }));
    if (shared.fishers) {
      livePersonBatches.push(...shared.fishers.frame(townTalk.overlayActive ? 0 : dt, cam.pos, camRight, inViewOf(proj, view)));
      for (const s of shared.fishers.seats()) { const seat = town.seat(_livePersons.length); seat.person = s.person; seat.pos = s.pos; _livePersons.push(seat); }
    }
    if (shared.familyStreet) { shared.familyStreet.end(townTalk.overlayActive ? 0 : dt, cam.pos); livePersonBatches.push(...shared.familyStreet.batches()); }
    folkStreet.draw(canvas, proj, view, mwv.eye, townTalk.overlayActive ? 0 : dt);
    livingWays.frame(); livingMemoFresh();
    livingTurnsFresh();
    if (livingWorldOn() && _mode() === 'exterior') {
      livingRoadsOf().frame(townTalk.overlayActive ? 0 : dt, cam.pos, { overworld: tvf ? { grow: tvf.grow, blend: tvf.blend } : null });
      livePersonBatches.push(...shared.livingRoads.batches());
      shared.livingRoads.drawBodies(canvas, proj, view, mwv.eye, townTalk.overlayActive ? 0 : dt);
    } else if (shared.livingRoads) shared.livingRoads.clear();
    caravanStep(dt);
    if (livingWorldOn() && _mode() === 'exterior' && !tvf) { livingHideoutsHostOf().frame(dt); livePersonBatches.push(...livingHideoutsHostOf().batches()); }
    else shared._livingHideoutsHost?.clear();
    if (livingWorldOn() && _mode() === 'exterior') livingPatronsStep(Date.now() / 1000, livingPatronsRegion);
    if (livingWorldOn()) livingCarriedStep(LIVING_CARRIED_SLICE_MS);
    if (livingWorldOn()) { livingWatchStep(); livingPeerWatchStep(); }
    if (shared.livingIndoors?.size || shared.livingIndoors?.spots().length) shared.livingIndoors.clear();
    if (shared.livingRemains) { shared.livingRemains.clear(); shared.livingRemains = null; }
    if (shared.livingDivers) { shared.livingDivers.clear(); shared.livingDivers = null; }
    // Enemy pools keep running under a window (a rest, the inventory, a box); only the civilians freeze.
    const foeDt = _questBoxHoldsFoes() ? 0 : dt;
    livePersonBatches.push(...cityGuards.update(foeDt,
      walkMode && shared.playerSpawned ? player.pos : cam.pos, cam.pos, _foeSenses()));
    standingWatch.frame();
    if (_deepSuppressesSpawns()) playerEntity.preventEnemySpawns = true;
    dungeonFindFrame(performance.now());
    landmarkFindFrame(performance.now());   // WILD LANDS PART 4
    bandFrame(performance.now(), dt);
    handOverWalkedAway(performance.now());
    const _pf = walkMode && shared.playerSpawned ? player.pos : cam.pos;
    if (!townTalk.overlayActive) runEncounterTick(_pf);
    // Wild alerts about a fast traveler are set before the pools move.
    wildFoesFrame(foeDt);
    const framePools = () => {
    if ((modes?.mode ?? 'exterior') === 'exterior') {
      // Deck bodies are carried after the ships move and before the enemies move, then leashed after they move.
      if (_deckBodies.size) navalCarry();
      // Sifrit's mummies and bar run before the enemies move.
      sifritFrame(foeDt, _pf);
      exteriorFoes.update(foeDt, _pf, cam.pos, _foeSenses());
      if (_deckBodies.size) navalLeash();
      const _ownTact = (f) => spacingSkips(f) || f._ownFrom != null || _deckBodies.has(f);
      spaceAcross([cityGuards.guards, exteriorFoes.foes], collider, foeFrameDt(foeDt), _ownTact);
      if (cityGuards.guards.length || exteriorFoes.foes.length) clearDoorways([...cityGuards.guards, ...exteriorFoes.foes], _tactDoorSpots(_pf), collider, foeFrameDt(foeDt), _ownTact);
      navalCrewFrame(gamePaused() ? 0 : foeDt);
      livePersonBatches.push(...exteriorFoes.batches(), ...navalCrew.batches());
      // The watch answers after the pools move, and the raids tick after it, so a death counts the frame it falls.
      if (shared.playerSpawned) _townWatchFrame(foeDt);
      if (shared.playerSpawned) raidingPartiesFrame(gamePaused() ? 0 : foeDt);
      markFoeReach([...cityGuards.guards, ...exteriorFoes.foes], { aboard: playerAfloat() && !(walkMode && shared.playerSpawned && player.isPlayerSwimming), seaY: tvSeaY(), swimming: !!player.isPlayerSwimming, feet: _pf });
    }
    };
    framePools();
    droppedLoot.tickFlats(dt);
    livePersonBatches.push(...droppedLoot.batches());
    try { shared.eliteDungeonFight?.frame(); } catch (e) { console.warn('[elite dungeon] frame', e?.message ?? e); }
    // The splash clock is real dt, and a finished splash frees its batch inside tick().
    hitEffects.tick(dt);
    hitEffects.bleedPlayer(townTalk.overlayActive ? 0 : dt, walkMode && shared.playerSpawned ? player.pos : cam.pos, playerEntity);
    livePersonBatches.push(...hitEffects.batches());
    if (_mode() === 'exterior') { droppedTorches.tick(dt); livePersonBatches.push(...droppedTorches.batches()); camps.tick(dt); livePersonBatches.push(...camps.batches()); if (landmarkMoods) { landmarkMoods.tick(dt); livePersonBatches.push(...landmarkMoods.batches()); } livePersonBatches.push(...navalFlames.batches()); }
    portalGates.tick(_mode() === 'exterior' && walkMode && shared.playerSpawned ? player.feetAt() : null, { hold: portalHoldNow });
    if (_mode() === 'exterior') livePersonBatches.push(...portalGates.batches());
    if (sigilBroker && _mode() === 'exterior') livePersonBatches.push(...sigilBroker.batches());
    if (_mode() === 'exterior') livePersonBatches.push(...cromwark.batches(), ...(getBazaarGothwayHost(shared)?.batches() ?? []));
    if (shared.lefay && _mode() === 'exterior') livePersonBatches.push(...shared.lefay.batches());
    if (shared.merchantYards && _mode() === 'exterior') livePersonBatches.push(...shared.merchantYards.batches());
    portBatchesInto(livePersonBatches);
    if (shared.wardenShows && _mode() === 'exterior') livePersonBatches.push(...shared.wardenShows.batches());
    if (riteHost && _mode() === 'exterior') { riteHost.tick(dt); livePersonBatches.push(...riteHost.batches()); }
    if (hcc.enabled && _mode() === 'exterior') livePersonBatches.push(...hcc.batches());
    if (_mode() === 'exterior') worldAddons.run('exteriorPeople', livePersonBatches, canvas, _fr, dt);
    if (csaOn() && _mode() === 'exterior') pushSeenShipFlats(csa.batches(), livePersonBatches);
    foragingWait.tick();
    if (cullOn && livePersonBatches.length) {
      let keep = 0;
      for (let i = 0; i < livePersonBatches.length; i++) {
        const b = livePersonBatches[i];
        if (!billboardOutside(b)) livePersonBatches[keep++] = b;
        else if (renderer.shadowReachBatch(b)) castBatches.push(b);
      }
      livePersonBatches.length = keep;
    }
    navalCrew.drawBodies(canvas, proj, view, mwv.eye, foeDt);
    cityGuards.drawBodies(canvas, proj, view, mwv.eye, foeDt);
    exteriorFoes.drawBodies(canvas, proj, view, mwv.eye, foeDt);
    if (deepWaters && livePersonBatches.length) dwFlagColumnFlats(livePersonBatches);
    // Blended flats write no depth, so they are held and drawn by drawHeld after the grass.
    renderer.holdBlended(livePersonBatches);
    if (livePersonBatches.length) renderer.drawBillboards(livePersonBatches, camRight, bbUp);
    // The decal pass writes no depth, so a billboard drawn after a mount would cover it even when behind it.
    shared.poiHost?.drawMounts(renderer);
    if (castBatches.length) renderer.recordShadowBillboards(castBatches, camRight, UP_Y);
    if (deepWaters) drawDeepWatersSurfaces(now);
    if (shared.oceanHoles) drawOceanHolesTransparent();
    csaDrawParticlesBlended();
    if (shared.naval?.enabled) navalRender.draw(shared.naval.drawFrame());
    if (shared._serpentDraw) { try { serpentRenderer()?.drawSea(shared._serpentDraw); } catch (e) { console.warn('[serpent] marks', e?.message ?? e); } }
    portGlows();
    if (_mode() === 'exterior') getBazaarGothwayHost(shared)?.drawTear(proj, view, mwv.eye, now);
    cannonSmoke();
    navalHud(dt);
    _fr.foeDt = foeDt;
    _fr.castBatches = null;
  }
  return { framePeoplePhase };
}
