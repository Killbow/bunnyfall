// @ts-check
import { cardById } from '../net/iliacCards.js';
import { cardRules } from '../cards/iliacCardWords.js';
import { ILIAC_HAND_MAX, ILIAC_HOLDINGS, ILIAC_MAGICKA_MAX, ILIAC_ROOM, ILIAC_TURNS } from '../net/iliacHand.js';
import { ILIAC_CARD_ASPECT } from '../render/iliacCardFaces.js';
import { cardCanvasCopy } from './cardBinderPage.js';
import { cardPanelChromeCss, dressCardPanel, foldWords } from './cardPanelKit.js';
import { PIXELIFY_FIVE_FACE } from './pixelifyFive.js';
import { t, localizedText } from './textManager.js';
import { playGambitWord } from './gambitTableWords.js';

export const TEMPER_WORDS = Object.freeze({ tight: 'careful', loose: 'reckless', bluffer: 'sly' });
export const ILIAC_REFUSAL_WORDS = Object.freeze({
  over: 'The game is over.', committed: 'You have committed this turn.', shape: 'That is not a valid play.', hand: 'That card is not in your hand.',
  holding: 'No such holding.', spell: 'Spells cannot be played there.', magicka: 'Not enough magicka.', room: 'No room on your side there.',
});

const holdingRule = (id, verb) => cardById(id)?.fx?.find((f) => f.on === 'ongoing' && f.do === verb) ?? null;

/**
 * @param {any} view
 * @param {any} card
 * @param {number} h
 */
export function viewCostOf(view, card, h) {
  const p = view.viewer;
  let off = 0;
  for (const fx of cardById(view.holdings[h].id)?.fx ?? []) if (fx.on === 'ongoing' && fx.do === 'discount' && fx.kind === card.kind) off += fx.n;
  for (const hd of view.holdings) for (const c of hd.sides[p]) {
    if (c.down) continue;
    for (const fx of cardById(c.form ?? c.id)?.fx ?? []) if (fx.on === 'ongoing' && fx.do === 'discount' && fx.kind === card.kind) off += fx.n;
  }
  return Math.max(0, card.cost - off);
}
export const stagedSpend = (/** @type {any} */ view, /** @type {{card: number, holding: number}[]} */ plays) => plays.reduce((s, x) => {
  const id = view.players[view.viewer].hand?.[x.card]?.id;
  const c = id ? cardById(id) : null;
  return s + (c ? viewCostOf(view, c, x.holding) : 0);
}, 0);
/**
 * @param {any} view
 * @param {{card: number, holding: number}[]} plays
 */
export function stagedRefusal(view, plays) {
  if (!view || view.over) return 'over';
  const me = view.players[view.viewer];
  if (!me?.hand) return 'over';
  if (me.committed) return 'committed';
  if (!Array.isArray(plays) || plays.length > ILIAC_HAND_MAX) return 'shape';
  const seen = new Set(), units = [0, 0, 0];
  for (const x of plays) {
    if (!Number.isInteger(x?.card) || !Number.isInteger(x?.holding)) return 'shape';
    if (x.card < 0 || x.card >= me.hand.length || seen.has(x.card)) return 'hand';
    if (x.holding < 0 || x.holding >= ILIAC_HOLDINGS) return 'holding';
    seen.add(x.card);
    const card = cardById(me.hand[x.card].id);
    if (card.kind === 'spell') { if (holdingRule(view.holdings[x.holding].id, 'nospell')) return 'spell'; } else units[x.holding]++;
  }
  if (stagedSpend(view, plays) > me.magicka) return 'magicka';
  for (let h = 0; h < ILIAC_HOLDINGS; h++) if (units[h] > view.holdings[h].room - view.holdings[h].sides[view.viewer].length) return 'room';
  return null;
}

export const iliacFace = (/** @type {any} */ c, extra = {}) => {
  if (!c || c.down && !c.id) return { id: null, name: t('cards.iliac.card.faceDown', 'Face down'), title: t('cards.iliac.card.faceDownTitle', 'A card face down'), ...extra };
  const card = cardById(c.form ?? c.id);
  return { id: card?.id ?? null, name: card?.name ?? '?', power: c.power ?? card?.power ?? 0, cost: card?.cost ?? 0, title: card ? `${card.name} - ${cardRules(card)}` : '?', ...(c.down ? { down: true } : {}), ...extra };
};

export function resultLine(view, end) {
  const r = view?.result;
  const me = view?.viewer ?? 0;
  if (end === 'left') return t('cards.iliac.result.conceded', 'You concede the game.');
  if (end === 'won-left') return t('cards.iliac.result.oppConceded', 'Your opponent concedes. You win.');
  if (end === 'void') return t('cards.iliac.result.void', 'No contest. The game is called off.');
  if (!r) return '';
  const held = r.held.filter((x) => x === me).length, theirs = r.held.filter((x) => x === 1 - me).length;
  if (r.winner === null) return t('cards.iliac.result.draw', 'A draw: {held} holdings each, and {mine} power to {theirs}.', { held, mine: r.total[me], theirs: r.total[1 - me] });
  const won = r.winner === me;
  return r.by === 'holdings'
    ? `${won ? t('cards.iliac.result.win', 'You win') : t('cards.iliac.result.lose', 'You lose')}: ${won ? held : theirs} of three holdings ${won ? 'held' : 'lost'}.`
    : `${won ? t('cards.iliac.result.win', 'You win') : t('cards.iliac.result.lose', 'You lose')} on power, ${r.total[me]} to ${r.total[1 - me]}.`;
}

