// BUNNYFALL (2026-11-25, caverns): A MINE'S ROOM - the shared mine every player in it works, kept in its dungeon room's
// storage and judged by its brain (src/net/mine/mineBrain.js). It answers `mn` words: a newcomer's `hi` with the mine as
// it stands, a strike or a plank by stepping the brain and fanning the result to everyone in the room. A refused act is
// told to its sender alone. The room's alarm ticks the mine once a minute while it is held (mineTick), so a sealed mine
// reopens as a new one with nobody in it, and a week-old mine turns over at its next word.
import { ladderRung } from '../../../src/net/mine/mineLadder.js';
import { tokenGate } from '../../../src/net/wire.js';
import { validMineIn, mineRoomOf, MINE_HZ, MINE_CAVERN_PLAN, mineWireState } from '../../../src/net/mine/mineWire.js';
import { createMineState, stepMine } from '../../../src/net/mine/mineBrain.js';
import { mintMineReceipt } from '../../../src/net/mine/mineReceipt.js';
import { mintFindReceipt } from '../../../src/net/mine/mineFindReceipt.js';
import { mineLayout } from '../../../src/net/mine/mineLayout.js';
import { mineFirstReset, mineIsCavern } from '../../../src/net/mine/mineResets.js';
import { contentOn } from '../../../src/mods/contentOff.js';
import { ROCK_SWING_MS } from '../../../src/net/mine/mineRocks.js';

/** The room storage key the mine is kept under. */
export const MINE_KEY = 'mine';
/** How often the alarm ticks a held mine (ms). */
export const MINE_TICK_MS = 60_000;
// a tick this much early still counts as the minute's (an alarm rings a little early or late)
const MINE_TICK_SLACK_MS = 2_000;

const mineGate = (/** @type {any} */ bucket, /** @type {number} */ nowMs) => tokenGate(bucket, nowMs, MINE_HZ, MINE_HZ + 4);

