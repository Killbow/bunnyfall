// Snow tiers around the player (local window, middle ring, blanket, far track mask), ported from the snow mod over
// the rules in snowfall.js. GL-free: it keeps meshes and masks as arrays and reports what changed;
// src/render/snowfallSurface.js uploads and draws them, and snowfallHost.js hands it the frame and the world.

import {
  SnowpackState, resolveSnowDepth, encodeStaticSnow, staticSnowMultiplier, snapToGrid, fullSnowMask, rasterizeTrack,
  scrollMask, containsDeformation, snowContactRamp, PersistentTrackField, CorpseImpressions, contextOf, SNOW_EXCLUDED,
  outsideWeight, rectWeight, pathEdgeDistance, interpolateQuad, snowfallSettings, contextInto,
} from './snowfall.js';
import { roundToInt } from '../world/mathf.js';
import { dateFromClassicMinutes, seasonValue, SEASONS } from '../world/gameDate.js';
import { getWorldClimateSettings, CLIMATE_BASE_TYPES } from '../formats/mapsFile.js';

const f32 = Math.fround;

export const SNOW_SURFACE_OFFSET = f32(0.008);
export const SNOW_GUARD_BAND = 12;
const TERRAIN_RETRY_SECONDS = 0.25;
const REFILL_INTERVAL_SECONDS = 0.5;
const MAX_STATIC_MASK = 192;
const RECENTER_SAMPLES = 1024, FULL_REBUILD_SAMPLES = 3072, CATCH_UP_SAMPLES = 4096;
export const SNOW_FRAME_BUDGET_MS = 2;
const BUDGET_CHECK = 127;
const clockMs = () => globalThis.performance?.now?.() ?? Date.now();
const RETARGET_DELAY_SECONDS = 0.05;
const MAX_PENDING_TRACKS = 256;
const HARD_BOUNDARY_CONTACT_WIDTH = 3;
const NPC_SAMPLE_INTERVAL_SECONDS = 0.1;
const MAX_NPC_SEGMENT = 4;
const MAX_NPC_TRACK_DISTANCE_SQ = 102400;
export const MID = Object.freeze({ radius: 160, visible: 128, overlap: 24, mesh: 257, staticRes: 321, samples: 4096, catchUp: 8192, recenter: 20, snap: 10, history: 641, pendingMax: 512, historyUpload: 0.1, clipStart: 104 });
export const BLANKET = Object.freeze({ mesh: 65, staticRes: 128, samplesPerFrame: 1024, pruneSeconds: 5 });
export const FAR = Object.freeze({ res: 641, radius: 320, recenter: 48, snap: 16 });

/**
 * @typedef {object} SnowTerrain
 * @property {number} mapX
 * @property {number} mapY
 * @property {number} size
 * @property {Uint8Array} tileMap
 * @property {number} winterArchive
 * @property {(out: number[]) => number[]} origin
 * @property {(lx: number, lz: number) => number} height
 * @property {(lx: number, lz: number, out: number[]) => number[]} normal
 * @property {(lx: number, lz: number) => boolean} [bare]
 * @property {any} roads
 * @property {any} [stamp]
 */
/**
 * @typedef {object} SnowWorld
 * @property {(x: number, z: number) => (SnowTerrain|null)} terrainAt
 * @property {(ring: number) => SnowTerrain[]} terrainsNear
 * @property {(minX: number, minZ: number, maxX: number, maxZ: number) => SnowTerrain[]} terrainsIn
 * @property {(x: number, z: number) => number[]} toGlobal
 * @property {(minX: number, minZ: number, maxX: number, maxZ: number) => {minX:number,minZ:number,maxX:number,maxZ:number}[]} settlements
 * @property {(gx: number, gz: number, radius: number) => any[]} [footprints]
 * @property {number} [terrainDistance]
 */

const v3 = () => [0, 0, 0];
const distanceF = (ax, ay, bx, by) => { const dx = f32(ax - bx), dy = f32(ay - by); return f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy)))); };
const steepnessOf = (n) => Math.acos(Math.max(-1, Math.min(1, n[1]))) * (180 / Math.PI);

export class SnowContext {
  /** @param {SnowWorld} world */
  constructor(world, coverage) {
    this.world = world;
    this.coverage = coverage;
    this.settlements = [];
    this.locations = [];
    this.roads = [];
    this.settings = null;
    this.settlementFeather = 0;
    this.locationFeather = 0;
    this._tile = { tile: 0, u: 0, v: 0 };
  }

  prepare(cx, cz, radius, feather, loaderFeather, s) {
    this.settlements = []; this.roads = [];
    this.settings = s;
    this.settlementFeather = feather;
    this.locationFeather = loaderFeather;
    const [gx, gz] = this.world.toGlobal(cx, cz);
    this.locations = s?.locationLoaderIntegration && this.world.footprints ? this.world.footprints(gx, gz, radius + loaderFeather) : [];
    const reach = s?.basicRoadsIntegration ? Math.max(s.pathBoundaryFeather, s.roadBermWidth) : 0;
    const span = Math.ceil((radius + Math.max(feather, reach)) * 40) / 40;
    const minGX = Math.max(0, gx - span), minGZ = Math.max(0, gz - span), maxGX = Math.min(819200, gx + span), maxGZ = Math.min(409600, gz + span);
    if (s?.basicRoadsIntegration) {
      for (const t of this.world.terrainsIn(minGX, minGZ, maxGX, maxGZ)) {
        const roads = t.roads;
        if (!roads || (roads.pathTiles === 0 && roads.roadTiles === 0)) continue;
        const o = t.origin(v3());
        const [ox, oz] = this.world.toGlobal(o[0], o[2]);
        this.roads.push({ data: roads, x: ox, z: oz, tileMetres: f32(t.size / 128), archive: t.winterArchive, mapX: t.mapX, mapY: t.mapY });
      }
    }
    this.settlements = this.world.settlements(minGX, minGZ, maxGX, maxGZ);
  }

  sample(x, z, out = new Uint8Array(4), o = 0) {
    let path = 0, berm = 0, settle = 0, cap = 0;
    const s = this.settings;
    if ((this.roads.length && s) || this.settlements.length || this.locations.length) {
      const g = this.world.toGlobal(x, z), gx = g[0], gz = g[1];
      if (this.roads.length && s) {
        for (const r of this.roads) {
          const tx = f32((gx - r.x) / r.tileMetres), tz = f32((gz - r.z) / r.tileMetres);
          if (tx < -1 || tz < -1 || tx > 129 || tz > 129) continue;
          path = Math.max(path, r.data.samplePath(tx, tz, r.tileMetres, s.pathBoundaryFeather));
          if (s.roadBermsEnabled && this.coverage) berm = Math.max(berm, r.data.sampleBerm(tx, tz, r.tileMetres, s.roadBermWidth, r.archive, this.coverage));
        }
      }
      if (this.settlements.length) settle = rectWeight(this.settlements, gx, gz, this.settlementFeather);
      if (this.locations.length) cap = rectWeight(this.locations, gx, gz, this.locationFeather);
    }
    out[o] = settle; out[o + 1] = cap; out[o + 2] = path; out[o + 3] = berm;
    return out;
  }

  pathTile(x, z, out = { tile: 0, u: 0, v: 0 }) {
    if (!this.roads.length) return null;
    const g = this.world.toGlobal(x, z), gx = g[0], gz = g[1];
    for (const r of this.roads) {
      const tx = f32((gx - r.x) / r.tileMetres), tz = f32((gz - r.z) / r.tileMetres);
      if (tx < 0 || tz < 0 || tx >= 128 || tz >= 128) continue;
      const ix = Math.floor(tx), iz = Math.floor(tz);
      out.tile = r.data.pathTile(ix, iz); out.u = f32(tx - ix); out.v = f32(tz - iz);
      return out;
    }
    return null;
  }
  pathLandCoverage(x, z) {
    const p = this.pathTile(x, z, this._tile);
    return p && p.tile !== 0 && pathEdgeDistance(p.tile, p.u, p.v) <= 0 ? 1 : 0;
  }
  roadOf(mapX, mapY) {
    for (const r of this.roads) if (r.mapX === mapX && r.mapY === mapY) return r;
    return null;
  }
  pathTileAt(mapX, mapY, tx, tz) {
    const r = this.roadOf(mapX, mapY);
    return r ? r.data.pathTile(tx, tz) : 0;
  }
  sameGround(o) {
    if (!o || o.settings !== this.settings || o.settlementFeather !== this.settlementFeather || this.locations.length || o.locations.length) return false;
    if (o.roads.length !== this.roads.length || o.settlements.length !== this.settlements.length) return false;
    for (let i = 0; i < this.roads.length; i++) {
      const a = this.roads[i], b = o.roads[i];
      if (a.data !== b.data || a.x !== b.x || a.z !== b.z || a.tileMetres !== b.tileMetres || a.archive !== b.archive) return false;
    }
    for (let i = 0; i < this.settlements.length; i++) {
      const a = this.settlements[i], b = o.settlements[i];
      if (a.minX !== b.minX || a.minZ !== b.minZ || a.maxX !== b.maxX || a.maxZ !== b.maxZ) return false;
    }
    return true;
  }
  sampleSettlement(x, z) {
    if (!this.settlements.length) return 0;
    const [gx, gz] = this.world.toGlobal(x, z);
    return rectWeight(this.settlements, gx, gz, this.settlementFeather);
  }
  sampleLocationCap(x, z) {
    if (!this.locations.length) return 0;
    const [gx, gz] = this.world.toGlobal(x, z);
    return rectWeight(this.locations, gx, gz, this.locationFeather);
  }
}

function sampleStaticSnow(world, coverage, context, s, x, z, out, o, t = world.terrainAt(x, z)) {
  if (!t || !t.tileMap || t.tileMap.length < 16384) return false;
  const og = t.origin(_o);
  const lx = x - og[0], lz = z - og[2];
  const u = Math.max(0, Math.min(1, f32(lx / t.size))), v = Math.max(0, Math.min(1, f32(lz / t.size)));
  const fx = f32(128 * u), fz = f32(128 * v);
  const ix = Math.max(0, Math.min(127, Math.trunc(fx))), iz = Math.max(0, Math.min(127, Math.trunc(fz)));
  const tile = t.tileMap[iz * 128 + ix];
  let cov = t.bare?.(lx, lz) ? 0 : coverage.sample(t.winterArchive, tile, Math.max(0, Math.min(1, f32(fx - ix))), Math.max(0, Math.min(1, f32(fz - iz))));
  if (cov === null) cov = tile >> 2 !== 0 ? 1 : 0;
  cov = Math.max(cov, context.pathLandCoverage(x, z));
  const mult = cov > 0 ? staticSnowMultiplier(cov, f32(steepnessOf(t.normal(lx, lz, _n))), s.maxSnowSlope) : 0;
  encodeStaticSnow(mult, cov, out, o);
  return true;
}
const _o = v3(), _n = v3();
export const snowUniforms = () => ({ origin: [0, 0, 0], depths: [0, 0, 0, 0], limits: [0, 0, 0, 0], dynMap: [0, 0, 0, 0], dynTexel: [0, 0, 0, 0], statMap: [0, 0, 0, 0], farMap: null, flags: [0, 0, 0, 0], radius: [0, 0, 0, 0], inner: [0, 0, 0, 0], outer: [0, 0, 0, 0], boundaryFade: 0, darkening: 0 });
const put4 = (a, x, y, z, w) => { a[0] = x; a[1] = y; a[2] = z; a[3] = w; return a; };
const copy3 = (a, i, b, j) => { b[j] = a[i]; b[j + 1] = a[i + 1]; b[j + 2] = a[i + 2]; };
const copy4 = (a, i, b, j) => { b[j] = a[i]; b[j + 1] = a[i + 1]; b[j + 2] = a[i + 2]; b[j + 3] = a[i + 3]; };
const _quad = { height: 0, normal: [0, 0, 0], contextA: null, contextB: null, contextC: null, blend: [0, 0, 0], offset: 0 };

