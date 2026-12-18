// @ts-check
// Players on the map: every other player's public where note, as the hub hands them out (net/wire.js
// validWhereFrame, server/src/whereFan.js), and the rows the maps draw from them and from the region's traveller
// marks (travel/travellerMarks.js).
import { NOTE_STALE_MS } from './staffFollow.js';
import { travellerMarkOf } from '../travel/travellerMarks.js';

/** @typedef {{ id: string|null, sub: string|null, acct: string|null, name: string, p: any, gt: string|null, lv: number|null, at: number }} WhereNote */

export function createWhereBook() {
  /** @type {Map<string, WhereNote>} */
  const notes = new Map();
  const keyOf = (f) => f?.id ?? f?.sub ?? null;
  return {
    /** @param {any} f a validWhereFrame @param {number} now */
    put(f, now) {
      const k = keyOf(f);
      if (!k) return;
      if (!f.p) { notes.delete(k); return; }
      const age = Number.isFinite(f.ag) && f.ag > 0 ? f.ag * 1000 : 0;
      notes.set(k, { id: f.id ?? null, sub: f.sub ?? null, acct: f.acct ?? null, name: String(f.name ?? ''), p: f.p, gt: f.gt ?? null, lv: f.lv ?? null, at: now - age });
    },
    clear() { notes.clear(); },
    /** @param {number} now @returns {WhereNote[]} */
    live(now) {
      const out = [];
      for (const [k, n] of notes) { if (now - n.at > NOTE_STALE_MS) notes.delete(k); else out.push(n); }
      return out;
    },
    get size() { return notes.size; },
  };
}

/** A where note's portrait look: the full look when the player is near enough to be drawn, else the note's own
 *  race, face and paperdoll. @param {any} p @param {any} [full] */
export function noteLook(p, full = null) {
  if (full && typeof full === 'object') return full;
  if (!p) return null;
  return { race: p.race ?? 'Breton', gender: p.gender === 'female' ? 'female' : 'male', faceIndex: p.face ?? 0, ...(p.dr ? { dr: p.dr } : {}), ...(p.sk ? { sk: p.sk } : {}), items: [] };
}

/** The 256ths inside the map pixel: the exact spot outdoors, the middle of the pixel indoors or without one. @param {any} p */
export function notePixel(p) {
  if (p.in === 0 && Number.isFinite(p.wx) && Number.isFinite(p.wz)) {
    const m = travellerMarkOf({ x: p.wx, z: p.wz });
    if (m.px === p.px && m.py === p.py) return { px: m.px, py: m.py, fx: m.fx, fy: m.fy };
  }
  return { px: p.px, py: p.py, fx: 128, fy: 128 };
}

/**
 * Every other player the maps draw: the hub's notes first, then the region's marks for anyone the hub has not
 * named. Party members are left out, since the party marks draw them.
 * @param {{ where?: { live: (now: number) => WhereNote[] }|null, region?: { live: (now: number) => any[] }|null, now: number,
 *   inParty?: (acct: string|null) => boolean, accountOfPeer?: (id: string) => string|null, kinOf?: (row: { id: string|null, gt: string|null }) => string|null,
 *   lookOf?: (id: string|null) => any, isShip?: (p: any) => boolean }} o
 */
export function mapPlayerRows({ where = null, region = null, now, inParty = () => false, accountOfPeer = () => null, kinOf = () => null, lookOf = () => null, isShip = () => false }) {
  const out = [];
  const ids = new Set(), subs = new Set();
  for (const n of where?.live(now) ?? []) {
    if (n.id) ids.add(n.id);
    if (n.sub) subs.add(n.sub);
    if (inParty(n.acct)) continue;
    out.push({ id: n.id ?? n.sub, sub: n.sub, name: n.name, ...notePixel(n.p), h: 0, m: 0, tv: 0, ship: false, in: n.p.in, loc: n.p.loc ?? '',
      kin: kinOf({ id: n.id, gt: n.gt }), lv: n.lv ?? null, look: noteLook(n.p, lookOf(n.id)) });
  }
  for (const t of region?.live(now) ?? []) {
    if (ids.has(t.id) || (t.sub && subs.has(t.sub)) || inParty(accountOfPeer(t.id))) continue;
    out.push({ id: t.id, sub: t.sub ?? null, name: t.name, ...t.p, ship: isShip(t.p), in: 0, loc: '', kin: kinOf({ id: t.id, gt: t.gt }), lv: t.lv ?? null, look: lookOf(t.id) ?? null });
  }
  return out;
}
