// @ts-check
// Signed orders about a player's level and guild tag.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { readRenown, readGuildTag } from '../wire.js';

export function renownFrame(m, room, now, primary) {
  // RENOWN1: A PLAYER'S LEVEL ROSE - a signed order the relay checked against that player's own account. Only a number
  // changes (the name layer reads it each frame), so there is nothing to gate: a peer I do not hold is ignored.
  // AUDIT RENOWN1: A RISE ONLY RAISES. The relay fans only a level that raises the carrier's (SEC-3/WIRE-1), but two
  // rooms that hold the same player hear the same rise at different moments - a late frame from the slower room
  // must not step the number back (a peer's lower level after a reconnect as another character comes through the
  // join and the welcome, never through this arm).
  const lv = readRenown(m);
  if (lv === null || typeof m.id !== 'string') return;
  if (m.id === this.id) {
    // MY OWN, from this room: the relay's echo of my rise, or its word that the room already holds as much - this
    // room has confirmed that level, so the held order stops going down its socket (WIRE-2)
    const ws = primary ? this._ws : this._halo.get(room)?.ws;
    if (ws) { const st = this._rnOf(ws); if (lv > st.lv) st.lv = lv; }
    if (lv > (this.lv ?? 0)) this.lv = lv;
    return;
  }
  const p = this.peers.get(m.id);
  if (p && lv > (p.lv ?? 0)) p.lv = lv;
  const k = this._known.get(m.id);
  if (k && lv > (k.lv ?? 0)) k.lv = lv;
}

export function guildFrame(m) {
  // GUILD1c: A PLAYER'S GUILD TAG MOVED - a signed order the relay checked (a join, a leave, a removal, a disbanding),
  // `gt` absent for none. Only a tag changes (the name layer and the chat read it each frame), so nothing is gated:
  // a peer I do not hold is ignored. MY OWN is a room's word - its echo of an order I carried, or a removal the hub
  // heard - and one that takes my guild off tells the host, which looks again: my other rooms still wear the tag.
  if (typeof m.id !== 'string') return;
  const gt = readGuildTag(m);
  // AUDIT-SEATS: a Season's banner ribbon is its guild's - a tag that moves takes it off (the relay's row too)
  if (m.id === this.id) {
    const was = this.gt ?? null;
    this.gt = gt;
    if (was !== gt) this.rb = null;
    if (was && !gt) this._deliver('guild', () => this.onGuildGone?.());
    return;
  }
  const p = this.peers.get(m.id);
  if (p) { if ((p.gt ?? null) !== gt) p.rb = null; p.gt = gt; }
  const k = this._known.get(m.id);
  if (k) { if ((k.gt ?? null) !== gt) k.rb = null; k.gt = gt; }
}
