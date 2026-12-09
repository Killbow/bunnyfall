// BUNNYFALL (2026-12-01, engine fall): the relay's part of Engine Fall.
// In the social room it takes the site calls of the omen's first minute and tallies them into the fall's site. In the
// cell room it keeps one record per fall under `efl:<n>@<px>,<py>`: the ledger (waves through the encounter owner's
// words, as Starfall), the Orrery Heart it runs itself (health, phases, casts, as the Sea Serpent), each fighter's hit
// purse and the minted receipts. The record is checkpointed every EF_SAVE_MS and at every phase change, and the
// receipts are stored before they are sent, so a restart resumes the fight and never mints twice. The minted receipts
// also go to the social room (`EF_INTERNAL_RC`), which keeps each account's under `efrc:<acct>` a day and hands them
// at every hello, so a fighter who walked off, died elsewhere or reloaded keeps what was earned.
import { isCellRoom, isSocialRoom, worldRoom, SOCIAL_ROOM, engineRelayGate, PIXEL_UNITS, validEngineOut } from '../relay.js';
import { isChannelShard } from '../../../src/net/hubShards.js';
import { junkOutsideCover } from '../cellNodes.js';
import { rand32 } from '../room/dice.js';
import { ROOM_CALL_MS, Bounded, HUB_KEEP_MAX } from '../relayScale.js';
import { raidRcLive } from '../room/limits.js';
import { json } from '../room/json.js';
import { engineFallRuns, engineTimes, EF_CIRCLE_R, EF_WAVES } from '../../../src/net/engineFall/engineFallLaw.js';
import { newEngineLedger, foldEngineWord, stepEngine, engineEarned, EF_PHASES } from '../../../src/net/engineFall/engineLedgerLaw.js';
import { EF_CALL_MS, engineTally, validEngineCall, engineNativeOf, engineNear } from '../../../src/net/engineFall/engineSiteLaw.js';
import { newEngineBoss, stepEngineBoss, engineBossHurts, engineBossTake, EF_BOSS_PHASES } from '../../../src/net/engineFall/engineBossLaw.js';
import { skyCasts, EF_NODES } from '../../../src/net/engineFall/enginePatterns.js';
import { mintEngineReceipt, readEngineReceipt, ENGINE_RECEIPT_TTL_S } from '../../../src/net/engineFall/engineReceipt.js';
import { gateHash, PIXEL_M } from '../../../src/net/gateLaw.js';
import { bossDpsRef } from '../../../src/combat/balance/foes.js';

export const EF_INTERNAL_SITE = '/internal/ef/site';
export const EF_INTERNAL_RC = '/internal/ef/rc';
// The hub keeps each account's minted receipts under `efrc:<acct>` a day, and hands them at every hello.
export const EF_RC_PREFIX = 'efrc:';
export const efReceiptKeyOf = (/** @type {string} */ acct) => `${EF_RC_PREFIX}${acct}`;
export const EF_RC_KEEP_MS = 24 * 60 * 60 * 1000;
export const EF_RC_KEEP = 12; // a day of falls
export const EF_TELL_RETRY_MS = 5000; // a cell whose hub did not answer tells it again this soon
export const EF_LEDGER_PREFIX = 'efl:';
export const EF_SITE_PREFIX = 'efs:';
export const efLedgerKey = (n, px, py) => `${EF_LEDGER_PREFIX}${n}@${px},${py}`;
export const efSiteKey = (n) => `${EF_SITE_PREFIX}${n}`;
export const EF_TICK_MS = 250; // the boss's beat
export const EF_WAVE_TICK_MS = 1000; // the ledger's beat while waves run
export const EF_SAVE_MS = 2000;
export const EF_KEEP_MS = 10 * 60 * 1000; // a finished fall is kept this long past its close
export const EF_SITE_ASK_MS = 5000; // a cell asks the social room again for an unknown site after this long
export const EF_CALLS_MAX = 256;
export const EF_FIGHTERS_MAX = 32;
export const EF_LEDGERS_MAX = 4;
export const EF_SEEN_MAX = 8;
// While the fall beats fast, the rest of the room's alarm runs at most this often (the serpent's SERPENT_REST_MS),
// unless it asked for an earlier beat itself.
export const EF_REST_MS = 5000;
// A fighter's purse, the serpent's shape on the R4.4 reference DPS (bossDpsRef at the boss's level, online lane).
export const EF_HIT_HZ_MAX = 6;
export const EF_HIT_CAP_X = 8;
export const EF_BUCKET_RATE_X = 1.5;
export const EF_BUCKET_DEPTH_X = 20;
// BUNNYFALL (2026-12-09): an account's companions and summons have their own, smaller purse (`ah` words): together they
// add at most a quarter of the reference DPS (a solo Heart is 165 s of it, so they can shorten a solo kill by about a
// fifth), and they never spend the player's own purse.
export const EF_ALLY_HIT_HZ_MAX = 2;
export const EF_ALLY_HIT_CAP_X = 1.5;
export const EF_ALLY_BUCKET_RATE_X = 0.25;
export const EF_ALLY_BUCKET_DEPTH_X = 3;
export const EF_PLAYER_PURSE = Object.freeze({ hz: EF_HIT_HZ_MAX, cap: EF_HIT_CAP_X, rate: EF_BUCKET_RATE_X, depth: EF_BUCKET_DEPTH_X });
export const EF_ALLY_PURSE = Object.freeze({ hz: EF_ALLY_HIT_HZ_MAX, cap: EF_ALLY_HIT_CAP_X, rate: EF_ALLY_BUCKET_RATE_X, depth: EF_ALLY_BUCKET_DEPTH_X });
const UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
const FINISHED = new Set(['held', 'lost', 'faded']);

