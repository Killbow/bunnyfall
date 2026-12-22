// @ts-check
// BUNNYFALL: the Duty Finder's law, shared by the client and the account service. A duty is a linear dungeon for up to
// four players, queued for at a Hunters' Lodge. Each run gets its own dungeon room, so groups never meet. Pure: no DOM,
// no network, no clock. Card: tools/codex/cards/duty-finder.md. Balance notes: docs/notes/duty-finder.md.

export const DUTY_PARTY_MAX = 4;
export const DUTY_DAILY_RUNS = 8;          // runs a character may enter each day (UTC), every one with its drops
export const DUTY_DAY_S = 86400;
export const DUTY_QUEUE_S = 30 * 60;       // a ticket nobody matched is dropped after this long
export const DUTY_READY_S = 10 * 60;       // a matched run is offered this long
export const DUTY_RUN_LIFE_S = 3 * 3600;   // a member may enter (or come back to) a run this long after it formed
export const DUTY_SALT = 40;               // the spawned-dungeon salt of a run's map id (world/spawnedDungeons.js)
export const DUTY_RUN_MAX = 499999;        // run numbers are 1..this: the map id's pixel part (spawnedMapId)
export const DUTY_POLL_QUEUED_MS = 5000;   // the client asks for its state this often while queued or offered
export const DUTY_POLL_PARTY_MS = 20000;   // and this often while in a party, so a leader's ticket reaches members
// A boss's health is its file's top health times this share, by how many entered the run (1 to 4 players).
export const DUTY_BOSS_HEALTH_SHARE = Object.freeze([0.4, 0.6, 0.8, 1]);
export const DUTY_LOOT_REACH_M = 40;       // a fighter this near a boss when it falls takes its drops

const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;

/**
 * @typedef {{ slug: string, block: number, adds?: ReadonlyArray<ReadonlyArray<number>> }} DutyBoss
 * @typedef {{ key: string, name: string, type: number, level: number, blocks: number, table: string, bosses: ReadonlyArray<DutyBoss> }} Duty
 */

// `type` is the classic dungeon type the run borrows its blocks and its enemies from (formats/mapsFile.js DUNGEON_TYPES).
// `blocks` interior blocks stand in a row; a boss stands in its block, the last at the end. `adds` lists, for each of
// the boss's phases, [classic enemy id, how many] its runner stands beside it. `table` is the drops' loot table.
/** @type {ReadonlyArray<Duty>} */
export const DUTIES = Object.freeze([
  Object.freeze({
    key: 'barrow', name: 'The Sunken Barrow', type: 0, level: 6, blocks: 5, table: 'T',
    bosses: Object.freeze([
      Object.freeze({ slug: 'duty-grave-warden', block: 1, adds: Object.freeze([Object.freeze([17, 2])]) }),
      Object.freeze({ slug: 'duty-weeping-bride', block: 3, adds: Object.freeze([Object.freeze([18, 2]), Object.freeze([18, 2])]) }),
      Object.freeze({ slug: 'duty-ossric-unburied', block: 4, adds: Object.freeze([Object.freeze([15, 2]), Object.freeze([15, 3])]) }),
    ]),
  }),
  Object.freeze({
    key: 'orcstone', name: 'Orcstone Hold', type: 1, level: 12, blocks: 5, table: 'T',
    bosses: Object.freeze([
      Object.freeze({ slug: 'duty-gutrak-ironjaw', block: 1, adds: Object.freeze([Object.freeze([7, 2])]) }),
      Object.freeze({ slug: 'duty-shaman-vrask', block: 3, adds: Object.freeze([Object.freeze([7, 2]), Object.freeze([12, 1])]) }),
      Object.freeze({ slug: 'duty-warlord-brugash', block: 4, adds: Object.freeze([Object.freeze([12, 2]), Object.freeze([21, 1])]) }),
    ]),
  }),
  Object.freeze({
    key: 'ember', name: 'The Ember Vault', type: 4, level: 18, blocks: 5, table: 'T',
    bosses: Object.freeze([
      Object.freeze({ slug: 'duty-cinder-matron', block: 1, adds: Object.freeze([Object.freeze([35, 1])]) }),
      Object.freeze({ slug: 'duty-ashen-seducer', block: 3, adds: Object.freeze([Object.freeze([26, 1]), Object.freeze([26, 2])]) }),
      Object.freeze({ slug: 'duty-kragh-lord-of-embers', block: 4, adds: Object.freeze([Object.freeze([26, 2]), Object.freeze([27, 2])]) }),
    ]),
  }),
  // The Breach (2026-12-22): behind the hole the Great Cannon's twenty shots opened in the sealed city's outer wall.
  // Entered from the breach itself (systems/breach/) as well as the Hunters' Lodge. The last boss hunts by shadows.
  Object.freeze({
    key: 'breach', name: 'The Breach', type: 11, level: 15, blocks: 5, table: 'T',
    bosses: Object.freeze([
      Object.freeze({ slug: 'breach-wall-warden', block: 1, adds: Object.freeze([Object.freeze([17, 2])]) }),
      Object.freeze({ slug: 'breach-lampless-abbess', block: 3, adds: Object.freeze([Object.freeze([18, 2]), Object.freeze([23, 1])]) }),
      Object.freeze({ slug: 'breach-long-shadow', block: 4, adds: Object.freeze([]) }),
    ]),
  }),
]);

