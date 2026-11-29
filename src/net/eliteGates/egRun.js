// @ts-check
import { EG_DECREES, EG_DECREE_FAMILIES, EG_DECREE_BY_KEY, egDecreeCount, egDecreeRanksUp, egBandOfCircle } from './egLaw.js';
import { egOfferOf, egTake, egVOf, egDeclaredX, egCapX, egResonance, EG_SHARDS_PER, EG_FADE_CD_S } from './egVestige.js';
import { egAccordMates, EG_FAR_M, EG_HAMMER_X, EG_AMBUSH_X, EG_ECHO_SHARE } from './egVestige.js';
import { EG_V_BY_KEY, EG_AURA_EXTRA, EG_AURA_EXTRA_MAX, EG_M_ID, EG_COUNTER_MS, EG_COUNTER_X, EG_MARK_MS } from './egVestige.js';
import { HIT_KINDS } from '../gateBrain.js';
import { egSeed } from './egLaw.js';
import { sdRng } from '../sdBrain.js';
import { arenaSeasonOf } from '../arenaLaw.js';
import { EG_OFFER_MAX, EG_SPOT_X } from './egVestige.js';
import { EG_RUN_REL_MAX } from '../wire.js';
import { egCirclePlan, egCircleOfHall, egSlotOfHall } from './egLaw.js';
import { SD_OMENS } from '../sdMarks.js';
import { SD_FRAY_MAX } from '../sdBrain.js';

export const EG_ASK_MS = 30_000;
export const EG_CANT_MAX = 3;
export const EG_TONIC_MAX = 2;
export const EG_SUTLER = Object.freeze({ cant: 20, tonic: 15, shard: 30 });
export const EG_CANTRIPS = Object.freeze([
  Object.freeze({ id: 0, key: 'sight', name: 'Sight', line: 'Shows the company every cache, alcove and Lurker in the hall.' }),
  Object.freeze({ id: 1, key: 'stillness', name: 'Stillness', line: "The next hall's first wave and rift come 10 s later." }),
  Object.freeze({ id: 2, key: 'mending', name: 'Mending', line: 'The company heals 15%.' }),
  Object.freeze({ id: 3, key: 'severance', name: 'Severance', line: "The next lord's Sappers do not rise in its first phase." }),
  Object.freeze({ id: 4, key: 'longstep', name: 'Long Step', line: 'Crumbling ground holds 0.5 s longer under you for one span.' }),
]);
export const EG_CACHES = Object.freeze(['shard', 'tonic', 'cant', 'lumen']);
export const EG_CACHE_NAMES = Object.freeze({ shard: 'a Vestige shard', tonic: 'a Spire Tonic', cant: 'a Cantrip', lumen: '10 lumen' });
export const EG_LUMEN_ADD = 1;
export const EG_LUMEN_RIFT = 3;
export const EG_LUMEN_CACHE = 10;
export const EG_TIDES = Object.freeze(['erupts', 'feud', 'warband', 'hungering']);
export const EG_TIDE_NAMES = Object.freeze({ erupts: 'The Wellhead Erupts', feud: 'Clan Feud', warband: 'The Warband', hungering: 'Hungering Dark' });
export const EG_STRATA = Object.freeze(['twincourt', 'mingled', 'oldmasters', 'moltenrim', 'kynchampions', 'hollow']);
export const EG_STRATA_NAMES = Object.freeze({ twincourt: 'The Twin Court', mingled: 'The Mingled Legion', oldmasters: 'The Old Masters', moltenrim: 'The Molten Rim', kynchampions: 'Kyn Champions', hollow: 'The Hollow Offer' });

