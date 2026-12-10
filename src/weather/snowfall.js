// Pure port of the snow mod's rules: settings, snowpack depth, depth rules, coverage masks, track fields, roads.
// Single precision (Math.fround) where the original computes in float, double where it computes in double.
// The runtime is snowfallRuntime.js and the surface is src/render/snowfallSurface.js.

import { modSetting } from '../mods/modSettings.js';
import { roundToInt, lerpF } from '../world/mathf.js';
import { bytesToBase64, base64ToBytes } from '../saves/saveTransfer.js';
import { deflateRaw, inflateRaw } from '../formats/rawDeflate.js';
import { pavingSourceTile, withTownMasks, GROUND_LAYERS } from '../world/city/pavingArt.js';

const f32 = Math.fround;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampF = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clampI = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const floorToInt = (v) => Math.floor(v);
const ceilToInt = (v) => Math.ceil(v);

export function smoothStepF(edge0, edge1, value) {
  const t = clamp01(f32(f32(value - edge0) / f32(edge1 - edge0)));
  return f32(f32(t * t) * f32(3 - f32(2 * t)));
}
const distanceF = (ax, ay, bx, by) => { const dx = f32(ax - bx), dy = f32(ay - by); return f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy)))); };

export const SNOWFALL_VENDOR = 'snowfall';
export const MESH_RESOLUTIONS = Object.freeze([97, 129, 161]);
export const MASK_RESOLUTIONS = Object.freeze([128, 256, 512]);
export const SNOWFALL_BUILT_IN = Object.freeze({
  corpseImpressionsEnabled: true, corpseRemainingSnowDepth: f32(0.1), corpseImpressionWidth: f32(1.5),
  enabled: true, activationOverride: 0, debugSnowDepthOverride: 0,
  settlementMinimumDepth: f32(0.2), settlementMaximumDepth: f32(0.4), wildernessMinimumDepth: f32(0.4), wildernessMaximumDepth: f32(0.8),
  snowfallDepthStep: f32(0.1), snowfallDepthHours: 3, meltDepthStep: f32(0.1), meltDepthHours: 72,
  settlementBoundaryFeather: 8, locationLoaderIntegration: true, locationLoaderMaximumDepth: f32(0.1), locationLoaderBoundaryFeather: 4,
  basicRoadsIntegration: true, pathMaximumDepth: f32(0.1), pathBoundaryFeather: 1, roadBermsEnabled: true, roadBermRise: f32(0.05), roadBermWidth: 2,
  snowRadius: 32, meshResolution: 161, maskResolution: 256, recenterDistance: 6, maxSnowSlope: 55,
  textureWorldSize: 4, compressionDarkening: f32(0.18), trackImpressionStrength: 1, impressionShoulderWidth: f32(0.5),
  playerTrackWidth: f32(0.7), playerRemainingSnow: f32(0.18), playerStampSpacing: f32(0.25),
  npcTracksEnabled: true, npcTrackWidth: f32(0.55), npcRemainingSnow: f32(0.28), npcStampSpacing: f32(0.5),
  passiveRefillHours: 12, snowfallRefillHours: f32(1.5),
  streamedBlanketPrototype: true, distantTracksEnabled: true,
});

const finiteRoadValue = (value, fallback, min, max) => (Number.isFinite(value) ? clampF(value, min, max) : fallback);

/** @param {(key: string) => any} [read] */
export function snowfallSettings(read = (k) => modSetting(SNOWFALL_VENDOR, k)) {
  const num = (k) => f32(Number(read(k)));
  const s = { ...SNOWFALL_BUILT_IN };
  s.enabled = read('Enabled') === true;
  s.activationOverride = clampI(Math.trunc(Number(read('General.ActivationOverride'))) || 0, 0, 2);
  s.debugSnowDepthOverride = clampF(num('Snowpack.DebugSnowDepthOverride'), 0, f32(0.8));
  s.settlementMinimumDepth = clampF(num('Snowpack.SettlementMinimumDepth'), f32(0.1), 1);
  s.settlementMaximumDepth = clampF(num('Snowpack.SettlementMaximumDepth'), s.settlementMinimumDepth, 1);
  s.wildernessMinimumDepth = clampF(num('Snowpack.WildernessMinimumDepth'), f32(0.1), 1);
  s.wildernessMaximumDepth = clampF(num('Snowpack.WildernessMaximumDepth'), s.wildernessMinimumDepth, 1);
  s.snowfallDepthStep = clampF(num('Snowpack.SnowfallDepthStep'), f32(0.01), f32(0.2));
  s.snowfallDepthHours = clampF(num('Snowpack.SnowfallDepthHours'), f32(0.25), 24);
  s.meltDepthStep = clampF(num('Snowpack.MeltDepthStep'), f32(0.01), f32(0.2));
  s.meltDepthHours = clampF(num('Snowpack.MeltDepthHours'), 1, 240);
  s.settlementBoundaryFeather = clampF(num('Context.SettlementBoundaryFeather'), 0, 32);
  s.locationLoaderIntegration = read('Context.LocationLoaderIntegration') === true;
  s.locationLoaderMaximumDepth = clampF(num('Context.LocationLoaderMaximumDepth'), f32(0.1), 1);
  s.locationLoaderBoundaryFeather = clampF(num('Context.LocationLoaderBoundaryFeather'), 0, 32);
  s.basicRoadsIntegration = read('Basic Roads.Enabled') === true;
  s.pathMaximumDepth = finiteRoadValue(num('Basic Roads.PathMaximumDepth'), f32(0.1), f32(0.1), 1);
  s.pathBoundaryFeather = finiteRoadValue(num('Basic Roads.PathFeather'), 1, 0, 4);
  s.roadBermsEnabled = read('Basic Roads.BermsEnabled') === true;
  s.roadBermRise = finiteRoadValue(num('Basic Roads.BermRise'), f32(0.05), 0, f32(0.1));
  s.roadBermWidth = finiteRoadValue(num('Basic Roads.BermWidth'), 2, 0, 4);
  s.snowRadius = clampF(num('Surface.SnowRadius'), 16, 64);
  s.meshResolution = MESH_RESOLUTIONS[clampI(Math.trunc(Number(read('Surface.MeshResolution'))) || 0, 0, 2)];
  s.maskResolution = MASK_RESOLUTIONS[clampI(Math.trunc(Number(read('Surface.MaskResolution'))) || 0, 0, 2)];
  s.recenterDistance = clampF(num('Surface.RecenterDistance'), 2, 12);
  s.maxSnowSlope = clampF(num('Surface.MaxSnowSlope'), 30, 75);
  s.textureWorldSize = clampF(num('Visual.TextureWorldSize'), 1, 12);
  s.compressionDarkening = clamp01(num('Visual.CompressionDarkening'));
  s.trackImpressionStrength = clamp01(num('Visual.ImpressionStrength'));
  s.impressionShoulderWidth = clampF(num('Visual.ImpressionShoulderWidth'), 0, 1);
  s.playerTrackWidth = clampF(num('Player.TrackWidth'), f32(0.3), f32(1.4));
  s.playerRemainingSnow = clampF(num('Player.RemainingSnow'), f32(0.05), f32(0.8));
  s.playerStampSpacing = clampF(num('Player.StampSpacing'), f32(0.1), f32(0.8));
  s.npcTracksEnabled = read('NPC Tracks.Enabled') === true;
  s.npcTrackWidth = clampF(num('NPC Tracks.TrackWidth'), f32(0.3), f32(1.4));
  s.npcRemainingSnow = clampF(num('NPC Tracks.RemainingSnow'), f32(0.05), f32(0.8));
  s.npcStampSpacing = clampF(num('NPC Tracks.StampSpacing'), f32(0.2), f32(1.5));
  s.passiveRefillHours = clampF(num('Refill.PassiveRefillHours'), 0, 48);
  s.snowfallRefillHours = clampF(num('Refill.SnowfallRefillHours'), f32(0.1), 12);
  s.streamedBlanketPrototype = read('Distance Prototype.Enabled') === true;
  s.distantTracksEnabled = read('Distance Prototype.DistantTracks') === true;
  return Object.freeze(s);
}

