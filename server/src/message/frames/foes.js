import { isCellRoom, isWorldRoom, CELL_FRAME_RECORDS_MAX } from '../../relay.js';
import { royalHv, royalRelayRuns } from '../../world/royalDeed.js';

export function foesFrame(ws, a, m, message, doored) {
  const now = Date.now();
  if (doored !== 'foes') { a = this._meterFoes(ws, a, now); if (!a) return; }
  const cell = isCellRoom(a.key);
  if (!cell && (!isWorldRoom(a.key) || a.id !== this._hostOf())) return;
  if (cell && (!Array.isArray(m.data.f) || m.data.f.length > CELL_FRAME_RECORDS_MAX)) { this._junk(ws); return; }
  if (cell && m.data.rz) this._raidCorpses(a, m.data, now);
  if (cell) ({ data: m.data, message } = royalHv(this, a, m.data, message, royalRelayRuns(this)));
  this._roomFoes = this._foesFan(ws, a, 'foes', m.data, message, cell, this._roomFoes, now);
  return;
}
