// @ts-check
import { rankOf, suitOf, isCard } from '../net/cardLaw.js';
import { SUIT_CROWNS, rankLabel, cardTitle, paintFace, paintBack } from '../render/cardFaces.js';
import { BUY_IN_MIN_BB, BUY_IN_START_BB } from '../cards/cardTableSession.js';
import { noteFirstUse } from './tutorials.js';
import { cardPanelChromeCss, dressCardPanel, foldWords } from './cardPanelKit.js';
import { PIXELIFY_FIVE_FACE } from './pixelifyFive.js';
import { playGambitWord } from './gambitTableWords.js';
import { t } from './textManager.js';

export const cardFace = (c) => (isCard(c)
  ? { card: c, text: `${rankLabel(rankOf(c))} ${SUIT_CROWNS[suitOf(c)].crown}`, colour: SUIT_CROWNS[suitOf(c)].colour, title: cardTitle(c) }
  : { card: -1, text: '', colour: null, title: cardTitle(c), back: true });
export const PANEL_CARD_W = 32;
export const PANEL_CARD_H = 45;

export const buyInPicks = (b) => (b && b.max > b.min ? [{ label: 'Min', value: b.min }, { label: 'Max', value: b.max }] : []);
/**
 * @param {{min: number, max: number}} raise
 * @param {number} currentBet
 * @param {number} call
 * @param {number} pot
 * @param {number} step
 */
export function raisePicks(raise, currentBet, call, pot, step) {
  const s = Math.max(1, step | 0), out = [];
  for (const [label, add] of /** @type {[string, number][]} */ ([[t('cards.table.halfPot', '½ pot'), Math.floor((pot + call) / 2)], ['Pot', pot + call]])) {
    const to = Math.min(raise.max, raise.min + Math.round((currentBet + add - raise.min) / s) * s);
    if (to > raise.min && to < raise.max && !out.some((p) => p.to === to)) out.push({ label, to });
  }
  return out;
}