const SECONDS_PER_HOUR = 3600;
const clampD = (value, minimum, maximum) => (Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, value)) : minimum);

export class SnowpackState {
  constructor() {
    this.settlementMin = 0; this.settlementMax = 0; this.wildernessMin = 0; this.wildernessMax = 0;
    this.snowfallStep = 0; this.meltStep = 0; this.snowfallInterval = 0; this.meltInterval = 0;
    this.lastObservedGameSeconds = 0; this.hasTimeAnchor = false; this.hasConfiguration = false;
    this.hasSeasonObservation = false; this.wasWinter = false; this.preserveRestoredWinter = false;
    this.settlementDepth = 0; this.wildernessDepth = 0; this.phaseProgressSeconds = 0; this.phaseWasSnowing = false;
  }

  configure(s, resetProgress) {
    this.settlementMin = s.settlementMinimumDepth;
    this.settlementMax = Math.max(this.settlementMin, s.settlementMaximumDepth);
    this.wildernessMin = s.wildernessMinimumDepth;
    this.wildernessMax = Math.max(this.wildernessMin, s.wildernessMaximumDepth);
    this.snowfallStep = s.snowfallDepthStep;
    this.meltStep = s.meltDepthStep;
    this.snowfallInterval = s.snowfallDepthHours * SECONDS_PER_HOUR;
    this.meltInterval = s.meltDepthHours * SECONDS_PER_HOUR;
    if (!this.hasConfiguration) {
      this.settlementDepth = this.settlementMin;
      this.wildernessDepth = this.wildernessMin;
      this.hasConfiguration = true;
    } else {
      this.settlementDepth = clampD(this.settlementDepth, this.settlementMin, this.settlementMax);
      this.wildernessDepth = clampD(this.wildernessDepth, this.wildernessMin, this.wildernessMax);
    }
    if (resetProgress) this.phaseProgressSeconds = 0;
  }

  restore(data) {
    this.settlementDepth = this.settlementMin;
    this.wildernessDepth = this.wildernessMin;
    this.phaseProgressSeconds = 0;
    this.phaseWasSnowing = false;
    this.preserveRestoredWinter = false;
    if (data != null && data.SnowpackFormatVersion === 1) {
      this.settlementDepth = clampD(Number(data.SettlementDepth), this.settlementMin, this.settlementMax);
      this.wildernessDepth = clampD(Number(data.WildernessDepth), this.wildernessMin, this.wildernessMax);
      const wasSnowing = data.PhaseWasSnowing === true;
      const interval = wasSnowing ? this.snowfallInterval : this.meltInterval;
      const p = Number(data.PhaseProgressSeconds);
      if (Number.isFinite(p) && p >= 0 && p < interval) this.phaseProgressSeconds = p;
      this.phaseWasSnowing = wasSnowing;
      this.preserveRestoredWinter = true;
    }
    this.hasSeasonObservation = false;
    this.hasTimeAnchor = false;
  }

  write(data) {
    data.SnowpackFormatVersion = 1;
    data.SettlementDepth = f32(this.settlementDepth);
    data.WildernessDepth = f32(this.wildernessDepth);
    data.PhaseProgressSeconds = this.phaseProgressSeconds;
    data.PhaseWasSnowing = this.phaseWasSnowing;
  }

  resetClock(now) {
    this.lastObservedGameSeconds = now;
    this.hasTimeAnchor = now !== 0;
  }

  advance(now, winter, desert, snowing) {
    let changed = false;
    if (!this.hasSeasonObservation) {
      this.hasSeasonObservation = true;
      this.wasWinter = winter;
      if (!winter || !this.preserveRestoredWinter) changed = this._resetDepths() || changed;
      this.preserveRestoredWinter = false;
    } else if (winter !== this.wasWinter) {
      this.wasWinter = winter;
      changed = this._resetDepths() || changed;
      this.resetClock(now);
      this.phaseWasSnowing = snowing;
      return changed;
    }
    if (!this.hasTimeAnchor || now <= this.lastObservedGameSeconds) {
      this.resetClock(now);
      if (snowing !== this.phaseWasSnowing) { this.phaseWasSnowing = snowing; this.phaseProgressSeconds = 0; }
      return changed;
    }
    const elapsed = now - this.lastObservedGameSeconds;
    this.lastObservedGameSeconds = now;
    if (!winter || desert) {
      if (snowing !== this.phaseWasSnowing) { this.phaseWasSnowing = snowing; this.phaseProgressSeconds = 0; }
      return changed;
    }
    changed = this._applyElapsed(elapsed) || changed;
    if (snowing !== this.phaseWasSnowing) { this.phaseWasSnowing = snowing; this.phaseProgressSeconds = 0; }
    return changed;
  }

  _atLimit() {
    return this.phaseWasSnowing
      ? this.settlementDepth >= this.settlementMax && this.wildernessDepth >= this.wildernessMax
      : this.settlementDepth <= this.settlementMin && this.wildernessDepth <= this.wildernessMin;
  }

  _applyElapsed(elapsed) {
    if (this._atLimit()) { this.phaseProgressSeconds = 0; return false; }
    const interval = this.phaseWasSnowing ? this.snowfallInterval : this.meltInterval;
    this.phaseProgressSeconds += elapsed;
    const steps = Math.floor(this.phaseProgressSeconds / interval);
    if (steps < 1) return false;
    this.phaseProgressSeconds -= steps * interval;
    const delta = (this.phaseWasSnowing ? this.snowfallStep : -this.meltStep) * steps;
    const settlement = this.settlementDepth, wilderness = this.wildernessDepth;
    this.settlementDepth = clampD(this.settlementDepth + delta, this.settlementMin, this.settlementMax);
    this.wildernessDepth = clampD(this.wildernessDepth + delta, this.wildernessMin, this.wildernessMax);
    if (this._atLimit()) this.phaseProgressSeconds = 0;
    return settlement !== this.settlementDepth || wilderness !== this.wildernessDepth;
  }

  _resetDepths() {
    const moved = this.settlementDepth !== this.settlementMin || this.wildernessDepth !== this.wildernessMin;
    this.settlementDepth = this.settlementMin;
    this.wildernessDepth = this.wildernessMin;
    this.phaseProgressSeconds = 0;
    return moved;
  }
}

export const SNOW_EXCLUDED = Object.freeze([-1, 0, 0, 0]);

