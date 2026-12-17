// @ts-check
// Frames another player sent me: trades, casts, cards, pages, duels, weddings, and wild zones.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { subOf, validTradeData, tradeInGate, validCastData, castInGate, CAST_IN_HZ_MAX, TRADE_IN_HZ_MAX, validCardData, cardInGate, CARD_IN_HZ_MAX, validPageData, pageInGate, PAGE_IN_HZ_MAX, validDuelData, duelInGate, DUEL_IN_HZ_MAX, validCoopData, coopInGate, COOP_IN_HZ_MAX, validDuelRefOut, validWedData, wedInGate, WED_IN_HZ_MAX, validWildData, validWildOut, wildDirected, wildInGate, WILD_IN_HZ_MAX, validWildRefOut } from '../wire.js';
import { scOf } from './shared.js';

export function tradeFrame(m, room, now) {
  // TRADE1: a trade frame the relay routed to me - on ANY socket I hold (my own cell's or a halo's: a peer across a cell
  // edge reaches me down the socket that reports me, and a trade is decided by metres, not by which cell I stand in),
  // never my own back, gated coming in (the sender chooses the peer, so an over-rate stream is dropped and said once),
  // projected by the wire's own law, and addressed to ME. The session applies it; nothing is read from it here.
  this._directedIn(m, now, 'trade', this._inTradeBuckets, tradeInGate, TRADE_IN_HZ_MAX, validTradeData, (id, d) => this.onTrade?.(id, d));
}

export function castFrame(m, room, now) {
  // ALLY-CAST: a cast frame the relay routed to me - on any socket I hold, never my own back, gated coming in per
  // sender (the trade arm's law), projected by the wire, addressed to ME. The host applies what it trusts of it.
  this._directedIn(m, now, 'cast', this._inCastBuckets, castInGate, CAST_IN_HZ_MAX, validCastData, (id, d) => this.onCast?.(id, d));
}

export function cardFrame(m, room, now) {
  // INSPECT1: a card frame the relay routed to me - an ask for my card or the answer to mine - on any socket I hold,
  // never my own back, gated coming in per sender (the cast arm's law), projected by the wire, addressed to ME
  this._directedIn(m, now, 'card', this._inCardBuckets, cardInGate, CARD_IN_HZ_MAX, validCardData, (id, d) => this.onCard?.(id, d, subOf(m)));   // DUEL1: and the answerer's account as the relay verified it (null from an older relay)
}

export function pageFrame(m, room, now) {
  // JOURNAL1: a page of another player's journal the relay routed to me - on any socket I hold, never my own back,
  // gated coming in per sender (the card arm's law), projected by the wire, addressed to ME. The host holds it for
  // me to read; nothing opens over my game on its own.
  this._directedIn(m, now, 'page', this._inPageBuckets, pageInGate, PAGE_IN_HZ_MAX, validPageData, (id, d) => this.onPage?.(id, d));
}

export function duelFrame(m, room, now) {
  // DUEL1: a duel frame the relay routed to me - on any socket I hold, never my own back, gated coming in per sender
  // (the directed frames' law), projected by the wire, addressed to ME, with the sender's account as the relay verified
  // it. The duel's law decides what it means; nothing is read from it here.
  this._directedIn(m, now, 'duel', this._inDuelBuckets, duelInGate, DUEL_IN_HZ_MAX, validDuelData, (id, d) => this.onDuel?.(id, d, subOf(m)));
}

export function coopFrame(m, room, now) {
  // C4: a co-op throw asked of me, or the answer to mine - gated per sender, a block drops it (BLOCKED_KINDS), addressed
  // to ME. Whether I fly is decided by net/coopThrowHost.js (party mates only, D-16).
  this._directedIn(m, now, 'coop', this._inCoopBuckets, coopInGate, COOP_IN_HZ_MAX, validCoopData, (id, d) => this.onCoop?.(id, d, subOf(m)));
}

export function drefFrame(m, room) {
  // INT8: THE DUEL REFEREE'S WORD on my bout (net/duel/duelRef.js) - the relay's own, never a peer's (it routes no `dref` a
  // client sends), on ANY socket I hold (AUDIT INT8: a bout asked through a halo is refereed there, and its every word
  // was dropped), projected by the wire's own law, with the room it came from; what it means is the duel's to decide
  const g = validDuelRefOut(m);
  if (g) this._deliver('dref', () => this.onDuelRef?.(g, room));
}

export function wedFrame(m, room, now) {
  // LEGACY7 part three: a wed frame the relay routed to me - the duel's law: on any socket I hold, never my own back,
  // gated coming in per sender, projected by the wire, addressed to ME, with the sender's account as the relay
  // verified it (the account service pairs the two halves of a wedding by it). The wedding's law decides the rest.
  this._directedIn(m, now, 'wed', this._inWedBuckets, wedInGate, WED_IN_HZ_MAX, validWedData, (id, d) => this.onWed?.(id, d, subOf(m), scOf(m)));
}

export function wildFrame(m, room, now) {
  // WILD1: a DIRECTED wild frame the relay routed to me (it carries the sender's `id` and the frame's `data`) - the
  // duel's law: on any socket I hold, never my own back, gated coming in per sender, projected by the wire,
  // addressed to ME. Or a ROOM's word on its remains (`k`), projected by the wire's own law - my own room's or, since
  // HALO-REMAINS, a halo's, with the room that said it.
  if (m.data !== undefined) {
    this._directedIn(m, now, 'wild', this._inWildBuckets, wildInGate, WILD_IN_HZ_MAX, (d) => { const v = validWildData(d); return v && wildDirected(v) ? v : null; }, (id, d) => this.onWild?.(id, d, subOf(m)));
  } else {
    // HALO-REMAINS (2026-10-09, the owner: "i died in the pvp zone again and still my pile isnt there"): a HALO's
    // room word too, with its room. The relay says a room's remains at a socket's hello alone, and walking back to
    // them a player hello's their cell AS A HALO first (from the cell beside it) - the words were dropped here, and
    // the crossing PROMOTES that socket without a new hello, so they were never said again: the pile never stood
    const o = validWildOut(m);
    if (o) this._deliver('wild', () => this.onWildRoom?.(o, room));
  }
}

export function wrefFrame(m, room) {
  // INT9: THE ZONE REFEREE'S WORD (net/wild/wildRef.js) - the relay's own, never a peer's (it routes no `wref` a client
  // sends), on any socket I hold (a fight is refereed in the room the struck stands in), with that room; projected by
  // the wire's own law - what it means is the zone's to decide
  const g = validWildRefOut(m);
  if (g) this._deliver('wref', () => this.onWildRef?.(g, room));
}
