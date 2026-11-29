// @ts-check
// Only the shuffles and the holdings draw from rand32, at newGame, so the same plays and source replay one game.
import { shuffleDeck } from './cardLaw.js';
import { drawBelow } from './dice.js';
import { cardById, ILIAC_CARDS, ILIAC_LOCATIONS, ILIAC_TAGS, ILIAC_TIERS } from './iliacCards.js';

export const ILIAC_DECK_SIZE = 30;
export const ILIAC_COPIES_MAX = 2;
export const ILIAC_LEGENDARY_COPIES_MAX = 1;
export const ILIAC_TURNS = 6;
export const ILIAC_MAGICKA_MAX = 10;
export const ILIAC_HAND_START = 4;
export const ILIAC_HAND_MAX = 7;
export const ILIAC_HOLDINGS = 3;
export const ILIAC_ROOM = 4;

export const ILIAC_TRIGGERS = Object.freeze(['reveal', 'ongoing', 'end']);
export const ILIAC_VERBS = Object.freeze(['buff', 'weaken', 'destroy', 'move', 'draw', 'magicka', 'summon', 'transform', 'room', 'veil', 'nospell', 'discount']);
export const ILIAC_TARGETS = Object.freeze(['self', 'here.mine', 'here.theirs', 'here.all', 'all.mine', 'all.theirs', 'here']);
export const ILIAC_PICKS = Object.freeze(['weakest', 'strongest']);

const TRIGGERED_VERBS = Object.freeze(['buff', 'weaken', 'destroy', 'move', 'draw', 'magicka', 'summon', 'transform']);
const ONGOING_VERBS = Object.freeze(['buff', 'weaken', 'room', 'veil', 'nospell', 'discount']);
const HOLDING_RULES = Object.freeze(['room', 'veil', 'nospell']);
const TARGETED = Object.freeze(['buff', 'weaken', 'destroy', 'move', 'transform']);
const OWN_TARGETS = Object.freeze(['self', 'here.mine', 'all.mine']);
const LEGENDARY_RANK = ILIAC_TIERS.indexOf('legendary');

const NUMBER_WORDS = Object.freeze(['no', 'a', 'two', 'three', 'four']);
const an = (name) => (/^[AEIOU]/.test(name) ? `an ${name}` : `a ${name}`);
const pluralWord = (w) => (/(s|x|ch|sh)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);
const plural = (name) => { const ws = name.split(' '); const k = ws.indexOf('of') > 0 ? ws.indexOf('of') - 1 : ws.length - 1; ws[k] = pluralWord(ws[k]); return ws.join(' '); };

function costWords([lo, hi], one) {
  const verb = one ? 'costs' : 'cost';
  if (lo === hi) return ` that ${verb} ${lo}`;
  if (hi >= ILIAC_MAGICKA_MAX) return ` that ${verb} ${lo} or more`;
  if (lo <= 0) return ` that ${verb} ${hi} or less`;
  return hi === lo + 1 ? ` that ${verb} ${lo} or ${hi}` : ` that ${verb} ${lo} to ${hi}`;
}

function targetWords(fx) {
  if (fx.to === 'self') return { words: 'this', one: true };
  const one = !!fx.pick;
  const noun = (fx.tag ? `${fx.tag} unit` : 'unit') + (one ? '' : 's');
  const cost = fx.cost ? costWords(fx.cost, one) : '';
  const p = fx.pick ? `${fx.pick} ` : '';
  const words = {
    'here.mine': one ? `your ${p}${noun} here${cost}` : `your ${noun} here${cost}`,
    'here.theirs': one ? `the ${p}enemy ${noun} here${cost}` : `enemy ${noun} here${cost}`,
    'here.all': one ? `the ${p}${noun} here${cost}` : `${noun} here${cost}`,
    'all.mine': one ? `your ${p}${noun}${cost}` : `your ${noun}${cost}`,
    'all.theirs': one ? `the ${p}enemy ${noun}${cost}` : `enemy ${noun}${cost}`,
    here: one ? `the ${p}${noun} on each side here${cost}` : `${noun} here${cost}`,
  }[fx.to];
  return { words, one };
}

