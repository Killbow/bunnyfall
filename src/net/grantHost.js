// @ts-check
import {
  GRANT_ASK_ID_MAX, GRANT_KINDS, GRANT_WAIT_MS, GRANT_RENEW_LEAD_MS, GRANT_RENEW_MAX, GRANT_TALLY_MS, GRANT_TALLY_ROWS_MAX, GRANT_TALLY_COUNT_MAX,
  GRANT_FRAME_GRANTS_MAX, GRANT_SKEW_MS, GRANT_STANDDOWN_REASONS, validGrant, verifyGrant, grantRefusal, grantMarksAllow, wireGrant, grantDice,
} from './grantLaw.js';
import { isNight } from '../world/worldClock.js';
import { isCellRoom, mapPixelOfWire } from './wire.js';
import { staffBossBound } from '../worldEvents/staffEvents.js';
import { foeStatsRefusal } from './foeBounds.js';
import { kitSpeciesFor } from '../bestiary/swaps.js';
import { CROMWARK_WARDKEEPER } from '../world/wild/cromwarkWards.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { WERERAT, rollWererat } from '../characters/wererat.js';
import { cromwarkSpecies, cromwarkSpeciesInRing } from '../world/wild/cromwarkRoster.js';
import { CROMWARK_ON } from '../world/wild/cromwark.js';
import { wildHere, wildMask, wildRingAt, WILD_NEAR_PX } from '../world/wildZone.js';
import { inEther } from '../world/ethericSea.js';
import { KNIGHT_CITYWATCH_ID } from '../characters/enemyEntity.js';
import { importPublicKeyB64 } from './identityToken.js';
import { serviceBase } from './accountClient.js';
import { appStorage } from '../platform/appStorage.js';
import { resolveEncounterTableIndex, chooseRandomEnemy } from '../characters/encounters.js';
import { encounterTableChoices, encounterTableGeneration } from '../characters/encounterTableDoor.js';
import { isClassEnemyId } from '../characters/enemyBasics.js';

export const GRANT_VERDICTS_MAX = 512;
export const GRANT_MEMBERS_MAX = 2048;
export const GRANT_HEIR_WAIT_MS = 10_000;
export const GRANT_KEY_RETRY_MS = 5 * 60_000;
export const GRANT_VERDICT_WAIT_MS = 6_000;
export const GRANT_LEVEL_SLACK = 2;
const MODE_POLL_MS = 100;
export const GRANT_WATCH_REASK_MS = 30_000;
export const GRANT_CARRY_TRIES = 3;

const ROLLED_KINDS = new Set(['enc', 'camp']);
const LEVELLED_KINDS = new Set(['enc', 'camp', 'band', 'encr']);

/**
 * @param {{ s: number, m: number, l: number, p?: number[] }} gr
 * @param {number} i
 * @param {number} climate
 * @param {boolean} inRect
 */
export function grantSpecies(gr, i, climate, inRect) {
  const dice = grantDice(gr.s, i).species;
  const normal = chooseRandomEnemy({ climateIndex: climate, inLocationRect: inRect, isDay: !isNight(gr.m), playerLevel: gr.l > 0 ? gr.l : 1 }, dice);
  const ring = CROMWARK_ON && gr.p ? wildRingAt(gr.p[0], gr.p[1], wildMask()) : 0;
  return rollWererat(cromwarkSpecies(normal, ring, dice), dice);
}

