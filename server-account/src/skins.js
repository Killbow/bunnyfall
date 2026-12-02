// @ts-check
// An approved skin may be worn online by its owner, and anyone who meets the wearer reads it by id.
// The pictures live in the saves bucket under `skins/<id>/front|back`.
import { accountKind } from './accounts.js';
import { findAccount } from './sanctions.js';
import { CHAR_ID_RE } from './service.js';
import {
  skinName, skinHeight, skinRules, skinNote, skinPngSize, skinIdOk, SKIN_MAX_PER_ACCOUNT, SKIN_MAX_PENDING, SKIN_PNG_MAX_BYTES,
} from '../../src/net/skinLaw.js';

export const SKIN_ROUTES = Object.freeze(['/v1/skins/upload', '/v1/skins/mine', '/v1/skins/delete', '/v1/skins/wear', '/v1/skins/get', '/v1/skins/looks/get', '/v1/skins/looks/set']);
export const STAFF_SKIN_ROUTES = Object.freeze(['/v1/staff/skins/queue', '/v1/staff/skins/review', '/v1/staff/skins/ban', '/v1/staff/skins/banned']);
const disabledNote = async (/** @type {any} */ db, /** @type {string} */ player) => (await db.prepare('SELECT note FROM skin_ban WHERE player = ?').bind(player).first()) ?? null;

const keyOf = (/** @type {string} */ id, /** @type {'front'|'back'} */ side) => `skins/${id}/${side}`;
const fromB64 = (/** @type {unknown} */ s) => {
  if (typeof s !== 'string' || s.length > Math.ceil(SKIN_PNG_MAX_BYTES * 4 / 3) + 4) return null;
  try { const bin = atob(s); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; } catch { return null; }
};
const toB64 = (/** @type {Uint8Array} */ bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const rowOut = (/** @type {any} */ r) => ({ id: r.id, name: r.name, height: r.height, w: r.w, h: r.h, status: r.status, note: r.note ?? '', createdAt: r.created_at });
async function read(/** @type {any} */ bucket, /** @type {string} */ id, /** @type {'front'|'back'} */ side) {
  const o = await bucket.get(keyOf(id, side));
  if (!o) return null;
  const chunks = []; let n = 0;
  const reader = o.body.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; }
  const b = new Uint8Array(n); let at = 0;
  for (const c of chunks) { b.set(c, at); at += c.length; }
  return b;
}

