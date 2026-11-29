// @ts-check
import { staffDestinationKey } from '../net/staffTeleport.js';
import { createStaffHook, staffHookDoor, staffHide } from '../net/staffHook.js';
import { createStaffMap, noteHidden } from '../net/staffMap.js';
import { keptMaps } from '../net/staffPlaces.js';
import { createStaffFollowBar } from '../ui/staffFollowBar.js';
import { playerEntity } from '../characters/playerEntity.js';
import { RIDE_EYE_HEIGHT, CAPSULE_HEIGHT } from '../player/motor.js';

export const FOLLOW_RETRY_MS = 5000;
export const FOLLOW_RETRY_MAX_MS = 60000;
const KIND_MODE = Object.freeze({ exterior: 'exterior', interior: 'interior', dungeon: 'dungeon', gate: 'dungeon', abyss: 'dungeon' });
// A pose is copied into the camera only while the scene is the kind of place the pose names.
/**
 * @param {any} d
 * @param {string} m
 */
export const followInFrame = (d, m) => !d || KIND_MODE[/** @type {keyof typeof KIND_MODE} */ (d.kind)] === m;

/** @param {{ hook: any, prepare: (d: any) => Promise<any>, mode: () => string, where: () => string, toScene: (p: any) => number[] | null, eyeHeight: (p: any) => number, hidden?: () => boolean, now?: () => number }} deps */
export function createStaffFollowHost({ hook, prepare, mode, where, toScene, eyeHeight, hidden = () => false, now = () => performance.now() }) {
  let entered = /** @type {string|null} */ (null), entering = false, held = false, parked = /** @type {string|null} */ (null);
  let failed = /** @type {string|null} */ (null), retryAt = 0, retryMs = FOLLOW_RETRY_MS;
  let seeing = false;
  return {
    frame() {
      hook.tick();
      if (!hook.locked()) {
        if (held) { held = false; entered = null; parked = where(); }
        if (parked !== null && (hidden() || parked !== where())) parked = null;
        return parked !== null;
      }
      held = true;
      const d = hook.place();
      const key = d ? staffDestinationKey(d) : null;
      if (d && !entering && key !== entered && !(key === failed && now() < retryAt) && !(d.kind === 'exterior' && mode() === 'exterior' && hook.view())) {
        entering = true;
        Promise.resolve().then(() => prepare(d))
          .then(() => { entered = key; failed = null; retryMs = FOLLOW_RETRY_MS; }, (e) => {
            if (failed !== key) { console.warn('[staff] the follow could not enter their place:', e?.message ?? e); retryMs = FOLLOW_RETRY_MS; }
            else retryMs = Math.min(retryMs * 2, FOLLOW_RETRY_MAX_MS);
            failed = key; retryAt = now() + retryMs; entered = null;
          })
          .finally(() => { entering = false; });
      }
      return true;
    },
    /**
     * @param {{ pos: number[], _airVelX?: number, _airVelZ?: number, velY?: number, falling?: boolean, fallStart?: number }} player
     * @param {{ pos: number[], yaw: number, pitch: number }} cam
     */
    eye(player, cam) {
      const v = !entering && hook.locked() && followInFrame(hook.place(), mode()) ? hook.view() : null;
      const q = v ? toScene(v) : null;
      seeing = !!q;
      if (!q) return false;
      player.pos[0] = q[0]; player.pos[1] = q[1]; player.pos[2] = q[2];
      // A followed body is carried, never falling, and registers no flight: the motor's one flight slot is a
      // battle spectator's.
      player._airVelX = 0; player._airVelZ = 0; player.velY = 0; player.falling = false; player.fallStart = q[1];
      cam.pos = [q[0], q[1] + eyeHeight(v), q[2]];
      cam.yaw = v.yaw; cam.pitch = v.pitch;
      return true;
    },
    seeing: () => seeing,
  };
}

// Leave every room before rejoining: the relay refuses a hidden hello on an id a shown socket still holds.
/**
 * @param {{ forget?: () => void } | null | undefined} minter
 * @param {any} main
 * @param {Iterable<any> | null | undefined} links
 */
export function relinkGame(minter, main, links) {
  minter?.forget?.();
  if (main?.room) main.leave();
  for (const link of links ?? []) { const room = link.room; if (room) { link.leave(); link.join(room); } }
}

/** @param {{ main: () => any, prepare: (d: any) => Promise<any>, mode: () => string, pixel: () => { x: number, y: number }, toScene: (p: any) => number[] | null, relink?: () => void, win?: any, Session?: any, entity?: any, maps?: () => any }} deps */
export function staffFollowOnPage({ main, prepare, mode, pixel, toScene, relink = undefined, win = globalThis.window, Session = undefined, entity = playerEntity, maps = keptMaps }) {
  const door = staffHookDoor(win, () => hook, { relink: relink ? () => { relink(); map.relink(); } : relink, mapOf: () => map, placesOf: () => ({ maps: maps(), pixel: pixel() }) });
  const hook = createStaffHook({ main, askToken: door.askToken, ...(Session ? { Session } : {}) });
  const map = createStaffMap({ main, post: door.post, ...(Session ? { Session } : {}) });
  let hiddenNow = false;
  let vanishedNow = false;
  const watch = () => { const m = main(); if (m && typeof m.mintToken === 'function') m.mintToken = noteHidden(m.mintToken, (/** @type {boolean} */ h, /** @type {boolean} */ v) => { hiddenNow = h; vanishedNow = !!v; }); };
  const host = createStaffFollowHost({ hook, prepare, mode, where: () => `${mode()}|${pixel().x},${pixel().y}`, toScene, eyeHeight: (p) => (p.rd ? RIDE_EYE_HEIGHT : CAPSULE_HEIGHT - 0.2), hidden: () => hiddenNow });
  let asking = false;
  const press = (/** @type {boolean} */ on) => {
    if (asking) return;
    asking = true;
    void staffHide(on, win).catch(() => false).then((ok) => { asking = false; if (ok) hiddenNow = on; });
  };
  const bar = createStaffFollowBar({ doc: win?.document, onUnlock: () => hook.unlock(), onHide: press });
  const unseen = () => { if (entity) entity.staffHidden = (hiddenNow || vanishedNow) && !!main(); };
  const barFrame = () => { if (door.panel()) bar.show({ following: hook.locked(), hidden: hiddenNow, asking, seeing: host.seeing() }); else bar.hide(); };
  return {
    hook, map, frame: () => { watch(); map.tick(); const out = host.frame(); barFrame(); unseen(); return out; }, eye: host.eye, locked: () => hook.locked(),
    follow: (/** @type {unknown} */ sub, /** @type {any} */ hint = null) => door.panel() && hook.follow(sub, hint),
    panel: door.panel, peers: hook.peers, main, toScene, mode, tags: door.tags, askTags: door.askTags,
    drawable: () => (hook.locked() ? hook.others() : main()?.drawable?.() ?? []),
    pixel,
    /**
     * @template {{ frame: (dt: number, held?: boolean) => void }} F
     * @param {F} feel
     * @param {any} player
     * @param {any} cam
     * @returns {F}
     */
    indoors: (feel, player, cam) => new Proxy(feel, { get: (f, k, r) => (k === 'frame' ? (/** @type {number} */ dt, /** @type {boolean} */ held) => { host.eye(player, cam); f.frame(dt, held); } : Reflect.get(f, k, r)) }),
  };
}
