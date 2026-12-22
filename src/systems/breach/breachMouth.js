// @ts-check
// BUNNYFALL (2026-12-22, The Breach): the hole the Great Cannon's shots opened in Cromwark's outer wall, standing just
// outside the city's seal on the side that faces Wayrest, where the shots came from. Pressing it opens the Duty Finder
// with The Breach chosen (systems/duty/dutyWiring.js); the run itself is the duty `breach` (net/duty/dutyLaw.js).
// A leaf the Cromwark host carries (world/wild/cromwarkHost.js), as the Last Watch is. Card: tools/codex/cards/duty-finder.md.
import { CROMWARK_CITY, cromwarkSeal, sealOutside } from '../../world/wild/cromwarkBarrier.js';
import { contentOn } from '../../mods/contentOff.js';
import { addPropTextures } from '../../world/city/cityStreetBuild.js';
import { PROP_ART_ARCHIVE, propEmitter } from '../../world/city/propArt.js';
import { trs } from '../../world/mat4.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { t } from '../../ui/textManager.js';
import { onFloatingFrame } from '../../player/collider.js';
import { breachWall, breachFloor, breachFloorLift, BREACH_FLOOR_SAMPLES, MOUTH } from './breachMouthMeshes.js';

export const BREACH_KEY = 'breach:mouth';
/** Wayrest's map pixel, when the map files cannot be read. */
export const WAYREST_PX = Object.freeze({ px: 859, py: 244 });
/** Metres past the seal's push-out ring (sealOutside) the wall's face stands, so its passage stays clear of the seal. */
export const MOUTH_OUT_M = 4;
const SEEN_M = 2500;

/**
 * Where the wall stands, in metres inside Cromwark's map pixel (the seal's own frame), from the seal and the map pixel
 * the shots came from. `yaw` turns the wall's outer face (+z) toward the shots; `out` is that way as a unit vector.
 * @param {{ x: number, z: number, radius: number }} seal @param {{ px: number, py: number }} from
 */
export function breachMouthPlace(seal, from) {
  // Map pixels run east and south; the pixel's metres run east and north.
  const dx = from.px - CROMWARK_CITY.px, dz = -(from.py - CROMWARK_CITY.py), d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d;
  const ring = sealOutside(seal, [seal.x + ux, 0, seal.z + uz]);
  return { x: ring[0] + ux * MOUTH_OUT_M, z: ring[2] + uz * MOUTH_OUT_M, yaw: (Math.atan2(ux, uz) * 180) / Math.PI, out: [ux, uz] };
}

/** Wayrest's map pixel from the map files. @param {any} maps */
function wayrestPixel(maps) {
  try {
    const m = maps?.getLocationByName?.('Wayrest', 'Wayrest')?.mapTableData;
    if (m) return { px: Math.trunc(m.longitude / 128), py: 499 - Math.trunc(m.latitude / 128) };
  } catch { }
  return WAYREST_PX;
}

