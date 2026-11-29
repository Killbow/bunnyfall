// Standalone ?interior=<BLOCKNAME>:<record> dev route: data loading, a fly camera, and the frame loop.
// The building comes from buildInteriorContext, the same build the other hosts use for transitions.

import { iilActive, iilInteriorLights, iilSyncLane } from '../render/improvedInteriorLighting.js';
import { Arch3dFile } from '../formats/arch3dFile.js';
import { WORLD_FRAME } from '../render/renderer.js';
import { INTERIOR_CLEAR } from '../render/renderer.js';
import { PITCH_LIMIT } from '../player/mwCamera.js';
import { requestLook, makeLookGate } from '../player/pointerLock.js';
import { attachTouch } from '../ui/touch.js';
import { attachGamepad } from '../ui/gamepadInput.js';
import { isEnhanced } from '../ui/uiSkin.js';
import { BlocksFile } from '../formats/blocksFile.js';
import { bindWorldDataBlocks } from '../formats/worldDataReplacement.js';
import { loadModWorldData } from '../mods/modWorldData.js';
import { DFPalette } from '../formats/dfPalette.js';
import { INTERIOR_AMBIENT, INTERIOR_NIGHT_AMBIENT, INTERIOR_LIGHT_DIR, roomAmbient } from '../world/interiorLights.js';
import { isNight } from '../world/worldClock.js';
import { skyMinutes } from '../world/worldTick.js';
import { nearestLights } from '../world/cityLights.js';
import { syncLightingLane, interiorLightColor, interiorGrade } from '../render/enhancedLighting.js';
import { INTERIOR_MARKER } from '../world/interiorLayout.js';
import { lookAt, perspective, mirrorProjectionX, UP_Y } from '../world/mat4.js';
import { fetchBytes, seasonOverride, ensureAudio } from './shared.js';
import { INTERIOR_SEASON } from '../world/climateSwaps.js';
import { createDataPipeline } from './dataPipeline.js';
import { audio } from '../audio/audio.js';
import { buildInteriorContext } from './interiorContext.js';
import { advanceMachinery, mountMachineryChild, machineryChildPos, MILL_SOUND } from '../world/windmills.js';
import { lookScale, lookInvert, keyboardLookRate } from '../ui/lookSettings.js';
import { LookFilter } from '../player/lookFilter.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { windowEmissionRGB } from '../render/windowEmission.js';
import { createAutomapWindow, preloadAutomapArt, automapDoorReady } from '../ui/automapDoor.js';
import { nativeMetrics, pointToNative } from '../ui/nativePanel.js';
import { makeFont } from '../ui/text.js';
import { FntFile } from '../formats/fntFile.js';
import { makeWindowStack, pauseWhileOpen } from '../ui/windowStack.js';
import { installConsoleProbe } from '../ui/consoleCommands.js';
import { swallowBrowserKey, actionsOf, keyboardLook } from '../ui/input.js';
import { worldViewportRect, largeHudWorldAspect } from '../ui/hudLarge.js';
import { hudShortcutKey } from '../ui/hudShortcuts.js';
import { frameCapSkip } from '../platform/frameCap.js';
import { deliverOwedShots } from '../ui/screenshot.js';

