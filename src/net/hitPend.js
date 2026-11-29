// @ts-check
// A refused blow is held and sent oldest first, then dropped after `ms` or when the room changes.
// The returned boolean only hints at the queue. A caller that needs the outcome of its own frame passes
// fate.sent and fate.dropped, and exactly one of them runs, once.

/**
 * @param {object} io
 * @param {(hit:object) => boolean} io.send
 * @param {() => string|null} io.room
 * @param {() => number} io.now
 * @param {number} [io.max]
 * @param {number} [io.ms]
 * @param {(line:string) => void} [io.warn]
 */
export function makeHitPend({ send, room, now, max = 64, ms = 2000, warn = (l) => console.warn(l) }) {
  const pend = [];
  let dropSaid = false;
  const settle = (e, ok) => {
    const fn = ok ? e.fate?.sent : e.fate?.dropped;
    e.fate = null;
    if (!fn) return;
    try { fn(); } catch (err) { warn(`[online] a blow's ${ok ? 'send' : 'drop'} handler threw: ${err?.message ?? err}`); }
  };
  const wipe = () => { while (pend.length) settle(pend.shift(), false); };
  const push = (r, hit, at, fate) => {
    if (pend.length >= max) {
      settle(pend.shift(), false);
      if (!dropSaid) { dropSaid = true; warn(`[online] more blows than the wire will carry - the oldest go (${max} held, ${ms} ms)`); }
    }
    pend.push({ room: r, hit, at, fate });
  };
  const flush = (at = now()) => {
    if (!pend.length) return false;
    const r = room();
    if (r == null || pend[0].room !== r) { wipe(); return false; }
    while (pend.length && at - pend[0].at > ms) settle(pend.shift(), false);
    let went = false;
    while (pend.length) {
      if (!send(pend[0].hit)) break;
      settle(pend.shift(), true); went = true;
    }
    return went;
  };
  const sendOrHold = (hit, fate = null) => {
    const e = { fate };
    if (!hit || typeof hit !== 'object' || Array.isArray(hit)) { settle(e, false); return false; }
    const r = room();
    if (r == null) { wipe(); settle(e, false); return false; }
    const at = now();
    if (pend.length && pend[0].room !== r) wipe();
    if (pend.length) { push(r, hit, at, fate); return flush(at); }
    if (send(hit)) { settle(e, true); return true; }
    push(r, hit, at, fate);
    return false;
  };
  const clear = () => wipe();
  return { send: sendOrHold, flush, clear, get held() { return pend.length; } };
}
