// @ts-check
// BUNNYFALL RP suite: the storyteller's account routes (server-account/src/storyteller.js). Each is also in ROUTES in
// service.js.
import { storyGrantCmd, listBeacons, openBeacon, closeBeacon } from '../storyteller.js';
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';

export const STORY_ROUTES = Object.freeze(['/v1/staffcmd/storyteller', '/v1/beacons/list', '/v1/beacons/open', '/v1/beacons/close']);

const STATUS = Object.freeze({ 'staff-only': 403, 'story-no-player': 404, 'beacon-none': 404, 'beacon-not-yours': 403, 'beacon-full': 409 });

/** @param {{ request: Request, env: any, origin: any, path: string, ctx: any, body: any, who: any }} r */
export async function storytellerRoutes({ request, env, origin, path, ctx, body, who }) {
  if (!STORY_ROUTES.includes(path)) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const b = body ?? {};
  const r = path === '/v1/staffcmd/storyteller' ? await storyGrantCmd(ctx, who.player, env, b)
    : path === '/v1/beacons/list' ? await listBeacons(ctx, who.player, env)
      : path === '/v1/beacons/open' ? await openBeacon(ctx, who.player, env, b) : await closeBeacon(ctx, who.player, env, b);
  return 'error' in r ? no(r.error, STATUS[/** @type {keyof typeof STATUS} */ (r.error)] ?? 400, origin) : json(r, 200, origin);
}
