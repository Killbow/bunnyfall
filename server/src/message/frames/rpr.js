// BUNNYFALL RP-ROLLS: /check and /contest, rolled here so no die is the player's word (src/rp/rolls/rollLaw.js).
// A check is said to the room in range, like a /roll. A contest is asked in range, kept here for RP_CONTEST_MS, and
// rolled (both dice) when the one asked accepts; a refusal goes to the challenger alone. The result and the refusal
// carry both account ids (`sub`, `bsub`), so a client that blocked either side shows nothing (RP1 D3).
import { CHAT_STRIKES_MAX, rollGate, isChatRoom, isSocialRoom, inRange } from '../../relay.js';
import { rand32 } from '../../room/dice.js';
import { rollD100, RP_CONTEST_MS, RP_CONTESTS_MAX } from '../../../../src/rp/rolls/rollLaw.js';
import { contentOn } from '../../../../src/mods/contentOff.js';

const miss = (room, ws, why) => room._send(ws, JSON.stringify({ t: 'rpr', k: 'miss', why }));

export async function rprFrame(ws, a, m) {
  const now = Date.now();
  if (isChatRoom(a.key) || isSocialRoom(a.key)) { this._junk(ws); return; }
  if (!contentOn('rpRolls')) { miss(this, ws, 'off'); return; }
  if (!this._spend(ws, now, rollGate, 'rollBucket', 'rollDrops', 'too many rolls', CHAT_STRIKES_MAX)) return;
  if (a.mu && a.mu > Math.floor(now / 1000)) { this._send(ws, JSON.stringify({ t: 'muted', until: a.mu })); return; }
  const book = (this._rpContests ??= new Map());
  for (const [id, c] of book) if (now - c.at > RP_CONTEST_MS) book.delete(id);
  const who = { id: a.id, name: a.name, at: now, ...(typeof a.sub === 'string' && a.sub ? { sub: a.sub } : {}) };
  if (m.k === 'check') {
    await this._sayLine(ws, a, undefined, { t: 'rpr', k: 'check', ...who, s: m.s, v: m.v, md: m.md, r: rollD100(rand32) }, now);
    return;
  }
  if (m.k === 'ask') {
    const target = m.to === a.id ? null : this._idFirst(m.to, ws);
    if (!target) { miss(this, ws, 'gone'); return; }
    if (!inRange(a.key ?? '', a.pose, target[1].pose)) { miss(this, ws, 'far'); return; }
    if (book.size >= RP_CONTESTS_MAX && !book.has(a.id)) { miss(this, ws, 'busy'); return; }
    book.set(a.id, { to: m.to, s: m.s, v: m.v, md: m.md, ts: m.ts, at: now, name: a.name, sub: who.sub });
    await this._sayLine(ws, a, undefined, { t: 'rpr', k: 'ask', ...who, to: m.to, toName: target[1].name ?? '', s: m.s, ts: m.ts, ...(typeof target[1].sub === 'string' && target[1].sub ? { bsub: target[1].sub } : {}) }, now);
    return;
  }
  // m.k === 'ans': the one asked answers the challenger `m.to`
  const c = book.get(m.to);
  if (!c || c.to !== a.id) { miss(this, ws, 'late'); return; }
  book.delete(m.to);
  if (!m.ok) {
    const back = this._idFirst(m.to);
    if (back) this._send(back[0], JSON.stringify({ t: 'rpr', k: 'no', id: a.id, name: a.name, at: now, ...(who.sub ? { sub: who.sub } : {}) }));
    return;
  }
  await this._sayLine(ws, a, undefined, {
    t: 'rpr', k: 'res', at: now, id: m.to, name: c.name, s: c.s, v: c.v, md: c.md, r: rollD100(rand32),
    bid: a.id, bname: a.name, ts: c.ts, bv: m.v, bmd: m.md, br: rollD100(rand32),
    ...(c.sub ? { sub: c.sub } : {}), ...(who.sub ? { bsub: who.sub } : {}),
  }, now);
}
