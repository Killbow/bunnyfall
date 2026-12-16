// @ts-check
// BUNNYFALL (RP suite, "Who you are"): a realm character's RP profile, RP status and relationships, kept for other
// players to read (src/net/rpProfileLaw.js is the law, migrations 0241-0243). A profile is asked for by the character's
// id or by the account the relay vouched for plus the name the player shows. Writing words others read takes a linked
// account; the words are masked by the name filter, can be reported, and staff can clear them.
import { accountKind } from './accounts.js';
import { staffRole } from './staff.js';
import { contentOn } from '../../src/mods/contentOff.js';
import {
  rpProfileOf, rpNameOf, rpCharOk, rpAcctOk, rpKindOk, rpNoteText, rpStatusName, rpStatusCode, rpFieldText,
  RP_FIELD_KEYS, RP_SAVE_GAP_S, RP_RELATIONS_MAX, RP_LOOKING_S, RP_LOOKING_MAX, RP_REPORT_WHY_MAX, RP_REPORTS_PER_DAY,
  RP_REPORTS_READ_MAX, RP_STATUSES,
} from '../../src/net/rpProfileLaw.js';

export const RP_STATUS = Object.freeze({
  'rp-off': 403, 'rp-need-account': 403, 'rp-character': 400, 'rp-not-yours': 403, 'rp-none': 404, 'rp-soon': 429,
  'rp-full': 409, 'rp-self': 400, 'rp-kind': 400, 'rp-report-soon': 429, 'rp-report-own': 400, 'staff-only': 403, 'rp-op': 400,
});

const live = 'COALESCE(dead_at, 0) = 0';

/** The caller's own living realm character, or an error. */
async function ownChar(db, player, character) {
  if (!rpCharOk(character)) return { error: 'rp-character' };
  const c = await db.prepare(`SELECT id, name FROM realm_characters WHERE id = ? AND player = ? AND ${live}`).bind(character, player.id).first();
  return c ? { id: String(c.id), name: String(c.name ?? '') } : { error: 'rp-not-yours' };
}

/** The character a reader asks for: by id, or by the vouched account and the name the player shows. */
async function targetOf(db, { character, acct, name }) {
  if (rpCharOk(character)) {
    const c = await db.prepare(`SELECT id, player, name FROM realm_characters WHERE id = ? AND ${live}`).bind(character).first();
    return c ? { id: String(c.id), player: String(c.player), name: String(c.name ?? '') } : null;
  }
  const n = rpNameOf(name);
  if (!rpAcctOk(acct) || !n) return null;
  const p = await db.prepare(`SELECT r.character AS id, r.player, r.name FROM rp_profiles r JOIN realm_characters c ON c.id = r.character
    WHERE r.player = ? AND r.name = ? COLLATE NOCASE AND COALESCE(c.dead_at, 0) = 0 ORDER BY r.updated_at DESC LIMIT 1`).bind(acct, n).first();
  if (p) return { id: String(p.id), player: String(p.player), name: String(p.name ?? '') };
  const c = await db.prepare(`SELECT id, player, name FROM realm_characters WHERE player = ? AND lower(name) = lower(?) AND ${live}
    ORDER BY updated_at DESC LIMIT 1`).bind(acct, n).first();
  return c ? { id: String(c.id), player: String(c.player), name: String(c.name ?? '') } : null;
}

const bodyOf = (/** @type {unknown} */ raw) => {
  let o = null;
  try { o = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { o = null; }
  /** @type {Record<string, string>} */
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of RP_FIELD_KEYS) { const v = rpFieldText(k, o[k]); if (v) out[k] = v; }
  return out;
};

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ character?: unknown, name?: unknown, profile?: unknown }} body */
export async function rpSave({ db, nowS }, player, { character, name, profile } = {}) {
  if (!contentOn('rpProfile')) return { error: 'rp-off' };
  if (accountKind(player) !== 'linked') return { error: 'rp-need-account' };
  const me = await ownChar(db, player, character);
  if ('error' in me) return me;
  const p = rpProfileOf(profile);
  if (!p) return { error: 'rp-character' };
  const n = rpNameOf(name) ?? me.name;
  const had = await db.prepare('SELECT updated_at FROM rp_profiles WHERE character = ?').bind(me.id).first();
  if (had && Number(had.updated_at) > nowS - RP_SAVE_GAP_S) return { error: 'rp-soon' };
  await db.prepare(`INSERT INTO rp_profiles (character, player, name, body, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT(character) DO UPDATE SET player = ?2, name = ?3, body = ?4, updated_at = ?5, cleared_by = NULL`)
    .bind(me.id, player.id, n, JSON.stringify(p), nowS).run();
  return { ok: true, profile: p };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ character?: unknown, name?: unknown, status?: unknown }} body */
