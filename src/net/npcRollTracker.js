// @ts-check
// The saved adoption (`keep`) rides the host's save record, so the next page can claim what the save holds past it.
// The saved sequence is the service's claim sequence (`kseq`), which only a claim that credits a line moves.

import {
  ROLL_FACTIONS, ROLL_CLAIM_MS, ROLL_RETRY_MS, ROLL_RETRY_MAX_MS, rollDeltasOf, rollAdopt, rollMembersKey, rollMembersOf, rollRep, rollKeptOf,
  rollBookCap, rollSeatsOf, ROLL_SEATS_MS, ROLL_BOOK_RANK_MAX, rollPromoteCeiling, rollPaceWait,
  rollMovesOf,
} from './npcChapterLaw.js';
import { setReputation } from '../guilds/factionRep.js';
import { MAX_REPUTATION } from '../guilds/guildFactions.js';
import { bunnyRollMembers } from '../guilds/bunnyMembership.js';
import { setStandingOwed } from '../justice/standingOwed.js';
import { carryInvitationOnly } from '../guilds/guilds.js';

export const ROLL_STOPS = Object.freeze(['chapters-closed', 'lease', 'no-realm-character', 'no-data', 'dead', 'auth', 'no-session', 'body', 'roll-seed', 'roll-claim']);

export function rollRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = rand(new Uint8Array(12));
  let out = '';
  for (const x of b) out += x.toString(16).padStart(2, '0');
  return out;
}

export function rollValuesOf(/** @type {any} */ store) {
  if (!store?.dict?.get) return null;
  /** @type {Record<number, number>} */
  const out = {};
  for (const f of ROLL_FACTIONS) {
    const row = store.dict.get(f);
    if (row) out[f] = rollRep(row.rep);
  }
  return out;
}

export function rollEntityDoors(/** @type {() => any} */ entityOf) {
  return {
    read: () => rollValuesOf(entityOf()?.factionRep),
    write: (/** @type {Record<number, number>} */ values) => {
      const store = entityOf()?.factionRep;
      if (store) for (const [f, rep] of Object.entries(values)) setReputation(store, Number(f), rep);
    },
    members: () => {
      const entity = entityOf();
      carryInvitationOnly(entity?.guildMemberships, rollVampireOf(entity));
      const members = rollMembersOf(entity?.guildMemberships, rollVampireOf(entity));
      return members && [...members, ...bunnyRollMembers()].sort((a, b) => a.f - b.f);
    },
    cap: () => rollBookCap(entityOf()?.guildMemberships),
  };
}

const membersOf = (/** @type {any} */ list) => (Array.isArray(list) ? list.map((m) => (m.d === 1 ? { f: m.f, rank: m.rank, d: 1 } : { f: m.f, rank: m.rank })) : []);
export const rollVampireOf = (/** @type {any} */ entity) => !!(entity?.racialOverride && !entity.racialOverride.ended && entity.racialOverride.racial === 'vampirism');