export async function skinsUpload(/** @type {any} */ ctx, /** @type {any} */ player, /** @type {any} */ body) {
  const { db, nowS, bucket } = ctx;
  if (accountKind(player) !== 'linked') return { error: 'skin-need-account' };
  if (await disabledNote(db, player.id)) return { error: 'skin-disabled' };
  if (!bucket) return { error: 'no-storage' };
  const name = skinName(body?.name), height = skinHeight(body?.height);
  if (!name || height == null) return { error: 'skin-bad' };
  const front = fromB64(body?.front), back = fromB64(body?.back);
  const fs = front && skinPngSize(front), bs = back && skinPngSize(back);
  if (!front || !back || !fs || !bs) return { error: 'skin-png' };
  if (fs.w !== bs.w || fs.h !== bs.h) return { error: 'skin-same-size' };
  const have = await db.prepare("SELECT COUNT(*) AS n, SUM(status = 'pending') AS p FROM skins WHERE player = ?").bind(player.id).first();
  if (Number(have?.n ?? 0) >= SKIN_MAX_PER_ACCOUNT) return { error: 'skin-full' };
  if (Number(have?.p ?? 0) >= SKIN_MAX_PENDING) return { error: 'skin-pending-full' };
  const id = `sk-${[...crypto.getRandomValues(new Uint8Array(6))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
  await bucket.put(keyOf(id, 'front'), front);
  await bucket.put(keyOf(id, 'back'), back);
  await db.prepare('INSERT INTO skins (id, player, name, height, w, h, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, player.id, name, height, fs.w, fs.h, 'pending', nowS).run();
  return { ok: true, skin: { id, name, height, w: fs.w, h: fs.h, status: 'pending', note: '', createdAt: nowS } };
}

export async function skinsMine({ db }, /** @type {any} */ player) {
  const off = await disabledNote(db, player.id);
  if (off) return { skins: [], worn: null, disabled: true, note: off.note };
  const [rows, worn] = await Promise.all([
    db.prepare('SELECT id, name, height, w, h, status, note, created_at FROM skins WHERE player = ? ORDER BY created_at DESC').bind(player.id).all(),
    db.prepare('SELECT skin_id FROM skin_worn WHERE player = ?').bind(player.id).first(),
  ]);
  return { skins: (rows.results ?? []).map(rowOut), worn: worn?.skin_id ?? null };
}

export async function skinsDelete({ db, bucket }, /** @type {any} */ player, /** @type {any} */ body) {
  if (!skinIdOk(body?.id)) return { error: 'skin-gone' };
  const r = await db.prepare('DELETE FROM skins WHERE id = ? AND player = ?').bind(body.id, player.id).run();
  if (!r?.meta?.changes) return { error: 'skin-gone' };
  await db.prepare('DELETE FROM skin_worn WHERE player = ? AND skin_id = ?').bind(player.id, body.id).run();
  try { await bucket?.delete([keyOf(body.id, 'front'), keyOf(body.id, 'back')]); } catch {  }
  return { ok: true };
}

export async function skinsWear({ db }, /** @type {any} */ player, /** @type {any} */ body) {
  if (body?.id != null && await disabledNote(db, player.id)) return { error: 'skin-disabled' };
  if (body?.id == null) { await db.prepare('DELETE FROM skin_worn WHERE player = ?').bind(player.id).run(); return { ok: true, worn: null }; }
  if (!skinIdOk(body.id)) return { error: 'skin-gone' };
  const s = await db.prepare('SELECT status FROM skins WHERE id = ? AND player = ?').bind(body.id, player.id).first();
  if (!s) return { error: 'skin-gone' };
  if (s.status !== 'approved') return { error: 'skin-not-approved' };
  await db.prepare('INSERT INTO skin_worn (player, skin_id) VALUES (?, ?) ON CONFLICT(player) DO UPDATE SET skin_id = excluded.skin_id').bind(player.id, body.id).run();
  return { ok: true, worn: body.id };
}

export async function skinsGet({ db, bucket }, /** @type {any} */ player, /** @type {any} */ body) {
  if (!skinIdOk(body?.id) || !bucket) return { error: 'skin-gone' };
  const s = await db.prepare('SELECT id, player, name, height, w, h, status FROM skins WHERE id = ?').bind(body.id).first();
  if (!s || (s.status !== 'approved' && s.player !== player.id)) return { error: 'skin-gone' };
  if (await disabledNote(db, s.player)) return { error: 'skin-gone' };
  const [front, back] = await Promise.all([read(bucket, s.id, 'front'), read(bucket, s.id, 'back')]);
  if (!front || !back) return { error: 'skin-gone' };
  return { id: s.id, owner: s.player, name: s.name, height: s.height, w: s.w, h: s.h, front: toB64(front), back: toB64(back) };
}

const noLooks = { default: null, rules: {} };
const charOk = (/** @type {any} */ body) => typeof body?.character === 'string' && CHAR_ID_RE.test(body.character);

export async function skinLooksGet({ db }, /** @type {any} */ player, /** @type {any} */ body) {
  if (accountKind(player) !== 'linked') return { error: 'skin-need-account' };
  if (!charOk(body)) return { error: 'skin-bad' };
  if (await disabledNote(db, player.id)) return { ...noLooks };
  const r = await db.prepare('SELECT default_skin, rules FROM skin_looks WHERE player = ? AND char_id = ?').bind(player.id, body.character).first();
  if (!r) return { ...noLooks };
  let rules = {};
  try { rules = skinRules(JSON.parse(r.rules)); } catch {  }
  return { default: skinIdOk(r.default_skin) ? r.default_skin : null, rules };
}

export async function skinLooksSet({ db, nowS }, /** @type {any} */ player, /** @type {any} */ body) {
  if (accountKind(player) !== 'linked') return { error: 'skin-need-account' };
  if (await disabledNote(db, player.id)) return { error: 'skin-disabled' };
  if (!charOk(body)) return { error: 'skin-bad' };
  const def = skinIdOk(body.default) ? body.default : null, rules = skinRules(body.rules);
  const ids = new Set([...(def ? [def] : []), ...Object.values(rules)]);
  if (ids.size) {
    const mine = new Set(((await db.prepare("SELECT id FROM skins WHERE player = ? AND status = 'approved'").bind(player.id).all())?.results ?? []).map((/** @type {any} */ r) => r.id));
    for (const id of ids) if (!mine.has(id)) return { error: 'skin-not-approved' };
  }
  await db.prepare('INSERT INTO skin_looks (player, char_id, default_skin, rules, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(player, char_id) DO UPDATE SET default_skin = excluded.default_skin, rules = excluded.rules, updated_at = excluded.updated_at')
    .bind(player.id, body.character, def, JSON.stringify(rules), nowS).run();
  return { ok: true, default: def, rules };
}

export async function staffSkins(/** @type {any} */ ctx, /** @type {any} */ env, /** @type {string} */ path, /** @type {any} */ body, /** @type {any} */ who, /** @type {Function} */ audit) {
  const { db, nowS } = ctx;
  const bucket = ctx.bucket ?? env?.SAVES ?? null;
  if (path === '/v1/staff/skins/queue') {
    const status = ['pending', 'approved', 'rejected'].includes(body?.status) ? body.status : 'pending';
    const rows = (await db.prepare('SELECT s.id, s.player, s.name, s.height, s.w, s.h, s.status, s.note, s.created_at, p.handle, p.guest_name FROM skins s LEFT JOIN players p ON p.id = s.player WHERE s.status = ? ORDER BY s.created_at LIMIT 20').bind(status).all())?.results ?? [];
    // Every picture is read at once, not one skin after another: a full page is 40 reads.
    const out = await Promise.all(rows.map(async (r) => {
      const [front, back] = bucket ? await Promise.all([read(bucket, r.id, 'front'), read(bucket, r.id, 'back')]) : [null, null];
      return { ...rowOut(r), player: r.player, owner: r.handle ?? r.guest_name ?? r.player, front: front ? toB64(front) : null, back: back ? toB64(back) : null };
    }));
    return { skins: out };
  }
  if (path === '/v1/staff/skins/banned') {
    const rows = (await db.prepare('SELECT b.player, b.note, b.at, p.handle, p.guest_name FROM skin_ban b LEFT JOIN players p ON p.id = b.player ORDER BY b.at DESC LIMIT 100').all())?.results ?? [];
    return { banned: rows.map((r) => ({ player: r.player, owner: r.handle ?? r.guest_name ?? r.player, note: r.note, at: r.at })) };
  }
  if (path === '/v1/staff/skins/ban') {
    const p = await findAccount(db, { name: body?.name ?? body?.target });
    const acct = 'error' in p && p.error === 'no-player' ? await findAccount(db, { target: body?.target ?? body?.name }) : p;
    if ('error' in acct) return acct;
    const note = skinNote(body?.note);
    if (body?.on === false) {
      await db.prepare('DELETE FROM skin_ban WHERE player = ?').bind(acct.id).run();
      await audit('skin-enable', acct.id, null).run();
      return { ok: true, disabled: false };
    }
    await db.batch([
      db.prepare('INSERT INTO skin_ban (player, note, by, at) VALUES (?, ?, ?, ?) ON CONFLICT(player) DO UPDATE SET note = excluded.note, by = excluded.by, at = excluded.at').bind(acct.id, note, who?.player?.id ?? null, nowS),
      db.prepare('DELETE FROM skin_worn WHERE player = ?').bind(acct.id),
      db.prepare('DELETE FROM skin_looks WHERE player = ?').bind(acct.id),
    ]);
    await audit('skin-disable', acct.id, { note }).run();
    return { ok: true, disabled: true };
  }
  if (!skinIdOk(body?.id) || !['approve', 'reject'].includes(body?.verdict)) return { error: 'skin-bad' };
  const note = skinNote(body.note);
  if (body.verdict === 'reject' && !note) return { error: 'staff-note' };
  const s = await db.prepare('SELECT id, player, status FROM skins WHERE id = ?').bind(body.id).first();
  if (!s) return { error: 'skin-gone' };
  const status = body.verdict === 'approve' ? 'approved' : 'rejected';
  await db.prepare('UPDATE skins SET status = ?, note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?').bind(status, note, nowS, who?.player?.id ?? null, s.id).run();
  if (status === 'rejected') await db.prepare('DELETE FROM skin_worn WHERE player = ? AND skin_id = ?').bind(s.player, s.id).run();
  await audit(`skin-${body.verdict}`, s.player, { id: s.id, was: s.status, note }).run();
  return { ok: true, status };
}
