import { questShareGate, travHubGate, amapShareGate, qfGate, HIT_LEVEL_WIRE_MAX, hitViaOf } from '../relay.js';

export function fanOut(t, id, data, sentLength, g = false) {
  let out;
  try { out = JSON.stringify(g ? { t, id, g: 1, data } : { t, id, data }); } catch { return null; }
  // The fan was charged the sent length; allow only the added "id" field (8 plus the id) and "g"
  // field (6), so a frame that grows is dropped.
  return out.length > sentLength + id.length + 8 + (g ? 6 : 0) ? null : out;
}
// R5.1 (13 WP-30): a forwarded blow carries the striker's signed level (`cl`) and, while enforcing, `pb` 1 - the relay's
// words beside the striker's `data`, which it never edits. F3 (M9, NET-13): and what the room holds of the striker's
// hands (`hw`, a swing's) or its recent casts' elements (`ce`, a spell's), wire.js hitHandsOf / hitCastMask. The fan
// was charged the sent length; it may grow by the id and these fields only.
export function hitFanOut(id, data, sentLength, cl = null, pb = false, { hw = null, ce = null } = {}) {
  const lv = Number.isSafeInteger(cl) && cl >= 1 && cl <= HIT_LEVEL_WIRE_MAX ? cl : null;
  const via = hitViaOf({ hw, ce });
  let out;
  try { out = JSON.stringify({ t: 'hit', id, ...(lv ? { cl: lv } : {}), ...(pb ? { pb: 1 } : {}), ...(via.hw ? { hw: via.hw } : {}), ...(via.ce ? { ce: via.ce } : {}), data }); } catch { return null; }
  return out.length > sentLength + id.length + 8 + (lv ? 10 : 0) + (pb ? 7 : 0) + (via.hw ? 8 + 6 * via.hw.length : 0) + (via.ce ? 8 : 0) ? null : out;
}
export const questMeter = (at, now) => { const g = questShareGate(at, now); return { bucket: g.at, pass: g.pass }; };
export const travMeter = (at, now) => { const g = travHubGate(at, now); return { bucket: g.at, pass: g.pass }; };
export const qfMeter = (bucket, now) => qfGate(bucket, now);
export const amapMeter = (at, now) => { const g = amapShareGate(at, now); return { bucket: g.at, pass: g.pass }; };
