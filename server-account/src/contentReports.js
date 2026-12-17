// @ts-check
// RP10: player reports on books, notes, POIs and adventures, and the moderator's queue and acts over them (law:
// src/net/safety/contentReportLaw.js). Books and notes report through reportWritten, unchanged (its auto-hide stays);
// POIs and adventures are queued only. Moderators read the queue and unpublish, restore or dismiss from the staff panel
// (staff.js routes, each act in staff_audit). An adventure has no stored form yet, so it can be reported, not unpublished.
import { overRate } from './accounts.js';
import { reportWritten } from './written.js';
import { forgetPoiFeed } from './poi.js';
import { maskText } from '../../src/net/nameFilter.js';
import { contentKindOk, contentIdOk, contentActOk, CONTENT_REPORTS_SHOWN } from '../../src/net/safety/contentReportLaw.js';

export const CONTENT_REPORT_ROUTE = '/v1/written/content/report';
export const CONTENT_ROUTES = Object.freeze(['/v1/staff/content', '/v1/staff/content/act']);
const OPS_MAX = 60, OPS_WINDOW_S = 600;
const AUDIT_ACT = Object.freeze({ unpublish: 'content-unpublish', restore: 'content-restore', dismiss: 'content-dismiss' });

/** A player reports a thing. @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ kind?: unknown, id?: unknown }} body */
export async function reportContent(ctx, player, { kind, id } = {}) {
  if (!contentKindOk(kind) || !contentIdOk(kind, id)) return { error: 'written-gone' };
  if (kind === 'book' || kind === 'note') return reportWritten(ctx, player, kind, id);
  const { db, nowS } = ctx;
  if (await overRate(ctx, `written-ops:${player.id}`, OPS_MAX, OPS_WINDOW_S)) return { error: 'written-rate' };
  if (kind === 'poi') {
    const d = await db.prepare('SELECT created_by FROM poi_docs WHERE id = ? AND live_rev IS NOT NULL').bind(id).first();
    if (!d) return { error: 'written-gone' };
    if (d.created_by === player.id) return { error: 'written-own' };
  }
  await db.prepare('INSERT OR IGNORE INTO written_reports (kind, item, reporter, at) VALUES (?, ?, ?, ?)').bind(kind, id, player.id, nowS).run();
  return { ok: true };
}

/** What a reported thing is, for the queue: its title or opening words, its maker and whether it is shown. */
async function faceOf(db, kind, item) {
  if (kind === 'book') {
    const b = await db.prepare('SELECT title, author, player, hidden FROM written_books WHERE id = ?').bind(item).first();
    return b ? { title: maskText(String(b.title)), by: String(b.player), byName: String(b.author ?? ''), shown: !Number(b.hidden) } : null;
  }
  if (kind === 'note') {
    const n = await db.prepare('SELECT text, player, name, hidden, room FROM world_notes WHERE id = ?').bind(item).first();
    return n ? { title: maskText(String(n.text)).slice(0, 80), by: String(n.player), byName: String(n.name ?? ''), shown: !Number(n.hidden), where: String(n.room ?? '') } : null;
  }
  if (kind === 'poi') {
    const d = await db.prepare('SELECT created_by, live_rev FROM poi_docs WHERE id = ?').bind(item).first();
    return d ? { title: String(item), by: String(d.created_by), byName: '', shown: d.live_rev != null } : null;
  }
  return { title: String(item), by: null, byName: '', shown: null };
}

/** The staff panel's routes. @param {any} ctx @param {any} _env @param {string} path @param {any} body @param {any} _who @param {any} audit */
export async function staffContent(ctx, _env, path, body, _who, audit) {
  const { db, nowS } = ctx;
  if (path === '/v1/staff/content') {
    const rows = (await db.prepare(`SELECT kind, item, COUNT(*) AS n, MAX(at) AS last FROM written_reports
      GROUP BY kind, item ORDER BY last DESC LIMIT ?`).bind(CONTENT_REPORTS_SHOWN).all())?.results ?? [];
    const reports = [];
    for (const r of rows) reports.push({ kind: String(r.kind), id: r.kind === 'book' || r.kind === 'note' ? Number(r.item) : String(r.item), reports: Number(r.n), last: Number(r.last), ...(await faceOf(db, String(r.kind), r.kind === 'book' || r.kind === 'note' ? Number(r.item) : String(r.item)) ?? { gone: true }) });
    return { reports };
  }
  const { kind, id, act } = body ?? {};
  if (!contentKindOk(kind) || !contentIdOk(kind, id) || !contentActOk(act)) return { error: 'body' };
  const target = `${kind}:${id}`;
  const clear = db.prepare('DELETE FROM written_reports WHERE kind = ? AND item = ?').bind(kind, id);
  if (act === 'dismiss') { await db.batch([clear, audit('content-dismiss', target)]); return { ok: true, kind, id, act }; }
  const hide = act === 'unpublish' ? 1 : 0;
  if (kind === 'book' || kind === 'note') {
    const table = kind === 'book' ? 'written_books' : 'world_notes';
    const steps = [db.prepare(`UPDATE ${table} SET hidden = ? WHERE id = ?`).bind(hide, id), audit(AUDIT_ACT[act], target)];
    if (kind === 'book' && hide) steps.push(db.prepare('DELETE FROM rumours WHERE src = ?').bind(`book:${id}`));
    if (!hide) steps.push(clear);
    const [r] = await db.batch(steps);
    return r?.meta?.changes ? { ok: true, kind, id, act } : { error: 'not-found' };
  }
  if (kind === 'poi') {
    // An unpublished POI leaves the world at once; putting one back is an approver's new revision (poi.js reviewPoi).
    if (!hide) return { error: 'content-reapprove' };
    const [r] = await db.batch([
      db.prepare('UPDATE poi_docs SET live_rev = NULL, live_at = ?2, live_by = ?3 WHERE id = ?1 AND live_rev IS NOT NULL').bind(id, nowS, _who?.player?.id ?? null),
      db.prepare(`UPDATE poi_assets SET live = EXISTS (SELECT 1 FROM poi_rev_assets ra JOIN poi_docs d ON d.id = ra.poi_id AND d.live_rev = ra.rev WHERE ra.sha = poi_assets.sha)
        WHERE sha IN (SELECT sha FROM poi_rev_assets WHERE poi_id = ?1)`).bind(id),
      db.prepare("UPDATE poi_feed SET v = v + 1, at = ? WHERE k = 'feed'").bind(nowS),
      audit('content-unpublish', target),
    ]);
    forgetPoiFeed();
    return r?.meta?.changes ? { ok: true, kind, id, act } : { error: 'not-found' };
  }
  return { error: 'content-unsupported' };
}