/** @param {unknown} key @returns {Duty|null} */
export const dutyOf = (key) => DUTIES.find((d) => d.key === key) ?? null;
export const dutyKeyOk = (/** @type {unknown} */ key) => typeof key === 'string' && !!dutyOf(key);
/** The day a time falls on (UTC). @param {number} nowS */
export const dutyDay = (nowS) => Math.floor(nowS / DUTY_DAY_S);
/** Runs left today from runs used. @param {number} used */
export const dutyRunsLeft = (used) => Math.max(0, DUTY_DAILY_RUNS - Math.max(0, used | 0));
export const dutyRunOk = (/** @type {unknown} */ n) => Number.isInteger(n) && /** @type {number} */ (n) >= 1 && /** @type {number} */ (n) <= DUTY_RUN_MAX;

/** A run's map pixel: its number spread over the pixel id (py * 1000 + px). @param {number} run */
export const dutyRunPixel = (run) => ({ px: run % 1000, py: Math.floor(run / 1000) });

/** A party's member list as a ticket holds it: 1 to 4 distinct account ids that include the leader, or null.
 *  @param {unknown} list @param {string} leader */
export function dutyMembers(list, leader) {
  if (!Array.isArray(list) || list.length < 1 || list.length > DUTY_PARTY_MAX) return null;
  if (!list.every((m) => typeof m === 'string' && ID_RE.test(m))) return null;
  const out = [...new Set(/** @type {string[]} */ (list))];
  if (out.length !== list.length || !out.includes(leader)) return null;
  return [leader, ...out.filter((m) => m !== leader)];
}

/**
 * The matchmaker: which waiting tickets go together. A ticket that does not want filling goes alone at once; the
 * others are packed oldest first, whole parties only, into groups of exactly four. Returns groups of ticket ids.
 * @param {ReadonlyArray<{ id: string, duty: string, size: number, fill: boolean, at: number }>} tickets
 * @returns {string[][]}
 */
export function dutyMatch(tickets) {
  const out = [];
  const byDuty = new Map();
  for (const t of [...tickets].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    if (!dutyKeyOk(t.duty) || !(t.size >= 1 && t.size <= DUTY_PARTY_MAX)) continue;
    if (!t.fill) { out.push([t.id]); continue; }
    if (!byDuty.has(t.duty)) byDuty.set(t.duty, []);
    byDuty.get(t.duty).push(t);
  }
  for (const list of byDuty.values()) {
    const used = new Set();
    for (let i = 0; i < list.length; i++) {
      if (used.has(i)) continue;
      const group = [i];
      let size = list[i].size;
      for (let j = i + 1; j < list.length && size < DUTY_PARTY_MAX; j++) {
        if (used.has(j) || size + list[j].size > DUTY_PARTY_MAX) continue;
        group.push(j);
        size += list[j].size;
      }
      if (size !== DUTY_PARTY_MAX) continue;
      for (const k of group) used.add(k);
      out.push(group.map((k) => list[k].id));
    }
  }
  return out;
}

/** A boss's health for the players in its run. @param {number} top its file's top health @param {number} players */
export const dutyBossHealth = (top, players) => Math.max(1, Math.round(top * DUTY_BOSS_HEALTH_SHARE[Math.max(1, Math.min(DUTY_PARTY_MAX, players | 0)) - 1]));

/** The block rows of a duty's dungeon: `n` interior blocks west to east, then the border blocks round them.
 *  @param {number} n @returns {Array<[number, number, boolean]>} [x, z, border] */
export function dutyLayoutRows(n) {
  /** @type {Array<[number, number, boolean]>} */
  const rows = [];
  for (let x = 0; x < n; x++) rows.push([x, 0, false]);
  rows.push([-1, 0, true], [n, 0, true]);
  for (let x = 0; x < n; x++) rows.push([x, -1, true], [x, 1, true]);
  return rows;
}