/**
 * What a blow of `d` by `acct` lands: at most EF_HIT_HZ_MAX blows a second, at most EF_HIT_CAP_X seconds of the
 * reference a blow, from a purse holding EF_BUCKET_DEPTH_X seconds and refilling EF_BUCKET_RATE_X of it a second.
 * `purse` gives other numbers (EF_ALLY_PURSE, for an account's allies, kept in their own `hb`).
 * @param {Record<string, { b: number, bAt: number, r: number, rAt: number }>} hb @param {string} acct
 * @param {number} d @param {number} ref @param {number} now @param {{ hz: number, cap: number, rate: number, depth: number }} [purse]
 */
export function efHitTake(hb, acct, d, ref, now, purse = EF_PLAYER_PURSE) {
  if (!(d > 0) || !(ref > 0)) return 0;
  const { hz, cap, rate, depth } = purse;
  const p = Object.hasOwn(hb, acct) ? hb[acct] : (hb[acct] = { b: depth * ref, bAt: now, r: hz, rAt: now });
  p.r = Math.min(hz, p.r + (Math.max(0, now - p.rAt) / 1000) * hz);
  p.rAt = Math.max(p.rAt, now);
  if (!(p.r >= 1)) return 0;
  p.r -= 1;
  const bucket = Math.min(depth * ref, p.b + (Math.max(0, now - p.bAt) / 1000) * rate * ref);
  const got = Math.floor(Math.max(0, Math.min(d, cap * ref, bucket)));
  p.b = bucket - got;
  p.bAt = Math.max(p.bAt, now);
  return got;
}

const acctOf = (/** @type {any} */ a) => (typeof a.sub === 'string' && a.sub ? a.sub : `id:${a.id}`);
const efId = (/** @type {{ n: number, px: number, py: number }} */ m) => efLedgerKey(m.n, m.px, m.py);
const recSane = (/** @type {any} */ v) => !!v && typeof v === 'object' && v.v === 1 && !!v.led && typeof v.led === 'object' && Number.isSafeInteger(v.led.n)
  && Number.isInteger(v.led.px) && Number.isInteger(v.led.py) && !!v.led.fighters && typeof v.led.fighters === 'object' && !!v.hb && typeof v.hb === 'object' && !!v.rc && typeof v.rc === 'object';
const siteSane = (/** @type {any} */ v, /** @type {number} */ n) => !!v && typeof v === 'object' && v.n === n && Array.isArray(v.calls);
const keepUntil = (/** @type {any} */ rec) => Math.max(engineTimes(rec.led.n).closeAt, rec.led.at) + EF_KEEP_MS;
/** The circle-relative metres the casts are drawn in, from a native pose. */
const localOf = (/** @type {any} */ led, /** @type {any} */ p) => {
  const [cx, cz] = engineNativeOf(led.n, led.px, led.py);
  return { x: Math.round(((p.x - cx) / UNITS_PER_M) * 100) / 100, z: Math.round(((p.z - cz) / UNITS_PER_M) * 100) / 100 };
};
const poseOk = (/** @type {any} */ p) => !!p && !p.dd && Number.isFinite(p.x) && Number.isFinite(p.z);

