// @ts-check
// Everything imported here must already be in the relay bundle.
import { heraldCard, heraldName, heraldList } from '../herald/heraldCard.js';
import { EG_BREACH_RE, EG_PARTY_MAX, EG_LORDS, EG_OPEN, egBandOfHall } from './egLaw.js';
import { arenaSeasonOf } from '../arenaLaw.js';

export const EG_INTERNAL_HERALD = '/internal/eg/herald';
export const EG_HERALD_KEY = 'egherald';
export const EG_HERALD_EVERY = 10;
export const EG_HERALD_FIRST = 10;
export const EG_HERALD_TOP_HALL = 10;
export const EG_HERALD_TELL_MAX = 16;
export const EG_HERALD_OWE_MAX = 16;
export const EG_HERALD_KEEP_MS = 3_600_000;
export const EG_HERALD_TELL_MS = 5000;
export const EG_HERALD_SEEN_MAX = 64;
export const EG_DESCENT_BRACKETS = Object.freeze(['Alone', 'the Few', 'the Company']);
export const egDescentBracket = (n) => (n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : n >= 5 && n <= EG_PARTY_MAX ? 2 : -1);
export const EG_HERALD_BAND_WORDS = Object.freeze(['the Galleries', 'the Soul Cairn', 'the Shade Perilous', 'the Havoc Wellhead']);

