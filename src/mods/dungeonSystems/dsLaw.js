// Dungeon Systems: the pure rules (ported from ojgoat11's Dungeon Systems 1.0.1, vendor/dungeonsystems/*.cs).
// Every mechanism keeps its state in a plain record, so a record can be saved, sent to other players and restored.
// No DOM, no clock, no network: callers pass the seconds that passed and apply the results.

export const EPS = 0.0001;
export const MAX_SESSIONS = 512;
export const MAX_RECORDS = 4096;
export const MAX_ID = 120;

export const finite = (x) => typeof x === 'number' && Number.isFinite(x);
const moveTowards = (v, t, step) => (Math.abs(t - v) <= step ? t : v + Math.sign(t - v) * step);

export function validId(id, max = MAX_ID) {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= max;
}

// --- motion: one scalar channel (a door's travel, a platform's metres or degrees) -----------------------------------

/** A fresh motion state, or a check of a saved one against its configuration. Throws on a state out of range. */
export function motionState(cfg, saved = null) {
  const { start, end, hold = 0 } = cfg;
  const low = Math.min(start, end), high = Math.max(start, end);
  let s = saved;
  if (!s || !s.initialized) {
    const v = cfg.initiallyAtEnd ? end : start;
    s = { initialized: true, value: v, target: v, wait: 0, moveSpeed: 0, moving: false, stayOpen: !!cfg.initiallyAtEnd };
  }
  const bad = !finite(s.value) || !finite(s.target) || !finite(s.wait) || !finite(s.moveSpeed) || s.moveSpeed < 0 ||
    s.value < low - 0.001 || s.value > high + 0.001 || s.target < low - 0.001 || s.target > high + 0.001 ||
    (s.moveSpeed === 0 && Math.abs(s.target - start) > 0.001 && Math.abs(s.target - end) > 0.001) ||
    s.wait < 0 || s.wait > hold + 0.001;
  if (bad) throw new Error('Saved motion is outside its configured range.');
  return s;
}

export function motionConfig({ start = 0, end, speed, hold = 0, autoReturn = false, initiallyAtEnd = false, reverseOnBlockedOutbound = false }) {
  if (!finite(start) || !finite(end) || !finite(speed) || !finite(hold) || speed <= 0 || hold < 0 || start === end) {
    throw new Error('Motion needs finite distinct endpoints, positive speed and a non-negative hold time.');
  }
  return { start, end, speed, hold, autoReturn, initiallyAtEnd, reverseOnBlockedOutbound };
}

export function motionOpen(cfg, s) {
  s.moveSpeed = 0; s.stayOpen = false; s.target = cfg.end; s.wait = 0;
  s.moving = Math.abs(s.value - cfg.end) > EPS;
  if (!s.moving && cfg.autoReturn) s.wait = cfg.hold;
  return s;
}
export function motionOpenPermanently(cfg, s) { motionOpen(cfg, s); s.stayOpen = true; return s; }
export function motionMoveTo(cfg, s, target, speed) {
  const low = Math.min(cfg.start, cfg.end), high = Math.max(cfg.start, cfg.end);
  if (!finite(target) || target < low || target > high || !finite(speed) || speed <= 0) {
    throw new Error('Motion command needs an in-range target and positive finite speed.');
  }
  s.target = target; s.moveSpeed = speed; s.wait = 0; s.stayOpen = true; s.moving = Math.abs(s.value - target) > EPS;
  return s;
}
export function motionToggle(cfg, s) {
  s.moveSpeed = 0; s.stayOpen = false;
  if (Math.abs(s.target - cfg.end) < EPS) { s.target = cfg.start; s.moving = true; s.wait = 0; } else motionOpen(cfg, s);
  return s;
}
/** Holds where it is now (a platform's Stop). */
export function motionStop(cfg, s) { return motionMoveTo(cfg, s, s.value, s.moveSpeed > 0 ? s.moveSpeed : cfg.speed); }