/** @param {{phase: 'buyin'|'playing'|'over', view?: any, legal?: any, buyIn?: {min: number, max: number}|null, stakes: {sb: number, bb: number}, friendly?: boolean, log?: string[], why?: string|null, refused?: string|null, online?: {waiting: boolean, clock: number, error: string|null, regulars?: boolean, gold?: boolean}|null, gold?: boolean, staking?: boolean, topUp?: number|null, iliac?: boolean, gambit?: boolean, packPrice?: number|null}} p */
export function cardHudModel({ phase, view = null, legal = null, buyIn = null, stakes, friendly = false, log = [], why = null, online = null, gold = false, staking = false, topUp = null, iliac = false, gambit = false, packPrice = null, refused = null }) {
  const unit = friendly ? 'chips' : 'gold';
  const title = `Card table: ${stakes.sb}/${stakes.bb} ${unit}`;
  const note = gold ? t('cards.table.noteGold', 'A gold table. The realm holds your stake, and you keep what you have when you stand up.')
    : online ? t('cards.table.noteRoom', 'A friendly game with the room. No gold changes hands.') : friendly ? t('cards.table.noteFriendly', 'A friendly game. Online, no gold changes hands at a patrons\' table.') : null;
  if (phase === 'buyin') {
    return {
      phase, title, note, unit,
      tone: staking ? 'wait' : refused || !buyIn ? 'warn' : null,
      buyIn: buyIn ? { min: buyIn.min, max: buyIn.max, value: Math.min(buyIn.max, Math.max(buyIn.min, BUY_IN_START_BB * stakes.bb)), picks: buyInPicks(buyIn) } : null,
      message: staking ? t('cards.table.staking', 'The realm is holding your stake...') : refused ? `${refused}${buyIn ? ` (Buy in for ${buyIn.min}-${buyIn.max} ${unit}.)` : ''}` : buyIn ? `Buy in for ${buyIn.min}-${buyIn.max} ${unit}.` : `You need ${BUY_IN_MIN_BB * stakes.bb} ${unit} to sit in at these stakes.`,
      actions: [
        { id: 'deal', label: t('cards.table.dealIn', 'Deal me in'), enabled: !!buyIn && !staking },
        ...(iliac ? [{ id: 'iliac', label: t('cards.table.playIliac', 'Play Iliac Hand'), enabled: !staking }] : []),
        ...(gambit ? [{ id: 'gambit', label: playGambitWord(), enabled: !staking }] : []),
        ...(packPrice ? [{ id: 'pack', label: `Buy a card pack (${packPrice} gold)`, enabled: !staking }] : []),
        { id: 'stand', label: t('cards.table.standUp', 'Stand up'), enabled: true },
      ],
    };
  }
  const hand = view?.hand ?? null;
  const sd = !hand ? view?.showdown ?? null : null;
  const you = view ? view.seats.findIndex((s) => s.kind === 'player') : -1;
  const won = sd ? new Set(showdownWinners(sd).flatMap((w) => w.seats)) : null;
  const seats = (view?.seats ?? []).map((s, i) => {
    const k = view.handSeats.indexOf(i);
    const h = hand && k >= 0 ? hand.seats[k] : null;
    const shown = sd ? sd.holes?.[sd.seats.indexOf(i)] ?? null : null;
    return {
      name: s.name, you: i === you, stack: h ? h.stack : s.stack, bet: h ? h.bet : 0,
      button: i === view.button,
      state: s.gone ? 'gone' : sd ? (won.has(i) ? 'won' : '') : !h ? (hand ? 'out' : '') : h.folded ? 'folded' : h.allIn ? 'all in' : hand.toAct === k ? 'to act' : '',
      cards: sd ? (shown ? shown.map(cardFace) : []) : h && h.hole ? h.hole.map(cardFace) : h && !h.folded ? [cardFace(-1), cardFace(-1)] : [],
    };
  });
  const pot = hand ? hand.seats.reduce((a, s) => a + s.total, 0) : sd ? sd.result.pots.reduce((a, p) => a + p.amount, 0) : 0;
  const present = seats.filter((_, i) => view.seats[i].kind !== 'empty');
  const actions = [];
  if (phase === 'playing' && legal) {
    actions.push({ id: 'fold', label: 'Fold', enabled: true });
    actions.push(legal.check ? { id: 'check', label: 'Check', enabled: true } : { id: 'call', label: `Call ${legal.call}`, enabled: legal.call > 0 });
    if (legal.raise) {
      const bet = hand.currentBet === 0;
      const step = Math.max(1, stakes.sb);
      actions.push({ id: 'raise', label: bet ? t('cards.table.bet', 'Bet') : t('cards.table.raiseTo', 'Raise to'), enabled: true, min: legal.raise.min, max: legal.raise.max, step, picks: raisePicks(legal.raise, hand.currentBet, legal.call, pot, step) });
      actions.push({ id: 'allin', label: `All in (${legal.raise.max})`, enabled: true, to: legal.raise.max });
    }
  }
  if (online?.waiting && online.regulars !== false) actions.push({ id: 'regulars', label: t('cards.table.playRegulars', 'Play the regulars'), enabled: true });
  if (phase === 'playing' && topUp > 0) actions.push({ id: 'topup', label: `Top up ${topUp}`, enabled: !staking });
  const inHand = !!hand && view.handSeats.includes(you);
  if ((online && !inHand) || (phase === 'over' && why === 'other game')) {
    if (iliac) actions.push({ id: 'iliac', label: t('cards.table.playIliac', 'Play Iliac Hand'), enabled: !staking });
    if (gambit) actions.push({ id: 'gambit', label: playGambitWord(), enabled: !staking });
    if (packPrice) actions.push({ id: 'pack', label: `Buy a card pack (${packPrice} gold)`, enabled: !staking });
  }
  actions.push({ id: 'stand', label: phase === 'over' ? t('cards.table.leave', 'Leave the table') : t('cards.table.standUp', 'Stand up'), enabled: true });
  const message = phase === 'over'
    ? (why === 'broke' ? t('cards.table.overBroke', 'You are out of chips.') : why === 'empty' ? t('cards.table.overEmpty', 'The table has emptied. Every patron is broke.') : why === 'stood' ? t('cards.table.overStood', 'You were removed from the table.') : why === 'other game' ? HOLDEM_REFUSALS['other game'] : t('cards.table.overLeave', 'You leave the table.'))
    : sd ? showdownLine(sd, view.seats.map((x) => x.name), you)
      : online?.waiting ? t('cards.table.waitSeat', 'Waiting for another player to sit down.')
      : !hand ? t('cards.table.dealing', 'The next hand is being dealt...') : legal ? (online?.clock ? `Your turn: ${online.clock} s.` : t('cards.table.yourTurn', 'Your turn.')) : t('cards.table.waitingOn', 'Waiting on {who}...', { who: seats.find((s) => s.state === 'to act')?.name ?? 'the table' });
  return {
    phase, title, note, unit, seats: present, pot,
    board: hand ? hand.board.map(cardFace) : sd ? sd.board.map(cardFace) : [],
    street: hand?.street ?? (sd ? 'showdown' : null),
    tone: online?.error && !legal ? 'warn' : phase === 'playing' && legal ? 'turn' : null,
    actions, message: online?.error && !legal ? `${message} (${HOLDEM_REFUSALS[online.error] ?? t('cards.table.refusedFallback', 'The table refused that.')})` : message, log: log.slice(-6),
  };
}

