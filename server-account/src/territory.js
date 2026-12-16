// @ts-check
import { seatWeekOf } from '../../src/net/townSeatLaw.js';
import {
  TERRITORY_WEEK_WEIGHTS, TERRITORY_XP_REPORT_MAX, territoryStrength, territoryRadius, inTerritory, WORK_TERRITORY_XP,
  WORK_TERRITORY_DAY_MAX, WORK_TERRITORY_KEEP_DAYS,
} from '../../src/net/territoryLaw.js';
import { charterRadius } from '../../src/net/charterLaw.js';
import { heraldryOfRow } from './halls.js';
import { chartersRead } from './charters.js';

const regionOk = (r) => Number.isSafeInteger(r) && r >= 0 && r <= 61;

/** @param {{ db: any, nowS: number }} ctx */
export async function creditTerritory({ db, nowS }, player, { character, region, xp } = {}) {
  const n = Math.min(TERRITORY_XP_REPORT_MAX, Math.trunc(Number(xp)));
  if (!player?.id || typeof character !== 'string' || !regionOk(region) || !(n > 0)) return { credited: 0 };
  const week = seatWeekOf(nowS * 1000);
  const r = await db.prepare(`INSERT INTO company_territory (week, guild_id, region, xp)
      SELECT ?1, guild_id, ?2, ?3 FROM guild_members WHERE player = ?4 AND char_id = ?5
      ON CONFLICT (week, guild_id, region) DO UPDATE SET xp = xp + excluded.xp`)
    .bind(week, region, n, player.id, character).run();
  return { credited: r?.meta?.changes ? n : 0 };
}

const DAY_S = 86_400;
const workBanked = '(SELECT COALESCE(SUM(xp), 0) FROM company_territory_work WHERE day = ?1 AND player = ?2)';

/**
 * Banks one act of server-decided work toward the member's Company territory in `region`, under the account's daily
 * cap, and credits exactly what was banked. Callers pass only acts the service has just decided, never repeats.
 * @param {{ db: any, nowS: number }} ctx
 */
export async function creditWork({ db, nowS }, player, { character, kind, region } = {}) {
  const xp = Object.hasOwn(WORK_TERRITORY_XP, kind) ? WORK_TERRITORY_XP[kind] : 0;
  if (!player?.id || typeof character !== 'string' || !character || !regionOk(region) || !(xp > 0)) return { credited: 0 };
  const day = Math.floor(nowS / DAY_S), n = crypto.randomUUID();
  const mine = 'day = ?1 AND player = ?2 AND n = ?3';
  const rows = await db.batch([
    db.prepare(`INSERT INTO company_territory_work (day, guild_id, player, xp, last, n)
        SELECT ?1, guild_id, ?2, MIN(?5, ?6 - ${workBanked}), MIN(?5, ?6 - ${workBanked}), ?3 FROM guild_members
        WHERE player = ?2 AND char_id = ?4 AND ${workBanked} < ?6
      ON CONFLICT (day, guild_id, player) DO UPDATE SET xp = xp + excluded.xp, last = excluded.last, n = excluded.n`)
      .bind(day, player.id, n, character, xp, WORK_TERRITORY_DAY_MAX),
    db.prepare(`INSERT INTO company_territory (week, guild_id, region, xp) SELECT ?4, guild_id, ?5, last FROM company_territory_work WHERE ${mine}
      ON CONFLICT (week, guild_id, region) DO UPDATE SET xp = xp + excluded.xp`).bind(day, player.id, n, seatWeekOf(nowS * 1000), region),
    db.prepare('DELETE FROM company_territory_work WHERE player = ?1 AND day < ?2').bind(player.id, day - WORK_TERRITORY_KEEP_DAYS),
    db.prepare(`SELECT last FROM company_territory_work WHERE ${mine}`).bind(day, player.id, n),
  ]);
  return { credited: Number(rows?.[3]?.results?.[0]?.last ?? 0) };
}

/** The account's work banked toward territory today. */
export async function workToday(db, player, nowS) {
  const r = await db.prepare('SELECT COALESCE(SUM(xp), 0) AS n FROM company_territory_work WHERE day = ?1 AND player = ?2').bind(Math.floor(nowS / DAY_S), player).first();
  return { today: Number(r?.n ?? 0), max: WORK_TERRITORY_DAY_MAX };
}

