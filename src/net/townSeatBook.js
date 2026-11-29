// @ts-check
import { SEAT_REPORT_EVERY_S, SEAT_WATCH_CLAIM_MAX, seatReportOf, seatKeyOk, EDICTS, siegeWindowText, seatWeekOf, seasonOf, guildWords } from './townSeatLaw.js';
import { accountRefusalText } from './accountClient.js';
import { readWatchReceipt } from './watchReceipt.js';
import { mintMarksRid } from './marksBook.js';
import { tideAt } from './tideLaw.js';
import { fortWork, towersText } from './fortLaw.js';
import { jittered } from './backoff.js';

export const SEAT_LIST_CACHE_MS = 5 * 60_000;
export const SEAT_REPORTED_KEY = 'seat1.reported';
export const SEAT_REPORTED_MAX = 200;
const SHUT = Object.freeze(['seats-closed', 'no-session', 'auth']);
export const SEAT_STANDINGS_CACHE_MS = 30_000;
export const SEAT_RECORDS_CACHE_MS = 5 * 60_000;
export const SEAT_WATCH_KEY = 'seat1.watch';
export const SEAT_WATCH_HELD_MAX = 60;
export const SEAT_WATCH_CLAIM_EVERY_MS = 10 * 60_000;
export const SEAT_WATCH_RETRY_MS = 30_000;
export const SEAT_RED_SEEN_KEY = 'crown2.redSeen';
export const SEAT_RED_SEEN_MAX = 100;
export const SEAT_RED_READ_MS = 15 * 60_000;
export const SEAT_TURN_READ_SPREAD_MS = 120_000;
export const SEAT_LIST_RETRY_MS = 60_000;
export const SEAT_TOWERS_KEY = 'seat2b.towers';
export const SEAT_TOWERS_SAID_MAX = 100;
export const SEAT_TOWERS_EVERY_MS = 10 * 60_000;
// A run-out session (auth, no-session) is not settled: signing in again mends it, so its receipts are held.
const WATCH_SETTLED = Object.freeze(['bad-watch', 'seats-need-account', 'seats-closed', 'progress-seat', 'trade-held']);
// Every clear moves the standings generation, so a read begun before an act is not cached after it.
class StandingsCache extends Map {
  gen = 0;
  clear() { this.gen++; super.clear(); }
}

