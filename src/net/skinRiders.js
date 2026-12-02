// @ts-check
// Skinned riders: a rider wearing a custom skin gets the shared 3D horse, and the skin's standing picture is lifted
// so its hips sit on the saddle. The picture itself is drawn by RemotePlayers (peers) or eotbBody (yourself); this
// module steps and draws the horses and answers where each seat is.
import { horseRigFor, HORSE_SEAT } from '../world/horseRig.js';
import { POSE_RIDE } from './wire.js';
import { peerBodyYaw } from './peerClimb.js';
import { stepPeerPace } from './peerPace.js';
import { wrapAngle } from '../world/mat4.js';

export const SKIN_HIP_SHARE = 0.45;
export const SKIN_RIDER_YAW_EASE = 12;
export const SELF_RIDER = 'self';
// A horse not synced this recently is not drawn: the world that synced it may have stopped (offline, teardown).
export const SKIN_RIDER_STALE_MS = 250;

/** The doll's feet origin so its hips, at SKIN_HIP_SHARE of its height, sit on `seat`.
 * @param {number[]} seat @param {number} dollH @param {number} grow @returns {number[]} */
export function skinSeatOrigin(seat, dollH, grow = 1) {
  return [seat[0], seat[1] - SKIN_HIP_SHARE * dollH * grow, seat[2]];
}

export const ridesSkinHorse = (shown) => shown?.rd === POSE_RIDE.Horse && !(shown?.wb | 0);
const horseFeetUnder = (f, yaw) => [f[0] - Math.sin(yaw) * HORSE_SEAT[1], f[1], f[2] - Math.cos(yaw) * HORSE_SEAT[1]];
// The same seed as peerBodies gives a peer's horse, so the horse keeps its gait phase whichever path draws it.
const seedOf = (id) => { let h = 0; for (const c of String(id)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return (h >>> 0) % 65536 || 1; };
const finite3 = (f) => Number.isFinite(f?.[0]) && Number.isFinite(f[1]) && Number.isFinite(f[2]);

const byRenderer = new WeakMap();
/** The world's skinned riders on this renderer: onlineWorld syncs them, the standing-horses pass draws them. */
export function skinRidersFor(renderer) {
  let r = byRenderer.get(renderer);
  if (!r) { r = createSkinRiders({ renderer }); byRenderer.set(renderer, r); }
  return r;
}

/** @param {{ renderer: any, rig?: () => any, now?: () => number }} deps */
export function createSkinRiders({ renderer, rig: rigOf = () => horseRigFor(renderer), now = () => performance.now() }) {
  /** @type {Map<any, { horse: any, rig: any, yaw: number, speed: number, at: number[]|null, seat: number[]|null, frame: number, veil: any }>} */
  const riders = new Map();
  let frameNo = 0, syncedAt = -Infinity;
  function letGo(id, e) { e.rig?.release(e.horse); riders.delete(id); }

  return {
    /** @param {Iterable<any>} peers @param {(shown: any) => number[]} toScene @param {number} dt
     * @param {{ conceal?: (id: any) => any }} [opts] */
    sync(peers, toScene, dt = 0, { conceal = () => null } = {}) {
      frameNo++;
      syncedAt = now();
      const rig = rigOf();
      const list = peers ? [...peers] : [];
      // The horse model is fetched only once someone in a skin actually rides.
      if (rig && !rig.ready() && list.some((p) => ridesSkinHorse(p?.shown))) rig.load?.();
      for (const p of list) {
        const s = p?.shown;
        if (!rig?.ready() || !ridesSkinHorse(s)) continue;
        const f = toScene(s);
        if (!finite3(f)) continue;
        let e = riders.get(p.id);
        if (e && e.rig !== rig) { letGo(p.id, e); e = undefined; }
        if (!e) {
          const horse = rig.horse(seedOf(p.id));
          if (!horse) continue;
          e = { horse, rig, yaw: NaN, speed: 0, at: null, seat: null, frame: 0, veil: null };
          riders.set(p.id, e);
        }
        e.speed = stepPeerPace(e.speed, e.at, f, dt);
        e.at = [f[0], f[1], f[2]];
        const want = peerBodyYaw(s);
        if (Number.isFinite(want)) e.yaw = Number.isFinite(e.yaw) ? e.yaw + wrapAngle(want - e.yaw) * (dt > 0 ? Math.min(1, dt * SKIN_RIDER_YAW_EASE) : 1) : want;
        const yaw = Number.isFinite(e.yaw) ? e.yaw : 0;
        rig.step(e.horse, { feet: horseFeetUnder(f, yaw), yaw, speed: e.speed, dt, look: s.rc | 0, gallops: !s.hs });
        e.seat = rig.seat(e.horse);
        e.veil = conceal(p.id) ?? null;
        e.frame = frameNo;
      }
      for (const [id, e] of riders) if (e.frame !== frameNo) letGo(id, e);
    },
    /** @returns {number[]|null} */
    seatOf(id) {
      const e = riders.get(id);
      return e && e.frame === frameNo ? e.seat : null;
    },
    /** The horse's eased heading, which the rider's picture faces with. @returns {number|null} */
    yawOf(id) {
      const e = riders.get(id);
      return e && e.frame === frameNo && Number.isFinite(e.yaw) ? e.yaw : null;
    },
    /** @param {any} canvas @param {{ proj: any, view: any, eye: number[], up?: number[]|null }} cam */
    draw(canvas, { proj, view, eye, up = null }) {
      let drawn = 0, open = false;
      if (now() - syncedAt > SKIN_RIDER_STALE_MS) return 0;
      try {
        for (const e of riders.values()) {
          if (e.frame !== frameNo || !e.seat) continue;
          if (!open) { renderer?.beginCharacterSpriteBatch?.(); open = true; }
          if (e.rig.draw(e.horse, canvas, { proj, view, eye, up, conceal: e.veil })) drawn++;
        }
      } finally { if (open) renderer?.flushCharacterSpriteBatch?.(); }
      return drawn;
    },
    destroy() { for (const [id, e] of riders) letGo(id, e); },
  };
}

/** Steps your own horse (keyed SELF_RIDER) and returns its seat, or lets it go when `horse` is null.
 * @param {ReturnType<typeof createSkinRiders>} riders
 * @param {{ feet: number[], yaw: number, horse: { look?: number, slow?: boolean }|null, dt: number }} own */
export function ownSkinSeat(riders, { feet, yaw, horse, dt }) {
  if (!horse || !feet) { riders.sync([], () => feet, dt); return null; }
  const shown = { rd: POSE_RIDE.Horse, rc: horse.look | 0, hs: horse.slow ? 1 : 0, yaw };
  riders.sync([{ id: SELF_RIDER, shown }], () => feet, dt);
  return riders.seatOf(SELF_RIDER);
}