function clause(fx, kind) {
  const loc = kind === 'location';
  const t = TARGETED.includes(fx.do) ? targetWords(fx) : null;
  const n = fx.n ?? 1;
  switch (fx.do) {
    case 'buff': return fx.on === 'ongoing' ? `${t.words} ${t.one ? 'has' : 'have'} +${n} power` : `${t.words} ${t.one ? 'gains' : 'gain'} +${n} power`;
    case 'weaken': return fx.on === 'ongoing' ? `${t.words} ${t.one ? 'has' : 'have'} -${n} power` : `${t.words} ${t.one ? 'loses' : 'lose'} ${n} power`;
    case 'destroy': return `destroy ${t.words}`;
    case 'move': return `move ${t.words} to the next holding round the table with room`;
    case 'transform': return `turn ${t.words} into ${an(cardById(fx.card)?.name ?? '?')}`;
    case 'summon': {
      const name = cardById(fx.card)?.name ?? '?';
      const many = n === 1 ? an(name) : `${NUMBER_WORDS[n] ?? n} ${plural(name)}`;
      return loc ? `its owner summons ${many} here` : `summon ${many} here`;
    }
    case 'draw': {
      const cards = n === 1 ? 'a card' : `${n} cards`;
      return loc ? `its owner draws ${cards}` : `draw ${cards}`;
    }
    case 'magicka': return loc ? `its owner gains +${n} magicka next turn` : `gain +${n} magicka next turn`;
    case 'room': return `each side holds only ${n === 1 ? 'one card' : `${n} cards`} here`;
    case 'veil': return 'cards here are played face down and unveiled when the game ends';
    case 'nospell': return 'spells cannot be played here';
    case 'discount': return loc ? `${fx.kind}s played here cost ${n} less` : `your ${fx.kind}s cost ${n} less`;
    default: return '?';
  }
}

function lead(on, kind) {
  if (on === 'end') return 'End of turn: ';
  if (kind === 'spell') return '';
  if (kind === 'location') return on === 'reveal' ? 'After a card is revealed here, ' : '';
  return on === 'reveal' ? 'Reveal: ' : 'Ongoing: ';
}

