// @ts-check
import { IliacTableSession, forfeitsFor, forfeitsAfter } from './iliacTableSession.js';
import { patronDeck, ILIAC_TEMPER_NAMES } from './iliacPatrons.js';
import { binderOf, binderDecks, mintIliacCard, isIliacCard } from './iliacItems.js';
import { addItem } from '../items/inventory.js';
import { deckRefusal, DECK_REFUSAL_WORDS } from '../ui/cardBinderPage.js';
import { iliacHudModel, createIliacTableHud, stagedRefusal, ILIAC_REFUSAL_WORDS } from '../ui/iliacTableHud.js';
import { iliacPlaces, iliacPoses, iliacLanded } from '../world/iliacCloth.js';
import { RemoteIliacTable } from './iliacRemoteTable.js';
import { createIliacTableDraw } from '../render/iliacTableDraw.js';
import { cardById } from '../net/iliacCards.js';
import { ILIAC_IDLE_TURNS } from '../net/iliacTable.js';
import { noteFirstUse } from '../ui/tutorials.js';

export const iliacTemperOf = (/** @type {number} */ seed) => ILIAC_TEMPER_NAMES[(seed >>> 0) % ILIAC_TEMPER_NAMES.length];

export function iliacEventLine(/** @type {any} */ e, /** @type {string[]} */ names) {
  const who = (p) => (p === 0 ? 'You' : names[p] ?? 'Your opponent');
  switch (e.t) {
    case 'game': return `The holdings: ${e.holdings.map((id) => cardById(id)?.name ?? id).join(', ')}.${e.forKeeps ? ' For a card.' : ''}`;
    case 'commit': return e.p === 0 ? '' : `${who(e.p)} ${e.n ? 'commits' : 'passes'}.`;
    case 'turn': return `Turn ${e.turn}.`;
    case 'unveil': return 'The face-down cards are turned up.';
    default: return '';
  }
}

export const ILIAC_ONLINE_REFUSALS = Object.freeze({
  taken: 'Someone sits in that chair.', full: 'Two already play at this table.', seated: 'You already sit here.', 'bad deck': 'The table will not take that deck.',
  'other game': 'Another game is being played at this table.', 'account seated': 'Your account already sits at a table here.', busy: 'The room is busy. Try again.',
  'table differs': 'That table has changed.', 'deck refused': 'The realm could not confirm that deck.', 'ranked closed': 'Ranked games are closed here.',
  'no game': 'No game is under way.', 'not seated': 'You do not sit in this game.', 'no table': 'Nobody sits at this table.',
  stale: 'Too late. That turn has already ended.',
});
const wordOf = (/** @type {any} */ book, /** @type {string} */ k) => (Object.hasOwn(book, k) ? book[k] : null);

export function iliacOnlineLine(/** @type {any} */ e, /** @type {(string|null)[]} */ names, /** @type {number} */ me) {
  const who = (p) => (p === me ? 'You' : names[p] ?? 'A player');
  switch (e.t) {
    case 'sit': return `${who(e.seat)} ${e.seat === me ? 'sit' : 'sits'} down to Iliac Hand.`;
    case 'leave': return e.idle ? `${e.seat === me ? 'You are' : `${e.name ?? 'A player'} is`} removed from the seat: the clock passed ${e.seat === me ? 'you' : 'them'} ${ILIAC_IDLE_TURNS} turns in a row.`
      : `${e.seat === me ? 'You' : e.name ?? 'A player'} ${e.seat === me ? 'stand' : 'stands'} up.`;
    case 'gone': return `${who(e.seat)} ${e.seat === me ? 'have' : 'has'} lost the connection. The seat is held for a moment.`;
    case 'back': return `${who(e.seat)} ${e.seat === me ? 'are' : 'is'} back at the table.`;
    case 'game': return `The holdings: ${e.holdings.map((id) => cardById(id)?.name ?? id).join(', ')}.${e.ranked ? ' A ranked game.' : ''}`;
    case 'commit': return e.seat === me ? (e.timeout ? 'Your time runs out and you pass.' : '') : `${who(e.seat)} ${e.timeout ? 'runs out of time and passes' : 'commits'}.`;
    case 'turn': return `Turn ${e.turn}.`;
    case 'unveil': return 'The face-down cards are turned up.';
    case 'end': return e.how === 'left' ? `${who(1 - e.winner)} ${1 - e.winner === me ? 'concede' : 'concedes'} the game.` : e.how === 'void' ? 'No contest. The game is abandoned.' : '';
    default: return '';
  }
}