/** The fall's state as the wire carries it, without the per-socket `me` and `ow`. @param {any} rec */
export function efStateOf(rec) {
  const led = rec.led, b = rec.boss;
  const nf = Object.values(led.fighters).filter((f) => f.in).length;
  const st = { k: 'st', n: led.n, px: led.px, py: led.py, p: EF_PHASES.indexOf(led.ph), at: led.at, w: led.w, wz: Math.min(64, led.wz), lv: led.lv, kn: Math.min(9999, led.kills), nf: Math.min(64, nf) };
  if (!b) return st;
  return { ...st, bp: EF_BOSS_PHASES.indexOf(b.ph), ba: b.at, hp: Math.ceil(b.hp), mx: b.max, sky: b.sky, sp: b.spot, ha: b.hopAt };
}

export class EnginePart {
  /** The switch. A test may stand in for it; the relay reads contentOff.js. @param {number} now */
  _efRuns(now) { return engineFallRuns(now); }
  /** This instance's memory: lost at a restart, rebuilt from storage. */
  _efMem() {
    return (this._ef ??= { leds: new Map(), listed: false, savedAt: new Map(), sig: new Map(), mark: new Map(), minting: new Set(), handed: new Set(), seen: new Map(), sites: new Map(), sitesListed: false, rcTo: new WeakSet(), restAt: 0, mainWants: Infinity, armed: null, telling: new Set(), tellAt: new Map(), noRc: new Bounded(HUB_KEEP_MAX) });
  }
  async _efFrame(ws, a, m) {
    const now = Date.now();
    if (!this._efRuns(now)) return;
    if (!this._spend(ws, now, engineRelayGate, 'efBucket', 'efDrops', 'too many engine frames')) return;
    try { await this._efWord(ws, a, m, now); } catch (e) { console.warn('[ef] word failed', e?.message ?? e); }
  }
  async _efWord(ws, a, m, now) {
    if (!this._efRuns(now)) return;
    const ear = this._efEar(ws, a);
    a = ear.a;
    if (isSocialRoom(a.key)) {
      // One room owns the tally: the bus. A shard's socket carries a `vid`, and dispatch forwards its frames to the
      // bus before any frame runs (dispatch.js), where they arrive on a ShardSocket keyed SOCIAL_ROOM and the bus's
      // sends to it go back down through its shard. A shard never keeps calls of its own.
      if ((m.k === 'call' || m.k === 'site?') && a.key === SOCIAL_ROOM && !isChannelShard(a.key)) await this._efSocialWord(ws, a, m, now);
      else this._junk(ws);
      return;
    }
    if (!isCellRoom(a.key) || m.k === 'call' || m.k === 'site?') { this._junk(ws); return; }
    await this._efCellWord(ws, a, m, now, ear.fresh);
  }
  /** A socket hears `ef` frames only once it has said one: an older client is never sent a kind it cannot read. */
  _efEar(ws, a) {
    const cur = this._all().get(ws) ?? a;
    if (cur.efh) return { a: cur, fresh: false };
    const next = { ...cur, efh: 1 };
    return { a: this._setAttach(ws, next) ? next : cur, fresh: true };
  }
  _efEars() { return [...this._all()].filter(([, b]) => b.id && b.efh); }
  async _efArm(at) {
    try { const had = await this.state.storage.getAlarm(); if (had == null || had > at) { this._efMem().armed = at; await this.state.storage.setAlarm(at); } }
    catch (e) { console.warn('[ef] arm', e?.message ?? e); }
  }
  /**
   * The room's alarm: the fall beats first. While it beats fast (a boss or waves), the rest of the alarm runs at most
   * every EF_REST_MS, or sooner when it last asked for an earlier beat itself, so the other parts' hub calls and
   * storage lists are not run four times a second. The rest's own wish is read back after it runs: an alarm it set
   * for an earlier time is kept and honoured.
   * @param {() => Promise<void>} main @param {number} [now]
   */
  async _efAlarm(main, now = Date.now()) {
    const efAt = await this._efBeat(now);
    const mem = this._efMem();
    const fast = efAt != null && efAt - now <= EF_WAVE_TICK_MS;
    if (fast && now < mem.restAt && !(mem.mainWants <= now)) { await this._efArm(Math.min(efAt, mem.mainWants)); return; }
    try { await main(); } finally {
      mem.restAt = now + EF_REST_MS;
      let wants = null;
      try { wants = await this.state.storage.getAlarm(); } catch { }
      // The fall's own alarm (armed by a word while the rest ran) is not the rest's wish.
      mem.mainWants = Number.isFinite(wants) && wants !== mem.armed ? wants : Infinity;
      if (efAt != null) await this._efArm(efAt);
    }
  }
  /** The alarm's beat: the site tally (social room) and the falls (cell room). Returns when it is next due. */
  async _efBeat(now) {
    if (!this._efRuns(now)) return null;
    let due = Infinity;
    try { due = Math.min(due, await this._efSiteBeat(now)); } catch (e) { console.warn('[ef] site beat', e?.message ?? e); }
    try { due = Math.min(due, await this._efLedgerBeat(now)); } catch (e) { console.warn('[ef] fall beat', e?.message ?? e); }
    return due === Infinity ? null : due;
  }