/** @param {{seats: number[], result: any}} sd */
export function showdownWinners(sd) {
  const pots = sd.result.pots.map((p, i) => ({ ...p, i }));
  const contested = sd.result.shown ? pots.filter((p) => p.eligible.length > 1) : pots.slice(0, 1);
  return contested.map((p) => ({
    pot: p.i, amount: p.amount, seats: p.winners.map((k) => sd.seats[k] ?? k),
    cat: sd.result.shown && p.winners.length ? sd.result.hands?.[p.winners[0]]?.cat ?? null : null,
  }));
}

export const HAND_SAID = Object.freeze(['high card', 'a pair', 'two pair', 'three of a kind', 'a straight', 'a flush', 'a full house', 'four of a kind', 'a straight flush']);

export function showdownLine(sd, names, you = -1) {
  const lines = showdownWinners(sd).map((w, n) => {
    const who = w.seats.map((i) => (i === you ? t('cards.table.you', 'You') : names[i] ?? t('cards.table.someone', 'Someone')));
    const one = who.length === 1;
    const verb = !one ? 'split' : w.seats[0] === you ? 'take' : 'takes';
    const what = n === 0 ? t('cards.table.thePot', 'the pot') : t('cards.table.sidePot', 'a side pot');
    const how = w.cat != null ? ` with ${HAND_SAID[w.cat]}` : '';
    return `${who.join(' and ')} ${verb} ${what}${how}.`;
  });
  return lines.length ? lines.join(' ') : t('cards.table.handOver', 'The hand is over.');
}

export const HOLDEM_REFUSALS = Object.freeze({ 'other game': 'Another game is being played at this table.', taken: 'That chair is taken.', seated: 'You already sit at this table.', 'not your turn': 'It is not your turn.', refused: 'The table refused that.', 'no table': 'The table has closed.', 'bad table': 'The table cannot open.', 'no such chair': 'No such chair.', 'no hand': 'No hand is being played.', 'table differs': 'That table is set up for different seats or stakes.', 'account seated': 'You already sit at a table here.', busy: 'The table is busy. Try again.', 'gold table': 'That table plays for gold. Only a realm character can stake there.', 'friendly table': 'That table plays for chips.', 'bad stake': 'That stake is outside the table\'s buy-in.', 'stake spent': 'That stake has been spent. Buy in again to sit.', 'stake refused': 'The table will not take that stake.', 'stake elsewhere': 'That stake was for another table. It has been returned to you.', 'stakes closed': 'The table cannot take stakes right now.', 'stake too old': 'That stake is too old to return here.', 'cashed out': 'Your stake there has been returned. Buy in again to sit.', 'in hand': 'Top up between hands.', 'not seated': 'You are not seated at that table.' });

