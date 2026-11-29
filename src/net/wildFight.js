// @ts-check
// Pure wild-zone fight manager: the host hands in the socket, the clock, and who is fair.
// The relay judges every blow and fall; this side only sends and shows the result.

// Equals WILD_REF.pickMs in wildRef.js: a pick past it reaches a fall already signed without one.
export const WILD_BODY_MS = 60_000;

/**
 * @param {object} o
 * @param {(data: any, opts?: { room?: string|null }) => boolean} o.send
 * @param {() => number} [o.now]
 * @param {() => boolean} [o.can]
 * @param {(peer: string) => boolean} [o.fair]
 * @param {(from: string, body: { s: string, items: any[], sub: string|null }) => void} [o.onBody]
 */
export function createWildFight({ send, now = () => Date.now(), can = () => false, fair = () => false, onBody = () => {} }) {
  let n = 0;
  /** @type {Map<string, { s: string, items: any[], sub: string|null, room: string|null, at: number, picked: boolean, offered: boolean }>} */
  const bodies = new Map();

  const once = (data, opts) => { try { return send(data, opts) === true; } catch { return false; } };

  const mgr = {
    blow(to, kind, body) {
      if ((kind !== 'strike' && kind !== 'spell') || !can() || !fair(to)) return 0;
      const k = n + 1;
      if (!once({ ...body, k: kind, to, n: k })) return 0;
      n = k;
      return k;
    },
    offerWorn(killer, s, records) {
      return once({ k: 'worn', to: killer, s, items: records });
    },
    body(peer) { const b = bodies.get(peer); return b && b.offered && !b.picked && now() - b.at <= WILD_BODY_MS ? b : null; },
    bodies() { return [...bodies.keys()].filter((p) => mgr.body(p)); },
    pick(peer, i) {
      const b = mgr.body(peer);
      if (!b || !(Number.isInteger(i) && i >= 0 && i < b.items.length)) return false;
      const it = b.items[i], t = it?.templateIndex, m = it?.material ?? 0;
      const tm = Number.isInteger(t) && t >= 0 && t < 65536 && Number.isInteger(m) && m >= 0 && m < 65536 ? { t, m } : {};
      if (!once({ k: 'pick', r: b.s, w: i, ...tm }, { room: b.room })) return false;
      b.picked = true;
      return true;
    },
    fell(peer, r, room = null) {
      bodies.set(peer, { s: r, items: [], sub: null, room, at: now(), picked: false, offered: false });
      if (bodies.size > 16) bodies.delete(bodies.keys().next().value);
    },
    onFrame(peer, d, sub = null) {
      if (!d || d.k !== 'worn') return;
      const b = bodies.get(peer);
      if (!b || b.s !== d.s || b.offered || b.picked || now() - b.at > WILD_BODY_MS) return;
      b.offered = true;
      b.items = Array.isArray(d.items) ? d.items : [];
      b.sub = sub ?? null;
      try { onBody(peer, { s: d.s, items: b.items, sub: b.sub }); } catch { }
    },
    tick() { for (const [p, b] of bodies) if (now() - b.at > WILD_BODY_MS) bodies.delete(p); },
    reset() { bodies.clear(); },
  };
  return mgr;
}
