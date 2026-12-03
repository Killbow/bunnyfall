// ROYAL RIDE: a guest in a caravan's room asks where the caravan stands now (world/royalRoomGate.js royalWhere), so
// the door lets them out at its new spot after a ride. Asked on a slow gate: the guest's page asks every few seconds.
import { caravanKeyOf } from '../../../../src/net/privateInterior.js';
import { CARAVAN_WHERE_HZ, CARAVAN_WHERE_BURST } from '../../../../src/net/wire.js';
import { tokenGate } from '../../relay.js';
import { royalWhere } from '../../world/royalRoomGate.js';

export async function cwFrame(ws, a) {
  const now = Date.now();
  if (!caravanKeyOf(a.key)) { this._junk(ws); return; }
  if (!this._spend(ws, now, (b, t) => tokenGate(b, t, CARAVAN_WHERE_HZ, CARAVAN_WHERE_BURST), 'cwbucket', 'cwdrops', 'too many asks')) return;
  this._send(ws, JSON.stringify({ t: 'cw', ...(await royalWhere(this, a.key, now)) }));
}
