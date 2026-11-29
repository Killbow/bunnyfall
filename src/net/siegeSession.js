// @ts-check
import { siegeRoomKey, fieldOf, SIEGE_WORK_IDS, SIEGE_NPC, isSiegeNpcId } from './siegeRef.js';
import { foldSiege, siegeHudModel, siegeClaimRefusal, SIEGE_STATE_EMPTY, fightArmed } from './siegeLink.js';
import { readSiegeReceipt } from './siegeReceipt.js';

export const SIEGE_PASS_RETRY_MS = 5000;
export const PASS_RETRY_MAX_MS = 60_000;
export const passRetryMs = (n, first = SIEGE_PASS_RETRY_MS) => Math.min(PASS_RETRY_MAX_MS, first * 2 ** Math.max(0, n - 1));
export const BATTLE_AWAY_MS = 5000;
export const isBattleLeaveCommand = (text) => /^\/leave$/i.test(String(text ?? '').trim());
export const BATTLE_NONE_TEXT = 'You are in no battle and no Royal Tourney.';
export const SIEGE_SESSION_TEXT = Object.freeze({
  notHere: (town) => `Go to ${town} to fight for it. The battle is fought in the town itself.`,
  old: 'The server does not fight sieges yet.',
  entered: (side) => (side === 'watch' ? 'You are watching the battle as a spectator.' : `You fight for the ${side === 'attack' ? 'attackers' : 'defenders'}. Make for your camp's banner.`),
  left: 'You have left the battle.',
  refused: (why) => `The battle would not have you: ${why}`,
  away: (town) => `You have left ${town}, and the battle with it.`,
  closed: 'The connection to the battle closed. You have left it.',
  breach: (town) => `The Gatehouse of ${town} is breached.`,
  ramDown: 'A Ram is destroyed at the gate.',
  captainDown: 'The Rebel Captain falls at the palace door!',
  struckBy: (kind) => (kind === 'guard' ? 'A town guard cuts you down.' : kind === 'captain' ? 'The Rebel Captain cuts you down.' : 'A rebel cuts you down.'),
});