/** Advances `seconds`. blocked: something stands in the way. Returns true when the value changed. */
export function motionStep(cfg, s, seconds, blocked = false) {
  if (!finite(seconds) || seconds < 0) throw new Error('Invalid motion delta time.');
  if (blocked && s.moveSpeed > 0) return false;
  if (!s.moving) {
    if (!cfg.autoReturn || s.stayOpen || Math.abs(s.value - cfg.end) > EPS) return false;
    s.wait = Math.max(0, s.wait - seconds);
    if (s.wait > 0) return false;
    s.target = cfg.start; s.moving = true;
  }
  // Closing on someone: open again (a door never shuts on a body).
  if (blocked && Math.abs(s.target - cfg.start) < EPS) { motionOpen(cfg, s); return false; }
  if (blocked && cfg.reverseOnBlockedOutbound && s.target === cfg.end) {
    s.target = cfg.start; s.moving = s.value !== cfg.start; s.wait = 0; return false;
  }
  // Opening while someone stands in the way carries on opening.
  const before = s.value;
  s.value = moveTowards(s.value, s.target, (s.moveSpeed > 0 ? s.moveSpeed : cfg.speed) * seconds);
  if (Math.abs(s.value - s.target) < EPS) {
    s.value = s.target; s.moving = false;
    if (cfg.autoReturn && Math.abs(s.value - cfg.end) < EPS) s.wait = cfg.hold;
  }
  return s.value !== before;
}
/** Where the value will be after `seconds`, without changing the state (for a platform's collision look-ahead). */
export function motionPeek(cfg, s, seconds) {
  if (!s.moving) return s.value;
  return moveTowards(s.value, s.target, (s.moveSpeed > 0 ? s.moveSpeed : cfg.speed) * seconds);
}

// --- delay: a saved one-shot countdown ------------------------------------------------------------------------------

export function delayState(duration, saved = null) {
  if (!finite(duration) || duration <= 0) throw new Error('A delay needs positive finite seconds.');
  const s = saved ?? { remaining: 0, running: false };
  if (!finite(s.remaining) || s.remaining < 0 || s.remaining > duration || (s.running ? s.remaining === 0 : s.remaining !== 0)) {
    throw new Error('Saved delay is outside its configured range.');
  }
  return s;
}
/** Repeated starts while armed keep the first deadline. */
export function delayStart(duration, s) { if (!s.running) { s.remaining = duration; s.running = true; } return s; }
export function delayCancel(s) { s.running = false; s.remaining = 0; return s; }
/** Returns true on the step that runs out. */
export function delayStep(s, seconds) {
  if (!finite(seconds) || seconds < 0) throw new Error('Invalid delay delta time.');
  if (!s.running) return false;
  s.remaining = Math.max(0, s.remaining - seconds);
  if (s.remaining > 0) return false;
  s.running = false;
  return true;
}

// --- breakable: hits left -------------------------------------------------------------------------------------------

export function breakableState(durability, saved = null) {
  if (!Number.isInteger(durability) || durability <= 0) throw new Error('A breakable needs positive durability.');
  const s = saved && saved.initialized ? saved : { initialized: true, remaining: durability };
  if (!Number.isInteger(s.remaining) || s.remaining < 0 || s.remaining > durability) {
    throw new Error('Saved breakable durability is outside its configured range.');
  }
  return s;
}
/** 'broken' on the blow that breaks it, 'hit' on one it stands, null when it is already gone. */
export function breakableDamage(s, amount = 1) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Breakable damage must be positive.');
  if (s.remaining === 0) return null;
  s.remaining = Math.max(0, s.remaining - amount);
  return s.remaining === 0 ? 'broken' : 'hit';
}
export const isBroken = (s) => s.remaining === 0;

// --- trigger: once, locks and conditions ----------------------------------------------------------------------------

/** What happens when a trigger is tried: 'fire', 'refused' or null (spent or switched off). */
export function triggerTry(rec, { once = false, lockedByDefault = false, enabled = true, condition = true } = {}) {
  if (!enabled || (once && rec.used)) return null;
  const locked = rec.lock ? rec.lock.locked : lockedByDefault;
  if (locked || !condition) return 'refused';
  return 'fire';
}
export const isLocked = (rec, lockedByDefault = false) => (rec.lock ? rec.lock.locked : lockedByDefault);

