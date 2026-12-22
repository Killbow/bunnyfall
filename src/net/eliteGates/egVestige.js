// @ts-check
import { egBridgeAhead, EG_SB_MS } from './egSpanLaw.js';

export const EG_V_FAMILIES = Object.freeze(['stone', 'blade', 'hunt', 'arcana', 'fellowship']);
export const EG_V_FAMILY_NAMES = Object.freeze({ stone: 'Stone', blade: 'Blade', hunt: 'Hunt', arcana: 'Arcana', fellowship: 'Fellowship' });
export const EG_BUCKET_X_MAX = 1.25;
export const EG_RELAY_X_MAX = 1.6;
export const EG_BUCKET_ALL_MAX = 1.6;
export const EG_DR_MAX = 0.3;
export const EG_AURA_EXTRA = 0.02;
export const EG_AURA_EXTRA_MAX = 0.06;
export const EG_FADE_CD_S = 8;
export const EG_OFFER_MAX = 6;
export const EG_SHARDS_PER = 3;
export const EG_MOMENTUM_STEP = 0.04;
export const EG_SECOND_WIND_UNDER = 0.3;
export const EG_BLOODIED_UNDER = 0.5;
export const EG_ECHO_SHARE = 0.5;
export const EG_HYMN_MS = 4000;
export const EG_ACCORD_M = 10;
export const EG_STORM_N = 5;
export const EG_STORM_M = 3;
export const EG_WEAVE_N = 4;
export const EG_FAR_M = 12;
export const EG_HAMMER_X = 0.08;
export const EG_AMBUSH_X = 0.15;
export const EG_WALL_X = 0.1;
export const EG_KINDLED_M = 2;
// An Echo's hit is sent as q + EG_ECHO_Q; the wire holds q to 0x7fffffff.
export const EG_ECHO_Q = 0x40000000;
export const EG_SWEEP_M = 3;
export const EG_MARK_MS = 8000;
export const EG_SPOT_X = 0.1;
export const EG_COUNTER_MS = 600;
export const EG_COUNTER_X = 1.4;
export const EG_COUNTER_M = 6;
export const EG_SPILL_M = 6;