/** @param {any} deps the Cromwark host's own, and `openDuty(pick)` (the Duty Finder, online only) */
export function createBreachMouth(deps) {
  const { renderer = null, maps = null } = deps;
  /** @type {ReturnType<typeof breachMouthPlace> | null} */
  let place = null;
  let tried = false;
  function placeOf() {
    if (place || tried || !maps?.getLocation) return place;
    tried = true;
    const seal = cromwarkSeal(maps?.getLocation?.(CROMWARK_CITY.region, CROMWARK_CITY.location)?.exterior?.exteriorData);
    place = seal ? breachMouthPlace(seal, wayrestPixel(maps)) : null;
    return place;
  }

  /** @type {any} */ let gpu = null, floorGpu = null, solidTo = null;
  let lift = 0;
  /** @type {{ at: number[], mat: Float32Array, floorMat: Float32Array, box: any } | null} */ let shown = null;
  /** @type {number[] | null} */ let lastTr = null;
  /** @type {number | null} */ let ground = null;
  /** @type {number[]} */ let records = [];
  let picturesAt = 0;
  // The wall's painted pictures go up through the pipeline, as a town's street pieces do (world/staticPictures.js), and
  // again if the texture cache has dropped them.
  function pictures() {
    const now = Date.now();
    if (now < picturesAt || !deps.uploadRecord || !deps.getTexture) return;
    picturesAt = now + 3000;
    const missing = records.filter((rec) => !renderer?.textures?.has?.(`${PROP_ART_ARCHIVE}_${rec}#opaque`));
    if (!missing.length) return;
    Promise.resolve(deps.getTexture(PROP_ART_ARCHIVE)).then((tex) => {
      if (!tex) return;
      for (const rec of missing) deps.uploadRecord(PROP_ART_ARCHIVE, rec, { opaque: true, emitter: propEmitter(PROP_ART_ARCHIVE, rec) });
    }, () => {});
  }

  function frame() {
    shown = null;
    if (deps.mode?.() !== 'exterior') return;
    const p = placeOf(), tr = p && deps.pixelTranslation?.(CROMWARK_CITY.px, CROMWARK_CITY.py);
    if (!p || !tr) return;
    const x = tr[0] + p.x, z = tr[2] + p.z;
    const me = deps.feet?.() ?? deps.cam?.() ?? null;
    if (!me || Math.hypot(me[0] - x, me[2] - z) > SEEN_M) return;
    // The ground at the hole's foot, read again when the world shifts or until the terrain answers.
    if (ground == null || !lastTr || lastTr[0] !== tr[0] || lastTr[1] !== tr[1] || lastTr[2] !== tr[2]) {
      const fx = x + p.out[0] * 1.5, fz = z + p.out[1] * 1.5, y = deps.heightAt?.(fx, fz);
      ground = Number.isFinite(y) ? y - 0.15 : null;
      lastTr = [tr[0], tr[1], tr[2]];
      // The ground can rise inside the passage (toward the city): lift the floor clear of it, or the snow shows through.
      if (ground != null) {
        const m = trs(x, 0, z, 0, p.yaw, 0);
        lift = breachFloorLift(BREACH_FLOOR_SAMPLES.map(([lx, lz]) => (deps.heightAt?.(m[0] * lx + m[8] * lz + m[12], m[2] * lx + m[10] * lz + m[14]) ?? NaN) - /** @type {number} */ (ground)));
        solidTo = null;
      }
    }
    if (ground == null) return;
    if (!gpu && renderer?.createMesh) {
      addPropTextures();
      const m = breachWall(), fl = breachFloor();
      records = [...new Set([...m.subMeshes, ...fl.subMeshes].map((sm) => sm.textureRecord))];
      gpu = renderer.createMesh(m); floorGpu = renderer.createMesh(fl);
    }
    pictures();
    solid(p, tr);
    const at = [x, ground, z], r = MOUTH.holeHalf, front = [x + p.out[0] * MOUTH.halfDepth, z + p.out[1] * MOUTH.halfDepth];
    const box = contentOn('dutyFinder') ? {
      key: BREACH_KEY, aabb: { min: [front[0] - r, ground, front[1] - r], max: [front[0] + r, ground + MOUTH.holeTop, front[1] + r] },
      distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE + 2, noSurface: false,
    } : null;
    shown = { at, mat: trs(x, ground, z, 0, p.yaw, 0), floorMat: trs(x, ground + lift, z, 0, p.yaw, 0), box };
  }

  /** The wall and the passage floor in the collider, once per collider and placement, in Cromwark's pixel frame so a
   *  shift of the world's origin moves them with it. The thrown blocks are left out, so nobody snags on them. */
  function solid(/** @type {any} */ p, /** @type {number[]} */ tr) {
    const col = deps.collider?.();
    if (!col?.addMesh || solidTo === col || ground == null) return;
    solidTo = col;
    const y = ground - tr[1], tr0 = () => deps.pixelTranslation(CROMWARK_CITY.px, CROMWARK_CITY.py);
    const frame = deps.floatingFrame ? onFloatingFrame(deps.floatingFrame(), tr0) : tr0;
    col.removeBucket?.(BREACH_KEY);
    const wall = breachWall({ rubble: false }), fl = breachFloor();
    col.addMesh(BREACH_KEY, wall.positions, wall.indices, trs(p.x, y, p.z, 0, p.yaw, 0), frame);
    col.addMesh(BREACH_KEY, fl.positions, fl.indices, trs(p.x, y + lift, p.z, 0, p.yaw, 0), frame);
  }

  function activate(/** @type {string} */ key, mode = 'grab') {
    if (key !== BREACH_KEY || !shown?.box) return false;
    if (mode === 'steal') { deps.say?.(t('breach.steal', "There's nothing here to take.")); return true; }
    if (mode === 'info') { deps.say?.(t('breach.info', "The Great Cannon's shots broke Cromwark's outer wall here. A dark passage runs in behind it.")); return true; }
    if (!deps.io?.() || !deps.openDuty) { deps.say?.(t('breach.offline', 'You need to be online to go into The Breach. Sign in and play online, then try again.')); return true; }
    if (!deps.openDuty('breach')) deps.say?.(t('breach.closed', "The Breach isn't open right now."));
    return true;
  }

  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('shot')) {
    globalThis.__breachMouth = { place: () => placeOf(), at: () => shown?.at ?? null, lift: () => lift, press: () => activate(BREACH_KEY) };
  }
  const ours = (/** @type {string} */ key) => key === BREACH_KEY;
  return {
    frame,
    draw(r = renderer) {
      if (!shown || !gpu || !r?.drawMesh) return 0;
      r.drawMesh(gpu, shown.mat, null);
      if (floorGpu) r.drawMesh(floorGpu, shown.floorMat, null);
      return floorGpu ? 2 : 1;
    },
    targets: () => (shown?.box ? [shown.box] : []),
    hoverName(/** @type {string} */ key) {
      if (!ours(key) || !shown?.box) return null;
      return { title: t('breach.name', 'The Breach'), subs: [t('breach.sub', 'Dungeon for 1 to 4 players')] };
    },
    activate,
    ours,
  };
}
