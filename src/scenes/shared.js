import { registerCallingArt } from '../guilds/callingInstall.js';
import { dodgeReady, noteDodge } from '../combat/dodgeWindow.js';
import { movementGrip, movementStarted } from '../combat/weaponMovement.js';
// Helpers shared across scenes: data fetch, texture archive names, season parsing, and the sky controller.
// Laws every motor host needs live here and are called by name, so no host can miss one.

import { installBestiary } from '../bestiary/install.js';
import { installWererat } from '../characters/wereratInstall.js';
import { installFortPeopleIfOn } from '../mods/forts/people/fortInstall.js';
import { installCromwarkRoster } from '../world/wild/cromwarkInstall.js';
import { installSifrit } from '../systems/sifrit/sifritInstall.js';
import { stepAsideLoading, syncLoading } from '../ui/loadingScreen.js';
import { DFPalette } from '../formats/dfPalette.js';
import '../items/itemLaw.js';
import { withPlayerDamageKind } from '../combat/core/playerDoor.js';
import { NetRandom } from '../formats/netRuntime.js';
import { swingHeld } from '../ui/input.js';
import { ImgFile } from '../formats/imgFile.js';
import { SkyFile } from '../formats/skyFile.js';
import { SkyRenderer, buildDaySkyPanorama, buildNightSkyPanorama, buildFallbackSkyPanorama, nightSkyImageName } from '../render/skyRenderer.js';
import { SEASON } from '../world/climateSwaps.js';
import { skyFrameForTime, isNight, setLightCurve, daylightScale } from '../world/worldClock.js';
import { createWindModel } from '../weather/wind.js';
import { systemWordOf } from '../weather/weatherSim.js';
import { releaseUnloadGuard } from '../platform/unloadGuard.js';
import { EnhancedSkyRenderer, skyState, easeWeather, weatherRow, CLOUD_SHADOW, moonlightTerm, masserKey, WEATHER_EASE_MINUTES, WIND_SECONDS_PER_MINUTE } from '../render/enhancedSky.js';
import { meterFor } from '../render/perfMeter.js';
import { dreadGrade, DREAD_SKY_WORD } from '../world/dreadSky.js';
import { sunbabyHaze, sunbabyWaterSky } from '../world/sunbabySky.js';
import { sdBrassGrade } from '../worldEvents/sdOmen.js';
import { SunbabySkyRenderer } from '../render/sunbabySkyRenderer.js';
import { VolumetricClouds, QUALITY as CLOUD_QUALITY } from '../render/volumetricClouds.js';
import { cloudsStateUnderMod, dynamicMoonState, dynamicMoonlight } from '../render/dynamicSkiesBridge.js';
import { createSeaNightSky } from '../render/seaNight.js';
import { getPref } from '../ui/uiPrefs.js';
import { pageParam } from '../platform/pageQuery.js';
import { isOnlinePage, onlineForcedPref } from '../platform/onlineLane.js';
import { madeRuleHere } from '../characters/madeLevel.js';
import { carriedWeight } from '../items/inventory.js';
import { entityMaxEncumbrance } from '../combat/formulas.js';
import { DynamicSkiesRenderer } from '../render/dynamicSkiesRenderer.js';
import { skyChoice } from '../render/bootPrograms.js';
import { DynamicSkies } from '../weather/dynamicSkiesRuntime.js';
import { MAX_DELTA_SECONDS } from '../weather/dynamicSkies.js';
import { dynamicSkiesAssets, loadDynamicSkiesTexture, dynamicSkiesTextureUrl, DYNAMIC_SKIES_TEXTURES } from '../weather/dynamicSkiesAssets.js';
import { modSettingsOf } from '../mods/modSettings.js';
import { weatherSunlightScale } from '../world/weather.js';
import { seasonValue, SEASONS, dateFromClassicMinutes } from '../world/gameDate.js';
import { hasActiveEffect, isEntityWaterWalking, isBlending, isInvisible, isAShade } from '../magic/effects.js';
import { skillValue, displaySkillValue, tallySkill, tallyMovementSkill, SKILLS, SKILL_NAMES } from '../characters/skills.js';
import { expandRowValues } from '../systems/quest/questMacros.js';
import { announceSkillRaise, announceMastery, announceSkillMilestone } from '../ui/levelNotice.js';
import { masterSkillsBoxDue, setMasterSkills, MASTER_SKILLS_OFFER_ROWS, MASTER_SKILLS_INFO_ROWS, MASTER_SKILLS_DECLINED_TEXT, MASTER_SKILLS_INTRO_ROWS, nextMasteryChoice, masteryChoiceRows, masterSkill } from '../characters/masterSkills.js';
import { nextPathChoice, pathChoices, pathChoiceRows, pathsOpenRows, choosePath, pathDeclinedText, pathDeclinedGrowthText } from '../characters/arcanePaths.js';
import { isMartialPathId, martialRetiredRows } from '../characters/martialPaths.js';
import { computeEntityMods } from '../characters/entityMods.js';
import { DOOR_SPELL_TEXT, castBySkeletonKey } from '../magic/mysticism.js';
import { raiseSkills } from '../characters/advancement.js';
import { tickPlayerMinutes, runMagicRoundsFor, worldMinutes, skyMinutes, setWorldMinutes, ownMinutes, advanceOwnMinutes, tickInFlight, MINUTES_PER_DAY, CLASSIC_MINUTES_PER_SECOND, sharedClockOn } from '../world/worldTick.js';
import { noteSkippedSpan } from '../world/skippedTime.js';
import { REST_KIND, REST_TEXT_SURVIVAL, restCost, restHour, stiffen } from '../systems/survival/rest.js';
import { survivalRules } from '../systems/survival/switch.js';
import { sleepStage } from '../systems/survival/needs.js';
import { setSyntheticTimeIncrease } from '../magic/effectBroker.js';
import { setInfectionHost, vampireClanForFaction } from '../afflictions/infection.js';
import { findFactions } from '../talk/talk.js';
import { FACTION_TYPES } from '../formats/factionFile.js';
import { killIfAnyLiveStatZero } from '../characters/statMods.js';
import { hasSpecialAbility, SPECIAL_ABILITY, healthRecoveryRate, fatigueRecoveryRate, spellPointRecoveryRate, restIgnoresNoRegen } from '../player/rest.js';
import { entityImprovedAthleticism } from '../magic/enchantments.js';
import { getPreventedRestMessage } from '../player/restSession.js';
import { nightDue, nightRealMinutesLeft, stampNight, runRestNight, topUpRest, sleepShortRest, spendRoomNight, roomNightsLeft, heardNight, REST_CHANNEL_SECONDS, REST_ACT_TEXT, NIGHT_HOURS, openChannelHeal, stepChannelHeal } from '../systems/survival/restAct.js';
import { registerPreventRestCondition } from '../player/restSession.js';
import { quietNights } from '../characters/encounters.js';
import { carriedRestKind } from '../party/partyRestLaw.js';
import { survivalFeed, installSurvivalGate } from '../systems/survival/env.js';
import { createNearbyScan, updateNearbyObjects, detectedMarkers, hasLiveDetector } from '../world/nearbyObjects.js';
import { liveStat, maxFatigue, clampFatigue } from '../characters/statMods.js';
import { FALL_DAMAGE_THRESHOLD, FALL_HP_PER_METRE, CAPSULE_HEIGHT } from '../player/motor.js';
import { FOOTSTEP_VOLUME } from '../audio/footsteps.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { SOUND } from '../audio/soundClips.js';
import { surfacePlayer, hurtPlayer, duelSpare, staffFly, levitateWarded, freeFlight } from '../characters/playerEntity.js';
import { standardSpellsByIndex } from '../magic/standardSpells.js';
import { racialPace } from '../combat/abilities/racialIdentity.js';
import { readMagicDef } from '../formats/magicDef.js';
import { setMagicItemTemplates, setSpellRecordsByIndex } from '../items/loot.js';
import { PaintFile } from '../formats/paintFile.js';
import { setPaintFile } from '../items/itemInfo.js';
import { music } from '../audio/music.js';
import { setMusicReplacements } from '../audio/musicReplacement.js';
import { setSoundReplacements } from '../audio/soundReplacer.js';
import { registerHonorShopArt } from '../homes/honorShopArt.js';
import { registerBuiltDecor } from '../world/homeDecorModels.js';
import { installEmperorMemorial } from '../world/emperorMemorial.js';
import { installBunnyNpcArt } from '../characters/bunnyNpcArt.js';
import { installWalkerArt } from '../characters/walkerArt.js';
import { installDiverseWeaponsIcons } from '../combat/diverseWeaponsIcons.js';
import { installRoleplayRealismItems } from '../mods/rriInstall.js';
import { installDetailedShipsArt } from '../systems/naval/detailedShips.js';
import { installStudioArt } from '../systems/studioArt/studioArt.js';
import { installWarmAshesShips } from '../systems/naval/warmAshesShips.js';
import { installScrollLoot } from '../systems/scrolls/spellScrolls.js';
import { installCrossbowLoot } from '../items/crossbow.js';
import { installHeavyGear } from '../systems/heavyGear.js';
import { installGadgets } from '../systems/gadgets/gadgetRuntime.js';
import { installDruids } from '../systems/druid/druidRuntime.js';
import { installRestItemLoot, litCandle, meditate, snuffCandle, draughtTaken, spendDraught, DRAUGHT_SPENT_MINUTES } from '../systems/survival/restItems.js';
import { installForaging } from '../professions/foragingInstall.js';
import { installFishers } from '../characters/fishers/fishersInstall.js';
import { installSmithing } from '../professions/smithItems.js';
import { installCooking, dishStaminaFactor } from '../professions/cookItems.js';
import { installHealingSupply } from '../items/healingSupply.js';
import { installRaidingParties } from '../worldEvents/raidingParties.js';
import '../world/wild/nyxShop.js';
import '../worldEvents/gateSpoils.js'; import '../travel/portalStone.js'; import '../items/gems.js'; import '../systems/eliteGates/weirKey.js'; import '../systems/festival/soulCake.js';
import '../worldEvents/sigilBroker.js';
import { installImmersiveTravel } from '../travel/immersiveTravel.js';
import { installRoleplayRealism } from '../mods/rrInstall.js';
import { installBunnyGuilds } from '../guilds/bunnyGuilds.js';
import { registerBunnyMembership } from '../guilds/bunnyMembership.js';
import { installEnemyExpansion } from '../mods/enemyExpansion/dexInstall.js';
import { getBool, getInt } from '../platform/settings.js';
import { SongManager, musicEnvironment, holdEnvironment } from '../audio/songManager.js';
import { festivalEnvironment } from '../guilds/seatFestival.js';
import { audio } from '../audio/audio.js';
import { messageBox } from '../ui/notify.js';

