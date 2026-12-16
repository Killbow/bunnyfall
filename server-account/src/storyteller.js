// @ts-check
// BUNNYFALL RP suite, storyteller tools on the account service (src/net/storytellerLaw.js is the law): staff granting a
// player the storyteller's tools for some hours (migration 0248, signed into the game's token as `sy` by the mint in
// routes/accountRoutes.js), and scene beacons on the held map (migration 0249). Routes: routes/storytellerRoutes.js and,
// for the staff panel, staff.js.
import { maskText } from '../../src/net/nameFilter.js';
import { displayName } from './accounts.js';
import { glyphsOf } from './titles.js';
import { staffRole } from './staff.js';
import { venueHostClaims } from './venues.js';
import {
  STORY_GLYPHS, storyGrantHoursOk, storyText, beaconHours, beaconPixelOk, BEACON_TEXT_MAX, BEACON_PLACE_MAX, BEACON_ACTIVE_MAX,
} from '../../src/net/storytellerLaw.js';

export const STORY_STAFF_ROUTES = Object.freeze(['/v1/staff/storyteller']);

/** The grant's end when one stands now, else undefined: what the mint signs as `sy`. @param {any} player @param {number} nowS */
export const storyGrantOf = (player, nowS) => (Number.isSafeInteger(player?.storyteller_until) && player.storyteller_until > nowS ? player.storyteller_until : undefined);

/** Whether this account holds the tools now: a /dm role, or a grant that stands. @param {any} player @param {any} env @param {number} nowS */
export function storytellerOf(player, env, nowS) {
  if (glyphsOf(player, env, nowS).some((g) => STORY_GLYPHS.includes(g))) return { on: true, until: null, role: true };
  const until = storyGrantOf(player, nowS);
  return until ? { on: true, until, role: false } : { on: false, until: null, role: false };
}

async function accountNamed(db, raw) {
  const n = String(raw ?? '').trim();
  if (!n || n.length > 40) return null;
  const byHandle = await db.prepare('SELECT id, handle, guest_name FROM players WHERE lower(handle) = lower(?)').bind(n).first();
  if (byHandle) return { id: byHandle.id, name: displayName(byHandle) };
  const byChar = await db.prepare('SELECT player, name FROM realm_characters WHERE lower(name) = lower(?) ORDER BY updated_at DESC LIMIT 1').bind(n).first();
  if (byChar) return { id: byChar.player, name: byChar.name };
  const byId = await db.prepare('SELECT id, handle, guest_name FROM players WHERE id = ?').bind(n).first();
  return byId ? { id: byId.id, name: displayName(byId) } : null;
}

async function grant(db, nowS, by, id, hours) {
  const until = hours > 0 ? nowS + hours * 3600 : 0;
  await db.prepare('UPDATE players SET storyteller_until = ?, storyteller_by = ? WHERE id = ?').bind(until, hours > 0 ? by : null, id).run();
  return until;
}

/** /storyteller <player> <hours> in chat: staff lend the tools (0 hours takes them back). @param {{ db: any, nowS: number }} ctx */
export async function storyGrantCmd({ db, nowS }, player, env, { to, hours } = {}) {
  if (!staffRole(player, env)) return { error: 'staff-only' };
  if (!storyGrantHoursOk(hours)) return { error: 'story-hours' };
  const who = String(to ?? '').toLowerCase() === 'me' ? { id: player.id, name: displayName(player) } : await accountNamed(db, to);
  if (!who) return { error: 'story-no-player' };
  const until = await grant(db, nowS, displayName(player), who.id, /** @type {number} */ (hours));
  return { ok: true, to: who.name, until };
}

/** The staff panel's form: a picked account (`target`) and hours. */
export async function staffStoryteller(ctx, env, path, body, who, audit) {
  const { db, nowS } = ctx;
  if (path !== '/v1/staff/storyteller') return { error: 'not-found' };
  if (typeof body?.target !== 'string' || !storyGrantHoursOk(body.hours)) return { error: 'body' };
  const row = await db.prepare('SELECT id, handle, guest_name, storyteller_until FROM players WHERE id = ?').bind(body.target).first();
  if (!row) return { error: 'no-player' };
  const until = await grant(db, nowS, displayName(who.player), row.id, body.hours);
  await audit('storyteller', row.id, { name: displayName(row), hours: body.hours }).run();
  return { ok: true, name: displayName(row), until };
}