/** @param {ArrayLike<number>} ctx */
export function resolveSnowDepth(ctx, wilderness, settlement, locationCap, s) {
  if (ctx[0] < 0) return 0;
  let depth = lerpF(wilderness, settlement, ctx[0]);
  const ceiling = lerpF(s.wildernessMaximumDepth, s.settlementMaximumDepth, ctx[0]);
  const rise = s.roadBermsEnabled && s.basicRoadsIntegration ? s.roadBermRise : 0;
  depth = f32(depth + Math.min(Math.max(0, f32(ceiling - depth)), f32(rise * ctx[3])));
  const capped = lerpF(depth, Math.min(depth, locationCap), ctx[1]);
  const path = lerpF(depth, Math.min(depth, s.pathMaximumDepth), ctx[2]);
  return Math.min(depth, Math.min(capped, path));
}
export const contextOf = (r, g, b, a) => contextInto(r, g, b, a, [0, 0, 0, 0]);
export function contextInto(r, g, b, a, out, o = 0) {
  out[o] = f32(r / 255); out[o + 1] = f32(g / 255); out[o + 2] = f32(b / 255); out[o + 3] = f32(a / 255);
  return out;
}

export const SNOW_MASK_ARCHIVES = Object.freeze([103, 303, 403]);
const MASK_RECORDS = 56, MASK_TILE = 64, MASK_PIXELS = 4096;
export const SNOW_MASK_BYTES = MASK_RECORDS * MASK_PIXELS;
const ROAD_RECORDS = Object.freeze([46, 47, 55]);
const SQRT2_F = f32(1.4142135);

function turnX(tile, u, v) {
  switch (tile & 3) {
    case 1: return v;
    case 2: return f32(1 - u);
    case 3: return f32(1 - v);
    default: return u;
  }
}
function turnY(tile, u, v) {
  switch (tile & 3) {
    case 1: return f32(1 - u);
    case 2: return f32(1 - v);
    case 3: return u;
    default: return v;
  }
}

export class SnowCoverage {
  /** @param {ArrayLike<Uint8Array>} masks */
  constructor(masks) {
    if (!masks || masks.length !== SNOW_MASK_ARCHIVES.length) throw new Error('Three winter surface-mask arrays are required.');
    /** @type {Map<number, { pixels: Uint8Array, full: boolean[], roads: Map<number, Float32Array>, byTile?: Uint8Array }>} */
    this.archives = new Map();
    SNOW_MASK_ARCHIVES.forEach((archive, i) => {
      if (!masks[i] || masks[i].length !== SNOW_MASK_BYTES) throw new Error('A winter surface-mask asset has an invalid size.');
      // GRAND CITIES: grown to the towns' paving records (pavingArt.js), as the ground arrays are.
      const pixels = withTownMasks(masks[i], MASK_RECORDS, MASK_TILE);
      const full = [];
      for (let j = 0; j < GROUND_LAYERS; j++) {
        let all = true;
        const o = j * MASK_PIXELS;
        for (let k = 0; k < MASK_PIXELS; k++) if (pixels[o + k] !== 255) { all = false; break; }
        full.push(all);
      }
      const roads = new Map();
      for (const record of ROAD_RECORDS) roads.set(record, roadDistanceField(pixels, record));
      this.archives.set(archive, { pixels, full, roads });
    });
  }

  roadDistance(archive, tile, u, v) {
    tile = pavingSourceTile(tile);
    const a = this.archives.get(archive);
    const field = a?.roads.get(tile >> 2);
    if (!field) return Infinity;
    const x = turnX(tile, u, v), y = f32(1 - turnY(tile, u, v));
    const cx = clamp01(x), cy = clamp01(y);
    const px = f32(cx * 63), py = f32(cy * 63);
    const x0 = floorToInt(px), y0 = floorToInt(py);
    const x1 = Math.min(x0 + 1, 63), y1 = Math.min(y0 + 1, 63);
    const fx = f32(px - x0), fy = f32(py - y0);
    const along = lerpF(lerpF(field[y0 * 64 + x0], field[y0 * 64 + x1], fx), lerpF(field[y1 * 64 + x0], field[y1 * 64 + x1], fx), fy);
    const ox = f32(x - cx), oy = f32(y - cy);
    return f32(f32(along / 63) + f32(Math.sqrt(f32(f32(ox * ox) + f32(oy * oy)))));
  }

  sample(archive, tile, u, v) {
    const record = tile >> 2;
    const a = this.archives.get(archive);
    if (!a || record < 0 || record >= GROUND_LAYERS) return null;
    const px = f32(clamp01(turnX(tile, u, v)) * 63), py = f32(f32(1 - clamp01(turnY(tile, u, v))) * 63);
    const x0 = floorToInt(px), y0 = floorToInt(py);
    const x1 = Math.min(x0 + 1, 63), y1 = Math.min(y0 + 1, 63);
    const fx = f32(px - x0), fy = f32(py - y0);
    const o = record * MASK_PIXELS, p = a.pixels;
    const top = lerpF(p[o + y0 * MASK_TILE + x0], p[o + y0 * MASK_TILE + x1], fx);
    const bottom = lerpF(p[o + y1 * MASK_TILE + x0], p[o + y1 * MASK_TILE + x1], fx);
    return f32(lerpF(top, bottom, fy) / 255);
  }

  isFullySnowCovered(archive, tile) {
    const record = tile >> 2;
    const a = this.archives.get(archive);
    return !!a && record >= 0 && record < GROUND_LAYERS && a.full[record];
  }
  fullByTile(archive) {
    const a = this.archives.get(archive);
    if (!a) return null;
    if (!a.byTile) { a.byTile = new Uint8Array(256); for (let b = 0; b < 256; b++) a.byTile[b] = this.isFullySnowCovered(archive, b) ? 1 : 0; }
    return a.byTile;
  }
}

function roadDistanceField(pixels, record) {
  const d = new Float32Array(MASK_PIXELS);
  for (let m = 0; m < MASK_PIXELS; m++) d[m] = pixels[record * MASK_PIXELS + m] === 0 ? 0 : 10000;
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < 64; r++) {
      for (let c = 0; c < 64; c++) {
        const x = pass === 0 ? c : 63 - c;
        const y = pass === 0 ? r : 63 - r;
        const step = pass !== 0 ? 1 : -1;
        const i = y * 64 + x;
        const nx = x + step, ny = y + step;
        if (nx >= 0 && nx < 64) d[i] = Math.min(d[i], f32(d[y * 64 + nx] + 1));
        if (ny >= 0 && ny < 64) {
          d[i] = Math.min(d[i], f32(d[ny * 64 + x] + 1));
          if (x > 0) d[i] = Math.min(d[i], f32(d[ny * 64 + x - 1] + SQRT2_F));
          if (x < 63) d[i] = Math.min(d[i], f32(d[ny * 64 + x + 1] + SQRT2_F));
        }
      }
    }
  }
  return d;
}

export const winterArchiveOf = (climateSettings) => (!climateSettings ? 0
  : climateSettings.climateType === 0 ? climateSettings.groundArchive : climateSettings.groundArchive + 1);