import { getBytes, forgetBytes, storedMusicNames, loadMusicFile, registerTextureStore, registerMorrowindData } from './dataSource.js';
import { bossFightOn } from '../combat/bossFight.js';
import { tellDiary } from '../systems/diary/diaryBus.js';   // BUNNYFALL: the adventure diary


export async function fetchBytes(name) {
  return getBytes(name);
}

// SPELLS.STD repeats indices and the first entry wins; a plain Map over the entries would keep the last.
// Each registry has its own try block so one bad file does not null the others.
export async function loadMagicRegistries(fetch = fetchBytes) {
  let spellsByIndex = null;
  let magicItemTemplates = null;
  try {
    const byIndex = standardSpellsByIndex(await fetch('SPELLS.STD'));
    spellsByIndex = byIndex;
    setSpellRecordsByIndex(byIndex);
  } catch { }
  try {
    magicItemTemplates = readMagicDef(await fetch('MAGIC.DEF'));
    setMagicItemTemplates(magicItemTemplates);
  } catch { }
  let paintFile = null;
  try {
    paintFile = new PaintFile(await fetch('PAINT.DAT'));
    setPaintFile(paintFile);
  } catch { }
  return { spellsByIndex, magicItemTemplates, paintFile };
}

export function cloudBaseOf(extra, weatherName, rowNow) {
  const base = extra?.cloudBase ?? null;
  if (!base) return { word: weatherName, row: rowNow };
  return { word: base, row: { ...weatherRow(base), wind: rowNow?.wind ? [...rowNow.wind] : weatherRow(base).wind } };
}
export function seasonOverride(params) {
  const s = (params.get('season') || '').toLowerCase();
  if (s === 'winter') return SEASON.Winter;
  if (s === 'rain') return SEASON.Rain;
  if (s === 'summer') return SEASON.Summer;
  return null;
}

export { texName } from '../formats/textureFile.js';

/** @returns {number|null} */
export function skyFrameForWeatherTime(minuteOfDay, showNightSky = true) {
  const frame = skyFrameForTime(minuteOfDay);
  if (frame === null && !showNightSky) return 0;
  return frame;
}

