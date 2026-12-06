import { audio } from '../../audio/audio.js';
import { areEnemiesNearby } from '../../characters/encounters.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { entityMaxEncumbrance } from '../../combat/formulas.js';
import { toScreenOrder as csaToScreenOrder } from '../../formats/color32Order.js';
import { classicRecordRgba } from '../../formats/derivedTexture.js';
import { DFPalette } from '../../formats/dfPalette.js';
import { ImgFile } from '../../formats/imgFile.js';
import { registerContainerLootHandler } from '../../items/containerLoot.js';
import { addItem, carriedWeight, totalWeight } from '../../items/inventory.js';
import { registerItemUseHandler, setItemFields } from '../../items/itemTemplates.js';
import {
  assignModBundle, isEntityWaterWalking, removeBundleNamed, WATER_WALKING_SILENT_KIND,
} from '../../magic/effects.js';
import { liveBundles } from '../../magic/mysticism.js';
import { BODY_CAPSULE_RADIUS } from '../../magic/spellcast.js';
import { locationSummaryAt as travelLocationSummaryAt } from '../../maps/mapDirectory.js';
import { modSetting } from '../../mods/modSettings.js';
import { getFloat } from '../../platform/settings.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { setEotbComeSailAway } from '../../player/mwView.js';
import {
  ComeSailAwayRenderer, softParticleTexture as csaSoftParticleTexture,
} from '../../render/comeSailAwayRender.js';
import { decodePng } from '../../render/textureReplacement.js';
import { warmPrograms } from '../../render/warmPrograms.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { fetchBytes } from '../../scenes/shared.js';
import { assignShipToPlayer, ownsShip, SHIP_TYPES } from '../../trade/banking.js';
import { TRANSPORT_HORSE, TRANSPORT_SMALL_CART } from '../../trade/shopStock.js';
import { caravanStepOut, createCaravanAccess, parkedCaravanAt } from '../../travel/caravanRoomHost.js';
import { isOnFoot, TRANSPORT_MODES } from '../../travel/transport.js';
import { activeWagonItem, activeWagonKind, hasWagonRoom } from '../../travel/wagonKinds.js';
import { paintDrivenWagon, wagonLookOf } from '../../travel/wagonLooks.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { registerCommand } from '../../ui/consoleCommands.js';
import { drawEnhancedTextLayer, hideEnhancedTextLayer } from '../../ui/enhancedTextLayer.js';
import { held, pressed } from '../../ui/input.js';
import { HELM_RUDDER_ACTIONS } from '../../ui/inputActions.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { createEtherChartOverlay } from '../../ui/navalPlunderDoor.js';
import { messageBox } from '../../ui/notify.js';
import { drawText } from '../../ui/text.js';
import { getPref } from '../../ui/uiPrefs.js';
import { currentWeather } from '../../weather/weatherSim.js';
import { ETHER_HARBOUR_REACH, inEther } from '../../world/ethericSea.js';
import { dateFromClassicMinutes } from '../../world/gameDate.js';
import { alignControllerToGround } from '../../world/groundAlign.js';
import { rayUprightCapsule } from '../../world/passiveFish.js';
import {
  boxColliderTriangles, colliderPoses, invertAffine, rayBoxEntry, raycastColliders,
} from '../../world/prefabColliders.js';
import { LOOT_CONTAINER_TYPES, removePermanentScene } from '../../world/sceneCache.js';
import { TERRAIN_SIZE } from '../../world/terrainSampler.js';
import { setTimeScale as setWorldTimeScale, timeScale as worldTimeScale } from '../../world/timeScale.js';
import { WEATHER_TYPES } from '../../world/weather.js';
import { sharedClockOn, skyMinutes } from '../../world/worldTick.js';
import { boatForward } from './boatHeading.js';
import {
  COME_SAIL_AWAY_VENDOR, comeSailAwayCarrier, createComeSailAwayRuntime, BOAT_ACTIONS as CSA_BOAT_ACTIONS,
  CONSOLE as CSA_CONSOLE, tileMapIndexAtPosition as csaTileMapIndexAtPosition, NO_WATER_LEVEL,
  WATER_WALKING_SILENT,
} from './comeSailAway.js';
import { createComeSailAwayAboard, CSA_ABOARD_GRACE } from './comeSailAwayAboard.js';
import {
  AUDIO_CLIPS as CSA_AUDIO_CLIPS, colliderBoundsInChildren as csaColliderBoundsInChildren,
} from './comeSailAwayBoat.js';
import {
  BOAT_DEED_TEMPLATE as CSA_DEED_TEMPLATE, BOAT_PARTS_TEMPLATE as CSA_PARTS_TEMPLATE, mintBoatItem,
} from './comeSailAwayItems.js';
import { LINE_TEXTURE as CSA_LINE_TEXTURE, TRAVEL_MAP_IMG, travelMapPicture } from './comeSailAwayMap.js';
import {
  soundUrl as csaSoundUrl, waveDerivedUrl as csaWaveDerivedUrl, wavePaintUrl as csaWavePaintUrl,
} from './comeSailAwayModels.js';
import { createComeSailAwayPeers } from './comeSailAwayPeers.js';
import { WAVE_FRAME_COUNT as CSA_WAVE_FRAME_COUNT } from './comeSailAwayWaves.js';
import { fleetBook, knowShip, retitle, setShipPort } from './fleet.js';
import { createHarbourBook, HARBOUR_TOWN_ORDER, harbourOf } from './harbourBook.js';
import { createHoldDoor } from './holdDoor.js';
import { createJourneyHand, passengerHelm } from './passageHelm.js';
import { heldPeaceWay, peaceWayOf } from './peaceWay.js';
import { hullsStood, peerHullSweep } from './peerHulls.js';
import { createSailingCabinAccess } from './sailingCabinAccess.js';
import { seaStormShown } from './seaVenturesHost.js';
import { isOnShip } from './ship.js';
import { draftOf as navalDraftOf } from './shipLife.js';
import { createRiverBoats } from './riverBoats.js';
import { riversOnField } from '../../world/riverField.js';

