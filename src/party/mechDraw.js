// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE MECH DRAWN WHERE ITS BODY STANDS (docs/archive/superpowers/specs/2026-12-04-
// mech-companion-design.md, "Looks"). A mech fights as an Archer foe whose sprite is never drawn (combatVisuals.js
// foeDraw hides a foe with `mech`); each frame, in every place, the spell pass (magic/hostMagic.js drawFx) calls
// drawMechs, which draws the model of each live foe with `mech` in the place's pool - the maker's own and the mechs of
// peers (their puppets carry `mech` from the foes frame's `cm`). Pictures and meshes are made once per renderer.
import { trs, multiply } from '../world/mat4.js';
import { MINE_ART_ARCHIVE } from '../world/mine/mineArt.js';
import { mechBodyModel, mechLegModel, mechLegs, mechPictures, mechGlows } from '../world/mine/mechModel.js';
import { widowSegMatrix } from '../world/mine/widowModel.js';
import { mechLooks, mechStep } from '../net/mine/mineMech.js';

const RAD2DEG = 180 / Math.PI;

/** @type {() => any[]} */
let _foes = () => [];
/** Where the drawer finds the foes of the place the player stands in. */
export function setMechFoes(/** @type {(() => any[]) | null} */ fn) { _foes = typeof fn === 'function' ? fn : () => []; }

/** @type {WeakMap<object, { bodies: Map<number, any>, leg: any }>} */
const _gpu = new WeakMap();
/** @type {WeakMap<object, { x: number, z: number, t: number, speed: number }>} */
const _gait = new WeakMap();

/** The model matrix of a mech standing at `feet`, facing `yaw` (radians, atan2(dx, dz)), at `scale`. */
export function mechMatrix(/** @type {number[]} */ feet, /** @type {number} */ yaw, /** @type {number} */ scale) {
  return new Float32Array(trs(feet[0], feet[1], feet[2], 0, (Number(yaw) || 0) * RAD2DEG, 0, scale, scale, scale));
}

function gpuOf(/** @type {any} */ r) {
  let g = _gpu.get(r);
  if (g) return g;
  for (const [rec, pic] of Object.entries(mechPictures())) r.uploadTexture?.(MINE_ART_ARCHIVE, Number(rec), pic);
  for (const [rec, pic] of Object.entries(mechGlows())) r.uploadEmissionTexture?.(MINE_ART_ARCHIVE, Number(rec), pic);
  g = { bodies: new Map(), leg: r.createMesh(mechLegModel()) };
  _gpu.set(r, g);
  return g;
}

/** Its walking speed (m/s) from its feet since the last frame drawn. */
function speedOf(/** @type {any} */ f, /** @type {number} */ t) {
  const feet = f.ai.feet, was = _gait.get(f);
  if (!was) { _gait.set(f, { x: feet[0], z: feet[2], t, speed: 0 }); return 0; }
  const dt = t - was.t;
  if (dt > 0) {
    const v = Math.min(8, Math.hypot(feet[0] - was.x, feet[2] - was.z) / dt);
    was.speed = dt > 0.5 ? v : was.speed + (v - was.speed) * Math.min(1, dt * 8);
    was.x = feet[0]; was.z = feet[2]; was.t = t;
  }
  return was.speed;
}

/**
 * Draws every live mech in the current place. True when one was drawn.
 * @param {any} r the renderer @param {number} [t] seconds
 */
export function drawMechs(r, t = performance.now() / 1000) {
  /** @type {any[]} */
  let foes;
  try { foes = _foes() ?? []; } catch { return false; }
  if (!r?.createMesh || !r.drawMesh) return false;
  let drew = false;
  for (const f of foes) {
    const step = mechStep(f?.mech);
    if (!step || f.dead || !f.ai?.feet) continue;
    try {
      const g = gpuOf(r);
      let body = g.bodies.get(step);
      if (!body) g.bodies.set(step, body = r.createMesh(mechBodyModel(step)));
      const m = mechMatrix(f.ai.feet, f.ai.yaw, mechLooks(step).scale);
      r.drawMesh(body, m, null);
      for (const [hip, knee, foot] of mechLegs(t, speedOf(f, t))) {
        r.drawMesh(g.leg, multiply(m, new Float32Array(widowSegMatrix(hip, knee))), null);
        r.drawMesh(g.leg, multiply(m, new Float32Array(widowSegMatrix(knee, foot))), null);
      }
      drew = true;
    } catch (e) { console.warn('[mech] would not draw', /** @type {any} */ (e)?.message ?? e); }
  }
  return drew;
}