export function eventLine(e, names, you = -1) {
  const me = e.seat === you;
  const who = me ? t('cards.table.you', 'You') : names[e.seat] ?? t('cards.table.someone', 'Someone');
  const s = me ? '' : 's';
  switch (e.t) {
    case 'hand': return `Hand ${e.hand}: ${e.button === you ? t('cards.table.youDeal', 'you deal') : `${names[e.button] ?? 'someone'} deals`}.`;
    case 'act':
      if (e.timeout) return `${who} ${me ? 'are' : 'is'} out of time and ${e.type === 'check' ? (me ? 'check' : 'checks') : (me ? 'fold' : 'folds')}.`;
      if (e.allIn) return `${who} ${me ? 'go' : 'goes'} all in${e.paid > 0 ? ` (${e.paid})` : ''}.`;
      if (e.type === 'raise') return e.bet ? `${who} bet${s} ${e.to}.` : `${who} raise${s} to ${e.to}.`;
      if (e.type === 'call') return `${who} call${s} ${e.paid}.`;
      return `${who} ${e.type}${s}.`;
    case 'street': return `The ${e.street}.`;
    case 'showdown': return showdownLine(e, names, you);
    case 'leave': return e.broke === undefined ? `${e.name} is broke and leaves for the night.` : me ? (e.broke ? t('cards.table.leaveBroke', 'You are out of chips and stand up.') : t('cards.table.leaveStand', 'You stand up.')) : e.broke ? `${e.name} is out of chips and stands up.` : `${e.name} stands up.`;
    case 'sit': return me ? t('cards.table.youSit', 'You sit down.') : `${e.name} sits down.`;
    case 'topup': return me ? `You top up by ${e.amount} gold.` : `${e.name} tops up by ${e.amount}.`;
    case 'over': return e.why === 'broke' ? t('cards.table.eventBroke', 'You are broke.') : e.why === 'empty' ? t('cards.table.eventEmpty', 'The table has emptied.') : t('cards.table.leaveStand', 'You stand up.');
    default: return '';
  }
}

const STYLE_ID = 'dfcards-style';
const SLIDER_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
export const CARD_TABLE_CSS = `
${PIXELIFY_FIVE_FACE}
${cardPanelChromeCss('.dfcards')}
.dfcards{left:50%;bottom:18px;transform:translateX(-50%);box-sizing:border-box;min-width:min(520px,calc(100vw - 32px));max-width:min(760px,calc(100vw - 32px))}
@media (min-width:1000px){.dfcards{left:auto;right:16px;transform:none;min-width:0;width:430px}}
.dfcards.collapsed .seats,.dfcards.collapsed .board{display:none}
.dfcards .seats{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}
.dfcards .seat{flex:1 1 90px;min-width:0;padding:4px 6px 5px;border-width:2px;border-style:solid}
body .dfcards .seat.you{border-color:var(--ui-accent-hi) var(--ui-accent-lo) #5c3f1a var(--ui-accent)}
body .dfcards .seat.to-act{box-shadow:0 0 0 1px var(--ui-outline),inset 0 0 0 1px rgba(243,207,134,.85),0 0 10px rgba(243,207,134,.35)}
body .dfcards .seat.won{border-color:var(--ui-accent-hi) var(--ui-accent-lo) #5c3f1a var(--ui-accent);background-color:rgba(84,62,22,.85)}
.dfcards .seat.folded,.dfcards .seat.gone,.dfcards .seat.out{opacity:.5}
.dfcards .seat .nm{font-size:13px;color:var(--ui-text);overflow-wrap:anywhere;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfcards .seat.you .nm,.dfcards .seat.won .nm{color:var(--ui-accent-hi)}
.dfcards .seat .st{font-size:var(--ui-fs-xs, 12px);color:var(--cp-word);font-variant-numeric: lining-nums tabular-nums}
.dfcards .cards{display:flex;gap:4px;align-items:center;min-height:45px;margin-top:3px}
.dfcards .card-face{display:inline-block;min-width:26px;padding:3px 4px;background:#f4ecd8;color:#1a1a1a;text-align:center;font-size:var(--ui-fs-sm, 14px);box-shadow:0 0 0 1px var(--ui-outline)}
.dfcards .card-face.painted{padding:0;min-width:0;width:32px;height:45px;background:none;line-height:0;box-shadow:0 0 0 1px var(--ui-outline),2px 2px 0 rgba(0,0,0,.45)}
.dfcards .card-face.painted canvas{display:block;width:32px;height:45px}
.dfcards .card-face.back{background:repeating-linear-gradient(45deg,#5a1e1e,#5a1e1e 4px,#7a2a2a 4px,#7a2a2a 8px)}
.dfcards .board{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin:0 0 6px;padding:5px 6px;border-width:2px;border-style:solid}
.dfcards .board .cards{margin:0}
.dfcards .board .pot{margin-left:auto;padding:2px 8px;border-width:2px;border-style:solid;font-size:13px;color:var(--ui-accent-hi);white-space:nowrap;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfcards .slide{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 1 100%}
.dfcards .slide .amt{min-width:72px;color:var(--ui-accent-hi);font-variant-numeric: lining-nums tabular-nums;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfcards button.pick{padding:1px 8px;font-size:var(--ui-fs-xs, 12px)}
.dfcards input[type=range]{width:min(160px,40vw);flex:1 1 120px}
`;
const PRIMARY_ACTS = new Set(['deal', 'check', 'call']);
const QUIET_ACTS = new Set(['stand']);