function csaDfOneShot(node, soundIndex, spatialBlend, volumeScale) {
  if (!node?.activeInHierarchy) return;
  if (spatialBlend > 0) audio.play3d(soundIndex, [...node.position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
  else audio.playOneShot(soundIndex, volumeScale);
}
function csaDfClipAtPoint(soundIndex, position, volumeScale) {
  audio.play3d(soundIndex, [...position], volumeScale, { refDistance: 1, maxDistance: 500, distanceModel: 'inverse' });
}
function csaAssignBundle(spec) {
  if (spec.effectKey !== WATER_WALKING_SILENT) return;
  const perLevel = Math.max(1, spec.durationPerLevel | 0);
  const rounds = spec.durationBase + spec.durationPlus * Math.floor((playerEntity.level ?? 1) / perLevel);
  assignModBundle(playerEntity, { name: spec.name, kind: WATER_WALKING_SILENT_KIND, rounds, bundleType: spec.bundleType });
}

/** @param {any} shared */
export function createCsaRuntimeWorld(shared) {
  const {
    _sceneCache, bootLoadPick, built, cam, canvas, collider, csa, csaOn, deepWaters, dwPlayer,
    dwPlayerObjectPosition, etherPlaceAt, etherSea, gamePaused, getTexture, hcc, hccOn, hccRuntime, mapDict, maps,
    minuteNow, palette, player, playerTicker, renderer, setTransportModeHere, shipPermanentScenes, state,
    surfaceAt, townTalk, travelViewAllowed, tvSeaY,
  } = shared;
  const riverBoats = riversOnField() ? createRiverBoats({ state }) : null;   // WILD LANDS: boats on rivers and lakes
  const csaPeers = createComeSailAwayPeers({ pool: csa, selfId: () => shared.online?.id ?? null });
  csaPeers.setPeerLook((id) => (shared._hiddenPeers.has(id) || !shared.gateCrowd.shows(id) ? 'hidden' : (shared._veils.get(id) ?? null)));
  const csaAboard = createComeSailAwayAboard({ peers: csaPeers, geometry: (c) => shared.csaColliderMesh(c), selfId: () => shared.online?.id ?? null });
  csaPeers.setKeepAboard((boat) => csaOn() && !(playerEntity.health <= 0)
    && (boat === shared._partyTravelOriginBoat || (!(shared._teleporting || shared._traveling || shared._loading)
      && (shared.modes?.mode ?? 'exterior') === 'exterior' && csaAboard.aboard?.boat === boat)));
  const _csaTerrains = new WeakMap();
  const _csaBuckets = new Map();
  const _csaBoatIds = new WeakMap();
  function csaCarry(b, m) {
    let same = true;
    for (let i = 0; i < 16; i++) if (m[i] !== b.m[i]) { same = false; break; }
    if (same) { b.R = null; b.T[0] = 0; b.T[1] = 0; b.T[2] = 0; return true; }
    const v = b.inv, R = b.Rs, T = b.T;
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) R[c * 3 + r] = m[r] * v[c * 4] + m[4 + r] * v[c * 4 + 1] + m[8 + r] * v[c * 4 + 2];
    for (let i = 0; i < 3; i++) {
      for (let j = i; j < 3; j++) {
        const g = R[i * 3] * R[j * 3] + R[i * 3 + 1] * R[j * 3 + 1] + R[i * 3 + 2] * R[j * 3 + 2];
        if (Math.abs(g - (i === j ? 1 : 0)) > shared.CSA_RIGID_EPS) return false;
      }
    }
    const det = R[0] * (R[4] * R[8] - R[5] * R[7]) - R[3] * (R[1] * R[8] - R[2] * R[7]) + R[6] * (R[1] * R[5] - R[2] * R[4]);
    if (!(det > 0)) return false;
    let turned = false;
    for (let i = 0; i < 9; i++) if (Math.abs(R[i] - (i % 4 === 0 ? 1 : 0)) > 1e-12) { turned = true; break; }
    b.R = turned ? R : null;
    for (let r = 0; r < 3; r++) T[r] = m[r] * v[12] + m[4 + r] * v[13] + m[8 + r] * v[14] + m[12 + r];
    return true;
  }
  function csaSyncColliders() {
    const col = shared.modes?.sailingCabin ? collider : shared.csaModeCollider();
    const want = new Set();
    const peers = (shared.modes?.mode ?? 'exterior') === 'exterior' || shared.modes?.sailingCabin ? csa.peerBoats : [];
    for (const boat of hullsStood(peers.length ? [...shared.csaColliderBoats(), ...peers] : shared.csaColliderBoats(), shared.csaBoatUnderMe() ?? _csaBuckets.get(player.groundKey)?.boat ?? null, player.pos, csa, shared.csaColliderMesh)) {
      if (!boat.GameObject?.activeSelf) continue;
      const id = shared.csaBoatId(boat);
      let i = 0;
      for (const { collider: c, world: m } of colliderPoses(boat.GameObject)) {
        if (c.m_IsTrigger) continue;
        const key = `csaBoat:${id}:${i++}`;
        want.add(key);
        const had = _csaBuckets.get(key);
        const shape = shared.csaShapeOf(c);
        if (had && had.col === col && had.c === c && had.shape === shape && csaCarry(had, m)) continue;
        had?.col?.removeBucket?.(key);
        const tri = c.type === 'BoxCollider' ? boxColliderTriangles(c) : shared.csaColliderMesh(c);
        const inv = invertAffine(m);
        if (!tri || !inv || !col?.addMesh) { _csaBuckets.delete(key); continue; }
        const b = { col, m: Float64Array.from(m), inv, c, shape, R: null, Rs: new Float64Array(9), T: [0, 0, 0], boat };
        col.addMesh(key, tri.positions, tri.indices, m, () => b.T, () => b.R, true);
        _csaBuckets.set(key, b);
      }
    }
    for (const [key, b] of _csaBuckets) if (!want.has(key)) { b.col?.removeBucket?.(key); _csaBuckets.delete(key); }
    col?.posesMoved?.();
  }
  const _csaSlab = [0, 0, 0], _csaSweepSkip = new Set();
  function csaRaycast(o, d, reach, { triggers = true } = {}) {
    const mode = shared.modes?.mode ?? 'exterior';
    let best = null;
    const take = (h) => { if (h && h.distance <= reach && (!best || h.distance < best.distance)) best = h; };
    const at = (t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const col = shared.csaModeCollider();
    const h = col?.raycastHit(o, d, reach, _csaBuckets.size ? { skip: _csaBuckets.keys() } : null);
    if (h && Number.isFinite(h.dist)) take({ distance: h.dist, point: at(h.dist), name: 'StaticGeometry', terrain: null, root: null });
    if (mode === 'exterior') {
      const limit = best ? best.distance : reach;
      const vertical = d[0] === 0 && d[2] === 0, g0 = vertical ? surfaceAt(o[0], o[2]) : NaN;
      const below = vertical
        ? (t) => Number.isFinite(g0) && o[1] + d[1] * t < g0
        : (t) => { const q = at(t); const g = surfaceAt(q[0], q[2]); return Number.isFinite(g) && q[1] < g; };
      const start = !vertical ? 0 : !(Number.isFinite(g0) && d[1] < 0) ? limit : Math.max(0, Math.floor((g0 - o[1]) / d[1] / 0.25) - 2) * 0.25;
      if (!below(0)) {
        for (let t0 = start; t0 < limit; t0 += 0.25) {
          const t1 = Math.min(limit, t0 + 0.25);
          if (!below(t1)) continue;
          let lo = t0, hi = t1;
          for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (below(m)) hi = m; else lo = m; }
          const q = at(hi), p = shared.csaPixelAt(q[0], q[2]);
          const tr = p ? state.pixelTranslation(p.px, p.py, _csaSlab) : null;
          const carved = !!(p?.deepWaters && deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
          take(carved ? { distance: hi, point: q, name: 'DeepWaters_Seafloor', terrain: null, root: null } : { distance: hi, point: q, name: 'DaggerfallTerrain', terrain: shared.csaTerrainOf(p), root: null });
          break;
        }
      }
      if (triggers && deepWaters) {
        for (const p of built.values()) {
          if (!p.deepWaters?.surface) continue;
          const t = state.pixelTranslation(p.px, p.py, _csaSlab);
          const y = t[1] + deepWaters.oceanLocalY + 0.03;
          const e = rayBoxEntry(o, d, [t[0], y - 0.25, t[2]], [t[0] + TERRAIN_SIZE, y + 0.25, t[2] + TERRAIN_SIZE]);
          if (e != null) take({ distance: e, point: at(e), name: 'DeepWaters_Surface', terrain: null, root: null });
        }
      }
    }
    for (const f of mode === 'exterior' ? [...shared.exteriorFoes.foes, ...shared.cityGuards.guards] : (shared.modes?.insideFoes?.() ?? [])) {
      const feet = f.dead ? null : f.ai?.feet;
      if (!feet || Math.abs(feet[0] - o[0]) > reach + 4 || Math.abs(feet[2] - o[2]) > reach + 4) continue;
      const c = rayUprightCapsule(o, d, reach, feet, BODY_CAPSULE_RADIUS, f.ai.height ?? CAPSULE_HEIGHT);
      if (c) take({ distance: c.dist, point: at(c.dist), name: 'DaggerfallEnemy', terrain: null, root: csaRuntime?.state?.parentedObjects?.get(f.ai)?.boat?.GameObject ?? null });
    }
    for (const boat of shared.csaColliderBoats()) {
      const hit = raycastColliders(boat.GameObject, o, d, reach, { triggers, geometry: shared.csaColliderMesh });
      if (hit) take({ distance: hit.distance, point: hit.point, name: hit.node.name, terrain: null, root: boat.GameObject, node: hit.node, collider: hit.collider });
    }
    return best;
  }
  function csaSphereCastAll(o, r, d, dist, opts = null) {
    const out = [];
    const col = shared.csaModeCollider();
    const skip = _csaSweepSkip;
    skip.clear();
    if (opts?.boat) for (const [k, b] of _csaBuckets) if (b.boat === opts.boat) skip.add(k);
    for (const h of col?.hullSweepAll?.(o, r, d, dist, { keelY: opts?.keelY ?? -Infinity, skip }) ?? []) {
      const b = _csaBuckets.get(h.key);
      out.push({ point: h.point, distance: h.dist, name: b ? String(h.key) : String(h.key ?? 'StaticGeometry'), root: b ? b.boat.GameObject : null, terrain: false, entity: false, ...(h.start ? { start: true } : {}) });
    }
    if ((shared.modes?.mode ?? 'exterior') === 'exterior') {
      for (let t = 0; t <= dist + 1e-9; t += 0.5) {
        const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
        const g = surfaceAt(q[0], q[2]);
        if (!(Number.isFinite(g) && q[1] - r < g)) continue;
        const p = shared.csaPixelAt(q[0], q[2]);
        const tr = p ? state.pixelTranslation(p.px, p.py, _csaSlab) : null;
        const carved = !!(p?.deepWaters && deepWaters?.floorLocalY(p, q[0] - tr[0], q[2] - tr[2]) != null);
        out.push({ point: t === 0 ? [0, 0, 0] : [q[0], g, q[2]], distance: t, name: carved ? 'DeepWaters_Seafloor' : 'DaggerfallTerrain', root: null, terrain: !carved, entity: false });
        break;
      }
    }
    return out;
  }
  const _csaEnemyHandles = new WeakMap();
  function csaEnemies() {
    const pool = (shared.modes?.mode ?? 'exterior') === 'exterior' ? [...shared.exteriorFoes.foes, ...shared.cityGuards.guards] : (shared.modes?.insideFoes?.() ?? []);
    const out = [];
    for (const f of pool) {
      const ai = f.dead || f.puppet || shared.modes?.insideFoeIsPuppet?.(f) ? null : f.ai;
      if (!ai?.feet) continue;
      let h = _csaEnemyHandles.get(ai);
      if (!h) {
        h = {
          key: ai, hasController: true,
          get height() { return ai.height ?? CAPSULE_HEIGHT; },
          position: () => [ai.feet[0], ai.feet[1] + (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2), ai.feet[2]],
          setPosition: (c) => { ai.feet[0] = c[0]; ai.feet[1] = c[1] - (ai.centreOffset ?? (ai.height ?? CAPSULE_HEIGHT) / 2); ai.feet[2] = c[2]; },
          turn: (deg) => { ai.yaw = (ai.yaw ?? 0) + (deg * Math.PI) / 180; },
          grounded: () => !!ai.isGrounded,
        };
        _csaEnemyHandles.set(ai, h);
      }
      out.push(h);
    }
    return out;
  }
  const csaStandsOn = (boat) => !!player.grounded && typeof player.groundKey === 'string' && player.groundKey.startsWith(`csaBoat:${shared.csaBoatId(boat)}:`);
  const sailingCabins = createSailingCabinAccess({
    available: () => !!csaRuntime && csaOn(),
    boats: () => csaRuntime?.AllBoats ?? [], mode: () => shared.modes?.mode ?? 'exterior', busy: () => shared.worldMoveBusy(),
    csa: () => csaRuntime, hostile: () => shared.navalHostileNear() || !!shared.naval?.pvp?.captainNear?.(),
    aboard: csaStandsOn,
    peerBoat: (owner, uid) => csaPeers.boatByUid(owner, uid),
    boardPeer: (boat) => csaAboard.board(boat, CSA_ABOARD_GRACE),
    nearby: (boat) => !!boat.MapPixel && Math.abs(boat.MapPixel.X - state.current.x) <= 1 && Math.abs(boat.MapPixel.Y - state.current.y) <= 1,
    feet: () => [...player.pos], yaw: () => cam.yaw,
    toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; },
    fromNative: (p) => { const [x, z] = state.localFromWorld(p[0], p[2]); return [x, p[1] + state.compensation[1], z]; },
    enterInterior: async (cabin) => { shared.cabinHarbours.enter(cabin.uid); try { return (await shared.modes?.enterSailingCabin(cabin)) || (shared.cabinHarbours.cancel(), false); } catch (e) { shared.cabinHarbours.cancel(); throw e; } },
    say: (line) => townTalk.say(line), log: (e) => console.error('[sailing cabin]', e),
  });
  const caravanRooms = createCaravanAccess({
    available: () => !!shared.modes && hccOn(), mode: () => shared.modes?.mode ?? 'exterior', busy: () => shared.worldMoveBusy() || !!shared.wagonRiders?.seated(),
    parked: () => hcc.parkedDoor(), ownsCaravan: () => hasWagonRoom(activeWagonKind(playerEntity.items ?? []) ?? 'cart'),
    parkedAt: () => parkedCaravanAt(hccRuntime.view().state),
    look: () => wagonLookOf(activeWagonItem(playerEntity.items ?? [])),
    paint: (part, i) => { const r = paintDrivenWagon(playerEntity.items ?? [], part, i); if (r.ok) shared._hccDirty = true; return r; },
    toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; },
    fromNative: (p) => { const [x, z] = state.localFromWorld(p[0], p[2]); return [x, p[1] + state.compensation[1], z]; },
    ground: (p) => caravanStepOut(collider, p, tvSeaY),
    enterInterior: (room, visit = null) => shared.modes?.enterCaravanRoom(room, null, visit), say: (line) => townTalk.say(line), log: (e) => console.error('[caravan]', e),
  });
  const _csaBoxes = new WeakMap();
  shared._csaDt = 0;
  const csaHelmInput = { edges: new Set(), chord: new Set(), held: new Set() };
  const csaJourneyHelm = createJourneyHand();
  shared._csaAxes = { h: 0, v: 0 };
  shared._csaFootstepsOff = false;
  shared._csaMovedPlayer = false;
  const csaSetPlayerPosition = (c) => { player.pinFeet(c[0], c[1] - player.height / 2, c[2]); shared._csaMovedPlayer = true; };
  const csaFinishBoarding = () => { player.spawn(...player.pos); };
  shared._csaTime = 0;
  const _csaMapKeys = { down: new Set(), up: new Set(), downFrame: new Set(), upFrame: new Set(), held: new Set() };
  const csaInput = {
    keyDown: (k) => { const c = shared.csaKeyCode(k); return !!shared.latch.edge?.downFrame?.has(c) || _csaMapKeys.downFrame.has(c); },
    keyUp: (k) => { const c = shared.csaKeyCode(k); return !!shared.latch.edge?.upFrame?.has(c) || _csaMapKeys.upFrame.has(c); },
    key: (k) => { const c = shared.csaKeyCode(k); return shared.keys.has(c) || _csaMapKeys.held.has(c); },
  };
  shared._csaMouse = [0, 0];
  const csaTrackMouse = (e) => {
    const r = canvas.getBoundingClientRect?.();
    if (!r?.width || !r?.height) return;
    shared._csaMouse = [(e.clientX - r.left) * (canvas.width / r.width), canvas.height - (e.clientY - r.top) * (canvas.height / r.height)];
  };
  for (const type of ['pointermove', 'pointerdown']) addEventListener(type, csaTrackMouse, true);
  shared._csaMapWindow = null;
  function csaMapOpen() {
    if (shared._csaMapWindow) return;
    const win = {
      isChoiceWindow: true,
      get done() { return shared._csaMapWindow !== win; },
      input(code, e) { if (!e?.repeat) _csaMapKeys.down.add(code); _csaMapKeys.held.add(code); },
      keyup(code) { if (_csaMapKeys.held.delete(code)) _csaMapKeys.up.add(code); },
      hidesHud: true,
      click() {}, hover() {}, wheel() {}, tick() {},
      draw() { csaDrawMap(); },
      dispose() { if (shared._csaMapWindow === win) shared._csaMapWindow = null; hideEnhancedTextLayer(shared.CSA_MAP_TEXT_LAYER); },
    };
    if (shared.modes?.mountWindow?.(win)) shared._csaMapWindow = win;
  }
  function csaMapClose() {
    const w = shared._csaMapWindow;
    if (!w) return;
    shared._csaMapWindow = null;
    _csaMapKeys.held.clear();
    hideEnhancedTextLayer(shared.CSA_MAP_TEXT_LAYER);
    shared.modes?.closeWindow?.(w);
  }
  shared._csaMapTex = null; let _csaMapTexLoad = null; shared._csaLineTex = null; let _csaLineTexLoad = null;
  function csaMapPictures() {
    _csaMapTexLoad ??= (async () => {
      const img = new ImgFile();
      img.load(await fetchBytes(TRAVEL_MAP_IMG), TRAVEL_MAP_IMG);
      const pal = new DFPalette();
      pal.load(await fetchBytes(img.paletteName), img.paletteName);
      shared._csaMapTex = renderer.uploadTexture('img', 'csa-map', csaToScreenOrder(travelMapPicture(img.getDFBitmap(0, 0), (i) => pal.get(i))));
    })().catch((e) => console.warn('[come-sail-away] the position reading\'s map did not build', e));
    _csaLineTexLoad ??= getTexture(CSA_LINE_TEXTURE.archive).then((t) => {
      shared._csaLineTex = renderer.uploadTexture('img', 'csa-line', t.getColor32(t.getDFBitmap(CSA_LINE_TEXTURE.record, CSA_LINE_TEXTURE.frame), 0));
    }).catch((e) => console.warn('[come-sail-away] the position reading\'s line texture did not load', e));
    return { map: shared._csaMapTex, line: shared._csaLineTex };
  }
  function csaDrawList(draws, layerId = null) {
    const pics = draws.some((d) => d.kind === 'quad') ? csaMapPictures() : null;
    const font = townTalk.font;
    const rgba = (c) => [c.r, c.g, c.b, c.a];
    const words = layerId && typeof document !== 'undefined' ? [] : null;
    for (const d of draws) {
      if (d.kind === 'quad') {
        const tex = d.tex === 'map' ? pics?.map : pics?.line;
        if (tex) renderer.drawScreenQuad(tex, d.rect, undefined, rgba(d.color));
      } else if (words) {
        words.push({ text: d.text, x: d.x, y: d.y, cell: (font?.fnt?.fixedHeight ?? 7) * d.scale, color: rgba(d.color), shadow: rgba(d.shadow), shadowPos: d.shadowPos });
      } else if (font) {
        drawText(renderer, font, d.text, d.x + d.shadowPos[0], d.y + d.shadowPos[1], d.scale, rgba(d.shadow));
        drawText(renderer, font, d.text, d.x, d.y, d.scale, rgba(d.color));
      }
    }
    if (words) drawEnhancedTextLayer(layerId, words, canvas);
  }
  function csaDrawMap() {
    if (!csaRuntime) return;
    shared.csaCall(() => {
      const draws = csaRuntime.mapOverlay({ screenRect: { x: 0, y: 0, width: canvas.width, height: canvas.height }, screen: [canvas.width, canvas.height], unscaledTime: performance.now() / 1000 });
      if (draws) csaDrawList(draws, shared.CSA_MAP_TEXT_LAYER);
    });
  }
  const csaPassengersOn = (boat, skip = null) => { const i = csaRuntime?.AllBoats.filter((b) => b.GameObject?.activeSelf).indexOf(boat) ?? -1; return i < 0 || !shared.online?.id ? 0 : csaAboard.passengersOn(shared.online.id, i, skip); };
  const packedItemsCodec = Object.freeze({ serialize: (items) => (items ?? []).map((it) => ({ ...it })), deserialize: (records) => (records ?? []).map((it) => setItemFields({ ...it })) });
  shared.fleetHost = null;
  const csaRuntime = csaOn() ? createComeSailAwayRuntime({
    pool: csa,
    passengersAboard: csaPassengersOn,
    player: () => ({ position: dwPlayerObjectPosition(), rotation: [0, Math.sin(cam.yaw / 2), 0, Math.cos(cam.yaw / 2)] }),
    camera: () => ({ position: [...cam.pos], forward: [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)] }),
    currentMapPixel: () => { const px = shared.playerTravelPixel(); return { X: px.x, Y: px.y }; },
    isPlayerInside: () => (shared.modes?.mode ?? 'exterior') !== 'exterior',
    keepExteriorBoats: () => !!shared.modes?.sailingCabin,
    isPlayerInsideDungeon: () => (shared.modes?.mode ?? 'exterior') === 'dungeon',
    blockWaterLevel: () => {
      const mode = shared.modes?.mode ?? 'exterior';
      if (mode === 'dungeon') return shared.modes?.dungeonCtx?.blockWaterLevelAt?.(player.pos[0], player.pos[2]) ?? NO_WATER_LEVEL;
      if (mode === 'exterior') return dwPlayer?.blockWaterLevel ?? NO_WATER_LEVEL;
      return NO_WATER_LEVEL;
    },
    iliacPuddleNoMore: () => !!deepWaters,
    raycast: csaRaycast,
    playerTerrain: () => shared.csaTerrainOf(built.get(`${state.current.x},${state.current.y}`)),
    terrainAt: (x, y) => shared.csaTerrainOf(built.get(`${x},${y}`)),
    terrains: () => [...built.values()].map(shared.csaTerrainOf),
    heightMapValue: (x, y) => shared.woods.getHeightMapValue(x, y),
    worldCompensation: () => [...state.compensation],
    hudText: (text, seconds) => townTalk.say(text, seconds),
    wayScale: (underSail) => shared.naval?.wayScale(underSail) ?? 1,
    sailRefused: () => shared.naval?.sailRefused() ?? null,
    brake: () => shared.naval?.brake() ?? 0,
    peaceWay() { return (this._peace ??= heldPeaceWay(() => peaceWayOf({ enemies: !!this.enemiesNearby() || !!shared.naval?.threats?.().some((t) => t.chasing), boarding: !!shared.naval?.boarding, aiming: !!shared.naval?.aiming })))(); },
    warp: (boat, s) => shared.passage.castOff(boat, s.dt) ?? shared.naval?.warp?.(boat, s) ?? null,
    drift: (boat) => {   // WILD LANDS: a river's current under her, beside the naval host's own drift
      const a = shared.naval?.drift?.(boat) ?? null, r = riverBoats?.drift(boat) ?? null;
      return a && r ? [a[0] + r[0], a[1] + r[1], a[2] + r[2]] : a ?? r;
    },
    riverNode: riverBoats ? (p, hull) => riverBoats.node(p, hull) : undefined,
    riverTop: riverBoats ? (p) => riverBoats.top(p) : undefined,
    gale: (boat) => shared.naval?.gale?.(boat) ?? null,
    handling: () => getPref('naval-handling') ?? 'responsive',
    midScreenText: (text, seconds) => setMidScreenText(text, seconds),
    log: (text) => console.log(text),
    time: () => shared._csaTime,
    weatherType: () => WEATHER_TYPES.indexOf(seaStormShown() ?? currentWeather()),
    hour: () => Math.floor(minuteNow() / 60),
    persistentDungeonBoats: () => { try { return modSetting('come-sail-away', 'Compatibility.PersistentDungeonBoats') === true; } catch { return false; } },
    packedItems: packedItemsCodec,
    dt: () => shared._csaDt,
    setting: (key) => { try { return modSetting(COME_SAIL_AWAY_VENDOR, key); } catch { return undefined; } },
    input: passengerHelm({
      has: (action) => held(shared.keys, action) || csaHelmInput.held.has(action) || csaHelmInput.chord.has(action) || csaJourneyHelm.held.has(action) || (!!HELM_RUDDER_ACTIONS[action] && shared.helmTurnKeys() && held(shared.keys, HELM_RUDDER_ACTIONS[action])),
      started: (action) => !(shared.travelView?.active && [CSA_BOAT_ACTIONS.sailUp, CSA_BOAT_ACTIONS.sailDown, CSA_BOAT_ACTIONS.toggleSail, 'MoveForwards', 'MoveBackwards'].includes(action)) && (pressed(shared.latch.edge, shared.keys, action) || csaHelmInput.edges.has(action)),
      horizontal: () => (shared.helmTurnKeys() ? Math.max(-1, Math.min(1, shared._csaAxes.h + (held(shared.keys, 'TurnRight') ? 1 : 0) - (held(shared.keys, 'TurnLeft') ? 1 : 0))) : shared._csaAxes.h),
      vertical: () => shared._csaAxes.v,
      get toggleAutorun() { return !!player.toggleAutorun || csaJourneyHelm.row; },
      set toggleAutorun(v) { player.toggleAutorun = v; },
      ...csaInput,
    }, () => csaRuntime?.state?.CurrentBoat, csaJourneyHelm),
    helm: {
      setPlayerPosition: csaSetPlayerPosition,
      finishBoarding: csaFinishBoarding,
      setFacing: (yawDeg, pitchDeg) => shared.csaSetFacing(yawDeg, pitchDeg),
      turnPlayer: (deg) => { cam.yaw += (deg * Math.PI) / 180; player.carryTurn?.((deg * Math.PI) / 180); },
      freeze: (seconds) => { player.freezeMotor = seconds; },
      frozen: () => (player.freezeMotor ?? 0) > 0,
      stopRunning: () => { player.isRunning = false; },
      footsteps: (on) => { shared._csaFootstepsOff = !on; },
      alignToGround: (distance) => {
        const c = dwPlayerObjectPosition();
        const hit = csaRaycast([c[0], c[1] + 0.2, c[2]], [0, -1, 0], distance, { triggers: true });
        csaSetPlayerPosition([c[0], alignControllerToGround(c[1], hit ? hit.distance : null, player.height ?? CAPSULE_HEIGHT, distance), c[2]]);
      },
    },
    transport: {
      isFoot: () => isOnFoot(player.transportMode), setFoot: () => setTransportModeHere(TRANSPORT_MODES.Foot),
      hasHorse: () => shared.hasTransport(TRANSPORT_HORSE), hasCart: () => shared.hasTransport(TRANSPORT_SMALL_CART),
      isOnShip: () => isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, shared.playerTravelPixel()),
    },
    ship: {
      owns: () => ownsShip(playerEntity),
      assign: (type) => assignShipToPlayer(playerEntity, SHIP_TYPES[type], { addPermanentScene: shipPermanentScenes }),
      removePermanentScene: (name) => removePermanentScene(_sceneCache(), name),
    },
    entity: {
      isFemale: () => playerEntity.gender === 'female',
      carriedWeight: () => carriedWeight(playerEntity), maxEncumbrance: () => entityMaxEncumbrance(playerEntity),
      wagonWeight: () => totalWeight(playerEntity.wagonItems ?? []),
      decreaseFatigue: (n) => { if (!shared.modes?.drainPlayerFatigue?.(n)) playerTicker.sinks.drainFatigue(n); surfacePlayer(); },
    },
    cargoWeight: (items) => totalWeight(items ?? []),
    sphereCastAll: peerHullSweep(csaSphereCastAll, csa),
    enemies: csaEnemies,
    enemiesNearby: () => areEnemiesNearby((shared.modes?.mode ?? 'exterior') === 'exterior' ? [...shared.exteriorFoes.foes, ...shared.cityGuards.guards] : (shared.modes?.insideFoes?.() ?? [])) || shared.navalHostileNear(),
    travelOptionsActive: () => (shared.travelOptions ? !!shared.travelOptions.isTravelActive : null),
    timeScale: () => worldTimeScale(),
    setTimeScale: (scale) => setWorldTimeScale(scale),
    timeLocked: () => sharedClockOn(),
    soundVolume: () => getFloat('Controls', 'SoundVolume', 0, 1),
    audio: { oneShot: csaSourceOneShot, dfOneShot: csaDfOneShot, dfClipAtPoint: csaDfClipAtPoint, uiOneShot: (soundIndex) => audio.playOneShot(soundIndex, 1) },
    messageBox: (text) => messageBox([text]),
    isPortTown: (x, y) => shared.csaIsPortTown(x, y),
    nearestPort: () => shared.csaNearestPort(),
    items: { create: (templateIndex) => mintBoatItem(templateIndex, shared.csaNewItemUid()), addToPlayer: (item) => addItem((playerEntity.items ??= []), item), player: () => (playerEntity.items ??= []),
      titles: () => fleetBook(), retitle: (boat, parts) => { knowShip(boat.uid, boat.hull, boat.variant, parts?.value); setShipPort(boat.uid, null); return !!retitle(boat.uid); } },
    refit: (boat) => { const r = shared.fleetHost?.refit(boat) ?? null, k = shared.naval?.postsWay?.(boat) ?? 1; return k === 1 ? r : { ...(r ?? {}), speed: (Number(r?.speed) || 1) * k }; },
    closeInventory: () => { _csaInventoryClosed = true; },
    openCargo: (cargo) => shared.csaOpenCargo(cargo),
    openListPicker: (rows, onPick) => shared.csaOpenListPicker(rows, onPick),
    popWindow: () => { if (shared._csaPicker) { shared.modes?.closeWindow?.(shared._csaPicker); shared._csaPicker = null; } },
    topWindowIsMessageBox: () => (shared.modes?.topWindow?.() ?? null) instanceof ActionTextBox,
    gamePaused: () => gamePaused(),
    map: { open: () => csaMapOpen(), close: () => csaMapClose() },
    mousePosition: () => shared._csaMouse,
    screenRect: () => ({ x: 0, y: 0, width: canvas.width, height: canvas.height }),
    date: () => { const d = dateFromClassicMinutes(skyMinutes()); return { day: d.day, month: d.month }; },
    effects: {
      isWaterWalking: () => isEntityWaterWalking(playerEntity),
      bundleNames: () => liveBundles(playerEntity).map((b) => b.name),
      assignBundle: (spec) => csaAssignBundle(spec),
      removeBundle: (name) => removeBundleNamed(playerEntity, name),
    },
  }) : null;
  setEotbComeSailAway(csaRuntime ? { send: csaRuntime.MessageReceiver, colliderBounds: (go) => csaColliderBoundsInChildren({ models: csa.models }, go) } : null);
  if (csaRuntime) {
    if (bootLoadPick) void csa.preload(); else csa.preloadSoon();
    registerModSaveData(COME_SAIL_AWAY_VENDOR, csaRuntime);
    for (const k of ['giveboat', 'placeboat', 'printboats', 'identifyboat', 'purgeboat']) registerCommand(CSA_CONSOLE[k].name, CSA_CONSOLE[k].description, CSA_CONSOLE[k].usage, (args) => csaRuntime.console[k](args ?? []));
    const csaLiveList = (c) => (c === playerEntity.items ? () => playerEntity.items : c === playerEntity.wagonItems ? () => playerEntity.wagonItems : c);
    for (const [templateIndex, use] of [[CSA_PARTS_TEMPLATE, 'useBoatParts'], [CSA_DEED_TEMPLATE, 'useBoatDeed']]) {
      registerItemUseHandler(templateIndex, Object.assign((item, collection) => {
        if (!csaOn()) return null;
        _csaInventoryClosed = false;
        let used = false;
        shared.csaCall(() => { used = csaRuntime[use](item, csaLiveList(collection)); });
        return used || _csaInventoryClosed ? { kind: 'comeSailAway', closesWindow: _csaInventoryClosed } : null;
      }, { usable: () => csaOn() }));
    }
    playerTicker.subscribe((from, to) => { if (to > from) shared.csaCall(() => csaRuntime.OnNewMagicRound()); });
    shared._onWeatherChange = (w) => shared.csaCall(() => csaRuntime.OnWeatherChange(WEATHER_TYPES.indexOf(w)));
  } else {
    registerModSaveData(COME_SAIL_AWAY_VENDOR, comeSailAwayCarrier({ ship: { assign: (type) => assignShipToPlayer(playerEntity, SHIP_TYPES[type], { addPermanentScene: shipPermanentScenes }), removePermanentScene: (name) => removePermanentScene(_sceneCache(), name) } }));
  }
  let _csaInventoryClosed = false;
  shared._csaPicker = null;
  const holdDoor = createHoldDoor({
    csa: () => (csaOn() ? csaRuntime : null),
    aboard: () => (shared.navalOn() ? shared.naval?.boatInPlay?.() ?? null : null) ?? (csaRuntime?.AllBoats ?? []).find((b) => b?.uid != null && csaStandsOn(b)) ?? null,
    cabin: () => shared.modes?.sailingCabin ?? null,
    partsOf: (uid) => (playerEntity.items ?? []).find((it) => it?.templateIndex === CSA_PARTS_TEMPLATE && it.UID === uid) ?? null, toPack: (it) => addItem((playerEntity.items ??= []), it),
    openHold: (loot) => {
      if (!inventoryDoorReady()) return false;
      const w = shared.makeInventoryWindow({ loot, ...(loot.onClose ? { onClose: loot.onClose } : {}) });
      if (w && !shared.modes?.mountWindow?.(w)) { (w.dispose?.bind(w) ?? w._closeSilently?.bind(w))?.(); return false; }
      return !!w;
    },
    nameOf: (uid) => shared.fleetHost?.nameOf?.({ uid }) ?? '',
    say: (text) => townTalk.say(text),
  });
  registerContainerLootHandler(COME_SAIL_AWAY_VENDOR, (a) => { if (a.containerType === LOOT_CONTAINER_TYPES.ShopShelves) shared.csaShelfStocked(a.items); });
  function csaReanchor(offset) {
    if (csaRuntime) shared.csaCall(() => csaRuntime.OnWorldReanchored(offset)); else csa.offsetAll(offset);
    csaPeers.rebase(offset);
    csaSyncColliders();
  }
  const csaRender = csaRuntime ? new ComeSailAwayRenderer(renderer) : null;
  if (csaRender) void warmPrograms(csaRender.warmSteps());
  let _csaWaveLoad = null;
  function csaWaveFrames() {
    _csaWaveLoad ??= (async () => {
      const r = await fetch(csaWaveDerivedUrl);
      if (!r.ok) throw new Error(`derived.json: ${r.status}`);
      const derived = await r.json();
      const names = [];
      const specs = Array.from({ length: CSA_WAVE_FRAME_COUNT }, (_, i) => {
        const d = derived[`112395_2-${i}`];
        if (!d || d.key !== 'ff00ffff' || d.from?.[0] !== 303 || d.from?.[1] !== 1) throw new Error(`112395_2-${i}: not a frame over TEXTURE.303 record 1 keyed ff00ffff`);
        if (!names.includes(d.paint)) names.push(d.paint);
        return { paint: names.indexOf(d.paint), scroll: d.scroll, tile: d.tile, size: d.size };
      });
      const paints = await Promise.all(names.map(async (n) => {
        const pr = await fetch(csaWavePaintUrl(n));
        if (!pr.ok) throw new Error(`${n}: ${pr.status}`);
        return decodePng(new Uint8Array(await pr.arrayBuffer()));
      }));
      const t = await getTexture(303);
      const bm = t?.getDFBitmap(1, 0);
      if (!bm?.width) throw new Error('TEXTURE.303 record 1 is not in this ARENA2');
      csaRender.setWaveFrames({ paints, snow: classicRecordRgba(bm, palette), specs });
    })().catch((e) => console.warn('[come-sail-away] the waves\' pictures did not load', e));
  }
  let _csaParticleLoad = null;
  function csaParticleTextures() {
    _csaParticleLoad ??= (async () => {
      const r = await fetch(new URL('../../../vendor/come-sail-away/Textures/112395_0-0.png', import.meta.url).href);
      if (!r.ok) throw new Error(`112395_0-0.png: ${r.status}`);
      csaRender.setParticleTexture('112395_0-0', await decodePng(new Uint8Array(await r.arrayBuffer())));
      csaRender.setParticleTexture('Default-Particle', csaSoftParticleTexture(), { linear: true });
    })().catch((e) => console.warn('[come-sail-away] the particles\' pictures did not load', e));
  }
  const csaClipKey = (name) => `come-sail-away/${name}`;
  let _csaSoundLoad = null;
  function csaSounds() {
    _csaSoundLoad ??= Promise.all(CSA_AUDIO_CLIPS.map(async (name) => {
      const r = await fetch(csaSoundUrl(name));
      if (!r.ok) throw new Error(`${name}.ogg: ${r.status}`);
      await audio.registerSound(csaClipKey(name), new Uint8Array(await r.arrayBuffer()));
    })).catch((e) => console.warn('[come-sail-away] the boats\' sounds did not load', e));
    return _csaSoundLoad;
  }
  if (csaRuntime) csaSounds();
  if (csaRender) { csaWaveFrames(); csaParticleTextures(); }
  function csaSourceOneShot(src, node, clip, volumeScale = 1) {
    csaSounds();
    if (!node?.activeInHierarchy) return;
    audio.play3d(csaClipKey(clip), [...node.position], shared.csaUnityGain((src.m_Volume ?? 1) * volumeScale), { refDistance: src.MinDistance ?? 1, maxDistance: src.MaxDistance ?? 500, distanceModel: 'inverse', pitch: src.m_Pitch ?? 1 });
  }
  const _csaLoops = new Map();
  const _csaSourceNodes = new WeakMap();
  const _csaSeaReach = new WeakMap();
  const navalIsWater = (x, z, hull = 0) => {
    const p = shared.csaPixelAt(x, z);
    if (!p) return false;
    const t = shared.csaTerrainOf(p);
    if (!p.deepWaters && csaTileMapIndexAtPosition([x, 0, z], t) !== 0) return false;
    if (!p.deepWaters) return true;
    const floor = surfaceAt(x, z);
    return Number.isFinite(floor) && floor < tvSeaY() - (hull < 0 ? 0.05 : navalDraftOf(hull));
  };
  let _navalHarbourAt = null;
  const navalHarbourNear = () => {
    const p = shared.playerTravelPixel();
    const key = `${p.x},${p.y}`;
    if (_navalHarbourAt?.key !== key) {
      const towns = [];
      const isle = etherSea && inEther(p.x, p.y) ? shared.etherPortNear(p.x, p.y) : null;
      const loc = isle ? etherPlaceAt(isle.px, isle.py) : null;
      if (loc?.exterior?.exteriorData) towns.push({ id: `ether:${isle.key}`, loc, x: isle.px, y: isle.py, name: isle.name, reach: ETHER_HARBOUR_REACH });
      for (const [dx, dy] of isle ? [] : HARBOUR_TOWN_ORDER) {
        if (!shared.csaIsPortTown(p.x + dx, p.y + dy)) continue;
        const summary = travelLocationSummaryAt(mapDict, p.x + dx, p.y + dy);
        const loc = summary ? maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex) : null;
        if (loc?.exterior?.exteriorData) towns.push({ id: summary.id, loc, x: p.x + dx, y: p.y + dy, name: maps.getRegion(summary.regionIndex)?.mapNames?.[summary.mapIndex] ?? null });
      }
      _navalHarbourAt = { key, towns };
    }
    return _navalHarbourAt.towns.map((t) => harbourOf(t, { state, built: shared.csaPixelAt, woods: shared.woods }));
  };
  const harbourBook = createHarbourBook({
    harbourNear: navalHarbourNear,
    isWater: navalIsWater,
  });
  const _deckBodies = new Set();
  function openEtherChart() {
    const heading = () => { const boat = csaRuntime?.isSailing?.() ? csaRuntime.state.CurrentBoat : null; if (!boat) return cam.yaw; const f = boatForward(boat, cam.yaw); return Math.atan2(f[0], f[2]); };
    const word = () => { const p = shared.playerTravelPixel(); return { ...shared.etherHost.chart(p.x, p.y, heading()), ...shared.seaVentures.chartWord() }; };
    let why = 'close';
    const win = createEtherChartOverlay({ word, overworld: () => !!shared.travelView && travelViewAllowed().ok, onClose: (reason) => { why = reason; } });
    if (!win) return false;
    townTalk.showOverlay(win, () => { if (why === 'overworld') shared.travelView?.enter(); });
    return true;
  }
  return {
    _csaBoatIds, _csaBoxes, _csaBuckets, _csaLoops, _csaMapKeys, _csaSeaReach, _csaSourceNodes, _csaTerrains,
    _deckBodies, caravanRooms, csaAboard, csaClipKey, csaDrawList, csaFinishBoarding, csaHelmInput, csaJourneyHelm,
    csaParticleTextures, csaPassengersOn, csaPeers, csaRaycast, csaReanchor, csaRender, csaRuntime,
    csaSetPlayerPosition, csaSounds, csaStandsOn, csaSyncColliders, csaWaveFrames, harbourBook, holdDoor,
    navalIsWater, openEtherChart, packedItemsCodec, sailingCabins,
  };
}