/**
 * @param {any} view
 * @param {number} h
 */
export function holdingLead(view, h) {
  const me = view?.viewer >= 0 ? view.viewer : 0, them = 1 - me;
  const held = view?.result?.held?.[h];
  if (held === me) return 'mine';
  if (held === them) return 'theirs';
  if (view?.result) return null;
  const p = view?.holdings?.[h]?.power ?? [0, 0];
  return p[me] > p[them] ? 'mine' : p[them] > p[me] ? 'theirs' : null;
}
export function iliacOutcome(view, end) {
  if (view && !(view.viewer >= 0)) return null;
  if (end === 'left') return 'lost';
  if (end === 'won-left') return 'won';
  if (end === 'void') return 'void';
  const r = view?.result;
  if (!r) return null;
  return r.winner === null ? 'drawn' : r.winner === view.viewer ? 'won' : 'lost';
}
export const VERDICT_WORDS = Object.freeze({
  get won() { return t('cards.iliac.verdict.won', 'Victory'); },
  get lost() { return t('cards.iliac.verdict.lost', 'Defeat'); },
  get drawn() { return t('cards.iliac.verdict.drawn', 'A draw'); },
  get void() { return t('cards.iliac.verdict.void', 'No contest'); },
});

/** @param {{phase: 'setup'|'playing'|'over', view?: any, staged?: {card: number, holding: number}[], pick?: number|null, setup?: any, end?: string|null, prize?: any, log?: string[], packPrice?: number|null, online?: any, friendly?: boolean, why?: string|null, gambit?: boolean}} p */
export function iliacHudModel({ phase, view = null, staged = [], pick = null, setup = null, end = null, prize = null, log = [], packPrice = null, online = null, friendly = false, why = null, gambit = false }) {
  const title = t('cards.iliac.table.title', 'Card table: Iliac Hand');
  const note = online ? (online.ranked ? t('cards.iliac.table.noteRanked', 'A ranked game against another player. The result counts on the season board.') : t('cards.iliac.table.noteOnline', 'A game against another player in the room.'))
    : friendly ? t('cards.iliac.table.noteFriendly', 'A friendly game. Online, no cards change hands at a regulars\' table.') : null;
  const pack = packPrice ? [{ id: 'pack', label: `Buy a card pack (${packPrice} gold)`, enabled: true }] : [];
  if (phase === 'setup') {
    const s = setup ?? { decks: [], foes: [] };
    const deckOk = s.deck != null && s.decks[s.deck] && !s.decks[s.deck].word;
    const foeOk = online ? true : s.foe != null && !!s.foes[s.foe];
    return {
      phase, title, note,
      decks: s.decks.map((d, i) => ({ i, name: d.name, word: d.word ?? null, chosen: i === s.deck })),
      foes: online ? [] : s.foes.map((f, i) => ({ i, name: f.name, temper: TEMPER_WORDS[f.temper] ?? f.temper, paid: !!f.paid, chosen: i === s.foe })),
      keeps: online ? null : { on: !!s.forKeeps && !!s.keepsOk, enabled: !!s.keepsOk, why: s.keepsWhy ?? null },
      ranked: online ? { on: !!online.rankedOn && !!online.rankedOk, enabled: !!online.rankedOk, why: online.rankedWhy ?? null } : null,
      board: online?.board ? boardLines(online.board) : null,
      message: why ?? (!s.decks.length ? t('cards.iliac.setup.noDeck', 'Your binder has no deck. Build one under Holdings, Collections.') : !deckOk ? t('cards.iliac.setup.pickDeck', 'Choose a valid deck from your binder.') : !foeOk ? t('cards.iliac.setup.pickFoe', 'Choose a regular to play.') : online?.busy ? t('cards.iliac.setup.checking', 'Checking your deck with the realm...')
        : online ? [online.lastLine, t('cards.iliac.setup.sitWait', 'Sit down and wait for another player.')].filter(Boolean).join(' ') : t('cards.iliac.setup.ready', 'Ready to deal.')),
      tone: why || !deckOk ? 'warn' : online?.busy ? 'wait' : null,
      actions: [
        { id: 'deal', label: online ? t('cards.iliac.action.sit', 'Sit at the table') : t('cards.iliac.action.deal', 'Deal'), enabled: !!(deckOk && foeOk) && !online?.busy, kind: 'primary' },
        ...(online ? [{ id: 'regulars', label: t('cards.iliac.action.regulars', 'Play a regular instead'), enabled: !!online.regularsOk }] : []),
        ...(online ? [{ id: 'board', label: online.board ? t('cards.iliac.action.hideBoard', 'Hide the season board') : t('cards.iliac.action.showBoard', 'Season board'), enabled: !online.boardBusy }] : []),
        { id: 'holdem', label: t('cards.iliac.action.holdemInstead', 'Play Hold\'em instead'), enabled: true },
        ...(gambit ? [{ id: 'gambit', label: playGambitWord(), enabled: true }] : []),
        ...pack,
        { id: 'stand', label: t('cards.iliac.action.standUp', 'Stand up'), enabled: true, kind: 'quiet' },
      ],
      log: log.slice(-6),
    };
  }
  const me = view?.viewer >= 0 ? view.viewer : 0, them = 1 - me;
  const mine = view?.players?.[me] ?? null;
  const stagedAt = (h) => staged.flatMap((x, k) => (x.holding === h ? [{ ...iliacFace(mine?.hand?.[x.card]), staged: k }] : []));
  const holdings = (view?.holdings ?? []).map((hd, h) => {
    const loc = cardById(hd.id);
    const st = stagedAt(h);
    return {
      h, id: hd.id, name: loc?.name ?? '?', text: loc?.text ?? '', room: hd.room,
      power: [hd.power[me], hd.power[them]],
      mine: hd.sides[me].map((c) => iliacFace(c)), theirs: hd.sides[them].map((c) => iliacFace(c)),
      staged: st,
      lead: holdingLead(view, h),
      open: [Math.max(0, hd.room - hd.sides[me].length - st.filter((c) => c.id && cardById(c.id)?.kind !== 'spell').length), Math.max(0, hd.room - hd.sides[them].length)],
      target: pick !== null && phase === 'playing' && stagedRefusal(view, [...staged, { card: pick, holding: h }]) === null,
    };
  });
  const used = new Set(staged.map((x) => x.card));
  const hand = (mine?.hand ?? []).map((c, i) => ({ ...iliacFace(c), i, picked: i === pick, staged: used.has(i),
    playable: phase === 'playing' && !used.has(i) && holdings.some((_, h) => stagedRefusal(view, [...staged, { card: i, holding: h }]) === null) }));
  const spend = view ? stagedSpend(view, staged) : 0;
  const committed = !!mine?.committed;
  const actions = [];
  if (phase === 'playing') {
    actions.push({ id: 'commit', label: committed ? t('cards.iliac.action.committed', 'Committed') : online?.committing ? t('cards.iliac.action.committing', 'Committing...') : staged.length ? `Commit ${staged.length} ${staged.length === 1 ? 'play' : 'plays'}` : t('cards.iliac.action.pass', 'Pass this turn'), enabled: !committed && !online?.committing && stagedRefusal(view, staged) === null, kind: 'primary' });
    actions.push({ id: 'clear', label: 'Clear', enabled: !committed && staged.length > 0 });
    const concede = !!(view?.forKeeps || (online && view && !online.watching));
    actions.push({ id: 'stand', label: concede ? t('cards.iliac.action.concede', 'Concede and stand') : t('cards.iliac.action.standUp', 'Stand up'), enabled: true, kind: concede ? 'warn' : 'quiet' });
  } else if (online) {
    actions.push(...pack);
    actions.push({ id: 'stand', label: t('cards.iliac.action.leave', 'Leave the table'), enabled: true, kind: 'quiet' });
  } else {
    actions.push({ id: 'again', label: t('cards.iliac.action.again', 'Play again'), enabled: true, kind: 'primary' });
    actions.push({ id: 'holdem', label: t('cards.iliac.action.holdem', 'Play Hold\'em'), enabled: true });
    if (gambit) actions.push({ id: 'gambit', label: playGambitWord(), enabled: true });
    actions.push(...pack);
    actions.push({ id: 'stand', label: t('cards.iliac.action.leave', 'Leave the table'), enabled: true, kind: 'quiet' });
  }
  const other = view?.names?.[them] ?? (online ? t('cards.iliac.table.opponent', 'Your opponent') : t('cards.iliac.table.regular', 'The regular'));
  const next = !online ? '' : online.full ? t('cards.iliac.table.nextGame', 'The next game starts in a moment.') : t('cards.iliac.table.waitSeat', 'Waiting for another player to sit down.');
  const message = phase === 'over'
    ? [online?.watching === false && online?.lastLine ? online.lastLine : resultLine(view, end), prizeLine(prize, other), online?.rankedLine ?? '', next].filter(Boolean).join(' ')
    : online?.seating ? t('cards.iliac.table.seating', 'Sitting down at the table...')
      : online?.waiting ? t('cards.iliac.table.waitSeat', 'Waiting for another player to sit down.')
      : online && !view ? t('cards.iliac.table.bothSeated', 'Both seats are taken. The game starts in a moment.')
      : online?.watching ? `You watch ${view?.names?.[0] ?? t('cards.iliac.table.aPlayer', 'a player')} and ${view?.names?.[1] ?? t('cards.iliac.table.aPlayer', 'a player')} play.`
      : view?.revealing ? t('cards.iliac.table.reveal', 'The cards turn over...')
      : committed ? (view?.players?.[them]?.committed ? t('cards.iliac.table.bothCommitted', 'Both players have committed. The cards turn over.') : `${other} is thinking...`)
      : `Turn ${view?.turn ?? 1} of ${view?.turns ?? 6}. Your magicka ${Math.max(0, (mine?.magicka ?? 0) - spend)} of ${mine?.magicka ?? 0}.${online?.clock ? ` ${online.clock} s.` : ''}`;
  const outcome = phase === 'over' ? iliacOutcome(view, end) : null;
  const tone = online?.error || why ? 'warn'
    : phase === 'over' ? (outcome === 'won' || outcome === 'lost' ? outcome : null)
      : online?.seating || online?.waiting || (online && !view) || online?.watching || view?.revealing || committed ? 'wait' : 'turn';
  return {
    phase, title, note, holdings, hand, tone, outcome,
    dealt: !!view,
    spectator: !(view?.viewer >= 0),
    them: { name: other, hand: view?.players?.[them]?.handCount ?? 0, deck: view?.players?.[them]?.deckCount ?? 0, committed: !!view?.players?.[them]?.committed },
    me: { deck: mine?.deckCount ?? 0, magicka: mine?.magicka ?? 0, spend },
    turn: view?.turn ?? 1, turns: view?.turns ?? 6,
    sides: online && view?.viewer === -1 ? [view?.names?.[0] ?? t('cards.iliac.table.seatOne', 'seat one'), view?.names?.[1] ?? t('cards.iliac.table.seatTwo', 'seat two')] : ['you', 'them'],
    actions, message: [online?.error ? `${message} (${online.error})` : message, why].filter(Boolean).join(' '), log: log.slice(-6),
  };
}
/** @param {any} b */
export function boardLines(b) {
  if (!b) return [];
  if (b.error) return [b.error];
  const row = (r) => `${r.rank}. ${r.name ?? '?'} - ${r.rating} (${r.wins}-${r.losses}-${r.draws})${r.you ? t('cards.iliac.board.you', ' · you') : ''}`;
  const out = [`Season ${b.season?.n ?? '?'}, day ${b.season?.day ?? '?'}.`];
  if (!b.rows?.length) out.push(t('cards.iliac.board.empty', 'No ranked game has been played this season.'));
  for (const r of b.rows ?? []) out.push(row(r));
  if (b.pinned) out.push('...', row(b.pinned));
  out.push(b.champion ? `Iliac Champion: ${b.champion.name}.` : `No Iliac Champion yet. The top player needs ${b.titleNeeds?.games ?? 10} games against ${b.titleNeeds?.foes ?? 5} different players.`);
  if (b.me) out.push(`Your rating ${b.me.rating}, ${b.me.games} ${b.me.games === 1 ? 'game' : 'games'} this season.`);
  return out;
}

