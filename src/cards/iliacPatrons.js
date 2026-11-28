// @ts-check
import { ILIAC_CARDS, cardById, ILIAC_TIERS, STARTER_DECK } from '../net/iliacCards.js';
import { ILIAC_DECK_SIZE, ILIAC_COPIES_MAX, ILIAC_LEGENDARY_COPIES_MAX, ILIAC_TURNS, ILIAC_HOLDINGS, deckValid, commit, reveal, iliacView, legalPlays, playsRefusal } from '../net/iliacHand.js';
import { TEMPER_NAMES } from './cardPatrons.js';
import { BOSS_CARD_IDS } from './bossCards.js';
import { FESTIVAL_CARD_IDS } from '../net/festivalLaw.js';
const BOSS_IDS = new Set([...BOSS_CARD_IDS, ...FESTIVAL_CARD_IDS]);

export const ILIAC_GRADE_BANDS = Object.freeze([7, 13]);
export function iliacGrade(quality) {
  const q = Math.max(1, Math.min(20, Math.round(Number(quality) || 1)));
  return q <= ILIAC_GRADE_BANDS[0] ? 0 : q <= ILIAC_GRADE_BANDS[1] ? 1 : 2;
}

export const GRADE_TIERS = Object.freeze([
  Object.freeze({ common: 30, magic: 30 }),
  Object.freeze({ common: 30, magic: 30, rare: 3 }),
  Object.freeze({ common: 30, magic: 30, rare: 4, legendary: 2, aetheric: 1 }),
]);
export const GRADE_SLIP = Object.freeze([0.25, 0.1, 0]);

export const ILIAC_TEMPERS = Object.freeze({
  tight: Object.freeze({ tags: Object.freeze(['knight', 'temple', 'priest', 'guild', 'noble']), spells: Object.freeze(['heal', 'recall', 'turn-undead', 'banish-daedra']), scale: 3, greed: 0, hold: 0, veil: 0 }),
  loose: Object.freeze({ tags: Object.freeze(['beast', 'orc', 'giant', 'were', 'warrior', 'centaur', 'sea']), spells: Object.freeze(['fireball', 'shock', 'frostbite']), scale: 5, greed: 0.04, hold: 0, veil: 0 }),
  bluffer: Object.freeze({ tags: Object.freeze(['undead', 'vampire', 'daedra', 'thief', 'assassin', 'atronach', 'fey']), spells: Object.freeze(['animate-dead', 'shock', 'recall']), scale: 3, greed: 0.01, hold: 2, veil: 0.35 }),
});
// Equal to TEMPER_NAMES (tight, loose, bluffer) in src/cards/cardPatrons.js: the names, not the draw.
export const ILIAC_TEMPER_NAMES = Object.freeze(Object.keys(ILIAC_TEMPERS));

// A small seeded source: a regular's deck comes from the seed, the same every evening, never from the game dice.
export function seededUnit(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GRADE_SWAPS = Object.freeze([6, 3, 2]);
export const TEMPER_UPGRADES = Object.freeze({
  tight: Object.freeze(['azura', 'knight-of-the-flame', 'king-gothryd']),
  loose: Object.freeze(['hircine', 'werewolf', 'orc-shaman', 'dragonling']),
  bluffer: Object.freeze(['mehrunes-dagon', 'daedroth', 'daedra-seducer', 'wraith']),
});

/**
 * @param {number} seed
 * @param {string} temper
 * @param {number} grade
 * @returns {string[]}
 */
export function patronDeck(seed, temper, grade) {
  const g = Math.max(0, Math.min(2, grade | 0));
  const tp = ILIAC_TEMPERS[temper] ? temper : 'tight';
  const T = ILIAC_TEMPERS[tp];
  const caps = GRADE_TIERS[g];
  const u = seededUnit(seed);
  const deck = [...STARTER_DECK];
  const fixed = new Set();
  const count = new Map();
  const tiers = {};
  const tally = (id, d) => { count.set(id, (count.get(id) ?? 0) + d); const t = cardById(id).tier; tiers[t] = (tiers[t] ?? 0) + d; };
  for (const id of deck) tally(id, 1);
  const room = (c) => {
    const most = ILIAC_TIERS.indexOf(c.tier) >= ILIAC_TIERS.indexOf('legendary') ? ILIAC_LEGENDARY_COPIES_MAX : ILIAC_COPIES_MAX;
    return (count.get(c.id) ?? 0) < most && (tiers[c.tier] ?? 0) < (caps[c.tier] ?? 0);
  };
  const swap = (at, id) => { tally(deck[at], -1); tally(id, 1); deck[at] = id; fixed.add(at); };
  const ups = TEMPER_UPGRADES[tp].filter((id) => (g === 2 ? true : g === 1 ? cardById(id).kind !== 'prince' : false));
  for (const id of g === 1 ? ups.slice(0, 2) : ups) {
    const c = cardById(id);
    if (!c || !room(c)) continue;
    const want = c.cost;
    let at = -1;
    for (let cost = want; cost >= 1 && at < 0; cost--) at = deck.findIndex((x, i) => !fixed.has(i) && cardById(x).cost === cost && cardById(x).kind !== 'spell');
    if (at >= 0) swap(at, id);
  }
  const pool = ILIAC_CARDS.filter((c) => c.kind === 'unit' || c.kind === 'spell').filter((c) => c.tier !== 'artifact' && caps[c.tier] !== undefined && !BOSS_IDS.has(c.id));
  const weight = (c) => (c.kind === 'spell' ? (T.spells.includes(c.id) ? 3 : 0.3) : c.tags.some((t) => T.tags.includes(t)) ? 6 : 1);
  const order = deck.map((_, i) => i).filter((i) => !fixed.has(i));
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const at of order.slice(0, GRADE_SWAPS[g])) {
    const was = cardById(deck[at]);
    const open = pool.filter((c) => c.cost === was.cost && c.id !== was.id && room(c) && (c.kind === 'spell') === (was.kind === 'spell'));
    if (!open.length) continue;
    const w = open.map(weight);
    let r = u() * w.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < open.length - 1 && r >= w[k]) { r -= w[k]; k++; }
    swap(at, open[k].id);
  }
  return deck.sort();
}

