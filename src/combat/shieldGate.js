// @ts-check
// The Spell Shield gate: when a character's last Spell Shield breaks, the rest of that blow is lost, up to twice the
// Shield's starting points. The gate then rests for two magic rounds on the game clock, and a Spell Shield breaking
// meanwhile passes its overflow on.
import { ROUND_SECONDS } from './abilities/buffDuration.js';

export const SHIELD_GATE_ROUNDS = 2;
export const SHIELD_GATE_KEY = 'shieldGate';
// The gate voids at most this many times the broken Shield's starting points; the rest of the blow passes on.
export const SHIELD_GATE_VOID_MOST = 2;

/** What still passes on after the gate takes a blow at a Shield that started with `points`. */
export const shieldGateLeft = (overflow, points) => Math.max(0, overflow - SHIELD_GATE_VOID_MOST * Math.max(0, Number(points) || 0));

const realMs = () => globalThis.performance?.now?.() ?? Date.now();
// One magic round is one game minute; without the world clock, rounds pass every ROUND_SECONDS of real time.
let _minutes = () => realMs() / 1000 / ROUND_SECONDS;
let _readyAt = new WeakMap();
let _icon = new WeakMap();

/** @param {(() => number) | null} fn the game clock in minutes, or null for the real-time stand-in */
export function setShieldGateClock(fn) { _minutes = typeof fn === 'function' ? fn : () => realMs() / 1000 / ROUND_SECONDS; }

/** Game rounds until the gate is ready again (0 when ready). A clock that went back, as on a load, frees it. */
export function shieldGateRoundsLeft(entity, now = _minutes()) {
  const at = entity && typeof entity === 'object' ? _readyAt.get(entity) : undefined;
  if (at == null || !Number.isFinite(now)) return 0;
  const left = at - now;
  return left > 0 && left <= SHIELD_GATE_ROUNDS ? left : 0;
}

export const shieldGateReady = (entity, now = _minutes()) => shieldGateRoundsLeft(entity, now) === 0;

/** Takes the blow at a broken last Spell Shield when the gate is ready, and starts its rest. */
export function shieldGateTakes(entity, overflow, icon = null) {
  if (!(overflow > 0) || !entity || typeof entity !== 'object' || !shieldGateReady(entity)) return false;
  _readyAt.set(entity, _minutes() + SHIELD_GATE_ROUNDS);
  _icon.set(entity, Number.isInteger(icon) && icon >= 0 ? icon : null);
  return true;
}

/** The Shield bar's outline: a spell stack is shown and its last break would end the blow. */
export const shieldGateOutlined = (entity, view) => view?.tier === 'spell' && view.remaining > 0 && shieldGateReady(entity);

/** The status chip while the gate rests, in the broken Shield's icon: seconds left at the classic round length. */
export function shieldGateChips(entity, name = 'Shield Gate') {
  const left = shieldGateRoundsLeft(entity);
  if (!(left > 0)) return [];
  const text = `${Math.max(1, Math.ceil(left * ROUND_SECONDS))}s`;
  return [{ key: SHIELD_GATE_KEY, name, text, state: 'recovering', icon: _icon.get(entity) ?? null }];
}

export function _resetShieldGateForTests({ minutes = null } = {}) {
  _readyAt = new WeakMap();
  _icon = new WeakMap();
  setShieldGateClock(minutes);
}