export async function farmInReach(db, gid, mapId, nowS) {
  const now = seatWeekOf(nowS * 1000);
  const [own, mates, rows, reach] = await db.batch([
    db.prepare('SELECT map_id FROM homes WHERE guild_id = ?1').bind(gid),
    db.prepare(`SELECT me.map_id, h.guild_id FROM city_charter_members me JOIN city_charters c ON c.map_id = me.map_id
      LEFT JOIN city_charter_members m ON m.map_id = c.map_id LEFT JOIN homes h ON h.guild_id = m.guild_id AND h.region = c.region
      WHERE me.guild_id = ?1`).bind(gid),
    db.prepare(`SELECT t.guild_id, t.week, t.xp FROM company_territory t JOIN homes h ON h.guild_id = t.guild_id AND h.region = t.region
      WHERE t.week >= ?1 AND t.week <= ?2 AND (t.guild_id = ?3 OR t.guild_id IN (SELECT m.guild_id FROM city_charter_members m
        JOIN city_charter_members me ON me.map_id = m.map_id WHERE me.guild_id = ?3))`).bind(now - TERRITORY_WEEK_WEIGHTS.length + 1, now, gid),
    db.prepare('SELECT * FROM company_farm_reach WHERE map_id = ?1').bind(mapId),
  ]);
  const xp = rows?.results ?? [];
  const strength = (id) => territoryStrength(TERRITORY_WEEK_WEIGHTS.map((_, ago) => xp
    .reduce((n, r) => n + (r.guild_id === id && Number(r.week) === now - ago ? Number(r.xp) || 0 : 0), 0)));
  const hall = own?.results?.[0], ch = mates?.results ?? [], ids = ch.map((r) => r.guild_id).filter(Boolean);
  const f = reach?.results?.[0] ?? { hall_map: hall?.map_id ?? null, cap_map: ch[0]?.map_id ?? null };
  if (f.px != null && f.py != null) {
    const inside = (x, y, r) => x != null && y != null && inTerritory(f.px + 0.5, f.py + 0.5, { x: x + 0.5, y: y + 0.5, r });
    const exact = (!!hall && hall.map_id === f.hall_map && inside(f.hall_px, f.hall_py, territoryRadius(strength(gid))))
      || (ch.length > 0 && ch[0].map_id === f.cap_map && inside(f.cap_px, f.cap_py, charterRadius(ids.map(strength))));
    if (exact || !f.reported) return exact;
  }
  return (!!hall && hall.map_id === f.hall_map) || (ch.length > 0 && ch[0].map_id === f.cap_map);
}

/** @param {{ db: any, nowS: number }} ctx */
export async function territoriesRead({ db, nowS }, player = null) {
  const week = seatWeekOf(nowS * 1000);
  const oldest = week - (TERRITORY_WEEK_WEIGHTS.length - 1);
  const [halls, rows] = await db.batch([
    db.prepare(`SELECT g.id, g.tag, g.name, g.heraldry, h.map_id, h.region FROM guilds g JOIN homes h ON h.guild_id = g.id`),
    db.prepare(`SELECT t.guild_id, t.week, t.xp FROM company_territory t JOIN homes h ON h.guild_id = t.guild_id AND h.region = t.region
      WHERE t.week >= ?1 AND t.week <= ?2`).bind(oldest, week),
  ]);
  /** @type {Map<string, number[]>} */
  const weeks = new Map();
  for (const r of rows?.results ?? []) {
    const ago = week - Number(r.week);
    if (ago < 0 || ago >= TERRITORY_WEEK_WEIGHTS.length) continue;
    const w = weeks.get(r.guild_id) ?? TERRITORY_WEEK_WEIGHTS.map(() => 0);
    w[ago] += Number(r.xp) || 0;
    weeks.set(r.guild_id, w);
  }
  const territories = (halls?.results ?? []).map((h) => {
    const arms = heraldryOfRow(h.heraldry);
    return {
      id: h.id, tag: h.tag, name: h.name, mapId: Number(h.map_id), region: Number(h.region),
      field: arms?.field ?? null, border: arms?.border ?? null,
      strength: territoryStrength(weeks.get(h.id) ?? []),
      weeks: weeks.get(h.id) ?? TERRITORY_WEEK_WEIGHTS.map(() => 0),
    };
  });
  // A failed Charter read returns null, and the client keeps the Charters it last received.
  const charters = await chartersRead({ db, nowS }).catch(() => null);
  return { ok: true, week, territories, charters, ...(player?.id ? { work: await workToday(db, player.id, nowS) } : {}) };
}