export function lastLineOf(/** @type {any} */ last) {
  if (!last) return null;
  if (last.how === 'void') return 'No contest. The game was abandoned.';
  if (last.winner === null || last.winner === undefined) return 'The game is drawn.';
  const w = last.names?.[last.winner] ?? 'A player', l = last.names?.[1 - last.winner] ?? 'the other';
  return last.how === 'left' ? `${l} concedes. ${w} wins.` : `${w} beats ${l}${last.how === 'holdings' ? ' on the holdings' : last.how === 'power' ? ' on power' : ''}.`;
}

/** @param {{doc?: any, renderer: any, entity: any, say: (t: string) => void, holdCursor: () => (() => boolean), relock?: () => void, rand32: () => number, now: () => number, day: number|(() => number), key: string, grade: number, friendly: boolean, regulars: {name: string, seed: number, chair: number}[], frame: any, mySeatFeet: number[], chairFeet: (k: number) => number[], packPrice?: () => number|null, buyPack?: () => {ok: boolean, price: number}, onHoldem: () => void, onStand: () => void, gambit?: () => boolean, onGambit?: () => void, online?: {send: (w: any) => boolean, myId: () => (string|null), table: number, chairs: number, chair: number, now: () => number, rankedWhy: () => (string|null), vouch: (deck: string[]) => Promise<{ok: boolean, order?: string, why?: string}>, board?: () => Promise<any>, welcomes?: () => number}|null}} d */
export function openIliacTableGame(d) {
  noteFirstUse('tavern-cards');
  const g = {
    phase: /** @type {'setup'|'playing'|'over'} */ ('setup'), session: null, escrow: null, staged: [], pick: null, log: [], why: null,
    setup: { deck: null, foe: null, forKeeps: false }, landed: new Map(), draw: createIliacTableDraw(d.renderer, { doc: d.doc }),
    hud: null, release: d.holdCursor(), places: null, closed: false,
    mode: d.online ? 'online' : 'offline', remote: d.online ? new RemoteIliacTable({ myId: d.online.myId() }) : null,
    busy: false, sat: false, rankedOn: false, rankedLine: null, clockShown: -1, endWhy: null, board: null, boardBusy: false,
    seated: false, latch: /** @type {{gameNo: number, turn: number}|null} */ (null), welcomes: d.online?.welcomes?.() ?? 0, sitWelcome: 0, myGame: 0,
    rankedSeat: false, satDeck: /** @type {string[]|null} */ (null), vouching: false,
  };
  const online = () => g.mode === 'online';
  const mySeat = () => g.remote?.seat() ?? -1;
  const today = () => (typeof d.day === 'function' ? d.day() : d.day);
  const decks = () => binderDecks(binderOf(d.entity.items)).map((x) => ({ name: x.name, cards: x.cards, word: (() => { const r = deckRefusal(x.cards, d.entity.items); return r ? DECK_REFUSAL_WORDS[r] ?? r : null; })() }));
  const foes = () => d.regulars.map((r) => ({ ...r, temper: iliacTemperOf(r.seed), paid: forfeitsFor(d.entity.iliacForfeits, d.key, today()).includes(r.name) }));
  // A card won from a regular is minted on this device, so online tables play for fun.
  // A regular who already paid a card tonight plays for fun too.
  const keepsWhy = () => {
    if (d.friendly) return 'Online, a regulars\' table plays for fun.';
    const f = foes()[g.setup.foe ?? -1];
    return f?.paid ? `${f.name} has paid a card tonight.` : null;
  };
  const onlineModel = (now) => {
    const r = g.remote, why = d.online.rankedWhy(), st = r.state;
    const view = r.view();
    return {
      ranked: g.phase === 'setup' ? g.rankedOn : st?.game ? !!st.ranked : st?.last ? !!st.last.ranked : g.rankedSeat,
      rankedOn: g.rankedOn, rankedOk: !why, rankedWhy: why, busy: g.busy, regularsOk: mySeat() < 0 && !g.sat && !g.busy && d.regulars.length > 0,
      waiting: r.waiting(), watching: mySeat() < 0 && !!st?.game, clock: r.clockLeft(now), error: null, rankedLine: g.rankedLine,
      lastLine: mySeat() < 0 ? lastLineOf(st?.last) : null,
      board: g.board, boardBusy: g.boardBusy,
      seating: g.sat && !g.seated, full: !!st?.seats?.every(Boolean),
      committing: !!g.latch && g.latch.gameNo === r.mine?.gameNo && g.latch.turn === view?.turn,
    };
  };
  const paint = () => {
    if (g.closed) return;
    if (online()) {
      const view = g.remote.view();
      g.hud.render(iliacHudModel({
        phase: g.phase, view, staged: g.staged, pick: g.pick, log: g.log, why: g.why, friendly: false, online: onlineModel(d.online.now()),
        setup: { decks: decks(), foes: [], deck: g.setup.deck, foe: null }, end: g.endWhy, packPrice: d.packPrice?.() ?? null, gambit: !!d.gambit?.(),
      }));
      return;
    }
    const s = g.session;
    const view = s?.view() ?? null;
    g.hud.render(iliacHudModel({
      phase: g.phase, view, staged: g.staged, pick: g.pick, log: g.log, why: g.why, friendly: d.friendly,
      setup: { decks: decks(), foes: foes(), deck: g.setup.deck, foe: g.setup.foe, forKeeps: g.setup.forKeeps, keepsOk: !keepsWhy(), keepsWhy: keepsWhy() },
      end: s?.over ?? null, prize: s?.prize ?? null, packPrice: d.packPrice?.() ?? null, gambit: !!d.gambit?.(),
    }));
  };
  const liftCard = (/** @type {any[]} */ items, /** @type {string|null} */ id) => {
    const at = id ? items.findIndex((x) => isIliacCard(x) && x.card === id) : -1;
    if (at < 0) return null;
    if ((items[at].stackCount ?? 1) > 1) { items[at].stackCount -= 1; return mintIliacCard(id); }
    return items.splice(at, 1)[0];
  };
  const deal = (now) => {
    const ds = decks(), fs = foes();
    const deck = ds[g.setup.deck ?? -1], foe = fs[g.setup.foe ?? -1];
    if (!deck || deck.word || !foe) { paint(); return; }
    const forKeeps = g.setup.forKeeps && !keepsWhy();
    g.session = new IliacTableSession({
      player: { id: 'you', name: d.entity.name || 'You', deck: deck.cards.slice() },
      patron: { id: `regular:${foe.chair}`, name: foe.name, temper: foe.temper, grade: d.grade, deck: patronDeck(foe.seed, foe.temper, d.grade) },
      rand32: d.rand32, now, forKeeps,
    });
    if (g.session.over === 'refused') { g.why = 'The table could not deal that deck.'; g.session = null; paint(); return; }
    // The staked card is lifted out of the pack at the deal and held in `g.escrow`: home on a win or a draw, to the
    // regular on a loss.
    g.escrow = forKeeps ? liftCard(d.entity.items, g.session.stake) : null;
    if (forKeeps && !g.escrow) { g.why = 'The table could not deal that deck.'; g.session = null; paint(); return; }
    g.places = iliacPlaces(d.frame, d.mySeatFeet, d.chairFeet(foe.chair), 0);
    g.landed.clear();
    g.phase = 'playing';
    g.staged = []; g.pick = null; g.log = []; g.why = null;
    d.say(forKeeps ? `You deal Iliac Hand with ${foe.name}, playing for a card. Your ${cardById(g.escrow.card)?.name ?? 'card'} is on the table.` : `You deal Iliac Hand with ${foe.name}.`);
    frame(now);
  };
  const settle = () => {
    const s = g.session;
    if (!s?.over || s.settled) return;
    s.settled = true;
    const foe = s.seats[1];
    const held = g.escrow;
    g.escrow = null;
    if (s.prize?.from === 'patron') {
      const c = mintIliacCard(s.prize.card);
      if (c) addItem(d.entity.items, c);
      if (held) addItem(d.entity.items, held);
      d.entity.iliacForfeits = forfeitsAfter(d.entity.iliacForfeits, d.key, today(), foe.name);
      d.say(`${foe.name} pays you a card: ${cardById(s.prize.card)?.name ?? 'a card'}.`);
    } else if (s.prize?.from === 'player') {
      if (held) d.say(`${foe.name} takes a card from your deck: ${cardById(held.card)?.name ?? 'a card'}.`);
    } else if (held) addItem(d.entity.items, held);
  };
  function frame(now) {
    if (g.closed) return;
    if (d.online) {
      const w = d.online.welcomes?.() ?? 0;
      if (w !== g.welcomes) {
        g.welcomes = w;
        d.online.send({ op: 'look', table: d.online.table });
      }
    }
    if (online()) {
      const left = g.remote.clockLeft(d.online.now());
      if (left !== g.clockShown) { g.clockShown = left; if (g.phase === 'playing') paint(); }
      return;
    }
    const s = g.session;
    if (!s) return;
    s.tick(now);
    const events = s.drain();
    for (const e of events) { const line = iliacEventLine(e, s.seats.map((x) => x.name)); if (line) g.log.push(line); }
    g.log = g.log.slice(-12);
    if (s.over && g.phase === 'playing') { g.phase = 'over'; settle(); }
    if (events.length || g.phase !== 'setup') {
      const v = s.view();
      if (v?.players[0].committed || events.some((e) => e.t === 'turn')) { g.staged = []; g.pick = null; }
      if (v) iliacLanded(g.landed, v, now / 1000, false);
      if (events.length) paint();
    }
  }
  function press(id, value) {
    if (g.closed) return;
    const now = d.now();
    if (id === 'stand') { d.onStand(); return; }
    if (id === 'holdem') { d.onHoldem(); return; }
    if (id === 'gambit') { d.onGambit?.(); return; }
    if (id === 'pack') { const r = d.buyPack?.(); if (r) d.say(r.ok ? `You buy a pack of Iliac Hand cards for ${r.price} gold. Use it from your pack to open it.` : `A pack costs ${r.price} gold, and you cannot afford it.`); paint(); return; }
    if (online()) { pressOnline(id, value); return; }
    if (g.phase === 'setup') {
      if (id === 'deck') g.setup.deck = value;
      else if (id === 'foe') g.setup.foe = value;
      else if (id === 'keeps') g.setup.forKeeps = !g.setup.forKeeps;
      else if (id === 'deal') { deal(now); return; }
      paint();
      return;
    }
    if (g.phase === 'over') {
      if (id === 'again') { g.phase = 'setup'; g.session = null; g.landed.clear(); g.log = []; paint(); }
      return;
    }
    const view = g.session?.view();
    if (!view) return;
    if (id === 'pick') g.pick = g.pick === value ? null : value;
    else if (id === 'hold' && g.pick !== null) {
      const next = [...g.staged, { card: g.pick, holding: value }];
      const no = stagedRefusal(view, next);
      if (no) g.why = ILIAC_REFUSAL_WORDS[no] ?? no; else { g.staged = next; g.pick = null; g.why = null; }
    } else if (id === 'unstage') g.staged = g.staged.filter((_, k) => k !== value);
    else if (id === 'clear') { g.staged = []; g.pick = null; }
    else if (id === 'commit') {
      const no = g.session.playerCommit(g.staged, now);
      if (no) g.why = ILIAC_REFUSAL_WORDS[no] ?? no;
      else { g.log.push(g.staged.length ? `You commit ${g.staged.length} ${g.staged.length === 1 ? 'play' : 'plays'}.` : 'You pass.'); g.staged = []; g.pick = null; }
      frame(now);
    }
    paint();
  }
  function pressOnline(id, value) {
    if (g.phase === 'setup') {
      if (g.busy && id !== 'board') { paint(); return; }
      if (id === 'deck') g.setup.deck = value;
      else if (id === 'ranked') { if (!d.online.rankedWhy()) g.rankedOn = !g.rankedOn; }
      else if (id === 'regulars') { if (mySeat() < 0 && !g.sat && d.regulars.length) { g.mode = 'regulars'; g.why = null; } }
      else if (id === 'deal') { sitOnline(); return; }
      else if (id === 'board') { seasonBoard(); return; }
      paint();
      return;
    }
    const view = g.remote.view();
    if (id === 'pick') g.pick = g.pick === value ? null : value;
    else if (id === 'hold' && g.pick !== null && view) {
      const next = [...g.staged, { card: g.pick, holding: value }];
      const no = stagedRefusal(view, next);
      if (no) g.why = ILIAC_REFUSAL_WORDS[no] ?? no; else { g.staged = next; g.pick = null; g.why = null; }
    } else if (id === 'unstage') g.staged = g.staged.filter((_, k) => k !== value);
    else if (id === 'clear') { g.staged = []; g.pick = null; }
    else if (id === 'commit' && view && stagedRefusal(view, g.staged) === null) {
      const at = { gameNo: g.remote.mine?.gameNo ?? -1, turn: view.turn };
      // One commit per turn is in flight and names its game and turn, so a second press cannot commit the next.
      if (g.latch && g.latch.gameNo === at.gameNo && g.latch.turn === at.turn) { paint(); return; }
      if (d.online.send({ op: 'commit', table: d.online.table, gameNo: at.gameNo, turn: at.turn, plays: g.staged })) { g.latch = at; g.log.push(g.staged.length ? `You commit ${g.staged.length} ${g.staged.length === 1 ? 'play' : 'plays'}.` : 'You pass.'); g.why = null; }
      else g.why = 'The table is not responding. Try again.';
    }
    paint();
  }
  function revouch() {
    const deck = g.satDeck;
    if (!deck) { g.rankedSeat = false; return; }
    g.vouching = true;
    d.online.vouch(deck.slice()).then((r) => {
      g.vouching = false;
      if (g.closed || !g.rankedSeat) return;
      if (r?.ok && r.order) { d.online.send({ op: 'vouch', table: d.online.table, order: r.order }); return; }
      g.rankedSeat = false;
      g.why = `${r?.why ?? 'The realm could not confirm that deck.'} You play friendly games at this table from now on.`;
      paint();
    }, () => { g.vouching = false; });
  }
  function seasonBoard() {
    if (g.board) { g.board = null; paint(); return; }
    if (!d.online.board || g.boardBusy) return;
    g.boardBusy = true; paint();
    d.online.board().then((r) => {
      g.boardBusy = false;
      if (g.closed) return;
      g.board = r?.ok && r.data ? r.data : { error: 'The season board is not responding. Try again.' };
      paint();
    }, () => { g.boardBusy = false; if (!g.closed) { g.board = { error: 'The season board is not responding. Try again.' }; paint(); } });
  }
  function sitOnline() {
    const deck = decks()[g.setup.deck ?? -1];
    if (!deck || deck.word || g.busy) { paint(); return; }
    const go = (order) => {
      if (g.closed || !online() || g.phase !== 'setup') return;
      const ok = d.online.send({ op: 'sit', table: d.online.table, chair: d.online.chair, chairs: d.online.chairs, deck: deck.cards.slice(), ...(order ? { order } : {}) });
      if (!ok) { g.why = 'The table is not responding. Try again.'; paint(); return; }
      g.sat = true; g.phase = 'playing'; g.staged = []; g.pick = null; g.why = null; g.rankedLine = null;
      g.satDeck = deck.cards.slice(); g.rankedSeat = !!order;
      g.sitWelcome = g.welcomes;
      paint();
    };
    if (g.rankedOn && !d.online.rankedWhy()) {
      g.busy = true; paint();
      d.online.vouch(deck.cards.slice()).then((r) => {
        g.busy = false;
        if (g.closed) return;
        if (!r?.ok || !r.order) { g.why = r?.why ?? 'The realm could not confirm that deck.'; paint(); return; }
        go(r.order);
      }, () => { g.busy = false; if (!g.closed) { g.why = 'The realm is not responding. Try again.'; paint(); } });
      return;
    }
    go(null);
  }
  function relay(f) {
    if (g.closed || !d.online || f.table !== d.online.table) return;
    const now = d.now();
    const events = g.remote.apply(f, d.online.now());
    if (f.mine || typeof f.error === 'string') g.latch = null;
    if (!online()) return;
    const watched = (st) => (st?.game ? 'playing' : st?.last && st.seats.every(Boolean) ? 'over' : 'setup');
    if (typeof f.error === 'string') {
      g.why = wordOf(ILIAC_ONLINE_REFUSALS, f.error) ?? wordOf(ILIAC_REFUSAL_WORDS, f.error) ?? f.error;
      if (mySeat() < 0 && g.sat && !g.seated) { g.sat = false; g.phase = watched(g.remote.state); }
      paint();
      return;
    }
    if (typeof f.receipt === 'string') { g.rankedLine = 'The result counts on the season board.'; paint(); return; }
    const me = mySeat();
    const st = g.remote.state;
    const names = st?.seats?.map((x) => x?.name ?? null) ?? [];
    let ended = false, dealt = false, asked = false;
    for (const e of events) {
      const line = iliacOnlineLine(e, names, me) || (e.t === 'commit' ? '' : iliacEventLine(e, names));
      if (line) g.log.push(line);
      if (e.t === 'game') dealt = true;
      if (e.t === 'turn') g.why = null;
      if (e.t === 'vouch') asked = true;
      if (e.t === 'end') {
        ended = true; g.why = null;
        g.endWhy = e.how === 'void' ? 'void' : e.how === 'left' && e.winner === me ? 'won-left' : null;
      }
    }
    g.log = g.log.slice(-12);
    if (me >= 0 && st?.game && st.gameNo !== g.myGame) dealt = true;
    if (dealt) { g.staged = []; g.pick = null; g.endWhy = null; g.rankedLine = null; g.landed.clear(); g.places = null; g.latch = null; g.why = null; }
    if (me >= 0 && st?.game) g.myGame = st.gameNo;
    if (ended) { g.staged = []; g.pick = null; }
    if (me < 0 && g.sat && !g.seated && f.state && f.events?.length === 0 && g.sitWelcome < g.welcomes) { g.sat = false; g.why = 'Your seat did not register. Sit down again.'; }
    if (me >= 0) { g.sat = true; g.seated = true; g.phase = st?.game ? 'playing' : g.myGame && st?.last?.gameNo === g.myGame ? 'over' : 'playing'; }
    else if (g.seated) {
      g.seated = false; g.sat = false; g.why = g.why ?? 'You are no longer seated at this table.';
      g.phase = watched(st);
    } else if (!g.sat) g.phase = watched(st);
    if (st?.game && !g.places && st.seats.every(Boolean)) g.places = iliacPlaces(d.frame, d.chairFeet(st.seats[0].chair), d.chairFeet(st.seats[1].chair), me >= 0 ? me : 0);
    const v = g.remote.view();
    if (v?.players?.[v.viewer]?.committed) { g.staged = []; g.pick = null; }
    if (v) iliacLanded(g.landed, v, now / 1000, false);
    paint();
    if (asked && g.rankedSeat && g.seated && !g.vouching) revouch();
  }
  const lawful = decks().findIndex((x) => !x.word);
  g.setup.deck = lawful >= 0 ? lawful : null;
  g.setup.foe = d.regulars.length ? 0 : null;
  g.hud = createIliacTableHud({ onPress: press, doc: d.doc });
  paint();
  if (d.online) d.online.send({ op: 'look', table: d.online.table });
  return {
    g, press, frame, relay,
    draw(now) {
      const v = online() ? g.remote.view() : g.session?.view();
      if (!v || !g.places) return;
      g.draw.draw(iliacPoses(v, g.places, now / 1000, g.landed));
    },
    playing: () => g.phase === 'playing',
    staked: () => !g.closed && g.phase === 'playing' && !!g.session?.forKeeps,
    // `concede` false is a load's road: no concession is made, because the save it loaded predates the deal.
    close({ concede = true } = {}) {
      if (g.closed) return;
      if (concede && g.session && !g.session.over) { g.session.leave(d.now()); settle(); }
      if (d.online && (mySeat() >= 0 || g.sat)) d.online.send({ op: 'stand', table: d.online.table, gameNo: g.remote.state?.gameNo ?? 0 });
      g.closed = true;
      g.hud?.destroy();
      g.draw?.destroy();
      if (g.release?.()) d.relock?.();
    },
  };
}