export function createSkyController(gl, params) {
  const sky = new SkyRenderer(gl);
  const { enhancedLane, dynamicOn, clouds: cloudsOn } = skyChoice(params);
  const enhancedSky = enhancedLane && !dynamicOn ? new EnhancedSkyRenderer(gl) : null;
  const cloudsDoor = params.get('clouds');
  const clouds = cloudsOn
    ? new VolumetricClouds(gl, Object.hasOwn(CLOUD_QUALITY, cloudsDoor) ? cloudsDoor : (Object.hasOwn(CLOUD_QUALITY, getPref('cloudQuality')) ? getPref('cloudQuality') : 'default'), [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight]) : null;
  if (clouds && enhancedSky) enhancedSky.cloudsExternal = true;
  if (clouds) clouds.testCellSpec = params.get('cloudcell');
  const dynamicSky = dynamicOn ? new DynamicSkiesRenderer(gl) : null;
  if (clouds && dynamicSky) dynamicSky.cloudsExternal = true;
  if (dynamicSky) dynamicSky.bandDither = params.get('bands') !== 'raw';
  const dynamic = dynamicOn ? new DynamicSkies(dynamicSkiesAssets(), modSettingsOf('dynamic-skies')) : null;
  let brassW = 0;
  let dreadW = 0;
  let dreadGlow = 0;
  let sunbabyW = 0;
  let sunbabyOn = false;
  let sunbabyEvil = 0, sunbabyTodd = 0;
  let sunbabySky;
  const sunbabyPass = () => {
    if (sunbabySky === undefined) {
      try { sunbabySky = new SunbabySkyRenderer(gl); } catch (e) { console.warn('[sunbaby] the flower sky could not be built', e); sunbabySky = null; }
    }
    return sunbabySky;
  };
  const brassed = (ws) => (brassW > 0 ? { ...ws, zenith: sdBrassGrade(ws.zenith, brassW), horizon: sdBrassGrade(ws.horizon, brassW) } : ws);
  const dreaded = (ws) => brassed(sunbabyWaterSky(dreadW > 0 ? { zenith: dreadGrade(ws.zenith, dreadW), horizon: dreadGrade(ws.horizon, dreadW) } : ws, sunbabyW, sunbabyEvil));
  const seaNightSky = createSeaNightSky();
  setLightCurve(dynamic ? dynamic.lightCurve : null);
  if (dynamicSky) {
    for (const name of DYNAMIC_SKIES_TEXTURES) {
      if (name === 'PixelSnow') continue;
      loadDynamicSkiesTexture(name).then((img) => dynamicSky.setTexture(name, img))
        .catch((e) => console.warn(`Dynamic Skies: ${name} did not load -`, e?.message ?? e));
    }
  }
  let dynamicDeck = dynamic ? { cover: 0, soft: 0.25, wind: [0, 0], time: 0, drift: [0, 0], amount: 0 } : null;
  let dynamicMoons = null;
  const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
  let weatherRowNow = null;
  const farCoverSun = () => 1 - 0.7 * Math.pow(weatherRowNow?.cover ?? 0, 1.6);
  const windModel = createWindModel({ seed: Number(params.get('wseed')) || 7 });
  const driftXZ = [0, 0];
  let weatherAt = null;
  let lastMin = null;
  const lastUse = { index: null, night: true, extra: null }, retimed = {};
  // Bounded LRU keyed by sky index and frame or night; each entry holds a full CPU pixel buffer.
  const PANORAMA_CACHE_MAX = 4;
  const panoramas = new Map();
  const SKY_FILES_KEPT = 2;
  const skyFiles = new Map();
  const skyMissing = new Set();
  let activeKey = '';
  let pending = null;
  // One Random(0) for the sky's life, so a later night sky continues the same star sequence.
  const starRandom = new NetRandom(0);

  async function buildPanorama(skyIndex, frame) {
    if (frame === null) {
      const name = nightSkyImageName(skyIndex);
      try {
        const img = new ImgFile();
        img.load(await fetchBytes(name), name);
        const pal = new DFPalette();
        pal.load(await fetchBytes(img.paletteName), img.paletteName);
        img.palette = pal;
        // The star pass runs on the palette-index bitmap, between getDFBitmap and getColor32.
        return buildNightSkyPanorama(
          img.getColor32(applyNightStars(img.getDFBitmap(0, 0), starRandom), -1));
      } catch {
        console.warn(`${name} unavailable - gradient sky fallback`);
        return buildFallbackSkyPanorama();
      }
    }
    if (!skyFiles.has(skyIndex)) {
      if (skyMissing.has(skyIndex)) return buildFallbackSkyPanorama();
      const name = SkyFile.indexToFileName(skyIndex);
      try {
        const f = new SkyFile();
        f.load(await fetchBytes(name), name);
        skyFiles.set(skyIndex, f);
      } catch {
        console.warn(`${name} unavailable - gradient sky fallback`);
        skyMissing.add(skyIndex);
      }
    }
    const sf = skyFiles.get(skyIndex);
    if (sf) { skyFiles.delete(skyIndex); skyFiles.set(skyIndex, sf); }
    while (skyFiles.size > SKY_FILES_KEPT) {
      const [old] = skyFiles.keys();
      skyFiles.delete(old);
      forgetBytes(SkyFile.indexToFileName(old));
    }
    return sf ? buildDaySkyPanorama(sf, frame) : buildFallbackSkyPanorama();
  }

  return {
    renderer: enhancedSky ?? dynamicSky ?? sky,
    enhanced: Boolean(enhancedSky || dynamicSky),
    drawnCells: () => clouds?.cells ?? null,
    dynamic: Boolean(dynamic),
    fogSettings: dynamic?.fogSettings,
    fogColorFor(fogNow) {
      const own = dynamic?.fogColor ?? outdoorFogColor(fogNow, (enhancedSky ?? dynamicSky ?? sky).clearColor);
      const c = sunbabyW > 0 ? sunbabyHaze(own, sunbabyW, sunbabyEvil) : own;
      const d = dreadW > 0 ? dreadGrade(c, dreadW) : c;
      return brassW > 0 ? sdBrassGrade(d, brassW) : d;
    },
    setDread(w, glow = 0) {
      dreadW = Math.max(0, Math.min(1, Number(w) || 0));
      dreadGlow = dreadW > 0 ? Math.max(0, Math.min(1, Number(glow) || 0)) : 0;
      for (const r of [sky, enhancedSky, dynamicSky, clouds]) if (r) r.dread = dreadW;
    },
    setBrass(w) {
      brassW = Math.max(0, Math.min(1, Number(w) || 0));
      for (const r of [sky, enhancedSky, dynamicSky, clouds]) if (r) r.brass = brassW;
    },
    setHazeSky(v) {
      for (const r of [sky, enhancedSky, dynamicSky, clouds]) {
        if (!r?.hazeSky) continue;
        if (v) r.hazeSky.set(v); else r.hazeSky[3] = 0;
      }
    },
    setSunbaby(w, on = false) {
      sunbabyW = Math.max(0, Math.min(1, Number(w) || 0));
      sunbabyOn = !!on;
      if (sunbabyW > 0) { const p = sunbabyPass(); if (p) p.weight = sunbabyW; }
      else if (sunbabySky) sunbabySky.weight = 0;
    },
    setSunbabyFace(evil = 0, todd = 0) {
      sunbabyEvil = Math.max(0, Math.min(1, Number(evil) || 0));
      sunbabyTodd = Math.max(0, Math.min(1, Number(todd) || 0));
      if (sunbabySky) { sunbabySky.evil = sunbabyEvil; sunbabySky.todd = sunbabyTodd; }
    },
    onAmbientEffect(playerPos, storm = true) { dynamic?.onAmbientEffect(playerPos, storm); },
    setInside(inside) { dynamic?.setInside(inside); },
    lightningLight() { return dynamic?.lightningLight ?? null; },
    waterSky() {
      if (enhancedSky?.state) return dreaded({ zenith: enhancedSky.state.zenith, horizon: enhancedSky.state.horizon });
      if (dynamicSky) {
        const h = dynamic?.fogColor ?? dynamicSky.clearColor;
        const sea = seaNightSky(h, dynamic?._sunDir, dynamicMoons ? masserKey(dynamicMoons) : 0, weatherRowNow?.cover ?? 0);
        const ws = dreaded(sea);
        return ws === sea ? sea : { ...ws, glow: sea.glow, glowDir: sea.glowDir, night: sea.night };
      }
      return null;
    },
    pixelSnow: dynamic?.pixelSnow ? { ...dynamic.pixelSnow, textureUrl: dynamicSkiesTextureUrl('PixelSnow') } : null,
    get cloudShadow() {
      return enhancedSky?.cloudShadow ?? dynamicDeck;
    },
    // null means no wind is known, not zero wind; callers must not treat it as still air.
    wind() {
      return weatherRowNow ? weatherRowNow.wind : null;
    },
    gustAt(tsec) { return windModel.gust(tsec); },
    frontProgress() { return windModel.frontProgress(); },
    frontArrival() { return windModel.arrival(); },
    farSunFactor() {
      if (!clouds) return this.sunFactor();
      return farCoverSun();
    },
    offsetOrigin(offset) { clouds?.offsetOrigin(offset); },
    distantBolt(b) { clouds?.setBolt(b); },
    weatherJump() {
      weatherRowNow = null;
      windModel.jump();
      dynamic?.weatherJump();
      clouds?.jump();
    },
    weatherArrive() { windModel.arrive(); },
    sunFactor() {
      if (clouds) return 1;

      const occ = enhancedSky?.state?.sunOcclusion ?? 0;
      return 1 - CLOUD_SHADOW * occ;
    },
    moonlight() {
      if (enhancedSky?.state) return moonlightTerm(enhancedSky.state);
      return dynamicMoonlight(dynamicMoons);
    },
    use(skyIndex, minuteOfDay, showNightSky = true, extra = null) {
      lastUse.index = skyIndex; lastUse.night = showNightSky; lastUse.extra = extra;
      if (sunbabyOn && extra) extra = { ...extra, violence: extra.weather, cells: null, cloudBase: null, approach: 0 };
      if (enhancedSky || dynamic) {
        const now = (typeof performance !== 'undefined' ? performance.now() : 0);
        const seconds = (now - t0) / 1000;
        const weatherName = params.get('weather') ?? extra?.weather ?? 'sunny';
        const skyWord = dreadW > 0 ? DREAD_SKY_WORD : systemWordOf(weatherName);
        const want = weatherRow(skyWord);
        const nowMin = extra?.classicMinutes ?? 0;
        const skyNow = extra?.skyMinutes ?? nowMin;
        const dt = lastMin === null || nowMin < lastMin ? 0 : nowMin - lastMin;
        lastMin = nowMin;
        const dtReal = weatherAt === null ? 0 : Math.min(MAX_DELTA_SECONDS, Math.max(0, seconds - weatherAt));
        weatherAt = seconds;
        windModel.tick(extra?.classicMinutes ?? 0, systemWordOf(weatherName), extra?.violence ?? weatherName, extra?.approach ?? 0);
        const easeDt = windModel.inLead() ? dt * (WEATHER_EASE_MINUTES / windModel.leadMinutes()) : dt;
        weatherRowNow = easeWeather(weatherRowNow, want, easeDt);
        weatherRowNow.wind = windModel.vector();
        driftXZ[0] += weatherRowNow.wind[0] * dt * WIND_SECONDS_PER_MINUTE;
        driftXZ[1] += weatherRowNow.wind[1] * dt * WIND_SECONDS_PER_MINUTE;
        if (dynamic) {
          const nowMinutes = extra?.classicMinutes ?? 0;
          const winter = seasonValue(dateFromClassicMinutes(skyNow)) === SEASONS.Winter;
          const st = dynamic.tick({
            minuteOfDay, classicMinutes: skyNow, weather: skyWord, seconds, dt: dtReal,
            weatherScale: extra?.sun ?? weatherSunlightScale(weatherName, winter),
            playerPos: extra?.pos ?? null,
          });
          dynamicSky.setState(st);
          dynamicDeck = { cover: weatherRowNow.cover, soft: Math.max(1e-3, weatherRowNow.soft), wind: weatherRowNow.wind, time: seconds, drift: driftXZ, amount: 0 };
          dynamicMoons = dynamicMoonState(dynamic, minuteOfDay, weatherRowNow.cover);
          if (clouds) {
            const cb = dreadW > 0 ? { word: skyWord, row: weatherRowNow } : cloudBaseOf(extra, weatherName, weatherRowNow);
            clouds.setState(cloudsStateUnderMod(st, dynamicMoons, { minuteOfDay, weather: cb.word, classicMinutes: nowMinutes, skyMinutes: skyNow, seconds, drift: driftXZ, row: cb.row, skyRow: weatherRowNow }),
              cb.row, cb.word, easeDt, driftXZ, (extra?.flash ?? 0) + dreadGlow, extra?.pos ?? null, extra?.cells ?? null);
            if (clouds.shadow) Object.assign(dynamicDeck, clouds.shadow);
          }
          return;
        }
        enhancedSky.setState(skyState({
          minuteOfDay,
          weather: skyWord,
          classicMinutes: extra?.classicMinutes ?? 0,
          skyMinutes: skyNow,
          seconds,
          drift: driftXZ,
          row: weatherRowNow,
        }));
        if (clouds) {
          const cb = dreadW > 0 ? { word: skyWord, row: weatherRowNow } : cloudBaseOf(extra, weatherName, weatherRowNow);
          const cloudSky = cb.row === weatherRowNow ? enhancedSky.state : { ...skyState({ minuteOfDay, weather: cb.word, classicMinutes: extra?.classicMinutes ?? 0, skyMinutes: skyNow, seconds, drift: driftXZ, row: cb.row }), horizon: enhancedSky.state.horizon };
          clouds.setState(cloudSky, cb.row, cb.word, easeDt, driftXZ, (extra?.flash ?? 0) + dreadGlow, extra?.pos ?? null, extra?.cells ?? null);
        }
        if (clouds?.shadow) Object.assign(enhancedSky.cloudShadow, clouds.shadow, { far: farCoverSun() });
        return;
      }
      let frame = params.has('window')
        ? (params.get('window') === 'night' ? null : Number(params.get('skyframe') ?? 31))
        : skyFrameForWeatherTime(minuteOfDay, showNightSky);
      if (params.has('skyframe')) frame = Number(params.get('skyframe'));
      const key = `${skyIndex}:${frame === null ? 'night' : frame}`;
      if (key === activeKey || key === pending) return;
      pending = key;
      const cached = panoramas.get(key);
      const apply = (pano) => {
        if (pending !== key) return;
        // Delete then set moves the entry to the end of the Map's insertion order, which is the eviction order.
        panoramas.delete(key);
        panoramas.set(key, pano);
        while (panoramas.size > PANORAMA_CACHE_MAX) {
          panoramas.delete(panoramas.keys().next().value);
        }
        sky.setPanorama(pano);
        activeKey = key;
        pending = null;
      };
      if (cached) apply(cached);
      // pending is a one-shot guard that only apply() clears, so a failed build releases it to retry.
      else {
        buildPanorama(skyIndex, frame).then(apply).catch((e) => {
          if (pending === key) pending = null;
          console.warn(`sky ${key} failed to build - retrying next frame:`, e?.message ?? e);
        });
      }
    },
    retime(minuteOfDay, classicMinutes, skyMinutes) {
      if (lastUse.index === null) return;
      const extra = lastUse.extra ? Object.assign(retimed, lastUse.extra) : null;
      if (extra) { extra.classicMinutes = classicMinutes; extra.skyMinutes = skyMinutes; extra.pos = null; }
      this.use(lastUse.index, minuteOfDay, lastUse.night, extra);
    },
    draw(yaw, pitch, fovY, aspect, viewport = [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight], minuteOfDay = null, classicMinutes = 0, skyMinutes = classicMinutes) {
      if (minuteOfDay != null) this.retime(minuteOfDay, classicMinutes, skyMinutes);
      const meter = meterFor(gl);
      meter?.mark('sky');
      (enhancedSky ?? dynamicSky ?? sky).draw(yaw, pitch, fovY, aspect);
      if (clouds) { clouds.update(viewport); clouds.draw(yaw, pitch, fovY, aspect); }
      if (sunbabyW > 0) sunbabySky?.draw(yaw, pitch, fovY, aspect);
      meter?.mark('world');
    },
  };
}