export function egHeraldTime(s) {
  const t = Math.max(0, Math.floor(Number(s) || 0)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  const two = (v) => String(v).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`;
}
const companyOf = (o) => { const n = heraldName(o); return n ? `${n}'s company` : 'A company'; };
const lone = (n) => n === 1;
const whoOf = (o, n) => (lone(n) ? heraldName(o) || 'Someone' : companyOf(o));
const namesOf = (by) => (Array.isArray(by) ? by : []).slice(0, EG_PARTY_MAX).map(heraldName).filter(Boolean);
export const egHeraldLord = (lk) => { const L = EG_LORDS[lk]; return L ? L.name.replace(/^The /, 'the ') : 'the Court\'s lord'; };

const fromOf = (ew) => (Number.isSafeInteger(ew) && ew > 0 ? `Redoubt ${ew}` : null);
const spireCard = (moment, title, fields = [], text = '') => heraldCard({ family: 'spire', moment, title, text, fields });
/** @param {{o?: string, n?: number, w: number, h: number, t: number, ew?: number}} p */
export const egRedoubtPost = ({ o = '', n = 0, w, h, t, ew = 0 }) => spireCard('Redoubt', `${whoOf(o, n)} took Redoubt ${w}${lone(n) ? ' alone' : ''}`,
  [['Hall', `Hall ${h}`], ['Time', egHeraldTime(t)], ['Began at', fromOf(ew)]]);
/** @param {{o?: string, n?: number, by?: ReadonlyArray<string>, w: number, h: number, t: number, ew?: number}} p */
export function egFirstPost({ o = '', n = 0, by = [], w, h, t, ew = 0 }) {
  const names = lone(n) ? [] : namesOf(by);
  return spireCard('First of the Spire', `${whoOf(o, n)} is the first ever to take Redoubt ${w}${lone(n) ? ', alone' : ''}`,
    [['Hall', `Hall ${h}`], ['Time', egHeraldTime(t)], ['Began at', fromOf(ew)], ['Company', names.length ? heraldList(names) : null, false]]);
}
/** @param {{n?: string, lk?: string, c: number}} p */
export const egLonePost = ({ n = '', lk = '', c }) => spireCard('The Lone Beacon', `${heraldName(n) || 'Someone'} felled ${egHeraldLord(lk)} alone`,
  [], `The last of a company of ${c} still standing.`);
/** @param {{br: number, by?: ReadonlyArray<string>, o?: string, h: number, td: number}} p */
export function egTopPost({ br, by = [], o = '', h, td }) {
  const names = namesOf(by);
  const bracket = EG_DESCENT_BRACKETS[br] ?? '';
  return spireCard('Descent record', 'A new top of the Descent',
    [['Bracket', bracket && bracket[0].toUpperCase() + bracket.slice(1)], ['Company', names.length ? heraldList(names) : companyOf(o)], ['Deepest hall', `Hall ${h}`], ['Time', egHeraldTime(td)]]);
}
/** @param {{band: number, o?: string, n?: number}} p */
export const egSealPost = ({ band, o = '', n = 0 }) => spireCard('Seal lifted', `The way below ${EG_HERALD_BAND_WORDS[band] ?? 'the Spire'} is open`,
  [], `${whoOf(o, n)} is the first through${lone(n) ? ', alone' : ''}.`);
export function egHeraldPost(p) {
  if (p.kind === 'first') return egFirstPost(p);
  if (p.kind === 'lb') return egLonePost(p);
  if (p.kind === 'top') return egTopPost(p);
  if (p.kind === 'seal') return egSealPost(p);
  return egRedoubtPost(p);
}

const nat = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const str = (v) => (typeof v === 'string' ? v.slice(0, 64) : '');
const LORD_RE = /^[a-z]{1,16}$/;
/**
 * @param {any} body
 * @returns {{ b: string, ev: any[] }|null}
 */
export function validEgHeraldTell(body) {
  if (!body || typeof body !== 'object' || typeof body.b !== 'string' || !EG_BREACH_RE.test(body.b) || !Array.isArray(body.ev) || body.ev.length > EG_HERALD_TELL_MAX) return null;
  const ev = [];
  for (const e of body.ev) {
    if (!e || typeof e !== 'object' || !nat(e.i, 1, 1e9) || !nat(e.at, 0, Number.MAX_SAFE_INTEGER)) continue;
    const by = Array.isArray(e.by) ? e.by.slice(0, EG_PARTY_MAX).map(str) : [];
    if (e.k === 'rd' && nat(e.w, 1, 19_999) && nat(e.h, 1, 99_999) && nat(e.t, 0, 7 * 86_400)) ev.push({ i: e.i, at: e.at, k: 'rd', w: e.w, h: e.h, t: e.t, n: nat(e.n, 1, EG_PARTY_MAX) ? e.n : 0, ew: nat(e.ew, 0, 19_999) ? e.ew : 0, o: str(e.o), by });
    else if (e.k === 'lb' && nat(e.c, 1, EG_PARTY_MAX) && (e.lk === '' || (typeof e.lk === 'string' && LORD_RE.test(e.lk)))) ev.push({ i: e.i, at: e.at, k: 'lb', n: str(e.n), lk: e.lk, c: e.c });
    else if (e.k === 'dc' && nat(e.h, 1, 99_999) && nat(e.td, 0, 7 * 86_400) && nat(e.n, 1, EG_PARTY_MAX)) ev.push({ i: e.i, at: e.at, k: 'dc', h: e.h, td: e.td, n: e.n, o: str(e.o), by });
  }
  return { b: body.b, ev };
}

/** @typedef {{ q: any[], n: number, first: number, base: number, said: number, top: { s: number, b: Array<number[]|null> }, seen: string[] }} EgHeraldState */
/** @returns {EgHeraldState} */
export function readEgHeraldState(v) {
  const o = v && typeof v === 'object' ? v : {};
  const tb = Array.isArray(o.top?.b) ? o.top.b : [];
  const pair = (x) => (Array.isArray(x) && Number.isSafeInteger(x[0]) && Number.isSafeInteger(x[1]) ? [x[0], x[1]] : null);
  return {
    q: Array.isArray(o.q) ? o.q.filter((p) => p && typeof p === 'object' && Number.isSafeInteger(p.i) && Number.isSafeInteger(p.at) && typeof p.kind === 'string').slice(-EG_HERALD_OWE_MAX) : [],
    n: Number.isSafeInteger(o.n) ? o.n : 0,
    first: o.first === 1 ? 1 : 0,
    base: Number.isSafeInteger(o.base) ? o.base : -1,
    said: Number.isSafeInteger(o.said) ? o.said : -1,
    top: { s: Number.isSafeInteger(o.top?.s) ? o.top.s : 0, b: [pair(tb[0]), pair(tb[1]), pair(tb[2])] },
    seen: Array.isArray(o.seen) ? o.seen.filter((x) => typeof x === 'string').slice(-EG_HERALD_SEEN_MAX) : [],
  };
}

/**
 * @param {EgHeraldState} st
 * @param {{ b: string, ev: any[] }} tell
 * @param {{ nowMs: number, open?: number, post?: boolean }} o
 * @returns {EgHeraldState}
 */
export function egHeraldFold(st, tell, { nowMs, open = EG_OPEN, post = true }) {
  const S = { ...st, q: [...st.q], top: { s: st.top.s, b: [...st.top.b] }, seen: [...st.seen] };
  if (S.base < 0) S.base = open;
  const owe = (p) => { if (post) { S.n += 1; S.q.push({ i: S.n, at: nowMs, ...p }); } };
  for (const e of tell.ev) {
    const id = `${tell.b}:${e.i}`;
    if (S.seen.includes(id)) continue;
    S.seen.push(id);
    if (e.k === 'rd') {
      if (e.w % EG_HERALD_EVERY === 0) {
        if (e.w === EG_HERALD_FIRST && !S.first) { S.first = 1; owe({ kind: 'first', o: e.o, n: e.n ?? 0, by: e.by, w: e.w, h: e.h, t: e.t, ew: e.ew ?? 0 }); }
        else owe({ kind: 'rd', o: e.o, n: e.n ?? 0, w: e.w, h: e.h, t: e.t, ew: e.ew ?? 0 });
      }
      const below = egBandOfHall(e.h) + 1;
      if (e.h % 25 === 0 && below < open && below >= S.base && below > S.said) { S.said = below; owe({ kind: 'seal', band: below - 1, o: e.o, n: e.n ?? 0 }); }
    } else if (e.k === 'lb') owe({ kind: 'lb', n: e.n, lk: e.lk, c: e.c });
    else if (e.k === 'dc') {
      const br = egDescentBracket(e.n), season = arenaSeasonOf(Math.floor(nowMs / 1000));
      if (br < 0) continue;
      if (S.top.s !== season) S.top = { s: season, b: [null, null, null] };
      const cur = S.top.b[br];
      if (cur && (e.h < cur[0] || (e.h === cur[0] && e.td >= cur[1]))) continue;
      S.top.b[br] = [e.h, e.td];
      if (e.h >= EG_HERALD_TOP_HALL) owe({ kind: 'top', br, by: e.by, o: e.o, h: e.h, td: e.td });
    }
  }
  S.seen = S.seen.slice(-EG_HERALD_SEEN_MAX);
  S.q = S.q.slice(-EG_HERALD_OWE_MAX);
  return S;
}

/**
 * @param {EgHeraldState} st
 * @param {ReadonlySet<number>} done
 * @param {number} nowMs
 */
export function egHeraldNext(st, done, nowMs) {
  const gone = [];
  for (const p of st.q) {
    if (done.has(p.i)) continue;
    if (nowMs < p.at + EG_HERALD_KEEP_MS) return { p, gone };
    gone.push(p.i);
  }
  return { p: null, gone };
}