export function prizeLine(prize, other = t('cards.iliac.table.regular', 'The regular')) {
  if (!prize?.card) return '';
  const name = cardById(prize.card)?.name ?? t('cards.iliac.table.aCard', 'a card');
  return prize.from === 'patron' ? `${other} pays you a card: ${name}.` : `${other} takes a card from your deck: ${name}.`;
}

const STYLE_ID = 'dfiliac-style';
export const ILIAC_LANE_CARD_H = 46;
export const ILIAC_HAND_CARD_H = 80;
export const ILIAC_PLACE_CARD_H = 43;
const cardW = (/** @type {number} */ h) => Math.round(h * ILIAC_CARD_ASPECT);
const BACKS_MAX = ILIAC_HAND_MAX;
const GEMS_MAX = ILIAC_MAGICKA_MAX;
const TRACK_MAX = ILIAC_TURNS;
const SLOTS_MAX = ILIAC_ROOM;
const LANE_W = cardW(ILIAC_LANE_CARD_H), HAND_W = cardW(ILIAC_HAND_CARD_H), PLACE_W = cardW(ILIAC_PLACE_CARD_H);
export const ILIAC_TABLE_CSS = `
${PIXELIFY_FIVE_FACE}
${cardPanelChromeCss('.dfiliac')}
.dfiliac{left:50%;bottom:18px;transform:translateX(-50%);width:min(760px,calc(100vw - 32px))}
@media (min-width:1100px){.dfiliac{left:auto;right:16px;transform:none;width:540px}}
.dfiliac:focus{outline:none}
.dfiliac [tabindex="0"]:focus-visible,.dfiliac button:focus-visible{outline:2px solid var(--ui-accent-hi);outline-offset:1px}
.dfiliac .hold:focus-visible{outline-offset:5px}
.dfiliac.collapsed .ilbody{display:none}
.dfiliac .ilsec{margin:0 0 8px}
.dfiliac .ilsec-head{margin:0 0 4px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--cp-dim)}
.dfiliac .opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}
.dfiliac .opt{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:0;padding:4px 8px 5px;border-width:2px;border-style:solid;cursor:pointer}
.dfiliac .opt .optname{color:var(--ui-text);overflow-wrap:anywhere;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfiliac .opt[aria-pressed="true"] .optname{color:var(--ui-accent-hi)}
.dfiliac .opt .opttemper{color:var(--cp-dim)}
.dfiliac .opt .optword{font-size:11px;color:var(--cp-dim)}
.dfiliac .opt .optword.bad{color:#ffb4a6}
.dfiliac .opt .optword.paid{letter-spacing:.08em;text-transform:uppercase;color:#ffb4a6}
.dfiliac .opt.off{opacity:.55;cursor:default;pointer-events:none}
.dfiliac .opt.box{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:8px;align-items:center}
.dfiliac .opt.box::before{content:'';grid-row:1/span 2;width:12px;height:12px;border:2px solid var(--ui-edge-mid);background:rgba(4,5,7,.7);box-shadow:0 0 0 1px var(--ui-outline)}
.dfiliac .opt.box[aria-pressed="true"]::before{border-color:var(--ui-accent-hi) var(--ui-accent-lo) #5c3f1a var(--ui-accent);background:linear-gradient(180deg,#fff0b8 0 2px,var(--ui-accent) 2px)}
.dfiliac .opt.box .optword{white-space:normal}
.dfiliac .season{margin:0 0 8px;padding:6px 8px;border-width:2px;border-style:solid;font-size:var(--ui-fs-xs, 12px);color:var(--cp-word)}
.dfiliac .verdict{margin:0 0 8px;padding:4px 8px;text-align:center;font-size:18px;letter-spacing:.24em;text-transform:uppercase;color:var(--ui-text);text-shadow:2px 2px 0 var(--ui-text-edge)}
.dfiliac .verdict.won{color:var(--ui-accent-hi);background:linear-gradient(90deg,transparent,color-mix(in srgb, var(--ui-accent-hi) 20%, transparent),transparent)}
.dfiliac .verdict.lost{color:var(--cp-red);background:linear-gradient(90deg,transparent,rgba(184,58,46,.26),transparent)}
.dfiliac .ilbar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 14px;margin:0 0 6px}
.dfiliac .track{display:flex;align-items:center;gap:6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--cp-dim)}
.dfiliac .track b{font-weight:inherit;letter-spacing:0;color:var(--ui-text);font-variant-numeric: lining-nums tabular-nums;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfiliac .pips,.dfiliac .gems{display:inline-flex;align-items:center;gap:4px}
.dfiliac .pip{width:8px;height:8px;transform:rotate(45deg);background:rgba(4,5,7,.8);box-shadow:0 0 0 1px var(--ui-outline),inset 0 0 0 1px #5a5446}
.dfiliac .pip.past{background:#7a5424;box-shadow:0 0 0 1px var(--ui-outline)}
.dfiliac .pip.now{background:var(--ui-accent-hi);box-shadow:0 0 0 1px var(--ui-outline),0 0 6px rgba(243,207,134,.65)}
.dfiliac .gem{width:8px;height:12px;clip-path:polygon(50% 0,100% 28%,100% 72%,50% 100%,0 72%,0 28%);background:#26304a}
.dfiliac .gem.lit{background:linear-gradient(180deg,#b7c8ff 0 3px,#6f8fe6 3px 6px,#3f5fc4 6px)}
.dfiliac .gem.spent{background:linear-gradient(180deg,#56648f 0 3px,#344068 3px)}
.dfiliac .foe{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0 0 6px;font-size:var(--ui-fs-xs, 12px);color:var(--cp-word)}
.dfiliac .foename{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--ui-text);text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfiliac .backs{display:inline-flex;align-items:center}
.dfiliac .mb{width:9px;height:13px;background:#16384a;box-shadow:0 0 0 1px var(--ui-outline),inset 0 0 0 1px #c9a24a}
.dfiliac .mb+.mb{margin-left:-2px}
.dfiliac .foestate{padding:0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ui-accent-hi);background:rgba(84,62,22,.65);box-shadow:0 0 0 1px var(--ui-outline),inset 0 0 0 1px #7a5424}
.dfiliac .holds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:0 0 6px}
.dfiliac .hold{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 5px 5px;border-width:2px;border-style:solid;cursor:default}
body .dfiliac .hold.lead-mine{border-top-color:var(--ui-accent-hi)}
body .dfiliac .hold.lead-theirs{border-top-color:#e0584a}
body .dfiliac .hold.target{box-shadow:0 0 0 1px var(--ui-outline),0 0 0 3px #f3cf86,0 0 12px rgba(243,207,134,.5);cursor:pointer}
.dfiliac .holdhead{display:flex;align-items:flex-start;gap:5px;min-height:${ILIAC_PLACE_CARD_H}px}
.dfiliac .holdart{flex:none;line-height:0;box-shadow:0 0 0 1px var(--ui-outline)}
.dfiliac .holdart canvas{display:block;width:${PLACE_W}px;height:${ILIAC_PLACE_CARD_H}px}
.dfiliac .holdwords{flex:1 1 auto;min-width:0}
.dfiliac .holdname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:#efe0b8;text-shadow:1px 1px 0 var(--ui-text-edge)}
.dfiliac .hold.lead-mine .holdname{color:var(--ui-accent-hi)}
.dfiliac .hold.lead-theirs .holdname{color:var(--cp-red)}
.dfiliac .holdrule{font-size:11px;line-height:1.25;color:var(--cp-dim);overflow-wrap:anywhere}
.dfiliac .lane{display:grid;grid-template-columns:repeat(auto-fill,${LANE_W}px);gap:3px;align-content:start;min-height:${ILIAC_LANE_CARD_H}px}
.dfiliac .duel{display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--cp-dim)}
.dfiliac .duelpart{display:inline-flex;align-items:center;gap:5px;min-width:0}
.dfiliac .duel .duelside{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dfiliac .pw{flex:none;min-width:24px;padding:0 4px;border-width:2px;border-style:solid;text-align:center;font-size:13px;letter-spacing:0;color:var(--ui-text);font-variant-numeric: lining-nums tabular-nums}
body .dfiliac .pw.ahead{border-color:var(--ui-accent-hi) var(--ui-accent-lo) #5c3f1a var(--ui-accent);color:var(--ui-accent-hi)}
.dfiliac .ic{position:relative;flex:none;display:inline-block;line-height:0;box-shadow:0 0 0 1px var(--ui-outline),2px 2px 0 rgba(0,0,0,.4)}
.dfiliac .lane .ic canvas{display:block;width:${LANE_W}px;height:${ILIAC_LANE_CARD_H}px}
.dfiliac .tray .ic canvas{display:block;width:${HAND_W}px;height:${ILIAC_HAND_CARD_H}px}
.dfiliac .ic .icname{display:inline-block;max-width:${HAND_W}px;padding:2px 3px;font-size:11px;line-height:1.2;color:#1a1a1a;background:#f4ecd8}
.dfiliac .ic .p{position:absolute;right:-3px;bottom:-3px;min-width:14px;padding:0 3px;font-size:11px;line-height:14px;text-align:center;color:#fff6ee;background:#8e2a1c;box-shadow:0 0 0 1px var(--ui-outline)}
.dfiliac .ic .p.up{background:#2f7a43}
.dfiliac .ic .p.down{background:#4a1a12;color:#ffb4a6}
.dfiliac .ic.staged{outline:2px dashed var(--ui-accent-hi);outline-offset:1px;opacity:.85;cursor:pointer}
.dfiliac .ic.staged:focus-visible{outline-style:solid;outline-offset:3px}
.dfiliac .ic.down::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(135deg,rgba(8,10,16,.62) 0 3px,rgba(8,10,16,.28) 3px 6px);box-shadow:inset 0 0 0 1px #c9a24a}
.dfiliac .ic .p{z-index:1}
.dfiliac .slot{flex:none;width:${LANE_W}px;height:${ILIAC_LANE_CARD_H}px;background:rgba(4,5,7,.35);box-shadow:inset 0 0 0 1px rgba(163,152,128,.22)}
.dfiliac .tray{display:flex;flex-wrap:wrap;gap:10px 6px;align-items:flex-end;min-height:${ILIAC_HAND_CARD_H + 18}px;margin:0 0 2px;padding:10px 8px 6px;border-width:2px;border-style:solid}
.dfiliac .tray .ic{cursor:pointer}
.dfiliac .tray .ic:hover{z-index:1;transform:translateY(-4px)}
.dfiliac .tray .ic.picked{z-index:2;transform:translateY(-8px);box-shadow:0 0 0 1px var(--ui-outline),0 0 0 3px #f3cf86,0 0 12px rgba(243,207,134,.55)}
.dfiliac .tray .ic.off{opacity:.45;filter:grayscale(.6);cursor:default}
.dfiliac .tray .ic.off:hover{transform:none}
.dfiliac .tray .ic.used{opacity:.3}
.dfiliac .trayempty{align-self:center;font-size:var(--ui-fs-xs, 12px);color:var(--cp-dim)}
.dfiliac .msg.won{color:var(--ui-accent-hi);border-left-color:var(--ui-accent-hi);background:linear-gradient(90deg,color-mix(in srgb, var(--ui-accent-hi) 13%, transparent),transparent 85%)}
.dfiliac .msg.lost{color:#ffc4bb;border-left-color:#b83a2e}
@media (max-width:540px){.dfiliac .holdart{display:none}.dfiliac .holdhead{min-height:0}.dfiliac .duel{flex-direction:column-reverse;gap:2px}.dfiliac .duelto{display:none}}
@media (pointer:coarse){.dfiliac .opt{min-height:44px}}
@media (prefers-reduced-motion:reduce){.dfiliac .tray .ic,.dfiliac .tray .ic:hover,.dfiliac .tray .ic.picked{transform:none}}
`;