export function encodeStaticSnow(depthMultiplier, coverage, out = new Uint8Array(4), o = 0) {
  const b = roundToInt(f32(clamp01(f32(depthMultiplier / 2)) * 255));
  out[o] = b; out[o + 1] = roundToInt(f32(clamp01(coverage) * 255)); out[o + 2] = b; out[o + 3] = 255;
  return out;
}
export function staticSnowMultiplier(coverage, steepness, maxSnowSlope) {
  if (!(coverage > 0)) return 0;
  const edge = Math.max(0, f32(maxSnowSlope - 10));
  return f32(f32(coverage * coverage) * f32(1 - smoothStepF(edge, maxSnowSlope, steepness)));
}

export function snapToGrid(x, z, spacing, ox, oz) {
  return [f32(ox + f32(roundToInt(f32(f32(x - ox) / spacing)) * spacing)), f32(oz + f32(roundToInt(f32(f32(z - oz) / spacing)) * spacing))];
}

export const fullSnowMask = (res) => new Uint8Array(res * res * 4).fill(255);

export function rasterizeTrack(pixels, res, originX, originZ, scale, minRadius, sx, sz, ex, ez, width, remaining, onPixel = null) {
  const ax = f32(f32(sx - originX) * scale), az = f32(f32(sz - originZ) * scale);
  const bx = f32(f32(ex - originX) * scale), bz = f32(f32(ez - originZ) * scale);
  const radius = Math.max(minRadius, f32(f32(width * 0.5) * scale));
  const last = res - 1;
  const x0 = clampI(floorToInt(f32(Math.min(ax, bx) - radius)), 0, last), x1 = clampI(ceilToInt(f32(Math.max(ax, bx) + radius)), 0, last);
  const z0 = clampI(floorToInt(f32(Math.min(az, bz) - radius)), 0, last), z1 = clampI(ceilToInt(f32(Math.max(az, bz) + radius)), 0, last);
  const dx = f32(bx - ax), dz = f32(bz - az);
  const sqr = f32(f32(dx * dx) + f32(dz * dz));
  const floor = roundToInt(f32(clamp01(remaining) * 255));
  let changed = 0;
  for (let i = z0; i <= z1; i++) {
    for (let j = x0; j <= x1; j++) {
      const t = sqr > f32(0.0001) ? clamp01(f32(f32(f32(f32(j - ax) * dx) + f32(f32(i - az) * dz)) / sqr)) : 0;
      const dist = distanceF(j, i, f32(ax + f32(dx * t)), f32(az + f32(dz * t)));
      if (dist > radius) continue;
      const v = roundToInt(lerpF(floor, 255, smoothStepF(0.25, 1, f32(dist / radius))));
      const k = (i * res + j) * 4;
      if (v < pixels[k]) { pixels[k] = v; onPixel?.(j, i); changed++; }
    }
  }
  return changed;
}

export function scrollMask(pixels, scratch, res, dx, dz) {
  if (Math.abs(dx) >= res || Math.abs(dz) >= res) return null;
  const lead = dx < 0 ? -dx : 0;
  const span = res - Math.abs(dx);
  for (let i = 0; i < res; i++) {
    const src = i + dz;
    const row = i * res;
    if (src < 0 || src >= res) { scratch.fill(255, row * 4, (row + res) * 4); continue; }
    scratch.fill(255, row * 4, (row + lead) * 4);
    scratch.set(pixels.subarray((src * res + lead + dx) * 4, (src * res + lead + dx + span) * 4), (row + lead) * 4);
    scratch.fill(255, (row + lead + span) * 4, (row + res) * 4);
  }
  return scratch;
}
export function containsDeformation(pixels) {
  for (let k = 0; k < pixels.length; k += 4) if (pixels[k] < 255) return true;
  return false;
}

export function snowContactRamp(pixels, width, height, radius) {
  if (!pixels || width < 2 || height < 2 || pixels.length !== width * height * 4 || radius < 1) return;
  const n = width * height, d = rampScratch(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) { pixels[k] = pixels[k + 2]; d[i] = pixels[k + 1] > 1 ? 255 : 0; }
  for (let j = 0; j < height; j++) {
    for (let x = 0; x < width; x++) {
      const i = j * width + x;
      let a = d[i];
      if (a === 0) continue;
      if (x > 0) a = Math.min(a, d[i - 1] + 1);
      if (j > 0) {
        a = Math.min(a, d[i - width] + 1);
        if (x > 0) a = Math.min(a, d[i - width - 1] + 1);
        if (x + 1 < width) a = Math.min(a, d[i - width + 1] + 1);
      }
      d[i] = Math.min(a, 255);
    }
  }
  for (let j = height - 1; j >= 0; j--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = j * width + x;
      let a = d[i];
      if (a === 0) continue;
      if (x + 1 < width) a = Math.min(a, d[i + 1] + 1);
      if (j + 1 < height) {
        a = Math.min(a, d[i + width] + 1);
        if (x > 0) a = Math.min(a, d[i + width - 1] + 1);
        if (x + 1 < width) a = Math.min(a, d[i + width + 1] + 1);
      }
      d[i] = Math.min(a, 255);
    }
  }
  for (let i = 0, k = 0; i < n; i++, k += 4) {
    const a = d[i];
    if (pixels[k + 1] >= 250 && a <= radius) {
      const t = radius === 1 ? 0 : clamp01(f32(f32(a - 1) / f32(radius - 1)));
      pixels[k] = roundToInt(f32(pixels[k + 2] * t));
      pixels[k + 3] = roundToInt(f32(255 * t));
    } else pixels[k + 3] = pixels[k + 1] > 1 ? 255 : 0;
  }
}
let _ramp = new Uint8Array(0);
const rampScratch = (n) => (_ramp.length >= n ? _ramp : (_ramp = new Uint8Array(n)));

export const TRACK_CELL_SIZE = 0.5;
export const TRACK_MAX_CELLS = 65536;
const BUCKET = 64;
const MAX_PACKED_CHARACTERS = 2097152;
const KEY_BIAS = 1 << 25, KEY_SPAN = 1 << 26;
const makeKey = (x, z) => (x + KEY_BIAS) * KEY_SPAN + (z + KEY_BIAS);
const keyX = (k) => Math.floor(k / KEY_SPAN) - KEY_BIAS;
const keyZ = (k) => (k % KEY_SPAN) - KEY_BIAS;
const floorDivide = (v, d) => Math.floor(v / d);

// Enumerates in the order a C# Dictionary or HashSet does: a removal frees its slot and the next add takes it.
// The track save and the mask stamps depend on that order, which a JS Map would change.
export class SlotMap {
  constructor() {
    /** @type {Map<number, number>} */ this.index = new Map();
    /** @type {any[]} */ this.keys = [];
    /** @type {any[]} */ this.vals = [];
    /** @type {boolean[]} */ this.live = [];
    /** @type {number[]} */ this.free = [];
  }
  get size() { return this.index.size; }
  has(key) { return this.index.has(key); }
  get(key) { const i = this.index.get(key); return i === undefined ? undefined : this.vals[i]; }
  set(key, value) {
    let i = this.index.get(key);
    if (i === undefined) {
      i = this.free.length ? /** @type {number} */ (this.free.pop()) : this.keys.length;
      this.index.set(key, i); this.keys[i] = key; this.live[i] = true;
    }
    this.vals[i] = value;
    return this;
  }
  delete(key) {
    const i = this.index.get(key);
    if (i === undefined) return false;
    this.index.delete(key); this.live[i] = false; this.keys[i] = undefined; this.vals[i] = undefined; this.free.push(i);
    return true;
  }
  clear() { this.index.clear(); this.keys = []; this.vals = []; this.live = []; this.free = []; }
  *[Symbol.iterator]() { for (let i = 0; i < this.keys.length; i++) if (this.live[i]) yield [this.keys[i], this.vals[i]]; }
}