/** @type {ReadonlyArray<{ id: number, key: string, fam: string, name: string, v: number[], by: string, x?: number[], aura?: number, line: (v: any) => string }>} */
export const EG_VESTIGES = Object.freeze([
  Object.freeze({ id: 0, key: 'stoneskin', fam: 'stone', name: 'Stoneskin', v: [0.10, 0.18, 0.25], by: 'client', line: (v) => `+${pc(v)} maximum health.` }),
  Object.freeze({ id: 1, key: 'ironfooting', fam: 'stone', name: 'Iron Footing', v: [0.35, 0.65, 1.0], by: 'client', line: (v) => `You are pushed ${pc(v)} less.` }),
  Object.freeze({ id: 2, key: 'secondwind', fam: 'stone', name: 'Second Wind', v: [0.15, 0.25, 0.35], by: 'client', line: (v) => `Once a hall, falling under ${pc(EG_SECOND_WIND_UNDER)} health heals you ${pc(v)}.` }),
  Object.freeze({ id: 3, key: 'bastion', fam: 'stone', name: 'Bastion', v: [0.04, 0.08, 0.12], by: 'word', aura: 6, line: (v) => `Allies within 6 m take ${pc(v)} less damage.` }),
  Object.freeze({ id: 4, key: 'oath', fam: 'stone', name: "Challenger's Oath", v: [1.5, 2, 2.5], by: 'relay', line: (v) => `Your threat x${v}, and lords' blows hurt you less.` }),
  Object.freeze({ id: 5, key: 'searing', fam: 'blade', name: 'Searing Edge', v: [3, 6, 9], x: [1.04, 1.07, 1.10], by: 'client', line: (v) => `Melee hits deal +${v} fire damage.` }),
  Object.freeze({ id: 6, key: 'momentum', fam: 'blade', name: 'Momentum', v: [3, 4, 5], x: [1.05, 1.07, 1.09], by: 'client', line: (v) => `Each hit on one target adds ${pc(EG_MOMENTUM_STEP)} damage, up to ${v} times.` }),
  Object.freeze({ id: 7, key: 'sweeping', fam: 'blade', name: 'Sweeping Arc', v: [0.20, 0.35, 0.50], by: 'relay', line: (v) => `Melee hits splash ${pc(v)} of their damage onto adds within 3 m.` }),
  Object.freeze({ id: 8, key: 'bloodied', fam: 'blade', name: 'Bloodied Fury', v: [0.10, 0.18, 0.25], x: [1.03, 1.05, 1.07], by: 'client', line: (v) => `+${pc(v)} damage while under half health.` }),
  Object.freeze({ id: 9, key: 'culling', fam: 'blade', name: 'Culling Edge', v: [0.30, 0.45, 0.60], by: 'relay', line: (v) => `+${pc(v)} damage to adds under a quarter health.` }),
  Object.freeze({ id: 10, key: 'longsight', fam: 'hunt', name: 'Long Sight', v: [0.08, 0.14, 0.20], by: 'relay', line: (v) => `Arrows and spells deal +${pc(v)} from beyond 12 m.` }),
  Object.freeze({ id: 11, key: 'featherstep', fam: 'hunt', name: 'Featherstep', v: [0.2, 0.35, 0.5], by: 'client', line: (v) => `Crumbling ground holds ${v} s longer under you, and falls cost less.` }),
  Object.freeze({ id: 12, key: 'fade', fam: 'hunt', name: 'Fade', v: [1.5, 2.5, 3.5], by: 'relay', line: (v) => `After you strike, adds lose track of you for ${v} s.` }),
  Object.freeze({ id: 13, key: 'huntersmark', fam: 'hunt', name: "Hunter's Mark", v: [0.05, 0.08, 0.12], by: 'relay', line: (v) => `Your first arrow from beyond 12 m marks a foe, and the company deals +${pc(v)} damage to it.` }),
  Object.freeze({ id: 14, key: 'fleetfoot', fam: 'hunt', name: 'Fleetfoot', v: [0.04, 0.07, 0.10], by: 'client', line: (v) => `Run speed +${pc(v)}.` }),
  Object.freeze({ id: 15, key: 'focus', fam: 'arcana', name: "Battlemage's Focus", v: [0.10, 0.18, 0.25], by: 'client', line: (v) => `Spell cost:${pc(v)}.` }),
  Object.freeze({ id: 16, key: 'overcharge', fam: 'arcana', name: 'Overcharge', v: [0.08, 0.14, 0.20], x: [1.08, 1.14, 1.20], by: 'client', line: (v) => `Spell damage +${pc(v)}.` }),
  Object.freeze({ id: 17, key: 'spellbane', fam: 'arcana', name: 'Spellbane', v: [10, 18, 25], by: 'client', line: (v) => `Every resistance +${v}.` }),
  Object.freeze({ id: 18, key: 'shieldweaver', fam: 'arcana', name: 'Shieldweaver', v: [0.20, 0.35, 0.50], by: 'client', line: (v) => `Your Shield spell absorbs ${pc(v)} more.` }),
  Object.freeze({ id: 19, key: 'echo', fam: 'arcana', name: 'Arcane Echo', v: [0.10, 0.16, 0.22], x: [1.05, 1.08, 1.11], by: 'client', line: (v) => `${pc(v)} of your damage spells repeat at half strength.` }),
  Object.freeze({ id: 20, key: 'rally', fam: 'fellowship', name: 'Rally', v: [0.08, 0.14, 0.20], by: 'word', line: (v) => `When a hall's door opens, the company heals ${pc(v)}.` }),
  Object.freeze({ id: 21, key: 'standard', fam: 'fellowship', name: "Spire's Standard", v: [0.04, 0.07, 0.10], by: 'relay', aura: 10, line: (v) => `Allies within 10 m deal +${pc(v)} damage.` }),
  Object.freeze({ id: 22, key: 'watchfire', fam: 'fellowship', name: 'Watchfire', v: [0.15, 0.25, 0.35], by: 'relay', line: (v) => `The company sees blows aimed near you ${v} s sooner.` }),
  Object.freeze({ id: 23, key: 'fallensdue', fam: 'fellowship', name: "Fallen's Due", v: [0.10, 0.15, 0.20], by: 'relay', line: (v) => `When an ally falls, the rest deal +${pc(v)} damage for the hall.` }),
  Object.freeze({ id: 24, key: 'steadfast', fam: 'fellowship', name: 'Steadfast Line', v: [0.05, 0.10, 0.15], by: 'client', line: (v) => `With 3 allies within 8 m, you take ${pc(v)} less damage.` }),
  Object.freeze({ id: 25, key: 'mender', fam: 'fellowship', name: "Mender's Grace", v: [0.15, 0.25, 0.35], by: 'word', line: (v) => `Your heals on allies are ${pc(v)} stronger.` }),
  Object.freeze({ id: 26, key: 'lifeline', fam: 'fellowship', name: 'Lifeline', v: [0.20, 0.25, 0.30], by: 'word', line: (v) => `Healing an ally under 30% health makes them take ${pc(v)} less damage for 3 s.` }),
]);
function pc(v) { return `${Math.round(v * 100)}%`; }
export const EG_V_BY_KEY = Object.freeze(Object.fromEntries(EG_VESTIGES.map((v) => [v.key, v])));
export const EG_MASTERIES = Object.freeze([
  Object.freeze({ id: 100, key: 'immovable', fam: 'stone', name: 'Immovable', line: 'Stand still for 1 s on a fight floor to take 25% less damage and ignore pushes until you move.' }),
  Object.freeze({ id: 101, key: 'counterstroke', fam: 'blade', name: 'Counterstroke', line: "Strike a lord in melee within 0.6 s after its blow lands near you for x1.4 damage." }),
  Object.freeze({ id: 102, key: 'spotter', fam: 'hunt', name: 'Spotter', line: "Your arrow from beyond 12 m spots a foe for 8 s. The company deals it +10% damage, and an add loses the attack it is winding." }),
  Object.freeze({ id: 103, key: 'spillover', fam: 'arcana', name: 'Spillover', line: "A spell's overkill on an add carries to the nearest add within 6 m." }),
  Object.freeze({ id: 104, key: 'spirebridge', fam: 'fellowship', name: 'Spirebridge', line: 'Once a span, raise a gold bridge over the next gap for 6 s.' }),
]);
export const EG_M_BY_ID = Object.freeze(Object.fromEntries(EG_MASTERIES.map((m) => [m.id, m])));
export const EG_M_ID = Object.freeze(Object.fromEntries(EG_MASTERIES.map((m) => [m.key, m.id])));
export const EG_SPIREBRIDGE_ID = EG_M_ID.spirebridge ?? -1;
/**
 * @param {any} B
 * @param {string} sub
 * @param {any} spec
 * @param {{x: number, z: number}|null} p
 * @param {number} now
 */