  // ---- The social room: the site ----

  async _efSitesLoad() {
    const mem = this._efMem();
    if (!mem.sitesListed) {
      const m = await this.state.storage.list({ prefix: EF_SITE_PREFIX, limit: 16 });
      for (const [k, v] of m) {
        const n = Number(k.slice(EF_SITE_PREFIX.length));
        if (!siteSane(v, n)) { await this.state.storage.delete(k); continue; }
        if (!mem.sites.has(n)) mem.sites.set(n, v);
      }
      mem.sitesListed = true;
    }
    return mem.sites;
  }
  async _efSiteOf(n) {
    const sites = await this._efSitesLoad();
    if (sites.has(n)) return sites.get(n);
    const v = await this.state.storage.get(efSiteKey(n));
    const r = siteSane(v, n) ? v : null;
    if (r) sites.set(n, r);
    return r;
  }
  /** The site record, tallied once the omen's first minute is over. Fans the site when it tallies it. */
  async _efSiteRec(n, now) {
    const r = await this._efSiteOf(n);
    if (!r || r.done || !(now >= engineTimes(n).omenAt + EF_CALL_MS)) return { r, told: false };
    r.site = engineTally(r.calls.map(([, px, py, at]) => ({ px, py, at })));
    r.done = 1;
    await this.state.storage.put(efSiteKey(n), r);
    if (!r.site) return { r, told: false };
    const s = JSON.stringify({ t: 'ef', k: 'site', n, px: r.site.px, py: r.site.py });
    for (const [ws] of this._efEars()) this._send(ws, s);
    return { r, told: true };
  }
  async _efSocialWord(ws, a, m, now) {
    if (m.k === 'site?') {
      const { r, told } = await this._efSiteRec(m.n, now);
      if (r?.site && !told) this._send(ws, JSON.stringify({ t: 'ef', k: 'site', n: m.n, px: r.site.px, py: r.site.py }));
      return;
    }
    const t = engineTimes(m.n);
    if (!(now >= t.omenAt && now < t.omenAt + EF_CALL_MS)) return;
    const c = validEngineCall(m);
    if (!c) return;
    // A guest's id is its own choice in the hello, so a guest could vote again with every fresh id: guests do not call.
    if (!(typeof a.sub === 'string' && a.sub)) return;
    const acct = a.sub;
    const r = (await this._efSiteOf(c.n)) ?? { n: c.n, calls: [], site: null, done: 0 };
    if (r.done || r.calls.length >= EF_CALLS_MAX || r.calls.some((e) => e[0] === acct)) return;
    r.calls.push([acct, c.px, c.py, now]);
    this._efMem().sites.set(c.n, r);
    await this.state.storage.put(efSiteKey(c.n), r);
    await this._efArm(t.omenAt + EF_CALL_MS);
  }
  async _efSiteBeat(now) {
    const sites = await this._efSitesLoad();
    let due = Infinity;
    for (const [n, r] of [...sites]) {
      const t = engineTimes(n);
      if (now >= t.closeAt + EF_KEEP_MS) { sites.delete(n); await this.state.storage.delete(efSiteKey(n)); continue; }
      if (!r.done) {
        if (now >= t.omenAt + EF_CALL_MS) await this._efSiteRec(n, now);
        else { due = Math.min(due, t.omenAt + EF_CALL_MS); continue; }
      }
      due = Math.min(due, t.closeAt + EF_KEEP_MS);
    }
    return due;
  }
  /** A cell room asks the social room for a fall's site. @param {Request} request @param {number} [now] */
  async _efSiteInternal(request, now = Date.now()) {
    let body = null;
    try { body = await request.json(); } catch { }
    const n = body?.n;
    if (!this._efRuns(now) || !Number.isSafeInteger(n) || n < 0) return json({ ok: false }, 400);
    const { r } = await this._efSiteRec(n, now);
    return json({ ok: true, site: r?.site ?? null });
  }

