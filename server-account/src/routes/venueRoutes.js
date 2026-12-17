// @ts-check
// Venues (RP11-RP15, server-account/src/venues.js). Each route is also in ROUTES in service.js.
import { setVenue, dropVenue, openVenue, setVenueStaff, listVenues, getVenue, VENUE_ROUTES, VENUE_STATUS } from '../venues.js';
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';

/** @param {{ request: Request, nowS: number, origin: any, path: string, ctx: any, body: any, who: any }} r */
export async function venueRoutes({ request, nowS, origin, path, ctx, body, who }) {
  if (!VENUE_ROUTES.includes(path)) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const c = { ...ctx, nowS }, b = body ?? {};
  const act = {
    '/v1/venue/set': () => setVenue(c, who.player, b),
    '/v1/venue/drop': () => dropVenue(c, who.player, b),
    '/v1/venue/open': () => openVenue(c, who.player, b),
    '/v1/venue/staff': () => setVenueStaff(c, who.player, b),
    '/v1/venue/list': () => listVenues(c, who.player, b),
    '/v1/venue/get': () => getVenue(c, who.player, b),
  }[path];
  const r = await /** @type {() => Promise<any>} */ (act)();
  return 'error' in r ? no(r.error, VENUE_STATUS[/** @type {keyof typeof VENUE_STATUS} */ (r.error)] ?? 400, origin) : json(r, 200, origin);
}