/**
 * @param {any} view
 * @param {number} p
 * @param {any} T
 */
export function boardScore(view, p, T) {
  let s = 0, held = 0, mine = 0;
  for (const hd of view.holdings) {
    const m = hd.power[p] - hd.power[1 - p];
    s += Math.tanh(m / T.scale);
    if (m > 0) held++;
    mine += hd.power[p];
  }
  s += T.greed * mine;
  if (view.over || view.turn > ILIAC_TURNS) s += held >= 2 ? 4 : 0;
  return s;
}

// A trial is judged through iliacView from the regular's seat, so it never sees the other hand.
function trial(state, p, plays, T) {
  const copy = structuredClone(state);
  copy.players[1 - p].plays = null;
  if (commit(copy, p, plays) !== null || commit(copy, 1 - p, []) !== null) return -Infinity;
  reveal(copy);
  const veiled = new Set(state.holdings.flatMap((hd) => hd.sides[1 - p].filter((inst) => inst.down).map((inst) => inst.uid)));
  for (const hd of copy.holdings) for (const inst of hd.sides[1 - p]) if (veiled.has(inst.uid)) inst.down = true;
  const v = iliacView(copy, p);
  let s = boardScore(v, p, T);
  for (const x of plays) if (T.veil && state.holdings[x.holding] && copy.holdings[x.holding]) s += vetoVeil(state, x.holding) ? T.veil : 0;
  return s;
}
const vetoVeil = (state, h) => !!cardById(state.holdings[h].id)?.fx?.some((f) => f.on === 'ongoing' && f.do === 'veil');

export const ILIAC_THINK_TRIALS = 64;

/**
 * @param {any} state
 * @param {number} p
 * @param {string} temper
 * @param {number} grade
 * @param {() => number} unit
 */
export function patronPlays(state, p, temper, grade, unit) {
  const T = ILIAC_TEMPERS[temper] ?? ILIAC_TEMPERS.tight;
  const slip = GRADE_SLIP[Math.max(0, Math.min(2, grade | 0))];
  const most = T.hold && state.turn <= T.hold ? 1 : Infinity;
  let chosen = [], best = trial(state, p, [], T), trials = 1;
  while (chosen.length < most && trials < ILIAC_THINK_TRIALS) {
    const used = new Set(chosen.map((x) => x.card));
    const options = [];
    for (const one of legalPlays(state, p)) {
      if (used.has(one.card)) continue;
      const next = [...chosen, one];
      if (playsRefusal(state, p, next) !== null) continue;
      if (++trials > ILIAC_THINK_TRIALS) break;
      options.push({ plays: next, score: trial(state, p, next, T) });
    }
    const better = options.filter((o) => o.score > best + 1e-9).sort((a, b) => b.score - a.score);
    if (!better.length) break;
    const pick = slip > 0 && better.length > 1 && unit() < slip ? better[1 + Math.floor(unit() * (better.length - 1))] : better[0];
    chosen = pick.plays;
    best = pick.score;
  }
  return chosen;
}

export function forfeitCard(deck, unit) {
  return Array.isArray(deck) && deck.length ? deck[Math.floor(unit() * deck.length) % deck.length] : null;
}

export function patronDeckSound(deck, grade) {
  if (deckValid(deck) !== null) return false;
  const caps = GRADE_TIERS[Math.max(0, Math.min(2, grade | 0))];
  const by = {};
  for (const id of deck) { const t = cardById(id).tier; by[t] = (by[t] ?? 0) + 1; }
  return Object.entries(by).every(([t, n]) => (caps[t] ?? 0) >= n);
}

export const TEMPERS_AGREE = TEMPER_NAMES.length === ILIAC_TEMPER_NAMES.length && TEMPER_NAMES.every((n) => ILIAC_TEMPER_NAMES.includes(n));
export { ILIAC_HOLDINGS };