const _speciesOf = new Map();
/** @param {unknown} c */
export function grantSpeciesOf(c) {
  if (!Number.isInteger(c)) return null;
  const key = `${c}:${encounterTableGeneration()}`;
  if (_speciesOf.has(key)) return _speciesOf.get(key);
  const tables = [{ inLocationRect: true, isDay: false }, { inLocationRect: false, isDay: true }, { inLocationRect: false, isDay: false }]
    .map((o) => resolveEncounterTableIndex({ climateIndex: c, ...o })).filter((i) => i != null);
  const set = tables.length ? new Set(tables.flatMap((i) => encounterTableChoices(/** @type {number} */ (i)).flat())) : null;
  if (set?.has(MOBILE_TYPES.Rat)) set.add(WERERAT);
  if (set) for (const id of kitSpeciesFor(/** @type {Set<number>} */ (set), /** @type {number} */ (c))) set.add(id);   // the bestiary kit's wild swaps (bestiary/swaps.js)
  _speciesOf.set(key, set);
  return set;
}

async function relayKeyOf({ subtle }) {
  const res = await fetch(`${serviceBase(appStorage())}/v1/relaykey`);
  if (!res.ok) return null;
  const j = await res.json().catch(() => null);
  return typeof j?.rk === 'string' ? importPublicKeyB64(j.rk, { subtle }) : null;
}

const capMap = (m, max) => { while (m.size > max) m.delete(m.keys().next().value); };

/**
 * @param {{ session: () => any, climateAt?: ((px: number, py: number) => number)|null, now?: () => number,
 *   fetchKey?: (env: { subtle: SubtleCrypto }) => Promise<CryptoKey|null>, subtle?: SubtleCrypto, wait?: number, verdictWait?: number }} deps
 */
