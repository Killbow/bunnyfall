// Account service routes: BUNNYFALL CHALK - words chalked on walls and floors (../chalk.js).
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';
import { chalkHere, chalkWrite, chalkRub, chalkReport } from '../chalk.js';

const STATUS = {
  'homes-need-account': 403, muted: 403, 'written-own': 403, 'chalk-not-yours': 403, 'chalk-gone': 404, 'chalk-soon': 429,
};

/** @param {{ request: Request, env: any, nowS: number, origin: string, path: string, ctx: any, body: any, who: any }} a */
export async function chalkRoutes({ request, env, origin, path, ctx, body, who }) {
  if (!path.startsWith('/v1/chalk/')) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const p = who.player, b = body ?? {};
  const act = {
    '/v1/chalk/here': () => chalkHere(ctx, p, env, b),
    '/v1/chalk/write': () => chalkWrite(ctx, p, b),
    '/v1/chalk/rub': () => chalkRub(ctx, p, env, b),
    '/v1/chalk/report': () => chalkReport(ctx, p, b),
  }[path];
  if (!act) return no('not-found', 404, origin);
  const r = await act();
  return 'error' in r ? no(r.error, STATUS[r.error] ?? 400, origin) : json(r, 200, origin);
}