/** @param {{ online: any, pass: (seat: any, field: any) => Promise<any>, claims?: any, hud?: any, nowMs?: () => number, movePlayer?: (p: any) => void, say?: (t: string) => void, relayOk?: () => boolean, here?: (seat: any) => boolean }} deps */
export function createSiegeSession({ online, pass, claims = null, hud = null, nowMs = () => Date.now(), movePlayer = () => {}, say = () => {}, relayOk = () => true, here = () => true }) {
  /** @type {null | { seat: any, battle: any, field: any, room: string, side: string, window: number, sentIn: boolean, state: any, retryAt: number, joined: boolean, honours: any, tries: number, mint: any, awayAt: number|null }} */
  let s = null;
  async function ask() {
    if (!s) return;
    const at = s;
    const r = await pass(s.seat, s.field);
    if (s !== at) return;
    if (!r?.ok) {
      if (r?.error === 'field-unsettled') { s.tries++; s.retryAt = nowMs() + passRetryMs(s.tries); if (s.tries === 1) say(r.text); return; }
      say(SIEGE_SESSION_TEXT.refused(r?.text ?? 'it is not open'));
      api.leave({ quiet: true });
      return;
    }
    s.side = r.side; s.window = Number(r.window) * 1000;
    s.room = siegeRoomKey(s.seat.key, r.week);
    s.mint = async () => { const again = await pass(at.seat, at.field); return again?.ok ? again.pass : null; };
    online.mintSiegePass = s.mint;
    s.joined = true;
    say(SIEGE_SESSION_TEXT.entered(r.side));
  }
  const api = {
    room: () => (s?.joined ? s.room : null),
    active: () => !!s,
    side: () => s?.side ?? null,
    enter(seat, battle, field) {
      if (!relayOk()) { say(SIEGE_SESSION_TEXT.old); return false; }
      if (!field) { say(SIEGE_SESSION_TEXT.notHere(seat?.name ?? 'the town')); return false; }
      if (s?.mint && online.mintSiegePass === s.mint) online.mintSiegePass = null;
      s = { seat, battle: fightArmed(battle, seat), field, room: '', side: 'watch', window: 0, sentIn: false, state: SIEGE_STATE_EMPTY, retryAt: 0, joined: false, honours: undefined, tries: 0, mint: null, awayAt: null };
      ask();
      return true;
    },
    /** @param {{ quiet?: boolean, words?: string }} [o] */
    leave({ quiet = false, words = SIEGE_SESSION_TEXT.left } = {}) {
      if (!s) return false;
      const mint = s.mint;
      s = null;
      if (mint && online.mintSiegePass === mint) online.mintSiegePass = null;
      hud?.hide();
      if (!quiet) say(words);
      return true;
    },
    onSiege(g, room) {
      if (!s || room !== s.room) return;
      const was = s.state;
      s.state = foldSiege(s.state, g, nowMs());
      if (g.k === 'f') {
        if (was.gate && was.gate[0] > 0 && s.state.gate && s.state.gate[0] === 0) say(SIEGE_SESSION_TEXT.breach(s.seat?.name ?? 'the town'));
        else if (was.ram && was.ram[0] > 0 && s.state.gate?.[0] > 0 && !(s.state.ram && s.state.ram[1] > 0)) say(SIEGE_SESSION_TEXT.ramDown);
      }
      if (g.k === 'fell' && isSiegeNpcId(g.id) && was.npcs.find((n) => n.id === g.id)?.kind === 'captain') say(SIEGE_SESSION_TEXT.captainDown);
      if (g.k === 'fell' && g.id === online.id && isSiegeNpcId(g.by)) say(SIEGE_SESSION_TEXT.struckBy(was.npcs.find((n) => n.id === g.by)?.kind));
      if (g.k === 'back') movePlayer(g.p);
      if (g.k === 'up' && g.id === online.id && g.p) movePlayer(g.p);
      if (g.k === 'no') say(g.m);
      if (g.k === 'end' && g.rc && readSiegeReceipt(g.rc) && claims) {
        claims.keep(g.rc);
        claims.offer({ force: true });
      }
    },
    claimed(answer, receipt = null) {
      if (!s || (receipt != null && s.state.receipt != null && receipt !== s.state.receipt)) return;
      s.honours = answer?.ok === false ? siegeClaimRefusal(answer) : (answer?.data?.honours ?? answer?.honours ?? null);
    },
    tick() {
      if (!s) return;
      const now = nowMs();
      if (here(s.seat)) s.awayAt = null;
      else if (s.awayAt == null) s.awayAt = now;
      else if (now - s.awayAt >= BATTLE_AWAY_MS) { api.leave({ words: SIEGE_SESSION_TEXT.away(s.seat?.name ?? 'the town') }); return; }
      if (!s.joined) { if (s.retryAt && now >= s.retryAt) { s.retryAt = 0; ask(); } return; }
      if (s.window && now >= s.window) { api.leave(); return; }
      if (online.room !== s.room) { s.sentIn = false; hud?.hide(); return; }
      if (online.terminal) { api.leave({ words: SIEGE_SESSION_TEXT.closed }); return; }
      const open = online.status === 'open';
      if (!open) s.sentIn = false;
      else if (!s.sentIn) s.sentIn = online.sendSiege({ k: 'in' });
      hud?.update(siegeHudModel(s.state, { seat: s.seat?.name, kind: s.battle?.kind, tier: s.battle?.tier, attacker: s.battle?.attackerGuild, defender: s.battle?.defenderGuild }, online.id, now,
        { watching: s.side === 'watch', honours: s.honours, claimable: !!s.state.receipt && s.honours === undefined }));
    },
    isFoe(id) {
      if (!s || s.side === 'watch') return false;
      if (isSiegeNpcId(id)) { const n = s.state.npcs.find((x) => x.id === id); return !!n && !n.down && !!SIEGE_NPC[n.kind] && SIEGE_NPC[n.kind].side !== s.side; }
      const f = s.state.roll[id];
      return !!f && !!f.side && f.side !== s.side && !f.down;
    },
    foes() { return s && s.side !== 'watch' ? [...Object.keys(s.state.roll), ...s.state.npcs.map((n) => n.id)].filter((id) => api.isFoe(id)) : []; },
    npcs() { return s ? s.state.npcs : []; },
    mates() { return s && s.side !== 'watch' ? Object.keys(s.state.roll).filter((id) => id !== online.id && s.state.roll[id].side === s.side && !s.state.roll[id].down) : []; },
    blow(to, { w, m, d, r }) { return !!s && api.isFoe(to) && online.sendSiege({ k: 'blow', to, w, m, d, r }); },
    cast(to, d, heal = false) {
      if (!s || s.side === 'watch') return false;
      if (isSiegeNpcId(to)) return !heal && api.isFoe(to) && online.sendSiege({ k: 'cast', to, d, h: 0 });
      const f = s.state.roll[to];
      if (!f || (heal ? f.side !== s.side : !api.isFoe(to))) return false;
      return online.sendSiege({ k: 'cast', to, d, h: heal ? 1 : 0 });
    },
    workTarget() {
      if (!s || s.side === 'watch' || !s.state.gate || !(s.state.gate[0] > 0)) return null;
      if (s.side === 'attack') return SIEGE_WORK_IDS.gate;
      return s.side === 'defend' && s.state.ram && s.state.ram[0] > 0 ? SIEGE_WORK_IDS.ram : null;
    },
    workPoint() { return s ? (fieldOf(s.field, s.battle?.tier ?? 'palace')?.throne ?? null) : null; },
    workBlow(to, { w, m, d, r }) { return !!s && to != null && api.workTarget() === to && online.sendSiege({ k: 'blow', to, w, m, d, r }); },
    down: () => !!s && !!s.state.roll[online.id]?.down,
    get state() { return s?.state ?? null; },
  };
  return api;
}
