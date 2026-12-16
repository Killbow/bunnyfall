// @ts-check
// Commissions paid in gold (RP16, server-account/src/goldCommissions.js). Each route is also in ROUTES in service.js.
import {
  postGoldCommission, fillGoldCommission, withdrawGoldCommission, declineGoldCommission, myGoldCommissions, GOLD_COMMISSION_ROUTES, GOLD_COMMISSION_STATUS,
} from '../goldCommissions.js';
import { REALM_STATUS } from '../routeStatus.js';
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';

/** @param {{ request: Request, env: any, nowS: number, origin: any, path: string, ctx: any, body: any, who: any }} r */
export async function goldCommissionRoutes({ request, env, nowS, origin, path, ctx, body, who }) {
  if (!GOLD_COMMISSION_ROUTES.includes(path)) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const c = { ...ctx, nowS, bucket: env.SAVES }, b = body ?? {};
  const act = {
    '/v1/commission/gold/post': () => postGoldCommission(c, who.player, b),
    '/v1/commission/gold/fill': () => fillGoldCommission(c, who.player, b),
    '/v1/commission/gold/withdraw': () => withdrawGoldCommission(c, who.player, b),
    '/v1/commission/gold/decline': () => declineGoldCommission(c, who.player, b),
    '/v1/commission/gold/mine': () => myGoldCommissions(c, who.player),
  }[path];
  const r = await /** @type {() => Promise<any>} */ (act)();
  if (!('error' in r)) return json(r, 200, origin);
  if (r.error === 'seq') return json({ error: 'seq', seq: r.seq }, 409, origin);
  return no(r.error, GOLD_COMMISSION_STATUS[/** @type {keyof typeof GOLD_COMMISSION_STATUS} */ (r.error)] ?? REALM_STATUS[/** @type {keyof typeof REALM_STATUS} */ (r.error)] ?? 400, origin);
}