export async function bootInterior(canvas, renderer, params, status) {
  const [blockName, recordStr] = params.get('interior').split(':');
  const recordIndex = Number(recordStr || 0);
  syncLightingLane(renderer);
  // Interiors use the summer skin whatever the date, as in classic; ?season= overrides it.
  const CLIMATE_PARAM = { desert: 0, mountain: 100, temperate: 300, swamp: 400 };
  const climateBase = CLIMATE_PARAM[(params.get('climate') || 'temperate').toLowerCase()] ?? 300;
  const season = seasonOverride(params) ?? INTERIOR_SEASON;

  status('loading data');
  const [palBytes, blocksBytes, archBytes] = await Promise.all([
    fetchBytes('ART_PAL.COL'),
    fetchBytes('BLOCKS.BSA'),
    fetchBytes('ARCH3D.BSA'),
  ]);
  const palette = new DFPalette();
  palette.load(palBytes, 'ART_PAL.COL');
  const blocks = new BlocksFile();
  blocks.load(blocksBytes);
  bindWorldDataBlocks(blocks);
  await loadModWorldData();
  const arch = new Arch3dFile();
  arch.load(archBytes);

  const blockIndex = blocks.getBlockIndex(blockName);
  if (blockIndex === -1) throw new Error(`block not found: ${blockName}`);
  const dfBlock = blocks.getBlock(blockIndex);

  status(`laying out ${blockName}:${recordIndex}`);
  const pipeline = createDataPipeline({ renderer, arch, palette });
  renderer.setClearColor(INTERIOR_CLEAR);
  ensureAudio(fetchBytes);

  const ctx = await buildInteriorContext(
    { ...pipeline, renderer }, dfBlock, blockIndex, recordIndex, climateBase, season);

  renderer.setLighting(new Float32Array(roomAmbient(isNight(skyMinutes() % 1440) ? INTERIOR_NIGHT_AMBIENT : INTERIOR_AMBIENT, ctx.roomLamps)), 0);
  renderer.setWindowEmission(windowEmissionRGB('disabled'));
  renderer.setFog('exp', 0.001, 0, 0, new Float32Array([0, 0, 0]));

  const bb = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const p of ctx.drawList) {
    bb.minX = Math.min(bb.minX, p.matrix[12]); bb.maxX = Math.max(bb.maxX, p.matrix[12]);
    bb.minZ = Math.min(bb.minZ, p.matrix[14]); bb.maxZ = Math.max(bb.maxZ, p.matrix[14]);
  }
  const centerX = (bb.minX + bb.maxX) / 2;
  const centerZ = (bb.minZ + bb.maxZ) / 2;
  const enter = ctx.markers.find((m) => m.type === INTERIOR_MARKER.ENTER);
  const spawn = enter
    ? [enter.x, enter.y + 1, enter.z]
    : [ctx.drawList[0].matrix[12], 1.5, ctx.drawList[0].matrix[14]];
  const cam = {
    pos: spawn,
    yaw: Math.atan2(centerX - spawn[0], centerZ - spawn[2]),
    pitch: 0,
  };
  const lookFilter = new LookFilter();

  let overlay = null;
  const windows = makeWindowStack({ onTop: (w) => { overlay = w; } });
  const gamePaused = () => windows.paused() || pauseWhileOpen(overlay);
  const lookGate = makeLookGate(canvas);
  let mapFont = null;
  makeFontFor().catch((e) => console.warn('[automap] FONT0003 unavailable:', e?.message ?? e));
  async function makeFontFor() {
    mapFont = makeFont(renderer, new FntFile().load(await fetchBytes('FONT0003.FNT')), 'FONT0003');
  }
  preloadAutomapArt({ renderer, fetchBytes, palette })
    .catch((e) => console.warn('[automap] native map art unavailable; keyed fallback:', e?.message ?? e));
  const toggleAutomap = () => {
    if (overlay) return;
    if (!automapDoorReady()) return;
    windows.pushWindow(createAutomapWindow({
      record: () => ctx.automapRecord(),
      drawList: ctx.drawList, dynamicDraws: ctx.dynamicDraws, texRemap: ctx.texRemap,
      player: () => ({ feet: cam.pos, eye: cam.pos, yaw: cam.yaw }),
      startMarker: null,
      blocks: null,
      arrowMesh: ctx.automapArrow,
      arrowBounds: ctx.automapArrowBounds,
      dungeonName: blockName,
      indexSize: ctx.automapModel.length,
      model: ctx.automapModel,
      insideBuilding: true,
      where: () => ({ insideBuilding: true }),
      title: blockName,
    }));
  };
  const nativeAt = (e) => {
    const r = canvas.getBoundingClientRect();
    return pointToNative(nativeMetrics(canvas),
      (e.clientX - r.left) * (canvas.width / r.width),
      (e.clientY - r.top) * (canvas.height / r.height));
  };
  // The slot is nulled before reconcile, which is what lowers the pause latch.
  const drainOverlay = () => { if (overlay?.done) { overlay.dispose?.(); overlay = null; windows.reconcile(overlay); } };

  const keys = new Set();
  addEventListener('keydown', (e) => {
    // swallowBrowserKey runs first, before any early return, so browser keys are caught in every state.
    swallowBrowserKey(e);
    if (overlay) {
      overlay.input(e.code, e);
      drainOverlay();
      if (!overlay && !gamePaused()) requestLook(canvas);
      e.preventDefault();
      return;
    }
    // The held-key set is filled before the action lookup and stays below the overlay gate.
    keys.add(e.code);
    if (hudShortcutKey(e, keys)) { e.preventDefault(); return; }
    if (actionsOf(e, keys).includes('AutoMap')) { toggleAutomap(); e.preventDefault(); return; }
    if (document.pointerLockElement !== canvas) requestLook(canvas);
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (!overlay) return;
    overlay.keyup?.(e.code, e);
    drainOverlay();
    if (!overlay && !gamePaused()) requestLook(canvas);
  });
  canvas.addEventListener('pointerdown', (e) => {
    // An open window withholds the pointer lock so its drag works with the lock released.
    if (overlay) {
      const v = nativeAt(e);
      if (v) overlay.pointer?.('down', v[0], v[1], e.button, { ctrl: !!e.ctrlKey, shift: !!e.shiftKey });
      drainOverlay();
      return;
    }
    requestLook(canvas);
  });
  addEventListener('pointermove', (e) => {
    if (!overlay) return;
    const v = nativeAt(e);
    if (v) overlay.pointer?.('move', v[0], v[1], 0);
    // A miss is passed as (-1, -1) so a window whose hover clears on a miss still clears.
    overlay.hover?.(v ? v[0] : -1, v ? v[1] : -1, e);
  });
  addEventListener('pointerup', (e) => {
    if (!overlay) return;
    const v = nativeAt(e);
    overlay.pointer?.('up', v ? v[0] : -1, v ? v[1] : -1, e.button);
    overlay.release?.();
    drainOverlay();
  });
  addEventListener('wheel', (e) => {
    if (!overlay) return;
    const v = nativeAt(e);
    overlay.wheel?.(Math.sign(e.deltaY), v ? v[0] : -1, v ? v[1] : -1);
  });
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    lookFilter.add(e.movementX * lookScale(), -e.movementY * lookScale() * lookInvert());
  });
  const inputHooks = {
    look: (dx, dy) => {
      lookFilter.add(dx * lookScale(), -dy * lookScale() * lookInvert());
    },
    enhanced: isEnhanced(),
  };
  const touch = attachTouch(canvas, inputHooks);
  const gamepad = attachGamepad(canvas, inputHooks);

  const shotMode = params.has('shot');
  if (shotMode) window.__pose = (x, y, z, yaw, pitch) => { cam.pos = [x, y, z]; cam.yaw = yaw; cam.pitch = pitch; };
  installConsoleProbe();
  status(`${blockName}:${recordIndex} - ${ctx.drawList.length} draws`);
  console.log(
    `interior: ${ctx.drawList.length} models, ${ctx.dynamicDraws.length} action doors, ` +
    `${ctx.flatCount} flats, ${ctx.markers.length} markers, ${ctx.doors.length} static doors, ` +
    `climate ${climateBase}, season ${season}, ${ctx.texRemap.size} swaps, ${ctx.lights.length} lights, ${ctx.people.length} people`
  );

  let frames = 0;
  let last = performance.now();
  function frame(now) {
    if (frameCapSkip(now)) { requestAnimationFrame(frame); return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    gamepad?.tick(dt);
    if (!gamePaused()) {
      if (false) lookFilter.settle();
      else lookFilter.tick(dt, cam);
      // Keyboard look is paid per second into the same filter as the mouse and adds to it.
      const kb = keyboardLook(keys);
      if (kb.x || kb.y) lookFilter.add(kb.x * keyboardLookRate() * dt, kb.y * keyboardLookRate() * dt * lookInvert());
    }
    last = now;
    const fwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    const right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
    const speed = (keys.has('ShiftLeft') ? 12 : 3) * dt;
    if (keys.has('KeyW')) for (let a = 0; a < 3; a++) cam.pos[a] += fwd[a] * speed;
    if (keys.has('KeyS')) for (let a = 0; a < 3; a++) cam.pos[a] -= fwd[a] * speed;
    if (keys.has('KeyA')) for (let a = 0; a < 3; a++) cam.pos[a] -= right[a] * speed;
    if (keys.has('KeyD')) for (let a = 0; a < 3; a++) cam.pos[a] += right[a] * speed;

    const target = [cam.pos[0] + fwd[0], cam.pos[1] + fwd[1], cam.pos[2] + fwd[2]];
    const proj = mirrorProjectionX(perspective(fieldOfView(), largeHudWorldAspect(canvas.clientWidth, canvas.clientHeight), 0.05, 500));
    renderer.setWorldViewport(worldViewportRect(canvas.clientWidth, canvas.clientHeight));
    const view = lookAt(cam.pos, target, [0, 1, 0]);

    iilSyncLane(renderer, true);
    const _iil = iilActive(renderer.lightingLane) ? iilInteriorLights(ctx.lights, ctx.iilFireplaces ?? []) : null;
    const lit = _iil
      ? nearestLights(_iil.lights, cam.pos, renderer.maxPointLights, _iil.ranges, _iil.colorOf)
      : nearestLights(ctx.lights, cam.pos, renderer.maxPointLights, ctx.lights.map((l) => l.range),
        (l) => interiorLightColor(!!renderer.lightingLane, l.color, l.intensity));
    renderer.setPointLights(lit.data, null, lit.colors);
    renderer.everyLightCasts();
    renderer.setSceneGrade?.(interiorGrade(!!renderer.lightingLane));
    renderer.beginFrame(proj, view, INTERIOR_LIGHT_DIR, WORLD_FRAME);
    for (const d of ctx.drawList) renderer.drawMesh(d.mesh, d.matrix, ctx.texRemap);
    for (const r of ctx.rotors) {
      advanceMachinery(r.state, dt, r.child);
      renderer.drawMesh(r.gpu, mountMachineryChild(r.parent, r.child, r.state.angle), ctx.texRemap);
      if (r.child.loopsSound && !r.hum) r.hum = audio.loop3d(MILL_SOUND.clip, machineryChildPos(r.parent, r.child), MILL_SOUND.volume, MILL_SOUND);
    }
    for (const d of ctx.dynamicDraws) renderer.drawMesh(d.gpu, d.object.matrix, ctx.texRemap);
    const camRight = new Float32Array([Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)]);
    ctx.flatAnims.tick(dt);
    renderer.drawBillboards(ctx.billboardBatches, camRight, UP_Y);

    // The automap scan does not run while the game is paused.
    lookGate(!!overlay);
    if (!gamePaused()) ctx.automapTick?.(dt, cam.pos, fwd);
    if (overlay) {
      overlay.tick(dt);
      drainOverlay();
      if (overlay) overlay.draw(renderer, canvas, mapFont, 1);
    }
    renderer.resolveFrame();
    deliverOwedShots();

    frames++;
    if (shotMode && frames === 5) window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
