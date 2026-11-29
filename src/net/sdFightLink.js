// @ts-check
import { SD_BLOW_BY_ID, SD_BLOWS, SD_BODY, SD_REM, SD_REM_START, SD_ECHO_SPOTS, SD_PHASE_AT, SD_STUN_MS, keepInArena, sdProfileOf } from './sdRemnant.js';
import { STATE_SEND_MS } from './gateBrain.js';

/**
 * @typedef {{ x: number, z: number, yw: number, mv: {x: number, z: number, tx: number, tz: number, v: number, at: number}|null, atk: any }} SdBody
 * @typedef {SdBody & { h: number, m: number, up: number, dn: number }} SdEcho
 * @typedef {{ fi: number, s: number, ph: number, h: number, m: number, op: number, ou: number, rem: SdBody,
 *   ec: SdEcho[]|null, clk: any, pu: number, pa: number, ends: number, ended: number,
 *   cx: {i: number, m: number, c: number[][]}|null, su: number, stunAt: number, rk: number, n: number,
 *   fell: {at: number, top: string[], n: number, dm?: any}|null, lost: number, heardAt: number, mk?: string[]|null }} SdFightState
 */
const STILL = Object.freeze({ x: SD_REM_START[0], z: SD_REM_START[1], yw: Math.PI, mv: null, atk: null });
export const sdHourOver = (s, now) => !!s && s.ends > 0 && now >= s.ends;
/** @type {Readonly<SdFightState>} */
export const SD_FIGHT_EMPTY = Object.freeze({
  fi: 0, s: 0, ph: 1, h: 0, m: 0, op: 0, ou: 0, rem: STILL, ec: null, clk: null, pu: 0, pa: 0, ends: 0, ended: 0,
  cx: null, su: 0, stunAt: 0, rk: 0, n: 0, fell: null, lost: 0, heardAt: 0, mk: null,
});

export const SD_IN_RETRY_MS = 2000;
export const SD_FIGHT_HEARD_MS = 3 * STATE_SEND_MS;

export const SD_HEARTS_KEY = 'hearts';
export const SD_FIGHT_TEXT = Object.freeze({
  no: Object.freeze({
    'the Hour has closed': 'The Hour has closed.',
    'the fight is over': 'The Last Moment is over.',
    'the arena is full': 'The arena is full.',
    'an older Hour': 'Your game is older than this Hour. Leave it, then reload or update the app to fight.',
  }),
  dragonBreak: (ms) => `The Dragon Break! Fell Gold and Silver within ${Math.round(ms / 1000)} seconds of each other.`,
  lastMoment: 'The Last Moment! The Remnant returns.',
  echoFell: (name, e) => `${name} fells the ${e === 0 ? 'Gold' : 'Silver'} Echo.`,
  echoRose: (e) => `The ${e === 0 ? 'Gold' : 'Silver'} Echo rises again!`,
  stunned: 'The Reset breaks! Strike now!',
  heartBroken: (who, left) => (left > 0 ? `${who || 'A fighter'} breaks a Heart. ${left} ${left === 1 ? 'remains' : 'remain'}.` : `${who || 'A fighter'} breaks the last Heart!`),
  lost: 'The Hour turns back. The Remnant waits.',
});
const FOR_GOOD = Object.freeze(['the Hour has closed', 'an older Hour']);
export const SD_OWED_MAX = 32;
const wholeArena = (atk) => !!atk && SD_BLOW_BY_ID[atk.a]?.shape === 'all';

/**
 * @param {SdBody|null|undefined} B
 * @param {number} now
 * @returns {[number, number]}
 */
export function sdBodyAt(B, now, out = null) {
  const o = out ?? [0, 0];
  if (!B) { o[0] = STILL.x; o[1] = STILL.z; return o; }
  const m = B.mv;
  if (!m || !(m.v > 0)) { o[0] = B.x; o[1] = B.z; return o; }
  // Math.sqrt, not Math.hypot: this runs every frame and the hypot builtin boxes its numbers.
  const lx = m.tx - m.x, lz = m.tz - m.z, len = Math.sqrt(lx * lx + lz * lz);
  if (len < 1e-6) { o[0] = m.tx; o[1] = m.tz; return o; }
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  return keepInArena(m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along, SD_REM.keep, o);
}
export const sdEndAgain = (atk, s) => !!atk && atk.a === SD_BLOWS.end.id && s?.ended > 0 && atk.at > s.ended;
export function sdBlowDone(atk, now) {
  const A = atk ? SD_BLOW_BY_ID[atk.a] : null;
  return !A || now >= atk.at + A.active + A.recover;
}
export function sdHeartsOf(s, now) {
  const a = s?.rem?.atk;
  return s?.cx && a && a.a === SD_BLOWS.reset.id && a.i === s.cx.i && now < a.at ? s.cx : null;
}
const stopped = (B, at) => { const [x, z] = sdBodyAt(B, at); return { ...B, x, z, mv: null, atk: null }; };
const bodyOf = (B) => ({ x: B.x, z: B.z, yw: B.yw, mv: B.mv ?? null, atk: B.atk ?? null });
const walked = (B, w) => {
  const mv = w.v > 0 ? { x: w.x, z: w.z, tx: w.tx, tz: w.tz, v: w.v, at: w.at } : null;
  const turn = mv && Math.hypot(w.tx - w.x, w.tz - w.z) > 1e-6;
  return { ...B, x: w.x, z: w.z, mv, atk: null, yw: turn ? Math.atan2(w.tx - w.x, w.tz - w.z) : B.yw };
};
const struck = (B, w) => ({ ...B, x: w.x, z: w.z, yw: w.yw, mv: null, atk: atkOf(w) });
const atkOf = (w) => ({ b: w.b, i: w.i, a: w.a, at: w.at, x: w.x, z: w.z, yw: w.yw, tg: w.tg, ...(w.sw != null ? { sw: w.sw } : {}), ...(w.n != null ? { n: w.n } : {}), ...(w.sh != null ? { sh: w.sh } : {}) });
const echoAt = (e) => ({ x: SD_ECHO_SPOTS[e][0], z: SD_ECHO_SPOTS[e][1], yw: Math.PI, mv: null, atk: null });