export function egAsk(B, q, o, now, out) {
  B.asks = (B.asks ?? []).filter((a) => a.q !== q);
  const a = { q, o, until: now + EG_ASK_MS, v: {} };
  B.asks.push(a);
  out.push({ k: 'ask', q, o, until: a.until });
  return a;
}
export function egVote(B, sub, q, y) {
  const a = (B.asks ?? []).find((x) => x.q === q);
  const m = B.mem[sub];
  if (!a || !m || !m.in || m.home || m.forsaken || !Number.isSafeInteger(y) || y < 0 || y >= Math.max(2, a.o.length)) return false;
  a.v[sub] = y;
  return true;
}
export function egAskResult(a, firstOnTie = false) {
  const n = Math.max(2, a.o.length), tally = Array(n).fill(0);
  for (const y of Object.values(a.v)) if (y >= 0 && y < n) tally[y]++;
  const total = tally.reduce((s, x) => s + x, 0);
  if (!total) return firstOnTie ? 0 : -1;
  const top = Math.max(...tally), at = tally.indexOf(top);
  if (tally.filter((x) => x === top).length > 1 && !firstOnTie) return -1;
  return at;
}
export function egAsksDue(B, now, all = false) {
  const due = (B.asks ?? []).filter((a) => all || now >= a.until);
  B.asks = (B.asks ?? []).filter((a) => !due.includes(a));
  return due;
}

