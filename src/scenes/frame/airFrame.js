import { createGrassField, LAB_GRASS, pieceIndex } from '../../render/labGrass.js';
import { canopyAt } from '../../render/forestFloorGlsl.js';
import { terraceLiftLocal } from '../../world/city/terraceBuild.js';
import { curtainsOf } from '../../render/rainCurtains.js';
import { floraSwayOn } from '../../weather/windDrive.js';
import { getPref } from '../../ui/uiPrefs.js';
import { hazeFrameSettings } from '../../weather/heatHaze.js';
import { meterFor } from '../../render/perfMeter.js';
import { PUDDLE_RECORDS, puddleWetAt } from '../../world/puddleMask.js';
import { SCALED_OCEAN_ELEVATION, STREAMING_TERRAIN_SCALE, TERRAIN_SIZE } from '../../world/terrainSampler.js';
import { SEASON } from '../../world/climateSwaps.js';
import { surfaceHeightAt, surfaceNormalAt, TERRAIN_TILE_DIM } from '../../world/terrainSurface.js';
import { WATER_DRAW_MASK_TABLE, waterCorners } from '../../world/waterCorners.js';
import { wispsOn } from '../../render/windWisps.js';
import { timeScale as worldTimeScale } from '../../world/timeScale.js';
import { wasteGroundCoverStands } from '../../world/wild/cromwarkWaste.js';
import { keepOffRock } from '../../world/rockPaint.js';
import { riversOnField, waterNear } from '../../world/riverField.js';
import { fortGroundAt } from '../../world/forts/fortPixel.js';

