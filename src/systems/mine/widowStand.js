// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA STOOD IN A CAVERN - the seam between the mine's host
// (src/systems/mine/mineHost.js) and her pieces: her body and lines (widowHost.js), mining her (widowMining.js), her bar
// (src/ui/widowBar.js). The mine host makes one at the first state that carries her (`st.boss`), hands it each state
// and each frame, and asks it first about a swing (it glances off her) and a press at one of her parts. While the
// player stands in the den the page says so to the relay about once a second (`den`), which is how she knows whom to
// wake for and whom to hunt.
import { createWidowHost } from './widowHost.js';
import { createWidowMining } from './widowMining.js';
import { createWidowBar, WIDOW_BAR_TEXT } from '../../ui/widowBar.js';
import { createProfHud } from '../../ui/profHud.js';
import { WIDOW_AUDIO } from '../../audio/widowAudio.js';
import { playWidowSound } from '../../audio/widowSounds.js';
import { WIDOW, WIDOW_PARTS } from '../../net/mine/mineWidowLaw.js';
import { t } from '../../ui/textManager.js';
import { getPref } from '../../ui/uiPrefs.js';

export const WIDOW_KEY = 'mine:widow:';
export const WIDOW_DEN_EVERY_MS = 1000;
// BUNNYFALL (2026-12-09, accessible boss mining): the setting that mines her parts with one timed press (widowMining.js)
export const WIDOW_TIMING_PREF = 'bossTimingPress';
const WIDOW_PRESS_ACTION = 'ActivateCenterObject';
const PART_BOX_M = 0.9;

/** The yaw and pitch (degrees) from `eye` to `at` against the view's: the act's aim, as a vein's (gatherHost.js aimAt). */
function aimAt(/** @type {number[]} */ eye, /** @type {number[]} */ at, /** @type {{ yaw: number, pitch: number }} */ view) {
  const dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2];
  const yaw = (Math.atan2(dx, dz) * 180) / Math.PI, pitch = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  return { yaw: ((view.yaw - yaw + 540) % 360) - 180, pitch: view.pitch - pitch };
}

/**
 * @param {{ renderer: any, ctx: any, layout: any, say: (s: string) => void, send: (k: string, f: any) => boolean,
 *   hurt?: ((share: number, dir: number[], kind: 'charge'|'spit') => void) | null, pickHeld?: (() => boolean) | null,
 *   dollDeps?: any, audio?: any, hud?: any, doc?: any, clock?: () => number }} o
 */
export function createWidowStand({ renderer, ctx, layout, say, send, hurt = null, pickHeld = null, dollDeps = null, audio = WIDOW_AUDIO, hud = undefined, doc = globalThis.document, clock = () => Date.now() }) {
  const bar = doc?.body ? createWidowBar({ doc }) : null;
  const host = createWidowHost({ renderer, ctx, layout, say, hurt: (d, dir, k) => hurt?.(d, dir, k), audio, clock, bar, deps: dollDeps, sound: (k) => { playWidowSound(k); } });
  const actHud = hud !== undefined ? hud : doc?.body ? createProfHud({ doc }) : null;
  // the key's name for the ring's line, read from the bindings on a page (the input modules stay out of node's tests)
  let keyWord = () => '';
  if (doc?.body) void import('../../ui/quickslotTags.js').then((m) => { keyWord = () => m.actionKeyWord(WIDOW_PRESS_ACTION); }, () => null);
  const timing = () => getPref(WIDOW_TIMING_PREF) === true;
  const mining = createWidowMining({ host, send, say, hud: actHud ?? { setMeter() {} }, pickHeld: () => pickHeld?.() === true, timing, keyWord: () => keyWord() });
  let denAt = -Infinity, last = -1;
  /** @type {number[] | null} */ let pointed = null;

  return {
    host,
    /** Each mine state. */
    state(/** @type {any} */ st) { host.state(st?.boss ?? null); },
    /** Her events from each fanned state. */
    heard(/** @type {string[]} */ events) { host.heard(events); },
    /**
     * @param {number[]} feet
     * @param {{ attack?: boolean, eye?: number[], view?: { yaw: number, pitch: number } } | null} [input]
     */
    frame(feet, input = null) {
      const now = clock(), dt = last < 0 ? 0 : Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;
      host.frame(feet, now);
      if (host.inDen(feet) && now - denAt >= WIDOW_DEN_EVERY_MS) { denAt = now; send('den', { x: feet[0], z: feet[2] }); }
      if (!mining.active()) return;
      const at = pointed, eye = input?.eye, view = input?.view;
      mining.frame(dt, { attack: !!input?.attack, aim: at && eye && view ? aimAt(eye, at, view) : null });
    },
    /** A swing (from dungeonContext's miss): true when it met her, and glanced off. */
    glance: (/** @type {number[]} */ eye, /** @type {number[]} */ dir) => (mining.active() ? true : host.glance(eye, dir)),
    /** Her whole parts as activation targets, while she is stuck. */
    targets() {
      const h = PART_BOX_M / 2;
      return host.parts().map((p) => ({ key: `${WIDOW_KEY}${p.id}`, aabb: { min: [p.at[0] - h, p.at[1] - h, p.at[2] - h], max: [p.at[0] + h, p.at[1] + h, p.at[2] + h] }, distance: 6, reach: 4 }));
    },
    name(/** @type {string} */ key) {
      const id = Number(key.slice(WIDOW_KEY.length)), part = WIDOW_PARTS[id];
      if (!part) return null;
      const sub = timing() ? t('mine.widow.partHintTimed', 'Mine it while she is stuck: then one press as the ring meets the notch') : t('mine.widow.partHint', 'Mine it while she is stuck');
      // the hover draws `subs` (player/worldHover.js)
      return { title: WIDOW_BAR_TEXT[/** @type {keyof typeof WIDOW_BAR_TEXT} */ (part.key)](), subs: [sub] };
    },
    /** A press at one of her parts (its key): starts mining it. */
    press(/** @type {string} */ key) {
      const id = Number(key.slice(WIDOW_KEY.length)), p = host.parts().find((q) => q.id === id);
      if (!p) return false;
      pointed = p.at;
      return mining.pressPart(id);
    },
    /** Her top's billboard, for the dungeon's billboard pass. */
    batches: () => host.batches(),
    /** Whether her fight wants the den's wall shut to strays (she is awake). */
    awake: () => { const p = host.pose(); return !!p && p.ph !== 'sleep' && p.ph !== 'dead'; },
    dispose() { mining.cancel(); host.dispose(); actHud?.dispose?.(); },
    reach: WIDOW.bodyR,
  };
}