export function createGrantHost({ session, climateAt = null, now = () => Date.now() + (Number(session()?.clockOffsetMs) || 0), fetchKey = relayKeyOf, subtle = globalThis.crypto?.subtle, wait = GRANT_WAIT_MS, verdictWait = GRANT_VERDICT_WAIT_MS }) {
  let askId = 0;
  const pending = new Map();
  const open = () => { const s = session(); return s && s.status === 'open' && s.grantMode && s.grantMode !== 'off' && typeof s.sendGrant === 'function' ? s : null; };
  const unsaid = () => { const s = session(); return !!s && s.status === 'open' && s.grantMode == null && typeof s.sendGrant === 'function'; };
  function send(body) {
    const s = open();
    if (!s) return 0;
    askId = askId >= GRANT_ASK_ID_MAX ? 1 : askId + 1;
    return s.sendGrant({ ...body, id: askId }) ? askId : 0;
  }
  const ask = (body) => new Promise((resolve) => {
    const id = send(body);
    if (!id) { resolve(null); return; }
    const t = setTimeout(() => { pending.delete(id); resolve(null); }, wait);
    pending.set(id, (a) => { clearTimeout(t); resolve(a); });
  });

  const live = new Set();
  const queue = new Map();
  function memberFor(kind) {
    if (!(open() || unsaid()) || !Object.hasOwn(GRANT_KINDS, kind)) return null;
    return new Promise((resolve) => {
      const q = queue.get(kind);
      if (q) { q.push(resolve); return; }
      queue.set(kind, [resolve]);
      void Promise.resolve().then(() => flush(kind));
    });
  }
  function flush(kind, polls = 0) {
    if (!open() && unsaid() && polls * MODE_POLL_MS < wait) { setTimeout(() => flush(kind, polls + 1), MODE_POLL_MS); return; }
    const all = queue.get(kind) ?? [];
    queue.delete(kind);
    const max = GRANT_KINDS[/** @type {keyof typeof GRANT_KINDS} */ (kind)].max;
    for (let at = 0; at < all.length; at += max) {
      const chunk = all.slice(at, at + max);
      ask({ k: 'mint', kind, n: chunk.length }).then((a) => {
        if (a?.k === 'ok') { const gr = { ...a.gr, _members: 0 }; chunk.forEach((res, i) => res({ gr, i })); }
        else chunk.forEach((res) => res(a?.k === 'no' ? { refused: a.r } : null));
      });
    }
  }
  function stood(gr, i, f) {
    if (!gr || !f) return;
    f._grant = gr; f._grantI = i;
    gr._members = (gr._members ?? 0) + 1;
    live.add(gr);
  }
  function ended(f) {
    const gr = f?._grant;
    if (!gr) return;
    f._grant = null;
    gr._members = Math.max(0, (gr._members ?? 1) - 1);
    if (gr._members) return;
    live.delete(gr);
    if (!gr._dead && gr.q === open()?.room) post('free', gr.g);
  }
  function handed(f, to) {
    const gr = f?._grant;
    if (gr && !gr._dead && typeof to === 'string' && to) post('heir', { gr: wireGrant(gr), i: f._grantI, to });
    ended(f);
  }
  // Frees and heirs from one turn go as one ask each, because every ask spends the one socket bucket.
  const outbox = { heir: [], free: [] };
  let outboxDue = false;
  function post(k, item) {
    outbox[k].push(item);
    if (!outboxDue) { outboxDue = true; void Promise.resolve().then(flushOutbox); }
  }
  function flushOutbox() {
    outboxDue = false;
    const hs = outbox.heir, gs = [...new Set(outbox.free)];
    outbox.heir = []; outbox.free = [];
    // Heirs go before frees: the relay hands a member on only from a grant it still holds live.
    for (let at = 0; at < hs.length; at += GRANT_RENEW_MAX) send({ k: 'heir', hs: hs.slice(at, at + GRANT_RENEW_MAX) });
    for (let at = 0; at < gs.length; at += GRANT_RENEW_MAX) send({ k: 'free', gs: gs.slice(at, at + GRANT_RENEW_MAX) });
  }
  let renewing = false, carrying = false, lastRoom = null, carryTo = null, carryTries = 0, tallyAt = now();
  async function renew(gs) {
    renewing = true;
    const a = await ask({ k: 'renew', grs: gs.map(wireGrant) });
    renewing = false;
    if (a?.k !== 'renew') return;
    for (const ng of a.grs) { const g = gs.find((x) => x.g === ng.g); if (g) { g.x = ng.x; g.sg = ng.sg; } }
  }
  async function carry(room) {
    const gs = [...live].filter((g) => !g._dead && g.q !== room && isCellRoom(g.q));
    if (!gs.length) return;
    carrying = true;
    let unanswered = false;
    for (let at = 0; at < gs.length; at += GRANT_RENEW_MAX) {
      const chunk = gs.slice(at, at + GRANT_RENEW_MAX);
      const a = await ask({ k: 'carry', grs: chunk.map(wireGrant) });
      if (a?.k !== 'carry') { unanswered = true; continue; }
      chunk.forEach((g, i) => { const ng = a.grs[i]; if (ng) Object.assign(g, { g: ng.g, q: ng.q, x: ng.x, sg: ng.sg }); else g._dead = true; });
    }
    carrying = false;
    if (!unanswered) { carryTries = 0; return; }
    if (++carryTries < GRANT_CARRY_TRIES) { if (!carryTo && isCellRoom(open()?.room)) carryTo = open().room; return; }
    carryTries = 0;
    for (const g of gs) if (g.q !== open()?.room) g._dead = true;
  }
  function tick() {
    const s = open(), t = now();
    if (s) {
      if (s.room !== lastRoom) { const from = lastRoom; lastRoom = s.room; carryTo = from && isCellRoom(s.room) ? s.room : null; carryTries = 0; }
      if (carryTo && !carrying) { const to = carryTo; carryTo = null; if (to === s.room) void carry(to); }
      if (!renewing && !carrying) {
        const due = [...live].filter((g) => !g._dead && g.q === s.room && g.x - t <= GRANT_RENEW_LEAD_MS).slice(0, GRANT_RENEW_MAX);
        if (due.length) void renew(due);
      }
    }
    for (const g of live) if (t > g.x + GRANT_SKEW_MS) { g._dead = true; live.delete(g); }
    if (t - tallyAt >= GRANT_TALLY_MS) { tallyAt = t; flushTally(); }
    for (const [k, w] of heirWaits) {
      if (t - w.at < GRANT_HEIR_WAIT_MS) continue;
      heirWaits.delete(k);
      const f = w.f;
      if (!f.dead && !f.puppet && !f._grant) memberFor(w.k === 'encr' ? 'enc' : w.k)?.then((m) => { if (m && 'gr' in m && !f.dead && !f._grant) stood(m.gr, m.i, f); });
    }
    for (const [k, h] of heirGrants) if (t - h.at >= GRANT_HEIR_WAIT_MS) heirGrants.delete(k);
  }
  let fullSeq = 0;
  function frameGrants(grs, full) {
    const fresh = [], rest = [];
    for (const g of new Set(grs)) {
      if (!g || g._dead) continue;
      if (g._gsSent !== g.sg) fresh.push(g);
      else if (full) rest.push(g);
    }
    if (full) { fullSeq++; rest.sort((a, b) => (a._gsFull ?? 0) - (b._gsFull ?? 0)); }
    const out = [...fresh, ...rest].slice(0, GRANT_FRAME_GRANTS_MAX);
    for (const g of out) { g._gsSent = g.sg; if (full) g._gsFull = fullSeq; }
    return out.map(wireGrant);
  }

  const heirGrants = new Map();
  const heirWaits = new Map();
  function heirArrived(gr) {
    const k = `${gr.s}:${gr.h}`;
    const w = heirWaits.get(k);
    if (w) { heirWaits.delete(k); if (!w.f.dead && !w.f.puppet && !w.f._grant) stood({ ...gr, _members: 0 }, gr.h, w.f); return; }
    heirGrants.set(k, { gr, at: now() });
  }
  function adopted(from, f, seq = f.seq) {
    const m = pups.get(`${from}|${seq}`);
    if (!m) return;
    const k = `${m.s}:${m.i}`;
    const h = heirGrants.get(k);
    if (h) { heirGrants.delete(k); stood({ ...h.gr, _members: 0 }, h.gr.h, f); return; }
    heirWaits.set(k, { f, at: now(), k: m.k });
  }

  let keyP = /** @type {Promise<CryptoKey|null>|null} */ (null), keyAt = -Infinity, keyHeld = false;
  function key() {
    if (keyP && (keyHeld || now() - keyAt < GRANT_KEY_RETRY_MS)) return keyP;
    keyAt = now();
    keyP = Promise.resolve().then(() => fetchKey({ subtle })).catch(() => null).then((k) => { keyHeld = !!k; return k; });
    return keyP;
  }
  const verdicts = new Map();
  const members = new Map();
  const pups = new Map();
  const tallies = new Map();
  const capable = new Set();
  const waiters = new Map();
  const verdictOf = new Map();
  function heard(from, gs) {
    if (!Array.isArray(gs) || !gs.length) return;
    capable.add(from);
    capMap(capable, GRANT_VERDICTS_MAX);
    for (const raw of gs.slice(0, GRANT_FRAME_GRANTS_MAX)) {
      const gr = validGrant(raw);
      if (!gr || typeof gr.sg !== 'string') { note(from, 'unsigned'); continue; }
      const k = `${from}|${gr.g}`;
      if (verdicts.get(k)?.sg === gr.sg) continue;
      verdicts.set(k, { gr, sg: gr.sg, ok: key().then((pk) => (pk ? verifyGrant(gr, pk, { subtle }) : null)) });
      capMap(verdicts, GRANT_VERDICTS_MAX);
      const w = waiters.get(k);
      if (w) { waiters.delete(k); for (const res of w) res(verdicts.get(k)); }
    }
  }
  function heardOf(k) {
    return new Promise((resolve) => {
      const w = waiters.get(k) ?? [];
      if (!w.length) { waiters.set(k, w); capMap(waiters, GRANT_VERDICTS_MAX); }
      w.push(resolve);
      setTimeout(() => { const at = w.indexOf(resolve); if (at >= 0) { w.splice(at, 1); if (!w.length && waiters.get(k) === w) waiters.delete(k); resolve(null); } }, verdictWait);
    });
  }
  /**
   * @param {string} from
   * @param {string|null} cell
   * @param {any} r
   */
  async function check(from, cell, r) {
    const memo = judged(from, r);
    if (memo) return memo.why;
    const why = await judge(from, cell, r);
    if (why) { verdictOf.set(`${from}|${r?.i}`, { k: grKey(r), why }); capMap(verdictOf, GRANT_MEMBERS_MAX); }
    return why;
  }
  const grKey = (r) => (Array.isArray(r?.gr) ? r.gr.join(':') : '-');
  function judged(from, r) {
    const v = verdictOf.get(`${from}|${r?.i}`);
    if (!v || v.k !== grKey(r)) return null;
    if (v.why === 'ungranted' && r?.gr && verdicts.has(`${from}|${r.gr[0]}`)) return null;
    return v;
  }
  const downed = (from, r) => { const v = judged(from, r); return !!v && standsDown(v.why); };
  async function judge(from, cell, r) {
    if (!r?.gr) return capable.has(from) || session()?.grantSenders?.has(from) ? note(from, 'ungranted') : null;
    const [g, i] = r.gr;
    const v = verdicts.get(`${from}|${g}`) ?? await heardOf(`${from}|${g}`);
    if (!v) return note(from, 'ungranted');
    const ok = await v.ok;
    if (ok === null) return null;
    if (!ok) return note(from, 'unsigned');
    pups.set(`${from}|${r.i}`, { s: v.gr.s, i, k: v.gr.k });
    capMap(pups, GRANT_MEMBERS_MAX);
    const at = cell ?? session()?.room ?? '';
    const why = grantRefusal(v.gr, { from, cell: at, cover: session()?.coverOf?.(at) ?? at, nowMs: now(), i })
      ?? (!grantMarksAllow(v.gr, i, r) ? 'marks' : null)
      ?? diceRefusal(v.gr, r)
      ?? twice(from, g, i, r.i);
    return why ? note(from, why) : null;
  }
  function diceRefusal(gr, r) {
    if (gr.k === 'watch' && r.t !== KNIGHT_CITYWATCH_ID) return 'dice';
    if (gr.k === 'encr' && climateAt) {
      const c = climateAt(gr.p[0], gr.p[1]), i = r.gr[1];
      if (r.t !== grantSpecies(gr, i, c, false) && r.t !== grantSpecies(gr, i, c, true)) return 'dice';
    }
    if (LEVELLED_KINDS.has(gr.k) && isClassEnemyId(r.t) && gr.l > 0 && Number.isInteger(r.l) && r.l > gr.l + GRANT_LEVEL_SLACK) return 'dice';
    if (ROLLED_KINDS.has(gr.k) && climateAt) {
      const set = grantSpeciesOf(climateAt(gr.p[0], gr.p[1]));
      const ring = CROMWARK_ON ? wildRingAt(gr.p[0], gr.p[1], wildMask()) : 0;
      const pack = gr.k === 'camp' || gr.k === 'band';
      const wardkeeper = pack && ring >= 3 && r.cwa >= 3 && r.t === CROMWARK_WARDKEEPER;
      const custom = (pack || gr.k === 'enc') && cromwarkSpeciesInRing(r.t, ring);
      if (set && !set.has(r.t) && !wardkeeper && !custom) return 'dice';
    }
    return null;
  }
  function twice(from, g, i, seq) {
    const k = `${from}|${g}|${i}`, was = members.get(k);
    members.set(k, seq);
    capMap(members, GRANT_MEMBERS_MAX);
    return was !== undefined && was !== seq ? 'twice' : null;
  }
  function wildAbout(r, lane) {
    const mask = wildMask();
    if (!mask || wildHere()) return true;
    if (lane !== 'street' || !isCellRoom(session()?.room) || !Array.isArray(r?.f)) return false;
    const [px, py] = mapPixelOfWire(r.f[0], r.f[2]);
    if (inEther(px, py)) return true;
    for (let dy = -WILD_NEAR_PX; dy <= WILD_NEAR_PX; dy++) for (let dx = -WILD_NEAR_PX; dx <= WILD_NEAR_PX; dx++) if (wildRingAt(px + dx, py + dy, mask) > 0) return true;
    return false;
  }
  const statsSaid = new Set();
  /**
   * @param {string} from
   * @param {any} r
   * @param {{ lane?: 'street'|'dungeon', camp?: boolean, ally?: boolean, boss?: string|null }} [o]
   */
  function statsRefused(from, r, { lane = 'street', camp = false, ally = false, boss = null } = {}) {
    if (ally || !open() || typeof from !== 'string') return false;
    const s = foeStatsRefusal(r, { lane, wild: wildAbout(r, lane), camp });
    if (!s) return false;
    if (typeof boss === 'string') { const b = staffBossBound(boss, s.mx); if (b !== null && s.k <= b) return false; }
    const k = `${from}|${r.i}`;
    if (!statsSaid.has(k)) { statsSaid.add(k); capMap(statsSaid, GRANT_MEMBERS_MAX); note(from, 'stats'); }
    return true;
  }
  function note(from, why) {
    const k = `${from}|${why}`;
    tallies.set(k, Math.min(GRANT_TALLY_COUNT_MAX, (tallies.get(k) ?? 0) + 1));
    return why;
  }
  function flushTally() {
    if (!tallies.size) return;
    const said = session()?.grantStatsOk;
    const rows = [...tallies].filter(([k]) => said || !k.endsWith('|stats')).sort((a, b) => b[1] - a[1]).slice(0, GRANT_TALLY_ROWS_MAX).map(([k, n]) => { const at = k.lastIndexOf('|'); return { o: k.slice(0, at), r: k.slice(at + 1), n }; });
    tallies.clear();
    if (rows.length) send({ k: 'tally', rows });
  }

  function answer(a) {
    if (!a) return;
    if (a.k === 'heir') { heirArrived(a.gr); return; }
    const res = pending.get(a.id);
    if (res) { pending.delete(a.id); res(a); }
  }
  const speciesOf = (gr, i, inRect) => (gr?.k === 'encr' && climateAt ? grantSpecies(gr, i, climateAt(gr.p[0], gr.p[1]), !!inRect) : -1);
  const enforcing = () => open()?.grantMode === 'enforce';
  const standsDown = (why) => !!why && enforcing() && GRANT_STANDDOWN_REASONS.includes(why);

  const watchmen = new Map();
  function watchReady(g, pool = null) {
    if (!g || g._grant) return true;
    if (g._grantDone && now() - g._grantAt >= GRANT_WATCH_REASK_MS) { g._grantAt = undefined; g._grantDone = false; }
    if (g._grantAt === undefined) {
      const m = memberFor('watch');
      if (!m) return true;
      g._grantAt = now();
      void m.then((a) => { g._grantDone = true; if (a && 'gr' in a && !g._grant && !g._gone) { stood(a.gr, a.i, g); watchmen.set(g, pool); } });
      return false;
    }
    if (!g._grantDone && now() - g._grantAt < wait) return false;
    return !enforcing();
  }
  function watchSweep(list, pool = null) {
    if (!watchmen.size) return;
    const here = new Set(list);
    for (const [g, p] of watchmen) if (p === pool && (!here.has(g) || g._gone)) { watchmen.delete(g); ended(g); }
  }

  return { memberFor, stood, ended, handed, tick, frameGrants, adopted, heard, check, downed, statsRefused, answer, enforcing, standsDown, watchReady, watchSweep, speciesOf, tallied: () => new Map(tallies), live: () => [...live] };
}