export class DirtyRect {
  constructor() { this.full = true; this.x0 = Infinity; this.z0 = Infinity; this.x1 = -1; this.z1 = -1; }
  all() { this.full = true; }
  add(x, z) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (z < this.z0) this.z0 = z; if (z > this.z1) this.z1 = z; }
  get any() { return this.full || this.x1 >= 0; }
  take() {
    if (!this.any) return null;
    const out = this.full ? { full: true } : { full: false, x: this.x0, z: this.z0, w: this.x1 - this.x0 + 1, h: this.z1 - this.z0 + 1 };
    this.full = false; this.x0 = Infinity; this.z0 = Infinity; this.x1 = -1; this.z1 = -1;
    return out;
  }
}

export class SnowfallRuntime {
  /**
   * @param {object} o
   * @param {SnowWorld} o.world
   * @param {any} o.coverage
   * @param {any} [o.settings]
   * @param {number} [o.frameBudgetMs]
   * @param {() => number} [o.clock]
   */
  constructor({ world, coverage, settings = snowfallSettings(), frameBudgetMs = SNOW_FRAME_BUDGET_MS, clock = clockMs }) {
    this.world = world;
    this.frameBudgetMs = frameBudgetMs;
    this.clock = clock;
    this.frameStart = 0;
    this.coverage = coverage;
    this.settings = settings;
    const toGlobal = (x, z) => world.toGlobal(x, z);
    this.snowpack = new SnowpackState();
    this.snowpack.configure(settings, false);
    this.tracks = new PersistentTrackField(toGlobal);
    this.corpses = new CorpseImpressions(toGlobal);
    this.corpses.enabled = settings.corpseImpressionsEnabled;
    this.corpses.width = settings.corpseImpressionWidth;
    this.context = new SnowContext(world, coverage);
    this.corpseScanPending = true;
    this.corpseProjectionPending = false;
    this.lastGameSeconds = 0;
    this.nextRefillTime = 0;
    this.refillRemainder = 0;
    this.isSnowing = false;
    this.hasEnvironmentEligibility = false;
    this.lastEnvironmentEligible = false;
    this.npcTargets = new Map();
    this.nextNpcSampleTime = 0;
    this.npcSegmentsWritten = 0; this.npcSamplePasses = 0;
    this.stampAttempts = 0; this.stampsWritten = 0; this.lastStampChanged = 0; this.lastStampStatus = 'not evaluated';
    this.staleCancellations = 0;
    this.local = this._newLocal();
    this.mid = this._newMid();
    this.blanket = this._newBlanket();
    this.far = this._newFar();
    this.snowpack.resetClock(0);
    this.dirty = { localMesh: true, localStatic: true, mid: true, blanket: new Set(), depths: true };
    this.rects = { local: new DirtyRect(), mid: new DirtyRect(), far: new DirtyRect() };
  }

  get gridRadius() { return f32(this.settings.snowRadius + SNOW_GUARD_BAND); }
  get gridDiameter() { return f32(this.gridRadius * 2); }
  get maskTexel() { return f32(this.gridDiameter / (this.settings.maskResolution - 1)); }
  get staticRes() { return Math.min(Math.min(this.settings.maskResolution, this.settings.meshResolution), MAX_STATIC_MASK); }
  get staticTexel() { return f32(this.gridDiameter / (this.staticRes - 1)); }
  get meshCell() { return f32(this.gridDiameter / (this.settings.meshResolution - 1)); }
  get renderedDepth() { return this.settings.debugSnowDepthOverride > 0 ? this.settings.debugSnowDepthOverride : f32(this.snowpack.wildernessDepth); }
  get renderedSettlementDepth() { return this.settings.debugSnowDepthOverride > 0 ? this.settings.debugSnowDepthOverride : f32(this.snowpack.settlementDepth); }
  get renderedLocationDepth() { return this.settings.debugSnowDepthOverride > 0 ? this.settings.debugSnowDepthOverride : this.settings.locationLoaderMaximumDepth; }

  applySettings(next) {
    const prev = this.settings;
    if (!next || next === prev) return;
    const changed = (...keys) => keys.some((k) => prev[k] !== next[k]);
    const rebuildGrid = changed('snowRadius', 'meshResolution', 'maskResolution');
    const rebuildStatic = changed('maxSnowSlope', 'basicRoadsIntegration');
    const rebuildContext = changed('settlementBoundaryFeather', 'locationLoaderIntegration', 'locationLoaderBoundaryFeather', 'basicRoadsIntegration', 'pathBoundaryFeather', 'roadBermsEnabled', 'roadBermWidth');
    const reevaluate = changed('activationOverride');
    const resetPhase = changed('snowfallDepthStep', 'snowfallDepthHours', 'meltDepthStep', 'meltDepthHours');
    const L = this.local;
    if (rebuildGrid || rebuildStatic || reevaluate) { L.recentering = false; L.fullRebuild = false; }
    this.settings = next;
    if (this.corpses.enabled !== next.corpseImpressionsEnabled && next.corpseImpressionsEnabled) this.corpseScanPending = true;
    this.corpses.enabled = next.corpseImpressionsEnabled;
    this.corpses.width = next.corpseImpressionWidth;
    if (!this.corpses.enabled) this.corpses.clear();
    this.corpseProjectionPending = true;
    this.snowpack.configure(next, resetPhase);
    if (rebuildGrid) L.resourceRebuild = true;
    if (rebuildStatic || reevaluate) L.staticRebuild = true;
    if (rebuildContext && !rebuildGrid && !rebuildStatic && !reevaluate) this._rebuildCommittedContext();
    if (rebuildContext) this.blanket.contextRevision++;
    if (rebuildStatic || reevaluate) this.mid.rebuildPending = true;
    else if (rebuildContext) { this.mid.rebuildPending = true; this.mid.building = false; }
    this.mid.reuse = null;
  }

