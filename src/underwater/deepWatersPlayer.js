import {
  DeepWaterSwimState, forgedSwimWaterLineY, swimCheckY, surfaceAscentCeiling, presentationWaterLineForFog,
  worldYToBlockWaterLevel, blockWaterLevelToWorldY, NO_WATER_LEVEL, headClearOfSurface, headUnderwater, SHORE_GROUND_PROBE_HEIGHT, SHORE_GROUND_PROBE_DISTANCE, SHORE_GROUND_OCEAN_MARGIN,
  WATER_CONTACT_MINIMUM_DEPTH, SHORE_EXIT, SWIM_EXIT_CLEARANCE, SWIM_ENTER_CLEARANCE,
} from '../world/deepWaterSwim.js';
import { UnderwaterFog } from '../render/underwaterFog.js';
import { underwaterFogDensityMax, underwaterFogColor } from '../world/deepWaterLook.js';
import { evaluateSwimmingSuppression, publishState, clearState } from './deepWaterPlayer.js';
import { OVER_ENCUMBERED_LIMIT } from '../player/motor.js';
import { ON_EXTERIOR_WATER } from '../player/exteriorSurface.js';

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const UNCROUCH_AFTER_EXIT_SECONDS = 1.5;
export const FRAME_SPIKE_SECONDS = 0.1;

/**
 * @param {object} deps
 * @param {object} deps.host
 * @param {(x: number, z: number) => ?{entry: object, lx: number, lz: number, baseY: number}} deps.locate
 * @param {() => number} deps.seaY
 * @param {(x: number, z: number) => number} deps.terrainGroundAt
 * @param {object} deps.collider
 * @param {() => object} deps.settings
 * @param {() => void} [deps.dismount]
 */
