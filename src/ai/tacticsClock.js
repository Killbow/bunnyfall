// @ts-check
// The clock advances only by the dt the hosts tick it with, so it follows the enemies' own step, not the wall
// clock. Each frame's step is capped (FOE_MAX_FRAME_DT), so below 20 frames a second it runs behind wall time;
// `tacticsRate` measures by how much (foe seconds a wall second over the last second), so a wind-up sent to a peer
// can be given in wall time and drawn there at that peer's own rate (ai/puppetBlows.js, `wl`).
let _t = 0;
let _override = null;
const RATE_WINDOW_MS = 1000;
const RATE_MIN_SPAN_MS = 250;
const RATE_MIN = 0.02;
const defaultWall = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
let _wall = defaultWall;
/** @type {number[]} wall ms and foe seconds, in pairs */
let _samples = [];
export function tickTactics(dt) {
  if (dt > 0 && Number.isFinite(dt)) _t += dt;
  // A held frame (dt 0) is sampled too: a held clock runs at no rate.
  const w = _wall();
  _samples.push(w, _t);
  while (_samples.length > 4 && w - _samples[2] >= RATE_WINDOW_MS) _samples.splice(0, 2);
}
export const tacticsNow = () => (_override ? _override() : _t);
export function setTacticsClock(fn) { _override = typeof fn === 'function' ? fn : null; }
/** Foe seconds a wall second, from 1 (the clock keeps wall time) down to RATE_MIN; 1 until a span is measured. */
export function tacticsRate() {
  if (_override || _samples.length < 4) return 1;
  const n = _samples.length, span = _samples[n - 2] - _samples[0];
  if (!(span >= RATE_MIN_SPAN_MS)) return 1;
  const r = ((_samples[n - 1] - _samples[1]) * 1000) / span;
  return Math.min(1, Math.max(RATE_MIN, r));
}
/** Tests: the wall clock the rate is measured against (null restores performance.now). */
export function setTacticsWall(fn) { _wall = typeof fn === 'function' ? fn : defaultWall; _samples = []; }
export function _resetTacticsClock() { _t = 0; _samples = []; }