const swallowPresses = (node) => {
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) node.addEventListener(t, swallow);
};

/** @param {{onPress: (id: string, value?: number) => void, doc?: any}} p */
export function createIliacTableHud({ onPress, doc = document }) {
  if (doc?.getElementById && !doc.getElementById(STYLE_ID)) {
    const s = doc.createElement('style');
    s.id = STYLE_ID; s.textContent = ILIAC_TABLE_CSS;
    (doc.head ?? doc.body)?.append(s);
  }
  dressCardPanel(doc);
  const root = doc.createElement('div');
  root.className = 'dfiliac';
  root.setAttribute('tabindex', '-1');
  swallowPresses(root);
  root.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key === ' ' || e.key === 'Enter') e.stopPropagation?.(); });
  doc.body?.append(root);
  try { root.focus?.({ preventScroll: true }); } catch { }
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const ACTIVATE = new Set(['Enter', ' ']);
  const pressable = (n, key, fn) => {
    n.setAttribute('tabindex', '0');
    n.setAttribute('role', 'button');
    n.setAttribute('data-focus', key);
    n.addEventListener('click', fn);
    n.addEventListener('keydown', (e) => { if (!ACTIVATE.has(e.key)) return; e.preventDefault?.(); e.stopPropagation?.(); fn(); });
  };
  const focusedKey = () => {
    const a = doc.activeElement;
    return a && a !== root && root.contains?.(a) ? a.getAttribute?.('data-focus') ?? null : null;
  };
  const refocus = (key) => {
    if (!key) return;
    const keyed = [];
    const walk = (n) => { for (const c of n.children ?? []) { if (c.getAttribute?.('data-focus') && !c.disabled) keyed.push(c); walk(c); } };
    walk(root);
    const at = (k) => keyed.find((n) => n.getAttribute('data-focus') === k) ?? null;
    const took = (n) => { try { n.focus({ preventScroll: true }); } catch { n.focus?.(); } return doc.activeElement === n; };
    for (const n of [at(key), keyed.find((x) => x.getAttribute('data-focus').startsWith('pick-'))]) if (n && took(n)) return;
    took(root);
  };
  const canPaint = !!doc.createElement('canvas')?.getContext?.('2d');
  const face = (id, h) => (canPaint ? cardCanvasCopy(doc, id ? cardById(id) ?? null : null, h) : null);
  const card = (c, { h = ILIAC_LANE_CARD_H, cls = '', press = null, value = undefined, power = true } = {}) => {
    const n = el('span', `ic${cls ? ` ${cls}` : ''}${c.down && c.id ? ' down' : ''}`);
    const cv = face(c.id, h);
    if (cv) n.append(cv); else n.append(el('span', 'icname', c.name));
    const k = power && c.id ? cardById(c.id) : null;
    if (k && k.kind !== 'spell' && k.kind !== 'location') {
      const p = c.power ?? k.power ?? 0;
      n.append(el('span', `p${p > k.power ? ' up' : p < k.power ? ' down' : ''}`, String(p)));
    }
    n.title = c.title ?? '';
    if (press) pressable(n, `${press}-${value}`, () => onPress(press, value));
    return n;
  };
  const lane = (cls, nodes, open) => {
    const n = el('div', `lane ${cls}`);
    n.append(...nodes);
    const places = Math.min(open, SLOTS_MAX);
    for (let k = 0; k < places; k++) n.append(el('i', 'slot'));
    return n;
  };
  const opt = (key, on, enabled, fn, parts, cls = '') => {
    const n = el('div', `opt${cls}${enabled ? '' : ' off'}`);
    n.append(...parts);
    n.setAttribute('aria-pressed', String(!!on));
    if (enabled) pressable(n, key, fn); else n.setAttribute('aria-disabled', 'true');
    return n;
  };
  const section = (head, body) => { const s = el('div', 'ilsec'); s.append(el('div', 'ilsec-head', head), body); return s; };
  let alive = true, shownKey = null, msgEl = null, collapsed = false;
  const foldToggle = () => {
    const fold = el('span', 'fold', collapsed ? '+' : '−');
    const say = () => {
      fold.textContent = collapsed ? '+' : '−';
      foldWords(fold, collapsed);
      fold.setAttribute('aria-expanded', String(!collapsed));
    };
    say();
    pressable(fold, 'fold', () => { collapsed = !collapsed; root.className = `dfiliac${collapsed ? ' collapsed' : ''}`; say(); });
    return fold;
  };
  return {
    root,
    render(m) {
      if (!alive) return;
      const key = JSON.stringify({ ...m, message: null });
      if (key === shownKey && msgEl) { msgEl.textContent = m.message; return; }
      shownKey = key;
      const kept = focusedKey();
      root.replaceChildren();
      const head = el('h3', 'tablehead');
      head.append(el('span', 'tabletitle', m.title), foldToggle());
      root.append(head);
      if (m.note) root.append(el('div', 'tablenote', m.note));
      const body = el('div', 'ilbody');
      if (m.phase === 'setup') {
        const decks = el('div', 'opts');
        for (const d of m.decks) {
          decks.append(opt(`deck-${d.i}`, d.chosen, true, () => onPress('deck', d.i), [el('span', 'optname', d.name), ...(d.word ? [el('span', 'optword bad', d.word)] : [])]));
        }
        body.append(section(t('cards.iliac.setup.deck', 'Your deck'), decks));
        if (m.foes.length) {
          const foes = el('div', 'opts');
          for (const f of m.foes) {
            const name = el('span', 'optname', f.name);
            name.append(el('span', 'opttemper', ` (${f.temper})`));
            foes.append(opt(`foe-${f.i}`, f.chosen, true, () => onPress('foe', f.i), [name, ...(f.paid ? [el('span', 'optword paid', t('cards.iliac.setup.paid', 'has paid a card tonight'))] : [])]));
          }
          body.append(section(t('cards.iliac.setup.against', 'Play against'), foes));
        }
        if (m.board) {
          const box = el('div', 'season');
          for (const line of m.board) box.append(el('div', '', line));
          body.append(box);
        }
        const boxes = el('div', 'opts');
        if (m.ranked) boxes.append(opt('ranked', m.ranked.on, m.ranked.enabled, () => onPress('ranked'), [el('span', 'optname', t('cards.iliac.setup.ranked', 'Ranked')), el('span', 'optword', m.ranked.why ?? t('cards.iliac.setup.rankedWhy', 'Counts on the season board. Uses your realm character\'s cards.'))], ' box'));
        if (m.keeps) boxes.append(opt('keeps', m.keeps.on, m.keeps.enabled, () => onPress('keeps'), [el('span', 'optname', t('cards.iliac.setup.keeps', 'Play for a card')), el('span', 'optword', m.keeps.why ?? t('cards.iliac.setup.keepsWhy', 'The loser pays one from their deck'))], ' box'));
        if (m.ranked || m.keeps) body.append(boxes);
      } else {
        if (m.outcome) body.append(el('div', `verdict ${m.outcome}`, VERDICT_WORDS[m.outcome]));
      }
      if (m.phase !== 'setup' && m.dealt) {
        const bar = el('div', 'ilbar');
        const turn = el('div', 'track');
        const pips = el('span', 'pips');
        const reached = Math.min(m.turn, m.turns);
        for (let n = 1; n <= Math.min(m.turns, TRACK_MAX); n++) {
          pips.append(el('i', `pip${m.phase === 'over' ? (n <= reached ? ' past' : '') : n < m.turn ? ' past' : n === m.turn ? ' now' : ''}`));
        }
        turn.append(el('span', '', t('cards.iliac.track.turn', 'Turn')), pips, el('b', '', `${reached}/${m.turns}`));
        bar.append(turn);
        if (!m.spectator) {
          const mana = el('div', 'track');
          const gems = el('span', 'gems');
          const left = Math.max(0, m.me.magicka - m.me.spend);
          for (let k = 0; k < Math.min(m.me.magicka, GEMS_MAX); k++) gems.append(el('i', `gem${k < left ? ' lit' : ' spent'}`));
          mana.append(el('span', '', localizedText('magicka', 'Magicka')), gems, el('b', '', `${left}/${m.me.magicka}`));
          bar.append(mana);
        }
        body.append(bar);
        const foe = el('div', 'foe');
        const backs = el('span', 'backs');
        for (let k = 0; k < Math.min(m.them.hand, BACKS_MAX); k++) backs.append(el('i', 'mb'));
        foe.append(el('span', 'foename', m.them.name), backs, el('span', '', t('cards.iliac.foe.counts', '{hand} in hand · {deck} in deck', { hand: m.them.hand, deck: m.them.deck })));
        if (m.them.committed) foe.append(el('span', 'foestate', t('cards.iliac.foe.committed', 'Committed')));
        body.append(foe);
        const holds = el('div', 'holds');
        for (const hd of m.holdings) {
          const box = el('div', `hold${hd.target ? ' target' : ''}${hd.lead && !m.spectator ? ` lead-${hd.lead}` : ''}`);
          box.title = `${hd.name} - ${hd.text}`;
          const top = el('div', 'holdhead');
          const art = face(hd.id, ILIAC_PLACE_CARD_H);
          if (art) { const a = el('span', 'holdart'); a.append(art); top.append(a); }
          const words = el('div', 'holdwords');
          words.append(el('div', 'holdname', hd.name), el('div', 'holdrule', hd.text));
          top.append(words);
          const duel = el('div', 'duel');
          const part = (k) => {
            const g = el('span', 'duelpart');
            const pw = el('b', `pw${hd.lead === (k ? 'theirs' : 'mine') ? ' ahead' : ''}`, String(hd.power[k]));
            const word = el('span', 'duelside', m.sides?.[k] ?? (k ? 'them' : 'you'));
            if (k) g.append(word, pw); else g.append(pw, word);
            return g;
          };
          duel.append(part(0), el('span', 'duelto', '-'), part(1));
          box.append(top, lane('theirs', hd.theirs.map((c) => card(c)), hd.open?.[1] ?? 0), duel,
            lane('mine', [...hd.mine.map((c) => card(c)), ...hd.staged.map((c) => card(c, { cls: 'staged', press: 'unstage', value: c.staged, power: false }))], hd.open?.[0] ?? 0));
          if (hd.target) pressable(box, `hold-${hd.h}`, () => onPress('hold', hd.h));
          holds.append(box);
        }
        body.append(holds);
        if (!m.spectator) {
          const tray = el('div', 'tray');
          for (const c of m.hand) tray.append(card(c, { h: ILIAC_HAND_CARD_H, cls: c.picked ? 'picked' : c.staged ? 'used' : c.playable ? '' : 'off', press: c.playable || c.picked ? 'pick' : null, value: c.i, power: false }));
          if (!m.hand.length) tray.append(el('span', 'trayempty', t('cards.iliac.hand.empty', 'No cards in hand.')));
          body.append(tray);
        }
      }
      root.append(body);
      msgEl = el('div', `msg${m.tone ? ` ${m.tone}` : ''}`, m.message);
      root.append(msgEl);
      const acts = el('div', 'tableacts');
      for (const a of m.actions) {
        const b = el('button', '', a.label);
        b.disabled = !a.enabled;
        if (a.kind) b.dataset.kind = a.kind;
        b.setAttribute('data-focus', `act-${a.id}`);
        b.addEventListener('keydown', (e) => { if (ACTIVATE.has(e.key)) e.stopPropagation?.(); });
        b.addEventListener('click', () => { if (a.enabled) onPress(a.id); });
        acts.append(b);
      }
      root.append(acts);
      if (m.log?.length) {
        const log = el('div', 'log');
        log.append(...m.log.map((line) => el('div', '', line)));
        root.append(log);
        log.scrollTop = log.scrollHeight ?? 0;
      }
      refocus(kept);
    },
    destroy() { if (!alive) return; alive = false; root.remove?.(); },
  };
}
