// @ts-check
import { blightStart, blightExtrasOf, blightGrown, blightPushed, BLIGHT_SECTORS } from '../../src/net/blightLaw.js';
import { troopsOf, ordersOf, patrolSlowPx } from '../../src/net/garrisonLaw.js';

const DAY_S = 86400;
const RAID_KEY_RE = /^\d{1,2}:\d{1,5}:\d{1,7}$/;

const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
/** Each sector's growth held off by the battlemages patrolling the garrisons in it, as orders stand now. */
export async function blightSlows(db) {
  const slow = new Array(BLIGHT_SECTORS).fill(0);
  const { results } = await db.prepare('SELECT sector, troops, orders FROM garrisons WHERE sector IS NOT NULL').all();
  for (const r of results ?? []) {
    const s = Number(r.sector);
    if (Number.isSafeInteger(s) && s >= 0 && s < BLIGHT_SECTORS) slow[s] += patrolSlowPx(troopsOf(parse(r.troops)), ordersOf(parse(r.orders)));
  }
  return slow;
}

async function blightNow(db, nowS) {
  const today = Math.floor(nowS / DAY_S);
  let row = await db.prepare('SELECT day, extras FROM rodney_blight WHERE id = 1').first();
  if (!row) {
    const extras = blightStart();
    await db.prepare('INSERT OR IGNORE INTO rodney_blight (id, day, extras) VALUES (1, ?, ?)').bind(today, JSON.stringify(extras)).run();
    row = await db.prepare('SELECT day, extras FROM rodney_blight WHERE id = 1').first();
  }
  let extras;
  try { extras = blightExtrasOf(JSON.parse(row.extras)); } catch { extras = blightStart(); }
  const day = Number(row.day);
  if (day < today) {
    const grown = blightGrown(extras, today - day, await blightSlows(db));
    // A reader that loses this guarded update to another reader rereads the row the winner already grew.
    const r = await db.prepare('UPDATE rodney_blight SET day = ?1, extras = ?2 WHERE id = 1 AND day = ?3').bind(today, JSON.stringify(grown), day).run();
    if (r?.meta?.changes) return { day: today, extras: grown, text: JSON.stringify(grown) };
    return blightNow(db, nowS);
  }
  return { day, extras, text: String(row.extras) };
}

/** @param {{ db: any, nowS: number }} ctx */
export async function blightRead({ db, nowS }) {
  const { day, extras } = await blightNow(db, nowS);
  return { ok: true, day, extras };
}

/** @param {{ db: any, nowS: number }} ctx */
export async function blightPush({ db, nowS }, player, { raid, sector } = {}) {
  if (!player?.id || typeof raid !== 'string' || !RAID_KEY_RE.test(raid) || !Number.isSafeInteger(sector) || sector < 0 || sector >= BLIGHT_SECTORS) return { error: 'blight-bad' };
  const cleared = await db.prepare('SELECT 1 FROM raid_cleanses WHERE raid = ? AND account = ?').bind(raid, player.id).first();
  if (!cleared) return { error: 'blight-not-cleared' };
  const ins = await db.prepare('INSERT OR IGNORE INTO rodney_blight_pushes (raid, sector, account, at) VALUES (?, ?, ?, ?)').bind(raid, sector, player.id, nowS).run();
  if (!ins?.meta?.changes) return { ok: true, repeat: true };
  for (let tries = 0; tries < 3; tries++) {
    const b = await blightNow(db, nowS);
    const pushed = blightPushed(b.extras, sector);
    const r = await db.prepare('UPDATE rodney_blight SET extras = ?1 WHERE id = 1 AND day = ?2 AND extras = ?3').bind(JSON.stringify(pushed), b.day, b.text).run();
    if (r?.meta?.changes) return { ok: true, pushed: true, day: b.day, extras: pushed };
  }
  return { ok: true, pushed: false };
}

/**
 * @param {any} db
 * @param {number} nowS
 */
export async function blightNudge(db, nowS, sector, px) {
  if (!Number.isSafeInteger(sector) || sector < 0 || sector >= BLIGHT_SECTORS || !(px > 0)) return false;
  for (let tries = 0; tries < 3; tries++) {
    const b = await blightNow(db, nowS);
    const r = await db.prepare('UPDATE rodney_blight SET extras = ?1 WHERE id = 1 AND day = ?2 AND extras = ?3').bind(JSON.stringify(blightPushed(b.extras, sector, px)), b.day, b.text).run();
    if (r?.meta?.changes) return true;
  }
  return false;
}