/**
 * @param {Readonly<SdFightState>} s
 * @param {any} w
 * @param {number} now
 * @returns {Readonly<SdFightState>}
 */
export function foldSdFight(s, w, now) {
  if (!w) return s;
  if (w.k === 'st') {
    const same = s.fi === w.fi;
    return {
      fi: w.fi, s: w.s, ph: w.ph, h: w.h, m: w.m, op: w.op, ou: w.ou, rem: bodyOf(w.rem),
      ec: w.ec ? w.ec.map((E) => ({ ...bodyOf(E), h: E.h, m: E.m, up: E.up, dn: E.dn })) : null,
      clk: w.clk ?? null, pu: w.pu, pa: w.pa, ends: w.ends, ended: w.ended,
      cx: w.cx ? { i: w.cx.i, m: w.cx.m, c: w.cx.c.map((q) => [q[0], q[1], q[2]]) } : null,
      su: w.su, stunAt: same && s.su === w.su ? s.stunAt : w.su ? now : 0, rk: w.rk, n: w.n, fell: w.fell ?? null, lost: w.lost, heardAt: now,
      mk: w.mk ?? null,
    };
  }
  if (!s.fi) return s;
  switch (w.k) {
    case 'mv': {
      if (w.b === SD_BODY.remnant) return { ...s, rem: walked(s.rem, w), heardAt: now };
      const k = w.b - SD_BODY.gold;
      return s.ec?.[k] ? { ...s, ec: s.ec.map((E, j) => (j === k ? { ...E, ...walked(E, w) } : E)), heardAt: now } : s;
    }
    case 'atk': {
      if (w.b === SD_BODY.hour) {
        if (w.a !== SD_BLOWS.end.id || s.ended) return { ...s, clk: atkOf(w), heardAt: now };
        const at = w.at - SD_BLOWS.end.windup;
        return { ...s, clk: atkOf(w), ended: w.at, rem: stopped(s.rem, at), ec: s.ec ? s.ec.map((E) => ({ ...E, ...stopped(E, at) })) : null, cx: null, su: 0, heardAt: now };
      }
      if (w.b === SD_BODY.remnant) return { ...s, rem: struck(s.rem, w), heardAt: now };
      const k = w.b - SD_BODY.gold;
      return s.ec?.[k] ? { ...s, ec: s.ec.map((E, j) => (j === k ? { ...E, ...struck(E, w) } : E)), heardAt: now } : s;
    }
    case 'hp': return { ...s, h: w.h, m: w.m, heardAt: now };
    case 'ph':
      if (w.n === 2) return { ...s, ph: 2, rem: stopped(s.rem, w.at), heardAt: now };
      return { ...s, ph: 3, ec: null, ou: w.up, rem: { x: 0, z: 0, yw: Math.PI, mv: null, atk: null }, h: Math.min(s.h, SD_PHASE_AT[1] * s.m), rk: w.up + sdProfileOf(s).resetFirstMs, heardAt: now };
    case 'ec': {
      const ec = w.e.map((t, k) => {
        const had = s.ec?.[k] ?? null;
        let B = !had || w.r === k ? echoAt(k) : had;
        if (had && w.d === k) B = stopped(B, w.at);
        return { ...bodyOf(B), h: t[0], m: t[1], up: t[2], dn: t[3] };
      });
      return { ...s, ph: Math.max(2, s.ph), ec, heardAt: now };
    }
    case 'cx': return { ...s, cx: { i: w.i, m: w.m, c: w.c.map((q) => [q[0], q[1], w.m]) }, heardAt: now };
    case 'cxh': return s.cx && s.cx.i === w.i ? { ...s, cx: { ...s.cx, c: s.cx.c.map((q, k) => [q[0], q[1], Number.isFinite(w.h[k]) ? w.h[k] : q[2]]) }, heardAt: now } : s;
    case 'cxb': return s.cx && s.cx.i === w.i && s.cx.c[w.c] ? { ...s, cx: { ...s.cx, c: s.cx.c.map((q, k) => (k === w.c ? [q[0], q[1], 0] : q)) }, heardAt: now } : s;
    case 'stun': return { ...s, su: w.until, stunAt: w.at, rem: stopped(s.rem, w.at), cx: null, rk: w.until + sdProfileOf(s).resetMs, heardAt: now };
    case 'fell':
      if (s.fell) return w.dm && !s.fell.dm ? { ...s, fell: { ...s.fell, dm: w.dm }, heardAt: now } : { ...s, heardAt: now };
      return { ...s, fell: { at: w.at, top: w.top, n: w.n, ...(w.dm ? { dm: w.dm } : {}) }, rem: stopped(s.rem, w.at), h: 0, clk: null, cx: null, heardAt: now };
    case 'lost': return { ...s, lost: w.at, heardAt: now };
    default: return s;
  }
}

