// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA IN THE MINE'S STATE (docs/superpowers/specs/2026-12-03-cavern-boss-
// design.md). A cavern mine's state carries her fight as `boss` (src/net/mine/mineWidowLaw.js); the relay's words
// move it through stepMine (src/net/mine/mineBrain.js): `den` (a player stands in the den: she wakes), `widow` (the
// relay's beat, with who is in the den and whether anyone is in the mine) and `bp` (a finished mining act on one of her
// parts). Her dice come from the mine and the beat's time, so a replayed beat replays the same fight. A collapse seals
// the mine and its turnover brings her back whole and asleep; a kill is paid once (`paid`) and holds until the reset.
import { contentOn } from '../../mods/contentOff.js';
import { gateHash } from '../gateLaw.js';
import { newWidow, widowDen, widowMine, widowStep } from './mineWidowLaw.js';
import { mineLayout } from './mineLayout.js';

export const MINE_WIDOW_PRESENT_MAX = 16;
const BY_MAX = 64;
// a den word counts within the den's floor radius and this much past it (a player against her wall)
const DEN_SLACK_M = 1;

/**
 * Her fight for a fresh mine state: a cavern's sleeping Vaskarra while `cavernBoss` is on, none otherwise.
 * @param {any} layout @param {boolean} [on]
 * @returns {import('./mineWidowLaw.js').WidowState|undefined}
 */
export function mineWidowFor(layout, on = contentOn('cavernBoss')) {
  if (!on || layout?.gen !== 'cavern') return undefined;
  const den = widowDen(layout);
  return den ? newWidow(den) : undefined;
}

/**
 * The boss a state keeps at its tick: hers while `cavernBoss` is on (a state from before her gets one), none when it is
 * off - the switch stops her in mines already open, not only in fresh ones.
 * @param {any} st @param {any} layout @param {boolean} [on]
 */
export function mineWidowKept(st, layout, on = contentOn('cavernBoss')) {
  if (!on) return undefined;
  return st?.boss ?? mineWidowFor(layout, on);
}

const _dens = new Map();
/** The den of state `st`'s plan (one plan at a time is kept). */
function denOf(/** @type {any} */ st) {
  const key = `${st.mine}:${st.reset}`;
  if (!_dens.has(key)) { _dens.clear(); _dens.set(key, widowDen(mineLayout(st.mine, st.reset))); }
  return _dens.get(key);
}

/** Whether she is up and fighting (not asleep, not dead): the den is hers, no strays or waves come into it. */
export const mineWidowAwake = (/** @type {any} */ st) => !!st?.boss && st.boss.ph !== 'sleep' && st.boss.ph !== 'dead';

/** The den's [section, chamber] in state `st`'s plan. */
export function mineDenAt(/** @type {any} */ st) {
  const d = mineLayout(st.mine, st.reset).den;
  return d ? [d.s, d.c] : null;
}

/** Her dice for the beat at `ms`: seeded by the mine and the time, the same on a replay. */
function rollAt(/** @type {any} */ st, /** @type {number} */ ms) {
  let s = (gateHash(st.mine | 0, st.reset | 0, Math.floor(ms / 4294967296) | 0, ms % 4294967296 | 0) >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// a name keys her records (`pm`, `rc`): never one an object would take for its prototype
const name = (/** @type {any} */ v) => (typeof v === 'string' && v.length > 0 && v.length <= BY_MAX && v !== '__proto__' ? v : null);
/** @returns {Array<{ by: string, x: number, z: number }>} */
const spots = (/** @type {any} */ list) => (Array.isArray(list) ? list : []).slice(0, MINE_WIDOW_PRESENT_MAX)
  .filter((p) => name(p?.by) && Number.isFinite(p.x) && Number.isFinite(p.z)).map((p) => ({ by: p.by, x: p.x, z: p.z }));
const names = (/** @type {any} */ list) => [...new Set((Array.isArray(list) ? list : []).slice(0, MINE_WIDOW_PRESENT_MAX).filter(name))];

/**
 * Her words in stepMine: `den`, `widow` or `bp` (see the head). A kill also returns `paid`, everyone who broke a part or
 * stood in the den at the kill, each once.
 * @param {import('./mineBrain.js').MineState} state
 * @param {any} op
 * @param {(e: string) => any} none
 * @param {boolean} [on] the `cavernBoss` switch: off, every word of hers is refused
 * @returns {{ state: import('./mineBrain.js').MineState, events: string[], error?: string, paid?: string[] }}
 */
export function widowOp(state, op, none, on = contentOn('cavernBoss')) {
  const w = state.boss, den = w && on ? denOf(state) : null;
  if (!w || !den) return none('no-boss');
  if (state.sealedUntil > 0) return none('sealed');
  const ms = op.ms;
  if (!Number.isSafeInteger(ms) || ms < 0) return none('bad');
  if (op.op === 'widow') {
    const r = widowStep(w, { nowMs: ms, den, present: spots(op.present), anyone: op.anyone === true, roll: rollAt(state, ms) });
    return { state: { ...state, boss: r.w }, events: r.events };
  }
  if (w.ph === 'dead') return none('dead');
  const by = name(op.by);
  if (!by) return none('bad');
  if (op.op === 'den') {
    if (!Number.isFinite(op.x) || !Number.isFinite(op.z)) return none('bad');
    const dx = op.x - den.c[0], dz = op.z - den.c[2], far = den.r + DEN_SLACK_M;
    if (dx * dx + dz * dz > far * far) return none('away');
    if (w.ph !== 'sleep') return { state, events: [] };
    const r = widowStep(w, { nowMs: ms, den, present: [{ by, x: op.x, z: op.z }], anyone: true, roll: rollAt(state, ms) });
    return { state: { ...state, boss: r.w }, events: r.events };
  }
  if (!Number.isSafeInteger(op.p) || !Number.isSafeInteger(op.n)) return none('bad');
  const r = widowMine(w, { nowMs: ms, part: op.p, pts: op.n, by, present: names(op.present) });
  if (r.error) return none(r.error);
  const out = { state: { ...state, boss: r.w }, events: r.events };
  return r.w.ph === 'dead' ? { ...out, paid: [...r.w.paid] } : out;
}
