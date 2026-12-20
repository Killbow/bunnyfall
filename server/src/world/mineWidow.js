// BUNNYFALL (2026-12-03, cavern boss): THE RELAY RUNS VASKARRA (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md),
// the part of a mine's room (server/src/world/mine.js) that keeps her fight. Who is in the den is memory (`_mnDen`):
// each page says so about once a second (`den`), and a lost entry comes back with its next word. Her timeline lives in
// the mine's state (`boss`, src/net/mine/mineWidowOps.js): the room's alarm steps it at each phase end and the minute's
// tick keeps `seen` fresh, so an empty mine puts her back to sleep after five minutes. At her kill each paid account's
// receipt is minted and saved in `boss.rc` before any is sent; it is handed again at that account's hello while it
// stands, and never minted twice. A fanned state carries the relay clock (`boss.now`) and never the receipts.
import { stepMine } from '../../../src/net/mine/mineBrain.js';
import { mineLayout, mineIsRich } from '../../../src/net/mine/mineLayout.js';
import { WIDOW } from '../../../src/net/mine/mineWidowLaw.js';
import { mintWidowReceipt, readWidowReceipt } from '../../../src/net/mine/mineWidowReceipt.js';
import { ID_RE } from '../../../src/net/identityToken.js';

/** Who a socket is to her: its account, or a guest's socket id marked so it can never be an account. */
export const widowByOf = (/** @type {any} */ a) => (typeof a?.sub === 'string' && a.sub ? a.sub : `~${String(a?.id ?? '')}`);
const PARTS = 5;
// a receipt this close to running out is minted afresh at its account's hello (the service pays a kill once anyway)
const RECEIPT_FRESH_S = 3600;

