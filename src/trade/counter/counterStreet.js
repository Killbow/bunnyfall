// @ts-check
// BUNNYFALL: the Merchant's Counter's customers at a market stall (Phase C). Outdoors there is no room and no door: a
// townsperson comes up the street on the side the counter faces (counterStallArt.js: the front is the stall's local -z,
// turned by its yaw), from 15 to 20 m off at an angle, walks to a spot 1.5 m in front of the counter, faces it while the
// haggle lasts, and on leaving walks back out the way they came and is gone. The looks are the room's
// (counterCustomers.js counterCustomerLook). Every path is kept in the stall's own frame and put in the scene each
// frame from where the stall stands now, so a moved scene origin carries the walkers with it; their feet follow the
// ground. The per-frame work keeps to arrays made once.
import { counterCustomerLook } from './counterCustomers.js';
import { lwSeed } from '../../systems/livingWorld/seed.js';

/** How far in front of the counter a customer stands, in metres. */
export const STREET_STAND_M = 1.5;
/** How far off a customer starts, in metres: from the near to the far end. */
export const STREET_FROM_M = Object.freeze([15, 20]);
/** A customer's walking pace in the street, metres a second. */
export const STREET_WALK_MPS = 1.5;
// The way in leaves the counter's front at this many degrees to either side, so customers come up the street rather
// than straight out of the house across it.
const ANGLE_DEG = Object.freeze([35, 65]);
const DEG = Math.PI / 180;

/**
 * @typedef {{ key: string, res: any, kind: string, phase: 'in' | 'stand' | 'out', t: number, dur: number,
 *   start: number[], from: number[], to: number[], at: number[], feet: number[], yaw: number, moving: boolean, entry: any }} Walker
 */

/**
 * @param {{
 *   sprites: { sync: (list: any[], o?: any) => void, drawBodies?: (...a: any[]) => void, batches: () => any[], clear: () => void },
 *   stall: () => ({ pos: number[] | null, yaw: number } | null),
 *   groundY?: ((x: number, z: number) => (number | null)) | null,
 *   residents?: () => any[],
 * }} deps
 * `stall()` is where the stall stands in the scene now and its yaw, or null when there is none to walk to.
 * `groundY(x, z)` the ground's height there (the world's surface sampler), null where it does not know.
 */