export class MinePart {
  /** The room's mine: from storage, or fresh for the mine its key names; null in a room that is no mine's. */
  async _mnOf(key, nowS) {
    const room = mineRoomOf(key);
    if (!room) return null;
    if (this._mn === undefined) this._mn = (await this.state.storage.get(MINE_KEY)) ?? null;
    if (!this._mn || this._mn.mine !== room.id) this._mn = createMineState(mineLayout(room.id, mineFirstReset(contentOn('deepCaverns'))), nowS);
    return this._mn;
  }
  async _mnSave(st) { this._mn = st; await this.state.storage.put(MINE_KEY, st); }
  /** The relay's clock (a test sets its own). */
  _mnNow() { return Date.now(); }
  /** The state as it rides the wire: Vaskarra's receipts left out, the relay's clock put in (mineWireState). */
  _mnOut(st) { return mineWireState(st, this._mnNow()); }
  _mnFan(st, ev) {
    const out = JSON.stringify({ t: 'mn', k: 'st', st: this._mnOut(st), ...(ev?.length ? { ev } : {}) });
    this._fanFrames([out], (b) => !!b.id);
  }
  /** The clock first: a seal run out (or a week gone) turns the mine over before any word is judged. */
  async _mnTicked(st, nowS) {
    const r = stepMine(st, { op: 'tick' }, nowS);
    if (!r.events.length) return st.drills?.length ? r.state : st;
    await this._mnSave(r.state);
    this._mnFan(r.state, r.events);
    return r.state;
  }
  async _mnArm(now) {
    const at = await this.state.storage.getAlarm();
    if (at == null || at > now + MINE_TICK_MS) await this.state.storage.setAlarm(now + MINE_TICK_MS);
  }
  async _mnFrameIn(ws, a, m) {
    const now = this._mnNow(), nowS = Math.floor(now / 1000);
    const w = validMineIn(m);
    if (!w || !a.id || !mineRoomOf(a.key)) { this._junk(ws); return; }
    if (!this._spend(ws, now, mineGate, 'mnBucket', 'mnDrops', 'too many mine words')) return;
    try {
      let st = await this._mnOf(a.key, nowS);
      if (!st) { this._junk(ws); return; }
      st = await this._mnTicked(st, nowS);
      // BUNNYFALL (2026-12-03, cavern shapes; review I5): a cavern mine's words only from a page that builds this plan
      // (MINE_CAVERN_PLAN, said in its hello); any other still sees the mine and is told to update the game. The plan is
      // kept in the socket's attachment, which outlives a hibernation (the meters do not).
      const meter = this._meterOf(ws), att = this._attach(ws), stale = mineIsCavern(st.reset) && att.mnCv !== MINE_CAVERN_PLAN;
      if (w.k === 'hi') {
        if (att.mnCv !== w.cv) this._setAttach(ws, { ...att, mnCv: w.cv });
        this._send(ws, JSON.stringify({ t: 'mn', k: 'st', st: this._mnOut(st) }));
        if (mineIsCavern(st.reset) && w.cv !== MINE_CAVERN_PLAN) this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'update' }));
        else await this._mnWidowHello?.(ws, a, st);   // BUNNYFALL (2026-12-03, cavern boss): her receipt, while it stands
        await this._mnArm(now);
        return;
      }
      if (stale) { this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'update' })); return; }
      // BUNNYFALL (2026-12-03, cavern boss): Vaskarra's words (server/src/world/mineWidow.js)
      if (w.k === 'den' || w.k === 'bp') {
        if (st.sealedUntil > 0) { if (w.k === 'bp') this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'sealed' })); return; }
        await this._mnWidowWord(ws, a, w, st, now);
        await this._mnArm(now);
        return;
      }
      // BUNNYFALL (2026-12-03, deep caverns): a melee swing at a rock wall, one per ROCK_SWING_MS from each socket
      if (w.k === 'smash') {
        if (now - (meter.smashMs ?? -Infinity) < ROCK_SWING_MS) { this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'slow' })); return; }
        meter.smashMs = now;
      }
      const drilling = w.k === 'drill' || w.k === 'take' || w.k === 'stop' || w.k === 'lamp';
      if (drilling && !a.sub) { this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: 'guest' })); return; }   // a drill's ore is an account's: no account, no drill
      // BUNNYFALL (2026-12-04, kit ladder): the socket's rung (`mk`, from its identity token) for props, walls and drills
      const mk = ladderRung(a.mk);
      const op = w.k === 'smash' ? { op: 'smash', r: w.r, m: w.m, by: String(a.sub ?? a.id), mk }
        : w.k === 'reach' ? { op: 'reach', h: w.h }
        : w.k === 'strike' ? { op: 'strike', s: w.s, c: w.c }
        : w.k === 'lamp' ? { op: 'lamp', s: w.s, c: w.c }
        : w.k === 'blast' ? { op: 'blast', s: w.s, c: w.c }
        : w.k === 'sit' ? { op: 'sit', a: w.a, by: a.sub ? String(a.sub) : '' }
        : w.k === 'big' ? { op: 'big', a: w.a, by: a.sub ? String(a.sub) : '' }
          : drilling ? { op: w.k, s: w.s, c: w.c, k: w.h, by: String(a.sub), crew: w.crew ?? [], mk }
          : { op: 'prop', s: w.s, c: w.c, w: w.w, wood: w.wood, by: String(a.sub ?? a.id), mk };
      const r = stepMine(st, op, nowS);
      if (r.error) { this._send(ws, JSON.stringify({ t: 'mn', k: 'no', e: r.error })); return; }
      await this._mnSave(r.state);
      this._mnFan(r.state, r.events);
      // A HAUL TAKEN: signed for its taker alone (src/net/mine/mineReceipt.js), carried by their page to the account service
      if (r.haul) {
        try {
          const rc = await mintMineReceipt({ ...r.haul, mine: r.state.mine, reset: r.state.reset }, await this._receiptKeyOf(), { subtle: crypto.subtle, nowS });
          this._send(ws, JSON.stringify({ t: 'mn', k: 'rc', r: rc }));
        } catch (e) { console.warn('[mine] haul receipt refused', e?.message ?? e); }
      }
      // BUNNYFALL (2026-12-12, mine situations): A FIND'S SHARE - signed for its taker alone (mineFindReceipt.js)
      if (r.find) {
        try {
          const rc = await mintFindReceipt({ m: r.state.mine, z: r.state.reset, u: r.find.by, k: r.find.k, d: r.find.d }, await this._receiptKeyOf(), { subtle: crypto.subtle, nowS });
          this._send(ws, JSON.stringify({ t: 'mn', k: 'rc', r: rc }));
        } catch (e) { console.warn('[mine] find receipt refused', e?.message ?? e); }
      }
      await this._mnArm(now);
    } catch (e) { console.warn('[mine] word failed', e?.message ?? e); }
  }
  /** The alarm's turn: a held mine ticked - its noise forgetting, and with anyone in it a stray on the minute's roll -
   *  and the alarm kept while anyone stands in it or it is sealed. BUNNYFALL (2026-12-03, cavern boss): Vaskarra's
   *  phase ends ring the alarm every few seconds, so the tick runs at most once a minute (its strays are the minute's),
   *  and steps her too (server/src/world/mineWidow.js), keeping her `seen` fresh. */
  async _mnTick() {
    if (this._mn === undefined) this._mn = (await this.state.storage.get(MINE_KEY)) ?? null;
    const st = this._mn;
    if (!st) return;
    const at = this._mnNow();
    // the minute keeps its own clock: a word's save writes `ticked` too whenever a drill runs (a fresh room counts from
    // the mine's birth, so one woken from sleep ticks at once)
    const last = this._mnMinuteAt ?? (st.born ?? 0) * 1000;
    if (at - last < MINE_TICK_MS - MINE_TICK_SLACK_MS && !(st.sealedUntil > 0 && at >= st.sealedUntil * 1000)) { await this._mnArm(at); return; }
    this._mnMinuteAt = at;
    // who stands in it: anyone (a stray's chance), and the accounts (a drill whose setter has left stops)
    const here = [];
    for (const [, b] of this._all()) if (b.id && b.sub) here.push(String(b.sub));
    let anyone = here.length > 0;
    if (!anyone) for (const [, b] of this._all()) if (b.id) { anyone = true; break; }
    const now = at, t = stepMine(st, { op: 'tick', present: anyone, here, roll: Math.random(), pick: Math.random() }, Math.floor(now / 1000));
    const b = typeof this._mnWidowBeat === 'function' ? this._mnWidowBeat(t.state, now, anyone) : { state: t.state, events: [] };
    const r = { state: b.state, events: [...t.events, ...b.events] };
    await this._mnSave(r.state);
    if (r.events.length) this._mnFan(r.state, r.events);
    if (anyone || r.state.sealedUntil > 0 || (r.state.boss && r.state.boss.ph !== 'sleep' && r.state.boss.ph !== 'dead')) await this._mnArm(now);
  }
}