const swallowPresses = (node) => {
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) node.addEventListener(t, swallow);
};

/** @param {{onPress: (id: string, value?: number) => void, doc?: any}} p */
export function createCardTableHud({ onPress, doc = document }) {
  noteFirstUse('tavern-cards');
  if (doc?.getElementById && !doc.getElementById(STYLE_ID)) {
    const s = doc.createElement('style');
    s.id = STYLE_ID; s.textContent = CARD_TABLE_CSS;
    (doc.head ?? doc.body)?.append(s);
  }
  dressCardPanel(doc);
  const root = doc.createElement('div');
  root.className = 'dfcards';
  swallowPresses(root);
  root.addEventListener('keydown', (e) => { if (e.target?.type === 'range' && SLIDER_KEYS.has(e.key)) e.stopPropagation(); });
  doc.body?.append(root);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const painted = (c) => {
    const cv = doc.createElement('canvas'), ctx = cv.getContext?.('2d');
    if (!ctx) return null;
    cv.width = PANEL_CARD_W * 2; cv.height = PANEL_CARD_H * 2;
    if (c.back) paintBack(ctx, cv.width, cv.height); else paintFace(ctx, c.card, cv.width, cv.height);
    return cv;
  };
  const cardsOf = (list) => {
    const box = el('div', 'cards');
    for (const c of list) {
      const cv = painted(c);
      const n = el('span', `card-face${cv ? ' painted' : ''}${c.back ? ' back' : ''}`, cv ? null : c.text);
      if (cv) n.append(cv);
      if (c.colour && n.style) n.style.color = c.colour;
      n.title = c.title;
      box.append(n);
    }
    return box;
  };
  let alive = true, sliderValue = null, shownKey = null, msgEl = null, collapsed = false;
  const amount = (v, m) => `${v}${m.unit ? ` ${m.unit}` : ''}`;
  const picksFor = (list, range, onPick) => list.map((p) => {
    const b = el('button', 'pick', p.label);
    b.title = String(p.value ?? p.to);
    b.addEventListener('click', () => { range.value = String(p.value ?? p.to); sliderValue = Number(range.value); onPick(); });
    return b;
  });
  const foldToggle = () => {
    const fold = el('span', 'fold', collapsed ? '+' : '−');
    fold.setAttribute?.('role', 'button'); fold.setAttribute?.('tabindex', '0');
    const say = () => {
      fold.textContent = collapsed ? '+' : '−';
      foldWords(fold, collapsed);
      fold.setAttribute?.('aria-expanded', String(!collapsed));
    };
    say();
    const flip = () => { collapsed = !collapsed; root.className = `dfcards${collapsed ? ' collapsed' : ''}`; say(); };
    fold.addEventListener('click', flip);
    fold.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault?.(); e.stopPropagation?.(); flip(); } });
    return fold;
  };
  return {
    root,
    render(m) {
      if (!alive) return;
      const key = JSON.stringify({ ...m, message: null });
      if (key === shownKey && msgEl) { msgEl.textContent = m.message; return; }
      shownKey = key;
      root.replaceChildren();
      const head = el('h3', 'tablehead');
      head.append(el('span', 'tabletitle', m.title), foldToggle());
      root.append(head);
      if (m.note) root.append(el('div', 'tablenote', m.note));
      if (m.seats) {
        const seats = el('div', 'seats');
        for (const s of m.seats) {
          const box = el('div', `seat${s.you ? ' you' : ''}${s.state ? ` ${s.state.replace(' ', '-')}` : ''}`);
          box.append(el('div', 'nm', `${s.button ? '● ' : ''}${s.name}${s.state && s.state !== 'to act' ? ` (${s.state})` : ''}`));
          box.append(el('div', 'st', `${s.stack}${s.bet ? ` · in ${s.bet}` : ''}`));
          box.append(cardsOf(s.cards));
          seats.append(box);
        }
        root.append(seats);
        const board = el('div', 'board');
        board.append(cardsOf(m.board), el('span', 'pot', `${m.street && m.street !== 'preflop' ? `${m.street[0].toUpperCase()}${m.street.slice(1)} - ` : ''}Pot ${m.pot}`));
        root.append(board);
      }
      msgEl = el('div', `msg${m.tone ? ` ${m.tone}` : ''}`, m.message);
      root.append(msgEl);
      const acts = el('div', 'tableacts');
      if (m.buyIn) {
        const row = el('div', 'slide');
        const range = el('input');
        range.type = 'range'; range.min = String(m.buyIn.min); range.max = String(m.buyIn.max); range.step = '1';
        range.value = String(sliderValue ?? m.buyIn.value);
        const label = el('span', 'amt', amount(range.value, m));
        range.addEventListener('input', () => { sliderValue = Number(range.value); label.textContent = amount(range.value, m); });
        row.append(range, label, ...picksFor(m.buyIn.picks ?? [], range, () => { label.textContent = amount(range.value, m); }));
        acts.append(row);
      }
      for (const a of m.actions) {
        if (a.id === 'raise') {
          const row = el('div', 'slide');
          const range = el('input');
          range.type = 'range'; range.min = String(a.min); range.max = String(a.max); range.step = String(a.step);
          range.value = String(Math.min(a.max, Math.max(a.min, sliderValue ?? a.min)));
          const b = el('button', '', `${a.label} ${range.value}`);
          range.addEventListener('input', () => { sliderValue = Number(range.value); b.textContent = `${a.label} ${range.value}`; });
          b.addEventListener('click', () => onPress('raise', Number(range.value)));
          row.append(range, b, ...picksFor(a.picks ?? [], range, () => { b.textContent = `${a.label} ${range.value}`; }));
          acts.append(row);
          continue;
        }
        const b = el('button', '', a.label);
        if (PRIMARY_ACTS.has(a.id)) b.dataset.kind = 'primary';
        else if (QUIET_ACTS.has(a.id)) b.dataset.kind = 'quiet';
        b.disabled = !a.enabled;
        b.addEventListener('click', () => {
          if (!a.enabled) return;
          if (a.id === 'deal') onPress('deal', Number(sliderValue ?? m.buyIn?.value ?? 0));
          else if (a.id === 'allin') onPress('raise', a.to);
          else onPress(a.id);
        });
        acts.append(b);
      }
      root.append(acts);
      if (m.log?.length) {
        const log = el('div', 'log');
        log.append(...m.log.map((line) => el('div', '', line)));
        root.append(log);
        log.scrollTop = log.scrollHeight ?? 0;
      }
    },
    resetSlider() { sliderValue = null; shownKey = null; },
    sliderValue: () => sliderValue,
    destroy() { if (!alive) return; alive = false; root.remove?.(); },
  };
}
