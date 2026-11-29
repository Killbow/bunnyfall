// @ts-check
// The clock advances only by the dt the hosts tick it with, so it follows the enemies' own step, not the wall
// clock.
let _t = 0;
let _override = null;
export function tickTactics(dt) { if (dt > 0 && Number.isFinite(dt)) _t += dt; }
export const tacticsNow = () => (_override ? _override() : _t);
export function setTacticsClock(fn) { _override = typeof fn === 'function' ? fn : null; }
