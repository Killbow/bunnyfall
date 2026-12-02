// @ts-check
// ROYAL WAGON (2026-12-02): the Homing star, a free jump to my parked Royal Wagon's door. The account service stamps
// each use and keeps the cooldown, so the stamp comes first and the move only on a stamp. Every time here is the
// service's unit: whole seconds since the epoch.
import { WAGON_MODE } from '../../travel/horseCartLaw.js';
import { ROYAL_TEXT, homingBringsParty } from '../../net/royalWagon/royalWagonLaw.js';
import { PORTAL_HOLD_TEXT, PORTAL_TEXT } from '../../travel/portalStone.js';
import { doorFor } from '../../world/wagonModels.js';
import { NATIVE_PER_M } from '../../travel/travelDungeons.js';
import { worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { caravanStepOut } from '../../travel/caravanRoomHost.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { t } from '../../ui/textManager.js';

/** @type {Record<string, string>} */
const HOMING_TEXT = { ...ROYAL_TEXT, ...PORTAL_HOLD_TEXT, water: PORTAL_TEXT.water, aboard: PORTAL_TEXT.aboard };
/** The words for a homing refusal key (homingRefusal's, or a follower's hold), or null for none. @param {string | null} why */
export const homingText = (why) => (why ? HOMING_TEXT[why] ?? PORTAL_HOLD_TEXT.busy : null);
const FAILED = () => t('royal.homing.failed', 'The homing star could not be read right now.');

/**
 * Why the Homing star cannot be used now, or null. `readyAt` and `now` are both seconds since the epoch. As a Portal
 * Stone, it is held in the water and aboard a boat or ship (`afloat`, portalAfloat), and while I sit in a wagon.
 * @param {{ hold: string | null, afloat?: string | null, seated?: boolean, inEvent: boolean, park: any, kind: string | null, tier: number, readyAt: number, now: number }} p
 */
export function homingRefusal({ hold, afloat = null, seated = false, inEvent, park, kind, tier, readyAt, now }) {
  if (hold) return hold;
  if (afloat) return afloat;
  if (seated) return 'seated';
  if (inEvent) return 'event';
  if (!park || park.Mode !== WAGON_MODE.Deployed || kind !== 'royal') return 'no-wagon';
  if (!(tier > 0)) return 'no-tier';
  if (readyAt > now) return 'cooldown';
  return null;
}

/**
 * The royal door's step beside a parked wagon (on its right), in native world coordinates, with its map pixel and the yaw that faces
 * the wagon. Worked from the park record, so it holds while the wagon's pixel is not loaded.
 * @param {any} park
 */
export function homingDoor(park) {
  const door = doorFor('royal');
  if (!door || !park || park.Mode !== WAGON_MODE.Deployed || !Number.isFinite(park.WorldX) || !Number.isFinite(park.WorldZ)) return null;
  let hx = Number(park.HeadingX) || 0, hz = Number(park.HeadingZ) || 0;
  const n = Math.hypot(hx, hz);
  if (n > 0) { hx /= n; hz /= n; } else { hx = 0; hz = 1; }
  // The wagon's local +x (its right) lies along (hz, -hx); the step faces out by `door.yaw`, and the landing faces back in.
  const along = (a, b) => [a * hz + b * hx, -a * hx + b * hz];
  const [dx, dz] = along(door.step[0] * NATIVE_PER_M, door.step[2] * NATIVE_PER_M);
  const t = (door.yaw * Math.PI) / 180, [fx, fz] = along(-Math.sin(t), -Math.cos(t));
  const x = park.WorldX + dx, z = park.WorldZ + dz;
  return { x, z, yaw: Math.atan2(fx, fz), pixel: worldCoordToMapPixel(x, z) };
}

/**
 * Where the jump lands once the wagon's pixel is loaded: the door step on the ground (out of any solid), facing the
 * wagon. `localOf` turns native world coordinates into scene x, z; `fallback` is the pixel's own landing.
 * @param {NonNullable<ReturnType<typeof homingDoor>>} door @param {number[]} fallback
 * @param {{ localOf: (x: number, z: number) => number[], collider: any }} scene
 */
export function homingLanding(door, fallback, { localOf, collider }) {
  const [lx, lz] = localOf(door.x, door.z);
  if (!Number.isFinite(lx) || !Number.isFinite(lz) || !Number.isFinite(collider?.heightAt?.(lx, lz))) return { pos: fallback };
  return { pos: caravanStepOut(collider, [lx, -Infinity, lz]), yaw: door.yaw };
}

/** Time left as m:ss under an hour, h:mm from an hour up. @param {number} seconds */
export function homingWait(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}`;
}

/**
 * `party` (tier 4+) asks the party gathered with me to come along: true when a round opened, false when there is no
 * one to ask, or words when it cannot ask now. The round calls `launch` as it sets out, so the stamp is spent then.
 * @typedef {NonNullable<ReturnType<typeof homingDoor>>} HomingDoor
 * @param {{ state: { tiers: () => { homing: number }, homingReadyAt: () => number, adopt: (a: any) => void, refresh: () => Promise<void> },
 *   api: { homing: () => Promise<any> }, hold: () => (string | null), afloat?: () => (string | null), seated?: () => boolean,
 *   inEvent: (door: any) => boolean, park: () => any,
 *   kind: () => (string | null), nowS: () => number, gate?: (pixel: { x: number, y: number }) => boolean,
 *   go: (door: HomingDoor) => Promise<boolean>,
 *   party?: ((door: HomingDoor, round: { launch: () => Promise<{ ok: boolean, text: string | null }>, refuse: () => (string | null) }) => (boolean | string)) | null }} deps
 */
export function createHomingStar({ state, api, hold, afloat = () => null, seated = () => false, inEvent, park, kind, nowS, gate = () => false, go, party = null }) {
  let busy = false;
  const tier = () => state.tiers().homing;
  const left = () => state.homingReadyAt() - nowS();
  const ready = () => tier() > 0 && left() <= 0;

  /** The refusal words for a use now, or null, with the door it would land at. */
  function check() {
    if (busy) return { text: HOMING_TEXT.busy, door: null };
    const p = park(), door = homingDoor(p);
    const no = homingRefusal({ hold: hold(), afloat: afloat(), seated: seated(), inEvent: inEvent(door), park: p, kind: kind(), tier: tier(), readyAt: state.homingReadyAt(), now: nowS() });
    if (no) return { text: HOMING_TEXT[no] ?? FAILED(), door };
    return { text: door ? null : HOMING_TEXT['no-wagon'], door };
  }

  /** @returns {Promise<{ ok: boolean, text: string | null }>} */
  async function use() {
    const { text, door } = check();
    if (text || !door) return { ok: false, text: text ?? HOMING_TEXT['no-wagon'] };
    // The world's own gates (the wild, the veil) speak for themselves, before the stamp is spent.
    if (gate(door.pixel)) return { ok: false, text: null };
    if (party && homingBringsParty(tier())) {
      // As the round sets out and departs, the star's refusals and the world's gates are asked again.
      const asked = party(door, { launch: () => stampAndGo(door), refuse: () => check().text ?? (gate(door.pixel) ? HOMING_TEXT.gated : null) });
      if (typeof asked === 'string') return { ok: false, text: asked };
      if (asked) return { ok: true, text: null };
    }
    return stampAndGo(door);
  }

  /** @param {HomingDoor} door @returns {Promise<{ ok: boolean, text: string | null }>} */
  async function stampAndGo(door) {
    if (busy) return { ok: false, text: HOMING_TEXT.busy };
    busy = true;
    try {
      const r = await api.homing();
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) ?? FAILED() };
      const d = r.data;
      if (d?.ok === false) {
        state.adopt({ readyAt: d.readyAt });
        if (d.why === 'no-tier') void state.refresh();
        return { ok: false, text: HOMING_TEXT[d.why] ?? FAILED() };
      }
      if (d?.ok !== true) return { ok: false, text: FAILED() };
      state.adopt(d);
      // The arrival says its own line; a move refused after the stamp has spent the star.
      if (await go(door)) return { ok: true, text: null };
      return { ok: false, text: t('royal.homing.spent', 'The homing star flared but could not carry you. Its light is spent until it rekindles.') };
    } catch { return { ok: false, text: FAILED() }; } finally { busy = false; }
  }

  return {
    ready,
    use,
    /** For the travel map: null without the tier, else whether it is ready and the wait left. */
    view: () => (tier() > 0 ? { ready: ready(), wait: ready() ? null : homingWait(left()) } : null),
  };
}