export function egSpirebridge(B, sub, spec, p, now) {
  const m = B?.mem?.[sub];
  if (!m || !m.in || !m.alive || m.home || m.mast !== EG_SPIREBRIDGE_ID || !spec || !p || !(B.h > 0) || spec.h !== B.h) return null;
  if ((B.sg !== 'trial' && B.sg !== 'closing') || m.sbH === B.h) return null;
  const g = egBridgeAhead(spec, p.x, p.z);
  if (g < 0) return null;
  m.sbH = B.h;
  const q = { h: B.h, g, from: now, until: now + EG_SB_MS };
  B.sb = [...(B.sb ?? []).filter((o) => o.h === B.h && o.until > now), q];
  return { k: 'ebridge', h: B.h, g, at: q.from, until: q.until, s: sub, n: m.name ?? '' };
}
export const EG_ACCORDS = Object.freeze([
  Object.freeze({ key: 'hammer', name: 'Hammer and Anvil', a: 'oath', b: 'huntersmark', line: "A foe under Hunter's Mark takes +8% damage from the Challenger's Oath holder." }),
  Object.freeze({ key: 'hymn', name: 'Shield-Hymn', a: 'bastion', b: 'rally', line: "Rally's heal also gives 4 s of Bastion's protection." }),
  Object.freeze({ key: 'ambush', name: 'Ambush', a: 'fade', b: 'standard', line: 'Your first blow after a Fade deals +15% near the Standard.' }),
  Object.freeze({ key: 'kindled', name: 'Kindled Steel', a: 'searing', b: 'overcharge', line: "Searing Edge's melee fire splashes 2 m." }),
  Object.freeze({ key: 'farwatch', name: 'Far Watch', a: 'longsight', b: 'watchfire', line: 'Blows aimed at the Long Sight holder are seen even sooner.' }),
  Object.freeze({ key: 'livingwall', name: 'Living Wall', a: 'stoneskin', b: 'mender', line: 'Heals on the Stoneskin holder are 10% stronger.' }),
  Object.freeze({ key: 'noquarter', name: 'No Quarter', a: 'culling', b: 'fallensdue', line: "While Fallen's Due is active, Culling Edge works on adds under a third of their health." }),
  Object.freeze({ key: 'warchorus', name: 'War-Chorus', a: 'echo', b: 'standard', line: 'Near the Standard, Arcane Echo repeats at full strength.' }),
]);
export const EG_CAPSTONES = Object.freeze({
  stone: Object.freeze({ name: 'Rooted', line: 'You cannot be pushed, and your threat doubles.' }),
  blade: Object.freeze({ name: 'Bladestorm', line: 'Every fifth melee blow strikes every foe within 3 m.' }),
  hunt: Object.freeze({ name: 'Deadeye', line: 'An arrow from beyond 12 m pierces the minion behind its target.' }),
  arcana: Object.freeze({ name: 'Spellweave', line: 'Every fourth damage spell costs nothing.' }),
  fellowship: Object.freeze({ name: 'Rallying Cry', line: "Rally's heal and the company's Second Winds come again at each Court phase and when a hall's door opens." }),
});

