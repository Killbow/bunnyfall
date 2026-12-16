// BUNNYFALL (RP suite, "Who you are"): the RP profile's routes (server-account/src/rpProfile.js). Each is also in ROUTES
// (service.js); the save's body may be larger than the default (RP_BODY_BYTES, read in index.js).
import { rpSave, rpStatusSet, rpRead, rpRelation, rpReport, rpLooking, rpStaff, RP_STATUS } from '../rpProfile.js';
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';

export const RP_ROUTES = Object.freeze(['/v1/rp/profile/save', '/v1/rp/profile/read', '/v1/rp/status', '/v1/rp/relation', '/v1/rp/report', '/v1/rp/looking', '/v1/rp/staff']);
export const RP_SAVE_PATH = '/v1/rp/profile/save';

export async function rpRoutes({ request, env, nowS, origin, path, ctx, body, who }) {
  if (!path.startsWith('/v1/rp/')) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const c = { ...ctx, nowS };
  const act = {
    '/v1/rp/profile/save': () => rpSave(c, who.player, body),
    '/v1/rp/profile/read': () => rpRead(c, who.player, body),
    '/v1/rp/status': () => rpStatusSet(c, who.player, body),
    '/v1/rp/relation': () => rpRelation(c, who.player, body),
    '/v1/rp/report': () => rpReport(c, who.player, body),
    '/v1/rp/looking': () => rpLooking(c, who.player),
    '/v1/rp/staff': () => rpStaff(c, who.player, env, body),
  }[path];
  if (!act) return no('not-found', 404, origin);
  const r = await act();
  return 'error' in r ? no(r.error, RP_STATUS[r.error] ?? 400, origin) : json(r, 200, origin);
}