/** @param {{ io: any, character: () => string | null, lease: () => string | null, read: () => Record<number, number> | null, write: (values: Record<number, number>) => void, members: () => { f: number, rank: number }[] | null, kept?: () => unknown, keep?: (k: { seq: number, factions: Record<number, number> }) => void, now?: () => number, rid?: () => string, onCeiling?: (factions: number[]) => void, onFull?: (factions: number[]) => void, onStop?: (error: string) => void, cap?: () => number[], onCapped?: (factions: number[]) => void, onSeats?: (seats: { f: number, region: number, seat: string }[], before: { f: number, region: number, seat: string }[] | null) => void, onStanding?: (changes: { f: number, delta?: number, paid?: number, now: number, owed: number }[], first: boolean) => void }} o */
export function createRollTracker({
  io, character, lease, read, write, members, kept = () => null, keep = () => {}, now = () => Date.now(), rid = () => rollRid(),
  onCeiling = () => {}, onFull = () => {}, onStop = () => {}, cap = () => [], onCapped = () => {}, onSeats = () => {}, onStanding = () => {},
}) {
  /** @type {Record<number, number> | null} */
  let base = null;
  /** @type {Record<number, number> | null} */
  let values0 = null;
  /** @type {{ rid: string, deltas: Record<number, number>, members: { f: number, rank: number }[] | null } | null} */
  let pending = null;
  /** @type {string | null} */
  let stopped = null;
  let busy = false, nextAt = 0, wait = ROLL_RETRY_MS, lastSentAt = -Infinity;
  let heardAt = -Infinity;
  // A claim sent before a refresh and answered after it answers the older Roll and leaves the refresh asked.
  let askGen = 0, doneGen = 0;
  /** @type {string | null} */
  let heldKey = null;
  /** @type {string | null} */
  let stoppedLease = null;
  /** @type {{ f: number, region: number, seat: string }[] | null} */
  let seats = null;
  /** @type {Record<number, number>} */
  let lastOwed = {};
  let firstSaid = false;
  /** @type {Map<number, number>} */
  let sinces = new Map();

  const fail = (/** @type {string} */ error, /** @type {string | null} */ ls = null) => {
    if (ROLL_STOPS.includes(error)) { stopped = error; stoppedLease = ls; if (error !== 'lease') setStandingOwed(null); onStop(error); return; }
    if (error === 'roll-unseeded') { base = null; pending = null; }
    nextAt = now() + wait;
    wait = Math.min(ROLL_RETRY_MAX_MS, wait * 2);
  };
  const adopt = (/** @type {Record<number, number>} */ from, /** @type {Record<number, number>} */ sent, /** @type {any} */ roll,
    /** @type {Record<number, number> | null} */ paid = null) => {
    const a = rollAdopt(read() ?? from, from, sent, roll.factions);
    write(a.local);
    /** @type {Record<number, number>} */
    const owed = {};
    for (const [k, v] of Object.entries(roll.owed ?? {})) if (Number.isSafeInteger(v) && v > 0) owed[Number(k)] = v;
    const changes = rollMovesOf(base, lastOwed, a.base, owed, paid && typeof paid === 'object' ? paid : null);
    setStandingOwed(owed);
    base = a.base;
    lastOwed = owed;
    keep({ seq: roll.seq, factions: a.base });
    heldKey = rollMembersKey(membersOf(roll.members));
    sinces = new Map((Array.isArray(roll.members) ? roll.members : []).filter((m) => Number.isFinite(m?.since)).map((m) => [m.f, m.since]));
    wait = ROLL_RETRY_MS;
    nextAt = now();
    const held = cap();
    if (held.length) onCapped(held);
    const before = seats;
    seats = rollSeatsOf(roll.seats);
    heardAt = now();
    onSeats(seats, before);
    onStanding(changes, !firstSaid);
    firstSaid = true;
  };

  async function first(/** @type {string} */ id, /** @type {string} */ ls, /** @type {Record<number, number>} */ values) {
    const r = await io.read(id, ls, { factions: values, members: members() });
    if (!r.ok) return fail(r.error, ls);
    const roll = r.data?.roll;
    if (!roll) return fail('roll-seed');
    // Adopt over the seed if this read made the Roll, else the saved adoption at the same sequence, else the start.
    const k = rollKeptOf(kept());
    const from = r.data.seeded ? values : k && k.seq === r.data.from ? k.factions : /** @type {Record<number, number>} */ (values0);
    adopt(from, {}, roll, r.data.paid ?? null);
  }

  const due = (/** @type {Record<number, number>} */ cur) => {
    if (pending) return pending;
    const deltas = rollDeltasOf(cur, /** @type {Record<number, number>} */ (base));
    const list = members();
    const key = rollMembersKey(list);
    const asked = askGen > doneGen;
    if (!asked && !Object.keys(deltas).length && (key === null || key === heldKey) && now() - heardAt < ROLL_SEATS_MS) return null;
    if (!asked && now() - lastSentAt < ROLL_CLAIM_MS) return null;
    pending = { rid: rid(), deltas, members: list };
    return pending;
  };

  async function claim(/** @type {string} */ id, /** @type {string} */ ls, /** @type {Record<number, number>} */ cur) {
    const c = due(cur);
    if (!c) return;
    const from = /** @type {Record<number, number>} */ (base);
    const g = askGen;
    lastSentAt = now();
    const r = await io.claim(id, ls, c.rid, c.deltas, c.members);
    // A failed claim stays pending and is resent with the same id and lines, so the service can answer a repeat.
    if (!r.ok) return fail(r.error, ls);
    pending = null;
    doneGen = Math.max(doneGen, g);
    const owedBefore = lastOwed;
    const paid = r.data.paid && typeof r.data.paid === 'object' ? r.data.paid : null;
    adopt(from, c.deltas, r.data.roll, paid);
    // The next claim compares with the book as sent, not as answered, since the Roll records its own rank values.
    if (c.members) heldKey = rollMembersKey(c.members);
    const credited = r.data.credited ?? {};
    const cut = Object.keys(c.deltas).map(Number).filter((f) => c.deltas[f] > 0 && (credited[f] ?? c.deltas[f]) < c.deltas[f]);
    const grew = (/** @type {number} */ f) => (lastOwed[f] ?? 0) - Math.max(0, (owedBefore[f] ?? 0) - (paid ? Math.max(0, paid[f] ?? 0) : 0));
    const paced = paid ? cut.filter((f) => grew(f) > 0) : cut;
    if (paced.length) onCeiling(paced);
    const lost = paid ? cut.filter((f) => c.deltas[f] - (credited[f] ?? c.deltas[f]) > Math.max(0, grew(f))) : [];
    // Only a standing at the most it holds counts as lost; the slow gain pace (ROLL_GAIN_SLOW) is not a loss.
    const full = lost.filter((f) => (Number(/** @type {any} */ (base)?.[f]) || 0) + (Number(lastOwed[f]) || 0) >= MAX_REPUTATION);
    if (full.length) onFull(full);
  }

  return {
    tick() {
      // A 'lease' refusal ends the asking for that lease alone, since a hidden page gives its lease up.
      if (stopped === 'lease' && lease() && lease() !== stoppedLease) { stopped = null; nextAt = 0; }
      if (stopped || busy || now() < nextAt) return;
      const id = character(), ls = lease();
      if (!id || !ls) return;
      const values = read();
      if (!values) return;
      values0 ??= values;
      busy = true;
      (base ? claim(id, ls, values) : first(id, ls, values))
        .catch(() => fail('server'))
        .finally(() => { busy = false; });
    },
    refresh() {
      if (stopped || !base) return;
      askGen++;
    },
    get held() { return base != null; },
    get stopped() { return stopped; },
    get seats() { return seats ?? []; },
    standing(/** @type {number} */ f) { return base ? { rep: base[f] ?? 0, since: sinces.get(f) ?? null } : null; },
  };
}

/**
 * @param {{ stopped: string | null, standing: (f: number) => { rep: number, since: number | null } | null } | null} tracker
 * @param {number} f
 * @param {number} nowS
 */
export function rollPaceOf(tracker, f, nowS) {
  if (!tracker || tracker.stopped) return null;
  const standing = tracker.standing(f);
  return { book: ROLL_BOOK_RANK_MAX, ceiling: rollPromoteCeiling(standing, nowS), wait: (/** @type {number} */ rank) => rollPaceWait(standing, nowS, rank) };
}
