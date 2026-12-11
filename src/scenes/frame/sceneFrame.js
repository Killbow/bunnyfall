import { aabbOutside } from '../../render/frustum.js';
import { adoptLight } from '../../render/lightId.js';
import { advanceRotor, MILL_SOUND, millSoundPosition, mountRotor, ROTOR_HUB } from '../../world/windmills.js';
import { audio } from '../../audio/audio.js';
import { capFadeColors, fillLanternPool, nearestLights } from '../../world/cityLights.js';
import { runeLightsInto } from '../../world/city/cityStreetBuild.js';
import { crowdFrame } from '../../world/city/crowdPlan.js';
import { CROMWARK_ON } from '../../world/wild/cromwark.js';
import { clearCrimeOnLocationExit } from '../../justice/court.js';
import { discoverBuilding } from '../../maps/discovery.js';
import { drawableBlows } from '../../ai/foeBlows.js';
import { sifritFxWatch } from '../../systems/sifrit/sifritFx.js';
import { prepareSifritCourtView } from '../sifritCourtView.js';   // SIFRIT: her court, rendered behind a crack before the world pass   // SIFRIT: her blows' pixel effects
import { farFlatVisibleAt } from '../../world/flatDistance.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { figureLook, personActor } from '../../characters/peopleBodies.js';
import { floraSwayOn } from '../../weather/windDrive.js';
import { getBazaarGothwayHost } from '../bazaarBetwixtRoom.js';
import { getBuildingVariant } from '../../world/worldDataVariants.js';
import { glassFov } from '../../ui/spyglassView.js';
import { holidayTextPrimesFor } from '../../world/holidays.js';
import { hubArrivalLine, hubAtMapId } from '../../world/regionHubs.js';
import { identity, multiply, UP_Y } from '../../world/mat4.js';
import { inEtherLaw } from '../../world/ethericSea.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { MAP_HEIGHT, MAP_WIDTH } from '../../formats/woodsFile.js';
import { meterFor } from '../../render/perfMeter.js';
import { mwViewDrawBody, mwViewDrawWagon, mwViewHorseRig } from '../../player/mwView.js';
import { offerDecorFigures } from '../../homes/decorRoom.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { playerTorchLight } from '../../player/playerTorch.js';
import { realWindowsMode } from '../../render/realWindows.js';
import { RING_HAZE_HOLD } from '../../render/farRing.js';
import { horizonHeight, horizonGen } from '../../world/erosionField.js';
import { riverNet } from '../../world/riverField.js';
import { rrEnabled } from '../../mods/rrInstall.js';
import { rrMasterArmorerDiscovery } from '../../mods/rrQuestLine.js';
import { seatArrivalLine } from '../../net/townSeatLaw.js';
import { SKY_CLEAR, WORLD_FRAME } from '../../render/renderer.js';
import { spherePlanes } from '../../render/bounds.js';
import { sunDirection } from '../../world/worldClock.js';
import { tacticsNow } from '../../ai/tactics.js';
import { frame as warmAshesFrame } from '../../systems/naval/warmAshesShips.js';
import { waterUniforms } from '../../render/waterSurface.js';
import { wildZoneKind } from '../../world/wildZone.js';
import { withPlayerLights } from '../../magic/magicCandle.js';
import { timeScale as worldTimeScale } from '../../world/timeScale.js';
import { worldViewportRect } from '../../ui/hudLarge.js';
import { yardLampRows } from '../../homes/homeYards.js';