export const egRankOf = (vs, key) => { const V = EG_V_BY_KEY[key]; if (!V) return 0; const p = (vs ?? []).find((x) => x[0] === V.id); return p ? p[1] : 0; };
export const egVOf = (vs, key) => { const r = egRankOf(vs, key); return r ? EG_V_BY_KEY[key].v[r - 1] : 0; };
export function egResonance(vs) {
  const by = {};
  for (const [id] of vs ?? []) { const V = EG_VESTIGES[id]; if (V) by[V.fam] = (by[V.fam] ?? 0) + 1; }
  return EG_V_FAMILIES.filter((f) => (by[f] ?? 0) >= 3);
}
export function egDeclaredX(vs) {
  let x = 1;
  for (const [id, r] of vs ?? []) { const V = EG_VESTIGES[id]; if (V?.x) x *= V.x[r - 1]; }
  return Math.min(EG_BUCKET_X_MAX, x);
}
export const egCapX = (relayX, declaredX) => Math.min(EG_RELAY_X_MAX, relayX, EG_BUCKET_ALL_MAX / Math.max(1, declaredX));
/** @param {Array<{ sub: string, vs: number[][], x: number, z: number }>} ms */
export function egHymnOf(ms) {
  const rally = ms.filter((m) => egRankOf(m.vs, 'rally') > 0);
  return ms.filter((b) => egRankOf(b.vs, 'bastion') > 0 && rally.some((r) => r.sub !== b.sub && Math.hypot(r.x - b.x, r.z - b.z) <= EG_ACCORD_M)).map((b) => b.sub);
}
/**
 * @param {Array<{ sub: string, vs: number[][], x: number, z: number }>} ms
 * @param {string} me
 * @param {string} key
 * @param {'a'|'b'} [as]
 * @returns {string[]}
 */
export function egAccordMates(ms, me, key, as = 'a') {
  const A = EG_ACCORDS.find((x) => x.key === key), m = ms.find((x) => x.sub === me);
  if (!A || !m || !(egRankOf(m.vs, A[as]) > 0)) return [];
  const other = as === 'a' ? A.b : A.a;
  return ms.filter((o) => o.sub !== me && egRankOf(o.vs, other) > 0 && Math.hypot(o.x - m.x, o.z - m.z) <= EG_ACCORD_M).map((o) => o.sub);
}
/**
 * @param {number} card
 * @param {number[][]} vs
 * @param {Array<[string, number[][]]>} co
 */
export function egCardAccords(card, vs, co) {
  const V = card < 100 ? EG_VESTIGES[card] : null;
  if (!V || egRankOf(vs, V.key) > 0) return [];
  const out = [];
  for (const A of EG_ACCORDS) {
    const other = A.a === V.key ? A.b : A.b === V.key ? A.a : null;
    if (other) for (const [name, ovs] of co) if (egRankOf(ovs, other) > 0) out.push({ key: A.key, name, with: EG_V_BY_KEY[other].name });
  }
  return out;
}
export function egAccordsOf(vsA, vsB) {
  const has = (vs, k) => egRankOf(vs, k) > 0;
  return EG_ACCORDS.filter((A) => (has(vsA, A.a) && has(vsB, A.b)) || (has(vsA, A.b) && has(vsB, A.a)));
}

