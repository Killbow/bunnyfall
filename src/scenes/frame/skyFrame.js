import { audio } from '../../audio/audio.js';
import { betterAmbience } from '../../audio/betterAmbience.js';
import { blendTerms, fallTerms, soundWeather } from '../../weather/weatherFront.js';
import { cromwarkDesolateAt } from '../../world/wild/cromwarkTowns.js';
import { centreFromFeet } from '../../characters/enemyAnchor.js';
import {
  currentCloudBase, currentMapSystems, currentWeatherIntensity, currentWeatherRaw, currentWindApproach,
  sampleWeatherField, setHeardWeather, tickWeather, weatherArrivalStamp, weatherCrossingStamp, weatherJumpStamp,
} from '../../weather/weatherSim.js';
import { dateFromClassicMinutes, dayOfYearFromMinutes, seasonValue } from '../../world/gameDate.js';
import { daylightFactor } from '../../world/deepWaterLook.js';
import {
  daylightScale, exteriorAmbient, INDIRECT_LIGHT_COLOR, INDIRECT_LIGHT_RANGE, indirectLightScale, isNight,
  setSunTilt, SUN_RIG_COLOR, sunScale, windowStyleForTime,
} from '../../world/worldClock.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { DREAD_FLASH_COLOR, DREAD_KEY_DIM, dreadCloudGlow, dreadLight } from '../../world/dreadSky.js';
import { ETHER_KEY_TINT, etherLight, inEther } from '../../world/ethericSea.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { fogFactor } from '../../world/weather.js';
import { getFloat } from '../../platform/settings.js';
import { glassFov } from '../../ui/spyglassView.js';
import { gustClock, windDrive } from '../../weather/windDrive.js';
import { holdNpcBodies } from '../../characters/npcBodies.js';
import { horizonFog, horizonProj, viewShare } from '../../travel/travelHorizon.js';
import { AIR_AO_STRENGTH } from '../../render/airPass.js';
import { iilSyncLane } from '../../render/improvedInteriorLighting.js';
import { outdoorLight, outdoorTrilight, sunTiltFor } from '../../render/outdoorLight.js';
import { isEnhanced } from '../../ui/uiSkin.js';
import { largeHudWorldAspect, worldViewportRect } from '../../ui/hudLarge.js';
import { lookAt } from '../../world/mat4.js';
import { meterFor } from '../../render/perfMeter.js';
import { mwViewFrame, mwViewHoldChanged, mwViewTogglePerspective } from '../../player/mwView.js';
import { nativeFromField } from '../../weather/weatherField.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { presetForExterior } from '../../audio/ambientEffects.js';
import { projectToScreen } from '../../player/tapRay.js';
import { riddenHorseLook } from '../../travel/horseCoats.js';
import { sdBrassLight } from '../../worldEvents/sdOmen.js';
import { SEASON } from '../../world/climateSwaps.js';
import { seaStormShown } from '../../systems/naval/seaVenturesHost.js';
import { SEATED_EYE_HEIGHT } from '../../player/seatPose.js';
import { setFlatLean } from '../../render/bounds.js';
import { skyMinutes, worldMinutes } from '../../world/worldTick.js';
import { sunbabyKey, sunbabyLight } from '../../world/sunbabySky.js';
import { THUNDER_SOURCE_M, thunderSourceAt } from '../../weather/distantStorms.js';
import { TRANSPORT_MODES } from '../../travel/transport.js';
import { windowEmissionRGB } from '../../render/windowEmission.js';
import { windSoundOn } from '../../weather/windAudio.js';
import { withMoonAmbient } from '../../render/enhancedSky.js';
import { timeScale as worldTimeScale } from '../../world/timeScale.js';

