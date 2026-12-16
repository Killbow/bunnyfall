// @ts-check
// Clue documents (RP8, server-account/src/clues.js). Each route is also in ROUTES in service.js.
import { writeClue, readClue, giveClue, castClue, revealClue, myClues, CLUE_ROUTES, CLUE_STATUS } from '../clues.js';
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';

/** @param {{ request: Request, nowS: number, origin: any, path: string, ctx: any, body: any, who: any }} r */
export async function clueRoutes({ request, nowS, origin, path, ctx, body, who }) {
  if (!CLUE_ROUTES.includes(path)) return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const c = { ...ctx, nowS }, b = body ?? {};
  const act = {
    '/v1/clue/write': () => writeClue(c, who.player, b),
    '/v1/clue/read': () => readClue(c, who.player, b),
    '/v1/clue/give': () => giveClue(c, who.player, b),
    '/v1/clue/cast': () => castClue(c, who.player, b),
    '/v1/clue/reveal': () => revealClue(c, who.player, b),
    '/v1/clue/mine': () => myClues(c, who.player),
  }[path];
  const r = await /** @type {() => Promise<any>} */ (act)();
  return 'error' in r ? no(r.error, CLUE_STATUS[/** @type {keyof typeof CLUE_STATUS} */ (r.error)] ?? 400, origin) : json(r, 200, origin);
}