export function motorStats(entity, isOutdoors = () => false) {
  return {
    // A pre-chargen entity has no speed, so the guard returns the 50 stand-in; a real entity takes the live arm.
    get speed() { return entity.stats?.speed != null ? liveStat(entity, 'speed') : 50; },
    get running() { return skillValue(entity, SKILLS.Running); },
    get swimming() { return skillValue(entity, SKILLS.Swimming); },
    weaponGrip: motor => movementGrip(entity, motor),
    movementStarted: () => movementStarted(entity),
    // Double-tap dodges can be switched off, and each one is heard (renaissance D-2); phase 2 adds the cooldown and the
    // invulnerability window (combat/dodgeWindow.js).
    dodgeTap: () => getPref('dodgeTap') !== false,
    dodgeReady: () => dodgeReady(),
    dodged: (distance) => { noteDodge(distance); audio.playOneShot(SOUND.SwingLowPitch, 0.35); },
    racialPace: (mode, motor) => racialPace(entity, mode, motor, isOutdoors()),
  };
}

export function climbingDeps(entity, say = null) {
  return {
    inputs: () => ({
      climbing: skillValue(entity, SKILLS.Climbing),
      luck: entity.stats?.luck != null ? liveStat(entity, 'luck') : 50,
      khajiit: entity.race === 'Khajiit',
      enhanced: !!entity?.activeEffects?.some((a) => a.kind === 'climbing'),
    }),
    tally: () => tallyMovementSkill(entity, SKILLS.Climbing),
    say,
  };
}

export function parkourSwitchOn(search) {
  if (pageParam('parkour', search) === 'off') return false;
  const row = onlineForcedPref('enhancedClimbing', search) ?? getPref('enhancedClimbing');
  return !!row;
}

