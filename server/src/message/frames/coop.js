import { isSocialRoom, isChatRoom, COOP_HZ_MAX } from '../../relay.js';

// C4 co-op throw: a request or its answer, to one player in this room, with the sender's account. The thrown
// player's client decides (src/net/coopThrowHost.js); the relay only routes and meters.
export function coopFrame(ws, a, m) {
  const now = Date.now();
  a = this._meterCoop(ws, a, now); if (!a) return;
  if (isChatRoom(a.key) || isSocialRoom(a.key)) return;
  const to = m.data.to;
  if (to === a.id) { this._junk(ws); return; }
  const target = this._idFirst(to, ws);
  if (!target) return;
  const [tws] = target;
  if (!this._senderFunnel(tws, a.id, now, 'coin', COOP_HZ_MAX)) return;
  this._send(tws, JSON.stringify({ t: 'coop', id: a.id, ...(typeof a.sub === 'string' && a.sub ? { sub: a.sub } : {}), data: m.data }));
}
