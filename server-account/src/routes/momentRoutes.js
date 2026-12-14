// @ts-check
// BUNNYFALL (quest files): shared moments for players (server-account/src/moments.js). Each is also in ROUTES in
// service.js; the staff routes go through staff.js.
import { setMoment, listMoments } from '../moments.js';
import { json, no } from '../routeHelpers.js';
import { staffOf } from '../staffCommands.js';
import { NEXT } from './next.js';

export const MOMENT_ROUTES = Object.freeze(['/v1/moments/set', '/v1/moments/list']);

/** @param {{ request: Request, env: any, nowS: number, origin: any, path: string, ctx: any, body: any, who: any }} r */
export async function momentRoutes({ request, env, nowS, origin, path, ctx, body, who }) {
  if (!MOMENT_ROUTES.includes(path)) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const r = path === '/v1/moments/set' ? await setMoment({ ...ctx, nowS }, who.player, body, { staff: staffOf(who.player, env).staff })
    : await listMoments(ctx);
  return 'error' in r ? no(r.error, r.error === 'moment-undeclared' ? 403 : 400, origin) : json(r, 200, origin);
}