export function createCounterStreet(deps) {
  /** Two walkers at most: the customer at the counter and the one still walking off. @type {(Walker | null)[]} */
  const slots = [null, null];
  /** @type {any[]} */ const list = [];
  /** @type {any[]} */ const none = [];
  const syncOpts = { dt: 0, eye: /** @type {number[] | null} */ (null), ground: true };
  let next = 0, drawnAny = false;

  // The stall's frame this frame: where it stands, its front and its side (filled in place).
  const base = [0, 0, 0], front = [0, 0, 0], side = [0, 0, 0];
  function frame() {
    const s = deps.stall();
    if (!s?.pos) return false;
    base[0] = s.pos[0]; base[1] = s.pos[1]; base[2] = s.pos[2];
    const yaw = Number(s.yaw) || 0;
    front[0] = -Math.sin(yaw); front[2] = -Math.cos(yaw);
    side[0] = Math.cos(yaw); side[2] = -Math.sin(yaw);
    return true;
  }
  /** Puts the walker's stall-frame spot `at` ([along the front, along the side]) in the scene, on the ground. @param {Walker} w */
  function place(w) {
    const x = base[0] + front[0] * w.at[0] + side[0] * w.at[1], z = base[2] + front[2] * w.at[0] + side[2] * w.at[1];
    let y = NaN;
    try { y = Number(deps.groundY?.(x, z)); } catch { y = NaN; }
    w.feet[0] = x; w.feet[1] = Number.isFinite(y) ? y : base[1]; w.feet[2] = z;
  }
  const faceStall = (/** @type {Walker} */ w) => { w.yaw = Math.atan2(base[0] - w.feet[0], base[2] - w.feet[2]); };
  /** Starts a walk from where the walker is (in the stall's frame) to `to`. @param {Walker} w @param {number[]} to */
  function walk(w, to) {
    w.from[0] = w.at[0]; w.from[1] = w.at[1];
    w.to[0] = to[0]; w.to[1] = to[1];
    w.t = 0; w.dur = Math.hypot(to[0] - w.at[0], to[1] - w.at[1]) / STREET_WALK_MPS;
  }
  /** The walker's heading, from its walk's direction in the stall's frame. @param {Walker} w */
  function heading(w) {
    const da = w.to[0] - w.from[0], ds = w.to[1] - w.from[1];
    const dx = front[0] * da + side[0] * ds, dz = front[2] * da + side[2] * ds;
    if (dx || dz) w.yaw = Math.atan2(dx, dz);
  }

  /** @param {Walker} w @param {number} dt @returns {boolean} still in the street */
  function step(w, dt) {
    if (w.phase === 'stand') { w.moving = false; place(w); faceStall(w); return true; }
    w.t = Math.min(w.dur, w.t + Math.max(0, dt || 0));
    const k = w.dur > 0 ? w.t / w.dur : 1;
    w.at[0] = w.from[0] + (w.to[0] - w.from[0]) * k;
    w.at[1] = w.from[1] + (w.to[1] - w.from[1]) * k;
    place(w);
    w.moving = k < 1;
    if (w.moving) { heading(w); return true; }
    if (w.phase === 'out') return false;
    w.phase = 'stand'; faceStall(w);
    return true;
  }

  function clear() {
    slots[0] = null; slots[1] = null; list.length = 0;
    if (drawnAny) { drawnAny = false; deps.sprites.clear(); }
  }

  const api = {
    /** A customer of `kind` walks up the street; `res` is the shift's seed for who they are and where they come from.
     *  The one at the counter, if any, walks off first. @param {string} kind @param {number} [res] */
    arrive(kind, res = 0) {
      if (slots[0]) api.leave(false);
      const seed = lwSeed(res >>> 0, 0x73747274);
      const dist = STREET_FROM_M[0] + ((seed % 1001) / 1000) * (STREET_FROM_M[1] - STREET_FROM_M[0]);
      const angle = (ANGLE_DEG[0] + ((seed >>> 10) % 1001) / 1000 * (ANGLE_DEG[1] - ANGLE_DEG[0])) * DEG * ((seed >>> 20) & 1 ? 1 : -1);
      const start = [STREET_STAND_M + Math.cos(angle) * dist, Math.sin(angle) * dist];
      const w = /** @type {Walker} */ ({ key: `counter:street:${next++ & 1}`, res: counterCustomerLook(res, deps.residents?.() ?? []), kind, phase: 'in', t: 0, dur: 0,
        start, from: [0, 0], to: [0, 0], at: [start[0], start[1]], feet: [0, 0, 0], yaw: 0, moving: true, entry: null });
      w.entry = { key: w.key, res: w.res, feet: w.feet, yaw: 0, moving: true, distM: 0, talk: false };
      walk(w, [STREET_STAND_M, 0]);
      slots[0] = w;
    },
    /** The customer at the counter walks back out the way they came. @param {boolean} [_happy] */
    leave(_happy = false) {
      const w = slots[0];
      if (!w) return;
      slots[0] = null;
      // The way out is the way in: back to where they started, then gone.
      w.phase = 'out';
      walk(w, w.start);
      slots[1] = w;
    },
    /** Moves the walkers on. @param {number} dt */
    update(dt) {
      if (!slots[0] && !slots[1]) return;
      if (!frame()) return;
      for (let i = 0; i < 2; i++) { const w = slots[i]; if (w && !step(w, dt)) slots[i] = null; }
    },
    /** Same as update, under the room's name for it. @param {number} dt */
    frame(dt) { api.update(dt); },
    /** Hands the walkers to the sprites and draws their bodies; same arguments as the indoor drawBodies. */
    draw(/** @type {any} */ canvas, /** @type {any} */ proj, /** @type {any} */ view, /** @type {number[] | null} */ eye, /** @type {number} */ dt) {
      list.length = 0;
      if ((slots[0] || slots[1]) && frame()) {
        for (let i = 1; i >= 0; i--) {
          const w = slots[i];
          if (!w) continue;
          place(w);
          const e = w.entry;
          e.yaw = w.yaw; e.moving = w.moving; e.distM = eye ? Math.hypot(w.feet[0] - eye[0], w.feet[2] - eye[2]) : 0;
          list.push(e);
        }
      }
      syncOpts.dt = dt; syncOpts.eye = eye;
      // Nobody in the street: the sprites are told once, then left alone.
      if (!list.length) { if (drawnAny) { drawnAny = false; deps.sprites.sync(list, syncOpts); } return; }
      drawnAny = true;
      deps.sprites.sync(list, syncOpts);
      deps.sprites.drawBodies?.(canvas, proj, view, eye, dt);
    },
    /** The walkers' billboards, for the world's billboard pass. */
    batches: () => (slots[0] || slots[1] ? deps.sprites.batches() : none),
    /** Whether the customer stands at the counter. */
    standing: () => slots[0]?.phase === 'stand',
    /** Everyone gone at once (the shift closed, the player walked away). */
    clear,
    /** Gone for good: the walkers and their billboards. */
    dispose() { clear(); deps.sprites.clear(); },
  };
  return api;
}