  _newLocal() {
    const s = this.settings, res = s.meshResolution, mres = s.maskResolution, sres = this.staticRes;
    const n = res * res;
    const L = {
      res, mres, sres,
      pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), uv: new Float32Array(n * 2),
      nextPos: new Float32Array(n * 3), nextNrm: new Float32Array(n * 3),
      index: null,
      dynamic: fullSnowMask(mres), scroll: fullSnowMask(mres),
      statics: new Uint8Array(sres * sres * 4), nextStatics: new Uint8Array(sres * sres * 4),
      context: new Uint8Array(sres * sres * 4), nextContext: new Uint8Array(sres * sres * 4),
      center: [0, 0], dynCenter: [0, 0], statCenter: [0, 0], lattice: [0, 0], baseY: 0,
      hasCenter: false, meshReady: false, staticReady: false,
      heightRebuild: true, staticRebuild: true, resourceRebuild: false,
      requiresFullProjection: true, hasDeformation: false,
      recentering: false, fullRebuild: false, outrun: false, nextCenter: [0, 0], nextDyn: [0, 0], nextStat: [0, 0],
      meshDelta: [0, 0], statDelta: [0, 0], meshCursor: 0, statCursor: 0, nextRetry: 0,
      lastStamp: [0, 0], hasLastStamp: false,
      pending: [],
      visible: false,
    };
    const normal = encodeStaticSnow(1, 1);
    for (let k = 0; k < sres * sres; k++) L.statics.set(normal, k * 4);
    L.context.fill(0);
    for (let i = 0; i < res; i++) {
      const v = f32(i / (res - 1));
      for (let j = 0; j < res; j++) { const k = i * res + j; L.uv[k * 2] = f32(j / (res - 1)); L.uv[k * 2 + 1] = v; }
    }
    L.index = gridIndices(res);
    return L;
  }

  frame(f) {
    const s = this.settings;
    let L = this.local;
    this.frameStart = this.clock();
    if (L.resourceRebuild) { this._rebuildGrid(); L = this.local; }
    this._updateEligibility(f);
    if (this.corpseScanPending) {
      this.corpseScanPending = false;
      if (this.corpses.enabled) for (const c of f.corpses ?? []) this.corpses.register(c);
      this.corpseProjectionPending = true;
    }
    this._processSnowpack(f);
    this._processRefill(f);
    if (!s.enabled || !this.lastEnvironmentEligible || f.inside || !f.player) {
      this._midTick(false, null, f, false);
      this._blanketTick(false, null, f, false, s.snowRadius);
      L.visible = false;
      L.hasLastStamp = false;
      this._resetNpcAnchors();
      return this.visibleTiers();
    }
    const px = f.player.x, pz = f.player.z;
    this.outerCenter = [px, pz];
    if (!L.hasCenter) {
      L.center = snapToGrid(px, pz, this.meshCell, L.lattice[0], L.lattice[1]);
      L.dynCenter = snapToGrid(px, pz, this.maskTexel, L.lattice[0], L.lattice[1]);
      L.statCenter = snapToGrid(px, pz, this.staticTexel, L.lattice[0], L.lattice[1]);
      L.hasCenter = true;
      L.heightRebuild = true; L.staticRebuild = true;
    }
    if (L.recentering && Math.hypot(px - L.nextCenter[0], pz - L.nextCenter[1]) > Math.max(s.recenterDistance * 1.5, 9)) this._cancelForRetarget(f);
    if (!L.recentering && (L.heightRebuild || L.staticRebuild) && f.now >= L.nextRetry) this._beginRecenter(px, pz, true);
    else if (!L.recentering && L.meshReady && L.staticReady && f.now >= L.nextRetry && Math.hypot(px - L.center[0], pz - L.center[1]) > s.recenterDistance) this._beginRecenter(px, pz, false);
    if (L.recentering) this._processRecenter(px, pz, f);
    L.visible = L.meshReady && L.staticReady;
    if (L.meshReady && L.staticReady) { this._stampPlayer(f); this._stampNpcs(f); } else this._resetNpcAnchors();
    if (this.corpseProjectionPending) {
      this.corpseProjectionPending = false;
      this._projectCorpsesLocal();
      this._midProjectCorpses();
      this._farProjectCorpses();
    }
    const distant = s.streamedBlanketPrototype && s.distantTracksEnabled;
    this._farTick(distant, px, pz);
    const allowBuild = !L.recentering && !L.heightRebuild && !L.staticRebuild;
    const midShown = this._midTick(true, [px, pz], f, allowBuild);
    L.visible = L.meshReady && L.staticReady && !midShown;
    this._blanketTick(true, [px, pz], f, allowBuild && !this.mid.building, midShown ? MID.visible : s.snowRadius);
    return this.visibleTiers();
  }

  visibleTiers() {
    return { local: this.local.visible, mid: this.mid.visible, blanket: this.blanket.active, far: this.far.ready && this.settings.streamedBlanketPrototype && this.settings.distantTracksEnabled };
  }

  _updateEligibility(f) {
    const s = this.settings;
    const eligible = s.activationOverride === 1 || (s.activationOverride !== 2 && !f.desert && f.winter);
    if (!this.hasEnvironmentEligibility) { this.hasEnvironmentEligibility = true; this.lastEnvironmentEligible = eligible; return; }
    if (eligible === this.lastEnvironmentEligible) return;
    this.lastEnvironmentEligible = eligible;
    const L = this.local;
    L.recentering = false; L.fullRebuild = false;
    if (!eligible) this.clearDynamicMask();
    L.staticReady = false; L.staticRebuild = true;
  }

  _processSnowpack(f) {
    if (f.snowing !== this.isSnowing) {
      if (this.snowpack.advance(f.gameSeconds, f.winter, f.desert, f.snowing)) this.dirty.depths = true;
      this.isSnowing = f.snowing;
      return;
    }
    if (this.snowpack.advance(f.gameSeconds, f.winter, f.desert, this.isSnowing)) this.dirty.depths = true;
  }

  _processRefill(f) {
    if (f.now < this.nextRefillTime) return;
    this.nextRefillTime = f.now + REFILL_INTERVAL_SECONDS;
    const now = f.gameSeconds;
    if (this.lastGameSeconds === 0 || now < this.lastGameSeconds) { this.lastGameSeconds = now; this.refillRemainder = 0; return; }
    const elapsed = now - this.lastGameSeconds;
    this.lastGameSeconds = now;
    const L = this.local;
    const deformed = L.hasDeformation || this.mid.hasDeformation || this.tracks.hasDeformation;
    if ((!deformed && !this.corpses.hasImpressions) || elapsed === 0) return;
    const hours = this.isSnowing ? this.settings.snowfallRefillHours : this.settings.passiveRefillHours;
    const all = () => { if (deformed) this.clearDynamicMask(); this.corpseProjectionPending = this.corpses.refill(255) || this.corpseProjectionPending; };
    if (hours <= 0) { all(); return; }
    const share = f32(f32(elapsed) / f32(hours * 3600));
    if (share >= 1) { all(); return; }
    this.refillRemainder = f32(this.refillRemainder + f32(share * 255));
    const step = Math.floor(this.refillRemainder);
    if (step <= 0) return;
    this.refillRemainder = f32(this.refillRemainder - step);
    if (deformed) {
      // A tier holding no tracks is not swept or uploaded: hasDeformation is set by every write of a red value
      // and cleared when no pixel is under 255.
      if (L.hasDeformation) {
        let any = false;
        const px = L.dynamic;
        for (let k = 0; k < px.length; k += 4) { const r = px[k]; if (r === 255) continue; const v = r + step; if (v >= 255) px[k] = 255; else { px[k] = v; any = true; } }
        this.rects.local.all();
        L.hasDeformation = any;
      }
      this._midRefill(step);
      this.tracks.refill(step);
      this._farRefill(step);
    }
    this.corpseProjectionPending = this.corpses.refill(step) || this.corpseProjectionPending;
    if (!L.hasDeformation && !this.mid.hasDeformation && !this.tracks.hasDeformation && !this.corpses.hasImpressions) this.refillRemainder = 0;
  }

  clearDynamicMask(clearPersistent = true) {
    const L = this.local;
    L.dynamic.fill(255);
    this.rects.local.all();
    L.hasDeformation = false;
    L.hasLastStamp = false;
    this.refillRemainder = 0;
    L.pending.length = 0;
    this._midClearHistory();
    this._farClear();
    if (clearPersistent) this.tracks.clear(); else L.requiresFullProjection = true;
    this.corpseProjectionPending = true;
  }

  _rebuildGrid() {
    const lattice = this.local.lattice;
    this.local = this._newLocal();
    this.local.lattice = lattice;
    this.refillRemainder = 0;
    this.dirty.localMesh = this.dirty.localStatic = true; this.rects.local.all();
    this.dirty.gridRebuilt = true;
  }

  _beginRecenter(px, pz, full) {
    const L = this.local, s = this.settings;
    L.fullRebuild = full;
    L.nextCenter = snapToGrid(px, pz, this.meshCell, L.lattice[0], L.lattice[1]);
    L.nextDyn = snapToGrid(px, pz, this.maskTexel, L.lattice[0], L.lattice[1]);
    L.nextStat = snapToGrid(px, pz, this.staticTexel, L.lattice[0], L.lattice[1]);
    this.context.prepare(L.nextStat[0], L.nextStat[1], this.gridRadius, s.settlementBoundaryFeather, s.locationLoaderBoundaryFeather, s);
    if (full) { L.meshDelta = [L.res, L.res]; L.statDelta = [L.sres, L.sres]; }
    else {
      L.meshDelta = [roundToInt(f32(f32(L.nextCenter[0] - L.center[0]) / this.meshCell)), roundToInt(f32(f32(L.nextCenter[1] - L.center[1]) / this.meshCell))];
      L.statDelta = [roundToInt(f32(f32(L.nextStat[0] - L.statCenter[0]) / this.staticTexel)), roundToInt(f32(f32(L.nextStat[1] - L.statCenter[1]) / this.staticTexel))];
    }
    L.meshCursor = 0; L.statCursor = 0;
    L.recentering = true;
  }

  _processRecenter(px, pz, f) {
    const L = this.local, s = this.settings;
    let budget = L.fullRebuild ? FULL_REBUILD_SAMPLES : RECENTER_SAMPLES;
    if (Math.hypot(px - L.center[0], pz - L.center[1]) > s.snowRadius * 0.65) budget = Math.max(budget, CATCH_UP_SAMPLES);
    const res = L.res, n = res * res, dia = this.gridDiameter;
    while (L.meshCursor < n && budget > 0) {
      const k = L.meshCursor++;
      const i = Math.floor(k / res), j = k - i * res;
      const sj = j + L.meshDelta[0], si = i + L.meshDelta[1];
      const lx = f32(f32(f32(j / (res - 1)) - 0.5) * dia), lz = f32(f32(f32(i / (res - 1)) - 0.5) * dia);
      if (sj >= 0 && sj < res && si >= 0 && si < res) {
        const from = si * res + sj;
        L.nextPos[k * 3] = lx; L.nextPos[k * 3 + 1] = L.pos[from * 3 + 1]; L.nextPos[k * 3 + 2] = lz;
        L.nextNrm[k * 3] = L.nrm[from * 3]; L.nextNrm[k * 3 + 1] = L.nrm[from * 3 + 1]; L.nextNrm[k * 3 + 2] = L.nrm[from * 3 + 2];
        continue;
      }
      const wx = f32(L.nextCenter[0] + lx), wz = f32(L.nextCenter[1] + lz);
      const t = this.world.terrainAt(wx, wz);
      if (!t) { this._cancelForRetry(f); return; }
      const og = t.origin(_o);
      L.nextPos[k * 3] = lx; L.nextPos[k * 3 + 1] = og[1] + t.height(wx - og[0], wz - og[2]) - L.baseY; L.nextPos[k * 3 + 2] = lz;
      const nr = t.normal(wx - og[0], wz - og[2], _n);
      L.nextNrm[k * 3] = nr[0]; L.nextNrm[k * 3 + 1] = nr[1]; L.nextNrm[k * 3 + 2] = nr[2];
      budget--;
      if ((budget & BUDGET_CHECK) === 0 && !L.outrun && this._spent()) return;
    }
    if (L.meshCursor < n) return;
    const sres = L.sres, sn = sres * sres;
    while (L.statCursor < sn && budget > 0) {
      const k = L.statCursor++;
      const i = Math.floor(k / sres), j = k - i * sres;
      const sj = j + L.statDelta[0], si = i + L.statDelta[1];
      if (sj >= 0 && sj < sres && si >= 0 && si < sres) {
        copy4(L.statics, (si * sres + sj) * 4, L.nextStatics, k * 4);
        copy4(L.context, (si * sres + sj) * 4, L.nextContext, k * 4);
        continue;
      }
      const wx = f32(L.nextStat[0] + f32(f32(f32(j / (sres - 1)) - 0.5) * dia));
      const wz = f32(L.nextStat[1] + f32(f32(f32(i / (sres - 1)) - 0.5) * dia));
      if (!sampleStaticSnow(this.world, this.coverage, this.context, s, wx, wz, L.nextStatics, k * 4)) { this._cancelForRetry(f); return; }
      this.context.sample(wx, wz, L.nextContext, k * 4);
      budget--;
      if ((budget & BUDGET_CHECK) === 0 && !L.outrun && this._spent()) return;
    }
    if (L.statCursor >= sn) this._commitRecenter();
  }

  _commitRecenter() {
    const L = this.local;
    const dx = roundToInt(f32(f32(L.nextDyn[0] - L.dynCenter[0]) / this.maskTexel)), dz = roundToInt(f32(f32(L.nextDyn[1] - L.dynCenter[1]) / this.maskTexel));
    if (dx !== 0 || dz !== 0) this._scrollDynamic(dx, dz);
    [L.pos, L.nextPos] = [L.nextPos, L.pos];
    [L.nrm, L.nextNrm] = [L.nextNrm, L.nrm];
    [L.statics, L.nextStatics] = [L.nextStatics, L.statics];
    [L.context, L.nextContext] = [L.nextContext, L.context];
    L.center = [...L.nextCenter]; L.dynCenter = [...L.nextDyn]; L.statCenter = [...L.nextStat];
    this._restorePersistentTracks(dx, dz);
    snowContactRamp(L.statics, L.sres, L.sres, Math.max(1, Math.ceil(HARD_BOUNDARY_CONTACT_WIDTH / this.staticTexel)));
    L.meshReady = true; L.staticReady = true;
    L.heightRebuild = false; L.staticRebuild = false;
    L.fullRebuild = false; L.recentering = false; L.outrun = false;
    L.nextRetry = 0;
    this.dirty.localMesh = true; this.dirty.localStatic = true;
    this._replayPendingTracks();
  }

  _rebuildCommittedContext() {
    const L = this.local;
    if (!L.hasCenter) return;
    this._fillContext(L.context, L.statCenter, L.sres * L.sres);
    this.dirty.localStatic = true;
    if (L.recentering) this._fillContext(L.nextContext, L.nextStat, L.statCursor);
  }
  _fillContext(px, center, count) {
    const s = this.settings, L = this.local, dia = this.gridDiameter;
    this.context.prepare(center[0], center[1], this.gridRadius, s.settlementBoundaryFeather, s.locationLoaderBoundaryFeather, s);
    for (let k = 0; k < count; k++) {
      const i = Math.floor(k / L.sres), j = k - i * L.sres;
      this.context.sample(f32(center[0] + f32(f32(f32(j / (L.sres - 1)) - 0.5) * dia)), f32(center[1] + f32(f32(f32(i / (L.sres - 1)) - 0.5) * dia)), px, k * 4);
    }
  }

  _cancelForRetry(f) {
    const L = this.local;
    L.recentering = false; L.fullRebuild = false;
    L.nextRetry = f.now + TERRAIN_RETRY_SECONDS;
  }
  _cancelForRetarget(f) {
    const L = this.local;
    // A window the player outran is rebuilt on the sample budget alone, not the port's millisecond budget,
    // or a machine that makes few samples a frame never completes it.
    if (L.fullRebuild) { L.heightRebuild = true; L.staticRebuild = true; L.outrun = true; }
    this.staleCancellations++;
    L.recentering = false; L.fullRebuild = false;
    L.nextRetry = f.now + RETARGET_DELAY_SECONDS;
  }

  _scrollDynamic(dx, dz) {
    const L = this.local;
    const out = scrollMask(L.dynamic, L.scroll, L.mres, dx, dz);
    this.rects.local.all();
    if (!out) { L.dynamic.fill(255); L.hasDeformation = false; this.refillRemainder = 0; return; }
    L.scroll = L.dynamic; L.dynamic = out;
    L.hasDeformation = containsDeformation(L.dynamic);
    if (!L.hasDeformation && !this.mid.hasDeformation && !this.corpses.hasImpressions) this.refillRemainder = 0;
  }

  _restorePersistentTracks(dx, dz) {
    const L = this.local;
    if (!L.hasCenter) return;
    let p = [0, -1, 0, -1];
    const r = L.mres;
    if (!L.requiresFullProjection && Math.abs(dx) < r && Math.abs(dz) < r) p = [Math.max(0, -dx), Math.min(r - 1, r - 1 - dx), Math.max(0, -dz), Math.min(r - 1, r - 1 - dz)];
    const n = this.tracks.applyToMask(L.dynamic, r, L.dynCenter[0], L.dynCenter[1], this.gridDiameter, p[0], p[1], p[2], p[3]);
    L.requiresFullProjection = false;
    this._projectCorpsesLocal();
    if (n > 0) { L.hasDeformation = true; this.rects.local.all(); }
  }
  _projectCorpsesLocal() {
    const L = this.local;
    if (L.hasCenter && this.corpses.project(L.dynamic, L.mres, L.dynCenter[0], L.dynCenter[1], this.gridDiameter)) this.rects.local.all();
  }

  _stampPlayer(f) {
    const L = this.local, s = this.settings, p = f.player;
    if (!p.grounded || p.swimming || p.levitating) { this.lastStampStatus = 'not grounded'; L.hasLastStamp = false; return; }
    if (!L.hasLastStamp) { L.lastStamp = [p.x, p.z]; L.hasLastStamp = true; this.lastStampStatus = 'grounded anchor established'; return; }
    const d = distanceF(L.lastStamp[0], L.lastStamp[1], p.x, p.z);
    if (d < s.playerStampSpacing) { this.lastStampStatus = `waiting for spacing: ${d.toFixed(3)}m`; return; }
    this.stampAttempts++;
    if (d > Math.max(2, s.snowRadius * 1.25)) { L.lastStamp = [p.x, p.z]; this.lastStampChanged = 0; this.lastStampStatus = `rejected teleport-sized segment: ${d.toFixed(2)}m`; return; }
    const hit = { inside: false };
    this.lastStampChanged = this._stampTrack(L.lastStamp[0], L.lastStamp[1], p.x, p.z, s.playerTrackWidth, s.playerRemainingSnow, hit);
    if (this.lastStampChanged > 0) this.stampsWritten++;
    this.lastStampStatus = hit.inside ? `segment ${d.toFixed(2)}m changed ${this.lastStampChanged} mask pixels` : `segment ${d.toFixed(2)}m queued until local window catches up`;
    L.lastStamp = [p.x, p.z];
  }

  _stampTrack(sx, sz, ex, ez, width, remaining, hit) {
    const L = this.local;
    width = f32(width + f32(this.settings.impressionShoulderWidth * 2));
    this.tracks.stampSegment(sx, sz, ex, ez, width, remaining);
    this._farStamp(sx, sz, ex, ez, width, remaining);
    this._midStamp(sx, sz, ex, ez, width, remaining);
    const R = this.gridRadius;
    const reach = f32(R + f32(width * 0.5));
    const c = L.dynCenter;
    hit.inside = Math.max(sx, ex) >= f32(c[0] - reach) && Math.min(sx, ex) <= f32(c[0] + reach) && Math.max(sz, ez) >= f32(c[1] - reach) && Math.min(sz, ez) <= f32(c[1] + reach);
    const inner = Math.max(0, f32(R - f32(width * 0.5)));
    const fully = Math.abs(f32(sx - c[0])) <= inner && Math.abs(f32(sz - c[1])) <= inner && Math.abs(f32(ex - c[0])) <= inner && Math.abs(f32(ez - c[1])) <= inner;
    if (!fully) { while (L.pending.length >= MAX_PENDING_TRACKS) L.pending.shift(); L.pending.push([sx, sz, ex, ez, width, remaining]); }
    if (!hit.inside) return 0;
    return this._rasterizeLocal(sx, sz, ex, ez, width, remaining);
  }
  _rasterizeLocal(sx, sz, ex, ez, width, remaining) {
    const L = this.local, R = this.gridRadius;
    const rect = this.rects.local;
    const n = rasterizeTrack(L.dynamic, L.mres, f32(L.dynCenter[0] - R), f32(L.dynCenter[1] - R), f32((L.mres - 1) / this.gridDiameter), 0.5, sx, sz, ex, ez, width, remaining, (x, z) => rect.add(x, z));
    if (n > 0) L.hasDeformation = true;
    return n;
  }
  _replayPendingTracks() {
    const L = this.local, R = this.gridRadius, c = L.dynCenter;
    const list = L.pending.splice(0);
    let total = 0;
    for (const [sx, sz, ex, ez, w, rem] of list) {
      const reach = f32(R + f32(w * 0.5));
      const inside = Math.max(sx, ex) >= f32(c[0] - reach) && Math.min(sx, ex) <= f32(c[0] + reach) && Math.max(sz, ez) >= f32(c[1] - reach) && Math.min(sz, ez) <= f32(c[1] + reach);
      if (!inside) continue;
      const n = this._rasterizeLocal(sx, sz, ex, ez, w, rem);
      total += n;
      if (n > 0) this.stampsWritten++;
    }
    if (total > 0) this.lastStampChanged = total;
  }

  _stampNpcs(f) {
    const s = this.settings;
    if (!s.npcTracksEnabled) { this._resetNpcAnchors(); return; }
    if (f.now < this.nextNpcSampleTime) return;
    this.nextNpcSampleTime = f.now + NPC_SAMPLE_INTERVAL_SECONDS;
    this.npcSamplePasses++;
    const seen = new Set();
    for (const n of f.npcs ?? []) {
      seen.add(n.id);
      let t = this.npcTargets.get(n.id);
      if (!t) { t = { hasAnchor: false, last: [0, 0] }; this.npcTargets.set(n.id, t); }
      if (!n.active) { t.hasAnchor = false; continue; }
      if (!(n.citizen || n.grounded) || (n.x - f.player.x) ** 2 + (n.z - f.player.z) ** 2 > MAX_NPC_TRACK_DISTANCE_SQ) { t.hasAnchor = false; continue; }
      if (!t.hasAnchor) { t.last = [n.x, n.z]; t.hasAnchor = true; continue; }
      const d = distanceF(t.last[0], t.last[1], n.x, n.z);
      if (d < s.npcStampSpacing) continue;
      if (d > MAX_NPC_SEGMENT) { t.last = [n.x, n.z]; continue; }
      let width = s.npcTrackWidth;
      if (!n.citizen && n.radius > 0) width = Math.max(f32(0.3), Math.min(f32(1.4), Math.max(width, f32(n.radius * 1.2))));
      const hit = { inside: false };
      if (this._stampTrack(t.last[0], t.last[1], n.x, n.z, width, s.npcRemainingSnow, hit) > 0 || !hit.inside) this.npcSegmentsWritten++;
      t.last = [n.x, n.z];
    }
    for (const id of this.npcTargets.keys()) if (!seen.has(id)) this.npcTargets.delete(id);
  }
  _resetNpcAnchors() {
    for (const t of this.npcTargets.values()) t.hasAnchor = false;
    this.nextNpcSampleTime = 0;
  }

  enemyDied(corpse) {
    if (this.corpses.register(corpse)) this.corpseProjectionPending = true;
  }

  _newMid() {
    const n = MID.mesh * MID.mesh, sn = MID.staticRes * MID.staticRes;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < MID.mesh; i++) for (let j = 0; j < MID.mesh; j++) { const k = i * MID.mesh + j; uv[k * 2] = f32(j / 256); uv[k * 2 + 1] = f32(i / 256); }
    return {
      uv, index: gridIndices(MID.mesh),
      pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3),
      nextPos: new Float32Array(n * 3), nextNrm: new Float32Array(n * 3),
      ctxA: new Float32Array(n * 4), ctxB: new Float32Array(n * 4), ctxC: new Float32Array(n * 4), heights: new Float32Array(n * 4), bnrm: new Float32Array(n * 3),
      nextCtxA: new Float32Array(n * 4), nextCtxB: new Float32Array(n * 4), nextCtxC: new Float32Array(n * 4), nextHeights: new Float32Array(n * 4), nextBnrm: new Float32Array(n * 3),
      meshTile: new Uint8Array(n), nextMeshTile: new Uint8Array(n), statTile: new Uint8Array(sn), nextStatTile: new Uint8Array(sn),
      tiles: [], buildTiles: [], source: null, reuse: null,
      statics: new Uint8Array(sn * 4), nextStatics: new Uint8Array(sn * 4), context: new Uint8Array(sn * 4), nextContext: new Uint8Array(sn * 4),
      history: fullSnowMask(MID.history), scroll: fullSnowMask(MID.history),
      context0: new SnowContext(this.world, this.coverage),
      center: [0, 0], buildCenter: [0, 0], lattice: [0, 0], localCenter: [0, 0], baseY: 0,
      active: false, ready: false, building: false, rebuildPending: false, hasDeformation: false, visible: false, lastHistoryChanged: 0,
      meshCursor: 0, staticCursor: 0, nextRetry: 0, nextHistoryUpload: 0, historyDirty: false,
      pending: [], completed: 0, cancelled: 0, blankets: new Map(),
    };
  }
  _midTick(shouldBeActive, player, f, allowBuild) {
    const M = this.mid, s = this.settings;
    M.active = shouldBeActive && s.streamedBlanketPrototype;
    if (!M.active || !player) { M.visible = false; return false; }
    M.localCenter = player;
    if (M.building && Math.hypot(player[0] - M.buildCenter[0], player[1] - M.buildCenter[1]) > 112) { M.building = false; M.cancelled++; M.nextRetry = f.now; }
    const far = !M.ready || Math.hypot(player[0] - M.center[0], player[1] - M.center[1]) > MID.recenter;
    if (!M.building && (M.rebuildPending || far) && f.now >= M.nextRetry) this._midBegin(player);
    if (M.building && allowBuild) this._midProcess(player, f);
    M.visible = M.ready && Math.hypot(player[0] - M.center[0], player[1] - M.center[1]) <= 32;
    return M.visible;
  }
  _midBegin(player) {
    const M = this.mid, s = this.settings, last = M.source;
    M.buildCenter = snapToGrid(player[0], player[1], MID.snap, M.lattice[0], M.lattice[1]);
    M.context0.prepare(M.buildCenter[0], M.buildCenter[1], 176, s.settlementBoundaryFeather, s.locationLoaderBoundaryFeather, s);
    M.meshCursor = 0; M.staticCursor = 0;
    M.blankets = new Map();
    M.buildTiles = [];
    // A ring rebuild copies samples from the last build when the ring moved by whole cells and the same tile,
    // roads, and settlements apply. Each copy spends the same sample budget as a fresh sample.
    const dx = M.buildCenter[0] - (last?.center[0] ?? 0), dz = M.buildCenter[1] - (last?.center[1] ?? 0);
    M.reuse = last && M.context0.sameGround(last.context) && Number.isInteger(dx / 1.25) && Number.isInteger(dz / 1.25) && Number.isInteger(dx) && Number.isInteger(dz)
      ? { ...last, mesh: [dx / 1.25, dz / 1.25], stat: [dx, dz] } : null;
    M.building = true;
  }
  _midTile(t) {
    const list = this.mid.buildTiles;
    let i = list.indexOf(t);
    if (i < 0) { i = list.length; list.push(t); }
    return i + 1;
  }
  _midProcess(player, f) {
    const M = this.mid, s = this.settings, n = MID.mesh * MID.mesh, sn = MID.staticRes * MID.staticRes;
    let budget = Math.hypot(player[0] - M.center[0], player[1] - M.center[1]) > 80 ? MID.catchUp : MID.samples;
    const dia = 320, R = M.reuse;
    while (M.meshCursor < n && budget > 0) {
      const k = M.meshCursor++;
      const i = Math.floor(k / 257), j = k - i * 257;
      const lx = f32(f32(f32(j / 256) - 0.5) * dia), lz = f32(f32(f32(i / 256) - 0.5) * dia);
      const wx = f32(M.buildCenter[0] + lx), wz = f32(M.buildCenter[1] + lz);
      const t = this.world.terrainAt(wx, wz);
      if (!t) { this._midFail(f); return; }
      M.nextMeshTile[k] = this._midTile(t);
      M.nextPos[k * 3] = lx; M.nextPos[k * 3 + 2] = lz;
      // Vertex offsets are whole numbers of 1.25 m cells, so a whole-cell move lands on the last values.
      const oj = R ? j + R.mesh[0] : -1, oi = R ? i + R.mesh[1] : -1, from = oi * 257 + oj;
      if (R && oj >= 0 && oj < 257 && oi >= 0 && oi < 257 && R.tiles[M.meshTile[from] - 1] === t) {
        M.nextPos[k * 3 + 1] = M.pos[from * 3 + 1];
        copy3(M.nrm, from * 3, M.nextNrm, k * 3);
        copy4(M.ctxA, from * 4, M.nextCtxA, k * 4); copy4(M.ctxB, from * 4, M.nextCtxB, k * 4); copy4(M.ctxC, from * 4, M.nextCtxC, k * 4);
        copy4(M.heights, from * 4, M.nextHeights, k * 4);
        copy3(M.bnrm, from * 3, M.nextBnrm, k * 3);
      } else {
        const og = t.origin(_o);
        const ground = og[1] + t.height(wx - og[0], wz - og[2]);
        M.nextPos[k * 3 + 1] = ground;
        const nr = t.normal(wx - og[0], wz - og[2], _n);
        M.nextNrm[k * 3] = nr[0]; M.nextNrm[k * 3 + 1] = nr[1]; M.nextNrm[k * 3 + 2] = nr[2];
        const b = this._blanketSamplesFor(t, M.blankets, M.context0).at(f32((wx - og[0]) / t.size), f32((wz - og[2]) / t.size), ground - og[1], nr, _quad);
        M.nextCtxA.set(b.contextA, k * 4); M.nextCtxB.set(b.contextB, k * 4); M.nextCtxC.set(b.contextC, k * 4);
        M.nextHeights[k * 4] = b.height + og[1]; M.nextHeights[k * 4 + 1] = b.offset; M.nextHeights[k * 4 + 2] = b.blend[0]; M.nextHeights[k * 4 + 3] = b.blend[1];
        M.nextBnrm[k * 3] = b.normal[0]; M.nextBnrm[k * 3 + 1] = b.normal[1]; M.nextBnrm[k * 3 + 2] = b.normal[2];
      }
      budget--;
      if ((budget & BUDGET_CHECK) === 0 && this._spent()) return;
    }
    while (M.meshCursor >= n && M.staticCursor < sn && budget > 0) {
      const k = M.staticCursor++;
      const i = Math.floor(k / 321), j = k - i * 321;
      const wx = f32(M.buildCenter[0] + f32(f32(f32(j / 320) - 0.5) * dia)), wz = f32(M.buildCenter[1] + f32(f32(f32(i / 320) - 0.5) * dia));
      const t = this.world.terrainAt(wx, wz);
      M.nextStatTile[k] = t ? this._midTile(t) : 0;
      // Texel offsets are not exact multiples, so the place itself is compared bit for bit.
      const oj = R ? j + R.stat[0] : -1, oi = R ? i + R.stat[1] : -1, from = oi * 321 + oj;
      if (R && t && oj >= 0 && oj < 321 && oi >= 0 && oi < 321 && R.tiles[M.statTile[from] - 1] === t
        && f32(R.center[0] + f32(f32(f32(oj / 320) - 0.5) * dia)) === wx && f32(R.center[1] + f32(f32(f32(oi / 320) - 0.5) * dia)) === wz) {
        copy4(M.statics, from * 4, M.nextStatics, k * 4);
        copy4(M.context, from * 4, M.nextContext, k * 4);
      } else {
        if (!sampleStaticSnow(this.world, this.coverage, M.context0, s, wx, wz, M.nextStatics, k * 4, t)) { this._midFail(f); return; }
        M.context0.sample(wx, wz, M.nextContext, k * 4);
      }
      budget--;
      if ((budget & BUDGET_CHECK) === 0 && this._spent()) return;
    }
    if (M.staticCursor >= sn) this._midCommit();
  }
  _midFail(f) { this.mid.building = false; this.mid.nextRetry = f.now + TERRAIN_RETRY_SECONDS; }
  _spent() { return this.clock() - this.frameStart > this.frameBudgetMs; }
  _midCommit() {
    const M = this.mid;
    const wasReady = M.ready, old = M.center;
    [M.pos, M.nextPos] = [M.nextPos, M.pos];
    [M.nrm, M.nextNrm] = [M.nextNrm, M.nrm];
    [M.statics, M.nextStatics] = [M.nextStatics, M.statics];
    [M.context, M.nextContext] = [M.nextContext, M.context];
    [M.ctxA, M.nextCtxA] = [M.nextCtxA, M.ctxA]; [M.ctxB, M.nextCtxB] = [M.nextCtxB, M.ctxB]; [M.ctxC, M.nextCtxC] = [M.nextCtxC, M.ctxC];
    [M.heights, M.nextHeights] = [M.nextHeights, M.heights]; [M.bnrm, M.nextBnrm] = [M.nextBnrm, M.bnrm];
    [M.meshTile, M.nextMeshTile] = [M.nextMeshTile, M.meshTile]; [M.statTile, M.nextStatTile] = [M.nextStatTile, M.statTile];
    M.tiles = M.buildTiles; M.buildTiles = [];
    M.center = [...M.buildCenter];
    M.source = { center: [...M.center], tiles: M.tiles, context: { roads: M.context0.roads, settlements: M.context0.settlements, locations: M.context0.locations, settings: M.context0.settings, settlementFeather: M.context0.settlementFeather } };
    M.reuse = null;
    M.baseY = 0;
    let p = [0, -1, 0, -1];
    if (wasReady) {
      const dx = roundToInt(f32((M.center[0] - old[0]) / 0.5)), dz = roundToInt(f32((M.center[1] - old[1]) / 0.5));
      this._midScroll(dx, dz);
      if (Math.abs(dx) < 641 && Math.abs(dz) < 641) p = [Math.max(0, -dx), Math.min(640, 640 - dx), Math.max(0, -dz), Math.min(640, 640 - dz)];
    }
    if (this.tracks.applyToMask(M.history, 641, M.center[0], M.center[1], 320, p[0], p[1], p[2], p[3]) > 0) { M.hasDeformation = true; M.historyDirty = true; }
    snowContactRamp(M.statics, 321, 321, Math.max(1, Math.ceil(HARD_BOUNDARY_CONTACT_WIDTH / 1)));
    M.ready = true;
    this._midProjectCorpses();
    M.building = false; M.rebuildPending = false;
    M.completed++;
    this.dirty.mid = true; this.rects.mid.all();
    const list = M.pending.splice(0);
    for (const seg of list) if (this._midInside(seg) && this._midRasterize(seg) > 0) M.historyDirty = true;
  }
  _midInside([sx, sz, ex, ez, w]) {
    const c = this.mid.center, lim = f32(160 - f32(w * 0.5));
    return Math.abs(f32(sx - c[0])) <= lim && Math.abs(f32(sz - c[1])) <= lim && Math.abs(f32(ex - c[0])) <= lim && Math.abs(f32(ez - c[1])) <= lim;
  }
  _midRasterize([sx, sz, ex, ez, w, rem]) {
    const M = this.mid;
    const rect = this.rects.mid;
    const n = rasterizeTrack(M.history, 641, f32(M.center[0] - 160), f32(M.center[1] - 160), 2, 0.75, sx, sz, ex, ez, w, rem, (x, z) => rect.add(x, z));
    if (n > 0) { M.hasDeformation = true; M.historyDirty = true; }
    return n;
  }
  _midStamp(sx, sz, ex, ez, width, remaining) {
    const M = this.mid;
    if (!M.active || width <= 0) return;
    const seg = [sx, sz, ex, ez, width, remaining];
    if (!M.ready || !this._midInside(seg)) { while (M.pending.length >= MID.pendingMax) M.pending.shift(); M.pending.push(seg); return; }
    M.lastHistoryChanged = this._midRasterize(seg);
  }
  _midRefill(step) {
    const M = this.mid;
    if (!M.hasDeformation || step <= 0) return;
    let any = false;
    const h = M.history;
    for (let k = 0; k < h.length; k += 4) { const r = h[k]; if (r === 255) continue; const v = r + step; if (v >= 255) h[k] = 255; else { h[k] = v; any = true; } }
    M.hasDeformation = any;
    M.historyDirty = true; this.rects.mid.all();
  }
  _midClearHistory() {
    const M = this.mid;
    M.history.fill(255); M.hasDeformation = false; M.historyDirty = true; M.pending.length = 0; M.lastHistoryChanged = 0;
    this.rects.mid.all();
  }
  _midProjectCorpses() {
    const M = this.mid;
    if (M.ready && this.corpses.project(M.history, 641, M.center[0], M.center[1], 320)) { M.historyDirty = true; this.rects.mid.all(); }
  }
  _midScroll(dx, dz) {
    const M = this.mid;
    const out = scrollMask(M.history, M.scroll, 641, dx, dz);
    if (!out) { this._midClearHistory(); return; }
    M.scroll = M.history; M.history = out;
    M.hasDeformation = containsDeformation(M.history);
    M.historyDirty = true; this.rects.mid.all();
  }

  _blanketSamplesFor(t, cache, context) {
    let b = cache.get(t);
    if (!b) { b = new BlanketSamples(t, this.coverage, context); cache.set(t, b); }
    return b;
  }

  _newBlanket() {
    const n = BLANKET.mesh * BLANKET.mesh;
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < BLANKET.mesh; i++) for (let j = 0; j < BLANKET.mesh; j++) { const k = i * BLANKET.mesh + j; uv[k * 2] = f32(j / 64); uv[k * 2 + 1] = f32(i / 64); }
    return { uv, index: gridIndices(BLANKET.mesh), overlays: new Map(), live: new Set(), queue: [], queued: new Set(), building: null, active: false, contextRevision: 0, lastPixel: null, completed: 0, failed: 0, innerRadius: 0, handoff: [0, 0], context0: new SnowContext(this.world, this.coverage) };
  }
  _blanketTick(shouldBeActive, handoff, f, allowBuild, innerRadius) {
    const B = this.blanket, s = this.settings;
    const was = B.active;
    B.active = shouldBeActive && s.streamedBlanketPrototype && !!handoff;
    // Turning the tier off drops its queue: a queued tile holds its map pixel's whole host entry.
    if (!B.active) {
      if (was) { B.queue.length = 0; B.queued.clear(); }
      // Overlays are pruned while the tier is inactive too, so indoors and travel views release destroyed tiles.
      const M = this.mid;
      if ((B.overlays.size || B.building || M.tiles.length || M.buildTiles.length) && !(B.nextPrune && f.now < B.nextPrune)) {
        const near = this.world.terrainsNear(Math.max(1, Math.min(4, this.world.terrainDistance ?? 3)));
        this._blanketPrune(f, near);
        this._midLetGo(near);
      }
      return;
    }
    if (!was) B.lastPixel = null;
    B.handoff = handoff;
    B.innerRadius = innerRadius;
    for (const o of B.overlays.values()) if (o.ready && o.contextRevision !== B.contextRevision) { this._blanketContext(o); break; }
    const near = this.world.terrainsNear(Math.max(1, Math.min(4, this.world.terrainDistance ?? 3)));
    B.live = new Set(near);
    const key = near.length ? `${near[0].mapX},${near[0].mapY}` : null;
    if (key !== B.lastPixel) {
      B.lastPixel = key;
      for (const t of near) this._blanketQueue(t);
    }
    if (allowBuild) this._blanketProcess();
    this._blanketPrune(f, near);
  }
  _blanketPrune(f, near) {
    const B = this.blanket;
    if (B.nextPrune && f.now < B.nextPrune) return;
    B.nextPrune = f.now + BLANKET.pruneSeconds;
    const live = new Set(near);
    for (const [t, o] of B.overlays) if (!live.has(t)) this._blanketDrop(o);
    if (B.building && !live.has(B.building.t)) B.building = null;
    if (!B.active) B.live = new Set([...B.live].filter((t) => live.has(t)));
    // Queued tiles are released too: the queue drains only while the local tier is not recentring, so a moving
    // player's queue would hold every tile built and destroyed behind them.
    if (B.queue.some((t) => !live.has(t))) { B.queue = B.queue.filter((t) => live.has(t)); B.queued = new Set(B.queue); }
  }
  _midLetGo(near) {
    const M = this.mid;
    const live = new Set(near);
    if (!M.tiles.some((t) => !live.has(t)) && !M.buildTiles.some((t) => !live.has(t))) return;
    M.tiles = []; M.buildTiles = []; M.blankets = new Map(); M.source = null; M.reuse = null;
    M.building = false; M.ready = false; M.rebuildPending = true;
  }
  _blanketDrop(o) {
    this.blanket.overlays.delete(o.t);
    o.dead = true;
    o.t = null;
    o.pos = o.nrm = o.ctx = o.statics = null;
    this.dirty.blanket.add(o);
  }
  _blanketQueue(t) {
    const B = this.blanket;
    const o = B.overlays.get(t);
    if (o && o.ready && o.stamp === t.stamp) return;
    if (!B.queued.has(t)) { B.queued.add(t); B.queue.push(t); }
  }
  terrainPromoted(t, now = 0, replaced = null) {
    const B = this.blanket;
    if (B.building?.t === t || (replaced && B.building?.t === replaced)) B.building = null;
    const o = B.overlays.get(t);
    if (o) o.ready = false;
    const old = replaced && B.overlays.get(replaced);
    if (old) this._blanketDrop(old);
    if (B.active) this._blanketQueue(t);
    const og = t.origin(v3());
    const overlaps = (cx, cz, r) => og[0] <= cx + r && og[0] + t.size >= cx - r && og[2] <= cz + r && og[2] + t.size >= cz - r;
    const M = this.mid;
    if ((M.ready || M.building) && overlaps(...(M.building ? M.buildCenter : M.center), MID.radius)) { M.building = false; M.rebuildPending = true; M.nextRetry = now; }
    const L = this.local;
    if (L.hasCenter && overlaps(L.center[0], L.center[1], this.gridRadius)) {
      L.recentering = false; L.fullRebuild = false; L.heightRebuild = true; L.staticRebuild = true; L.nextRetry = now + RETARGET_DELAY_SECONDS;
    }
  }
  _blanketProcess() {
    const B = this.blanket;
    while (!B.building && B.queue.length) {
      const t = B.queue.shift();
      B.queued.delete(t);
      if (!B.live.has(t)) continue;
      if (!t.tileMap || t.tileMap.length < 16384) { B.failed++; continue; }
      let o = B.overlays.get(t);
      if (!o) { o = { t, ready: false, pos: new Float32Array(BLANKET.mesh * BLANKET.mesh * 3), nrm: new Float32Array(BLANKET.mesh * BLANKET.mesh * 3), ctx: new Float32Array(BLANKET.mesh * BLANKET.mesh * 4), statics: new Uint8Array(BLANKET.staticRes * BLANKET.staticRes * 4), contextRevision: -1, stamp: null, minY: 0, maxY: 0 }; B.overlays.set(t, o); }
      B.building = { t, o, cursor: 0, pos: new Float32Array(o.pos.length), nrm: new Float32Array(o.nrm.length), stamp: t.stamp };
    }
    const b = B.building;
    if (!b) return;
    const t = b.t, end = Math.min(BLANKET.mesh * BLANKET.mesh, b.cursor + BLANKET.samplesPerFrame);
    while (b.cursor < end) {
      if ((b.cursor & BUDGET_CHECK) === 0 && b.cursor > 0 && this._spent()) break;
      const k = b.cursor++;
      const i = Math.floor(k / 65);
      const u = f32((k - i * 65) / 64), v = f32(i / 64);
      const lx = f32(u * t.size), lz = f32(v * t.size);
      b.pos[k * 3] = lx; b.pos[k * 3 + 1] = t.height(lx, lz); b.pos[k * 3 + 2] = lz;
      const nr = t.normal(lx, lz, _n);
      b.nrm[k * 3] = nr[0]; b.nrm[k * 3 + 1] = nr[1]; b.nrm[k * 3 + 2] = nr[2];
    }
    if (b.cursor >= BLANKET.mesh * BLANKET.mesh) {
      const o = b.o;
      o.pos = b.pos; o.nrm = b.nrm; o.stamp = b.stamp;
      let lo = Infinity, hi = -Infinity;
      for (let k = 1; k < b.pos.length; k += 3) { const y = b.pos[k]; if (y < lo) lo = y; if (y > hi) hi = y; }
      o.minY = lo; o.maxY = hi;
      this._blanketContext(o);
      o.ready = true;
      B.completed++;
      B.building = null;
      this.dirty.blanket.add(o);
    }
  }
  _blanketContext(o) {
    const B = this.blanket, s = this.settings, t = o.t;
    const og = t.origin(v3());
    B.context0.prepare(og[0] + t.size * 0.5, og[2] + t.size * 0.5, t.size * 0.5, s.settlementBoundaryFeather, s.locationLoaderBoundaryFeather, s);
    const px = o.statics;
    const full = this.coverage.fullByTile(t.winterArchive), road = B.context0.roadOf(t.mapX, t.mapY), map = t.tileMap;
    for (let k = 0; k < 16384; k++) {
      const all = full !== null && full[map[k]] === 1;
      px[k * 4] = all ? 128 : 0; px[k * 4 + 1] = all ? 255 : 0;
      px[k * 4 + 2] = road ? road.data.pathTile(k % 128, Math.floor(k / 128)) : 0;
      px[k * 4 + 3] = 255;
    }
    const tmp = new Uint8Array(4), ctx = o.ctx;
    for (let k = 0; k < 4225; k++) {
      const u = this.blanket.uv[k * 2], v = this.blanket.uv[k * 2 + 1];
      const ix = Math.min(Math.trunc(u * 128), 127), iz = Math.min(Math.trunc(v * 128), 127);
      let covered = full !== null && full[map[iz * 128 + ix]] === 1;
      const b = px[(iz * 128 + ix) * 4 + 2];
      covered = covered || (b !== 0 && pathEdgeDistance(b, f32(f32(u * 128) - ix), f32(f32(v * 128) - iz)) <= 0);
      if (covered && t.bare?.(f32(u * t.size), f32(v * t.size))) covered = false;
      if (covered) {
        const c = B.context0.sample(f32(og[0] + f32(u * t.size)), f32(og[2] + f32(v * t.size)), tmp);
        contextInto(c[0], c[1], c[2], c[3], ctx, k * 4);
      } else copy4(SNOW_EXCLUDED, 0, ctx, k * 4);
    }
    o.contextRevision = B.contextRevision;
    this.dirty.blanket.add(o);
  }

  _newFar() { return { pixels: fullSnowMask(FAR.res), scroll: fullSnowMask(FAR.res), center: [0, 0], lattice: [0, 0], ready: false, rebuilds: 0, lastChanged: 0, deformed: false }; }
  _farTick(active, px, pz) {
    const F = this.far;
    if (!active) return;
    if (!F.ready) {
      F.center = snapToGrid(px, pz, FAR.snap, F.lattice[0], F.lattice[1]);
      F.pixels.fill(255);
      F.lastChanged = this.tracks.applyToMask(F.pixels, 641, F.center[0], F.center[1], 640);
      F.deformed = F.lastChanged > 0;
      F.ready = true;
      this._farProjectCorpses();
      F.rebuilds++;
      this.rects.far.all();
    } else if (Math.hypot(px - F.center[0], pz - F.center[1]) > FAR.recenter) {
      const old = F.center;
      F.center = snapToGrid(px, pz, FAR.snap, F.lattice[0], F.lattice[1]);
      const dx = roundToInt(f32(F.center[0] - old[0])), dz = roundToInt(f32(F.center[1] - old[1]));
      let p = [0, -1, 0, -1];
      const out = scrollMask(F.pixels, F.scroll, 641, dx, dz);
      if (!out) F.pixels.fill(255);
      else { F.scroll = F.pixels; F.pixels = out; p = [Math.max(0, -dx), Math.min(640, 640 - dx), Math.max(0, -dz), Math.min(640, 640 - dz)]; }
      F.lastChanged = this.tracks.applyToMask(F.pixels, 641, F.center[0], F.center[1], 640, p[0], p[1], p[2], p[3]);
      F.deformed = (!!out && F.deformed) || F.lastChanged > 0;
      this._farProjectCorpses();
      F.rebuilds++;
      this.rects.far.all();
    }
  }
  _farStamp(sx, sz, ex, ez, width, remaining) {
    const F = this.far;
    if (!F.ready || width <= 0) return;
    const reach = f32(320 + f32(width * 0.5)), c = F.center;
    if (!(Math.max(sx, ex) >= c[0] - reach && Math.min(sx, ex) <= c[0] + reach && Math.max(sz, ez) >= c[1] - reach && Math.min(sz, ez) <= c[1] + reach)) return;
    const rect = this.rects.far;
    const n = rasterizeTrack(F.pixels, 641, f32(c[0] - 320), f32(c[1] - 320), 1, 0.75, sx, sz, ex, ez, width, remaining, (x, z) => rect.add(x, z));
    if (n > 0) { F.lastChanged = n; F.deformed = true; }
  }
  _farRefill(step) {
    const F = this.far;
    if (!F.ready || step <= 0 || !F.deformed) return;
    let any = false;
    const p = F.pixels;
    for (let k = 0; k < p.length; k += 4) { const r = p[k]; if (r !== 255) { p[k] = r + step >= 255 ? 255 : r + step; any = true; } }
    if (any) this.rects.far.all();
    F.deformed = any;
  }
  _farClear() { this.far.pixels.fill(255); this.far.lastChanged = 0; this.far.deformed = false; this.rects.far.all(); }
  _farProjectCorpses() {
    const F = this.far;
    if (F.ready && this.corpses.project(F.pixels, 641, F.center[0], F.center[1], 640)) this.rects.far.all();
  }

  offsetOrigin(offset) {
    const [ox, oy, oz] = offset;
    const L = this.local, M = this.mid, F = this.far;
    for (const p of [L.lattice, L.center, L.dynCenter, L.statCenter, L.nextCenter, L.nextDyn, L.nextStat, L.lastStamp, M.lattice, M.center, M.buildCenter, M.localCenter, F.center, F.lattice]) { p[0] = f32(p[0] + ox); p[1] = f32(p[1] + oz); }
    L.baseY += oy;
    M.baseY += oy;
    for (const seg of L.pending) { seg[0] += ox; seg[1] += oz; seg[2] += ox; seg[3] += oz; }
    for (const seg of M.pending) { seg[0] += ox; seg[1] += oz; seg[2] += ox; seg[3] += oz; }
    for (const t of this.npcTargets.values()) if (t.hasAnchor) { t.last[0] += ox; t.last[1] += oz; }
    if (oy !== 0) { M.building = false; M.rebuildPending = true; }
    M.source = null; M.reuse = null;
  }
  worldReset({ session = false } = {}) {
    const L = this.local, M = this.mid, B = this.blanket, F = this.far;
    B.queue.length = 0; B.queued.clear(); B.building = null; B.lastPixel = null;
    this._midClearHistory(); M.ready = false; M.building = false; M.rebuildPending = true; M.nextRetry = 0; M.visible = false;
    F.ready = false; F.lastChanged = 0;
    L.meshReady = false; L.staticReady = false; L.recentering = false; L.fullRebuild = false; L.heightRebuild = true; L.staticRebuild = true; L.nextRetry = 0; L.visible = false;
    L.hasLastStamp = false;
    this._resetNpcAnchors();
    if (session) {
      this.clearDynamicMask(false);
      L.hasCenter = false;
      this.hasEnvironmentEligibility = false;
    }
  }
  beginSession() {
    this.tracks.clear();
    this.snowpack.restore(null);
    this.npcTargets.clear();
    this.corpses.clear();
    this.corpseScanPending = false;
    this.lastGameSeconds = 0;
    this.nextRefillTime = 0;
    this.isSnowing = false;
    this.worldReset({ session: true });
    this.corpseProjectionPending = false;
  }
  completeSession(gameSeconds, snowing = false, now = 0) {
    this.worldReset({ session: true });
    this.corpseScanPending = true;
    this.lastGameSeconds = gameSeconds; this.nextRefillTime = now + REFILL_INTERVAL_SECONDS; this.refillRemainder = 0; this.isSnowing = snowing;
    this.snowpack.resetClock(gameSeconds);
    this.dirty.depths = true;
  }
  writeSaveData(data) {
    this.tracks.writeSaveData(data);
    this.snowpack.write(data);
    return data;
  }
  restoreSaveData(data, gameSeconds) {
    this.snowpack.restore(data);
    this.snowpack.resetClock(gameSeconds);
    this.dirty.depths = true;
    const ok = this.tracks.restoreSaveData(data);
    this.local.hasLastStamp = false;
    this._resetNpcAnchors();
    this.far.ready = false;
    return ok;
  }

  depthUniforms(u = snowUniforms()) {
    const s = this.settings;
    put4(u.depths, this.renderedDepth, this.renderedSettlementDepth, this.renderedLocationDepth, s.pathMaximumDepth);
    put4(u.limits, s.roadBermsEnabled && s.basicRoadsIntegration ? s.roadBermRise : 0, s.wildernessMaximumDepth, s.settlementMaximumDepth, s.corpseRemainingSnowDepth);
    return u;
  }
  localUniforms(u = snowUniforms()) {
    const L = this.local, s = this.settings, R = this.gridRadius, mt = this.maskTexel, st = this.staticTexel;
    u.origin[0] = L.center[0]; u.origin[1] = L.baseY; u.origin[2] = L.center[1];
    put4(u.dynMap, f32(f32(L.dynCenter[0] - R) - f32(mt * 0.5)), f32(f32(L.dynCenter[1] - R) - f32(mt * 0.5)), f32(1 / f32(mt * L.mres)), 0);
    put4(u.dynTexel, 1 / L.mres, 1 / L.mres, L.mres, L.mres);
    put4(u.statMap, f32(f32(L.statCenter[0] - R) - f32(st * 0.5)), f32(f32(L.statCenter[1] - R) - f32(st * 0.5)), f32(1 / f32(st * L.sres)), 0);
    u.farMap = null;
    put4(u.flags, 1, 0, 0, s.trackImpressionStrength);
    put4(u.radius, R, 0, SNOW_SURFACE_OFFSET, s.textureWorldSize);
    put4(u.inner, 0, 0, 0, 0);
    put4(u.outer, this.outerCenter?.[0] ?? 0, this.outerCenter?.[1] ?? 0, Math.max(0, s.snowRadius - 12), s.snowRadius);
    u.boundaryFade = s.streamedBlanketPrototype ? 0 : 1;
    u.darkening = s.compressionDarkening;
    return u;
  }
  midUniforms(u = snowUniforms()) {
    const M = this.mid, s = this.settings;
    const o0 = M.center[0] - 160, o1 = M.center[1] - 160;
    u.origin[0] = M.center[0]; u.origin[1] = M.baseY; u.origin[2] = M.center[1];
    put4(u.dynMap, f32(o0 - 0.25), f32(o1 - 0.25), f32(1 / (0.5 * 641)), 0);
    put4(u.dynTexel, 1 / 641, 1 / 641, 641, 641);
    put4(u.statMap, f32(o0 - 0.5), f32(o1 - 0.5), f32(1 / 321), 0);
    u.farMap = this.farMapping(u.farMap ?? [0, 0, 0, 0]);
    put4(u.flags, 1, 0, 1, s.trackImpressionStrength);
    put4(u.radius, 160, 24, SNOW_SURFACE_OFFSET, s.textureWorldSize);
    put4(u.inner, M.localCenter[0], M.localCenter[1], 0, 0);
    put4(u.outer, M.localCenter[0], M.localCenter[1], MID.clipStart, MID.visible);
    u.boundaryFade = 0;
    u.darkening = s.compressionDarkening;
    return u;
  }
  farMapping(out = [0, 0, 0, 0]) { const c = this.far.center; return put4(out, c[0] - 320, c[1] - 320, 0.0015625, 1); }
  blanketUniforms(o, distant, u = snowUniforms()) {
    const s = this.settings, B = this.blanket, og = o.t.origin(u.origin);
    if (distant) this.farMapping(u.dynMap); else put4(u.dynMap, 0, 0, 1, 0);
    put4(u.dynTexel, 1 / 641, 1 / 641, 641, 641);
    put4(u.statMap, og[0], og[2], 1 / Math.max(o.t.size, 0.001), 0);
    u.farMap = null;
    put4(u.flags, 0, 1, 0, s.trackImpressionStrength);
    put4(u.radius, 1, 0, SNOW_SURFACE_OFFSET, s.textureWorldSize);
    put4(u.inner, B.handoff[0], B.handoff[1], Math.max(0, B.innerRadius - 0.5), B.innerRadius);
    put4(u.outer, 0, 0, 0, 0);
    u.boundaryFade = 0;
    u.darkening = distant ? s.compressionDarkening : 0;
    return u;
  }

  blanketRise() {
    const s = this.settings;
    return Math.max(this.renderedDepth, this.renderedSettlementDepth, this.renderedLocationDepth, s.wildernessMaximumDepth, s.settlementMaximumDepth) + SNOW_SURFACE_OFFSET;
  }

  status(f = null, x = {}) {
    const L = this.local, s = this.settings, M = this.mid, B = this.blanket, F = this.far;
    const b = (v) => (v ? 'True' : 'False');
    let min = 255, deformed = 0;
    for (let k = 0; k < L.dynamic.length; k += 4) { min = Math.min(min, L.dynamic[k]); if (L.dynamic[k] < 255) deformed++; }
    const p = f?.rawPlayer ?? null;
    let terrain = 'unavailable';
    if (x.climate != null && f) {
      const cs = getWorldClimateSettings(x.climate), season = seasonValue(dateFromClassicMinutes(Math.floor(f.gameSeconds / 60)));
      const type = Object.keys(CLIMATE_BASE_TYPES).find((k) => CLIMATE_BASE_TYPES[k] === cs.climateType) ?? String(cs.climateType);
      const seasonName = Object.keys(SEASONS).find((k) => SEASONS[k] === season);
      terrain = `climateIndex=${x.climate} climateType=${type} season=${seasonName} expectedArchive=${cs.groundArchive + (cs.climateType !== CLIMATE_BASE_TYPES.Desert && season === SEASONS.Winter ? 1 : 0)} bundledWinterArchives=103,303,403`;
    }
    const amb = x.ambient ?? [0, 0, 0];
    const at = p ? [p.x, p.z] : null;
    const midProgress = `${M.meshCursor}/${MID.mesh * MID.mesh}+${M.staticCursor}/${MID.staticRes * MID.staticRes}`;
    let ready = 0;
    for (const o of B.overlays.values()) if (o.ready) ready++;
    const visible = B.active ? [...B.overlays.values()].filter((o) => o.ready && B.live.has(o.t)).length : 0;
    const building = B.building ? `${B.building.cursor}/${BLANKET.mesh * BLANKET.mesh}` : '0/0';
    const roads = !s.basicRoadsIntegration ? 'basicRoads=disabled'
      : !at || f?.inside ? 'basicRoads=exterior context unavailable'
        : (() => {
          const c = this.context.sample(at[0], at[1]);
          const depth = resolveSnowDepth(contextOf(c[0], c[1], c[2], c[3]), this.renderedDepth, this.renderedSettlementDepth, this.renderedLocationDepth, s);
          return `basicRoads=${x.roads ?? 'not sampled'} pathWeight=${(c[2] / 255).toFixed(2)} pathCap=${s.pathMaximumDepth.toFixed(2)}m bermWeight=${(c[3] / 255).toFixed(2)} contextDepth=${depth.toFixed(3)}m (before coverage/tracks)`;
        })();
    return [
      'Dynamic Snow runtime',
      `active=${b(s.enabled && this.lastEnvironmentEligible)} exterior=${b(!!f && !f.inside)} meshReady=${b(L.meshReady)} staticReady=${b(L.staticReady)}`,
      `playerGrounded=${b(p?.grounded)} controllerGrounded=${b(p?.grounded)} swimming=${b(p?.swimming)} levitating=${b(p?.levitating)}`,
      `stampAttempts=${this.stampAttempts} stampSegmentsWritten=${this.stampsWritten} lastPixelsChanged=${this.lastStampChanged}`,
      `maskMinimum=${min}/255 deformedPixels=${deformed} dirty=${b(this.rects.local.any)} hasDeformation=${b(L.hasDeformation)} fullUpload=${b(this.rects.local.full)} pendingSegments=${L.pending.length}`,
      `localBuild=${!L.recentering ? 'idle' : L.fullRebuild ? 'full' : 'recenter'} progress=${L.meshCursor + L.statCursor}/${L.res * L.res + L.sres * L.sres} staleRetargets=${this.staleCancellations}`,
      `terrain=${terrain}`,
      `lighting=ambient(${amb[0].toFixed(3)},${amb[1].toFixed(3)},${amb[2].toFixed(3)}) probes=${x.surface ? 'Off' : 'unavailable'}`,
      `npcTargets=${this.npcTargets.size} npcSegmentsWritten=${this.npcSegmentsWritten} npcSamplePasses=${this.npcSamplePasses}`,
      `persistentTrackCells=${this.tracks.count}/65536`,
      `savePayload=v1 raw=${this.tracks.lastSaveRawBytes}B compressed=${this.tracks.lastSaveCompressedBytes}B base64=${this.tracks.lastSaveBase64Characters}chars evictions=${this.tracks.evictedCells} (last save)`,
      `farTracks=ready=${b(F.ready)} center=(${F.center[0].toFixed(1)},${F.center[1].toFixed(1)}) radius=320m cells=${this.tracks.count} changed=${F.lastChanged} rebuilds=${F.rebuilds}`,
      `midDetail=active=${b(M.active)} ready=${b(M.ready)} building=${b(M.building)} center=(${M.center[0].toFixed(1)},${M.center[1].toFixed(1)}) progress=${midProgress} builds=${M.completed} retargets=${M.cancelled} history=${b(M.hasDeformation)}px=${M.lastHistoryChanged} pending=${M.pending.length} vertices=${MID.mesh * MID.mesh}`,
      `streamedBlanket=enabled=${b(s.streamedBlanketPrototype)} active=${b(B.active)} readyTiles=${ready} visibleTiles=${visible} queued=${B.queue.length} mesh=${BLANKET.mesh} building=${building} builds=${B.completed} failures=${B.failed}`,
      `localVertices=${L.res * L.res} localMaskUploads=${x.uploads ?? 0}`,
      `snowpack=vanillaLocation:${this.snowpack.settlementDepth.toFixed(2)}m wilderness:${this.snowpack.wildernessDepth.toFixed(2)}m phase:${this.snowpack.phaseWasSnowing ? 'snow' : 'clear'} progress:${(this.snowpack.phaseProgressSeconds / 3600).toFixed(2)}h renderedWilderness:${this.renderedDepth.toFixed(2)}m`,
      `context=vanillaLocations:${this.context.settlements.length} playerWeight:${(at ? this.context.sampleSettlement(at[0], at[1]) / 255 : 0).toFixed(2)} vanillaLocationDepth:${this.renderedSettlementDepth.toFixed(2)}m locationLoader:absent locations:${this.context.locations.length} playerCapWeight:${(at ? this.context.sampleLocationCap(at[0], at[1]) / 255 : 0).toFixed(2)}`,
      `lastStamp=${this.lastStampStatus === 'not grounded' ? `rejected: grounded=${b(p?.grounded)}, controllerGrounded=${b(p?.grounded)}, swimming=${b(p?.swimming)}, levitating=${b(p?.levitating)}` : this.lastStampStatus}`,
      `corpses active=${this.corpses.activeCount}`,
      roads,
    ].join('\n');
  }
}