export async function rpStatusSet({ db, nowS }, player, { character, name, status } = {}) {
  if (!contentOn('rpProfile')) return { error: 'rp-off' };
  const me = await ownChar(db, player, character);
  if ('error' in me) return me;
  const word = typeof status === 'string' && RP_STATUSES.includes(status) ? status : rpStatusName(rpStatusCode(status));
  const n = rpNameOf(name) ?? me.name;
  await db.prepare(`INSERT INTO rp_profiles (character, player, name, status, status_at) VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT(character) DO UPDATE SET player = ?2, name = ?3, status = ?4, status_at = ?5`)
    .bind(me.id, player.id, n, word, nowS).run();
  return { ok: true, status: word };
}

/** @param {{ db: any }} ctx @param {any} player
 * @param {{ character?: unknown, acct?: unknown, name?: unknown, from?: unknown }} body */
export async function rpRead({ db }, player, { character, acct, name, from } = {}) {
  if (!contentOn('rpProfile')) return { error: 'rp-off' };
  const who = await targetOf(db, { character, acct, name });
  if (!who) return { error: 'rp-none' };
  const mine = who.player === player.id;
  // RP7: a profile is hidden from an account its owner blocked; it reads as no profile, so the block is not told
  if (!mine && await db.prepare('SELECT 1 AS y FROM blocks WHERE player = ?1 AND blocked = ?2').bind(who.player, player.id).first()) return { error: 'rp-none' };
  const row = await db.prepare('SELECT name, body, status, status_at, updated_at, cleared_by FROM rp_profiles WHERE character = ?').bind(who.id).first();
  const rel = await db.prepare(`SELECT r.other, r.kind, r.note, r.public, COALESCE(p.name, c.name) AS name,
    EXISTS (SELECT 1 FROM rp_relations b WHERE b.character = r.other AND b.other = r.character AND b.public = 1) AS mutual
    FROM rp_relations r LEFT JOIN rp_profiles p ON p.character = r.other LEFT JOIN realm_characters c ON c.id = r.other
    WHERE r.character = ?1 ${mine ? '' : 'AND r.public = 1'} ORDER BY r.at LIMIT ?2`).bind(who.id, RP_RELATIONS_MAX).all();
  let yours = null;
  if (!mine && rpCharOk(from)) {
    const y = await db.prepare(`SELECT r.kind, r.note, r.public FROM rp_relations r JOIN realm_characters c ON c.id = r.character AND c.player = ?3
      WHERE r.character = ?1 AND r.other = ?2`).bind(from, who.id, player.id).first();
    if (y) yours = { kind: String(y.kind), note: String(y.note ?? ''), public: Number(y.public) === 1 };
  }
  return {
    ok: true,
    character: who.id,
    name: String(row?.name ?? who.name),
    mine,
    profile: row ? bodyOf(row.body) : {},
    status: row ? rpStatusCode(RP_STATUSES.indexOf(String(row.status ?? ''))) : 0,
    updatedAt: Number(row?.updated_at ?? 0),
    cleared: row?.cleared_by != null,
    relations: (rel?.results ?? []).map((r) => ({
      other: String(r.other), name: String(r.name ?? '?'), kind: rpKindOk(r.kind) ? String(r.kind) : 'other',
      note: String(r.note ?? ''), public: Number(r.public) === 1, mutual: Number(r.mutual) === 1 && Number(r.public) === 1,
    })),
    yours,
  };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player
 * @param {{ character?: unknown, other?: unknown, kind?: unknown, note?: unknown, public?: unknown, drop?: unknown }} body */
export async function rpRelation({ db, nowS }, player, body = {}) {
  if (!contentOn('rpProfile')) return { error: 'rp-off' };
  if (accountKind(player) !== 'linked') return { error: 'rp-need-account' };
  const me = await ownChar(db, player, body.character);
  if ('error' in me) return me;
  if (!rpCharOk(body.other)) return { error: 'rp-character' };
  if (body.other === me.id) return { error: 'rp-self' };
  if (body.drop === true) {
    await db.prepare('DELETE FROM rp_relations WHERE character = ? AND other = ?').bind(me.id, body.other).run();
    return { ok: true, dropped: true };
  }
  if (!rpKindOk(body.kind)) return { error: 'rp-kind' };
  const other = await db.prepare(`SELECT id FROM realm_characters WHERE id = ? AND ${live}`).bind(body.other).first();
  if (!other) return { error: 'rp-none' };
  const n = await db.prepare('SELECT COUNT(*) AS n, SUM(other = ?2) AS had FROM rp_relations WHERE character = ?1').bind(me.id, body.other).first();
  if (!Number(n?.had ?? 0) && Number(n?.n ?? 0) >= RP_RELATIONS_MAX) return { error: 'rp-full' };
  const pub = body.public === false ? 0 : 1;
  await db.prepare(`INSERT INTO rp_relations (character, other, player, kind, note, public, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
    ON CONFLICT(character, other) DO UPDATE SET kind = ?4, note = ?5, public = ?6`)
    .bind(me.id, body.other, player.id, body.kind, rpNoteText(body.note), pub, nowS).run();
  return { ok: true };
}

/** @param {{ db: any, nowS: number }} ctx @param {any} player @param {{ character?: unknown, why?: unknown }} body */
export async function rpReport({ db, nowS }, player, { character, why } = {}) {
  if (!contentOn('rpProfile')) return { error: 'rp-off' };
  if (accountKind(player) !== 'linked') return { error: 'rp-need-account' };
  const who = await targetOf(db, { character });
  if (!who) return { error: 'rp-none' };
  if (who.player === player.id) return { error: 'rp-report-own' };
  const n = await db.prepare('SELECT COUNT(*) AS n FROM rp_reports WHERE reporter = ? AND at > ?').bind(player.id, nowS - 86400).first();
  if (Number(n?.n ?? 0) >= RP_REPORTS_PER_DAY) return { error: 'rp-report-soon' };
  const row = await db.prepare('SELECT name FROM rp_profiles WHERE character = ?').bind(who.id).first();
  const w = typeof why === 'string' ? [...why.replace(/\s+/g, ' ').trim()].slice(0, RP_REPORT_WHY_MAX).join('') : '';
  await db.prepare('INSERT INTO rp_reports (character, name, reporter, why, at) VALUES (?, ?, ?, ?, ?)')
    .bind(who.id, String(row?.name ?? who.name), player.id, w, nowS).run();
  return { ok: true };
}

/** Everyone whose character says Looking for RP, for the Online drawer (the client keeps those online).
 * @param {{ db: any, nowS: number }} ctx */
export async function rpLooking({ db, nowS }, player = null) {
  if (!contentOn('rpProfile')) return { ok: true, l: [] };
  // RP7: nor does it list one whose owner blocked the reader
  const r = await db.prepare(`SELECT player, name FROM rp_profiles p WHERE status = 'lfrp' AND status_at > ?1
    AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.player = p.player AND b.blocked = ?3) ORDER BY status_at DESC LIMIT ?2`)
    .bind(nowS - RP_LOOKING_S, RP_LOOKING_MAX, String(player?.id ?? '')).all();
  return { ok: true, l: (r?.results ?? []).map((x) => ({ a: String(x.player), n: String(x.name ?? '') })) };
}

/** Staff: list open reports, clear a character's words (by id or name), or close a report.
 * @param {{ db: any, nowS: number }} ctx @param {any} player @param {any} env
 * @param {{ op?: unknown, character?: unknown, name?: unknown, id?: unknown }} body */
export async function rpStaff({ db, nowS }, player, env, { op, character, name, id } = {}) {
  if (!staffRole(player, env)) return { error: 'staff-only' };
  if (op === 'list') {
    const r = await db.prepare('SELECT id, character, name, why, at FROM rp_reports WHERE closed = 0 ORDER BY id DESC LIMIT ?').bind(RP_REPORTS_READ_MAX).all();
    return { ok: true, reports: (r?.results ?? []).map((x) => ({ id: Number(x.id), character: String(x.character), name: String(x.name), why: String(x.why ?? ''), at: Number(x.at) })) };
  }
  if (op === 'close') {
    if (!Number.isSafeInteger(id)) return { error: 'rp-op' };
    await db.prepare('UPDATE rp_reports SET closed = 1 WHERE id = ?').bind(id).run();
    return { ok: true };
  }
  if (op !== 'clear') return { error: 'rp-op' };
  let target = rpCharOk(character) ? String(character) : null;
  const n = rpNameOf(name);
  if (!target && n) {
    const p = await db.prepare('SELECT character FROM rp_profiles WHERE name = ? COLLATE NOCASE ORDER BY updated_at DESC LIMIT 1').bind(n).first()
      ?? await db.prepare('SELECT id AS character FROM realm_characters WHERE lower(name) = lower(?) ORDER BY updated_at DESC LIMIT 1').bind(n).first();
    target = p ? String(p.character) : null;
  }
  if (!target) return { error: 'rp-none' };
  const r = await db.prepare(`UPDATE rp_profiles SET body = '{}', status = '', cleared_by = ?2, updated_at = ?3 WHERE character = ?1`).bind(target, player.id, nowS).run();
  await db.prepare(`UPDATE rp_relations SET note = '' WHERE character = ?`).bind(target).run();
  await db.prepare('UPDATE rp_reports SET closed = 1 WHERE character = ?').bind(target).run();
  return { ok: true, cleared: Number(r?.meta?.changes ?? 0) > 0, character: target };
}
