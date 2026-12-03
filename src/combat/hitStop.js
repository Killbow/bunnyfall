// @ts-check
// HIT-STOP (FEEL1): the beat a landed blow holds the fight. combat/combatFeel.js opens it; the foes' one frame cap
// (characters/enemyMotor.js foeFrameDt, which also ticks the tactics clock) and the player's weapon machine
// (combat/playerWeapon.js) run at HIT_STOP_RATE while it lasts. No imports, so the motor and the weapon can read it.
export const HIT_STOP_RATE = 0.06;
let _until = -Infinity;

const nowS = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

/** Hold the fight for `seconds` from now; a longer hold already running is kept. @param {number} seconds */
export function holdHitStop(seconds, now = nowS()) {
  if (seconds > 0 && Number.isFinite(seconds)) _until = Math.max(_until, now + seconds);
}

/** The factor the held clocks run at: HIT_STOP_RATE inside a hold, else 1. */
export const hitStopScale = (now = nowS()) => (now < _until ? HIT_STOP_RATE : 1);

export function clearHitStop() { _until = -Infinity; }