export function createDeepWatersPlayer({ host, locate, seaY, terrainGroundAt, collider, settings, dismount = () => {} }) {
  const swim = new DeepWaterSwimState();
  const fog = new UnderwaterFog();
  let uncrouchUntil = 0;
  let suppressed = false;
  let exteriorContext = false;
  let lastDecision = null;
  let spikeSuppressed = false;
  const audio = { waterLevel: NO_WATER_LEVEL, submerged: false, method: null };

  function columnAt(x, z) {
    const at = locate(x, z);
    return at ? host.waterColumn(at.entry, at.lx, at.lz, at.baseY) : null;
  }
  function rawColumnAt(x, z) {
    const at = locate(x, z);
    return at ? host.rawWaterColumn(at.entry, at.lx, at.lz, at.baseY) : null;
  }
  const usableAt = (x, z) => { const c = columnAt(x, z); return !!c && c.depth >= WATER_CONTACT_MINIMUM_DEPTH; };
  const centreOf = (p) => p.pos[1] + p.height / 2;
  // A swimmer held under by weight never reaches the surface the shore exit asks for, so it takes the exit from
  // where it is.
  const heldUnder = (p) => (p.carriedWeight?.() ?? 0) * 4 > OVER_ENCUMBERED_LIMIT && !p.levitating && !p.waterWalking;

  function probeDown(x, yTop, z, dist) {
    const mesh = collider.raycastHit?.([x, yTop, z], [0, -1, 0], dist, { skip: host.wallBuckets }) ?? null;
    const g = terrainGroundAt(x, z);
    let best = mesh && Number.isFinite(mesh.dist) ? { y: yTop - mesh.dist, normalY: mesh.normal ? Math.abs(mesh.normal[1]) : 1 } : null;
    if (Number.isFinite(g) && g <= yTop && yTop - g <= dist && (!best || g > best.y)) best = { y: g, normalY: collider.groundNormal ? collider.groundNormal(x, z)[1] : 1 };
    return best;
  }
  function validLanding(x, hit, z, oceanY) {
    if (hit.normalY < SHORE_EXIT.minLandingNormalY) return false;
    const c = rawColumnAt(x, z);
    if (c) {
      if (c.depth >= SHORE_EXIT.minOpenWaterColumnDepth) return false;
      if (hit.y <= c.oceanY + SHORE_EXIT.landingWaterMargin) return false;
    }
    return hit.y >= oceanY - 1;
  }
  function onShoreGround(p, oceanY) {
    const hit = probeDown(p.pos[0], centreOf(p) + SHORE_GROUND_PROBE_HEIGHT, p.pos[2], SHORE_GROUND_PROBE_DISTANCE);
    if (!hit || hit.y < oceanY - SHORE_GROUND_OCEAN_MARGIN) return false;
    return validLanding(p.pos[0], hit, p.pos[2], oceanY);
  }
  function tryMoveToShore(p, f, oceanY) {
    if (!(f.input.forward > SHORE_EXIT.minForwardInput)) return false;
    const cp = Math.cos(f.pitch ?? 0);
    if (cp * cp < 0.01) return false;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    for (const [po, lo] of [[1, 0.5], [0, 0]]) {
      const x = p.pos[0] + fx * po, z = p.pos[2] + fz * po;
      const hit = probeDown(x, oceanY + SHORE_EXIT.probeHeightAboveOcean, z, SHORE_EXIT.probeDistance);
      if (!hit || !validLanding(x, hit, z, oceanY)) continue;
      if (hit.y >= oceanY - 1 && hit.y <= oceanY + SHORE_EXIT.maxLandingAboveOcean && hit.y > centreOf(p) - 0.1) {
        const dy = hit.y + 1.5 - centreOf(p);
        collider.move(p.pos, x + fx * lo - p.pos[0], dy, z + fz * lo - p.pos[2], p.height, false);
        return true;
      }
    }
    return false;
  }

  function decide(p, f, oceanY) {
    return swim.step({
      now: f.now, oceanY, centreY: centreOf(p), cameraY: f.cameraY, descend: f.descend, ascend: f.ascend,
      onShore: onShoreGround(p, oceanY), grounded: !!p.grounded, usableColumnHere: usableAt(p.pos[0], p.pos[2]),
    });
  }
  function applyFlags(p, oceanY, swimming) {
    audio.waterLevel = worldYToBlockWaterLevel(forgedSwimWaterLineY(oceanY, swimming, centreOf(p)));
    audio.submerged = headUnderwater(centreOf(p), oceanY);
    audio.method = swimming ? ON_EXTERIOR_WATER.Swimming : ON_EXTERIOR_WATER.None;
    p.isPlayerSwimming = swimming;
    return { swimming, waterSurfaceY: blockWaterLevelToWorldY(audio.waterLevel) };
  }
  function clearAudio() { audio.waterLevel = NO_WATER_LEVEL; audio.submerged = false; audio.method = ON_EXTERIOR_WATER.None; }
  function restore(p, now) {
    clearAudio();
    p.isPlayerSwimming = false;
    p.swimming = false;
    swim.forged = false;
    swim.resetHead(false);
    uncrouchUntil = now + UNCROUCH_AFTER_EXIT_SECONDS;
  }
  function requestStand(p) {
    const sinking = p.isInWaterTile || p.heightAction === 'sink';
    p.forcedSwimCrouch = false;
    if (sinking && p.heightAction !== 'unsink') { p.forceUnsink(); return; }
    if (p.crouching && p.heightAction !== 'unsink') p.forceStand();
  }
  function clearCrouch(p, now) {
    if (now >= uncrouchUntil) return;
    if (p.crouching && p.heightAction !== 'unsink' && p.heightAction !== 'stand') p.forceStand();
  }
  function keepSurfaceCameraUnsunk(p, underwater, oceanY, descend) {
    if (underwater) return;
    if (!headClearOfSurface(centreOf(p), oceanY) || descend) return;
    p.forcedSwimCrouch = false;
    if ((p.isInWaterTile || p.heightAction === 'sink') && p.heightAction !== 'unsink') p.forceUnsink();
  }
  function guardFrameSpike(p, swimming, frameDelta) {
    if (swimming && !p.levitating && frameDelta > FRAME_SPIKE_SECONDS) {
      if (p.levitateMotorEnabled !== false) { p.levitateMotorEnabled = false; spikeSuppressed = true; }
    } else if (p.levitateMotorEnabled === false) {
      p.levitateMotorEnabled = true;
      spikeSuppressed = false;
    }
  }
  function releaseSpikeGuard(p) {
    if (!spikeSuppressed) return;
    if (p.levitateMotorEnabled === false) p.levitateMotorEnabled = true;
    spikeSuppressed = false;
  }
  function suppress(p, now) {
    swim.resetHead(false);
    releaseSpikeGuard(p);
    if (swim.forged) restore(p, now);
    clearAudio();
    p.isPlayerSwimming = false;
    p.swimming = false;
    const sinking = p.isInWaterTile || p.heightAction === 'sink';
    p.forcedSwimCrouch = false;
    if (sinking && p.heightAction !== 'unsink') p.forceUnsink();
  }

  return {
    swim,
    columnAt,
    rawColumnAt,
    shallowFactor(centre) {
      const c = rawColumnAt(centre[0], centre[2]);
      if (!c) return 0;
      return 1 - Math.min(1, Math.max(0, (c.depth - 3) / 9));
    },
    seaY,
    get forged() { return swim.forged; },
    get exteriorContext() { return exteriorContext; },
    get submerged() { return audio.submerged; },
    get waterLevelY() { return audio.waterLevel === NO_WATER_LEVEL ? null : blockWaterLevelToWorldY(audio.waterLevel); },
    get blockWaterLevel() { return audio.waterLevel; },
    get waterMethod() { return audio.method; },

    saveLoad(p) {
      suppressed = false;
      exteriorContext = false;
      clearState();
      lastDecision = null;
      swim.forged = false;
      swim.resetHead(false);
      releaseSpikeGuard(p);
      requestStand(p);
    },

    insideFrame(p, now) {
      audio.method = null;
      suppressed = false;
      exteriorContext = false;
      clearState();
      lastDecision = null;
      releaseSpikeGuard(p);
      if (swim.forged) restore(p, now);
    },

    playerWaterColumn(p, yaw, radius = 0.35) {
      const x = p.pos[0], z = p.pos[2];
      const usable = (px, pz) => { const c = columnAt(px, pz); return c && c.depth >= WATER_CONTACT_MINIMUM_DEPTH ? c : null; };
      const r = clamp(radius * 0.85, 0.35, 0.75);
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
      return usable(x, z) ?? usable(x + r, z) ?? usable(x - r, z) ?? usable(x, z + r) ?? usable(x, z - r)
        ?? usable(x + fx * r, z + fz * r) ?? usable(x - fx * r, z - fz * r) ?? usable(x + rx * r, z + rz * r) ?? usable(x - rx * r, z - rz * r);
    },

    inOrAboveDeepWater(pos, cameraY, minimumDepth) {
      const oceanY = seaY();
      if (cameraY < oceanY - 0.25) return true;
      const c = rawColumnAt(pos[0], pos[2]);
      return !!c && c.depth >= minimumDepth;
    },

    beforeMove(f) {
      const p = f.player;
      audio.method = null;
      exteriorContext = true;
      suppressed = !!f.onBoat || evaluateSwimmingSuppression();
      if (suppressed) { clearState(); suppress(p, f.now); lastDecision = null; return null; }
      const oceanY = seaY();
      const d = decide(p, f, oceanY);
      d.oceanY = oceanY;
      lastDecision = d;
      guardFrameSpike(p, d.swimming, f.frameDelta ?? 0);
      if (d.swimming && p.riding) dismount();
      if (!f.descend && (swimCheckY(centreOf(p)) >= oceanY - 0.75 || heldUnder(p)) && !f.loadGrace && d.swimming && tryMoveToShore(p, f, oceanY)) {
        if (swim.forged) restore(p, f.now);
        clearState();
        requestStand(p);
        clearCrouch(p, f.now);
        lastDecision = { ...d, inWater: false, swimming: false, headSubmerged: false, underwater: false };
        return null;
      }
      publishState(d.inWater, d.swimming, d.headSubmerged, d.underwater);
      if (!d.swimming && !d.underwater) {
        if (swim.forged) { restore(p, f.now); requestStand(p); }
        clearCrouch(p, f.now);
        return null;
      }
      swim.forged = true;
      const forge = applyFlags(p, oceanY, d.swimming);
      if (d.swimming) keepSurfaceCameraUnsunk(p, d.underwater, oceanY, f.descend);
      return forge;
    },

    afterMove(f) {
      const p = f.player;
      const none = { swimming: false, headSubmerged: false, underwater: false };
      if (f.onBoat || suppressed) { clearState(); suppress(p, f.now); return none; }
      if (!swim.forged) return none;
      const oceanY = seaY();
      if (!f.descend && onShoreGround(p, oceanY)) {
        clearState();
        restore(p, f.now);
        requestStand(p);
        lastDecision = null;
        return none;
      }
      const centreY = centreOf(p);
      const inWater = swim.recentContact({ now: f.now, oceanY, centreY, descend: f.descend, onShore: false, grounded: !!p.grounded, usableColumnHere: usableAt(p.pos[0], p.pos[2]) });
      const atDepth = swimCheckY(centreY) < oceanY + (swim.forged ? SWIM_EXIT_CLEARANCE : SWIM_ENTER_CLEARANCE);
      const swimming = inWater && (atDepth || f.descend || f.ascend);
      const underwater = inWater && swim.presentationUnderwater(oceanY, f.cameraY, centreY);
      const headSubmerged = inWater && headUnderwater(centreY, oceanY);
      publishState(inWater, swimming, headSubmerged, underwater);
      lastDecision = { inWater, swimming, headSubmerged, underwater, onShore: false, oceanY };
      applyFlags(p, oceanY, swimming);
      p.swimming = swimming;
      if (swimming && f.ascend && !p.levitating) {
        const ceiling = surfaceAscentCeiling(oceanY);
        if (centreOf(p) > ceiling) p.pos[1] = ceiling - p.height / 2;
      }
      keepSurfaceCameraUnsunk(p, underwater, oceanY, f.descend);
      return { swimming, headSubmerged, underwater };
    },

    /** @param {{mode: string, density: number, start: number, end: number, color: number[]}} current */
    fog(current, cameraY, daylight) {
      const d = lastDecision;
      const s = settings();
      const oceanY = seaY();
      const under = !!d && d.underwater;
      fog.fogDensityMin = 0;
      fog.fogDensityMax = clamp(Math.max(underwaterFogDensityMax(s.fogStrength, s.fogDistance), lerp(0, 0.0012, clamp(s.fogStrength, 0, 1))), 0, 0.03);
      const level = under ? worldYToBlockWaterLevel(presentationWaterLineForFog(oceanY, cameraY)) : 10000;
      const out = fog.updateFog(level, cameraY, current);
      if (!under) return null;
      const c = underwaterFogColor(daylight);
      const lum = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
      const g = lerp(lum * 0.9, 0.045, clamp(s.fogStrength, 0, 1) * 0.5);
      return { ...out, color: [g, g, g] };
    },

    /** @param {{camera: number[], centre: number[], swimming: boolean, playing?: boolean}} f */
    fogPresentation(f) {
      if (f.playing === false) return { under: false, oceanY: 0 };
      let oceanY = seaY();
      const local = rawColumnAt(f.camera[0], f.camera[2]);
      const c = local && local.depth > 0.25 ? local : rawColumnAt(f.centre[0], f.centre[2]);
      if (c && c.depth > 0.25 && Math.abs(oceanY - c.oceanY) > 12) oceanY = c.oceanY;
      if (f.camera[1] <= oceanY + 0.25) return { under: true, oceanY };
      if (swim.presentationUnderwater(oceanY, f.camera[1], f.centre[1])) return { under: true, oceanY };
      const headY = f.centre[1] + 0.95;
      if (f.swimming && headY <= oceanY - 0.15) return { under: true, oceanY };
      return { under: insideDeepWater(f.centre[0], headY, f.centre[2], oceanY, -0.25), oceanY };
    },

    insideDeepWater: (x, y, z, oceanY, pad) => insideDeepWater(x, y, z, oceanY, pad),
    hasNearbyColumn: (x, z, minDistance, maxDistance, directions, minimumDepth) => hasNearbyColumn(x, z, minDistance, maxDistance, directions, minimumDepth),

    get decision() { return lastDecision; },
  };

  function insideDeepWater(x, y, z, oceanY, pad) {
    if (y > oceanY + pad) return false;
    const c = rawColumnAt(x, z);
    if (c) return c.depth > 0.25 && y <= c.oceanY + pad && y >= c.renderedSeafloorY - 8;
    return hasNearbyColumn(x, z, 4, 36, 8, 0.25);
  }
  function hasNearbyColumn(x, z, minDistance, maxDistance, directions, minimumDepth) {
    const deep = (px, pz) => { const c = rawColumnAt(px, pz); return !!c && c.depth >= minimumDepth; };
    if (deep(x, z)) return true;
    const n = Math.max(1, directions);
    for (const r of [minDistance, (minDistance + maxDistance) * 0.5, maxDistance]) {
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n;
        if (deep(x + Math.cos(a) * r, z + Math.sin(a) * r)) return true;
      }
    }
    return false;
  }
}