export function realForestsOn(search) {
  if (pageParam('forests', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('realForests', search) ?? getPref('realForests');
  return !!row;
}
// WILD FORESTS: the forest law over Real Forests (src/world/forest/forestLaw.js); forced on online, as the woods collide
export function wildForestsOn(search) {
  if (pageParam('wildforests', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('wildForests', search) ?? getPref('wildForests');
  return !!row;
}
export function jungleOn(search) {
  if (pageParam('jungle', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('banthaJungle', search) ?? getPref('banthaJungle');
  return !!row;
}
export function jungleHazeOn(search) {
  return pageParam('junglehaze', search) !== 'off';
}
export function landformsOn(search) {
  if (pageParam('landforms', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('landforms', search) ?? getPref('landforms');
  return !!row;
}

// WILD LANDS: the baked rivers (world/riverField.js) cut the ground, so online every player has them.
export function riversOn(search) {
  if (!landformsOn(search)) return false;
  if (pageParam('rivers', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('rivers', search) ?? getPref('rivers'));
}

export function tamrielLandOn(search) {
  if (pageParam('tamrielland', search) === 'off') return false;
  return !!getPref('tamrielLand');
}

export function etherSeaOn(search) {
  return pageParam('ether', search) !== 'off';
}
export function etherCrossOutOn(search) {
  return etherSeaOn(search);
}

export function tamrielTraceOn(search) {
  return pageParam('tamrieltrace', search) !== 'off';
}

export function roadVergesOn(search) {
  if (pageParam('verges', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('roadVerges', search) ?? getPref('roadVerges');
  return !!row;
}

export function climateBlendOn(search) {
  if (pageParam('ecotone', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('climateBlend', search) ?? getPref('climateBlend');
  return !!row;
}
// WILD LANDS: rock faces, scree and strata on steep ground (render/rockPaintGlsl.js); `?rock=off` offline only.
export function rockPaintOn(search) {
  if (pageParam('rock', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('rockPaint', search) ?? getPref('rockPaint');
  return !!row;
}
// GRAND CITIES: houses a storey or two taller (world/city/storeys.js); `?storeys=off` offline only.
export function cityStoreysOn(search) {
  if (pageParam('storeys', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityStoreys', search) ?? getPref('cityStoreys'));
}
// GRAND CITIES: raised ground, terraces and their stairs (world/city/terraces.js); `?terraces=off` offline only.
export function cityTerracesOn(search) {
  if (pageParam('terraces', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityTerraces', search) ?? getPref('cityTerraces'));
}
// GRAND CITIES: towers over the towns (world/city/); `?towers=off` offline only.
export function cityTowersOn(search) {
  if (pageParam('towers', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('cityTowers', search) ?? getPref('cityTowers');
  return !!row;
}
// GRAND CITIES: townhouses along the streets of towns and cities (world/city/infill.js); `?infill=off` offline only.
export function cityInfillOn(search) {
  if (pageParam('infill', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityInfill', search) ?? getPref('cityInfill'));
}
// GRAND CITIES: street pieces, signs, lanterns and markets (world/city/propPlan.js); `?props=off` offline only.
export function cityPropsOn(search) {
  if (pageParam('props', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityProps', search) ?? getPref('cityProps'));
}
// GRAND CITIES: gardens and yards on the open ground between houses (world/city/yardPlan.js); `?yards=off` offline only.
export function cityYardsOn(search) {
  if (pageParam('yards', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityYards', search) ?? getPref('cityYards'));
}
// GRAND CITIES: setts, flags and packed earth for a town's paving (world/city/townPaving.js); `?paving=off` offline only.
export function cityPavingOn(search) {
  if (pageParam('paving', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityPaving', search) ?? getPref('cityPaving'));
}
// GRAND CITIES: each building's roof laid by the town's rank and climate (world/city/roofLaw.js); `?roofs=off` offline only.
export function cityRoofsOn(search) {
  if (pageParam('roofs', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityRoofs', search) ?? getPref('cityRoofs'));
}
// GRAND CITIES: ridge caps and chimneys on the classic roofs (world/city/roofDress.js); `?roofdress=off` offline only.
export function cityRoofDressingOn(search) {
  if (pageParam('roofdress', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityRoofDressing', search) ?? getPref('cityRoofDressing'));
}
// GRAND CITIES: stone stairs up to the doors that hang a storey up (world/city/outerStairs.js); `?steps=off` offline only.
export function cityStepsOn(search) {
  if (pageParam('steps', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('citySteps', search) ?? getPref('citySteps'));
}
// GRAND CITIES: people standing at the stalls and in the squares by day (world/city/crowdPlan.js); `?crowds=off` offline only.
export function cityCrowdsOn(search) {
  if (pageParam('crowds', search) === 'off' && !isOnlinePage(search)) return false;
  return !!(onlineForcedPref('cityCrowds', search) ?? getPref('cityCrowds'));
}
// WILD LANDS PART 4: named landmarks in the wilds (world/landmarks/); `?landmarks=off` offline only.
export function landmarksOn(search) {
  if (pageParam('landmarks', search) === 'off' && !isOnlinePage(search)) return false;
  const row = onlineForcedPref('landmarks', search) ?? getPref('landmarks');
  return !!row;
}
export const FOREST_HIDDEN_LOCATION_TYPES = Object.freeze(new Set([4, 7, 9, 10, 12, 13]));

export function parkourDeps(entity, say = null, { hold = null } = {}) {
  return {
    enabled: () => parkourSwitchOn(),
    leap: () => madeRuleHere('runLeap') !== 'refused',
    inputs: () => {
      const most = maxFatigue(entity), cap = entityMaxEncumbrance(entity);
      return {
        climbing: skillValue(entity, SKILLS.Climbing),
        jumping: skillValue(entity, SKILLS.Jumping),
        khajiit: entity.race === 'Khajiit',
        enhanced: !!entity?.activeEffects?.some((a) => a.kind === 'climbing'),
        fatigue: most > 0 && Number.isFinite(entity.fatigue) ? entity.fatigue / most : 1,
        load: cap > 0 ? carriedWeight(entity) / cap : 0,
      };
    },
    tally: () => tallyMovementSkill(entity, SKILLS.Climbing),
    say,
    hold,
  };
}

export function createDetectFeed(entity, { entities = () => [], loot = () => [], feet = () => [0, 0, 0] } = {}) {
  const scan = createNearbyScan(() =>
    updateNearbyObjects(feet(), { entities: entities(), loot: loot() }));
  let markers = [];
  return {
    tick(dt) {
      if (!hasLiveDetector(entity)) {
        // With no detector the list is dropped so a later scan never resumes from a stale snapshot.
        if (markers.length) { scan.reset(); markers = []; }
        return markers;
      }
      markers = detectedMarkers(entity, scan.tick(dt));
      return markers;
    },
    get markers() { return markers; },
    reset() { scan.reset(); markers = []; },
    // scanNow bypasses the cadence and the live-detector gate, because dispel reads the list at cast time.
    scanNow() {
      return updateNearbyObjects(feet(), { entities: entities(), loot: loot() });
    },
  };
}

export const foeNearbyRecord = (f) => ({
  ref: f,
  pos: f?.ai?.feet,
  mobileType: f?.mobileType ?? f?.entity?.mobileType ?? 128,
  effectCount: (f?.entity?.activeEffects ?? []).filter((a) => !a.ended).length,
});

export const lootNearbyRecord = (p) => ({
  ref: p,
  pos: p?.pos,
  itemCount: (p?.items ?? []).length,
});

export const corpseNearbyRecords = (foes) => (foes ?? [])
  .filter((f) => !!f?.entity && !!(f.corpse ?? f.corpseBatch))
  .map((f) => lootNearbyRecord({
    pos: f.corpseMarker?.pos ?? f.ai?.feet ?? null,
    items: f.entity.items ?? [],
  }));

export const containerNearbyRecord = (c) => lootNearbyRecord({
  pos: c?.matrix ? [c.matrix[12], c.matrix[13], c.matrix[14]] : null,
  items: c?.items ?? [],
});

export const nearbyLootRecords = ({ piles = [], containers = [], foes = [], searched = [] } = {}) => [
  ...piles.map(lootNearbyRecord),
  ...containers.map(containerNearbyRecord),
  ...corpseNearbyRecords(foes),
  ...searched.map(searchedNearbyRecord),
];

export const searchedNearbyRecord = (sb) => lootNearbyRecord({
  pos: sb?.aabb ? [(sb.aabb.min[0] + sb.aabb.max[0]) / 2, (sb.aabb.min[1] + sb.aabb.max[1]) / 2, (sb.aabb.min[2] + sb.aabb.max[2]) / 2] : null,
  items: sb?.items ?? [],
});

// Lock is tested before open, as in classic: with both armed the door is locked to the holder's level.
export function doorSpellFor(entity) {
  const find = (k) => entity?.activeEffects?.find((a) => a.kind === k && !a.ended);
  const lock = find('lockArmed');
  const open = lock ? null : find('openArmed');
  const armed = lock ?? open;
  if (!armed) return null;
  return {
    kind: lock ? 'lock' : 'open',
    holderLevel: entity?.level ?? 1,
    // The Skeleton's Key skips the level test at interior doors only; the exterior door always checks the level.
    skeletonKey: castBySkeletonKey(armed.castByItem),
  };
}

// Reads Open directly, so an armed Lock does not hide an armed Open at a building door.
export function exteriorOpenSpellFor(entity) {
  const open = entity?.activeEffects?.find((a) => a.kind === 'openArmed' && !a.ended);
  return open ? { kind: 'open', holderLevel: entity?.level ?? 1 } : null;
}

export function consumeDoorSpell(entity, kind) {
  const want = kind === 'open' ? 'openArmed' : 'lockArmed';
  if (!entity?.activeEffects) return;
  const i = entity.activeEffects.findIndex((a) => a.kind === want);
  if (i >= 0) entity.activeEffects.splice(i, 1);
}

export function wireDoorSpells(actions, entity, say) {
  actions.onDoorSpell = (_o, kind, result) => {
    if (result?.alert) say?.(DOOR_SPELL_TEXT[result.alert] ?? '');
    consumeDoorSpell(entity, kind);
  };
}

export function applyMotorEffectFlags(player, entity, { waterSurfaceY = null, swimming = false } = {}) {
  player.waterSurfaceY = waterSurfaceY;
  // Classic cancels movement whenever the swimming flag changes, so it is written once per call.
  player.swimming = !!swimming;
  player.levitating = hasActiveEffect(entity, 'levitate') && !levitateWarded() || staffFly() || freeFlight();
  player.waterWalking = isEntityWaterWalking(entity);
  player.slowFalling = hasActiveEffect(entity, 'slowfall');
}

// Only a falling motor shifts fallStart; adding it unconditionally would corrupt a grounded motor's stale value.
export function adjustFallStart(player, y) {
  if (player.falling) player.fallStart += y;
}

export function offsetArrows(arrows, offset) {
  for (const a of arrows.arrows) {
    a.pos[0] += offset[0]; a.pos[1] += offset[1]; a.pos[2] += offset[2];
  }
}

export const POPULATED_LOCATION_TYPES = Object.freeze(new Set([0, 1, 2, 3, 5, 6, 8]));

export const populatesWanderingNpcs = (locationType) => POPULATED_LOCATION_TYPES.has(locationType);

export { NetRandom };

export const STAR_CHANCE = 0.004;
export const STAR_COLOR_INDICES = Object.freeze([16, 32, 74, 105, 112, 120]);

// Runs on the palette-index bitmap and mutates it in place; only indices 17 to 31 can become stars.
export function applyNightStars(bmp, random) {
  const data = bmp.data;
  if (!data) return bmp;
  for (let i = 0; i < data.length; i++) {
    const index = data[i];
    if (index > 16 && index < 32) {
      if (random.nextDouble() < STAR_CHANCE) {
        data[i] = STAR_COLOR_INDICES[random.next(0, STAR_COLOR_INDICES.length)];
      }
    }
  }
  return bmp;
}

export const WARDROBE_FALL_MOST = 75;
export const WARDROBE_FATIGUE_MOST = 50;
export function playerFallDamage(entity, distance) {
  const less = Math.min(WARDROBE_FALL_MOST, Math.max(0, Number(entity?._mods?.fallLess) || 0)) / 100;
  return Math.trunc(FALL_HP_PER_METRE * (distance - FALL_DAMAGE_THRESHOLD) * (1 - less));
}
// hurt is injected: the dungeon host routes damage through hurtPlayer, the exterior hosts assign health directly.
// BUNNYFALL (2026-12-09): `overworld` (the exterior hosts, wilds included): no fall costs health outdoors; a long fall
// lands with the hard-landing sound. Dungeons and interiors keep the classic damage.
export function applyFallLanding(entity, distance, { hurt = null, sound = null, inOutdoorWater = false, overworld = false } = {}) {
  // Classic returns before computing the fall distance, so a water landing costs no health and no hard-fall alert.
  if (inOutdoorWater) return;
  if (overworld) {
    if (distance > FALL_DAMAGE_THRESHOLD / 2) sound?.(SOUND.FallHard, FOOTSTEP_VOLUME);
    return;
  }
  if (distance > FALL_DAMAGE_THRESHOLD) {
    const dmg = playerFallDamage(entity, distance);
    // R5.5 (13 C11, GAP-04): a fall is the world's harm, not a spell (DEFENCE.KINDS env)
    withPlayerDamageKind('env', () => (hurt ? hurt(dmg) : hurtPlayer(entity, dmg)));
    flashPlayerDamage(dmg);
    sound?.(SOUND.FallDamage, FOOTSTEP_VOLUME);
  } else if (distance > FALL_DAMAGE_THRESHOLD / 2) {
    sound?.(SOUND.FallHard, FOOTSTEP_VOLUME);
  }
}

// Idempotent, so a host may call it unconditionally; audio and music play nothing until it runs.
export function ensureAudio(fetch = fetchBytes) {
  const sound = audio.ensure(fetch);
  const songs = music.ensure(fetch);
  const replacements = storedMusicNames()
    .then((names) => { if (setSoundReplacements(names, loadMusicFile)) audio.preloadReplacements?.(); return setMusicReplacements(names, loadMusicFile); })
    .catch(() => 0);
  // The guild, travel, quest-list, and art installs run before the faction dictionary and archives load.
  installBunnyGuilds();
  registerBunnyMembership();
  installImmersiveTravel();
  installDetailedShipsArt();
  installForaging();
  installFishers();   // Fishing NPCs (src/characters/fishers/)
  installWarmAshesShips();
  installEmperorMemorial();
  registerHonorShopArt();
  registerBuiltDecor();   // the royal and home pieces, so a placed one draws before any decorator scan
  registerCallingArt();   // the Company calling doors, rooms and keepers (guilds/callingInstall.js)
  installBunnyNpcArt();
  installWalkerArt();   // redrawn walking townsfolk (src/characters/walkerArt.js)
  installDiverseWeaponsIcons();
  installRoleplayRealismItems();
  installRoleplayRealism();
  installCromwarkRoster();
  installWererat();
  installFortPeopleIfOn();   // Forts of Daggerfall: the forts' people, the heads, the Bounty Warden (mods/forts/people/)
  installBestiary();   // the bestiary kit's enemies (src/bestiary/), the Magebreaker Sentinel first
  installSifrit();
  installEnemyExpansion();
  const textures = registerTextureStore().catch(() => 0);
  const studio = installStudioArt().catch(() => 0);
  installRaidingParties();
  installSmithing();
  // Loot hooks draw in install order: Foraging's, smithing's, then healing supply, with the rest items last.
  installHealingSupply();
  installRestItemLoot();
  installScrollLoot();
  installCrossbowLoot();
  installHeavyGear();
  installGadgets();
  installDruids();
  installCooking();
  const morrowind = registerMorrowindData().catch(() => 0);
  return Promise.all([sound, songs, replacements, textures, studio, morrowind]);
}

export const RAINY_FOG_DENSITY = 0.003;

export const GRAY_FOG_COLOR = Object.freeze([0.5, 0.5, 0.5]);

// Fog is gray only for exponential fog denser than rain, as in classic; every other fog takes the sky color.
export function outdoorFogColor(fogSettings, skyClearColor) {
  if (fogSettings.mode === 'exp' && fogSettings.density > RAINY_FOG_DENSITY) {
    return GRAY_FOG_COLOR;
  }
  return skyClearColor;
}

export const MASTERY_TEXT_ID = 4020;

export function raisePlayerSkills(entity, { say = () => {}, onLevelUp = null, rolls = Math.random,
  lines = null, box = null,
  ask = null } = {}) {
  // The mastery box and the level-up sheet are presented inside the skill loop, in classic order.
  // A single-slot host then shows the sheet over the box instead of the box replacing the sheet.
  let windowed = false;
  const levelUpHook = onLevelUp ? (e) => { windowed = true; return onLevelUp(e); } : null;
  const raised = raiseSkills(entity, Math.floor(ownMinutes()), rolls, levelUpHook,
    (id) => {
      windowed = true;
      // rows is a thunk so the text record is read only on the lane that shows it.
      announceMastery(id, { box, rows: () => expandRowValues(plainLines(lines?.(MASTERY_TEXT_ID)), null) });
      audio.playOneShot(SOUND.ArenaFanfareLevelUp, 1);
    },
    (id) => { const v = displaySkillValue(entity, id); tellDiary('skill', { id, value: v }); announceSkillRaise(id, v, { say }); },
    (id, ms) => {
      tellDiary('skill', { id, value: ms.at, title: ms.title });
      announceSkillMilestone(id, ms, { say });
      audio.playOneShot(SOUND.ArenaFanfareLevelUp, 1);
    }) ?? [];
  const due = ask && !windowed ? masterSkillsBoxDue(entity) : null;
  const pick = ask && !windowed && due !== 'offer' ? nextMasteryChoice(entity) : null;
  if (pick != null) {
    (entity.masteryPrompted ??= []).push(pick);
    const intro = due === 'info' ? [...MASTER_SKILLS_INTRO_ROWS] : [];
    if (due === 'info') entity.masterSkillsInfoSeen = true;
    ask([...intro, ...masteryChoiceRows(entity, pick, SKILL_NAMES)],
      () => { const r = masterSkill(entity, pick, SKILL_NAMES); say(r.text); if (r.ok) audio.playOneShot(SOUND.ArenaFanfareLevelUp, 1); },
      () => say(`You can still master ${SKILL_NAMES[pick]} later in your skill screen.`));
  } else if (due === 'info') {
    entity.masterSkillsInfoSeen = true;
    ask([...MASTER_SKILLS_INFO_ROWS], null, null, { okOnly: true });
  } else if (due === 'offer') {
    entity.masterSkillsAsked = true;
    ask([...MASTER_SKILLS_OFFER_ROWS],
      () => { say(setMasterSkills(entity, true).text); audio.playOneShot(SOUND.ArenaFanfareLevelUp, 1); },
      () => say(MASTER_SKILLS_DECLINED_TEXT));
  } else {
    const path = ask && !windowed ? nextPathChoice(entity) : null;
    if (path) {
      entity.pathPrompted = true;
      const open = pathChoices(entity);
      if (open.length > 1) ask(pathsOpenRows(open, { growth: true }), null, null, { okOnly: true });
      else {
        ask(pathChoiceRows(entity, path.id),
          () => { const r = choosePath(entity, path.id); say(r.text); if (r.ok) { computeEntityMods(entity); audio.playOneShot(SOUND.ArenaFanfareLevelUp, 1); } },
          () => say(pathDeclinedGrowthText()));
      }
    } else {
      // R6.2b (M15): a former martial path holder is told once that the path is retired and what came back.
      const retired = ask && !windowed && isMartialPathId(entity.martialRetired) ? entity.martialRetired : null;
      if (retired) {
        entity.martialRetired = null;
        ask(martialRetiredRows(retired), null, null, { okOnly: true });
      }
    }
  }
  return raised;
}

// TEXT.RSC rows are { text, center } records and the windows iterate strings, so rows are flattened here.
export const plainLines = (rows) => (rows?.length
  ? rows.map((r) => (typeof r === 'string' ? r : (r?.text ?? '')))
  : null);

export function createPlayerTicker(entity, { say = () => {}, onLevelUp = null, onExhausted = null,
  // Defaults to inside, the refusing answer, so a host that cannot say where the player is delivers no letter.
  isInside = () => true,
  survivalEnv = null } = {}) {

  const sinks = {
    hurt: (n, a = null) => hurtPlayer(entity, n, a?.bundleDuel ? { spare: duelSpare } : undefined),
    heal: (n) => { if (n > 0) entity.health = Math.min(entity.maxHealth ?? Infinity, (entity.health ?? 0) + n); },
    drainMagicka: (n) => { if (n > 0) entity.magicka = Math.max(0, (entity.magicka ?? 0) - n); },
    restoreMagicka: (n) => { if (n > 0) entity.magicka = Math.min(entity.maxMagicka ?? Infinity, (entity.magicka ?? 0) + n); },
    drainFatigue: (n, a = null) => {
      if (a?.bundleDuel) n = Math.min(n, Math.max(0, (entity.fatigue ?? 0) - 1));
      if (n <= 0) return;
      entity.fatigue = clampFatigue(entity, (entity.fatigue ?? 0) - n);
      if (entity.fatigue <= 0 && (entity.health ?? 0) > 0) onExhausted?.();
    },
    restoreFatigue: (n) => { if (n > 0) entity.fatigue = Math.min(maxFatigue(entity), (entity.fatigue ?? 0) + n); },
    say,
  };
  const subscribers = [];
  if (survivalEnv) installSurvivalGate(registerPreventRestCondition, () => entity, survivalEnv);
  // A raise from inside a round waits here and walks as soon as the current window is done.
  let _raiseWaiting = false;
  const DEFERRED_WALKS_MAX = 4;
  const tickOnce = (dt, activity, realSeconds, raiseMinutes) => {
    const r = tickPlayerMinutes({
      entity, classicMinutes: worldMinutes(), dt, sinks, activity, realSeconds, raiseMinutes,
      fatigueMultiplier: fatigueLossMultiplierFor(entity),
      say, inside: isInside(),
      survival: survivalFeed(entity, survivalEnv?.() ?? null, { say }),
    });
    setWorldMinutes(r.classicMinutes);
    for (const fn of subscribers) fn(r.magicRoundWindow.from, r.magicRoundWindow.to, dt);
    return r;
  };

  return {
    get classicMinutes() { return worldMinutes(); },
    get ownMinutes() { return ownMinutes(); },
    subscribe(fn) {
      subscribers.push(fn);
      return () => { const i = subscribers.indexOf(fn); if (i >= 0) subscribers.splice(i, 1); };
    },
    get sinks() { return sinks; },
    tick(dt, activity = { running: false, runningTally: false, swimming: false }, realSeconds = dt, raiseMinutes = 0) {
      const r = tickOnce(dt, activity, realSeconds, raiseMinutes);
      for (let n = 0; _raiseWaiting && !tickInFlight() && n < DEFERRED_WALKS_MAX; n++) { _raiseWaiting = false; tickOnce(0, undefined, 0, 0); }
      return r;
    },
    // Runs the same tick over the equivalent dt; the once-per-minute fatigue drain still fires once across a jump.
    advance(minutes) {
      if (!(minutes > 0)) return null;
      // Raised inside a tick, the hour only moves the character's clock; the next tick walks it later.
      if (sharedClockOn()) { if (tickInFlight()) { advanceOwnMinutes(minutes); _raiseWaiting = true; return null; } return this.tick(0, undefined, 0, minutes); }
      // The dt below is made-up game time: a jump spends no real seconds, so the real-time timers get 0.
      noteSkippedSpan(worldMinutes(), worldMinutes() + minutes);
      return this.tick(minutes / CLASSIC_MINUTES_PER_SECOND, undefined, 0);
    },
  };
}

/**
 * @param {object} ticker
 * @param {Function[]} pools
 * @param {Function} sinksFor
 */
export function subscribeFoePools(ticker, pools, sinksFor) {
  return ticker.subscribe((from, to, dt) => {
    for (const pool of pools) {
      for (const f of pool() ?? []) {
        if (f?.dead && !f.puppet) f.corpsePrefab?.rounds?.(from, to);
        if (!f || f.dead || !f.entity || f.puppet) continue;
        const sinks = sinksFor(f, false);
        runMagicRoundsFor(f.entity, from, to, { sinks });
        killIfAnyLiveStatZero(f.entity, sinks, dt);
      }
    }
  });
}

/**
 * @param {object} entity
 * @param {number} gameMinutes
 * @param {object} [activity]
 */
export function sensesContext(entity, gameMinutes, { movingLessThanHalfSpeed = true, candidates = null, playerEntity = null, insideDungeonCastle = false, playerHeight = CAPSULE_HEIGHT, playerCrouching = false, wildUnaware = null } = {}) {
  entity.stealthCheckBox = entity.stealthCheckBox ?? { minute: -1 };
  return {
    gameMinutes: Math.floor(gameMinutes),
    playerStealth: skillValue(entity, SKILLS.Stealth),
    movingLessThanHalfSpeed,
    playerBlending: isBlending(entity),
    playerInvisible: isInvisible(entity),
    playerShade: isAShade(entity),
    playerUnseen: entity.staffHidden === true,
    sharedStealth: entity.stealthCheckBox,
    tallyStealth: () => tallySkill(entity, SKILLS.Stealth),
    candidates,
    insideDungeonCastle,
    playerHeight,
    playerCrouching,
    wildUnaware,
    playerEntity: playerEntity ?? entity,
  };
}

export function fatigueLossMultiplierFor(entity) {
  return careerTartFatigueLoss(entity) * (1 - Math.min(WARDROBE_FATIGUE_MOST, Math.max(0, Number(entity?._mods?.fatigueLess) || 0)) / 100);
}
function careerTartFatigueLoss(entity) {
  const tart = dishStaminaFactor(entity);
  if (!hasSpecialAbility(entity?.career, SPECIAL_ABILITY.Athleticism)) return 1.0 * tart;
  return (entityImprovedAthleticism(entity) ? 0.8 : 0.9) * tart;
}

// The hold is taken only once the video is ready, so the death screen keeps drawing while it loads.
// A watchdog bounds the wait and the finally always navigates to the menu.
/**
 * @param {object} [opts]
 * @param {boolean} [opts.fm]
 */
export const DEATH_VIDEO_WATCHDOG_MS = 30000;
export async function loadDeathVideo() {
  const [{ playVideo }, { getBytes }] = await Promise.all([
    import('../ui/videoPlayer.js'),
    import('./dataSource.js'),
  ]);
  return { playVideo, bytes: await getBytes('ANIM0012.VID') };
}
export async function playDeathVideo(renderer, ready = () => {}, load = loadDeathVideo) {
  const { playVideo, bytes } = await load();
  ready();
  // Nothing may await between ready() and playVideo.
  return playVideo(renderer.canvas, renderer, bytes);
}
// The watchdog wins a race, not a cancellation, so the load can still settle after the finally.
// closed makes a late ready() a no-op, so no hold can outlive its release.
export async function endRunToTitleMenu(renderer, { play = playDeathVideo, watchdogMs = DEATH_VIDEO_WATCHDOG_MS, setTimer = (fn, ms) => setTimeout(fn, ms) } = {}) {
  let releaseFrame = null;
  let closed = false;
  const ready = () => { if (!closed) releaseFrame ??= holdFrame(); };
  try {
    await Promise.race([
      play(renderer, ready),
      new Promise((resolve) => setTimer(() => resolve('watchdog'), watchdogMs)),
    ]);
  } catch (e) {
    console.warn('[death] ANIM0012.VID unavailable - skipping the death video:', e?.message ?? e);
  } finally {
    closed = true;
    releaseFrame?.();
    exitToTitleMenu();
  }
}

export function wireInfectionVideos(renderer, { textAt = null, factionDict = null, transferToCemetery = null, cancelRest = null } = {}) {
  return setInfectionHost({
    transferToCemetery,
    cancelRest,
    // nowMinutes is read after the clock raise, because the curse start stamps the moved clock.
    nowMinutes: () => Math.floor(ownMinutes()),
    playVideo(name, onClose) {
      // playVideo owns the frame loop, so it starts off the tick's frame and the host holds until it ends.
      const releaseFrame = holdFrame();
      Promise.resolve().then(async () => {
        try {
          const { playVideo } = await import('../ui/videoPlayer.js');
          const { getBytes } = await import('./dataSource.js');
          const played = await playVideo(renderer.canvas, renderer, await getBytes(name), { endOnAnyKey: false });
          if (typeof window !== 'undefined') (window.__infectionVideos ??= []).push({ name, played });
        } catch (e) {
          console.warn(`[infection] ${name} unavailable - skipping the video:`, e?.message ?? e);
        } finally {
          // The hold is released before onClose so the world runs again when the lifecycle moves.
          releaseFrame();
        }
        onClose();
      });
    },
    raiseTime: (seconds) => { setSyntheticTimeIncrease(true); return advanceOwnMinutes(seconds / 60); },
    messageBox: (id) => {
      const lines = plainLines(textAt?.(id));
      if (lines?.length) messageBox(lines);
    },
    clanOf: (regionIndex, entity = null) => {
      const dict = entity?.factionRep?.dict ?? (typeof factionDict === 'function' ? factionDict() : factionDict);
      const province = dict && regionIndex >= 0 ? findFactions(dict, { type: FACTION_TYPES.Province, region: regionIndex })[0] : null;
      return vampireClanForFaction(province);
    },
    hourNow: () => Math.floor((skyMinutes() % MINUTES_PER_DAY) / 60),
  });
}

// The token is a generation counter: a host claims it at boot and stops looping once anyone claims after it.
let _frameGeneration = 0;
export function claimFrame() { syncLoading(false); return ++_frameGeneration; }
export const frameAlive = (token) => token === _frameGeneration;

// The hold is a counter: a held host neither simulates nor draws, and unlike claimFrame its loop survives.
let _frameHold = 0;
export function holdFrame() {
  _frameHold++;
  stepAsideLoading(true);
  let released = false;
  return () => { if (released) return; released = true; _frameHold = Math.max(0, _frameHold - 1); if (!_frameHold) stepAsideLoading(false); };
}
export const frameHeld = () => _frameHold > 0;

let _beforeTitleExit = null;
export function setBeforeTitleExit(fn) { _beforeTitleExit = typeof fn === 'function' ? fn : null; }
let _realmSaveSink = null;
export function setRealmSaveSink(fn) { _realmSaveSink = typeof fn === 'function' ? fn : null; }
export const realmSaveSink = () => _realmSaveSink;

export function exitToTitleMenu() {
  claimFrame();
  if (_beforeTitleExit) { const f = _beforeTitleExit; _beforeTitleExit = null; Promise.resolve().then(f).catch(() => {}).finally(() => exitToTitleMenu()); return; }
  releaseUnloadGuard();
  console.log('[menu] returning to the title menu ->', typeof location !== 'undefined' ? location.pathname : '(no location)');
  if (typeof location !== 'undefined') location.href = location.pathname;
}

export function createMusicDirector({ fm = null, play = null, stop = null, playing = null } = {}) {
  const isPlaying = playing ?? (() => music.playing);
  let _lastEnvironment = null;
  // Read once at construction, as classic swaps the playlists once at start; a later toggle waits for a reboot.
  const useFm = fm === null ? getBool('Audio', 'AlternateMusic') : fm;
  const manager = new SongManager({
    play: play ?? ((name) => music.playFrom([name], { gameDays: 0 })),
    stop: stop ?? (() => music.stop()),
    fm: useFm,
  });
  return {
    manager,
    update(base, overlay = null) {
      const merged = { ...base, ...(overlay ?? {}) };
      // An unresolvable temple writes no environment, so the previous one holds; a pure function cannot skip it.
      const held = holdEnvironment(musicEnvironment(merged), _lastEnvironment);
      _lastEnvironment = held;
      const environment = festivalEnvironment(held, merged.festival === true);
      if (typeof window !== 'undefined') {
        window.__musicCtx = { environment, overlay: overlay !== null };
      }
      return manager.update({
        environment,
        weather: merged.weather ?? 'sunny',
        night: Boolean(merged.night),
        gameDays: merged.gameDays ?? 0,
        locationIndex: merged.locationIndex ?? -1,
        arrested: Boolean(merged.arrested),
        dungeonKey: merged.dungeonKey ?? null,
      }, { songEnded: !isPlaying() });
    },
  };
}

// 'swing' lets this host's weapon rig own the drag, 'modal' leaves it to a mode host without turning the camera,
// and 'look' turns the camera.
export function routeMouseDrag({ walkMode, buttons, keys = null, mode = 'exterior',
  swingMode = getInt('Controls', 'WeaponSwingMode', 0, 2) } = {}) {
  // Only Gesture mode lets a held swing button eat the drag; the click swing modes keep looking.
  if (!walkMode || swingMode !== 0 || !swingHeld(buttons, keys)) return 'look';
  return mode === 'exterior' ? 'swing' : 'modal';
}


export function restVitals(entity, { day = false, inside = true } = {}) {
  entity.health = Math.min(entity.maxHealth, entity.health + healthRecoveryRate(entity, { day, inside }));
  entity.fatigue = Math.min(maxFatigue(entity), (entity.fatigue ?? 0) + fatigueRecoveryRate(maxFatigue(entity)));
  entity.magicka = Math.min(entity.maxMagicka ?? Infinity, (entity.magicka ?? 0) + spellPointRecoveryRate(entity));
  tallySkill(entity, SKILLS.Medical);
  surfacePlayer();
  return restFullyHealed(entity);
}

export const restFullyHealed = (entity) =>
  entity.health === entity.maxHealth
  && (entity.fatigue ?? 0) === maxFatigue(entity)
  && ((entity.magicka ?? 0) === (entity.maxMagicka ?? 0)
    || (hasSpecialAbility(entity.career, SPECIAL_ABILITY.NoRegenSpellPoints) && !restIgnoresNoRegen()));

const pressedBedKind = () => REST_KIND.Bed;
export function createRestDeps(entity, opts = {}) {
  const {
    say = () => {}, onLevelUp = null, day = () => false, inside = () => true,
    box = null,
    ask = null,
    place = null,
    restKind = () => REST_KIND.Rough,
    restPoint = null, ...rest
  } = opts;
  const camp = rest.camp ?? null;
  let _kind = REST_KIND.Rough;
  let _place = REST_KIND.Rough;
  let _rules = null;
  let _roughHours = 0;
  let _roughCarry = { health: 0, fatigue: 0, magicka: 0 };
  let _restKindOverride = null, _draughtFrom = null;
  let _channel = null;
  let _spot = REST_KIND.Rough;
  const out = {
    setResting: (b) => {
      entity.isResting = !!b;
      _channel = null;
      if (b) {
        _rules = survivalRules();
        _place = (_restKindOverride ?? (out.bedPressed ? pressedBedKind : restKind))();
        _kind = _rules ? _place : REST_KIND.Bed; _roughHours = 0;
        _spot = _place;
        if (_rules && _place === REST_KIND.Rough && draughtTaken(entity) && (!sharedClockOn() || nightDue(entity, ownMinutes()))) { _place = REST_KIND.Bed; _kind = REST_KIND.Bed; _draughtFrom = ownMinutes(); }
        _roughCarry = { health: 0, fatigue: 0, magicka: 0 };
      }
      if (!b && _roughHours > 0 && stiffen(entity, ownMinutes(), REST_KIND.Rough, _rules)) { say(REST_TEXT_SURVIVAL.stiff); _roughHours = 0; }
      else if (!b && _roughHours > 0 && _rules && sleepStage(entity.survival?.sleepDebt ?? 0) !== 'rested') { say(REST_TEXT_SURVIVAL.sleptPoorly); _roughHours = 0; }
      entity.restKind = b ? _place : null;
      entity.restAsks = b ? restCost(_kind, _rules).encounters : null;
      if (!b) { _restKindOverride = null; if (_draughtFrom != null && ownMinutes() - _draughtFrom >= DRAUGHT_SPENT_MINUTES) spendDraught(entity); _draughtFrom = null; }
      if (!b) camp?.close?.();
    },
    setLoitering: (b) => { entity.isLoitering = !!b; },
    // Any dep a host passes reaches the window through the spread; only the composed deps below override its key.
    ...rest,
    restPlace: place ?? rest.restPlace ?? undefined,
    // A boss fight the foe pools do not hold (the Orrery Heart, Sifrit's court) counts as enemies nearby (bossFight.js).
    enemiesNearby: () => bossFightOn() || !!(rest.enemiesNearby?.() ?? false),
    // Placed after the spread so a host key cannot shadow it; it writes the variable setResting reads.
    overrideRestKind: (fn) => { _restKindOverride = fn ?? null; },
    preventedRestMessage: getPreventedRestMessage,
    onRestFinished: () => raisePlayerSkills(entity, { say, onLevelUp, lines: rest.endLines, box, ask }),
    tickVitals: () => {
      if (_kind === REST_KIND.Rough) _roughHours++;
      const healed = restHour(entity, _kind, () => restVitals(entity, { day: day(), inside: inside() }), _roughCarry, _rules);
      return healed;
    },
    fullyHealed: () => restFullyHealed(entity),
    sharedMinutes: () => (sharedClockOn() ? skyMinutes() : null),
    dead: () => entity.health <= 0,
    vitals: () => ({
      health: entity.health, maxHealth: entity.maxHealth,
      fatigue: Math.round((entity.fatigue ?? 0) / 64), magicka: entity.magicka ?? 0,
    }),
    // townTalk.lines answers row objects while the rest window iterates strings, so the rows are flattened here.
    endLines: (id) => plainLines(rest.endLines?.(id)),
  };
  out.restAct = () => {
    if (litCandle(entity)) return { point: { kind: 'candle', where: 'candle' }, night: false, meditate: true, channelSeconds: REST_CHANNEL_SECONDS };
    if (!sharedClockOn()) return null;
    const point = out.bedPressed ? { kind: REST_KIND.Bed, where: null } : (restPoint?.() ?? null);
    return { point, night: nightDue(entity, ownMinutes()), channelSeconds: point?.channelSeconds ?? REST_CHANNEL_SECONDS };
  };
  out.restMeditate = () => {
    const text = meditate(entity);
    surfacePlayer();
    return { textId: null, text: text ?? REST_ACT_TEXT.shortRest, enemyBroke: false, died: false };
  };
  out.snuffCandle = () => snuffCandle();
  out.placeKind = () => restKind();
  out.restNight = ({ rentedHours = -1, carried = false } = {}) => {
    const room = out.restPlace?.()?.room ?? null;
    roomNightsLeft(room, ownMinutes());
    const spot = carried ? null : _spot;
    const { result, hours } = runRestNight(out, { rentedHours });
    if (hours > 0) stampNight(entity, ownMinutes());
    const cut = !!result?.rentExpired && hours < NIGHT_HOURS;
    if (!result?.died && !result?.enemyBroke && !result?.prevented && !cut) {
      topUpRest(entity, _kind, _rules, { night: true, maxFatigueOf: maxFatigue });
      if (!result?.rentExpired) spendRoomNight(room, ownMinutes());
      out.onNightSlept?.();
      if (!carried) heardNight(spot);
    }
    surfacePlayer();
    return result;
  };
  out.camp = camp;
  out.restCampNight = (theirs, night = nightDue(entity, ownMinutes())) => {
    const kind = carriedRestKind(restKind(), theirs);
    let r = null;
    quietNights(() => {
      if (kind) _restKindOverride = () => kind;
      out.setResting(true);
      r = night ? out.restNight({ carried: true }) : out.restShort();
    });
    return r;
  };
  out.restShort = () => {
    topUpRest(entity, _kind, _rules, { night: false, maxFatigueOf: maxFatigue });
    sleepShortRest(entity, _kind, _rules, Math.floor(ownMinutes()));
    surfacePlayer();
    const left = nightRealMinutesLeft(entity, ownMinutes());
    return { textId: null, text: REST_ACT_TEXT.shortRest, extra: left > 0 ? REST_ACT_TEXT.nextNight(left) : null, enemyBroke: false, died: false };
  };
  out.restChannelOpen = () => { _channel = openChannelHeal(entity, _kind, _rules, { maxFatigueOf: maxFatigue }); };
  out.restChannelHeal = (frac) => stepChannelHeal(entity, _channel, frac);
  return out;
}

// Enchant effects reach enemies in every live mode's pool, as one scene database does in classic.

export function liveEnchantFoes(mode, dungeonCtx, exteriorPool, insidePool) {
  if (mode === 'dungeon') return dungeonCtx?.foes ?? [];
  if (mode === 'interior') return insidePool?.() ?? [];
  if (mode === 'exterior') return exteriorPool?.() ?? [];
  return [];
}

export function liveCastEngine(mode, dungeonCtx, own) {
  return (mode === 'dungeon' ? dungeonCtx?.castEngine : null) ?? own;
}

// Routed by pool membership alone; the mode is not consulted.
export function liveEnchantFoeSinks(foe, dungeonCtx, exteriorSinks, insidePool, insideSinks, fromPlayer = true) {
  const host = enchantFoeHost(foe, dungeonCtx, insidePool);
  if (host === 'dungeon') return dungeonCtx.foeSinksFor(foe, fromPlayer);
  if (host === 'inside') return insideSinks(foe, fromPlayer);
  return exteriorSinks(foe, fromPlayer);
}

// Asked dungeon first: insideFoes() answers the dungeon's own pool while a dungeon is mounted.
export function enchantFoeHost(foe, dungeonCtx, insidePool) {
  if (dungeonCtx?.foes?.includes(foe)) return 'dungeon';
  if (insidePool?.()?.includes(foe)) return 'inside';
  return 'exterior';
}

// The array is reused while its entries are unchanged, so readers must not modify it.
export function liveCandidates(list, keep) {
  let held = [];
  return (extra = null) => {
    let n = 0, same = true;
    for (const f of list) if (keep(f)) { if (held[n] !== f) same = false; n++; }
    if (!same || n !== held.length) held = list.filter(keep);
    return extra?.length ? [...held, ...extra] : held;
  };
}