export class PersistentTrackField {
  constructor(toGlobal) {
    this.toGlobal = toGlobal;
    /** @type {SlotMap} */
    this.cells = new SlotMap();
    /** @type {Map<number, SlotMap>} */
    this.buckets = new Map();
    /** @type {{ key: number, sequence: number }[]} */
    this.order = [];
    this.orderHead = 0;
    this.nextSequence = 0;
    this.lastSaveRawBytes = 0; this.lastSaveCompressedBytes = 0; this.lastSaveBase64Characters = 0;
    this.evictedCells = 0;
    // Moves on every change to what the save record packs, so an unchanged field can reuse the last packed text.
    this.revision = 0;
    this._packed = null;
    this.packs = 0;
  }
  get count() { return this.cells.size; }
  get hasDeformation() { return this.cells.size > 0; }
  get _orderCount() { return this.order.length - this.orderHead; }

  stampSegment(sx, sz, ex, ez, width, remainingSnow) {
    if (width <= 0 || remainingSnow >= 1) return;
    let [x1, z1] = this.toGlobal(sx, sz);
    let [x2, z2] = this.toGlobal(ex, ez);
    x1 /= TRACK_CELL_SIZE; z1 /= TRACK_CELL_SIZE; x2 /= TRACK_CELL_SIZE; z2 /= TRACK_CELL_SIZE;
    const radius = Math.max(0.75, width * 0.5 / 0.5);
    const minX = Math.floor(Math.min(x1, x2) - radius), maxX = Math.ceil(Math.max(x1, x2) + radius);
    const minZ = Math.floor(Math.min(z1, z2) - radius), maxZ = Math.ceil(Math.max(z1, z2) + radius);
    const dx = x2 - x1, dz = z2 - z1;
    const sqr = dx * dx + dz * dz;
    const floor = roundToInt(f32(clamp01(remainingSnow) * 255));
    for (let i = minZ; i <= maxZ; i++) {
      for (let j = minX; j <= maxX; j++) {
        const cx = j + 0.5, cz = i + 0.5;
        const t = sqr > 0.0001 ? Math.max(0, Math.min(1, ((cx - x1) * dx + (cz - z1) * dz) / sqr)) : 0;
        const ox = cx - (x1 + dx * t), oz = cz - (z1 + dz * t);
        const dist = Math.sqrt(ox * ox + oz * oz);
        if (dist > radius) continue;
        const k = smoothStepF(0.25, 1, f32(dist / radius));
        this._setCellMinimum(j, i, roundToInt(lerpF(floor, 255, k)));
      }
    }
  }

  applyToMask(pixels, res, centerX, centerZ, diameter, pMinX = 0, pMaxX = -1, pMinZ = 0, pMaxZ = -1) {
    if (!pixels || pixels.length !== res * res * 4 || res < 2 || diameter <= 0 || this.cells.size === 0) return 0;
    const [wx, wz] = this.toGlobal(centerX, centerZ);
    const half = diameter * 0.5;
    const minX = Math.floor((wx - half) / 0.5) - 1, maxX = Math.ceil((wx + half) / 0.5) + 1;
    const minZ = Math.floor((wz - half) / 0.5) - 1, maxZ = Math.ceil((wz + half) / 0.5) + 1;
    const bx0 = floorDivide(minX, BUCKET), bx1 = floorDivide(maxX, BUCKET), bz0 = floorDivide(minZ, BUCKET), bz1 = floorDivide(maxZ, BUCKET);
    const scale = f32(f32(res - 1) / diameter);
    const radius = Math.max(0.75, f32(0.3 * scale));
    let changed = 0;
    for (let bz = bz0; bz <= bz1; bz++) {
      for (let bx = bx0; bx <= bx1; bx++) {
        const bucket = this.buckets.get(makeKey(bx, bz));
        if (!bucket) continue;
        if (discsWithin(bx * BUCKET, wx, half, scale, radius, res, pMinX, pMaxX) && discsWithin(bz * BUCKET, wz, half, scale, radius, res, pMinZ, pMaxZ)) continue;
        const keys = bucket.keys, live = bucket.live;
        for (let q = 0; q < keys.length; q++) {
          if (!live[q]) continue;
          const key = keys[q];
          const cell = this.cells.get(key);
          if (!cell) continue;
          const x = keyX(key), z = keyZ(key);
          if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
          const gx = (x + 0.5) * 0.5, gz = (z + 0.5) * 0.5;
          const px = f32((gx - (wx - half)) * scale), pz = f32((gz - (wz - half)) * scale);
          changed += stampMaskPoint(pixels, res, px, pz, radius, cell.remaining, pMinX, pMaxX, pMinZ, pMaxZ);
        }
      }
    }
    return changed;
  }

  refill(byteStep) {
    if (byteStep <= 0 || this.cells.size === 0) return;
    this.revision++;
    const C = this.cells, keys = C.keys, live = C.live, vals = C.vals, n = keys.length;
    for (let q = 0; q < n; q++) {
      if (!live[q]) continue;
      const key = keys[q], cell = vals[q];
      const v = Math.min(255, cell.remaining + byteStep);
      if (v >= 255) { this._removeCell(key); continue; }
      cell.remaining = v;
    }
    this._compact();
  }

  clear() {
    this.cells.clear(); this.buckets.clear(); this.order = []; this.orderHead = 0; this.nextSequence = 0;
    this.lastSaveRawBytes = 0; this.lastSaveCompressedBytes = 0; this.lastSaveBase64Characters = 0; this.evictedCells = 0;
    this._packed = null;
  }

  // Save record: FormatVersion 1, CellCount, and PackedCells: nine bytes a cell (x and z as little-endian int32,
  // then the snow left), deflated and base64, in SlotMap order.
  writeSaveData(data) {
    if (!data) return;
    data.FormatVersion = 1;
    data.CellCount = this.cells.size;
    this.lastSaveRawBytes = this.cells.size * 9;
    if (this.cells.size === 0) { data.PackedCells = ''; this.lastSaveCompressedBytes = 0; this.lastSaveBase64Characters = 0; return; }
    if (this._packed?.revision !== this.revision) {
      const raw = new Uint8Array(this.cells.size * 9);
      const view = new DataView(raw.buffer);
      let o = 0;
      for (const [key, cell] of this.cells) {
        view.setInt32(o, keyX(key), true); view.setInt32(o + 4, keyZ(key), true); raw[o + 8] = cell.remaining;
        o += 9;
      }
      const packed = deflateRaw(raw);
      this._packed = { revision: this.revision, text: bytesToBase64(packed), compressed: packed.length };
      this.packs++;
    }
    this.lastSaveCompressedBytes = this._packed.compressed;
    data.PackedCells = this._packed.text;
    this.lastSaveBase64Characters = data.PackedCells.length;
  }