/** @param {any} shared */
export function createSkyFrame(shared) {
  const {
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
  } = shared;
  function frameViewPhase(now, dt) {
    const { fwd } = _fr;

    meterFor(renderer.gl)?.markCpu('view');
    const worldAspect = largeHudWorldAspect(_canvasSize().w, _canvasSize().h);
    spyglassStep(dt);
    // The wagon watch runs before hccTick, whose pool step poses a team the watch set down this frame.
    try { if (!shared._loading) shared.wagonWarden?.tick(); if (_mode() === 'exterior') shared.wardenShows?.frame(cam.pos); } catch (e) { console.warn('[warden] the watch', e?.message ?? e); }
    hccTick(dt, now);
    shared._driverSeat = walkMode && shared.playerSpawned && player.transportMode === TRANSPORT_MODES.Cart && !(townTalk.overlay instanceof DeathScreen) ? hcc.driverSeat() : null;
    if (shared._driverSeat) cam.pos = [shared._driverSeat.feet[0], shared._driverSeat.feet[1] + SEATED_EYE_HEIGHT, shared._driverSeat.feet[2]];
    if (hccActionPressed('TogglePerspective')) mwViewTogglePerspective();
    const csaHelm = csaOn() && csaRuntime?.isSailing() ? csaRuntime.state.CurrentBoat : null;
    const camFilter = csaHelm ? csaCameraFilter(csaHelm) : null;
    const mwv0 = mwViewFrame({
      eyeOverride: shared.travelView?.eye ?? shared.farmingMode?.eye ?? null,
      fpEye: cam.pos, feet: player.feetAt(), yaw: cam.yaw, pitch: cam.pitch,
      dt, riding: !!player.riding && !shared._driverSeat && !(player.transportMode === TRANSPORT_MODES.Cart && hcc.benchKind()),
      horse: player.transportMode === TRANSPORT_MODES.Horse ? { look: riddenHorseLook(playerEntity.items ?? []), slow: player.slowRide } : null,
      ...(shared._driverSeat ? { seated: true, stopped: true, feet: shared._driverSeat.feet } : {}),
      pivotFloor: shared._driverSeat ? hcc.cameraFloor() : null,
      cart: player.transportMode === TRANSPORT_MODES.Cart, onExteriorPath: shared._surfPath,
      raycast: (o, d, m) => Math.min(collider.raycast(o, d, m, camFilter), hcc.cameraHit(o, d, m)),
      spherecast: (o, r, d, m) => { const h = Math.min(collider.sphereCast(o, r, d, m, camFilter).dist, hcc.cameraHit(o, d, m, r)); return Number.isFinite(h) ? h : null; },
      seaReach: csaHelm ? csaSeaReach(csaHelm) : 0,
    });
    if (yards?.flying()) { const c = { pos: mwv0.eye }; yards.cameraOverride(c); mwv0.eye = c.pos; }
    if (shared.poiEditor?.active()) mwv0.eye = [cam.pos[0], cam.pos[1], cam.pos[2]];
    egWitnessEye(mwv0);
    // Every reader of where the picture is taken from uses mwv.eye; the fog and sun cascades measure from the head.
    tvJourneyUp();
    const tvHeadEye = mwViewHoldChanged() ? cam.pos : (mwv0.ownEye ?? mwv0.eye);
    const tvf = shared.travelView?.frame(dt, { eye: tvHeadEye, fwd }) ?? null;
    const mwv = tvf ? { ...mwv0, eye: tvf.eye } : mwv0.ownEye ? { ...mwv0, eye: tvHeadEye } : mwv0;
    shared.farmingMode?.camera(mwv, dt, fwd);
    const viewFwd = tvf ? tvf.fwd : shared.farmingMode?.look ?? fwd;
    const proj = horizonProj(glassFov(fieldOfView() + climbFeel.fovRad(), spyglass.lens), worldAspect, spyglass.near, tvf);
    shared._driverBodySeat = shared._driverSeat ? (tvf ? hcc.driverDrawn('', { selfGrow: tvf.grow, grow: peerGrow }) ?? shared._driverSeat : shared._driverSeat) : null;
    if (shared._driverBodySeat) { player.drawFeet = shared._driverBodySeat.feet; player.drawYaw = shared._driverBodySeat.yaw; player.drawGrow = shared._driverBodySeat.g > 1 ? shared._driverBodySeat.g : null; }
    else player.drawYaw = null;
    const tvFace = tvf ? { yaw: tvf.yaw, up: tvf.up, grow: player.drawGrow ?? tvf.grow } : null;
    // The flat lean is set before any cull, since the flats' cull spheres grow by it.
    setFlatLean(tvf ? Math.hypot(tvf.up[0], tvf.up[2]) : 0);
    // The focus is set every frame before beginFrame, which clears a focus no host armed.
    renderer.setFocus(tvf ? cam.pos : null, !!tvf && tvf.blend >= 0.5);
    if (shared.naval && !tvf) mwv.eye = shared.naval.aimEye(mwv.eye, dt);
    tvBandSpritesStep(dt, tvf, mwv.eye);
    const view = betterAmbience.view(lookAt(mwv.eye, [mwv.eye[0] + viewFwd[0], mwv.eye[1] + viewFwd[1], mwv.eye[2] + viewFwd[2]], [0, 1, 0]));
    climbFeel.view(view, !tvf && !mwv.thirdPerson);
    for (let i = 0; i < 3; i++) _dwEyeOffset[i] = mwv.eye[i] - cam.pos[i];
    shared._lastProj = proj; shared._lastView = view;
    hcc.faceTeams(mwv.eye);
    shared.travelView?.drawHud();
    if (touch) {
      const _dp = shared._lockChest ? projectToScreen(shared._lockChest, _canvasSize().w, _canvasSize().h, proj, view, worldViewportRect(_canvasSize().w, _canvasSize().h)) : null;
      touch.setLockDot(_dp && _dp.front ? _dp.x : null, _dp?.y);
    }
    holdNpcBodies(!!tvf);
    _fr.worldAspect = worldAspect;
    _fr.tvf = tvf;
    _fr.mwv = mwv;
    _fr.viewFwd = viewFwd;
    _fr.proj = proj;
    _fr.tvFace = tvFace;
    _fr.view = view;
  }
  function frameWeatherPhase(now, dt) {
    const { fwd, tvf, viewFwd } = _fr;
    meterFor(renderer.gl)?.markCpu('weather');
    const minute = minuteNow();
    tickSeason();
    roadSweep.frame(shared.building);
    if (_wodLate.size && !shared.building) sweepWodLate();
    if (!shared.building) sweepGateClear();
    if (_sdLate.size && !shared.building) sweepSdLate();
    if (shared.seasonsActive) seasons.tick();
    refreshHomeLooks();
    // The weather drain ticks on the exterior frame and returns indoors, so a sky rolled while inside lands on the
    // first frame out.
    if (!weatherOverride) {
      const _pp = playerTravelPixel();
      const drained = tickWeather(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(_pp.x, _pp.y));
      sampleWeatherField(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(_pp.x, _pp.y), fieldXZ(), climateAt, drained ? 'drain' : 'live');
      if (weatherStale()) applyWeather(shownWeather());
    }
    const frameSnowCover = () => {
    { const _sp = playerTravelPixel(); snowCover.tick({ px: _sp.x, py: _sp.y, dt, arriving: !shared.playerSpawned }); renderer.setSnowFrame(snowCover.frame()); }
    };
    frameSnowCover();
    const enhancedFront = !!sky?.cloudShadow && params.get('front') !== 'off';
    // A change the player was not present for (a load, a travel landing, a respawn) is a jump, not a front.
    const jump = weatherJumpStamp() !== shared.seenJump;
    shared.seenJump = weatherJumpStamp();
    if (jump) sky.weatherJump();
    const crossing = weatherCrossingStamp() !== shared.seenCrossing || seaVentures.stormTurned();
    shared.seenCrossing = weatherCrossingStamp();
    if (crossing && !jump) sky.weatherArrive();
    const fx = weatherFront.tick({ dt, weather: shared.weather, arrival: enhancedFront ? sky.frontArrival() : 1, nowMinutes: playerTicker.classicMinutes, tsec: now / 1000, jump, peak: weatherOverride ? null : seaStormShown() ? 1 : currentWeatherIntensity() });
    if (fx.changed) shared.wxFrom = shared.wxNow;
    shared.wxNow = enhancedFront ? blendTerms(shared.wxFrom, fallTerms(weatherTerms(fx.snow), fx.intensity, shared.weather, FALL_LIGHT), fx.t) : weatherTerms();
    const wd = windDrive(sky, now / 1000, dt);
    shared.gustWind = wd.windV;
    const windClock = gustClock(now / 1000, shared.gustPhase);
    audio.setListener(cam.pos, tvf ? [viewFwd[0], 0, viewFwd[2]] : fwd);
    shared.ambientWord = enhancedFront ? soundWeather(fx, shared.weather) : shared.weather;
    setHeardWeather(shared.ambientWord, enhancedFront ? fx.rain ?? fx.intensity : 1, enhancedFront ? fx : null);
    const _wfPx = playerTravelPixel();
    const _desolateAir = cromwarkDesolateAt(maps, _wfPx.x, _wfPx.y);
    ambience.setPreset(presetForExterior(shared.ambientWord, isNight(minute), _desolateAir));
    ambience.rainGain = enhancedFront ? fx.rain ?? fx.intensity : 1;
    ambience.update(dt, { playerPos: cam.pos, inside: false, underground: modes?.mode === 'dungeon', waterSurfaceY: dwPlayer?.waterLevelY ?? null, submerged: !!dwPlayer?.submerged });
    windAudio.update(wd, dt, windSoundOn());
    const windfallLaw = windfall.frame({ dt: gamePaused() ? 0 : dt * worldTimeScale(), outside: true, weather: shared.weather, minutes: skyMinutes(), climate: maps.getClimateIndex(_wfPx.x, _wfPx.y), mapPixel: _wfPx,
      heading: wd.on ? wd.dir : null, feet: walkMode && shared.playerSpawned ? player.pos : cam.pos, height: player.height });
    atmosphere.frame({ dt: gamePaused() ? 0 : dt * worldTimeScale(), outside: true, desolate: _desolateAir, weather: shared.weather, minutes: skyMinutes(), dayMinute: minute, windV: [wd.windV[0] * wd.gust, wd.windV[1] * wd.gust], gust: Math.max(0, wd.gust - 0.8), feet: walkMode && shared.playerSpawned ? player.pos : cam.pos });
    soundscape.frame(dt, { desolate: _desolateAir, wd, weather: shared.ambientWord, minute, climate: maps.getClimateIndex(_wfPx.x, _wfPx.y), winter: shared.season === SEASON.Winter, paused: gamePaused() });
    meterFor(renderer.gl)?.markCpu('snow');
    _snowPixels.clear();
    snowfall.frame({ now: now / 1000, inside: false, player: snowPlayer(), weather: shared.weather, seconds: worldMinutes() * 60, winter: snowCover.winterNear(shared.season === SEASON.Winter), climate: maps.getClimateIndex(_wfPx.x, _wfPx.y), overworld: !!tvf, npcs: snowNpcs, corpses: snowBodies });
    _fr.minute = minute;
    _fr.enhancedFront = enhancedFront;
    _fr.jump = jump;
    _fr.fx = fx;
    _fr.wd = wd;
    _fr.windClock = windClock;
    _fr.windfallLaw = windfallLaw;
  }
  function frameSkyPhase(now, dt) {
    const { tvf, mwv, minute, enhancedFront, jump, fx, wd } = _fr;
    meterFor(renderer.gl)?.markCpu('storms');
    animalAmbience.update(dt, cam.pos);
    // The strobe is enhanced-skin only: shipped DFU renders no flash. The audio player ticks on both skins.
    const strobeNow = shared.lightning ? shared.lightning.tick(dt) : 1;
    const dreadW = dread.tick(dt);
    const sunbabyW = sunbaby.tick(dt);
    const sunbabyFace = sunbaby.frame(Date.now() + shared._sharedOffsetMs);
    if (sunbabyFace.line) townTalk.say(sunbabyFace.line);
    const tvStand = tvf ? cam.pos : mwv.eye;
    const gateSky = gateOmen?.sky(tvStand, gateSkyTranslate) ?? null;
    const skyDreadW = Math.max(dreadW, gateSky?.weight ?? 0);
    // Under the front the flash waits for the storm to be here, following the same word as the thunder one-shots.
    const lightningShown = !enhancedFront || fx.shown === 'storm' ? shared.lightning : null;
    const strobe = lightningShown ? strobeNow : 1;
    // Under the mod the sun strobe is off so there is one lightning; LightningPlayer still ticks for audio.
    const flash = params.has('flashtest') ? 2 : (isEnhanced() && !sky.dynamic ? strobe : 1);
    if (jump || weatherArrivalStamp() !== shared.seenArrival) { distantStorms.reset(); stormLights.reset(); }
    shared.seenArrival = weatherArrivalStamp();
    const struckFar = [];
    const frameDistantStorm = () => {
    if (isEnhanced() && !weatherOverride && !sunbaby.on) {
      const ds = distantStorms.tick({ systems: currentMapSystems(), at: fieldXZ(), minutes: playerTicker.classicMinutes, seconds: now / 1000, ground: mapGroundHere });
      const hostOf = (x, z) => { const n = nativeFromField(x, z); return state.localFromWorld(n[0], n[1]); };
      const bh = ds.bolt && hostOf(ds.bolt.x, ds.bolt.z);
      sky.distantBolt?.(bh ? { x: bh[0], z: bh[1], r: ds.bolt.r, strength: ds.bolt.strength } : null);
      for (const s of ds.sounds) { const h = hostOf(s.x, s.z); audio.play3d(s.clip, thunderSourceAt(cam.pos, h[0], h[1]), s.volume, { refDistance: THUNDER_SOURCE_M, maxDistance: THUNDER_SOURCE_M * 8, far: true }); }
      for (const s of ds.strikes) { const h = hostOf(s.x, s.z); struckFar.push({ x: h[0], z: h[1], seed: s.seed, kind: s.kind, strength: s.strength }); }
    }
    };
    frameDistantStorm();
    if (jump) { dreadStorm.reset(); gateStorm.reset(); }
    const frameDreadStorm = () => {
    {
      const ds = dreadStorm.tick({ sharedMs: Date.now() + shared._sharedOffsetMs, eye: tvStand, weight: dreadW });
      if (isEnhanced()) for (const s of ds.strikes) struckFar.push({ ...s, flashColor: DREAD_FLASH_COLOR });
      for (const s of ds.sounds) audio.play3d(s.clip, thunderSourceAt(cam.pos, s.x, s.z), s.volume, { refDistance: THUNDER_SOURCE_M, maxDistance: THUNDER_SOURCE_M * 8, far: true });
    }
    };
    frameDreadStorm();
    if (jump) sunbabyRain.reset();
    for (const fb of sunbabyRain.tick({ sharedMs: Date.now() + shared._sharedOffsetMs, eye: tvStand, fire: sunbaby.on && sunbabyFace.fire, ground: sunbabyGround })) magic.skyFire(fb);
    const frameGateStorm = () => {
    {
      if (gateSky) { _gateStormC[0] = gateSky.x; _gateStormC[2] = gateSky.z; }
      const gs = gateStorm.tick({ sharedMs: Date.now() + shared._sharedOffsetMs, eye: tvStand, weight: gateSky?.weight ?? 0, centre: gateSky ? _gateStormC : null });
      if (isEnhanced()) for (const s of gs.strikes) struckFar.push({ ...s, flashColor: DREAD_FLASH_COLOR });
      for (const s of gs.sounds) audio.play3d(s.clip, thunderSourceAt(cam.pos, s.x, s.z), s.volume, { refDistance: THUNDER_SOURCE_M, maxDistance: THUNDER_SOURCE_M * 8, far: true });
    }
    };
    frameGateStorm();
    shared.boltFrame = isEnhanced()
      ? stormLights.frame({ seconds: now / 1000, eye: tvf ? cam.pos : mwv.eye, distant: struckFar, player: shared.lightning, shown: !!lightningShown, test: Number(params.get('bolttest')) || 0 })
      : { bolts: [], flash: null };
    sky.setSunbaby(sunbabyW, sunbaby.on);
    sky.setSunbabyFace(sunbabyFace.evil, sunbabyFace.todd);
    sky.setDread(skyDreadW, dreadCloudGlow(shared.boltFrame.bolts));
    const sdAirW = sdHost ? sdAirNow(tvStand, minute) : 0;
    sky.setBrass?.(sdAirW);
    const moonNow = sky.moonlight();
    const etherPx = etherSea ? playerTravelPixel() : null;
    const etherAirW = etherPx && inEther(etherPx.x, etherPx.y) ? 1 : 0;
    renderer.setMoonlight(moonNow && etherAirW ? { scale: moonNow.scale, dir: moonNow.dir, color: etherLight(moonNow.color, etherAirW, ETHER_KEY_TINT) } : moonNow);
    const frameLighting = () => {
    const nightScale = getFloat('Enhancements', 'NightAmbientLightScale', 0, 1);
    const ol = renderer.lightingLane && renderer.outdoorLight ? outdoorLight(minute, nightScale, shared.wxNow.sun) : null;   // LIGHT1
    setSunTilt(ol ? sunTiltFor(dayOfYearFromMinutes(skyMinutes())) : 0);   // LIGHT1: next frame's sun leans south by the season
    const ambientNow = etherLight(sdBrassLight(sunbabyLight(dreadLight(withMoonAmbient(ol ? ol.ambient : exteriorAmbient(minute, nightScale, shared.wxNow.sun), moonNow), skyDreadW), sunbabyW, sunbabyFace.evil), sdAirW), etherAirW);
    renderer.setLighting(
      ambientNow, sunScale(minute) * shared.wxNow.sun * flash * sky.sunFactor() * (1 - DREAD_KEY_DIM * skyDreadW) * (ol ? ol.sunGain : 1),
      etherLight(sdBrassLight(sunbabyKey(dreadLight(ol ? ol.sunColor : SUN_RIG_COLOR, skyDreadW), sunbabyW, sunbabyFace.evil), sdAirW), etherAirW, ETHER_KEY_TINT),
      ol ? outdoorTrilight(ambientNow, ol) : null);
    shared._outdoorIndirect = ol ? ol.indirectGain : 1;
    // TV-HAZE: no contact shade under the travel view - its 4x4 pattern only cancels in the blur on a surface, and a
    // canopy seen from hundreds of metres up breaks into depths the blur will not average, so it showed as grain
    renderer.setAoReach(ol ? ol.aoReach : null, (ol ? ol.aoStrength : AIR_AO_STRENGTH) * (1 - viewShare(tvf)));
    };
    frameLighting();
    if (dwPlayer) {
      const _centre = walkMode ? centreFromFeet(player.pos, player.height) : cam.pos;
      shared._dwFogP = dwPlayer.fogPresentation({ camera: cam.pos, centre: _centre, swimming: walkMode && (!!player.isPlayerSwimming || !!player.swimming || !!player.onExteriorWater), playing: dwPlaying() });
    }
    {
      const iScale = shared._dwFogP?.under ? 0 : indirectLightScale(minute) * shared.wxNow.sun * (shared._outdoorIndirect ?? 1);
      renderer.setIndirectLight(cam.pos, INDIRECT_LIGHT_RANGE, new Float32Array([
        INDIRECT_LIGHT_COLOR[0] * iScale, INDIRECT_LIGHT_COLOR[1] * iScale, INDIRECT_LIGHT_COLOR[2] * iScale,
      ]));
    }
    // Window style reads the clock alone, as DaggerfallLocation does; no weather term may sit before the ?window=
    // override.
    renderer.setWindowEmission(windowEmissionRGB(
      params.has('window') ? params.get('window') : windowStyleForTime(minute)));
    meterFor(renderer.gl)?.markCpu('scene');
    tickWodSpawners();
    meterFor(renderer.gl)?.markCpu('gates');
    // Gates tick every frame, as in DFU, and on the first frame after a pixel builds.
    tickCityGates(minute);
    iilSyncLane(renderer, false);
    meterFor(renderer.gl)?.markCpu('skyset');
    const currentEntry = built.get(`${state.current.x},${state.current.y}`);
    if (shared.skyInside) { shared.skyInside = false; sky.setInside(false); }
    sky.use((currentEntry ? currentEntry.skyBase : 16) + (shared.weatherSkyOffset === 0
      ? seasonValue(dateFromClassicMinutes(skyMinutes())) : shared.weatherSkyOffset), minute, shared.weatherSkyOffset === 0,
    { weather: shared.weather, violence: weatherOverride ?? seaStormShown() ?? currentWeatherRaw(), classicMinutes: playerTicker.classicMinutes, skyMinutes: skyMinutes(), sun: shared.wxNow.sun, flash: flash - 1, pos: walkMode ? player.pos : cam.pos, cells: fieldCellsHere(), cloudBase: weatherOverride || seaStormShown() ? null : currentCloudBase(), approach: weatherOverride ? 0 : currentWindApproach() });
    // Fog is never disabled; anything denser than heavy rain fogs to gray, not to the sky tint.
    const fogNow = horizonFog(shared.wxNow.fog, tvf);
    const fogColor0 = jungle ? jungle.haze({ fogColor: sky.fogColorFor(fogNow), fogRow: fogNow, eye: mwv.eye, dt, minute, weather: shared.weather, wind: wd.on ? wd.windV : null, sky }) : sky.fogColorFor(fogNow);
    const eventSkyW = eventPillar.showing() ? eventPillar.skyWeight(mwv.eye) : 0;
    const fogColor = eventSkyW > 0 ? eventPillar.tint(fogColor0, eventSkyW) : fogColor0;
    renderer.setFog(fogNow.mode,
      fogNow.density, fogNow.start, fogNow.end, fogColor);
    cromwark.fog(renderer, fogNow, fogColor);
    if (dwPlayer) {
      const _uw = dwPlayer.fog({ mode: fogNow.mode, density: fogNow.density, start: fogNow.start, end: fogNow.end, color: [...fogColor] }, cam.pos[1], daylightFactor({ night: isNight(minute), daylightScale: daylightScale(minute), weatherScale: shared.wxNow.sun }));
      if (_uw) { renderer.setFog(_uw.mode, _uw.density, _uw.start, _uw.end, new Float32Array(_uw.color)); jungle?.under(sky); }
      shared._dwUnderFog = _uw;
    }
    sky.renderer.fogColor = fogColor;
    sky.renderer.fogMix = fogNow.excludeSky ? 0 : 1 - fogFactor(fogNow, 800);
    if (eventSkyW > 0) sky.renderer.fogMix = Math.max(sky.renderer.fogMix, eventSkyW * 0.88);
    _fr.fogNow = fogNow;
    _fr.fogColor = fogColor;
  }
  return { frameSkyPhase, frameViewPhase, frameWeatherPhase };
}
