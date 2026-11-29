// @ts-check
import { readSerpentReceipt } from './serpentReceipt.js';
import { pruneLegs } from './serpentBrain.js';
import { MODES_KEPT, LEGS_KEPT, onTimeline, sameLeg, sameMode } from './serpentBody.js';
import { serpentSiteKey, sameSerpentSite } from './serpentLaw.js';

/**
 * @typedef {{day: number|null, boss: string|null, sx: number, sz: number, ph: number, hp: number, max: number,
 *   legs: any[], modes: {at: number, m: number}[], coil: any, mael: {at: number, x: number, z: number}|null, atk: any,
 *   sh: number, su: number, sa: number, n: number, op: number, fell: any, gone: number|null, heardAt: number,
 *   broke: {n: string, at: number}|null, crushed: number}} SerpentState
 */
/** @type {Readonly<SerpentState>} */
export const SERPENT_STATE_EMPTY = Object.freeze({
  day: null, boss: null, sx: 0, sz: 0, ph: 1, hp: 0, max: 0, legs: [], modes: [], coil: null, mael: null, atk: null,
  sh: 0, su: 0, sa: 0, n: 0, op: 0, fell: null, gone: null, heardAt: 0, broke: null, crushed: 0,
});

const letGo = (c, at) => (c && !(c.off > 0) ? { ...c, off: at } : c);

/**
 * @param {Readonly<SerpentState>} s
 * @param {any} w
 * @param {number} now
 * @returns {Readonly<SerpentState>}
 */
export function foldSerpent(s, w, now) {
  if (!w) return s;
  if (w.k === 'st') {
    const same = s.day === w.d;
    return {
      day: w.d, boss: w.b, sx: w.sx, sz: w.sz, ph: w.ph, hp: w.h, max: w.m, legs: [...w.legs], modes: [...w.modes],
      coil: w.coil ? { ...w.coil } : null, mael: w.mael, atk: w.atk, sh: w.sh, su: w.su, sa: w.sa, n: w.n, op: w.op,
      fell: w.fell, gone: w.gone, heardAt: now, broke: same ? s.broke : null, crushed: same ? s.crushed : 0,
    };
  }
  if (s.day === null) return s;
  switch (w.k) {
    case 'sw': {
      const f = { legs: [...s.legs] };
      // onTimeline is the relay's own rule: a word supersedes every leg or mode still to come, so the tracks match.
      if (!onTimeline(f.legs, w.l, sameLeg)) return s;
      pruneLegs(f, now);
      while (f.legs.length > LEGS_KEPT * 2) f.legs.shift();
      return { ...s, legs: f.legs, heardAt: now };
    }
    case 'dv': {
      const modes = [...s.modes];
      if (!onTimeline(modes, { at: w.at, m: w.m }, sameMode)) return s;
      return { ...s, modes: modes.slice(-MODES_KEPT), heardAt: now };
    }
    case 'atk': return { ...s, atk: { i: w.i, a: w.a, at: w.at, x: w.x, z: w.z, yw: w.yw, tg: w.tg, ...(w.s ? { s: w.s } : {}) }, heardAt: now };
    case 'hp': return { ...s, hp: w.h, max: w.m, ...(w.n !== undefined ? { n: w.n } : {}), heardAt: now };
    case 'ph': return { ...s, ph: w.n, sh: w.until, coil: s.coil && !(s.coil.off > 0) ? { ...s.coil, off: now } : s.coil, heardAt: now };
    case 'coil': return { ...s, coil: { i: w.i, s: w.s, x: w.x, z: w.z, th: w.th, at: w.at, ...(w.w !== undefined ? { w: w.w } : {}), until: w.until, off: s.coil?.i === w.i ? s.coil.off : w.off ?? 0, h: w.h, m: w.m }, heardAt: now };
    case 'ch': return s.coil?.i === w.i ? { ...s, coil: { ...s.coil, h: w.h }, heardAt: now } : s;
    case 'cb': return s.coil?.i === w.i ? { ...s, coil: { ...s.coil, h: 0, off: w.at }, su: w.su, broke: { n: w.n, at: w.at }, heardAt: now } : { ...s, su: w.su, heardAt: now };
    case 'cr': return s.coil?.i === w.i ? { ...s, coil: { ...s.coil, off: w.at }, crushed: w.at, heardAt: now } : s;
    case 'cx': return s.coil?.i === w.i ? { ...s, coil: { ...s.coil, off: w.at }, heardAt: now } : s;
    case 'mael': return { ...s, mael: { at: w.at, x: w.x, z: w.z }, heardAt: now };
    case 'fell': {
      if (w.d !== undefined && w.d !== s.day) return s;
      if (s.fell) return w.dm && !s.fell.dm ? { ...s, fell: { ...s.fell, dm: w.dm }, heardAt: now } : s;
      return { ...s, fell: { at: w.at, top: w.top, n: w.n, ...(w.dm ? { dm: w.dm } : {}) }, hp: 0, atk: null, coil: letGo(s.coil, w.at), heardAt: now };
    }
    case 'gone': return { ...s, gone: w.at, atk: null, coil: letGo(s.coil, w.at), heardAt: now };
    default: return s;
  }
}