  /** A cell room hands the hub a fall's minted receipts. @param {Request} request @param {number} [now] */
  async _efRcInternal(request, now = Date.now()) {
    let body = null;
    try { body = await request.json(); } catch { }
    const at = body ? validEngineCall(body) : null;
    const rc = body?.rc;
    if (!this._efRuns(now) || !at || !rc || typeof rc !== 'object' || Array.isArray(rc)) return json({ ok: false }, 400);
    await this._efReceiptsKeep(at, rc, now);
    return json({ ok: true });
  }
  /** Each signed receipt that is its account's own, for this fall, kept a day under the account and handed at once. */
  async _efReceiptsKeep(at, rc, now) {
    const nowS = Math.floor(now / 1000), fresh = [];
    for (const [acct, r] of Object.entries(rc).slice(0, EF_FIGHTERS_MAX)) {
      const w = validEngineOut({ k: 'rc', r });
      const c = w ? readEngineReceipt(w.r) : null;
      if (c && c.signed && c.s === acct && c.n === at.n && c.px === at.px && c.py === at.py && nowS < c.exp) fresh.push([acct, w.r]);
    }
    if (!fresh.length) return;
    const had = await this.state.storage.get(fresh.map(([acct]) => efReceiptKeyOf(acct)));
    /** @type {Record<string, any>} */
    const puts = {};
    /** @type {Record<string, string>} */
    const hand = {};
    for (const [acct, r] of fresh) {
      const k = efReceiptKeyOf(acct), kept = raidRcLive(had.get(k), now);
      if (kept.some((e) => e.r === r)) continue;
      puts[k] = [...kept, { r, until: now + EF_RC_KEEP_MS }].slice(-EF_RC_KEEP);
      hand[acct] = r;
    }
    if (!Object.keys(puts).length) return;
    this._efMem().noRc.clear();
    await this.state.storage.put(puts);
    for (const [acct, { ws }] of this._efNewest(hand)) this._send(ws, JSON.stringify({ t: 'ef', k: 'rc', r: hand[acct] }));
  }
  /** The hub's hello: my kept receipts, each sent again until its day is over (the claim dedupes). */
  async _efReceiptsTo(ws, sub, now = Date.now()) {
    if (!this._efRuns(now) || typeof sub !== 'string' || !sub) return;
    const no = this._efMem().noRc;
    if (no.has(sub)) return;
    const k = efReceiptKeyOf(sub);
    const v = await this.state.storage.get(k);
    if (v === undefined) { no.set(sub, 1); return; }
    const kept = raidRcLive(v, now);
    if (!kept.length) { await this.state.storage.delete(k); return; }
    if (!Array.isArray(v) || kept.length !== v.length) await this.state.storage.put(k, kept);
    for (const e of kept) this._send(ws, JSON.stringify({ t: 'ef', k: 'rc', r: e.r }));
  }

  // ---- The cell room: the fall ----