/**
 * @param {{ now: () => number, say?: (text: string, key?: string) => void, onRefused?: (why: string) => void }} deps
 */
export function createSdFightLink({ now, say = () => {}, onRefused = () => {} }) {
  /** @type {Readonly<SdFightState>} */
  let state = SD_FIGHT_EMPTY;
  let inAt = -Infinity, mine = 0;
  /** @type {{fi: number, lost: number, m: string}|null} */
  let refused = null;
  /**
   * @type {Array<{b: number, atk: any}>}
   */
  let owed = [];
  function owe(was, w) {
    if (state.fi !== was.fi) owed = [];
    if (state.fi > 0 && mine === state.fi) {
      const c = state.clk, r = state.rem.atk;
      if (wholeArena(c) && !owed.some((o) => o.atk.i === c.i)) owed.push({ b: SD_BODY.hour, atk: c });
      if (wholeArena(r) && !owed.some((o) => o.atk.i === r.i)) owed.push({ b: SD_BODY.remnant, atk: r });
      if (owed.length > SD_OWED_MAX) owed.shift();
    }
    if (!owed.length) return;
    const cut = Math.min(state.fell ? state.fell.at : Infinity, state.lost || Infinity);
    const stun = state.su > 0 && state.su !== was.su ? (w.k === 'stun' ? w.at : state.su - SD_STUN_MS) : Infinity;
    const end = state.ended > 0 && !was.ended ? state.ended - SD_BLOWS.end.windup : Infinity;
    const off = Math.min(stun, end);
    if (cut < Infinity || off < Infinity) owed = owed.filter((o) => o.atk.at <= cut && (o.atk.a !== SD_BLOWS.reset.id || o.atk.at <= off));
  }
  return {
    word(w) {
      if (!w) return;
      if (w.k === 'no') {
        refused = { fi: state.fi, lost: state.lost, m: w.m };
        say(SD_FIGHT_TEXT.no[w.m] ?? w.m);
        onRefused(w.m);
        return;
      }
      const was = state;
      state = foldSdFight(state, w, now());
      if (w.k === 'st' && w.me === 1) { mine = state.fi; refused = null; }
      owe(was, w);
      if (w.k === 'ph' && was.fi) say(w.n === 2 ? SD_FIGHT_TEXT.dragonBreak(sdProfileOf(state).pairMs) : SD_FIGHT_TEXT.lastMoment);
      else if (w.k === 'ec' && was.fi) { if (w.d != null && w.n) say(SD_FIGHT_TEXT.echoFell(w.n, w.d)); else if (w.r != null) say(SD_FIGHT_TEXT.echoRose(w.r)); }
      else if (w.k === 'stun' && was.fi) say(SD_FIGHT_TEXT.stunned);
      else if (w.k === 'cxb' && was.fi && was.cx?.i === w.i && (was.cx.c[w.c]?.[2] ?? 0) > 0) say(SD_FIGHT_TEXT.heartBroken(w.n, state.cx ? state.cx.c.filter((q) => q[2] > 0).length : 0), SD_HEARTS_KEY);
      else if (w.k === 'lost' && was.fi && !was.lost) say(SD_FIGHT_TEXT.lost);
    },
    state: () => state,
    now: () => now(),
    joined: () => state.fi > 0 && mine === state.fi && !state.lost && !state.fell && !sdHourOver(state, now()),
    counted: () => state.fi > 0 && mine === state.fi,
    inDue(t) {
      const silent = state.fi > 0 && t - state.heardAt >= SD_FIGHT_HEARD_MS;
      if (refused && (FOR_GOOD.includes(refused.m) || (refused.fi === state.fi && refused.lost === state.lost && !silent))) return false;
      if (state.fi > 0 && !state.lost && (state.fell || ((state.ended || mine === state.fi) && !silent))) return false;
      return t - inAt >= SD_IN_RETRY_MS;
    },
    sentIn(t) { inAt = t; },
    owed: () => owed,
    paid(i) { owed = owed.filter((o) => o.atk.i !== i); },
    leave() { state = SD_FIGHT_EMPTY; inAt = -Infinity; mine = 0; refused = null; owed = []; },
  };
}