  restoreSaveData(data) {
    this.clear();
    if (!data || !data.CellCount || !data.PackedCells) return true;
    const count = data.CellCount;
    if (data.FormatVersion !== 1 || !Number.isInteger(count) || count < 0 || count > TRACK_MAX_CELLS || data.PackedCells.length > MAX_PACKED_CHARACTERS) return false;
    try {
      if (/[^A-Za-z0-9+/=]/.test(data.PackedCells)) throw new Error('not base64');
      const raw = inflateRaw(base64ToBytes(data.PackedCells));
      if (raw.length !== count * 9) throw new Error('the cells are not the count');
      const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      for (let j = 0; j < raw.length; j += 9) {
        const b = raw[j + 8];
        if (b < 255) this._setCellMinimum(view.getInt32(j, true), view.getInt32(j + 4, true), b);
      }
      return true;
    } catch {
      this.clear();
      return false;
    }
  }

  _setCellMinimum(x, z, remaining) {
    if (remaining >= 255) return;
    const key = makeKey(x, z);
    const cell = this.cells.get(key);
    if (cell) {
      if (remaining < cell.remaining) {
        this._compact(1);
        cell.remaining = remaining;
        this.revision++;
        cell.sequence = ++this.nextSequence;
        this.order.push({ key, sequence: cell.sequence });
        this._compact();
      }
      return;
    }
    this._compact(1);
    const fresh = { remaining, sequence: ++this.nextSequence };
    this.cells.set(key, fresh);
    this.revision++;
    this.order.push({ key, sequence: fresh.sequence });
    const bucketKey = makeKey(floorDivide(x, BUCKET), floorDivide(z, BUCKET));
    let bucket = this.buckets.get(bucketKey);
    if (!bucket) { bucket = new SlotMap(); this.buckets.set(bucketKey, bucket); }
    bucket.set(key, key);
    while (this.cells.size > TRACK_MAX_CELLS && this._orderCount > 0) {
      const ref = this.order[this.orderHead++];
      const c = this.cells.get(ref.key);
      if (c && c.sequence === ref.sequence) { this._removeCell(ref.key); this.evictedCells++; }
    }
    this._compact();
  }

  _compact(pendingAppend = 0) {
    if (this.cells.size === 0) { if (this._orderCount !== 0) { this.order = []; this.orderHead = 0; } return; }
    if (this._orderCount + pendingAppend <= Math.max(1024, 2 * this.cells.size)) return;
    const live = [];
    for (let i = this.orderHead; i < this.order.length; i++) {
      const ref = this.order[i];
      const c = this.cells.get(ref.key);
      if (c && c.sequence === ref.sequence) live.push(ref);
    }
    this.order = live; this.orderHead = 0;
  }

  _removeCell(key) {
    this.cells.delete(key);
    const bucketKey = makeKey(floorDivide(keyX(key), BUCKET), floorDivide(keyZ(key), BUCKET));
    const bucket = this.buckets.get(bucketKey);
    if (bucket) { bucket.delete(key); if (bucket.size === 0) this.buckets.delete(bucketKey); }
  }
}

function discsWithin(first, w, half, scale, radius, res, lo, hi) {
  const a = f32(((first + 0.5) * 0.5 - (w - half)) * scale), b = f32(((first + BUCKET - 1 + 0.5) * 0.5 - (w - half)) * scale);
  return clampI(floorToInt(f32(a - radius)), 0, res - 1) >= lo && clampI(ceilToInt(f32(b + radius)), 0, res - 1) <= hi;
}
function stampMaskPoint(pixels, res, cx, cz, radius, target, pMinX, pMaxX, pMinZ, pMaxZ) {
  const x0 = clampI(floorToInt(f32(cx - radius)), 0, res - 1), x1 = clampI(ceilToInt(f32(cx + radius)), 0, res - 1);
  const z0 = clampI(floorToInt(f32(cz - radius)), 0, res - 1), z1 = clampI(ceilToInt(f32(cz + radius)), 0, res - 1);
  if (x0 >= pMinX && x1 <= pMaxX && z0 >= pMinZ && z1 <= pMaxZ) return 0;
  let changed = 0;
  for (let i = z0; i <= z1; i++) {
    for (let j = x0; j <= x1; j++) {
      if (!(j < pMinX || j > pMaxX || i < pMinZ || i > pMaxZ)) continue;
      if (distanceF(j, i, cx, cz) > radius) continue;
      const k = (i * res + j) * 4;
      if (target < pixels[k]) { pixels[k] = target; changed++; }
    }
  }
  return changed;
}

export function rasterizeCorpse(pixels, res, x, z, radius, refilled) {
  const reach = f32(radius + 0.5);
  if (radius <= 0 || f32(x + reach) < 0 || f32(z + reach) < 0 || f32(x - reach) > res - 1 || f32(z - reach) > res - 1) return false;
  const x0 = Math.max(0, floorToInt(f32(x - reach))), x1 = Math.min(res - 1, ceilToInt(f32(x + reach)));
  const z0 = Math.max(0, floorToInt(f32(z - reach))), z1 = Math.min(res - 1, ceilToInt(f32(z + reach)));
  let changed = false;
  for (let i = z0; i <= z1; i++) {
    for (let j = x0; j <= x1; j++) {
      const ox = Math.max(0, f32(Math.abs(f32(j - x)) - 0.5)), oz = Math.max(0, f32(Math.abs(f32(i - z)) - 0.5));
      const d = f32(Math.sqrt(f32(f32(ox * ox) + f32(oz * oz))));
      const t = clamp01(f32(f32(f32(d / radius) - f32(0.4)) / f32(0.6)));
      const s = f32(f32(t * t) * f32(3 - f32(2 * t)));
      const v = roundToInt(lerpF(refilled, 255, s));
      const k = (i * res + j) * 4 + 1;
      if (v < pixels[k]) { pixels[k] = v; changed = true; }
    }
  }
  return changed;
}

export class CorpseImpressions {
  constructor(toGlobal) {
    this.toGlobal = toGlobal;
    /** @type {{ corpse: any, x: number, z: number, refilled: number }[]} */
    this.impressions = [];
    this.enabled = true;
    this.width = f32(1.5);
  }
  get hasImpressions() { return this.enabled && this.impressions.length > 0; }
  get activeCount() { let n = 0; for (const i of this.impressions) if (i.corpse.alive()) n++; return n; }

  register(corpse) {
    if (!this.enabled || !corpse || !corpse.alive()) return false;
    if (this.impressions.some((i) => i.corpse === corpse || (corpse.id != null && i.corpse.id === corpse.id))) return false;
    this.impressions.push({ corpse, x: corpse.x, z: corpse.z, refilled: 0 });
    return true;
  }
  clear() { this.impressions.length = 0; }

  refill(byteStep) {
    let any = false;
    for (let n = this.impressions.length - 1; n >= 0; n--) {
      const i = this.impressions[n];
      if (i.corpse.alive()) continue;
      any = true;
      i.refilled = Math.min(255, i.refilled + byteStep);
      if (i.refilled === 255) this.impressions.splice(n, 1);
    }
    return any;
  }

