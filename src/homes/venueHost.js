// @ts-check
// Venues in the game (RP11-RP15): the door rows of a home that is (or may become) a venue, the venue window, the open
// venues list (`/venues` in chat) and the cache of open venues the door rows read. The server half is
// server-account/src/venues.js; the window is src/ui/venueWindow.js. Built by vendorHost.js, which holds the market.
import { t } from '../ui/textManager.js';
import { VENUE_LIST_MAX } from '../net/venueLaw.js';

export const VENUE_VERB = Object.freeze({ manage: 'home-venue', visit: 'home-venue-visit' });
export const isVenueVerb = (/** @type {unknown} */ id) => id === VENUE_VERB.manage || id === VENUE_VERB.visit;
export const VENUE_LIST_GAP_MS = 60_000;
const placeKey = (/** @type {number} */ m, /** @type {number} */ b) => `${m >>> 0}:${b >>> 0}`;

/**
 * The rows a home's door offers. The owner of a private home, or a hall's keepers (its Captain and Officers), may run
 * it as a venue; a visitor sees the venue's row while the open list names it.
 * @param {any} home the home as the town's directory holds it @param {boolean} openHere
 */
export function venueRowsOf(home, openHere) {
  if (!home) return [];
  if (home.hall ? home.keeper === true : home.own) {
    return [{ id: VENUE_VERB.manage, label: home.hall ? t('venue.row.manageHall', 'Run this hall as a venue') : t('venue.row.manage', 'Run this home as a venue') }];
  }
  return openHere ? [{ id: VENUE_VERB.visit, label: t('venue.row.visit', 'The venue: menu and staff') }] : [];
}

/** `/venues` opens the list of open venues. */
export const venueCommandOf = (/** @type {string} */ text) => /^\/venues?$/i.test(String(text ?? '').trim());
/** @type {null | { command: (text: string) => boolean }} */
let active = null;
/** The chat box asks here (onlineSessionWorld.js): true when the line was `/venues`. */
export const venueCommand = (/** @type {string} */ text) => active?.command(text) ?? false;

/**
 * @param {{ api: any, character: () => (string|null), myAccount: () => (string|null), menuRead: (v: any) => Promise<any>,
 *   nameOf: (item: any) => string, gold: (n: number) => string, buy: (v: any, row: any) => Promise<any>,
 *   tip: (o: any) => (Promise<any> | null), townOf: (map: number) => string, waypoint: (o: any) => boolean,
 *   refusal: (e: string) => string, now?: () => number, window?: { open: Function, directory: Function } }} deps
 */
export function createVenueHost(deps) {
  const now = deps.now ?? (() => Date.now());
  let open = new Set(), fetchedAt = -Infinity, asking = null, version = 0;
  const refresh = (force = false) => {
    if (!deps.api?.venueList) return Promise.resolve(null);
    if (asking) return asking;
    if (!force && now() - fetchedAt < VENUE_LIST_GAP_MS) return Promise.resolve(null);
    fetchedAt = now();
    asking = Promise.resolve(deps.api.venueList()).then((/** @type {any} */ r) => {
      if (r?.ok) {
        const next = new Set((r.data?.venues ?? []).slice(0, VENUE_LIST_MAX).map((/** @type {any} */ v) => placeKey(v.mapId, v.buildingKey)));
        if (next.size !== open.size || [...next].some((k) => !open.has(k))) version++;
        open = next;
      }
      return r;
    }).catch(() => null).finally(() => { asking = null; });
    return asking;
  };
  const openAt = (/** @type {number} */ mapId, /** @type {number} */ buildingKey) => { void refresh(); return open.has(placeKey(mapId, buildingKey)); };
  const nowS = () => Math.floor(now() / 1000);
  const tip = async (/** @type {any} */ o) => (await deps.tip(o)) ?? { ok: false, text: t('venue.tip.offline', 'Tips are paid from a character played online.') };
  const winDeps = {
    get: (/** @type {any} */ p) => deps.api.venueGet(p.mapId, p.buildingKey), menuRead: deps.menuRead, nameOf: deps.nameOf, gold: deps.gold, buy: deps.buy, tip,
    myAccount: deps.myAccount, townOf: deps.townOf, refusal: deps.refusal, nowS,
    setSign: (/** @type {any} */ b) => deps.api.venueSet({ ...b, character: deps.character() }),
    open: (/** @type {any} */ p, /** @type {number} */ hours) => deps.api.venueOpen(p.mapId, p.buildingKey, hours).then((/** @type {any} */ r) => { void refresh(true); return r; }),
    staff: (/** @type {any} */ p, /** @type {string} */ to, /** @type {string|null} */ role) => deps.api.venueStaff(p.mapId, p.buildingKey, to, role),
    drop: (/** @type {any} */ p) => deps.api.venueDrop(p.mapId, p.buildingKey).then((/** @type {any} */ r) => { void refresh(true); return r; }),
    list: () => refresh(true).then((r) => r ?? deps.api.venueList()),
    waypoint: (/** @type {any} */ v) => deps.waypoint({ map: v.mapId, buildingKey: v.buildingKey, owner: v.owner, town: deps.townOf(v.mapId) }),
  };
  const win = deps.window ?? null;

  /** A press on a door row: the owner's first press names the venue (a plain tavern under their name). */
  async function press(/** @type {string} */ verb, /** @type {{ mapId: number, buildingKey: number }} */ place, /** @type {(s: string) => void} */ say) {
    if (!win || !deps.api) return;
    if (verb === VENUE_VERB.manage) {
      const r = await deps.api.venueGet(place.mapId, place.buildingKey);
      if (!r?.ok && r?.error === 'no-venue') {
        const made = await winDeps.setSign({ ...place, kind: 'tavern', name: t('venue.defaultName', 'A new tavern') });
        if (!made?.ok) { say(made?.error === 'no-home' ? t('venue.signNotYours', 'Only the home\'s owner, or the Captain of the Company that holds the hall, can put up a venue sign.') : deps.refusal(made?.error ?? 'offline')); return; }
      } else if (!r?.ok) { say(deps.refusal(r?.error ?? 'offline')); return; }
    }
    win.open({ place, deps: winDeps });
  }
  const made = {
    rows: (/** @type {any} */ home, /** @type {number} */ mapId, /** @type {number} */ buildingKey) => venueRowsOf(home, openAt(mapId, buildingKey)),
    press,
    directory: () => win?.directory({ deps: winDeps }),
    command: (/** @type {string} */ text) => { if (!venueCommandOf(text) || !win) return false; win.directory({ deps: winDeps }); return true; },
    refresh,
    /** Changes when the open list does, so a door's cached rows are drawn again. */
    sig: () => version,
  };
  if (deps.api) active = made;
  return made;
}