export const egStandingFams = (B) => [...(B.pr ? [EG_DECREE_BY_KEY[B.pr]?.fam] : []), ...(B.wg ?? []).map((id) => EG_DECREES[id]?.fam)].filter(Boolean);
export const EG_FRAYING_FRAY = SD_OMENS.find((o) => o.id === 'fraying')?.law.fray ?? 36;
export const EG_FRAYING_II_TURNS = 4;
export const egFrayOf = (c, rank = 1) => Math.min(SD_FRAY_MAX, EG_FRAYING_FRAY + 2 * Math.floor((Math.max(1, c) - 1) / 5) - (rank >= 2 ? EG_FRAYING_II_TURNS : 0));
export const egFrayingOpen = (seed, c, from = 1) => egFrayOf(c) < SD_FRAY_MAX && egCirclePlan(seed, c).some((p, i) => p.kind === 'athenaeum' && i + 1 >= from);
const decreeOpen = (D, c, seed = 0, from = 1) => !((D.key === 'swarm' || D.key === 'gale') && egBandOfCircle(c) < 1) && (D.key !== 'fraying' || egFrayingOpen(seed, c, from));
export function egDecreesAsk(B, c, rng, now, out) {
  const k = egDecreeCount(c);
  if (k <= 0) { B.next = { c, fams: [], up: null, dc: [] }; return []; }
  const held = new Set(egStandingFams(B));
  const free = EG_DECREE_FAMILIES.filter((f) => !held.has(f)).sort(() => rng() - 0.5).slice(0, k);
  const up = egDecreeRanksUp(c) && free.length ? free[Math.floor(rng() * free.length)] : null;
  B.next = { c, fams: free, up, dc: [] };
  return free.map((f) => {
    const pool = EG_DECREES.filter((D) => D.fam === f && decreeOpen(D, c, B.seed)).sort(() => rng() - 0.5).slice(0, 2);
    return egAsk(B, `dec:${f}`, pool.map((D) => D.id), now, out);
  });
}
export function egDecreesChosen(B, asks) {
  const out = [];
  for (const a of asks) {
    if (!a.q.startsWith('dec:')) continue;
    const at = egAskResult(a, true), id = a.o[at] ?? a.o[0];
    if (id == null) continue;
    out.push([id, B.next?.up === a.q.slice(4) ? 2 : 1]);
  }
  return out;
}
export function egDecreeRanks(B) {
  const r = {};
  const put = (id, rank) => { const D = EG_DECREES[id]; if (D) r[D.key] = Math.max(r[D.key] ?? 0, rank); };
  for (const [id, rank] of B.dc ?? []) put(id, rank);
  for (const [id, rank] of B.bargainDc ?? []) put(id, rank);
  if (B.pr) put(EG_DECREE_BY_KEY[B.pr]?.id, 1);
  for (const id of B.wg ?? []) put(id, 1);
  if (B.tide === 'feud' || (B.strata ?? []).includes('kynchampions')) r.feud = 1;
  return r;
}
export const egDecreesInForce = (B) => Object.entries(egDecreeRanks(B)).filter(([k]) => EG_DECREE_BY_KEY[k]).map(([k, rank]) => [EG_DECREE_BY_KEY[k].id, rank]);
const bargainPool = (B, f) => {
  const c = egCircleOfHall(B.h), from = egSlotOfHall(B.h) + 1;
  return EG_DECREES.filter((D) => D.fam === f && D.key !== 'gale' && D.key !== 'crumbling' && decreeOpen(D, c, B.seed, from));
};
export function egBargainFams(B) {
  const used = new Set([...egStandingFams(B), ...(B.dc ?? []).map(([id]) => EG_DECREES[id]?.fam)]);
  return EG_DECREE_FAMILIES.filter((f) => !used.has(f) && bargainPool(B, f).length > 0);
}
export const egBargainOpen = (B) => !(B.bargainDc ?? []).length && egBargainFams(B).length > 0;
export const egTwistShown = (spec, dc) => (spec?.twist === 'bargain' && EG_DECREE_FAMILIES.every((f) => (dc ?? []).some(([id]) => EG_DECREES[id]?.fam === f)) ? null : spec?.twist ?? null);
export function egBargainDecree(B, rng) {
  const free = egBargainFams(B);
  if (!free.length) return null;
  const pool = bargainPool(B, free[Math.floor(rng() * free.length)]);
  const D = pool[Math.floor(rng() * pool.length)];
  B.bargainDc = [[D.id, 1]];
  return D;
}
export const egTideOf = (c, rng) => (c > 20 ? EG_TIDES[Math.floor(rng() * EG_TIDES.length)] : null);
const STRATA_SALT = 0x57a7a;
export function egSeasonStrata(season) {
  const r = sdRng(egSeed(season >>> 0, STRATA_SALT)), a = [...EG_STRATA];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function egStratumAt(B, w) {
  if (!(w >= 20) || w % 5 !== 0) return null;
  const s = egSeasonStrata(arenaSeasonOf((B.op ?? 0) / 1000))[(w - 20) / 5];
  if (!s || (B.strata ?? []).includes(s)) return null;
  B.strata = [...(B.strata ?? []), s];
  return s;
}
export function egStrataTo(B, w) {
  for (let r = 20; r <= w; r += 5) egStratumAt(B, r);
  return B.strata ?? [];
}

export function egLeanOf(kinds) {
  if (!Array.isArray(kinds)) return null;
  const k = [0, 1, 2].reduce((best, j) => ((kinds[j] ?? 0) > (kinds[best] ?? 0) ? j : best), 0);
  return (kinds[k] ?? 0) > 0 ? k : null;
}
export function egOffers(B, w, valk, rng, now) {
  const out = [];
  const bequests = Object.values(B.mem).filter((m) => m.bequest != null).map((m) => m.bequest);
  const n = Object.values(B.mem).filter((m) => m.in && m.alive && !m.home && !m.forsaken).length;
  const nth = w - (B.ew ?? 0);
  const first = nth === 1;
  for (const [sub, m] of Object.entries(B.mem)) {
    if (!m.in || !m.alive || m.home || m.forsaken) continue;
    const lean = first ? egLeanOf(m.kinds) : null;
    const shardPicks = Math.floor((m.shards ?? 0) / EG_SHARDS_PER);
    m.offerO = { lean, w: nth, valk, bequest: bequests.find((b) => b != null && !(m.vs ?? []).some((p) => p[0] === b)) ?? null, rank: shardPicks > 0 ? 1 : 0, hollow: (B.strata ?? []).includes('hollow'), n };
    const cards = egOfferOf(rng, { ...m.offerO, vs: m.vs, mast: m.mast, kinds: m.kinds });
    m.offer = cards; m.picks = 1 + shardPicks + (m.athFree ? 1 : 0); m.athFree = 0;
    out.push({ k: 'offer', to: sub, v: cards, n: m.picks });
  }
  for (const m of Object.values(B.mem)) m.bequest = null;
  return out;
}
export function egPick(B, sub, card) {
  const m = B.mem[sub];
  if (!m || !m.alive || !Array.isArray(m.offer) || !m.offer.includes(card) || !(m.picks > 0)) return false;
  const t = egTake(m.vs, m.mast, card);
  m.vs = t.vs; m.mast = t.mast; m.newestV = card;
  m.offer = m.offer.filter((c) => c !== card);
  m.picks--;
  if (m.picks >= 1 && (m.shards ?? 0) >= EG_SHARDS_PER) m.shards -= EG_SHARDS_PER;
  if (!m.picks) m.offer = null;
  return true;
}
export function egPicksClose(B) {
  for (const [sub, m] of Object.entries(B.mem)) {
    while (m.offer?.length && m.picks > 0) if (!egPick(B, sub, m.offer[0])) break;
    m.offer = null; m.picks = 0;
  }
}
export function egSurplus(B, sub, use, rng, w, valk) {
  const m = B.mem[sub];
  if (!m || !m.offer || !(B.sur > 0)) return null;
  const o = { w, valk, ...(m.offerO ?? {}), vs: m.vs, mast: m.mast, kinds: m.kinds };
  if (use === 'reroll') m.offer = egOfferOf(rng, o);
  else {
    const more = m.offer.length < EG_OFFER_MAX ? egOfferOf(rng, { vs: m.vs, mast: m.mast, w: 2, extra: 1, n: o.n, kinds: m.kinds }).find((c) => !m.offer.includes(c)) : null;
    if (more == null) return null;
    m.offer = [...m.offer, more];
  }
  B.sur--;
  return { k: 'offer', to: sub, v: m.offer, n: m.picks };
}
export function egLoseNewest(m) {
  if (m.newestV == null) return;
  if (m.newestV >= 100) m.mast = -1;
  else m.vs = (m.vs ?? []).map((p) => (p[0] === m.newestV ? [p[0], p[1] - 1] : p)).filter((p) => p[1] > 0);
  m.newestV = null;
}

export function egCacheDraw(rng, mimic) { return { k: EG_CACHES[Math.floor(rng() * EG_CACHES.length)], mimic: mimic && rng() < 1 / 8 ? 1 : 0, took: {} }; }
export function egGive(m, kind, n = 1, rng = Math.random) {
  if (kind === 'shard') m.shards = (m.shards ?? 0) + n;
  else if (kind === 'tonic') m.tonics = Math.min(EG_TONIC_MAX, (m.tonics ?? 0) + n);
  else if (kind === 'cant') { m.cant = [...(m.cant ?? [])]; for (let k = 0; k < n && m.cant.length < EG_CANT_MAX; k++) m.cant.push(Math.floor(rng() * EG_CANTRIPS.length)); }
  else if (kind === 'lumen') m.lumen = (m.lumen ?? 0) + EG_LUMEN_CACHE * n;
  else if (kind === 'rel') m.rel = [...(m.rel ?? []), n];
}
export function egBuy(m, i, rng = Math.random) {
  const kind = ['cant', 'tonic', 'shard'][i];
  if (!kind) return null;
  const price = EG_SUTLER[kind];
  if ((m.lumen ?? 0) < price) return null;
  if (kind === 'cant' && (m.cant ?? []).length >= EG_CANT_MAX) return null;
  if (kind === 'tonic' && (m.tonics ?? 0) >= EG_TONIC_MAX) return null;
  m.lumen -= price;
  egGive(m, kind, 1, rng);
  return kind;
}

/**
 * @param {any} B
 * @param {string} sub
 * @param {{ x: number, z: number }} pose
 * @param {any} body
 * @param {number} r
 * @param {number} now
 * @param {{ sub: string, x: number, z: number }[]} here
 */
export function egVestigeX(B, sub, pose, body, r, now, here) {
  const m = B.mem[sub];
  if (!m) return { x: 1, bx: 1 };
  const vs = m.vs ?? [];
  let x = 1;
  const d = body && pose ? Math.hypot(pose.x - body.x, pose.z - body.z) : 0;
  if (r !== HIT_KINDS.Melee && d > EG_FAR_M) x *= 1 + egVOf(vs, 'longsight');
  const isAdd = body?.role === 1;
  const fallenDue = Math.max(0, ...Object.values(B.mem).filter((o) => o.alive && o.in && !o.home).map((o) => egVOf(o.vs, 'fallensdue')));
  const dueOn = (B.F?.fellThisHall ?? 0) > 0;
  const ms = egCompanyAt(B, sub, pose, here);
  if (isAdd && body.max > 0) { const cull = egVOf(vs, 'culling'), line = dueOn && fallenDue && egAccordMates(ms, sub, 'noquarter', 'a').length ? 1 / 3 : 1 / 4; if (cull && body.hp / body.max < line) x *= 1 + cull; }
  if (dueOn) x *= 1 + fallenDue;
  const std = here.filter((o) => o.sub !== sub && Math.hypot(o.x - pose.x, o.z - pose.z) <= EG_V_BY_KEY.standard.aura).map((o) => egVOf(B.mem[o.sub]?.vs, 'standard')).filter((v) => v > 0).sort((a, b) => b - a);
  if (std.length) x *= 1 + Math.min(std[0] + EG_AURA_EXTRA_MAX, std[0] + EG_AURA_EXTRA * (std.length - 1));
  const mk = body?.marked && body.marked.until > now ? body.marked.x : 0;
  if (mk) x *= 1 + mk;
  if (m.mast === EG_M_ID.counterstroke && r === HIT_KINDS.Melee && body?.role === 0 && (m.lordLandedAt ?? -Infinity) + EG_COUNTER_MS >= now) x *= EG_COUNTER_X;
  if (mk && body.marked.by && egAccordMates(ms, sub, 'hammer', 'a').includes(body.marked.by)) x *= 1 + EG_HAMMER_X;
  if (m.amb && egAccordMates(ms, sub, 'ambush', 'a').length) x *= 1 + EG_AMBUSH_X;
  const bx = egDeclaredX(vs);
  return { x: egCapX(x, bx), bx };
}
export function egCompanyAt(B, sub, pose, here) {
  const ms = here.filter((o) => o.sub !== sub).map((o) => ({ sub: o.sub, vs: B.mem[o.sub]?.vs ?? [], x: o.x, z: o.z }));
  return pose ? [{ sub, vs: B.mem[sub]?.vs ?? [], x: pose.x, z: pose.z }, ...ms] : ms;
}
export const egEchoShare = (B, sub, pose, here) => (egAccordMates(egCompanyAt(B, sub, pose, here), sub, 'warchorus', 'a').length ? 1 : EG_ECHO_SHARE);
export const egThreatX = (m) => Math.max(1, egVOf(m?.vs, 'oath')) * (egResonance(m?.vs).includes('stone') ? 2 : 1);
export function egFadeOn(m, now) {
  const v = egVOf(m?.vs, 'fade');
  if (!v || now < (m.fadeCdAt ?? 0)) return;
  m.fadeUntil = now + v * 1000; m.fadeCdAt = now + EG_FADE_CD_S * 1000;
  m.amb = 1;
}
export function egMarkFoe(m, body, r, now, by = '', d = 0) {
  if (r !== HIT_KINDS.Shaft || !(d > EG_FAR_M)) return false;
  const cur = body.marked?.until > now ? body.marked : null;
  const hm = cur?.hm ? 0 : egVOf(m?.vs, 'huntersmark'), sp = !cur?.sp && m?.mast === EG_M_ID.spotter;
  if (!hm && !sp) return false;
  const H = hm || cur?.hm || 0, S = sp || !!cur?.sp;
  body.marked = { x: H + (S ? EG_SPOT_X : 0), until: now + EG_MARK_MS, by: hm ? by : cur?.by ?? by, ...(H ? { hm: H } : {}), ...(S ? { sp: 1 } : {}) };
  return sp;
}
export const egRunOf = (sub, m) => [sub, (m.rel ?? []).length, m.lumen ?? 0, m.shards ?? 0, m.tonics ?? 0, [...(m.cant ?? [])], (m.vs ?? []).map((p) => [...p]), m.mast ?? -1, (m.rel ?? []).slice(-EG_RUN_REL_MAX)];