  project(pixels, res, centerX, centerZ, diameter) {
    if (!pixels || diameter <= 0) return false;
    let changed = false;
    for (let k = 1; k < pixels.length; k += 4) { if (pixels[k] !== 255) changed = true; pixels[k] = 255; }
    if (!this.enabled || this.impressions.length === 0) return changed;
    const [gx, gz] = this.toGlobal(centerX, centerZ);
    const ox = gx - diameter * 0.5, oz = gz - diameter * 0.5;
    const scale = f32(f32(res - 1) / diameter);
    const radius = f32(f32(f32(this.width * 0.5)) * scale);
    for (const i of this.impressions) {
      changed = rasterizeCorpse(pixels, res, f32((i.x - ox) * scale), f32((i.z - oz) * scale), radius, i.refilled) || changed;
    }
    return changed;
  }
}

export function outsideWeight(outside, feather) {
  if (outside <= 0) return 255;
  if (feather <= 0 || outside >= feather) return 0;
  const t = outside / feather;
  const s = t * t * (3 - 2 * t);
  return roundToInt(f32((1 - s) * 255));
}
export const isVanillaLocation = (type) => type <= 13;
export function locationRect(mapX, mapY, tileOrigin, width, height) {
  const x = mapX * 32768 + tileOrigin.x * 2 * 128, z = (499 - mapY) * 32768 + tileOrigin.y * 2 * 128;
  return { minX: x / 40, minZ: z / 40, maxX: (x + width * 4096) / 40, maxZ: (z + height * 4096) / 40 };
}
function rectDistance(r, x, z) {
  const ox = Math.max(Math.max(r.minX - x, x - r.maxX), 0), oz = Math.max(Math.max(r.minZ - z, z - r.maxZ), 0);
  return Math.sqrt(ox * ox + oz * oz);
}
export function rectWeight(rects, x, z, feather) {
  if (!rects.length) return 0;
  let best = Number.MAX_VALUE;
  for (const r of rects) {
    const d = rectDistance(r, x, z);
    if (d < best) best = d;
    if (best === 0) return 255;
  }
  return outsideWeight(best, feather);
}

export function interpolateQuad(a, right, top, c, fx, fz, out = { height: 0, normal: [0, 0, 0], contextA: null, contextB: null, contextC: null, blend: [0, 0, 0], offset: 0 }) {
  const mid = fz >= fx ? top : right;
  const wa = f32(1 - Math.max(fx, fz)), wm = Math.abs(f32(fz - fx)), wc = Math.min(fx, fz);
  out.height = blend3(a.height, mid.height, c.height, wa, wm, wc);
  for (let k = 0; k < 3; k++) out.normal[k] = blend3(a.normal[k], mid.normal[k], c.normal[k], wa, wm, wc);
  out.contextA = a.contextA; out.contextB = mid.contextA; out.contextC = c.contextA;
  out.blend[0] = wa; out.blend[1] = wm; out.blend[2] = wc;
  out.offset = blend3(a.offset, mid.offset, c.offset, wa, wm, wc);
  return out;
}
const blend3 = (p, q, r, wa, wm, wc) => f32(f32(f32(p * wa) + f32(q * wm)) + f32(r * wc));

export const ROAD_KIND = Object.freeze({ none: 0, road: 1, path: 2 });
const ROAD_EDGE = [47, 47, 55, 55];
const TRACK_STRAIGHT = [0, 99, 11, 26];
const TRACK_DIAGONAL = [0, 99, 51, 52];
const TRACK_EDGE = [0, 99, 12, 27];
const TRACK_CORNER = [0, 99, 10, 25];
const PATH_POLYGONS = [
  [[0.5, 0], [1, 0], [1, 1], [0.5, 1]],
  [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 0.5]],
  [[0.5, 0], [1, 0], [1, 0.5]],
  [[0, 0], [0.5, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 0.5]],
];
const HALF_SQRT2_F = f32(0.70710677);
export const PAINTED_ROAD_RECORDS = Object.freeze([46, 47, 55, 10, 11, 12, 25, 26, 27, 51, 52]);

export function pathEdgeDistance(tile, u, v) {
  const x = turnX(tile, u, v), y = turnY(tile, u, v);
  switch (tile >> 2) {
    case 11: case 26: return f32(0.5 - x);
    case 10: case 25: return f32(f32(f32(y - x) - 0.5) * HALF_SQRT2_F);
    case 12: case 27: return f32(f32(f32(y - x) + 0.5) * HALF_SQRT2_F);
    case 51: case 52: return f32(f32(Math.abs(f32(x - y)) - 0.5) * HALF_SQRT2_F);
    default: return Infinity;
  }
}
export function pathOutsideDistance(tile, u, v) {
  let poly;
  switch (tile >> 2) {
    case 11: case 26: poly = 0; break;
    case 10: case 25: poly = 1; break;
    case 12: case 27: poly = 2; break;
    case 51: case 52: poly = 3; break;
    default: return Infinity;
  }
  const x = turnX(tile, u, v), y = turnY(tile, u, v);
  if (x >= 0 && x <= 1 && y >= 0 && y <= 1 && pathEdgeDistance(tile, u, v) <= 0) return 0;
  const pts = PATH_POLYGONS[poly];
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const A = pts[i], B = pts[(i + 1) % pts.length], ax = A[0], ay = A[1], bx = B[0], by = B[1];
    const ex = f32(bx - ax), ey = f32(by - ay);
    const t = clamp01(f32(f32(f32(f32(x - ax) * ex) + f32(f32(y - ay) * ey)) / f32(f32(ex * ex) + f32(ey * ey))));
    const dx = f32(f32(x - ax) - f32(t * ex)), dy = f32(f32(y - ay) - f32(t * ey));
    best = Math.min(best, f32(f32(dx * dx) + f32(dy * dy)));
  }
  return f32(Math.sqrt(best));
}
export const roadCorners = (west, east) => ((east & 5) | (west & 0x50)) & 255;