const joinAnd = (xs) => (xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`);

/**
 * @param {readonly any[]} fx
 * @param {string} kind
 */
export function fxText(fx, kind) {
  const out = [];
  for (let i = 0; i < fx.length;) {
    const on = fx[i].on, pre = lead(on, kind);
    const group = [];
    do group.push(clause(fx[i], kind)); while (++i < fx.length && fx[i].on === on && (pre || kind === 'spell'));
    const s = pre + joinAnd(group);
    out.push(s[0].toUpperCase() + s.slice(1) + '.');
  }
  return out.join(' ');
}

/**
 * @param {any} fx
 * @param {string} kind
 */
export function fxRefusal(fx, kind) {
  if (!fx || typeof fx !== 'object') return 'shape';
  const loc = kind === 'location';
  if (!ILIAC_TRIGGERS.includes(fx.on)) return 'trigger';
  if (!ILIAC_VERBS.includes(fx.do)) return 'verb';
  if (!(fx.on === 'ongoing' ? ONGOING_VERBS : TRIGGERED_VERBS).includes(fx.do)) return 'verb';
  if (kind === 'spell' && fx.on !== 'reveal') return 'trigger';
  if (HOLDING_RULES.includes(fx.do) && !loc) return 'verb';
  if (loc && fx.on === 'end' && (fx.do === 'draw' || fx.do === 'magicka')) return 'verb';
  if (fx.n !== undefined && !(Number.isInteger(fx.n) && fx.n >= 1 && fx.n <= ILIAC_MAGICKA_MAX)) return 'n';
  if ((fx.do === 'room' || fx.do === 'discount') && fx.n === undefined) return 'n';
  const aims = TARGETED.includes(fx.do);
  if (aims) {
    if (!ILIAC_TARGETS.includes(fx.to)) return 'target';
    if (loc !== (fx.to === 'here')) return 'target';
    if (fx.to === 'self' && kind === 'spell') return 'target';
  } else if (fx.to !== undefined) return 'target';
  if (fx.do === 'move' && !OWN_TARGETS.includes(fx.to)) return 'target';
  if (fx.pick !== undefined && (!ILIAC_PICKS.includes(fx.pick) || !aims || fx.on === 'ongoing' || fx.to === 'self')) return 'pick';
  if (fx.tag !== undefined && (!ILIAC_TAGS.includes(fx.tag) || !aims || fx.to === 'self')) return 'tag';
  if (fx.cost !== undefined && !(Array.isArray(fx.cost) && fx.cost.length === 2 && fx.cost.every(Number.isInteger) && fx.cost[0] <= fx.cost[1] && aims && fx.to !== 'self')) return 'cost';
  if (fx.do === 'summon' || fx.do === 'transform') {
    const c = cardById(fx.card);
    if (!c || c.kind !== 'unit') return 'card';
  } else if (fx.card !== undefined) return 'card';
  if (fx.do === 'discount' ? fx.kind !== 'spell' : fx.kind !== undefined) return 'kind';
  if (fx.do === 'discount' && !loc && fx.to !== undefined) return 'target';
  return null;
}

const PLAYABLE = new Set(ILIAC_CARDS.map((c) => c.id));

/** @param {any} ids */
export function deckValid(ids) {
  if (!Array.isArray(ids) || ids.length !== ILIAC_DECK_SIZE) return 'size';
  const counts = new Map();
  for (const id of ids) {
    if (typeof id !== 'string' || !PLAYABLE.has(id)) return 'unknown card';
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  for (const [id, k] of counts) {
    if (ILIAC_TIERS.indexOf(cardById(id).tier) >= LEGENDARY_RANK && k > ILIAC_LEGENDARY_COPIES_MAX) return 'legendary';
    if (k > ILIAC_COPIES_MAX) return 'copies';
  }
  return null;
}

const cardOf = (inst) => cardById(inst.form ?? inst.id);
const holdingCard = (state, h) => cardById(state.holdings[h].id);
const holdingRule = (state, h, verb) => holdingCard(state, h).fx.find((f) => f.on === 'ongoing' && f.do === verb) ?? null;
export const holdingRoomOf = (state, h) => holdingRule(state, h, 'room')?.n ?? ILIAC_ROOM;
const veiled = (state, h) => !!holdingRule(state, h, 'veil');
const noSpells = (state, h) => !!holdingRule(state, h, 'nospell');

function find(state, uid) {
  for (let h = 0; h < ILIAC_HOLDINGS; h++) for (let p = 0; p < 2; p++) {
    const i = state.holdings[h].sides[p].findIndex((x) => x.uid === uid);
    if (i >= 0) return { h, p, i, inst: state.holdings[h].sides[p][i] };
  }
  return null;
}

const freeRoom = (state, T, p, h) => holdingRoomOf(state, h) - state.holdings[h].sides[p].length - (T ? T.res[p][h] : 0);

const sideRefs = (state, h, p) => state.holdings[h].sides[p].map((inst, i) => ({ h, p, i, inst }));

function select(state, ctx, fx, pw) {
  if (fx.to === 'self') {
    const r = find(state, ctx.uid);
    return r && !r.inst.down ? [r] : [];
  }
  const { p, h } = ctx;
  const all = (q) => [0, 1, 2].flatMap((hh) => sideRefs(state, hh, q));
  const groups = {
    'here.mine': () => [sideRefs(state, h, p)],
    'here.theirs': () => [sideRefs(state, h, 1 - p)],
    'here.all': () => [[...sideRefs(state, h, p), ...sideRefs(state, h, 1 - p)]],
    'all.mine': () => [all(p)],
    'all.theirs': () => [all(1 - p)],
    here: () => [sideRefs(state, h, 0), sideRefs(state, h, 1)],
  }[fx.to]();
  const fits = (inst) => {
    if (inst.down) return false;
    const c = cardOf(inst);
    return (!fx.tag || c.tags.includes(fx.tag)) && (!fx.cost || (c.cost >= fx.cost[0] && c.cost <= fx.cost[1]));
  };
  const kept = groups.map((g) => g.filter((r) => fits(r.inst)));
  if (!fx.pick) return kept.flat();
  return kept.flatMap((g) => {
    if (!g.length) return [];
    let best = g[0];
    for (const r of g) if (fx.pick === 'weakest' ? pw[r.inst.uid] < pw[best.inst.uid] : pw[r.inst.uid] > pw[best.inst.uid]) best = r;
    return [best];
  });
}

/** @param {any} state */
export function powers(state) {
  const pw = {};
  const each = (fn) => state.holdings.forEach((hd, h) => hd.sides.forEach((side, p) => side.forEach((inst) => fn(inst, h, p))));
  each((inst) => { pw[inst.uid] = cardOf(inst).power + (inst.mod ?? 0); });
  const apply = (ctx, fx) => {
    if (fx.on !== 'ongoing' || (fx.do !== 'buff' && fx.do !== 'weaken')) return;
    for (const r of select(state, ctx, fx, null)) pw[r.inst.uid] += fx.do === 'buff' ? fx.n : -fx.n;
  };
  each((inst, h, p) => { if (!inst.down && !inst.unveiled) for (const fx of cardOf(inst).fx) apply({ p, h, uid: inst.uid }, fx); });
  for (let h = 0; h < ILIAC_HOLDINGS; h++) for (const fx of holdingCard(state, h).fx) apply({ p: null, h, uid: null }, fx);
  for (const k of Object.keys(pw)) pw[k] = Math.max(0, pw[k]);
  return pw;
}

/**
 * @param {any} state
 * @param {number} p
 * @param {any} card
 * @param {number} h
 */
export function costOf(state, p, card, h) {
  let off = 0;
  for (const fx of holdingCard(state, h).fx) if (fx.on === 'ongoing' && fx.do === 'discount' && fx.kind === card.kind) off += fx.n;
  for (let hh = 0; hh < ILIAC_HOLDINGS; hh++) for (const inst of state.holdings[hh].sides[p]) {
    if (inst.down) continue;
    for (const fx of cardOf(inst).fx) if (fx.on === 'ongoing' && fx.do === 'discount' && fx.kind === card.kind) off += fx.n;
  }
  return Math.max(0, card.cost - off);
}

/**
 * @param {any} state
 * @param {Record<string, number>} pw
 * @param {number} h
 * @param {number} p
 * @param {(inst: any) => boolean} [seen]
 */
function sidePower(state, pw, h, p, seen = () => true) {
  return state.holdings[h].sides[p].reduce((s, inst) => s + (seen(inst) ? pw[inst.uid] : 0), 0);
}

// The player with more power on the board reveals first; a tie goes by the deal's coin, then alternates by turn.
/** @param {any} state */
export function revealOrder(state) {
  const pw = powers(state);
  const total = [0, 1].map((p) => [0, 1, 2].reduce((s, h) => s + sidePower(state, pw, h, p, (inst) => !inst.down), 0));
  if (total[0] !== total[1]) return total[1] > total[0] ? [1, 0] : [0, 1];
  const first = ((state.coin ?? 0) + state.turn - 1) % 2;
  return [first, 1 - first];
}

function drawCards(state, p, n) {
  const pl = state.players[p];
  let k = 0;
  while (k < n && pl.deck.length && pl.hand.length < ILIAC_HAND_MAX) { pl.hand.push(pl.deck.shift()); k++; }
  return k;
}

/** @param {{decks: string[][], rand32: () => number, locations?: string[]}} p */
export function newGame({ decks, rand32: source, locations }) {
  if (!Array.isArray(decks) || decks.length !== 2 || typeof source !== 'function') return null;
  let draws = 0;
  const rand32 = () => {
    const v = source();
    if (!Number.isInteger(v) || v < 0 || v > 0xFFFFFFFF || ++draws > ILIAC_RAND_DRAWS_MAX) throw new Error('rand32');
    return v;
  };
  try { return deal(decks, rand32, locations); } catch { return null; }
}
export const ILIAC_RAND_DRAWS_MAX = 100_000;
function deal(decks, rand32, locations) {
  if (decks.some((d) => deckValid(d) !== null)) return null;
  let held;
  if (locations !== undefined) {
    const ids = new Set(ILIAC_LOCATIONS.map((c) => c.id));
    if (!Array.isArray(locations) || locations.length !== ILIAC_HOLDINGS || new Set(locations).size !== ILIAC_HOLDINGS || !locations.every((id) => ids.has(id))) return null;
    held = locations.slice();
  } else {
    const pool = ILIAC_LOCATIONS.map((c) => c.id);
    held = [];
    for (let k = 0; k < ILIAC_HOLDINGS; k++) held.push(pool.splice(drawBelow(pool.length, rand32), 1)[0]);
  }
  const state = {
    turn: 1, over: false, nextUid: 2 * ILIAC_DECK_SIZE,
    holdings: held.map((id) => ({ id, sides: [[], []] })),
    players: decks.map((d, p) => ({
      deck: shuffleDeck(rand32, d.map((_, i) => i)).map((i, k) => ({ uid: p * ILIAC_DECK_SIZE + k, id: d[i] })),
      hand: [], discard: [], magicka: 1, bonus: 0, plays: null,
    })),
  };
  // The coin is drawn after the shuffles, so no earlier deal changes.
  state.coin = drawBelow(2, rand32);
  for (let p = 0; p < 2; p++) drawCards(state, p, ILIAC_HAND_START);
  return state;
}

/**
 * @param {any} state
 * @param {number} player
 * @param {any} plays
 */
export function playsRefusal(state, player, plays) {
  if (!state || state.over) return 'over';
  if (player !== 0 && player !== 1) return 'player';
  const pl = state.players[player];
  if (pl.plays) return 'committed';
  if (!Array.isArray(plays) || plays.length > ILIAC_HAND_MAX) return 'shape';
  const seen = new Set(), units = [0, 0, 0];
  let spend = 0;
  for (const x of plays) {
    if (!x || typeof x !== 'object' || !Number.isInteger(x.card) || !Number.isInteger(x.holding)) return 'shape';
    if (x.card < 0 || x.card >= pl.hand.length || seen.has(x.card)) return 'hand';
    if (x.holding < 0 || x.holding >= ILIAC_HOLDINGS) return 'holding';
    seen.add(x.card);
    const card = cardById(pl.hand[x.card].id);
    if (card.kind === 'spell') { if (noSpells(state, x.holding)) return 'spell'; } else units[x.holding]++;
    spend += costOf(state, player, card, x.holding);
  }
  if (spend > pl.magicka) return 'magicka';
  for (let h = 0; h < ILIAC_HOLDINGS; h++) if (units[h] > freeRoom(state, null, player, h)) return 'room';
  return null;
}

/**
 * @param {any} state
 * @param {number} player
 */
export function legalPlays(state, player) {
  if (playsRefusal(state, player, []) !== null) return [];
  const out = [];
  state.players[player].hand.forEach((_, card) => {
    for (let holding = 0; holding < ILIAC_HOLDINGS; holding++) if (playsRefusal(state, player, [{ card, holding }]) === null) out.push({ card, holding });
  });
  return out;
}

/**
 * @param {any} state
 * @param {number} player
 * @param {{card: number, holding: number}[]} plays
 */
export function commit(state, player, plays) {
  const no = playsRefusal(state, player, plays);
  if (no) return no;
  state.players[player].plays = plays.map((x) => ({ card: x.card, holding: x.holding }));
  return null;
}

function removeFromBoard(state, r) {
  state.holdings[r.h].sides[r.p].splice(r.i, 1);
  if (!r.inst.token) state.players[r.p].discard.push({ uid: r.inst.uid, id: r.inst.id });
}

function act(state, T, ctx, fx, src) {
  const ev = T.events;
  const n = fx.n ?? 1;
  switch (fx.do) {
    case 'buff': case 'weaken': {
      const pw = powers(state);
      for (const r of select(state, ctx, fx, fx.pick ? pw : null)) {
        const before = r.inst.mod ?? 0;
        const take = fx.do === 'weaken' ? Math.min(n, Math.max(0, pw[r.inst.uid] ?? 0)) : n;
        if (!take) continue;
        r.inst.mod = fx.do === 'buff' ? before + n : before - take;
        ev.push({ t: fx.do, uid: r.inst.uid, n: take, src });
      }
      return;
    }
    case 'destroy': {
      const pw = fx.pick ? powers(state) : null;
      for (const uid of select(state, ctx, fx, pw).map((r) => r.inst.uid)) {
        const r = find(state, uid);
        removeFromBoard(state, r);
        ev.push({ t: 'destroy', uid, id: r.inst.id, p: r.p, holding: r.h, src });
      }
      return;
    }
    case 'move': {
      const pw = fx.pick ? powers(state) : null;
      for (const uid of select(state, ctx, fx, pw).map((r) => r.inst.uid)) {
        const r = find(state, uid);
        let to = -1;
        for (let k = 1; k < ILIAC_HOLDINGS && to < 0; k++) if (freeRoom(state, T, r.p, (r.h + k) % ILIAC_HOLDINGS) > 0) to = (r.h + k) % ILIAC_HOLDINGS;
        if (to < 0) continue;
        state.holdings[r.h].sides[r.p].splice(r.i, 1);
        state.holdings[to].sides[r.p].push(r.inst);
        ev.push({ t: 'move', uid, from: r.h, to, src });
      }
      return;
    }
    case 'transform': {
      const pw = fx.pick ? powers(state) : null;
      for (const r of select(state, ctx, fx, pw)) {
        r.inst.form = fx.card;
        r.inst.mod = 0;
        ev.push({ t: 'transform', uid: r.inst.uid, id: fx.card, src });
      }
      return;
    }
    case 'summon': {
      for (let k = 0; k < n && freeRoom(state, T, ctx.p, ctx.h) > 0; k++) {
        const inst = { uid: state.nextUid++, id: fx.card, mod: 0, token: true };
        state.holdings[ctx.h].sides[ctx.p].push(inst);
        ev.push({ t: 'summon', p: ctx.p, uid: inst.uid, id: fx.card, holding: ctx.h, src });
      }
      return;
    }
    case 'draw': ev.push({ t: 'draw', p: ctx.p, n: drawCards(state, ctx.p, n), src }); return;
    case 'magicka': state.players[ctx.p].bonus += n; ev.push({ t: 'magicka', p: ctx.p, n, src }); return;
    default: return;
  }
}

function holdingReveal(state, T, p, h) {
  for (const fx of holdingCard(state, h).fx) if (fx.on === 'reveal') act(state, T, { p, h, uid: null }, fx, { holding: h });
}

function resolvePlay(state, T, p, inst, h) {
  const card = cardById(inst.id), ev = T.events;
  if (card.kind === 'spell') {
    ev.push({ t: 'play', p, uid: inst.uid, id: inst.id, holding: h, kind: card.kind });
    for (const fx of card.fx) if (fx.on === 'reveal') act(state, T, { p, h, uid: null }, fx, { uid: inst.uid });
    holdingReveal(state, T, p, h);
    state.players[p].discard.push(inst);
    ev.push({ t: 'spent', p, uid: inst.uid, id: inst.id });
    return;
  }
  T.res[p][h]--;
  if (freeRoom(state, T, p, h) <= 0) {
    state.players[p].hand.push(inst);
    ev.push({ t: 'fizzle', p, uid: inst.uid, holding: h });
    return;
  }
  const down = veiled(state, h);
  const b = { uid: inst.uid, id: inst.id, mod: 0, ...(down ? { down: true } : {}) };
  state.holdings[h].sides[p].push(b);
  if (down) { ev.push({ t: 'play', p, uid: b.uid, holding: h, down: true }); return; }
  ev.push({ t: 'play', p, uid: b.uid, id: b.id, holding: h, kind: card.kind });
  for (const fx of card.fx) if (fx.on === 'reveal') act(state, T, { p, h, uid: b.uid }, fx, { uid: b.uid });
  holdingReveal(state, T, p, h);
}

/** @param {any} state */
export function reveal(state) {
  if (!state || state.over || !state.players[0].plays || !state.players[1].plays) return [];
  const order = revealOrder(state);
  const T = { events: /** @type {any[]} */ ([{ t: 'order', first: order[0], turn: state.turn }]), res: [[0, 0, 0], [0, 0, 0]] };
  const landing = [0, 1].map((p) => {
    const pl = state.players[p];
    const list = pl.plays.map((x) => ({ inst: pl.hand[x.card], h: x.holding }));
    const played = new Set(pl.plays.map((x) => x.card));
    pl.hand = pl.hand.filter((_, i) => !played.has(i));
    for (const x of list) if (cardById(x.inst.id).kind !== 'spell') T.res[p][x.h]++;
    return list;
  });
  for (const p of order) for (const x of landing[p]) resolvePlay(state, T, p, x.inst, x.h);
  const uids = [];
  for (let h = 0; h < ILIAC_HOLDINGS; h++) for (const p of order) for (const inst of state.holdings[h].sides[p]) uids.push(inst.uid);
  for (const uid of uids) {
    const at = find(state, uid);
    if (!at || at.inst.down) continue;
    for (const fx of cardOf(at.inst).fx) {
      if (fx.on !== 'end') continue;
      const r = find(state, uid);
      if (!r) break;
      act(state, T, { p: r.p, h: r.h, uid }, fx, { uid });
    }
  }
  for (let h = 0; h < ILIAC_HOLDINGS; h++) for (const fx of holdingCard(state, h).fx) if (fx.on === 'end') act(state, T, { p: null, h, uid: null }, fx, { holding: h });
  for (const pl of state.players) pl.plays = null;
  if (state.turn >= ILIAC_TURNS) {
    const cards = [];
    state.holdings.forEach((hd, h) => hd.sides.forEach((side, p) => side.forEach((inst) => {
      if (inst.down) { delete inst.down; inst.unveiled = true; cards.push({ uid: inst.uid, id: inst.id, p, holding: h }); }
    })));
    if (cards.length) T.events.push({ t: 'unveil', cards });
    state.over = true;
    T.events.push({ t: 'over', result: result(state) });
    return T.events;
  }
  state.turn++;
  for (const pl of state.players) { pl.magicka = Math.min(ILIAC_MAGICKA_MAX, state.turn + pl.bonus); pl.bonus = 0; }
  T.events.push({ t: 'turn', turn: state.turn, magicka: state.players.map((pl) => pl.magicka) });
  for (const p of order) T.events.push({ t: 'drew', p, n: drawCards(state, p, 1) });
  return T.events;
}

/** @param {any} state */
export function result(state) {
  if (!state || !state.over) return null;
  const pw = powers(state);
  const power = [0, 1].map((p) => [0, 1, 2].map((h) => sidePower(state, pw, h, p)));
  const held = [0, 1, 2].map((h) => (power[0][h] > power[1][h] ? 0 : power[1][h] > power[0][h] ? 1 : null));
  const total = power.map((row) => row.reduce((a, b) => a + b, 0));
  const count = [0, 1].map((p) => held.filter((x) => x === p).length);
  let winner = null, by = 'draw';
  if (count[0] >= 2) { winner = 0; by = 'holdings'; } else if (count[1] >= 2) { winner = 1; by = 'holdings'; } else if (total[0] !== total[1]) { winner = total[0] > total[1] ? 0 : 1; by = 'power'; }
  return { winner, held, power, total, by };
}

/**
 * @param {any} state
 * @param {number} viewer
 */
export function iliacView(state, viewer) {
  const pw = powers(state);
  const seen = (p) => (inst) => !inst.down || p === viewer;
  const cardView = (inst, p) => (seen(p)(inst)
    ? { uid: inst.uid, id: inst.id, power: pw[inst.uid], mod: inst.mod ?? 0, ...(inst.form ? { form: inst.form } : {}), ...(inst.token ? { token: true } : {}), ...(inst.down ? { down: true } : {}) }
    : { uid: inst.uid, down: true });
  return {
    viewer, turn: state.turn, turns: ILIAC_TURNS, over: state.over,
    holdings: state.holdings.map((hd, h) => ({
      id: hd.id, room: holdingRoomOf(state, h),
      sides: hd.sides.map((side, p) => side.map((inst) => cardView(inst, p))),
      power: [0, 1].map((p) => sidePower(state, pw, h, p, seen(p))),
    })),
    players: state.players.map((pl, p) => ({
      handCount: pl.hand.length, deckCount: pl.deck.length, magicka: pl.magicka, bonus: pl.bonus, committed: !!pl.plays,
      discard: pl.discard.map((c) => ({ uid: c.uid, id: c.id })),
      ...(p === viewer ? { hand: pl.hand.map((c) => ({ uid: c.uid, id: c.id })), plays: pl.plays ? pl.plays.map((x) => ({ ...x })) : null } : {}),
    })),
    result: result(state),
  };
}
