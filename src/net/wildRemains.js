// @ts-check
// Client side of the room's remains: the room alone grants a take, and a take is never a copy.
// The window moves a record into the pack; this book lifts it back out and asks the room, which answers got or no.
import { WILD_REMAINS_ITEMS_MAX } from './wire.js';
import { WILD_TEXT } from '../world/wildZone.js';
import { goldStack, isGoldPieces } from '../items/inventory.js';
import { GOLD_INT_MAX } from '../items/itemLaw.js';

export const WILD_PILE_ICON = Object.freeze({ archive: 216, record: 0 });
export const WILD_NO_STORE = Object.freeze({ kg: 0, name: 'These remains' });

/**
 * @param {object} o
 * @param {(data: any, room?: string|null) => boolean} o.send
 * @param {() => any} o.pool
 * @param {(p: number[]) => number[]} o.toScene
 * @param {(rec: { os: string|null, oid: string|null }) => boolean} o.mine
 * @param {() => any[]} o.pack
 * @param {(list: any[]) => any[]|null} o.mint
 * @param {(list: any[], item: any) => any} o.addItem
 * @param {(a: any, b: any) => boolean} o.stacksWith
 * @param {(item: any) => void} [o.unequip]
 * @param {(n: number) => number} [o.unpurse]
 * @param {(rec: any) => boolean} [o.canTake]
 * @param {(text: string) => void} [o.say]
 * @param {() => number} [o.now]
 * @param {(item: any) => string} [o.nameOf]
 * @param {() => string|null} [o.me]
 * @param {(cr: string, at: { r: string, i: number, rec: any }) => void} [o.collect]
 */