export function predictRoadTile(x, y, flags, corners, ground, road, rect) {
  if (x < 0 || x >= 128 || y < 0 || y >= 128 || ground < 0 || ground > 3) return -1;
  let tile = -1, t;
  let painted = false;
  const straight = road ? 46 : TRACK_STRAIGHT[ground];
  const diagonal = road ? 46 : TRACK_DIAGONAL[ground];
  const edge = road ? ROAD_EDGE[ground] : TRACK_EDGE[ground];
  if (flags !== 0) {
    const mid = x === 63 || x === 64, midY = y === 63 || y === 64;
    if (((flags & 0x80) && mid && y > 63) || ((flags & 8) && mid && y < 64)) { t = roadPaint(tile, straight, false, x === 64, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (((flags & 0x80) && mid && y === 63) || ((flags & 8) && mid && y === 64)) { t = roadPaint(tile, edge, x === y, x === 64, false); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (((flags & 0x20) && midY && x > 63) || ((flags & 2) && midY && x < 64)) { t = roadPaint(tile, straight, true, y === 64, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (((flags & 0x20) && midY && x === 63) || ((flags & 2) && midY && x === 64)) { t = roadPaint(tile, edge, x === y, x === 64, false); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (((flags & 0x40) && x === y && x > 63) || ((flags & 4) && x === y && x < 64)) { t = roadPaint(tile, diagonal, false, false, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (!painted && (((flags & 0x40) && ((x === y + 1 && x > 63) || (x + 1 === y && y > 63))) || ((flags & 4) && ((x === y + 1 && x <= 64) || (x + 1 === y && y <= 64))))) {
      t = roadPaint(tile, edge, false, x === y + 1, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; }
    }
    const nx = 127 - x;
    if (((flags & 1) && nx === y && x < 64) || ((flags & 0x10) && nx === y && x > 63)) { t = roadPaint(tile, diagonal, true, false, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; } }
    if (!painted && (((flags & 1) && ((nx === y + 1 && x < 64) || (nx + 1 === y && y > 63))) || ((flags & 0x10) && ((nx === y + 1 && x >= 63) || (nx + 1 === y && y <= 64))))) {
      t = roadPaint(tile, edge, true, nx !== y + 1, true); if (t !== ROAD_UNPAINTED) { tile = t; painted = true; }
    }
    if (!road) {
      if ((flags & 0x80) && (flags & 2) && x === 63 && y === 64) { t = roadPaint(tile, TRACK_CORNER[ground], false, false, true); if (t !== ROAD_UNPAINTED) tile = t; }
      if ((flags & 0x80) && (flags & 0x20) && x === 64 && y === 64) { t = roadPaint(tile, TRACK_CORNER[ground], true, true, true); if (t !== ROAD_UNPAINTED) tile = t; }
      if ((flags & 8) && (flags & 2) && x === 63 && y === 63) { t = roadPaint(tile, TRACK_CORNER[ground], true, false, true); if (t !== ROAD_UNPAINTED) tile = t; }
      if ((flags & 8) && (flags & 0x20) && x === 64 && y === 63) { t = roadPaint(tile, TRACK_CORNER[ground], false, true, true); if (t !== ROAD_UNPAINTED) tile = t; }
    }
    if (road && x > rect.xMin && x < rect.xMax && y > rect.yMin && y < rect.yMax) return 184;
  }
  if ((corners & 1) && x === 127 && y === 127) { t = roadPaint(tile, edge, true, false, true); if (t !== ROAD_UNPAINTED) tile = t; }
  if ((corners & 4) && x === 127 && y === 0) { t = roadPaint(tile, edge, false, false, true); if (t !== ROAD_UNPAINTED) tile = t; }
  if ((corners & 0x10) && x === 0 && y === 0) { t = roadPaint(tile, edge, true, true, true); if (t !== ROAD_UNPAINTED) tile = t; }
  if ((corners & 0x40) && x === 0 && y === 127) { t = roadPaint(tile, edge, false, true, true); if (t !== ROAD_UNPAINTED) tile = t; }
  return tile;
}
const ROAD_UNPAINTED = -2;
function roadPaint(tile, record, rotate, flip, overwrite) {
  if ((!overwrite && tile >= 0) || record === 99) return ROAD_UNPAINTED;
  return (record << 2) | (rotate ? 1 : 0) | (flip ? 2 : 0);
}

export function classifyRoadTile(x, y, actual, net, rect, authored) {
  if (authored) return ROAD_KIND.none;
  for (let g = 0; g <= 3; g++) if (predictRoadTile(x, y, net.roads, net.roadCorners, g, true, rect) === actual) return ROAD_KIND.road;
  for (let g = 2; g <= 3; g++) {
    if (predictRoadTile(x, y, net.roads, net.roadCorners, g, true, rect) < 0 && predictRoadTile(x, y, net.paths, net.pathCorners, g, false, rect) === actual) return ROAD_KIND.path;
  }
  return ROAD_KIND.none;
}

export function markAuthoredBlock(authored, ground, originX, originZ) {
  if (!authored || authored.length !== 16384 || !ground || ground.length !== 16 || ground.some((c) => !c || c.length !== 16) || originX < 0 || originZ < 0 || originX + 16 > 128 || originZ + 16 > 128) {
    throw new Error('Malformed authored exterior ground block.');
  }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (ground[j][15 - i].textureRecord < 56) authored[(originZ + i) * 128 + originX + j] = 1;
}

export class BasicRoadsTerrain {
  /**
   * @param {ArrayLike<number>} tiles
   * @param {ArrayLike<boolean>} authored
   * @param {{ roads: number, roadCorners: number, paths: number, pathCorners: number }} net
   * @param {{ xMin: number, xMax: number, yMin: number, yMax: number }} rect
   */
  constructor(mapX, mapY, tiles, authored, net, rect) {
    if (!tiles || tiles.length !== 16384 || !authored || authored.length !== tiles.length) throw new Error('Expected 128 by 128 promoted and authored tile arrays.');
    this.mapX = mapX; this.mapY = mapY;
    this.tiles = Uint8Array.from(tiles);
    this.kinds = new Uint8Array(16384);
    this.roadTiles = 0; this.pathTiles = 0;
    for (let z = 0; z < 128; z++) {
      for (let x = 0; x < 128; x++) {
        const i = z * 128 + x;
        if (!PAINTED_ROAD_RECORDS.includes(this.tiles[i] >> 2)) continue;
        const k = classifyRoadTile(x, z, this.tiles[i], net, rect, authored[i]);
        this.kinds[i] = k;
        if (k === ROAD_KIND.road) this.roadTiles++;
        if (k === ROAD_KIND.path) this.pathTiles++;
      }
    }
  }
  at(x, z) { return x >= 0 && z >= 0 && x < 128 && z < 128 ? this.kinds[z * 128 + x] : ROAD_KIND.none; }
  pathTile(x, z) { return this.at(x, z) === ROAD_KIND.path ? this.tiles[z * 128 + x] : 0; }
  samplePath(x, z, tileMetres, featherMetres) {
    if (this.pathTiles === 0 || tileMetres <= 0 || featherMetres < 0 || featherMetres > tileMetres) return 0;
    const fx = floorToInt(x), fz = floorToInt(z);
    let best = Infinity;
    for (let i = Math.max(0, fz - 1); i <= Math.min(127, fz + 1); i++) {
      for (let j = Math.max(0, fx - 1); j <= Math.min(127, fx + 1); j++) {
        const k = i * 128 + j;
        if (this.kinds[k] !== ROAD_KIND.path) continue;
        best = Math.min(best, f32(pathOutsideDistance(this.tiles[k], f32(x - j), f32(z - i)) * tileMetres));
        if (best === 0) return 255;
      }
    }
    return outsideWeight(best, featherMetres);
  }
  sampleBerm(x, z, tileMetres, width, archive, coverage) {
    if (this.roadTiles === 0 || width <= 0 || width > tileMetres) return 0;
    const fx = floorToInt(x), fz = floorToInt(z);
    let best = Infinity;
    for (let i = Math.max(0, fz - 1); i <= Math.min(127, fz + 1); i++) {
      for (let j = Math.max(0, fx - 1); j <= Math.min(127, fx + 1); j++) {
        const k = i * 128 + j;
        if (this.kinds[k] === ROAD_KIND.road) best = Math.min(best, f32(coverage.roadDistance(archive, this.tiles[k], f32(x - j), f32(z - i)) * tileMetres));
      }
    }
    if (best <= 0 || best >= width) return 0;
    const t = f32(best / width);
    const bell = f32(f32(4 * t) * f32(1 - t));
    return roundToInt(f32(f32(bell * bell) * 255));
  }
}