export const EG_CARD_NEEDS = Object.freeze({
  bastion: Object.freeze({ ally: 2 }), standard: Object.freeze({ ally: 2 }), fallensdue: Object.freeze({ ally: 2 }), mender: Object.freeze({ ally: 2 }), lifeline: Object.freeze({ ally: 2 }), steadfast: Object.freeze({ ally: 4 }),
  searing: Object.freeze({ hit: Object.freeze([0]) }), sweeping: Object.freeze({ hit: Object.freeze([0]) }), counterstroke: Object.freeze({ hit: Object.freeze([0]) }),
  huntersmark: Object.freeze({ hit: Object.freeze([1]) }), spotter: Object.freeze({ hit: Object.freeze([1]) }), longsight: Object.freeze({ hit: Object.freeze([1, 2]) }),
  overcharge: Object.freeze({ hit: Object.freeze([2]) }), echo: Object.freeze({ hit: Object.freeze([2]) }), spillover: Object.freeze({ hit: Object.freeze([2]) }),
});
export function egCardActs(key, n = 0, kinds = null) {
  const N = EG_CARD_NEEDS[key];
  if (!N) return true;
  if (N.ally && n > 0 && n < N.ally) return false;
  if (N.hit && Array.isArray(kinds) && !N.hit.some((k) => (kinds[k] ?? 0) > 0)) return false;
  return true;
}
/**
 * @param {() => number} rng
 * @param {{ vs: number[][], mast?: number, lean?: number|null, w: number, valk?: boolean, bequest?: number|null, extra?: number, hollow?: boolean, n?: number, kinds?: number[]|null, rank?: number }} o
 * @returns {number[]}
 */
export function egOfferOf(rng, { vs = [], mast = -1, lean = null, w = 1, valk = false, bequest = null, extra = 0, hollow = false, n = 0, kinds = null, rank = 0 }) {
  const maxed = new Set((vs ?? []).filter((p) => p[1] >= 3).map((p) => p[0]));
  const own = rank > 0 ? (vs ?? []).filter((p) => p[1] < 3 && EG_VESTIGES[p[0]]).map((p) => p[0]) : [], mine = own.length ? own[Math.floor(rng() * own.length)] : -1;
  const fams = [...EG_V_FAMILIES].sort(() => rng() - 0.5);
  const leanFam = lean != null ? (lean === 0 ? 'blade' : lean === 1 ? 'hunt' : 'arcana') : null;
  if (leanFam) { fams.splice(fams.indexOf(leanFam), 1); fams.unshift(leanFam); }
  const cards = [];
  const k = (hollow ? 1 : 3) + Math.max(0, extra) + (rank > 0 && mine < 0 ? 1 : 0);
  for (const f of fams) {
    if (cards.length >= k) break;
    const pool = EG_VESTIGES.filter((V) => V.fam === f && !maxed.has(V.id) && !cards.includes(V.id) && V.id !== mine && egCardActs(V.key, n, kinds));
    if (pool.length) cards.push(pool[Math.floor(rng() * pool.length)].id);
  }
  if (mine >= 0) cards.push(mine);
  if (hollow || w === 3 || valk) { const pool = EG_MASTERIES.filter((M) => M.id !== mast && egCardActs(M.key, n, kinds)); if (pool.length) cards.push(pool[Math.floor(rng() * pool.length)].id); }
  if (bequest != null && !cards.includes(bequest) && !maxed.has(bequest)) cards.push(bequest);
  return cards.slice(0, EG_OFFER_MAX);
}
export function egTake(vs, mast, card) {
  if (card >= 100) return { vs: vs ?? [], mast: EG_M_BY_ID[card] ? card : mast };
  const V = EG_VESTIGES[card];
  if (!V) return { vs: vs ?? [], mast };
  const had = (vs ?? []).find((p) => p[0] === card);
  const next = had ? (vs ?? []).map((p) => (p[0] === card ? [p[0], Math.min(3, p[1] + 1)] : p)) : [...(vs ?? []), [card, 1]];
  return { vs: next, mast };
}
export function egCardText(card, vs = []) {
  if (card >= 100) { const M = EG_M_BY_ID[card]; return M ? { name: `${M.name} (Mastery)`, line: M.line, fam: M.fam } : { name: '', line: '', fam: '' }; }
  const V = EG_VESTIGES[card];
  if (!V) return { name: '', line: '', fam: '' };
  const r = Math.min(3, egRankOf(vs, V.key) + 1);
  return { name: `${V.name} ${['I', 'II', 'III'][r - 1]}`, line: V.line(V.v[r - 1]), fam: V.fam };
}