export function createWildRemains({ send, pool, toScene, mine, pack, mint, addItem, stacksWith, unequip = () => {}, unpurse = () => 0, canTake = () => true, say = () => {}, now = () => Date.now(), nameOf = () => 'it', me = () => null, collect = () => {} }) {
  /** @type {Map<string, any>} */
  const recs = new Map();
  let rooms = new Set();
  let poolNow = null;
  // The room answers takes in order, so each record's counts in flight are queued in the order asked.
  /** @type {Map<string, number[]>} */
  const asked = new Map();
  const ask = (/** @type {string} */ key, /** @type {number} */ n) => { const l = asked.get(key); if (l) l.push(n); else asked.set(key, [n]); };
  const answered = (/** @type {string} */ key) => { const l = asked.get(key); if (!l) return; l.shift(); if (!l.length) asked.delete(key); };
  const inFlight = (/** @type {string} */ r, /** @type {number} */ i) => (asked.get(`${r}:${i}`) ?? []).reduce((a, n) => a + n, 0);
  const countOf = (/** @type {any} */ it) => Math.max(1, it?.stackCount ?? 1);
  // Coin piles mint by count up to GOLD_INT_MAX: the service's order has already vouched for them.
  const mintOne = (/** @type {any} */ r) => {
    if (!isGoldPieces(r)) return mint([r])?.[0] ?? null;
    const n = r.stackCount ?? 1;
    return Number.isSafeInteger(n) && n >= 1 && n <= GOLD_INT_MAX ? goldStack(n) : null;
  };

  const unseed = (rec) => {
    if (rec.pile) { try { rec.poolOf?.removePile(rec.pile); } catch { } }
    rec.pile = null; rec.poolOf = null; rec.seen = new Map();
  };
  const seed = (rec) => {
    settle(rec);
    unseed(rec);
    const p = poolNow;
    if (!p || rec.items.every((it) => it == null)) return;
    if (!canTake(rec)) return;
    const live = [];
    const seen = new Map();
    for (let i = 0; i < rec.items.length; i++) {
      const r = rec.items[i];
      // The killer's piece is never a pile; it arrives through askMine.
      if (!r || i === rec.wi) continue;
      const n = countOf(r) - inFlight(rec.r, i);
      const minted = n > 0 ? mintOne(r) : null;
      if (!minted) continue;
      if (n !== countOf(minted)) minted.stackCount = n;
      live.push(minted);
      seen.set(minted, { i, n });
    }
    if (!live.length) return;
    // The pile sits a fixed step beside the body, the same for every client.
    const f0 = toScene(rec.p);
    const feet = [f0[0] + 1.8, f0[1], f0[2] + 1.2];
    const pile = p.seedPile(live, feet, WILD_PILE_ICON, null, null, { unsaved: true, owner: 'wild' });
    pile.noStore = WILD_NO_STORE;
    pile.wild = { r: rec.r, name: rec.nm, mine: rec.mine };
    pile.label = rec.mine ? WILD_TEXT.mine : WILD_TEXT.remainsName(rec.nm);
    rec.pile = pile; rec.poolOf = p; rec.seen = seen;
  };
  const lift = (item, n) => {
    const list = pack() ?? [];
    let left = n;
    const at = list.indexOf(item);
    if (at >= 0) {
      const have = Math.max(1, item.stackCount ?? 1);
      if (have <= left) { try { unequip(item); } catch { } list.splice(at, 1); left -= have; }
      else { item.stackCount = have - left; left = 0; }
    }
    for (let i = list.length - 1; i >= 0 && left > 0; i--) {
      const held = list[i];
      if (held === item || !stacksWith(held, item)) continue;
      const have = Math.max(1, held.stackCount ?? 1);
      if (have <= left) { try { unequip(held); } catch { } list.splice(i, 1); left -= have; }
      else { held.stackCount = have - left; left = 0; }
    }
    if (left > 0 && item?.group === 'Currency') left -= unpurse(left);
  };
  const settle = (rec) => {
    if (!rec.pile || rec.pile.dead) return;
    for (const [obj, info] of [...rec.seen]) {
      const there = rec.pile.items.includes(obj);
      const cur = there ? Math.max(0, obj.stackCount ?? 1) : 0;
      if (cur >= info.n) continue;
      const k = info.n - cur;
      lift(obj, k);
      if (!send({ k: 'take', r: rec.r, i: info.i, n: k }, rec.room)) {
        // An ask that never left goes back on the pile as it was.
        obj.stackCount = info.n > 1 || obj.stackCount != null ? info.n : obj.stackCount;
        if (!there) rec.pile.items.push(obj);
        continue;
      }
      ask(`${rec.r}:${info.i}`, k);
      info.n = cur;
      if (!there) rec.seen.delete(obj);
    }
  };
  // The pile count is the room count minus takes in flight, so an rm after a take's got is not subtracted twice.
  const follow = (rec, i) => {
    if (!rec.pile || rec.pile.dead) return;
    const want = (rec.items[i] ? countOf(rec.items[i]) : 0) - inFlight(rec.r, i);
    for (const [obj, info] of rec.seen) {
      if (info.i !== i) continue;
      if (want > 0) { if (want !== info.n) { obj.stackCount = want; info.n = want; } }
      else { const at = rec.pile.items.indexOf(obj); if (at >= 0) rec.pile.items.splice(at, 1); rec.seen.delete(obj); }
      break;
    }
    if (!rec.pile.items.length) unseed(rec);
  };

  const saidIds = new Set();
  // A collect is handed to the host once per remains, however often the room repeats it.
  const collected = new Set();
  const askMine = (/** @type {any} */ rec) => {
    const it = rec.wk && rec.wk === me() ? rec.items[rec.wi] : null;
    const key = `${rec.r}:${rec.wi}`;
    if (it && !asked.has(key) && send({ k: 'take', r: rec.r, i: rec.wi, n: countOf(it) }, rec.room)) ask(key, countOf(it));
  };

  const book = {
    list() { return [...recs.values()].filter((r) => r.items.some(Boolean)).map((r) => ({ r: r.r, p: r.p, nm: r.nm, mine: r.mine, until: r.until })); },
    has(r) { return recs.has(r) || saidIds.has(r); },
    mineHere() { return book.list().filter((r) => r.mine); },
    hasMine() { for (const r of recs.values()) if (r.mine && r.items.some(Boolean)) return true; return false; },
    setRoom(key) { book.setRooms(key == null ? [] : [key]); },
    setRooms(keys) {
      const next = new Set((keys ?? []).filter((k) => k != null));
      if (next.size === rooms.size && [...next].every((k) => rooms.has(k))) return;
      rooms = next;
      for (const rec of [...recs.values()]) {
        if (rooms.has(rec.room)) continue;
        unseed(rec); recs.delete(rec.r);
        for (const k of [...asked.keys()]) if (k.startsWith(`${rec.r}:`)) asked.delete(k);
      }
    },
    setPool(p) {
      if (p === poolNow) return;
      poolNow = p;
      for (const rec of recs.values()) seed(rec);
    },
    onWord(w, from = rooms.size === 1 ? [...rooms][0] : null) {
      if (w.k === 'ri') {
        let rec = recs.get(w.r);
        if (!rec) {
          rec = { r: w.r, room: from, p: w.p, nm: w.nm, os: w.os, oid: w.oid, until: now() + w.ttl, items: [], end: 0, pile: null, poolOf: null, seen: new Map(), mine: false, wk: typeof w.wk === 'string' ? w.wk : null, wi: Number.isInteger(w.wi) ? w.wi : -1 };
          rec.mine = !!mine(rec);
          recs.set(w.r, rec);
        }
        for (let k = 0; k < w.items.length && w.off + k < WILD_REMAINS_ITEMS_MAX; k++) rec.items[w.off + k] = w.items[k] ?? null;
        rec.end = w.end;
        rec.until = now() + w.ttl;
        saidIds.add(w.r);
        if (saidIds.size > 64) saidIds.delete(saidIds.values().next().value);
        seed(rec);
        askMine(rec);
        return;
      }
      const rec = recs.get(w.r);
      if (w.k === 'gone') { if (rec) { unseed(rec); recs.delete(w.r); } return; }
      if (w.k === 'rm') {
        if (!rec || !rec.items[w.i]) return;
        settle(rec);
        const it = rec.items[w.i];
        const stack = countOf(it);
        if (w.n >= stack) rec.items[w.i] = null; else rec.items[w.i] = { ...it, stackCount: stack - w.n };
        follow(rec, w.i);
        return;
      }
      answered(`${w.r}:${w.i}`);
      if (w.k === 'cr') {
        const it = rec && w.i === rec.wi && rec.wk === me() ? rec.items[w.i] : null;
        if (rec && w.i === rec.wi && rec.wk === me()) rec.items[w.i] = null;
        if (!collected.has(w.r)) {
          collected.add(w.r);
          if (collected.size > 64) collected.delete(collected.values().next().value);
          try { collect(w.cr, { r: w.r, i: w.i, rec: it }); } catch { }
        }
        return;
      }
      if (w.k === 'got') {
        if (rec && w.i === rec.wi && rec.wk === me()) rec.items[w.i] = null;
        const item = mintOne(w.it);
        if (item) { addItem(pack(), item); say(`You take ${nameOf(item)}.`); }
      } else if (w.k === 'no') {
        say('Someone took that first.');
      }
    },
    tick() {
      const t = now();
      for (const rec of [...recs.values()]) {
        if (t >= rec.until) { unseed(rec); recs.delete(rec.r); continue; }
        askMine(rec);
        if (!rec.pile || rec.pile.dead) { rec.pile = null; if (poolNow && rec.items.some(Boolean)) seed(rec); continue; }
        settle(rec);
      }
    },
    clear() { for (const rec of recs.values()) unseed(rec); recs.clear(); asked.clear(); rooms = new Set(); },
  };
  return book;
}
