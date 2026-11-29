// @ts-check
import { royalRoomKey, ROYAL_RING } from './siegeRef.js';
import { foldRoyal, royalHudModel, royalAskStands, ROYAL_STATE_EMPTY } from './royalLink.js';
import { readRoyalReceipt } from './siegeReceipt.js';
import { passRetryMs, BATTLE_AWAY_MS } from './siegeSession.js';

export const ROYAL_PASS_RETRY_MS = 5000;
export const ROYAL_SESSION_TEXT = Object.freeze({
  notHere: (town) => `Go to ${town} to enter the Royal Tourney. Its ring stands before the castle.`,
  old: 'The server does not keep Royal Tourneys yet.',
  entered: (side) => (side === 'watch' ? 'You are watching the Royal Tourney as a spectator.' : 'You have entered the Royal Tourney. Challenge a contender from their card.'),
  left: 'You have left the Royal Tourney.',
  refused: (why) => `The Royal Tourney would not have you: ${why}`,
  asked: (who) => `${who} challenges you to a bout. Challenge them back from their card to accept.`,
  sent: (who) => `You challenge ${who} to a bout.`,
  away: (city) => `You have left ${city}, and the Royal Tourney with it.`,
  closed: 'The connection to the Royal Tourney closed. You have left it.',
});

/**
 * @param {{ online: any, pass: (seat: any, field: any, watch: boolean) => Promise<any>, claims?: any, hud?: any, nowMs?: () => number,
 *   movePlayer?: (p: any) => void, say?: (t: string) => void, relayOk?: () => boolean, name?: (id: string) => string, here?: (seat: any) => boolean }} deps
 */
export function createRoyalSession({ online, pass, claims = null, hud = null, nowMs = () => Date.now(), movePlayer = () => {}, say = () => {}, relayOk = () => true, name = () => '', here = () => true }) {
  /** @type {null | { seat: any, royal: any, field: any, watch: boolean, room: string, side: string, ends: number, sentIn: boolean, state: any, retryAt: number, joined: boolean, tries: number, mint: any, awayAt: number|null }} */
  let s = null;
  async function ask() {
    if (!s) return;
    const at = s;
    const r = await pass(s.seat, s.field, s.watch);
    // A leave or a new enter while the pass was asked drops this answer.
    if (s !== at) return;
    if (!r?.ok) {
      if (r?.error === 'ring-unsettled') { s.tries++; s.retryAt = nowMs() + passRetryMs(s.tries, ROYAL_PASS_RETRY_MS); if (s.tries === 1) say(r.text); return; }
      say(ROYAL_SESSION_TEXT.refused(r?.text ?? 'it is not open'));
      api.leave({ quiet: true });
      return;
    }
    s.side = r.side; s.ends = Number(r.endsAt) * 1000;
    s.room = royalRoomKey(s.seat.key, r.week);
    // The mint is saved so a leave clears the shared slot only while it still holds this session's mint.
    s.mint = async () => { const again = await pass(at.seat, at.field, at.watch); return again?.ok ? again.pass : null; };
    online.mintSiegePass = s.mint;
    s.joined = true;
    say(ROYAL_SESSION_TEXT.entered(r.side));
  }
  const fighting = (now) => {
    const b = s?.state.bout;
    return b && now >= b.s && now < b.e && (b.a === online.id || b.b === online.id) ? b : null;
  };
  const api = {
    room: () => (s?.joined ? s.room : null),
    active: () => !!s,
    side: () => s?.side ?? null,
    enter(seat, royal, field, { watch = false } = {}) {
      if (!relayOk()) { say(ROYAL_SESSION_TEXT.old); return false; }
      if (!field) { say(ROYAL_SESSION_TEXT.notHere(seat?.name ?? 'the city')); return false; }
      if (s?.mint && online.mintSiegePass === s.mint) online.mintSiegePass = null;
      s = { seat, royal, field, watch: !!watch, room: '', side: 'watch', ends: 0, sentIn: false, state: ROYAL_STATE_EMPTY, retryAt: 0, joined: false, tries: 0, mint: null, awayAt: null };
      ask();
      return true;
    },
    /**
     * @param {{ quiet?: boolean, words?: string }} [o]
     */
    leave({ quiet = false, words = ROYAL_SESSION_TEXT.left } = {}) {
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
      s.state = foldRoyal(s.state, g, nowMs());
      if (g.k === 'back') movePlayer(g.p);
      if (g.k === 'no') say(g.m);
      if (g.k === 'ask') say(ROYAL_SESSION_TEXT.asked(name(g.id) || 'A contender'));
      if (g.k === 'won' && readRoyalReceipt(g.rc) && claims) { claims.keep(g.rc); claims.offer({ force: true }); }
    },
    challenge(peer) {
      if (!s?.joined || s.side === 'watch' || !peer || peer === online.id) return false;
      if (royalAskStands(s.state, peer, nowMs())) return online.sendSiege({ k: 'yes', to: peer });
      const sent = online.sendSiege({ k: 'ask', to: peer });
      if (sent) say(ROYAL_SESSION_TEXT.sent(name(peer) || 'them'));
      return sent;
    },
    tick() {
      if (!s) return;
      const now = nowMs();
      if (here(s.seat)) s.awayAt = null;
      else if (s.awayAt == null) s.awayAt = now;
      else if (now - s.awayAt >= BATTLE_AWAY_MS) { api.leave({ words: ROYAL_SESSION_TEXT.away(s.seat?.name ?? 'the city') }); return; }
      if (!s.joined) { if (s.retryAt && now >= s.retryAt) { s.retryAt = 0; ask(); } return; }
      if (s.ends && now >= s.ends) { api.leave(); return; }
      if (online.room !== s.room) { s.sentIn = false; hud?.hide(); return; }
      if (online.terminal) { api.leave({ words: ROYAL_SESSION_TEXT.closed }); return; }
      const open = online.status === 'open';
      if (!open) s.sentIn = false;
      else if (!s.sentIn) s.sentIn = online.sendSiege({ k: 'in' });
      hud?.update(royalHudModel(s.state, { seat: s.seat?.name, prize: s.royal?.prize, endsMs: s.ends }, online.id, now, { watching: s.side === 'watch', name }));
    },
    foes() {
      const b = s && s.side !== 'watch' ? fighting(nowMs()) : null;
      return b ? [b.a === online.id ? b.b : b.a] : [];
    },
    blow(to, { w, m, d, r }) { return api.foes().includes(to) && online.sendSiege({ k: 'blow', to, w, m, d, r }); },
    ring() {
      const b = s?.state.bout;
      return b && (b.a === online.id || b.b === online.id) ? { centre: s.field[0], radius: ROYAL_RING.radiusM } : null;
    },
    ringCentre: () => (s?.joined ? s.field[0] : null),
    get state() { return s?.state ?? null; },
  };
  return api;
}
