// Account service routes: BUNNYFALL WRITTEN WORLD - player books, notes left in the world, rumours (../written.js).
import { json, no } from '../routeHelpers.js';
import { NEXT } from './next.js';
import {
  draftOf, draftPage, bindBook, readBook, copyBook, myBooks, staffHideBook, reportWritten,
  notesHere, leaveNote, takeNote, rumoursFor, setRumourOptOut,
} from '../written.js';
import { reportContent } from '../contentReports.js';

const STATUS = {
  'homes-need-account': 403, muted: 403, 'staff-only': 403, 'written-own': 403, 'written-gone': 404, 'note-as-teller': 403,
  'written-rate': 429, 'written-binds': 429, 'note-soon': 429, 'note-cap': 409, 'note-room-full': 409, 'written-full': 409,
};

/** @param {{ request: Request, env: any, nowS: number, origin: string, path: string, ctx: any, body: any, who: any }} a */
export async function writtenRoutes({ request, env, origin, path, ctx, body, who }) {
  if (!path.startsWith('/v1/written/') && !path.startsWith('/v1/notes/') && path !== '/v1/rumours' && path !== '/v1/rumours/optout') return NEXT;
  if (request.method !== 'POST') return no('method', 405, origin);
  const p = who.player, b = body ?? {};
  const act = {
    '/v1/written/draft': () => draftOf(ctx, p),
    '/v1/written/draft/page': () => draftPage(ctx, p, b),
    '/v1/written/bind': () => bindBook(ctx, p, b),
    '/v1/written/read': () => readBook(ctx, p, env, b),
    '/v1/written/copy': () => copyBook(ctx, p, b),
    '/v1/written/mine': () => myBooks(ctx, p),
    '/v1/written/report': () => reportWritten(ctx, p, 'book', b.id),
    '/v1/written/staff/hide': () => staffHideBook(ctx, p, env, b),
    '/v1/notes/here': () => notesHere(ctx, p, env, b),
    '/v1/notes/leave': () => leaveNote(ctx, p, env, b),
    '/v1/notes/take': () => takeNote(ctx, p, env, b, false),
    '/v1/notes/remove': () => takeNote(ctx, p, env, b, true),
    '/v1/notes/report': () => reportWritten(ctx, p, 'note', b.id),
    '/v1/written/content/report': () => reportContent(ctx, p, b),   // RP10: a book, note, POI or adventure
    '/v1/rumours': () => rumoursFor(ctx, p, b),
    '/v1/rumours/optout': () => setRumourOptOut(ctx, p, b),
  }[path];
  if (!act) return no('not-found', 404, origin);
  const r = await act();
  return 'error' in r ? no(r.error, STATUS[r.error] ?? 400, origin) : json(r, 200, origin);
}