/** @param {any} shared */
export function createAirFrame(shared) {
  const {
    _fr, _tvFootMemo, atmosphere, bannerPass, bannersHung, boltsGl, borderGround, built, cam, cityGuards,
    drawVeiledPeerBodies, droppedLoot, duelRingsNow, duelWall, eliteDungeonPresence, eventPillar, exteriorFoes, fieldCellsHere,
    floorRecords, folkStreet, gamePaused, gatePool, grassDensity, grassNormalScratch, grassRecords, groundMeanColour,
    groundPuddles, hallBanners, hazeGl, hcc, heatHaze, jungleFloor, forestFloor, labGrass, lootLines, maps, navalCrew, npcMarks,
    player, playerTravelPixel, raidSmoke, rainCurtains, renderer, riteHost, rockPaint, sand, sdHost, sdOmenNow, sdOmenPassOf,
    seatBanners, shipFlagPass, shipFlags, sky, snowCover, starfall, state, streetPeople, tvGroundAt, tvGroundGenNow,
    walkMode, windfall, wisps, worldAddons, wxEye32, yardCull,
  } = shared;
  // The grass callbacks read this frame's state from here, so none is rebuilt per frame.
  const gf = { ex: 0, ez: 0, near: null, index: null, bare: null };
  const _eye32 = new Float32Array(3);
  const _cam32 = new Float32Array(3);
  const sea = SCALED_OCEAN_ELEVATION * STREAMING_TERRAIN_SCALE + 0.5;
  const nearPieces = () => (gf.near ??= [...built.values()].filter((p) => p._stride === 1 && p.tilemapBytes && (snowCover.on || p.season !== SEASON.Winter)));
  const pieceAt = (x, z) => (gf.index ??= pieceIndex(
    nearPieces().map((p) => ({ p, t: state.pixelTranslation(p.px, p.py, [0, 0, 0]), grass: grassRecords.get(p.groundArchive) })),
    TERRAIN_SIZE))(x, z);
  const grassKeepGround = (x, z, floor = false) => {
    const hit = pieceAt(x, z);
    if (!hit) return null;
    const { p, t, grass } = hit;
    const lx = x - t[0]; const lz = z - t[2];
    const light = p.lighthouseGround;
    if (light && Math.abs(lx - light.x) <= light.hx && Math.abs(lz - light.z) <= light.hz) return null;
    if (p.wasteR && !wasteGroundCoverStands(p.wasteR, p.px, p.py, lx, lz)) return null;
    const tx = Math.floor(lx / 6.4); const tz = Math.floor(lz / 6.4);
    const ti = tz * TERRAIN_TILE_DIM + tx;
    const byte = p.tilemapBytes[ti];
    const rec = byte >> 2;
    const ga = p.ecoGround ? borderGround(p, lx, lz) : p.groundArchive;
    const g = ga === p.groundArchive ? grass : grassRecords.get(ga);
    // Forts of Daggerfall: bare paths, and a yard the floor carpets keep out of (world/forts/fortPixel.js fortGroundAt)
    const fortGround = p.fort?.ground ? fortGroundAt(p.fort.ground, lx - p.fort.origin[0], lz - p.fort.origin[2]) : null;
    if (fortGround === 'path' || (floor && fortGround === 'yard')) return null;
    if (rec === 0 || !(floor ? floorRecords.get(ga) : g)?.has(rec) || (!floor && !fortGround && (jungleFloor?.claims(x, z) || forestFloor?.claims(x, z)))) return null;
    if (p.paths?.[ti]) return null;
    if (p.wodSite && tx >= p.wodSite.xMin && tx < p.wodSite.xMax && tz >= p.wodSite.yMin && tz < p.wodSite.yMax) return null;
    if (gf.bare && (x - gf.bare.x) * (x - gf.bare.x) + (z - gf.bare.z) * (z - gf.bare.z) <= gf.bare.r * gf.bare.r) return null;
    if (waterCorners(byte, WATER_DRAW_MASK_TABLE)) {
      const puddle = PUDDLE_RECORDS.includes(rec) ? groundPuddles.get(ga)?.[rec] : null;
      if (!puddle || puddleWetAt(puddle, byte, lx / 6.4 - tx, lz / 6.4 - tz)) return null;
    }
    const h = surfaceHeightAt(p.samples, lx, lz, p._stride ?? 1) + (p.terraces ? terraceLiftLocal(p.terraces, lx, lz) : 0);
    if (h <= sea) return null;
    if (riversOnField() && waterNear(p.px * 128 + lx / 6.4, (500 - p.py) * 128 + lz / 6.4, 0.75)) return null;
    if (snowCover.on && snowCover.buries(p, lx, lz, h + t[1])) return null;
    return h + t[1];
  };
  const grassGround = (x, z) => {
    const hit = pieceAt(x, z);
    if (!hit) return null;
    const { p, t } = hit;
    const lx = x - t[0]; const lz = z - t[2];
    const tx = Math.floor(lx / 6.4); const tz = Math.floor(lz / 6.4);
    const rec = p.tilemapBytes[tz * TERRAIN_TILE_DIM + tx] >> 2;
    return groundMeanColour.get(p.ecoGround ? borderGround(p, lx, lz) : p.groundArchive)?.[rec] ?? null;
  };
  const grassSlope = (x, z) => {
    const hit = pieceAt(x, z);
    if (!hit?.p.groundNormals) return null;
    const { p, t } = hit;
    return surfaceNormalAt(p.groundNormals, x - t[0], z - t[2], grassNormalScratch);
  };
  const grassCanopy = (x, z) => { const hit = pieceAt(x, z); return hit?.p.floor ? canopyAt(hit.p.floor.lat, x - hit.t[0], z - hit.t[2]) : 0; };
  const grassKeep = rockPaint ? keepOffRock(grassKeepGround, grassSlope) : grassKeepGround;
  const grassKeepFloor = (x, z) => grassKeep(x, z, true);
  const grassForestArchive = (x, z) => { const hit = pieceAt(x, z); return hit?.p.floor ? hit.p.forest?.archive ?? null : null; };
  const grassStats = () => ({ blades: labGrass.count, drawn: labGrass.drawn, vertsPerBlade: labGrass._meadow ? labGrass.vertsCards : labGrass._oneQuad ? labGrass.vertsFar : labGrass.verts, nearPixels: nearPieces().length, cells: shared.labGrassField?.live.size ?? 0, slots: shared.labGrassField?.slots ?? 0,
    perCell: labGrass.perCell, range: LAB_GRASS.range, height: LAB_GRASS.height, verts: labGrass.verts,
    held: labGrass.slotCount ? labGrass.slotCount.reduce((a, b) => a + b, 0) : null, floor: jungleFloor && { on: jungleFloor.on, cells: jungleFloor.field?.live.size ?? 0, blades: jungleFloor.renderer?.count ?? 0, drawn: jungleFloor.renderer?.drawn ?? null }, forest: forestFloor && { archive: forestFloor.archive, on: forestFloor.on, cells: forestFloor.field?.live.size ?? 0, blades: forestFloor.renderer?.count ?? 0, drawn: forestFloor.renderer?.drawn ?? null, here: grassCanopy(gf.ex, gf.ez) } });
  function frameAirPhase(now, dt) {
    _eye32.set(_fr.mwv.eye);
    const { tvf, mwv, proj, view, minute, enhancedFront, fx, wd, windClock, bbUp, camRight } = _fr;
    const _dwAirOff = !!shared._dwFogP?.under;
    const _dwPrecipOff = _dwAirOff;
    // Weather boxes wrap round the eye the view is drawn from (mwv.eye), not cam.pos, which stays on the head
    // under the travel view and a third-person camera.
    const wxEye = mwv.eye;
    // Precipitation writes no depth, so it draws once the opaque world is whole, after the grass and banners.
    const drawFalling = () => {
      wxEye32[0] = wxEye[0]; wxEye32[1] = wxEye[1]; wxEye32[2] = wxEye[2];
      const precipShown = enhancedFront ? fx.shown : shared.precipMode;
      if (precipShown === 'sand') {
        if (sand && !_dwPrecipOff) {
          sand.draw({ on: true, strength01: fx.intensity, windV: wd.windV, step: wd.step, gust: wd.gust }, proj, view, wxEye32, now / 1000);
          renderer.markForeignPass();
        }
      } else if (precipShown && shared.precip) {
        shared.precip.enhanced = !!sky?.cloudShadow;
        if (shared.precip.enhanced) {
          shared.precip.intensity = fx.intensity; shared.precip.snowShare = fx.snow ?? null;
          shared.precip.windV[0] = wd.windV[0]; shared.precip.windV[1] = wd.windV[1];
          shared.precip.windOff[0] += wd.step[0]; shared.precip.windOff[1] += wd.step[1];
        }
        // A Travel Options journey stops the particles, not the sim, front, or wind; the Overworld view keeps them.
        if ((!shared._travelWeatherOff || tvf) && !_dwPrecipOff) {
          shared.precip.drawFall(precipShown, proj, view, wxEye32, camRight, now / 1000);
          renderer.markForeignPass();
        }
      }
      if (wisps && wd.on && wispsOn() && !_dwAirOff) {
        wisps.draw(wd, proj, view, wxEye32, now / 1000);
        renderer.markForeignPass();
      }
    };
    // Bolts draw from the eye the view was built from (mwv.eye), since a third-person camera stands off the head.
    if (boltsGl && shared.boltFrame.bolts.length && !_dwAirOff) {
      boltsGl.draw(shared.boltFrame.bolts, proj, view, _eye32, undefined, renderer.worldViewportPx?.[3]);
      renderer.markForeignPass();
    }
    const frameGrass = () => {
    if (labGrass && !tvf) {
      const ex = cam.pos[0]; const ez = cam.pos[2];
      // The grass field is anchored to world cells that fill at the leading edge, so walking never swaps it whole.
      gf.ex = ex; gf.ez = ez; gf.near = null; gf.index = null;
      gf.bare = riteHost?.clearing() ?? starfall?.clearing() ?? null;
      if (!shared.labGrassField) {
        const meadow = createGrassField(labGrass, { keep: grassKeep, ground: grassGround, slope: grassSlope, density: grassDensity }), paired = jungleFloor ? jungleFloor.pair(meadow) : meadow;
        shared.labGrassField = forestFloor ? forestFloor.pair(paired) : paired;
      }
      shared.labGrassField.update(ex, ez, grassKeep, grassGround, grassSlope);
      jungleFloor?.update(ex, ez, grassKeepFloor, grassGround, grassSlope);
      forestFloor?.update(ex, ez, grassKeepFloor, grassGround, grassSlope, grassCanopy, grassForestArchive);   // WILD FORESTS
      window.__grassStats ??= grassStats;
      meterFor(renderer.gl)?.mark('grass');
      renderer.snapshotAoDepth();
      _cam32.set(cam.pos);
      labGrass.draw(proj, view, _cam32, windClock,
        { fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, haze: renderer._haze },
          sunDir: renderer._lightDir, amb: renderer._ambient, sunCol: renderer._sunColor,
          // No weather dim here: the ambient and sun are already weathered, and a second dim darkens a rainy field.
          dim: 1, lane: renderer.lightingLane, exposure: renderer.exposure, adaptTex: renderer.adaptTexture,
          cloud: renderer._cloudShadow, shadows: renderer._shadows, indirect: renderer._indirect, indirectColor: renderer._indirectColor,
          sunScale: renderer._sunScale, moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonCol: renderer._moonColor,
          points: renderer._pointLights, pointColors: renderer._pointColorData(renderer._pointLights.length >> 2), pointColorsDecoded: true },
        { dir: wd.dir, speed: wd.slider * wd.gust, windV: wd.windV, sway: floraSwayOn() && wd.on },
        LAB_GRASS.range, getPref('grassStyle'));
      jungleFloor?.drawBeside(labGrass);
      forestFloor?.drawBeside(labGrass);
      meterFor(renderer.gl)?.mark('world');
      renderer.markForeignPass();
    }
    };
    frameGrass();
    // Banners are opaque and write depth, so they draw before the veiled bodies, duel walls, and the gate's fire.
    const frameBanners = () => {
    if (hallBanners || seatBanners) {
      const hung = bannersHung();
      if (hung.length && bannerPass.draw(hung, proj, view, _eye32, now / 1000, {
        light: { sunDir: renderer._lightDir, amb: renderer._ambient, sunCol: renderer._sunColor, sunScale: renderer._sunScale, moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonCol: renderer._moonColor },
        wind: Math.min(1, wd.strength01 * wd.gust),
        fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, haze: renderer._haze, focus: renderer._focus },
      })) renderer.markForeignPass();
    }
    };
    frameBanners();
    const frameShipFlags = () => {
    if (shipFlagPass && shipFlagPass.draw(shipFlags.draws(), proj, view, _eye32, now / 1000, {
      light: { sunDir: renderer._lightDir, amb: renderer._ambient, sunCol: renderer._sunColor, sunScale: renderer._sunScale, moonDir: renderer._moonDir, moonScale: renderer._moonScale, moonCol: renderer._moonColor },
      wind: Math.min(1, wd.strength01 * wd.gust),
      fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, haze: renderer._haze, focus: renderer._focus },
    })) renderer.markForeignPass();
    };
    frameShipFlags();
    // Windfall's cutouts write depth, so they draw with the opaque world and before the haze grabs it.
    if (windfall.particles && !tvf && windfall.draw(proj, view, renderer.flatLightAt(walkMode && shared.playerSpawned ? player.pos : cam.pos))) renderer.markForeignPass();
    if (!tvf && atmosphere.draw(proj, view, renderer.flatLightAt(walkMode && shared.playerSpawned ? player.pos : cam.pos))) renderer.markForeignPass();
    const frameHaze = () => {
    if (hazeGl) {
      const _hzFoot = walkMode && shared.playerSpawned ? player.pos : cam.pos;
      const _hzPx = playerTravelPixel();
      const hz = heatHaze.tick({ dt, time: gamePaused() ? 0 : dt * worldTimeScale(), exterior: true, climate: maps.getClimateIndex(_hzPx.x, _hzPx.y), weather: shared.weather, minuteOfDay: minute,
        foot: _hzFoot, grounded: !walkMode || !!player.grounded, settings: hazeFrameSettings() });
      if (hz.visible && !tvf && hazeGl.draw(hz, proj, view, renderer.worldViewportPx ?? [0, 0, renderer.gl.drawingBufferWidth, renderer.gl.drawingBufferHeight], hz.seconds)) renderer.markForeignPass();
    }
    };
    frameHaze();
    renderer.drawHeld(camRight, bbUp);
    // POI glass draws after every opaque pass that writes depth: the grass, banners, Windfall, and haze.
    shared.poiHost?.drawTranslucent(renderer, mwv.eye, yardCull);
    if (shared.poiEditor?.drawLines(proj, view)) renderer.markForeignPass();
    if (shared.yards?.drawGizmo(proj, view)) renderer.markForeignPass();   // BUILD-GIZMO: a held piece in a yard
    drawFalling();
    exteriorFoes.drawVeiledBodies();
    cityGuards.drawVeiledBodies();
    navalCrew.drawVeiledBodies();
    shared.livingRoads?.drawVeiledBodies();
    folkStreet.drawVeiled();
    drawVeiledPeerBodies();
    hcc.drawVeiled3d();
    worldAddons.run('translucentDraw', proj, view, mwv.eye, now);
    if (duelWall) {
      const rings = duelRingsNow(dt);
      if (rings.length) {
        duelWall.draw(rings, proj, view, _eye32, now / 1000,
          { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, dw: renderer._dwFog, haze: renderer._haze, focus: renderer._focus });
        renderer.markForeignPass();
      }
    }
    // The gate's fire draws after the duel wall; the stone went in the world pass, so pillars in front hide it.
    if (gatePool?.stands() && gatePool.drawPass(proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze })) renderer.markForeignPass();
    if (riteHost?.smoking() && riteHost.drawSmoke(proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze, light: (renderer._ambient[0] + renderer._ambient[1] + renderer._ambient[2]) / 3 + 0.6 * renderer._sunScale })) renderer.markForeignPass();
    if (raidSmoke?.smoking() && raidSmoke.draw(proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze, light: (renderer._ambient[0] + renderer._ambient[1] + renderer._ambient[2]) / 3 + 0.6 * renderer._sunScale })) renderer.markForeignPass();
    if (eventPillar.showing() && eventPillar.draw(proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze, light: (renderer._ambient[0] + renderer._ambient[1] + renderer._ambient[2]) / 3 + 0.6 * renderer._sunScale })) renderer.markForeignPass();
    if (eliteDungeonPresence.showing() && eliteDungeonPresence.draw(proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze })) renderer.markForeignPass();
    const sdo = sdHost ? sdOmenNow() : null;
    if (sdo && sdOmenPassOf()?.draw([sdo], proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze })) renderer.markForeignPass();
    if (starfall?.showing() && starfall.drawSky(proj, view, _eye32, now / 1000)) renderer.markForeignPass();
    if (lootLines.draw(() => [...exteriorFoes.lootFinds(), ...droppedLoot.lootFinds()], proj, view, _eye32, now / 1000,
      { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, color: renderer._fogColor, camPos: renderer._camPos, focus: renderer._focus, haze: renderer._haze })) renderer.markForeignPass();
    if (npcMarks.draw(proj, view, mwv.eye, streetPeople, now / 1000)) renderer.markForeignPass();
    const frameCurtains = () => {
    if (tvf && rainCurtains) {
      if (_tvFootMemo.gen !== tvGroundGenNow()) { _tvFootMemo.gen = shared.tvGroundGen; _tvFootMemo.map.clear(); }
      const curtains = curtainsOf(sky.drawnCells?.() ?? fieldCellsHere(), {
         focus: cam.pos, eye: mwv.eye, ground: player.feetAt()[1], groundAt: tvGroundAt, reach: renderer._fogMode === 1 ? renderer._fogRange[1] : undefined, memo: _tvFootMemo.map });
      const lit = (renderer._ambient[0] + renderer._ambient[1] + renderer._ambient[2]) / 3 + 0.6 * renderer._sunScale;
      if (curtains.length && rainCurtains.draw(curtains, proj, view, mwv.eye, now / 1000,
        { light: lit, fade: Math.min(1, tvf.blend * 1.5), fog: { mode: renderer._fogMode, density: renderer._fogDensity, range: renderer._fogRange, camPos: renderer._camPos, focus: renderer._focus, dw: renderer._dwFog, haze: renderer._haze } })) renderer.markForeignPass();
    }
    };
    frameCurtains();
  }
  return { frameAirPhase };
}