export class MineWidowPart {
  _mnDenMap() { return (this._mnDen ??= new Map()); }
  /** The players heard in the den within WIDOW.presentMs of `now`, with their last spots. */
  _mnPresent(now) {
    const out = [];
    for (const [by, p] of this._mnDenMap()) {
      if (now - p.at < WIDOW.presentMs) out.push({ by, x: p.x, z: p.z });
      else if (now - p.at > 60_000) this._mnDen.delete(by);
    }
    return out;
  }
  /** Earlier-only: the alarm rings at her next phase end while she is up. */
  async _mnWidowArm(st) {
    const b = st?.boss;
    if (!b || b.ph === 'sleep' || b.ph === 'dead') return;
    try { const had = await this.state.storage.getAlarm(); if (had == null || had > b.u) await this.state.storage.setAlarm(b.u); }
    catch (e) { console.warn('[mine] widow arm', e?.message ?? e); }
  }
  /** Whether anyone is in the mine at all (the empty reset counts the room's sockets, not the den). */
  _mnAnyone() {
    for (const [, b] of this._all()) if (b?.id) return true;
    return false;
  }
  /**
   * A word of hers (`den`, `bp`) from socket `ws`, after the mine's own checks (plan, seal clock, rate).
   * @returns {Promise<void>}
   */
  async _mnWidowWord(ws, a, w, st, now) {
    const by = widowByOf(a), bpAt = (this._mnBpAt ??= new Map());
    let op;
    if (w.k === 'den') op = { op: 'den', by, x: w.x, z: w.z, ms: now };
    else {
      // the gap is the account's, whichever of its sockets claims
      if (now - (bpAt.get(by) ?? -Infinity) < WIDOW.gapMs) { this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'slow' })); return; }
      op = { op: 'bp', by, p: w.p, n: w.n, ms: now, present: this._mnPresent(now).map((p) => p.by) };
    }
    const r = stepMine(st, op, Math.floor(now / 1000));
    if (r.error) { if (w.k === 'bp') this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: r.error })); return; }
    // a den word is presence only once the law has judged it in the den
    if (w.k === 'den') this._mnDenMap().set(by, { x: w.x, z: w.z, at: now });
    else bpAt.set(by, now);
    if (r.state === st) return;
    await this._mnSave(r.state);
    this._mnFan(r.state, r.events);
    if (r.paid) await this._mnWidowPay(r.state);
    await this._mnWidowArm(r.state);
  }
  /** The alarm's turn: her phase end first (stepped, saved, fanned, the next armed), then the rest of the room's. */
  async _mnWidowAlarm(main) {
    try {
      if (this._mn === undefined) this._mn = (await this.state.storage.get('mine')) ?? null;
      const st = this._mn, now = this._mnNow();
      if (st?.boss && st.boss.ph !== 'sleep' && st.boss.ph !== 'dead' && st.boss.u <= now && !(st.sealedUntil > 0)) {
        const r = stepMine(st, { op: 'widow', ms: now, present: this._mnPresent(now), anyone: this._mnAnyone() }, Math.floor(now / 1000));
        if (!r.error) { await this._mnSave(r.state); this._mnFan(r.state, r.events); }
      }
    } catch (e) { console.warn('[mine] widow beat', e?.message ?? e); }
    try { await main(); } finally { await this._mnWidowArm(this._mn); }
  }
  /** The minute's beat (from the mine's tick): `seen` kept fresh while anyone is in, her empty reset when nobody is. */
  _mnWidowBeat(st, now, anyone) {
    if (!st?.boss || st.boss.ph === 'dead' || st.sealedUntil > 0) return { state: st, events: [] };
    const r = stepMine(st, { op: 'widow', ms: now, present: this._mnPresent(now), anyone }, Math.floor(now / 1000));
    return r.error ? { state: st, events: [] } : r;
  }
  /** At the kill: a receipt for each paid account that has none yet (and `stale`, run out), saved before any is sent,
   *  then handed. */
  async _mnWidowPay(st, stale = /** @type {string[]} */ ([])) {
    const b = st?.boss;
    if (!b || b.ph !== 'dead') return;
    const owed = b.paid.filter((by) => ID_RE.test(by) && (!Object.hasOwn(b.rc ?? {}, by) || stale.includes(by)));
    if (owed.length) {
      const L = mineLayout(st.mine, st.reset), now = this._mnNow(), nowS = Math.floor(now / 1000), key = await this._receiptKeyOf();
      const kill = { m: st.mine, z: st.reset, d: Math.max(0, Math.min(PARTS, L.den?.s ?? 0)), rich: mineIsRich(st.mine, st.reset) ? 1 : 0 };
      const rc = { ...(b.rc ?? {}) };
      for (const u of owed) {
        const p = Math.min(PARTS, [...Array(PARTS).keys()].filter((i) => (b.pm?.[u] ?? 0) & (1 << i)).length);
        try { rc[u] = await mintWidowReceipt({ ...kill, u, p }, key, { subtle: crypto.subtle, nowS }); }
        catch (e) { console.warn('[mine] widow receipt refused', e?.message ?? e); }
      }
      await this._mnSave({ ...st, boss: { ...b, rc } });
    }
    const rc = this._mn?.boss?.rc ?? {};
    for (const [ws, att] of this._all()) if (att?.id && typeof att.sub === 'string' && Object.hasOwn(rc, att.sub)) this._send(ws, JSON.stringify({ t: 'mn', k: 'rc', r: rc[att.sub] }));
  }
  /** At a hello: a receipt lost to a restart is minted, one run out (or near it) is minted afresh, and this socket's
   *  account is handed its own. */
  async _mnWidowHello(ws, a, st) {
    const b = st?.boss;
    if (!b || b.ph !== 'dead') return;
    const sub = typeof a.sub === 'string' ? a.sub : '';
    const mine = sub && Object.hasOwn(b.rc ?? {}, sub) ? readWidowReceipt(b.rc[sub]) : null;
    const stale = mine && mine.e - Math.floor(this._mnNow() / 1000) < RECEIPT_FRESH_S ? [sub] : [];
    if (stale.length || b.paid.some((by) => ID_RE.test(by) && !Object.hasOwn(b.rc ?? {}, by))) {
      // minting hands every paid socket here its receipt; this one is among them
      await this._mnWidowPay(st, stale);
      return;
    }
    if (sub && Object.hasOwn(b.rc ?? {}, sub)) this._send(ws, JSON.stringify({ t: 'mn', k: 'rc', r: b.rc[sub] }));
  }
}