export function gridIndices(res) {
  const out = new Uint32Array((res - 1) * (res - 1) * 6);
  let o = 0;
  for (let i = 0; i < res - 1; i++) {
    for (let j = 0; j < res - 1; j++) {
      const a = i * res + j, b = a + res;
      out[o++] = a; out[o++] = b; out[o++] = b + 1;
      out[o++] = a; out[o++] = b + 1; out[o++] = a + 1;
    }
  }
  return out;
}

export class BlanketSamples {
  constructor(t, coverage, context) {
    this.t = t; this.coverage = coverage; this.context = context;
    this.samples = new Map();
  }
  covered(u, v) {
    const t = this.t;
    const ix = Math.max(0, Math.min(127, Math.trunc(u * 128))), iz = Math.max(0, Math.min(127, Math.trunc(v * 128)));
    if (t.bare?.(f32(u * t.size), f32(v * t.size))) return false;
    if (this.coverage.isFullySnowCovered(t.winterArchive, t.tileMap[iz * 128 + ix])) return true;
    const b = this.context.pathTileAt(t.mapX, t.mapY, ix, iz);
    return b !== 0 && pathEdgeDistance(b, f32(f32(u * 128) - ix), f32(f32(v * 128) - iz)) <= 0;
  }
  vertex(x, z) {
    const key = z * 65 + x;
    let s = this.samples.get(key);
    if (s) return s;
    const t = this.t, u = f32(x / 64), v = f32(z / 64);
    const lx = f32(u * t.size), lz = f32(v * t.size);
    const og = t.origin(v3());
    const covered = this.covered(u, v);
    s = {
      height: t.height(lx, lz),
      normal: [...t.normal(lx, lz, v3())],
      contextA: covered ? contextOf(...this.context.sample(f32(og[0] + lx), f32(og[2] + lz))) : SNOW_EXCLUDED,
      offset: covered ? SNOW_SURFACE_OFFSET : 0,
    };
    this.samples.set(key, s);
    return s;
  }
  at(u, v, groundHeight, groundNormal, out = undefined) {
    if (!this.covered(u, v)) {
      if (!out) return { height: groundHeight, normal: groundNormal, contextA: SNOW_EXCLUDED, contextB: SNOW_EXCLUDED, contextC: SNOW_EXCLUDED, blend: [1, 0, 0], offset: 0 };
      out.height = groundHeight; out.normal[0] = groundNormal[0]; out.normal[1] = groundNormal[1]; out.normal[2] = groundNormal[2];
      out.contextA = out.contextB = out.contextC = SNOW_EXCLUDED; out.blend[0] = 1; out.blend[1] = 0; out.blend[2] = 0; out.offset = 0;
      return out;
    }
    const x = f32(Math.max(0, Math.min(1, u)) * 64), z = f32(Math.max(0, Math.min(1, v)) * 64);
    const ix = Math.min(Math.floor(x), 63), iz = Math.min(Math.floor(z), 63);
    return interpolateQuad(this.vertex(ix, iz), this.vertex(ix + 1, iz), this.vertex(ix, iz + 1), this.vertex(ix + 1, iz + 1), f32(x - ix), f32(z - iz), out);
  }
}

export const resolveContextBytes = (bytes, wild, settle, cap, s) => resolveSnowDepth(contextOf(bytes[0], bytes[1], bytes[2], bytes[3]), wild, settle, cap, s);
export { outsideWeight };