const face = (/** @type {any} */ r, /** @type {string|null} */ me) => ({
  id: Number(r.id), host: maskText(String(r.host_name)), px: Number(r.px), py: Number(r.py), place: maskText(String(r.place ?? '')),
  text: maskText(String(r.text)), startsAt: Number(r.starts_at), endsAt: Number(r.ends_at), mine: !!me && r.player === me,
});

/** Every standing beacon, and whether the asker holds the tools. @param {{ db: any, nowS: number }} ctx */
export async function listBeacons({ db, nowS }, player, env) {
  const rows = await db.prepare('SELECT * FROM scene_beacons WHERE ends_at > ? ORDER BY ends_at LIMIT ?').bind(nowS, BEACON_ACTIVE_MAX).all();
  const st = storytellerOf(player, env, nowS);
  // A venue's owner or host holds the tools inside that venue (D-13), carried to the relay by the token's `vh`.
  const venues = player?.handle ? await venueHostClaims(db, player.id) : [];
  return { ok: true, beacons: (rows?.results ?? []).map((r) => face(r, player?.id ?? null)), teller: { on: st.on, until: st.until, ...(venues.length ? { venues } : {}) } };
}

/** Opens (or moves) the asker's one beacon. @param {{ db: any, nowS: number }} ctx */
export async function openBeacon({ db, nowS }, player, env, { px, py, host, place, text, hours } = {}) {
  const x = storyText(text, BEACON_TEXT_MAX), pl = storyText(place ?? '', BEACON_PLACE_MAX), h = storyText(host, 40) || displayName(player);
  if (!beaconPixelOk(px, py) || !x) return { error: 'bad-beacon' };
  const lasts = beaconHours(hours, storytellerOf(player, env, nowS).on);
  if (!lasts) return { error: 'beacon-hours' };
  const live = await db.prepare('SELECT COUNT(*) AS n FROM scene_beacons WHERE ends_at > ? AND player != ?').bind(nowS, player.id).first();
  if (Number(live?.n ?? 0) >= BEACON_ACTIVE_MAX) return { error: 'beacon-full' };
  const ends = nowS + lasts * 3600;
  const [, put] = await db.batch([
    db.prepare('DELETE FROM scene_beacons WHERE player = ?').bind(player.id),
    db.prepare('INSERT INTO scene_beacons (player, host_name, px, py, place, text, starts_at, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(player.id, h, px, py, pl, x, nowS, ends),
  ]);
  return { ok: true, beacon: face({ id: put?.meta?.last_row_id ?? 0, player: player.id, host_name: h, px, py, place: pl, text: x, starts_at: nowS, ends_at: ends }, player.id) };
}

/** Closes the asker's beacon, or (staff and storytellers) any beacon by id. @param {{ db: any, nowS: number }} ctx */
export async function closeBeacon({ db, nowS }, player, env, { id } = {}) {
  if (id === undefined || id === null) {
    const r = await db.prepare('DELETE FROM scene_beacons WHERE player = ?').bind(player.id).run();
    return r?.meta?.changes ? { ok: true } : { error: 'beacon-none' };
  }
  if (!Number.isSafeInteger(id)) return { error: 'bad-beacon' };
  const row = await db.prepare('SELECT player FROM scene_beacons WHERE id = ? AND ends_at > ?').bind(id, nowS).first();
  if (!row) return { error: 'beacon-none' };
  if (row.player !== player.id && !staffRole(player, env) && !storytellerOf(player, env, nowS).role) return { error: 'beacon-not-yours' };
  await db.prepare('DELETE FROM scene_beacons WHERE id = ?').bind(id).run();
  return { ok: true };
}