/** @param {any} shared */
export function createSceneFrame(shared) {
  const {
    _camRight, _canvasSize, _csaFill, _fr, _holidayText, _lightT, _mode, _musicInLocationRect, _musicLocationType, _pixelOrder,
    _planes, _pv, _ringOrigin, _sceneLights, _tvDngModel, _waterRows, _wodFill, _wodLitCount, _wodSelect,
    _wodSetLights, _yardRows, ambience, arenaBouts, beginDeepWatersFrame, billboardOutside, bloodMarks, built, cam,
    camps, canvas, CITY_LIGHT_COLOR_F32, climbFeel, crewAshoreTick, cromwark, csa, csaDrawParticlesOpaque,
    csaDrawWaves, csaOn, csaPoolFrame, cullOn, deepWaters, drawDeepWatersDecorations, drawDeepWatersFish,
    drawDeepWatersFloors, drawDeepWatersLoot, drawOceanHolesOpaque, drawPeerBodies, drawReachFires, drawTvDungeonModels,
    droppedTorches, dropTvDungeonModels, dwClipLast, dwDecor, dwFish, dwLoot, dwRender, ecoDraw, etherSea, exteriorFoes, farRing, landmarkFar, landmarkMoods,
    festivalStage, gamePaused, gatePool, harbourBook, hcc, jungle, ketch, landform, rockPaint, lightsOnAt, magic, maps, modes,
    npcMarks, offerCrews, offerStreetPerson, onlineHomes, onlineOn, params, peerGrow, peerTorchLights, player, portBodies,
    portFrame, portLightsInto, presenceFrame, reachBlight, reachEvents, regionHubs, renderer, revealMemberGuildHalls, revenantAshoreTick,
    riteHost, riverWater, waterfalls, sdHost, seaGroundArchive, seatBook, seatEdicts, seatHere, serpentRenderer, sigilBroker, sky, snowCover,
    snowfall, snowOutside, spyglass, standingHorses, standingHorsesFrame, starfall, state, stillAt, stirRipples,
    streetLook, streetMarkCtx, streetPeople, syncTopics, tamrielLand, topicTree, townEcon, townTalk, trees, tvSeaY,
    walkMode, warmGateVeil, waterOn, wod, worldAddons, worldLightAnimator, yardCull, yardFigureCtx, yards,
  } = shared;
  const _plIn = [];
  const pushAll = (list) => { if (list) for (const l of list) _plIn.push(l); };
  function gatherPlayerLights(farming) {
    _plIn.length = 0;
    pushAll(magic?.spellLights?.());
    _plIn.push(shared._dwFogP?.under ? null : playerTorchLight(playerEntity, player.feetAt(), cam.yaw));
    if (shared.naval?.enabled) pushAll(shared.naval.lights());
    pushAll(peerTorchLights());
    pushAll(gatePool?.lights());
    pushAll(riteHost?.lights());
    pushAll(starfall?.lights());
    pushAll(camps.lights());
    pushAll(landmarkMoods?.lights());
    pushAll(droppedTorches.lights());
    if (farming) pushAll(shared.farmingMode?.lights());
    return _plIn;
  }
  const _allBatches = [];
  const _castBatches = [];
  const _groundQueue = [];
  const _millM = new Float32Array(16);
  function framePoolsPhase(now, dt) {
    const { minute } = _fr;

    meterFor(renderer.gl)?.markCpu('pools');
    // The gate is placed for this frame before the lights (its fire lights the ground) and the world pass.
    try { if (gatePool?.frame(dt)) warmGateVeil(); } catch (e) { console.warn('[gate] pool', e?.message ?? e); }
    if (gatePool || sdHost) presenceFrame();
    try { sigilBroker?.frame(dt); } catch (e) { console.warn('[broker] pool', e?.message ?? e); }
    try { riteHost?.frame(); } catch (e) { console.warn('[rite] host', e?.message ?? e); }
    const inReach = CROMWARK_ON && wildZoneKind() === 'wroth';
    reachBlight.frame(dt, shared.playerSpawned ? player.feetAt() : null, inReach,
      !params.has('nofoes') && !shared._loading && !shared._teleporting && _mode() === 'exterior' && !gamePaused() && playerEntity.health > 0);
    reachEvents.frame();
    // Stars, deck camps, shipyards, and Hearth Offerings are posed before the lights, which read their lamps.
    if (_mode() === 'exterior') starfall?.frame();
    if (_mode() === 'exterior') worldAddons.run('exteriorSim', now, dt);
    try { if (_mode() === 'exterior' && !shared._loading) harbourBook.step(now / 1000); } catch (e) { console.warn('[harbours] book', e?.message ?? e); }
    if (_mode() === 'exterior') camps.ride(dt);
    try { shared.quays?.frame(); } catch (e) { console.warn('[quays] pool', e?.message ?? e); }
    try { shared.lefay?.frame(); } catch (e) { console.warn('[lefay] monument', e?.message ?? e); }
    try { shared.poiEditor?.frame(); shared.poiHost?.frame(); } catch (e) { console.warn('[poi] host', e?.message ?? e); }
    try { shared.merchantYards?.frame(); } catch (e) { console.warn('[yards] the yards', e?.message ?? e); }
    portFrame();
    crowdFrame(built.values(), minute);   // GRAND CITIES: the market crowd by the hour
    shared.witches?.frame();
    meterFor(renderer.gl)?.markCpu('lamps');
    const wodLit = wod ? _wodLitCount() : 0;
    const csaLit = csaOn() ? csa.lights(cam.pos) : [];
    if (lightsOnAt(minute)) for (const l of shared.quays?.lights() ?? []) csaLit.push(adoptLight({ x: l.x, y: l.y, z: l.z, range: l.range, color: CITY_LIGHT_COLOR_F32 }, l));
    shared.poiHost?.lights(csaLit);
    if (shared.portHost && lightsOnAt(minute)) portLightsInto(csaLit);
    try { getBazaarGothwayHost(shared)?.poolsFrame(now, csaLit); } catch (e) { console.warn('[bazaar] pool', e?.message ?? e); }
    const frameLanterns = () => {
    if (lightsOnAt(minute)) {
      worldLightAnimator.tick(dt);
      if (yards) yardLampRows(yards.lamps(), _yardRows, worldLightAnimator.ranges, CITY_LIGHT_COLOR_F32, csaLit);
      runeLightsInto(built.values(), (p) => state.pixelTranslation(p.px, p.py, _lightT), csaLit);   // GRAND CITIES: rune lanterns, blue
      // A lantern's flicker slot comes from its pixel and its place in that pixel's list, not the pool index.
      const _pool = fillLanternPool(built.values(), (p) => state.pixelTranslation(p.px, p.py, _lightT), _sceneLights, shared._litRanges, worldLightAnimator.ranges, festivalStage ? festivalStage.lanterns : null);
      const n = _pool.n;
      shared._litRanges = _pool.ranges;
      const wodSel = wodLit || csaLit.length ? _wodSelect(n, _csaFill(wodLit ? _wodFill(n) : n, csaLit)) : null;
      const _lanterns = wodSel ? null : nearestLights(_sceneLights, cam.pos, renderer.maxPointLights + (renderer.lightingLane ? 1 : 0), shared._litRanges, null, 0, n);
      meterFor(renderer.gl)?.markCpu('lightset');
      const lit = withPlayerLights(wodSel ? wodSel.data : _lanterns, ...gatherPlayerLights(true));
      if (wodSel) _wodSetLights(lit, wodSel);
      else renderer.setPointLights(lit, CITY_LIGHT_COLOR_F32, renderer.lightingLane ? capFadeColors(lit, lit.length / 4 - _lanterns.length / 4, cam.pos, renderer.maxPointLights, CITY_LIGHT_COLOR_F32) : null);
    } else {
      const wodSel = wodLit || csaLit.length ? _wodSelect(0, _csaFill(wodLit ? _wodFill(0) : 0, csaLit)) : null;
      const lit = withPlayerLights(wodSel ? wodSel.data : new Float32Array(0), ...gatherPlayerLights(false));
      if (wodSel) _wodSetLights(lit, wodSel);
      else renderer.setPointLights(lit, CITY_LIGHT_COLOR_F32);
    }
    };
    frameLanterns();
    meterFor(renderer.gl)?.markCpu('sails');
    csaPoolFrame(dt);
    meterFor(renderer.gl)?.markCpu('boats');
    warmAshesFrame(gamePaused() ? 0 : dt * worldTimeScale());
    crewAshoreTick();
    revenantAshoreTick();
    // The sky color is the exterior frame's; the interior and dungeon frames clear black in worldModes.
    renderer.setClearColor(SKY_CLEAR);
    renderer.setFlashLight(sky.lightningLight() ?? shared.boltFrame.flash ?? starfall?.flash() ?? null);
    renderer.setWorldViewport(worldViewportRect(_canvasSize().w, _canvasSize().h));
  }
  function frameOpenPhase(now, dt) {
    const { tvf, mwv, proj, tvFace, view, minute } = _fr;
    meterFor(renderer.gl)?.markCpu('begin');
    try { prepareSifritCourtView(renderer, proj, view, mwv.eye); } catch (e) { console.warn('[sifrit court view]', /** @type {any} */ (e)?.message ?? e); }
    renderer.beginFrame(proj, view, sunDirection(minute), WORLD_FRAME);
    meterFor(renderer.gl)?.markCpu('bodies');
    if (deepWaters) { shared._dwNowMs = now; beginDeepWatersFrame(minute); }
    renderer.beginCharacterSpriteBatch?.();
    const frameBodies = () => {
    try {
      renderer.setCloudShadow(sky?.cloudShadow ?? null);
      mwViewDrawBody(canvas, { proj, view, eye: mwv.eye, feet: player.bodyFeetAt(), yaw: player.bodyYawFor(cam.yaw), viewYaw: cam.yaw, face: tvFace ?? shared.farmingMode?.face });
      drawPeerBodies(proj, view, mwv.eye, tvf ? tvFace : null);
      hcc.draw3d(canvas, { eye: mwv.eye, proj, view, up: tvFace?.up ?? null });
      if (shared.livingRoads && livingWorldOn() && _mode() === 'exterior') shared.livingRoads.drawTeams3d(canvas, { eye: mwv.eye, proj, view, up: tvFace?.up ?? null });
    } finally { renderer.flushCharacterSpriteBatch?.(); }
    };
    frameBodies();
    mwViewDrawWagon(renderer, null, yardCull);
    riteHost?.draw(renderer, null, mwv.eye);
    sigilBroker?.draw(renderer);
    cromwark.draw(renderer);
    shared.mines?.draw(renderer);
    getBazaarGothwayHost(shared)?.drawOpaque(now);
    starfall?.draw(renderer);
    worldAddons.run('exteriorDraw', renderer);
    gatePool?.draw(renderer);
    ketch?.drawSky(renderer);
    camps.draw(renderer, null, yardCull);
    hcc.draw(renderer, null, tvf ? { selfGrow: tvf.grow, grow: peerGrow } : undefined, yardCull);
    if (tvf) drawTvDungeonModels(shared.travelView?.eye ?? null, tvf.fullyUp, tvf.blend);
    else if (_tvDngModel.size) dropTvDungeonModels();
    if (shared.livingRoads && livingWorldOn() && _mode() === 'exterior') shared.livingRoads.drawTeams(renderer, yardCull);
    shared._livingHideoutsHost?.draw(renderer, null, yardCull);
    shared.bountyFarms?.draw(renderer);
    shared.quays?.draw(renderer);
    yards?.draw(renderer);
    shared.lefay?.draw(renderer);
    shared.merchantYards?.draw(renderer, yardCull);
    shared.poiHost?.draw(renderer, yardCull);
    shared.portHost?.draw(renderer, yardCull);
    if (_mode() === 'exterior') shared.wardenShows?.draw(renderer);
    if (csaOn()) csa.draw(renderer);
    shared._serpentDraw = null;
    if (shared.serpentHost && (modes?.mode ?? 'exterior') === 'exterior') { try { shared._serpentDraw = shared.serpentHost.drawFrame(); if (shared._serpentDraw) serpentRenderer()?.drawBody(shared._serpentDraw); } catch (e) { console.warn('[serpent] draw', e?.message ?? e); shared._serpentDraw = null; } }

    const windNow = sky.wind();
    renderer.setWindowRooms(realWindowsMode());
    // The planes are normalized because sphereInPlanes compares the dot against -r, which needs a unit normal.
    if (cullOn) spherePlanes(multiply(proj, view, _pv), _planes);
    _fr.windNow = windNow;
  }
  function frameBatchesPhase(now, dt) {
    const { worldAspect, tvf, mwv, proj, view, windNow } = _fr;
    meterFor(renderer.gl)?.markCpu('batches');
    const allBatches = _allBatches;
    allBatches.length = 0;
    if (_mode() === 'exterior') drawReachFires(allBatches);
    // Each culling gate asks the renderer whether what it rejected would cast into this frame's shadow maps, and
    // records it.
    const castBatches = _castBatches;
    castBatches.length = 0;
    const groundQueue = _groundQueue;
    groundQueue.length = 0;
    if (shared.remotePlayers) for (const b of shared.remotePlayers.batches()) {
      if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; }
      allBatches.push(b);
    }
    if (shared.peerRiders) for (const b of shared.peerRiders.batches()) { if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; } allBatches.push(b); }
    if (shared.peerWalkers) for (const b of shared.peerWalkers.batches()) { if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; } allBatches.push(b); }
    if (shared.bandSprites) for (const b of shared.bandSprites.batches()) { if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; } allBatches.push(b); }
    if (shared.siegeNpcs) for (const b of shared.siegeNpcs.batches()) allBatches.push(b);
    for (const b of arenaBouts.batches()) { if (cullOn && billboardOutside(b)) continue; allBatches.push(b); }
    if (yards) for (const b of yards.batches()) { if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; } allBatches.push(b); }
    if (shared.poiHost) for (const b of shared.poiHost.batches()) { if (cullOn && billboardOutside(b)) { if (renderer.shadowReachBatch(b)) castBatches.push(b); continue; } allBatches.push(b); }
    // Pixels are walked nearest first, so near meshes enter the depth buffer before the far ones behind them.
    const _peopleOn = streetPeople.frame();
    npcMarks.begin();
    standingHorses.begin(tvf ? null : mwViewHorseRig(), mwv.eye);
    _pixelOrder.length = 0;
    for (const p of built.values()) { p._dist2 = (p.px - state.current.x) ** 2 + (p.py - state.current.y) ** 2; _pixelOrder.push(p); }
    _pixelOrder.sort((a, b) => a._dist2 - b._dist2);
    const framePixelWalk = () => {
    for (const p of _pixelOrder) {
      const t = state.pixelTranslation(p.px, p.py, p._t || (p._t = [0, 0, 0]));
      let pixelMatrix = p._pixelMatrix;
      if (!pixelMatrix) pixelMatrix = p._pixelMatrix = identity();
      if (pixelMatrix[12] !== t[0] || pixelMatrix[13] !== t[1] || pixelMatrix[14] !== t[2]) {
        pixelMatrix[12] = t[0]; pixelMatrix[13] = t[1]; pixelMatrix[14] = t[2];
        p._worldGen = (p._worldGen | 0) + 1;
      }
      // The pixel gate skips only draws; simulation never gates, so rotors, hum, and flat clocks run behind the
      // camera.
      const pixelVisible = !cullOn || !(aabbOutside(_planes, p._box, t[0], t[1], t[2]) || jungle?.hides(p._box, t));
      p._visible = pixelVisible;
      const pixelCasts = !pixelVisible && renderer.shadowReach(p._box, t[0], t[1], t[2]);
      if (pixelVisible) {
        renderer.setCloudShadow(sky?.cloudShadow ?? null);
        // The ground is queued and drawn after every pixel's meshes, so ground fragments under a mesh fail the
        // depth test.
        groundQueue.push(p);
        if (p.staticBatch) renderer.drawMesh(p.staticBatch, pixelMatrix, null);
        for (const m of p.models) {
          if (m._batched) continue;
          const off = cullOn && aabbOutside(_planes, m._box, t[0], t[1], t[2]);
          if (off && !renderer.shadowReach(m._box, t[0], t[1], t[2])) continue;
          if (m._worldGen !== p._worldGen || !m._world) {
            m._world = multiply(pixelMatrix, m.local, m._world || new Float32Array(16));
            m._worldGen = p._worldGen | 0;
          }
          if (off) renderer.recordShadowMesh(m.gpu, m._world, m.texRemap ?? p.texRemap);
          else renderer.drawMesh(m.gpu, m._world, m.texRemap ?? p.texRemap);
        }
      } else if (pixelCasts) {
        if (!p.deepWaters?.hide) renderer.recordShadowTerrain(p.dwTerrain ?? p.terrain, pixelMatrix, snowCover.arrayOf(p.groundArchive), p.tilemapTex, 6.4);
        if (p.terraceTops) renderer.recordShadowTerrain(p.terraceTops, pixelMatrix, snowCover.arrayOf(p.groundArchive), p.tilemapTex, 6.4);
        if (p.staticBatch) renderer.recordShadowMesh(p.staticBatch, pixelMatrix, null);
        for (const m of p.models) {
          if (m._batched || !renderer.shadowReach(m._box, t[0], t[1], t[2])) continue;
          if (m._worldGen !== p._worldGen || !m._world) {
            m._world = multiply(pixelMatrix, m.local, m._world || new Float32Array(16));
            m._worldGen = p._worldGen | 0;
          }
          renderer.recordShadowMesh(m.gpu, m._world, m.texRemap ?? p.texRemap);
        }
      }
      if (shared.millParts && windNow) {
        for (const w of p.windmills) {
          advanceRotor(w.state, dt, windNow);
          if (pixelVisible) renderer.drawMesh(shared.millParts.rotor, mountRotor(multiply(pixelMatrix, w.local, _millM), ROTOR_HUB, w.state.angle), p.texRemap);
          else if (pixelCasts) renderer.recordShadowMesh(shared.millParts.rotor, mountRotor(multiply(pixelMatrix, w.local, _millM), ROTOR_HUB, w.state.angle), p.texRemap);
        }
      }
      if (shared.millParts) {
        for (const w of p.windmills) {
          const at = millSoundPosition(multiply(pixelMatrix, w.local, _millM));
          if (!w.hum) w.hum = audio.loop3d(MILL_SOUND.clip, at, MILL_SOUND.volume, MILL_SOUND);
          else w.hum.move(at);
        }
      }
      p.flatAnims.tick(dt);
      // world/flatDistance.js rules the flats: the two nearest rings draw everything, the far rings only tall flats
      // such as trees, and animated flats.
      const ring = Math.max(Math.abs(p.px - state.current.x), Math.abs(p.py - state.current.y));
      if (pixelVisible || pixelCasts) for (const b of p.batches) {
        if (!farFlatVisibleAt(ring, b.farH ?? b.size?.h ?? 0, b.frame != null)) continue;
        const off = !pixelVisible || (cullOn && aabbOutside(_planes, b._box, t[0], t[1], t[2]));
        if (off && !renderer.shadowReach(b._box, t[0], t[1], t[2])) continue;
        b.origin = t;
        (off ? castBatches : allBatches).push(b);
      }
      if (p.npcs) for (const pn of p.npcs) {
        if (!pn.standBatch) continue;
        const look = _peopleOn && ring <= 1 ? streetLook(pn) : null;
        if (!look) { pn.standBatch.castOnly = false; continue; }
        const f = pn._mwFeet ??= [0, 0, 0];
        f[0] = pn.x + t[0]; f[1] = pn.y + t[1]; f[2] = pn.z + t[2];
        streetPeople.offer(personActor(pn, look, f, mwv.eye, dt), pn.standBatch);
        npcMarks.consider(pn, streetMarkCtx);
      }
      if (p.standFlats && ring <= 1) for (const sf of p.standFlats) {
        if (sf.kind === 'horse') {
          sf.feet[0] = sf.x + t[0]; sf.feet[1] = sf.y + t[1]; sf.feet[2] = sf.z + t[2];
          standingHorses.offer(sf, sf.feet, sf.yaw, sf.look, sf.batch, sf.seed);
          continue;
        }
        const look = _peopleOn ? figureLook(sf, yardFigureCtx) : null;
        if (!look) { sf.batch.castOnly = false; continue; }
        const f = sf._mwFeet ??= [0, 0, 0];
        f[0] = sf.x + t[0]; f[1] = sf.y + t[1]; f[2] = sf.z + t[2];
        streetPeople.offer(personActor(sf, look, f, mwv.eye, dt), sf.batch);
      }
      else if (p.standFlats) for (const sf of p.standFlats) if (sf.kind === 'person') sf.batch.castOnly = false;
    }
    };
    framePixelWalk();
    if (yards && _mode() === 'exterior') offerDecorFigures(yards.figures(), streetPeople, _peopleOn, yardFigureCtx, mwv.eye, townTalk.overlayActive ? 0 : dt);
    portBodies(mwv.eye, dt);
    offerCrews(mwv.eye, townTalk.overlayActive ? 0 : dt, _peopleOn);
    if (shared.merchantYards && _mode() === 'exterior') shared.merchantYards.offerBodies(offerStreetPerson, mwv.eye, townTalk.overlayActive ? 0 : dt);
    streetPeople.draw(canvas, proj, view, mwv.eye, townTalk.overlayActive ? 0 : dt);
    standingHorsesFrame(canvas, proj, view, mwv.eye, dt);
    shared.siegeNpcs?.drawBodies(canvas, proj, view, mwv.eye, dt);
    // Snow draws before the ground under it, so ground fragments beneath the snow fail the depth test.
    renderer.setCloudShadow(sky?.cloudShadow ?? null);
    if (!tvf) snowfall.draw(cullOn ? snowOutside : null);
    renderer.setCloudShadow(sky?.cloudShadow ?? null);
    if (deepWaters) groundQueue.sort(dwClipLast);
    for (const p of groundQueue) {
      if (p.deepWaters?.hide) continue;
      const pixelMatrix = p._pixelMatrix;
      renderer.drawTerrain(p.dwTerrain ?? p.terrain, pixelMatrix,
        snowCover.arrayOf(p.groundArchive), p.tilemapTex, 6.4, !!p._dwBytes, ecoDraw(p), snowCover.drawOf(p), p.rock ?? null, p.floor ?? null);
      // GRAND CITIES: a town's raised ground, in the same picture (world/city/terraceBuild.js)
      if (p.terraceTops) renderer.drawTerrain(p.terraceTops, pixelMatrix, snowCover.arrayOf(p.groundArchive), p.tilemapTex, 6.4, false, ecoDraw(p), snowCover.drawOf(p), p.rock ?? null, p.floor ?? null);
    }
    if (deepWaters) drawDeepWatersFloors(groundQueue);
    if (shared.oceanHoles) drawOceanHolesOpaque(groundQueue);
    if (dwDecor) drawDeepWatersDecorations(groundQueue);
    if (dwFish) drawDeepWatersFish();
    if (dwLoot) drawDeepWatersLoot();
    if (!tvf) csaDrawWaves();
    csaDrawParticlesOpaque();
    const _bbYaw = tvf ? tvf.yaw : cam.yaw;
    _camRight[0] = Math.cos(_bbYaw); _camRight[1] = 0; _camRight[2] = -Math.sin(_bbYaw);
    const bbUp = tvf ? tvf.up : UP_Y;
    const camRight = _camRight;
    // The sky passes and the ring sit at the far plane with LEQUAL depth and the mask off, so they draw after the
    // ground.
    sky.draw(tvf ? tvf.yaw : cam.yaw, tvf ? tvf.pitch : (shared.farmingMode?.pitch ?? cam.pitch) + climbFeel.pitch(), glassFov(fieldOfView() + climbFeel.fovRad(), spyglass.lens), worldAspect, renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight]);
    _fr.allBatches = allBatches;
    _fr.castBatches = castBatches;
    _fr.bbUp = bbUp;
    _fr.camRight = camRight;
  }
  function frameRingPhase(now, dt) {
    const { worldAspect, view, fx, fogNow, fogColor, windNow } = _fr;
    meterFor(renderer.gl)?.markCpu('ring');
    const waterSkyNow = waterOn ? sky.waterSky() : null;
    const seaYNow = farRing ? tvSeaY() : 0;
    const frameRing = () => {
    if (farRing && fogNow.mode === 'linear') {
      if (farRing.needsRebuild(state.current.x, state.current.y, landform ? horizonGen() : 0, riverWater ? riverNet() : null)) {
        farRing.build({
          heightBytes: shared.woods.heightMapBuffer, mapWidth: MAP_WIDTH, mapHeight: MAP_HEIGHT,
          climateAt: (x, y) => maps.getClimateIndex(x, y),
          baseX: state.current.x, baseY: state.current.y,
          relief: !!landform, rock: !!rockPaint,   // WILD LANDS: the far ring wears the heights' stone
          horizonAt: landform ? horizonHeight : null, horizonGen: landform ? horizonGen() : 0,   // WILD LANDS: the baked land
          rivers: riverWater ? riverNet() : null,   // WILD LANDS: rivers, lakes and tall falls past the streamed land
          byteAt: tamrielLand || etherSea ? (x, y) => shared.woods.getHeightMapValue(x, y) : null,
          pastOwn: tamrielLand ? null : inEtherLaw,
          climatePast: tamrielLand ? (x, y) => maps.getClimateIndex(x, y)
            : etherSea ? (x, y) => maps.getClimateIndex(...(inEtherLaw(x, y) ? [x, y] : [Math.max(0, Math.min(MAP_WIDTH - 1, x)), Math.max(0, Math.min(MAP_HEIGHT - 1, y))])) : null,
        }, state.current.x, state.current.y, state.terrainDistance, built);
      } else {
        farRing.punchHole(state.current.x, state.current.y, state.terrainDistance, built);
      }
      farRing.draw(view, {
        origin: state.pixelTranslation(farRing.baseX, farRing.baseY, _ringOrigin),
        lightDir: renderer._lightDir, ambient: renderer._ambient,
        sunScale: renderer._sunScale * sky.farSunFactor(), sunColor: renderer._sunColor,
        moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonColor: renderer._moonColor,
        fogColor, fogStart: fogNow.start ?? 0, fogEnd: fogNow.end, exposure: renderer.exposure, adaptTex: renderer.adaptTexture, haze: renderer._haze, hazeEye: jungle?.eye,
        fovY: glassFov(fieldOfView() + climbFeel.fovRad(), spyglass.lens), aspect: worldAspect,
        skyZenith: waterSkyNow?.zenith, skyHorizon: waterSkyNow?.horizon, eye: renderer._camPos, worldProj: renderer._proj,
        seaTiles: waterSkyNow ? snowCover.arrayOf(seaGroundArchive()) : null, seaTint: shared._dwFrame && !shared._dwFrame.underwater ? shared._dwFrame.look.topColor : null,
      });
      if (waterSkyNow) renderer.setSeaHaze(RING_HAZE_HOLD, seaYNow);
    }
    };
    frameRing();
    if (landmarkFar && fogNow.mode === 'linear') landmarkFar.draw({ eye: renderer._camPos, fovY: glassFov(fieldOfView() + climbFeel.fovRad(), spyglass.lens), aspect: worldAspect, landView: state.terrainDistance, fog: fogNow });   // WILD LANDS PART 4
    if (deepWaters) dwRender.drawSkyFog();
    renderer.markForeignPass();
    // The water draws after every pixel's opaque ground and models and before the first flat.
    const frameWater = () => {
    if (waterOn) {
      stirRipples(dt, now);
      const wu = shared._waterU = waterUniforms({ seconds: now / 1000, wind: windNow, rain: fx.rain ?? (shared.precipMode === 'rain' || shared.precipMode === 'storm' ? fx.intensity : 0), sky: waterSkyNow });
      let n = 0;
      for (const p of built.values()) {
        if (!p._visible || !p.water || p.deepWaters?.hide) continue;
        const row = _waterRows[n++] ??= [null, null, null, null, null];
        row[0] = p.water; row[1] = p._pixelMatrix; row[2] = snowCover.arrayOf(p.groundArchive); row[3] = p.tilemapTex; row[4] = snowCover.drawOf(p);
      }
      renderer.drawWaterSurfaces(_waterRows, n, 6.4, wu);
      for (let i = 0; i < n; i++) _waterRows[i].fill(null);
      riverWater?.draw(built.values(), wu, (p) => renderer.tileArrays.get(p.waterArchive) ?? snowCover.arrayOf(p.groundArchive));   // WILD LANDS: rivers and lakes, in the summer set's water
      waterfalls?.draw(built.values(), now / 1000, cam.pos);   // WILD LANDS: waterfalls and their roar
    }
    };
    frameWater();
  }
  function frameFlatsPhase(now, dt) {
    const { wd, windClock, windfallLaw, allBatches, bbUp, camRight, proj, view } = _fr;
    meterFor(renderer.gl)?.markCpu('flats');
    yards?.drawDecals(renderer);
    shared.farmingMode?.draw(proj, view, camRight, bbUp);
    renderer.drawFoeTelegraphs?.(sifritFxWatch(drawableBlows(tacticsNow(), walkMode && shared.playerSpawned ? player.pos : cam.pos), renderer));
    renderer.drawFoeTelegraphs?.(exteriorFoes.cromwarkMarks());
    if (_mode() === 'exterior') renderer.drawFoeTelegraphs?.(reachBlight.marks());
    // Blood marks go down before the billboards, so a body standing in its own blood draws over it.
    bloodMarks.draw(camRight, UP_Y);
    // trees.frame gathers the near 3D trees of both doors for the billboard draw below.
    trees.frame(_pixelOrder, cam.pos, cullOn ? _planes : null);
    // setFlatWind stays directly before drawBillboards; nothing may sit between the two.
    renderer.setFlatWind(floraSwayOn() && wd.on ? [wd.windV[0], wd.windV[1], windClock, wd.gust] : null, floraSwayOn() && wd.on ? windfallLaw : null);
    renderer.drawBillboards(allBatches, camRight, bbUp);
    if (magic.batches().length) renderer.drawBillboards(magic.batches(), camRight, bbUp);
    magic.drawFx?.();
    // syncTopics runs first so _musicLoc is current for the location rect transitions below.
    syncTopics();
    const frameLocationRect = () => {
    {
      const _inRect = _musicInLocationRect();
      if (shared._wasInLocationRect && !_inRect) clearCrimeOnLocationExit(playerEntity);
      if (_inRect && !shared._wasInLocationRect) {
        shared.travelOptions?.onEnterLocationRect(shared._musicLoc ? { name: shared._musicLoc.name, mapId: shared._musicLoc.mapTableData?.mapId, locationType: shared._musicLoc.mapTableData?.locationType } : null);
        ambience.setCemeteryNearby(_musicLocationType() === LOCATION_TYPES.Graveyard);
        revealMemberGuildHalls({ witness: onlineOn });
        townEcon.witness(shared._musicLoc?.mapTableData?.mapId);
        if (onlineOn) {
          const mapId = shared._musicLoc?.mapTableData?.mapId;
          const arrive = () => {
            if (!stillAt(mapId)) return;
            const seat = seatHere(mapId);
            const hub = hubAtMapId(regionHubs, mapId);
            if (seat) { townTalk.say(seatArrivalLine(seat), 5); seatBook.witness(seat); }
            else if (hub) townTalk.say(hubArrivalLine(hub), 5);
            if (seat) seatEdicts.arrived(seat);
          };
          // The seat read is asynchronous, so the arrival is said once it answers, while the player is still there.
          if (seatBook) seatBook.read().then(arrive, arrive); else Promise.resolve().then(arrive);
        }
        onlineHomes?.ensure(shared._musicLoc?.mapTableData?.mapId);
        if (rrEnabled()) {
          const arm = rrMasterArmorerDiscovery(shared._musicLoc, getBuildingVariant);
          const armRec = arm ? (topicTree.listBuildings ?? []).find((b) => b.buildingKey === arm.buildingKey) : null;
          if (arm && armRec) discoverBuilding(`${shared._musicLoc.regionIndex}:${shared._musicLoc.name}`, armRec, arm.name);
        }
        if (holidayTextPrimesFor(_musicLocationType())) _holidayText.enterLocationRect(shared._musicLoc);
      } else if (!_inRect) {
        ambience.setCemeteryNearby(false);
      }
      shared._wasInLocationRect = _inRect;
    }
    };
    frameLocationRect();
    _fr.allBatches = null;
  }
  return { frameBatchesPhase, frameFlatsPhase, frameOpenPhase, framePoolsPhase, frameRingPhase };
}