// The /seat command is not guarded here; the service checks whether this player may use it.
export const SEAT_USAGE = 'Usage: /seat strike <seat key>, with the map id a developer sees on the seat.';
export function parseSeatCommand(text) {
  const m = /^\/seat(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [op, key, ...more] = (m[1] ?? '').trim().split(/\s+/).filter(Boolean);
  const k = Number(key);
  if (String(op ?? '').toLowerCase() !== 'strike' || !/^\d+$/.test(key ?? '') || !seatKeyOk(k) || more.length) return { error: SEAT_USAGE };
  return { op: 'strike', key: k };
}
// The /siege void command is not guarded here; the service checks whether this player may use it.
export const SIEGE_USAGE = 'Usage: /siege void <seat key>, with the map id of the seat whose battle this week was won by an exploit.';
export function parseSiegeCommand(text) {
  const m = /^\/siege(?:\s+([\s\S]*))?$/i.exec(String(text ?? '').trim());
  if (!m) return null;
  const [op, key, ...more] = (m[1] ?? '').trim().split(/\s+/).filter(Boolean);
  const k = Number(key);
  if (String(op ?? '').toLowerCase() !== 'void' || !/^\d+$/.test(key ?? '') || !seatKeyOk(k) || more.length) return { error: SIEGE_USAGE };
  return { op: 'void', key: k };
}

/** @param {{ door: ReturnType<typeof import('./accountClient.js').accountSeats>, storage?: { getItem: (k: string) => (string|null), setItem: (k: string, v: string) => void }|null, nowMs?: () => number, me?: () => (string|null), character?: () => (string|null), rid?: () => string, isSeatPixel?: (x: number, y: number) => boolean, relayNowS?: () => (number|null), onRed?: ((line: { text: string, at: number }) => boolean)|null, rand?: () => number, turnMs?: number, }} deps */
export function createTownSeatBook({ door, storage = null, nowMs = () => Date.now(), me = () => null, character = () => null, rid = () => mintMarksRid(), isSeatPixel = () => false, relayNowS = () => null, onRed = null, rand = Math.random, turnMs = 0 }) {
  const turnSpreadMs = Math.floor(rand() * SEAT_TURN_READ_SPREAD_MS);
  let redSeen = null;
  const redSeenList = () => {
    if (redSeen) return redSeen;
    redSeen = [];
    try {
      const v = JSON.parse(storage?.getItem?.(SEAT_RED_SEEN_KEY) ?? 'null');
      if (Array.isArray(v)) redSeen = v.filter((id) => Number.isSafeInteger(id)).slice(-SEAT_RED_SEEN_MAX);
    } catch { }
    return redSeen;
  };
  const sayRed = (rows) => {
    if (!onRed || !Array.isArray(rows)) return;
    const seen = redSeenList();
    const said = rows.filter((r) => Number.isSafeInteger(r?.id) && typeof r.text === 'string' && !seen.includes(r.id))
      .filter((r) => onRed({ text: r.text, at: Number(r.at) * 1000 }) !== false);
    if (!said.length) return;
    redSeen = [...seen, ...said.map((r) => r.id)].slice(-SEAT_RED_SEEN_MAX);
    try { storage?.setItem?.(SEAT_RED_SEEN_KEY, JSON.stringify(redSeen)); } catch { }
  };
  let open = null;
  let data = null, at = -Infinity, pending = null;
  let failed = false;
  /** @type {Map<number, string>} */
  let states = new Map();
  let dress = new Map();
  let reported = null;
  const reportedTable = () => {
    if (reported) return reported;
    reported = {};
    try {
      const v = JSON.parse(storage?.getItem?.(SEAT_REPORTED_KEY) ?? 'null');
      if (v && typeof v === 'object' && !Array.isArray(v)) reported = v;
    } catch { }
    return reported;
  };
  const writeReported = (t) => {
    const keep = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, SEAT_REPORTED_MAX);
    reported = Object.fromEntries(keep);
    try { storage?.setItem?.(SEAT_REPORTED_KEY, JSON.stringify(reported)); } catch { }
  };
  const dayNow = () => Math.floor((nowMs() - turnMs) / 1000 / SEAT_REPORT_EVERY_S);
  const standingsAt = new StandingsCache();
  const recordsAt = new Map();
  /** @type {{ ask: string, rid: string }|null} */
  let tributeAsk = null;
  /** @type {{ ask: string, rid: string }|null} */
  let fortAsk = null;
  let towersSaid = null, towersAt = -Infinity, towersBusy = false;
  const towersSaidList = () => {
    if (towersSaid) return towersSaid;
    towersSaid = [];
    try {
      const v = JSON.parse(storage?.getItem?.(SEAT_TOWERS_KEY) ?? 'null');
      if (Array.isArray(v)) towersSaid = v.filter((x) => typeof x === 'string').slice(-SEAT_TOWERS_SAID_MAX);
    } catch { }
    return towersSaid;
  };
  let _towersOf = null, _towersGuild = null, _towers = [];
  const towerSeats = (guild) => {
    if (!guild) return [];
    if (data !== _towersOf || guild !== _towersGuild) {
      _towersOf = data; _towersGuild = guild;
      _towers = (data?.seats ?? []).filter((s) => s?.holder?.guild?.id === guild && Number(s?.forts?.watchtowers ?? 0) >= 1);
    }
    return _towers;
  };
  let watchList = null, watchBusy = false;
  let watchFails = 0, watchRetryAt = -Infinity;
  const watchHeld = () => {
    if (watchList) return watchList;
    watchList = [];
    try {
      const v = JSON.parse(storage?.getItem?.(SEAT_WATCH_KEY) ?? 'null');
      if (Array.isArray(v)) watchList = v.filter((w) => w && typeof w.r === 'string' && typeof w.s === 'string' && Number.isSafeInteger(w.i) && Number.isSafeInteger(w.e)).slice(-SEAT_WATCH_HELD_MAX);
    } catch { }
    return watchList;
  };
  const writeWatch = (list) => {
    watchList = list;
    try { storage?.setItem?.(SEAT_WATCH_KEY, JSON.stringify(list)); } catch { }
  };

  function read({ force = false } = {}) {
    if (!force && nowMs() - at < SEAT_LIST_CACHE_MS && seatWeekOf(at) === seatWeekOf(nowMs())) return Promise.resolve({ data, error: open === false ? 'seats-closed' : null });
    if (pending) return pending;
    pending = (async () => {
      let r;
      try { r = await door.list(); } catch { r = { ok: false, error: 'offline' }; }
      pending = null;
      at = r?.error === 'no-session' ? -Infinity : nowMs();
      failed = !r?.ok && !SHUT.includes(r?.error);
      if (r?.ok) {
        open = true; data = r.data;
        states = new Map((data?.seats ?? []).map((s) => [s.key, s.state]));
        dress = new Map((data?.seats ?? []).map((s) => [s.key, { holder: s.holder ?? null, battle: s.battle ?? null, forts: s.forts ?? null }]));
        sayRed(data?.red);
        return { data, error: null };
      }
      if (SHUT.includes(r?.error)) { open = false; data = null; states = new Map(); dress = new Map(); }
      return { data, error: r?.error ?? 'server' };
    })();
    return pending;
  }

  return {
    read,
    get open() { return open; },
    stateOf: (key) => states.get(key) ?? null,
    get data() { return data; },
    dressed: (seat) => (seat ? { ...seat, holder: dress.get(seat.key)?.holder ?? null, battle: dress.get(seat.key)?.battle ?? null, forts: dress.get(seat.key)?.forts ?? null } : null),
    async relinquish(seat) {
      let r;
      try { r = await door.relinquish(character(), seat.key); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      if (r?.ok) at = -Infinity;
      return r?.ok ? { ok: true, text: `Your guild has given up the Charter of ${seat.name}.` } : { ok: false, text: accountRefusalText(r?.error) };
    },
    /** @param {any} seat */
    async witness(seat) {
      const s = seatReportOf(seat);
      if (!s || open !== true) return false;
      const t = reportedTable();
      if (t[String(s.key)] === dayNow()) return false;
      t[String(s.key)] = dayNow();
      writeReported(t);
      try { await door.witness(s); } catch { }
      return true;
    },
    async tithe(seat, pct) {
      let r;
      try { r = await door.tithe(character(), seat.key, pct); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      if (r?.ok) at = -Infinity;
      return r?.ok ? { ok: true, text: `The Tithe at ${seat.name} is ${pct}% from the next sale.` } : { ok: false, text: accountRefusalText(r?.error) };
    },
    async edict(seat, edict, setAside = 0) {
      let r;
      try { r = await door.edict(character(), seat.key, edict, setAside); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
      return { ok: true, text: edict ? `${EDICTS[edict]?.name ?? 'The Edict'} is proclaimed at ${seat.name} for next week. The Turning makes it law.` : 'The Edict for next week is taken back.' };
    },
    async battleAct(seat, ask, said) {
      let r;
      try { r = await ask(); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      return r?.ok ? { ok: true, text: said(r.data ?? {}) } : { ok: false, text: accountRefusalText(r?.error) };
    },
    window(seat, day, hour) {
      return this.battleAct(seat, () => door.window(character(), seat.key, day, hour), () => `The battles at ${seat.name} are fought from ${siegeWindowText({ day, hour })}, from the next Turning.`);
    },
    sign(seat) {
      return this.battleAct(seat, () => door.sign(character(), seat.key), (d) => `You are signed for the ${d.side === 'attack' ? 'attackers' : 'defenders'}${d.sellsword ? ' as a Sellsword' : ''} at ${seat.name}.`);
    },
    unsign(seat) {
      return this.battleAct(seat, () => door.unsign(seat.key), () => `You are no longer signed for the battle at ${seat.name}.`);
    },
    hire(seat, handle, fee) {
      return this.battleAct(seat, () => door.hire(character(), seat.key, handle, fee), () => `${handle} is offered a Sellsword's contract${fee ? ` at ${fee} Imperial Argents` : ''}.`);
    },
    withdrawHire(seat, handle) {
      return this.battleAct(seat, () => door.withdrawHire(character(), seat.key, handle), () => `${handle}'s contract is withdrawn.`);
    },
    async siegePass(seat, field) {
      let r;
      try { r = await door.pass(seat.key, field); } catch { r = { ok: false, error: 'offline' }; }
      if (!r?.ok) return { ok: false, error: r?.error ?? 'offline', text: accountRefusalText(r?.error) };
      const d = r.data ?? {};
      return { ok: true, pass: d.pass ?? null, side: d.side, week: d.week, startsAt: d.startsAt, endsAt: d.endsAt, window: d.window };
    },
    async claimSiege(receipt) {
      let r;
      try { r = await door.claimSiege(receipt, character()); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      if (!r?.ok) return { ok: false, error: r?.error ?? 'offline', ...(r?.why ? { why: r.why } : {}), text: accountRefusalText(r?.error) };
      const d = r.data ?? {};
      return { ok: true, result: d.result, winner: d.winner ?? null, honours: d.honours ?? null };
    },
    async royalPass(seat, field, watch = false) {
      let r;
      try { r = await door.royalPass(seat.key, field, watch); } catch { r = { ok: false, error: 'offline' }; }
      if (!r?.ok) return { ok: false, error: r?.error ?? 'offline', text: accountRefusalText(r?.error) };
      const d = r.data ?? {};
      return { ok: true, pass: d.pass ?? null, side: d.side, week: d.week, startsAt: d.startsAt, endsAt: d.endsAt };
    },
    async claimRoyal(receipt) {
      let r;
      try { r = await door.claimRoyal(receipt); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      if (!r?.ok) return { ok: false, error: r?.error ?? 'offline', ...(r?.why ? { why: r.why } : {}), text: accountRefusalText(r?.error) };
      const d = r.data ?? {};
      return { ok: true, counted: !!d.counted, wins: Number(d.wins ?? 0) };
    },
    async politicsAct(ask, said) {
      let r;
      try { r = await ask(); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      return r?.ok ? { ok: true, text: said(r.data ?? {}) } : { ok: false, text: accountRefusalText(r?.error) };
    },
    offerFealty(tag, as) {
      return this.politicsAct(() => door.fealty(character(), tag, as), () => (as === 'vassal' ? `Your guild offers to swear fealty to <${tag}>.` : `Your guild offers to take <${tag}> as its vassal.`));
    },
    acceptFealty(tag) {
      return this.politicsAct(() => door.fealtyAccept(character(), tag), () => `The fealty with <${tag}> is sworn.`);
    },
    breakFealty(tag) {
      return this.politicsAct(() => door.fealtyBreak(character(), tag), (d) => (d.withdrawn ? 'Your guild\'s offer of fealty is withdrawn.' : 'The fealty ends at the Turning. Your guild loses 10 Standing at each seat it holds.'));
    },
    offerPact(tag) {
      return this.politicsAct(() => door.pact(character(), tag), (d) => (d.signed ? `The Pact with <${tag}> is signed, until week ${d.until}.` : `Your guild offers <${tag}> a Pact of non-aggression.`));
    },
    declineFealty(tag) {
      return this.politicsAct(() => door.fealtyBreak(character(), tag), (d) => (d.declined ? `The offer of fealty from <${tag}> is declined.` : d.withdrawn ? 'Your guild\'s offer of fealty is withdrawn.' : 'The fealty ends at the Turning. Your guild loses 10 Standing at each seat it holds.'));
    },
    declinePact(tag) {
      return this.politicsAct(() => door.pactBreak(character(), tag), (d) => (d.announced ? `Your guild has broken its Pact with <${tag}>. Everyone has been told.` : `The offer of a Pact from <${tag}> is declined.`));
    },
    breakPact(tag) {
      return this.politicsAct(() => door.pactBreak(character(), tag), (d) => (d.announced ? `Your guild has broken its Pact with <${tag}>. Everyone has been told.` : `The offer of a Pact with <${tag}> is withdrawn.`));
    },
    redTick() {
      if (!pending && (open === true || failed) && nowMs() - at >= (failed ? SEAT_LIST_RETRY_MS : SEAT_RED_READ_MS)) read({ force: true });
      else if (!pending && open === true && seatWeekOf(at) !== seatWeekOf(nowMs() - turnSpreadMs)) read({ force: true });
    },
    get zero() { return Number.isSafeInteger(data?.zero) ? data.zero : null; },
    tideAt(region) {
      if (open !== true) return 'calm';
      const week = seatWeekOf(nowMs());
      return tideAt(week, region, !!seasonOf(week, this.zero));
    },
    async orcCamp(site, region) {
      if (open !== true) return { counted: false };
      let r;
      try { r = await door.orcCamp(character(), site, region); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) standingsAt.clear();
      return { counted: !!(r?.ok && r.data?.counted) };
    },
    async bounty(site, region) {
      if (open !== true) return { paid: 0 };
      let r;
      try { r = await door.bounty(character(), site, region); } catch { r = { ok: false, error: 'offline' }; }
      return { paid: r?.ok ? Number(r.data?.paid ?? 0) : 0 };
    },
    async standings(key, { force = false } = {}) {
      const kept = standingsAt.get(key);
      if (!force && kept && nowMs() - kept.at < SEAT_STANDINGS_CACHE_MS) return { data: kept.data, error: null };
      const gen = standingsAt.gen;
      let r;
      try { r = await door.standings(key, character()); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) { if (gen === standingsAt.gen) standingsAt.set(key, { at: nowMs(), data: r.data }); return { data: r.data, error: null }; }
      if (SHUT.includes(r?.error)) open = false;
      return { data: kept?.data ?? null, error: r?.error ?? 'server' };
    },
    async records(key) {
      const kept = recordsAt.get(key);
      if (kept && nowMs() - kept.at < SEAT_RECORDS_CACHE_MS) return { data: kept.data, error: null };
      if (open !== true) return { data: null, error: 'seats-closed' };
      let r;
      try { r = await door.records(key); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) {
        const data = { rows: Array.isArray(r.data?.rows) ? r.data.rows : [], zero: Number.isSafeInteger(r.data?.zero) ? r.data.zero : null };
        recordsAt.set(key, { at: nowMs(), data });
        return { data, error: null };
      }
      if (SHUT.includes(r?.error)) open = false;
      return { data: null, error: r?.error ?? 'server' };
    },
    async forts(key) {
      if (open !== true) return { data: null, error: 'seats-closed' };
      let r;
      try { r = await door.forts(key); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) return { data: { works: r.data?.works ?? {}, stockpile: Array.isArray(r.data?.stockpile) ? r.data.stockpile : [] }, error: null };
      if (SHUT.includes(r?.error)) open = false;
      return { data: null, error: r?.error ?? 'server' };
    },
    // A project reuses one request id after a lost answer, so the service answers repeat rather than burning twice.
    async fortFund(seat, work, port = false) {
      const ask = `${seat.key}:${work}`;
      if (fortAsk?.ask !== ask) fortAsk = { ask, rid: rid() };
      const id = fortAsk.rid;
      let r;
      try { r = await door.fortFund(character(), seat.key, work, id, port); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || (r?.error && !['offline', 'server', 'timeout'].includes(r.error))) { if (fortAsk?.rid === id) fortAsk = null; }
      standingsAt.clear();
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
      const name = fortWork(work)?.name ?? 'work';
      const forts = r.data?.forts ?? null;
      if (r.data?.repeat) return { ok: true, text: `Work on the ${name} at ${seat.name} was already begun.`, forts };
      return { ok: true, text: `Work on the ${name} at ${seat.name} is begun toward grade ${r.data?.tier}: ${Number(r.data?.marks ?? 0).toLocaleString('en-US')} Imperial Argents from the treasury. Seat writs deliver what they need.`, forts };
    },
    async pledge(seat) {
      let r;
      try { r = await door.pledge(character(), seat.key); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      return r?.ok ? { ok: true, text: `Your guild is pledged to ${seat.name} this week.` } : { ok: false, text: accountRefusalText(r?.error) };
    },
    async unpledge(region) {
      let r;
      try { r = await door.pledge(character(), null, region); } catch { r = { ok: false, error: 'offline' }; }
      standingsAt.clear();
      return r?.ok ? { ok: true, text: 'The pledge is taken down.' } : { ok: false, text: accountRefusalText(r?.error) };
    },
    // A Tribute reuses one request id after a lost answer, so the service answers repeat rather than burning twice.
    async tribute(seat, marks) {
      const ask = `${seat.key}:${marks}`;
      if (tributeAsk?.ask !== ask) tributeAsk = { ask, rid: rid() };
      const id = tributeAsk.rid;
      let r;
      try { r = await door.tribute(character(), seat.key, marks, id); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || (r?.error && !['offline', 'server', 'timeout'].includes(r.error))) { if (tributeAsk?.rid === id) tributeAsk = null; }
      standingsAt.clear();
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
      return { ok: true, text: r.data?.repeat ? 'That Tribute was already paid.' : `Tribute paid to ${seat.name}: ${marks} Imperial Argents burned, ${r.data?.influence ?? marks / 10} influence.` };
    },
    keepWatch(r) {
      const c = readWatchReceipt(r);
      const t = relayNowS();
      if (!c || !c.signed || open === false || c.s !== me() || !isSeatPixel(c.x, c.y) || (t != null && c.e <= t)) return false;
      const list = watchHeld().filter((w) => t == null || w.e > t);
      if (list.some((w) => w.r === r)) return false;
      list.push({ r, s: c.s, i: c.i, e: c.e });
      writeWatch(list.slice(-SEAT_WATCH_HELD_MAX));
      return true;
    },
    watchHeldCount: () => watchHeld().filter((w) => w.s === me()).length,
    claimWatchDue() {
      if (watchBusy || open !== true || nowMs() < watchRetryAt) return false;
      const list = watchHeld(), who = me(), t = relayNowS();
      let n = 0, oldest = Infinity;
      for (const w of list) if (w.s === who && (t == null || w.e > t)) { n++; if (w.i < oldest) oldest = w.i; }
      return n > 0 && (n >= SEAT_WATCH_CLAIM_MAX || (t == null ? nowMs() : t * 1000) - oldest * 1000 >= SEAT_WATCH_CLAIM_EVERY_MS);
    },
    async claimWatch({ force = false } = {}) {
      if (watchBusy || open !== true) return null;
      if (!force && nowMs() < watchRetryAt) return null;
      const who = me();
      const t = relayNowS();
      const mine = watchHeld().filter((w) => w.s === who && (t == null || w.e > t));
      if (!mine.length) return null;
      const oldest = Math.min(...mine.map((w) => w.i)) * 1000;
      if (!force && mine.length < SEAT_WATCH_CLAIM_MAX && (t == null ? nowMs() : t * 1000) - oldest < SEAT_WATCH_CLAIM_EVERY_MS) return null;
      const batch = mine.slice(0, SEAT_WATCH_CLAIM_MAX);
      watchBusy = true;
      let r;
      try { r = await door.watch(character(), batch.map((w) => w.r)); } catch { r = { ok: false, error: 'offline' }; } finally { watchBusy = false; }
      const settled = r?.ok || WATCH_SETTLED.includes(r?.error);
      if (settled) {
        const gone = new Set(batch.map((w) => w.r));
        writeWatch(watchHeld().filter((w) => !gone.has(w.r)));
        if (r?.ok) standingsAt.clear();
        watchFails = 0; watchRetryAt = -Infinity;
      } else {
        watchFails += 1;
        watchRetryAt = nowMs() + jittered(Math.min(SEAT_WATCH_CLAIM_EVERY_MS, SEAT_WATCH_RETRY_MS * 2 ** (watchFails - 1)), rand);
      }
      return r?.ok ? r.data : null;
    },
    towersDue(guild) {
      return !towersBusy && open === true && nowMs() - towersAt >= SEAT_TOWERS_EVERY_MS && towerSeats(guild).length > 0;
    },
    /**
     * @param {string|null} guild
     * @param {(text: string) => void} [say]
     */
    async towers(guild, say = (_text) => {}) {
      if (towersBusy) return [];
      towersBusy = true; towersAt = nowMs();
      const lines = [];
      try {
        for (const s of towerSeats(guild)) {
          const r = await this.standings(s.key, { force: true });
          const week = r.data?.week;
          for (const w of Array.isArray(r.data?.towers) ? r.data.towers : []) {
            const id = `${week}:${s.key}:${w.guild}:${w.share}`;
            const said = towersSaidList();
            if (said.includes(id)) continue;
            const text = towersText(s.name ?? 'the seat', guildWords({ name: w.name, tag: w.tag }), w.share);
            say(text);
            lines.push(text);
            towersSaid = [...said, id].slice(-SEAT_TOWERS_SAID_MAX);
            try { storage?.setItem?.(SEAT_TOWERS_KEY, JSON.stringify(towersSaid)); } catch { }
          }
        }
      } finally { towersBusy = false; }
      return lines;
    },
    async strike(key) {
      let r;
      try { r = await door.strike(key); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok) { at = -Infinity; return { ok: true, text: `Seat ${key} is struck from the registry (${r.data?.reports ?? 0} reports).` }; }
      return { ok: false, text: accountRefusalText(r?.error) };
    },
    async voidSiege(key) {
      let r;
      try { r = await door.voidSiege(key); } catch { r = { ok: false, error: 'offline' }; }
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
      at = -Infinity;
      standingsAt.clear();
      const what = r.data?.battle === 'tourney' ? 'Tourney' : r.data?.battle === 'revolt' ? 'revolt' : 'siege';
      if (r.data?.repeat) return { ok: true, text: `The ${what} at seat ${key} is void already.` };
      return { ok: true, text: `The ${what} at seat ${key} is voided${r.data?.restored ? ', and its Charter went back to the guild that held it' : ''}.` };
    },
  };
}
