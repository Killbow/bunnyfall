// @ts-check
// BUNNYFALL: Dusk Dungeons on the account service (src/net/dusk/duskLaw.js, migration 0275). Burning a Dusk Amulet in
// a dungeon opens a run for the burner's party: its number is the Dusk Dungeon's room, so the relay needs nothing new.
// The run is what lets a member mine its Duskglass veins (profHarvest.js). An account burns at most DUSK_BURNS_DAY a
// UTC day, whichever of its characters is seated. Card: tools/codex/cards/dusk-dungeons.md.
import { DUSK_BURNS_DAY, DUSK_RUN_LIFE_S, DUSK_RUN_MAX, duskDay, duskRunOk, duskSiteOk, duskMembers, duskBurnsLeft } from '../../src/net/dusk/duskLaw.js';
import { SEAT_WHERE } from './progress.js';

export const DUSK_STATUS = Object.freeze({ 'dusk-site': 400, 'dusk-members': 400, 'dusk-spent': 409, 'dusk-run': 404, 'dusk-not-yours': 403, 'dusk-old': 410 });
const RUN_TRIES = 6;
// A vein may be mined a little after the run's life, so a stroke begun in time still lands.
export const DUSK_HARVEST_GRACE_S = 10 * 60;

const holds = (/** @type {string} */ col) => `instr(${col}, '"' || ?1 || '"') > 0`;
const listOf = (/** @type {unknown} */ s) => { try { const v = JSON.parse(String(s)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const runNumber = () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % DUSK_RUN_MAX);

/** The character a burn is written down for (the seated realm character, else the account); the cap counts the account. @param {any} db @param {string} id */
async function charOf(db, id) {
  const row = await db.prepare(`SELECT id FROM realm_characters WHERE ${SEAT_WHERE}`).bind(id).first();
  return row?.id ? String(row.id) : `a:${id}`;
}
/** The account's burns on a day, by any of its characters (the owner's rule, 2026-12-24). @param {any} db @param {string} id @param {number} day */
async function burnsOn(db, id, day) {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM dusk_runs WHERE burner = ?1 AND day = ?2').bind(id, day).first();
  return Number(row?.n ?? 0) || 0;
}
const runOf = (/** @type {any} */ r) => (r ? { id: Number(r.id), site: Number(r.site), burner: String(r.burner), members: listOf(r.members), at: Number(r.at) } : null);

/**
 * The newest open run the caller belongs to, and the day's burns.
 * @param {{ db: any, nowS: number }} ctx @param {{ id: string }} player
 */
export async function duskState({ db, nowS }, player) {
  const day = duskDay(nowS), used = await burnsOn(db, player.id, day);
  const r = await db.prepare(`SELECT id, site, burner, members, at FROM dusk_runs WHERE at >= ?2 AND ${holds('members')} ORDER BY at DESC LIMIT 1`)
    .bind(player.id, nowS - DUSK_RUN_LIFE_S).first();
  return { day, used, left: duskBurnsLeft(used), max: DUSK_BURNS_DAY, run: runOf(r) };
}

/**
 * Burns an amulet at a dungeon: a new run for the caller and the party members named.
 * @param {{ db: any, nowS: number, pick?: () => number }} ctx @param {{ id: string }} player
 * @param {{ site?: unknown, members?: unknown }} body
 */
export async function duskBurn({ db, nowS, pick = runNumber }, player, { site, members } = {}) {
  if (!duskSiteOk(site)) return { error: 'dusk-site' };
  const list = duskMembers(members ?? [], player.id);
  if (!list) return { error: 'dusk-members' };
  const charId = await charOf(db, player.id), day = duskDay(nowS);
  await db.prepare('DELETE FROM dusk_runs WHERE at < ?1').bind(nowS - 2 * DUSK_RUN_LIFE_S - DUSK_HARVEST_GRACE_S).run();
  for (let k = 0; k < RUN_TRIES; k++) {
    const n = pick();
    const w = await db.prepare(
      `INSERT OR IGNORE INTO dusk_runs (id, site, burner, char_id, members, day, at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM dusk_runs WHERE burner = ?3 AND day = ?6) < ?8`,
    ).bind(n, site, player.id, charId, JSON.stringify(list), day, nowS, DUSK_BURNS_DAY).run();
    if (Number(w?.meta?.changes ?? 0) > 0) {
      const used = await burnsOn(db, player.id, day);
      return { run: { id: n, site: Number(site), burner: player.id, members: list, at: nowS }, used, left: duskBurnsLeft(used) };
    }
    if (await burnsOn(db, player.id, day) >= DUSK_BURNS_DAY) return { error: 'dusk-spent' };
  }
  return { error: 'dusk-run' };
}

/**
 * Whether a run admits the caller now (a member, within its life). The harvest asks it with the grace.
 * @param {any} db @param {unknown} run @param {string} playerId @param {number} nowS @param {number} [graceS]
 */
export async function duskRunAdmits(db, run, playerId, nowS, graceS = 0) {
  if (!duskRunOk(run)) return { error: 'dusk-run' };
  const r = await db.prepare('SELECT id, site, burner, members, at FROM dusk_runs WHERE id = ?1').bind(run).first();
  if (!r) return { error: 'dusk-run' };
  if (!listOf(r.members).includes(playerId)) return { error: 'dusk-not-yours' };
  if (Number(r.at) < nowS - DUSK_RUN_LIFE_S - graceS) return { error: 'dusk-old' };
  return { run: runOf(r) };
}

/** Entering a run: the client asks before it builds the Dusk Dungeon. @param {{ db: any, nowS: number }} ctx @param {{ id: string }} player @param {{ run?: unknown }} body */
export async function duskEnter({ db, nowS }, player, { run } = {}) {
  return duskRunAdmits(db, run, player.id, nowS);
}