export const SERPENT_NO_TEXT = Object.freeze({
  'the serpent is gone': 'The serpent is gone into the deep.',
  'the storm has closed its waters': 'A storm has closed over the serpent\'s waters. No ship can join the fight now.',
  'it is already slain': 'The serpent is already slain.',
  'too far from its waters': 'Sail closer to the serpent\'s waters.',
  'the waters are full': 'There are too many ships in the serpent\'s waters.',
  reload: 'Your game is out of date. Save, then reload (or update the app) to fight this serpent.',
});
const fallKey = (day, site) => `${day}|${serpentSiteKey(site.sx, site.sz)}`;

/**
 * @param {{now: () => number, say?: (text: string) => void, onFell?: (day: number, fell: any, site: {sx: number, sz: number}) => void,
 *   onReceipt?: (receipt: string) => void, site?: () => ({day: number, sx: number, sz: number}|null)}} deps
 */
export function createSerpentLink({ now, say = () => {}, onFell = () => {}, onReceipt = () => {}, site = () => null }) {
  /** @type {Readonly<SerpentState>} */
  let state = SERPENT_STATE_EMPTY;
  const falls = new Map();
  const receipts = new Map();
  const refused = new Set();
  return {
    word(w) {
      if (!w) return;
      if (w.k === 'no') { if (!refused.has(w.m)) { refused.add(w.m); say(SERPENT_NO_TEXT[w.m] ?? w.m); } return; }
      if (w.k === 'rcpt') { const c = readSerpentReceipt(w.r); if (c && !receipts.has(c.d)) { receipts.set(c.d, w.r); onReceipt(w.r); } return; }
      const mine = site();
      if (w.k === 'fell' && w.sx !== undefined) {
        const day = w.d ?? (mine && sameSerpentSite(mine, w) ? state.day ?? mine.day : null);
        if (Number.isSafeInteger(day) && !falls.has(fallKey(day, w))) { const f = { at: w.at, top: w.top, n: w.n }; falls.set(fallKey(day, w), f); onFell(day, f, { sx: w.sx, sz: w.sz }); }
      }
      if (w.k === 'st' && w.fell && Number.isSafeInteger(w.d) && !falls.has(fallKey(w.d, w))) falls.set(fallKey(w.d, w), { at: w.fell.at, top: w.fell.top, n: w.fell.n });
      if (!mine || !sameSerpentSite(mine, w)) return;
      state = foldSerpent(state, w, now());
    },
    state: () => state,
    fellAt: (day, at) => (at && Number.isFinite(at.sx) && Number.isFinite(at.sz) ? falls.get(fallKey(day, at))?.at ?? null : null),
    receipt: (day) => receipts.get(day) ?? null,
    leave() { state = SERPENT_STATE_EMPTY; refused.clear(); },
  };
}
