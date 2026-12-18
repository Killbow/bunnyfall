// @ts-check
// Players on the map: the hub hands every player's public where note (wire.js wherePublic) to everyone online, so
// each map can draw the other players where they are. The note itself is the party pose the hub already keeps on
// the socket (`pm`, frames/party.js); this module only fans its public part, says it to a newcomer, and takes it
// away when the player leaves or hides.
import { wherePublic, badged } from '../../src/net/wire.js';
import { NOTE_STALE_MS } from '../../src/net/staffFollow.js';

/** A changed note goes out no sooner than this after the last one from the same player. */
export const WHERE_FAN_MIN_MS = 1000;
/** The same note again, so a still player stays drawn on maps that only keep a note for NOTE_STALE_MS. */
export const WHERE_FAN_STILL_MS = 60_000;
/** Notes said to a newcomer at most. */
export const WHERE_HELLO_MAX = 256;

/** @typedef {{ _attach: (ws: any) => any, _all: () => Iterable<[any, any]>, _send: (ws: any, s: string) => boolean, _fanAllBut: (skip: any, id: string, out: string) => void, _dead: Set<any>, _gone: Set<any>, _whereSaid?: Map<string, { s: string, at: number }> }} WhereRoom */

/** @param {any} a @param {any} p */
const frameOf = (a, p) => badged({ t: 'wh', id: a.id, sub: a.sub ?? null, acct: a.acct ?? null, name: a.name ?? null, p }, a);

/** Called after a party pose was kept on the socket. @param {WhereRoom} room @param {any} a the socket's attachment @param {any} p the pose @param {number} now */
export function whereNoted(room, a, p, now) {
  if (!a?.id) return false;
  const said = (room._whereSaid ??= new Map());
  const last = said.get(a.id);
  const pub = a.hid ? null : wherePublic(p);
  if (!pub) {
    if (!last) return false;
    said.delete(a.id);
    room._fanAllBut(null, a.id, JSON.stringify(frameOf(a, null)));
    return true;
  }
  const s = JSON.stringify(pub);
  if (last && (last.s === s ? now - last.at < WHERE_FAN_STILL_MS : now - last.at < WHERE_FAN_MIN_MS)) return false;
  said.set(a.id, { s, at: now });
  room._fanAllBut(null, a.id, JSON.stringify(frameOf(a, pub)));
  return true;
}

/** Every fresh public note, to a socket that just said hello. @param {WhereRoom} room @param {any} ws @param {number} now */
export function whereHello(room, ws, now) {
  const me = room._attach(ws);
  let n = 0;
  for (const [w, b] of room._all()) {
    if (w === ws || !b?.id || b.id === me?.id || b.hid || !b.pm || room._dead.has(w) || room._gone.has(w)) continue;
    if (!(now - b.pm.at <= NOTE_STALE_MS)) continue;
    const pub = wherePublic(b.pm);
    if (!pub) continue;
    room._send(ws, JSON.stringify({ ...frameOf(b, pub), ag: Math.max(0, Math.floor((now - b.pm.at) / 1000)) }));
    if (++n >= WHERE_HELLO_MAX) break;
  }
  return n;
}

/** The player's last socket left: their mark comes off every map. @param {WhereRoom} room @param {any} ws @param {any} a */
export function whereLeft(room, ws, a) {
  if (!a?.id || !room._whereSaid?.has(a.id)) return false;
  room._whereSaid.delete(a.id);
  room._fanAllBut(ws, a.id, JSON.stringify(frameOf(a, null)));
  return true;
}
