// @ts-check
import { OnlineSession } from './online.js';
import { cellRoomOfWire } from './wire.js';
import { validHccRecord, HCC_WIRE_KIND } from '../travel/horseCartWire.js';
import { thrownRecord } from '../travel/wagonWarden.js';
import { hasWagonRoom } from '../travel/wagonKinds.js';

import { CARAVAN_STANDS_NATIVES } from '../travel/caravanRoom.js';
export { CARAVAN_STANDS_NATIVES };

export function caravanStands(raw, at) {
  const w = raw == null ? null : validHccRecord(raw)?.w;
  return !!w && w.kind === HCC_WIRE_KIND.Deployed && hasWagonRoom(w.model) && Array.isArray(at)
    && Math.abs(w.position[0] - at[0]) <= CARAVAN_STANDS_NATIVES && Math.abs(w.position[2] - at[2]) <= CARAVAN_STANDS_NATIVES;
}

export const caravanRecordOf = (/** @type {any} */ e) => (e?.r != null && Number.isFinite(e.y) ? thrownRecord(e.r) : e?.r ?? null);

export function createCaravanVisitLink({ onGone, onLook = null, may = null, Session = OnlineSession }) {
  let link = null, source = null, visit = null, cell = null, gone = false, due = false, lookKey = null, why = 'gone';
  function close() {
    link?.leave(); link = null; source = null; visit = null; cell = null; gone = false; due = false; lookKey = null; why = 'gone';
  }
  function judge(raw) {
    if (gone || !visit) return;
    if (!caravanStands(raw, visit.at)) { gone = true; due = true; why = 'gone'; return; }
    const w = validHccRecord(raw)?.w ?? null;
    if (may && w && !may(w, visit)) { gone = true; due = true; why = 'shut'; return; }
    const look = w?.look ?? null;
    const key = JSON.stringify(look);
    if (key !== lookKey) { lookKey = key; onLook?.(look); }
  }
  return {
    close,
    tick(main, v) {
      if (!main || !v || main.terminal || typeof v.k !== 'string' || !Array.isArray(v.at)) { close(); return; }
      // Never close beside my own primary: stepping out joins that very cell.
      const room = (typeof v.cell === 'string' && v.cell) || cellRoomOfWire(v.at[0], v.at[2]);
      // the handoff: never beside my own primary (stepping out joins that very cell)
      if (!room || main.room === room || main.inRoom?.(room)) { close(); return; }
      if (source !== main || visit?.k !== v.k || visit?.room !== v.privateRoom) {
        close();
        source = main; cell = room; visit = { k: v.k, at: [...v.at], room: v.privateRoom, owner: v.cabinOwner ?? null }; lookKey = JSON.stringify(v.look ?? null);
        link = new Session({ url: main.url, id: main.id, secret: main.secret, name: main.name, look: main.look, mintToken: main.mintToken, presence: false });
        link.onParks = (r, list) => { if (r === cell) judge(caravanRecordOf((Array.isArray(list) ? list : []).find((e) => e?.k === visit?.k))); };
        link.onPark = (r, e) => { if (r === cell && e?.k === visit?.k) judge(caravanRecordOf(e)); };
      }
      if (link.room !== cell) link.join(cell, null);
      link.tick();
      if (due) { due = false; if (onGone?.(why) === false) due = true; }
    },
  };
}