// --- combination: dials (multiswitch, statue puzzle) ----------------------------------------------------------------

const matches = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function combinationConfig({ dials, positions, solution, start = null }) {
  if (!Number.isInteger(dials) || dials < 1 || dials > 16) throw new Error('A combination needs 1-16 dials.');
  if (!Number.isInteger(positions) || positions < 2 || positions > 360 || !Array.isArray(solution) || solution.length !== dials ||
    (start && start.length !== dials)) throw new Error('A combination needs 2-360 positions and one solution entry per dial.');
  const initial = start ? [...start] : new Array(dials).fill(0);
  for (const p of [...solution, ...initial]) if (!Number.isInteger(p) || p < 0 || p >= positions) throw new Error('Combination entry is out of range.');
  if (matches(initial, solution)) throw new Error('A combination must not start solved.');
  return { dials, positions, solution: [...solution], start: initial };
}
export function combinationState(cfg, saved = null) {
  const s = saved ?? { positions: [...cfg.start], solved: false };
  if (!Array.isArray(s.positions) || s.positions.length !== cfg.dials || s.positions.some((p) => !Number.isInteger(p) || p < 0 || p >= cfg.positions) ||
    s.solved !== matches(s.positions, cfg.solution)) throw new Error('Saved combination is outside its configured range.');
  return s;
}
/** Advances one dial. Returns 'solved' on the turn that solves it, 'turned' otherwise, null once solved. */
export function combinationTurn(cfg, s, dial) {
  if (!Number.isInteger(dial) || dial < 0 || dial >= s.positions.length) throw new Error('No such dial.');
  if (s.solved) return null;
  s.positions[dial] = (s.positions[dial] + 1) % cfg.positions;
  if (matches(s.positions, cfg.solution)) { s.solved = true; return 'solved'; }
  return 'turned';
}

// --- charges: a fountain's drinks -----------------------------------------------------------------------------------

export function chargeState(charges, saved = null) {
  if (!Number.isInteger(charges) || charges <= 0) throw new Error('Charges must be positive.');
  const s = saved && saved.initialized ? saved : { initialized: true, remaining: charges };
  if (!Number.isInteger(s.remaining) || s.remaining < 0 || s.remaining > charges) throw new Error('Saved charges are outside their configured range.');
  return s;
}
/** A drink: 'dry', 'full' (none spent at full health) or 'drink' with the health to give. */
export function fountainDrink(s, heal, health, maxHealth) {
  if (s.remaining === 0) return { result: 'dry', heal: 0 };
  if (health >= maxHealth) return { result: 'full', heal: 0 };
  s.remaining--;
  return { result: 'drink', heal: Math.min(heal, maxHealth - health), dried: s.remaining === 0 };
}

// --- hazard and flow ------------------------------------------------------------------------------------------------

/** A hazard's clock: returns how many damage ticks fall in this step. Leaving it resets the clock. */
export function hazardStep(h, interval, exposed, seconds) {
  if (!finite(seconds) || seconds < 0) throw new Error('Invalid hazard delta time.');
  if (!exposed) { h.elapsed = 0; return 0; }
  h.elapsed = (h.elapsed ?? 0) + seconds;
  let ticks = 0;
  while (h.elapsed >= interval) { h.elapsed -= interval; ticks++; }
  return ticks;
}

// --- records --------------------------------------------------------------------------------------------------------

/** A session's records as saved: { id, records: { [mechanismId]: record } }. Throws on anything malformed. */
export function checkSessionData(data) {
  if (!data || !validId(data.id, 200) || !data.records || typeof data.records !== 'object') throw new Error('Invalid saved dungeon session.');
  const ids = Object.keys(data.records);
  if (ids.length > MAX_RECORDS || ids.some((k) => !validId(k))) throw new Error('Invalid saved dungeon record.');
  return data;
}