  async _efSiteFor(n, now) {
    const mem = this._efMem();
    const seen = mem.seen.get(n);
    if (seen?.site) return seen.site;
    if (seen && now - seen.at < EF_SITE_ASK_MS) return null;
    const rooms = this.env?.ROOMS;
    let site = null;
    if (rooms?.idFromName && rooms?.get) {
      try {
        const res = await rooms.get(rooms.idFromName(SOCIAL_ROOM)).fetch(new Request(`https://relay.internal${EF_INTERNAL_SITE}`, { method: 'POST', body: JSON.stringify({ n }), signal: AbortSignal.timeout(ROOM_CALL_MS) }));
        const got = res?.ok ? await res.json() : null;
        const c = got?.site ? validEngineCall({ n, px: got.site.px, py: got.site.py }) : null;
        site = c && { px: c.px, py: c.py };
      } catch (e) { console.warn('[ef] site ask', e?.message ?? e); }
    }
    mem.seen.set(n, { site, at: now });
    while (mem.seen.size > EF_SEEN_MAX) mem.seen.delete(mem.seen.keys().next().value);
    return site;
  }
  async _efLoad() {
    const mem = this._efMem();
    if (!mem.listed) {
      const m = await this.state.storage.list({ prefix: EF_LEDGER_PREFIX, limit: 4 * EF_LEDGERS_MAX });
      for (const [k, v] of m) {
        if (!recSane(v) || efId(v.led) !== k) { await this.state.storage.delete(k); continue; }
        if (!mem.leds.has(k)) mem.leds.set(k, v);
      }
      mem.listed = true;
    }
    return mem.leds;
  }
  async _efRecOf(id) {
    const leds = await this._efLoad();
    if (leds.has(id)) return leds.get(id);
    const v = await this.state.storage.get(id);
    const rec = recSane(v) && efId(v.led) === id ? v : null;
    if (rec) leds.set(id, rec);
    return rec;
  }
  async _efSave(rec, now) {
    const id = efId(rec.led);
    this._efMem().savedAt.set(id, now);
    await this.state.storage.put(id, rec);
  }
  _efDueOf(rec, now) {
    const ph = rec.led.ph;
    if (FINISHED.has(ph)) return rec.said && !rec.told ? Math.min(now + EF_TELL_RETRY_MS, keepUntil(rec)) : keepUntil(rec);
    // Nobody in yet (or everyone stepped out before the first wave): it only waits to fade.
    if (ph === 'waiting') return Math.max(now, engineTimes(rec.led.n).closeAt);
    if (ph === 'boss') return now + EF_TICK_MS;
    return now + EF_WAVE_TICK_MS;
  }
  /** Enrolled fighters standing in the circle, by account, in the circle's metres. */
  _efAimsOf(led) {
    const by = new Map();
    for (const [, b] of this._all()) {
      if (!b.id || !poseOk(b.pose)) continue;
      const acct = acctOf(b);
      if (by.has(acct) || !Object.hasOwn(led.fighters, acct) || !led.fighters[acct].in) continue;
      if (!engineNear(led.n, led.px, led.py, b.pose.x, b.pose.z, EF_CIRCLE_R)) continue;
      by.set(acct, localOf(led, b.pose));
    }
    return [...by].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)).map(([, p]) => p);
  }
  _efFan(o) {
    const s = JSON.stringify({ t: 'ef', ...o });
    for (const [ws] of this._efEars()) this._send(ws, s);
  }
  _efStTo(ws, b, rec, st = efStateOf(rec)) {
    const acct = acctOf(b), f = Object.hasOwn(rec.led.fighters, acct) ? rec.led.fighters[acct] : null;
    this._send(ws, JSON.stringify({ t: 'ef', ...st, me: f?.in ? 1 : 0, ow: rec.led.owner === acct && f?.in ? 1 : 0 }));
  }
  _efCastsOf(rec) {
    const b = rec.boss;
    if (!b || rec.led.ph !== 'boss') return null;
    if (b.ph === 'sky' && b.casts.length) return b.casts;
    if (b.ph === 'ground' && rec.gc) return [rec.gc];
    return null;
  }
  /** Each sky's casts, and a slam at each ground hop, with their aims filled before anyone hears them. */
  _efCasts(rec) {
    const b = rec.boss, led = rec.led;
    const where = { n: led.n, px: led.px, py: led.py };
    if (b.ph === 'sky' && b.sky !== rec.cs) {
      rec.cs = b.sky;
      const aims = this._efAimsOf(led);
      for (const c of b.casts) if (c.key === 'aimed' || c.key === 'slam') c.aim = aims.length ? aims[gateHash(c.seed, 0xa1) % aims.length] : null;
      this._efFan({ k: 'cast', ...where, casts: b.casts });
    } else if (b.ph === 'ground' && b.hopAt !== rec.hop) {
      rec.hop = b.hopAt;
      const aims = this._efAimsOf(led);
      const seed = gateHash(b.seed, b.hopAt, 0x51a4);
      rec.gc = { key: 'slam', at: b.hopAt, seed, node: (b.spot * 2) % EF_NODES, aim: aims.length ? aims[gateHash(seed, 0xa1) % aims.length] : null };
      this._efFan({ k: 'cast', ...where, casts: [rec.gc] });
    }
  }
  /** Run the fall's clock: the ledger, then the boss it starts, then the fall when the boss is down. */
  _efAdvance(rec, now) {
    const led = rec.led;
    stepEngine(led, now);
    if (led.ph === 'boss' && !rec.boss) {
      rec.boss = newEngineBoss({ lv: led.lv, n: Math.max(1, led.wz), seed: rand32() }, led.at);
      rec.ref = bossDpsRef(led.lv, true);
      rec.hb = {}; rec.ab = {}; rec.cs = 0; rec.hop = 0; rec.gc = null;
    }
    const b = rec.boss;
    if (!b || led.ph !== 'boss') return;
    if (b.ph !== 'fallen') { stepEngineBoss(b, now, skyCasts); this._efCasts(rec); }
    if (b.ph === 'fallen') foldEngineWord(led, null, { k: 'fell' }, now);
  }
  /** Mint receipts once a fall is over, checkpoint, and fan the state if it moved. Returns whether it fanned. */
  async _efSettle(rec, now, force, fan = true) {
    const mem = this._efMem(), led = rec.led, id = efId(led), b = rec.boss;
    const mark = `${led.ph}/${led.w}/${b ? `${b.ph}/${b.sky}/${b.hopAt}` : ''}`;
    const moved = mem.mark.get(id) !== mark;
    mem.mark.set(id, mark);
    if (FINISHED.has(led.ph) && !rec.said) await this._efMint(rec, now);
    else if (force || moved || (!FINISHED.has(led.ph) && now - (mem.savedAt.get(id) ?? -Infinity) >= EF_SAVE_MS)) await this._efSave(rec, now);
    if (rec.said && !mem.handed.has(id)) this._efHand(rec);
    if (rec.said && !rec.told) await this._efTellHub(rec, now);
    // A blow does not fan: the 250 ms beat carries the health. A blow that moves the phase (the boss falls) does.
    if (!fan && !moved) return false;
    const st = efStateOf(rec), sig = JSON.stringify(st);
    if (mem.sig.get(id) === sig) return false;
    mem.sig.set(id, sig);
    for (const [ws, b2] of this._efEars()) this._efStTo(ws, b2, rec, st);
    return true;
  }
  /** One receipt per earning account, stored with the minted marker before any is sent. */
  async _efMint(rec, now) {
    const mem = this._efMem(), led = rec.led, id = efId(led);
    if (rec.said || mem.minting.has(id)) return;
    mem.minting.add(id);
    try {
      const key = await this._receiptKeyOf();
      const nowS = Math.floor(now / 1000);
      /** @type {Record<string, string>} */
      const rc = {};
      for (const e of engineEarned(led)) {
        if (!(e.waves > 0 || e.boss) || e.acct.startsWith('id:')) continue;
        try { rc[e.acct] = await mintEngineReceipt({ n: led.n, px: led.px, py: led.py, s: e.acct, w: Math.min(EF_WAVES, e.waves), b: e.boss ? 1 : 0, exp: nowS + ENGINE_RECEIPT_TTL_S }, key, { subtle: crypto.subtle, nowS }); }
        catch (err) { console.warn('[ef] receipt refused', err?.message ?? err); }
      }
      rec.rc = rc;
      rec.said = true;
      rec.told = !Object.keys(rc).length; // the hub is told the receipts (_efTellHub); none, nothing to tell
      await this._efSave(rec, now);
    } finally { mem.minting.delete(id); }
  }
  /** Each account of `rc`'s newest socket here. @param {Record<string, string>} rc */
  _efNewest(rc) {
    const newest = new Map();
    for (const [ws, b] of this._all()) {
      if (!b.id) continue;
      const acct = acctOf(b);
      if (!Object.hasOwn(rc, acct)) continue;
      const had = newest.get(acct);
      if (!had || (b.since ?? 0) >= (had.b.since ?? 0)) newest.set(acct, { ws, b });
    }
    return newest;
  }
  /** Each earner's newest socket here is handed its receipt. */
  _efHand(rec) {
    this._efMem().handed.add(efId(rec.led));
    const sent = this._efMem().rcTo;
    for (const [acct, { ws }] of this._efNewest(rec.rc)) { sent.add(ws); this._send(ws, JSON.stringify({ t: 'ef', k: 'rc', r: rec.rc[acct] })); }
  }
  /** The receipts go to the hub (as Starfall's and the serpent's), at most every EF_TELL_RETRY_MS until it answers. */
  async _efTellHub(rec, now) {
    const mem = this._efMem(), led = rec.led, id = efId(led);
    if (rec.told || !rec.said || mem.telling.has(id) || now - (mem.tellAt.get(id) ?? -Infinity) < EF_TELL_RETRY_MS) return;
    mem.telling.add(id);
    mem.tellAt.set(id, now);
    try {
      const rooms = this.env?.ROOMS;
      let ok = true;
      if (rooms?.idFromName && rooms?.get) {
        try {
          const res = await rooms.get(rooms.idFromName(SOCIAL_ROOM)).fetch(new Request(`https://relay.internal${EF_INTERNAL_RC}`, { method: 'POST', body: JSON.stringify({ n: led.n, px: led.px, py: led.py, rc: rec.rc }), signal: AbortSignal.timeout(ROOM_CALL_MS) }));
          ok = !!res?.ok;
        } catch (e) { console.warn('[ef] hub receipts', e?.message ?? e); ok = false; }
      }
      if (!ok) return;
      rec.told = true;
      await this._efSave(rec, now);
    } finally { mem.telling.delete(id); }
  }
  _efHit(rec, acct, d, now) {
    const led = rec.led, b = rec.boss;
    if (led.ph !== 'boss' || !b || !engineBossHurts(b)) return false;
    if (!Object.hasOwn(led.fighters, acct) || !led.fighters[acct].in) return false;
    foldEngineWord(led, acct, { k: 'here' }, now);
    const got = efHitTake(rec.hb, acct, d, rec.ref, now);
    if (!(got > 0)) return false;
    engineBossTake(b, got);
    if (b.ph === 'fallen') foldEngineWord(led, null, { k: 'fell' }, now);
    return true;
  }
  /** An enrolled fighter's companions and summons strike the Heart: their own purse (`rec.ab`), no presence, no credit. */
  _efAllyHit(rec, acct, d, now) {
    const led = rec.led, b = rec.boss;
    if (led.ph !== 'boss' || !b || !engineBossHurts(b)) return false;
    if (!Object.hasOwn(led.fighters, acct) || !led.fighters[acct].in) return false;
    const purse = rec.ab && typeof rec.ab === 'object' ? rec.ab : (rec.ab = {});
    const got = efHitTake(purse, acct, d, rec.ref, now, EF_ALLY_PURSE);
    if (!(got > 0)) return false;
    engineBossTake(b, got);
    if (b.ph === 'fallen') foldEngineWord(led, null, { k: 'fell' }, now);
    return true;
  }
  async _efCellWord(ws, a, m, now, fresh) {
    if (junkOutsideCover(this, ws, a, worldRoom(m.px, m.py))) return;
    if (a.ly) return;
    const t = engineTimes(m.n);
    if (!(now >= t.fallAt)) return;
    const acct = acctOf(a);
    if (acct === '__proto__') return;
    const near = poseOk(a.pose) && engineNear(m.n, m.px, m.py, a.pose.x, a.pose.z, EF_CIRCLE_R + 2);
    const id = efId(m);
    let rec = await this._efRecOf(id), made = false;
    if (!rec) {
      if (m.k !== 'in' || !near || !(now < t.closeAt)) return;
      const site = await this._efSiteFor(m.n, now);
      if (!site || site.px !== m.px || site.py !== m.py) return;
      const leds = await this._efLoad();
      // Another word may have made the record while the site was asked (the input gate opens at every await): join it.
      rec = leds.get(id) ?? null;
      if (!rec) {
        if (leds.size >= EF_LEDGERS_MAX) return;
        rec = { v: 1, led: newEngineLedger({ n: m.n, px: m.px, py: m.py }, now), boss: null, ref: 0, hb: {}, ab: {}, cs: 0, hop: 0, gc: null, rc: {}, said: false, told: false };
        leds.set(id, rec);
        made = true;
      }
    }
    this._efAdvance(rec, now);
    const led = rec.led;
    let moved = false;
    if (m.k === 'in') {
      // The verified character level whenever the relay has one: a client never picks easier waves.
      const lv = Number.isSafeInteger(a.cl) && a.cl >= 1 ? a.cl : m.lv;
      const full = !Object.hasOwn(led.fighters, acct) && Object.keys(led.fighters).length >= EF_FIGHTERS_MAX;
      if (near && !full) moved = foldEngineWord(led, acct, { k: 'in', lv }, now);
    } else if (m.k === 'here') { if (near) foldEngineWord(led, acct, { k: 'here' }, now); }
    else if (m.k === 'hit') { if (near) this._efHit(rec, acct, m.d, now); }
    else if (m.k === 'ah') { if (near) this._efAllyHit(rec, acct, m.d, now); }
    else moved = foldEngineWord(led, acct, m.k === 'out' ? { k: 'out' } : { k: m.k, w: m.w }, now);
    if (made && !moved) { (await this._efLoad()).delete(id); return; }
    this._efAdvance(rec, now);
    const blow = m.k === 'hit' || m.k === 'ah';
    const fanned = await this._efSettle(rec, now, made || moved, !blow);
    if (!blow && !fanned) this._efStTo(ws, a, rec);
    const casts = fresh ? this._efCastsOf(rec) : null;
    if (casts) this._send(ws, JSON.stringify({ t: 'ef', k: 'cast', n: led.n, px: led.px, py: led.py, casts }));
    const mem = this._efMem();
    if (rec.said && Object.hasOwn(rec.rc, acct) && !mem.rcTo.has(ws)) { mem.rcTo.add(ws); this._send(ws, JSON.stringify({ t: 'ef', k: 'rc', r: rec.rc[acct] })); }
    await this._efArm(this._efDueOf(rec, now));
  }
  async _efLedgerBeat(now) {
    const leds = await this._efLoad();
    const mem = this._efMem();
    let due = Infinity;
    for (const [id, rec] of [...leds]) {
      // Only a finished fall expires; a live one ends by the ledger law (EF_LOST_MS from its first wave).
      if (FINISHED.has(rec.led.ph) && now >= keepUntil(rec)) {
        leds.delete(id); mem.sig.delete(id); mem.mark.delete(id); mem.savedAt.delete(id); mem.handed.delete(id); mem.tellAt.delete(id);
        await this.state.storage.delete(id);
        continue;
      }
      this._efAdvance(rec, now);
      await this._efSettle(rec, now, false);
      due = Math.min(due, this._efDueOf(rec, now));
    }
    return due;
  }
}
