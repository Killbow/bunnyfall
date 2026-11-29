import { getBool } from '../platform/settings.js';

export const HEALTH_LOSS_COLOR = Object.freeze([0, 0.22, 0]);
export const FATIGUE_LOSS_COLOR = Object.freeze([0.44, 0, 0]);
export const MAGICKA_LOSS_COLOR = Object.freeze([0, 0, 0.44]);
export const HEALTH_GAIN_COLOR = Object.freeze([0.60, 1, 0.60]);
export const FATIGUE_GAIN_COLOR = Object.freeze([1, 0.50, 0.50]);
export const MAGICKA_GAIN_COLOR = Object.freeze([0.70, 0.70, 1]);

export const VITAL_KEYS = Object.freeze(['health', 'fatigue', 'magicka']);

export const vitalsIndicatorsEnabled = () => getBool('GUI', 'EnableVitalsIndicators');
export const swapHealthAndFatigueColors = () => getBool('GUI', 'SwapHealthAndFatigueColors');

export function vitalsSkin(art, swapped = swapHealthAndFatigueColors()) {
  return swapped ? {
    health: { img: art.fatigue, loss: FATIGUE_LOSS_COLOR, gain: FATIGUE_GAIN_COLOR },
    fatigue: { img: art.health, loss: HEALTH_LOSS_COLOR, gain: HEALTH_GAIN_COLOR },
    magicka: { img: art.magicka, loss: MAGICKA_LOSS_COLOR, gain: MAGICKA_GAIN_COLOR },
  } : {
    health: { img: art.health, loss: HEALTH_LOSS_COLOR, gain: HEALTH_GAIN_COLOR },
    fatigue: { img: art.fatigue, loss: FATIGUE_LOSS_COLOR, gain: FATIGUE_GAIN_COLOR },
    magicka: { img: art.magicka, loss: MAGICKA_LOSS_COLOR, gain: MAGICKA_GAIN_COLOR },
  };
}

export const SMOOTH_TIMER_MAX = 0.4;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function createSmoother() {
  return { amount: 1, prev: 0, target: 0, timer: 0, cycleTimer: false };
}

export function beginSmoothChange(bar, target) {
  if (bar.cycleTimer === false) {
    bar.cycleTimer = true;
    bar.timer = -0.5;
  } else {
    bar.timer = -0.25;
  }
  bar.prev = bar.amount;
  bar.target = target;
}

export function cycleSmoother(bar, dt) {
  if (!bar.cycleTimer) return;
  bar.timer += dt;
  if (bar.timer >= 0) {
    const t = clamp01(bar.timer / SMOOTH_TIMER_MAX);
    bar.amount = clamp01(bar.prev + (bar.target - bar.prev) * t);
    if (bar.timer >= SMOOTH_TIMER_MAX) bar.cycleTimer = false;
  }
}

export function createVitalsDetector() {
  return {
    primed: false,
    prevMaxHealth: 0, prevMaxFatigue: 0, prevMaxMagicka: 0,
    prevHealth: 0, prevFatigue: 0, prevMagicka: 0,
  };
}

export function detectVitals(det, cur) {
  if (!det.primed
    || cur.maxHealth !== det.prevMaxHealth
    || cur.maxFatigue !== det.prevMaxFatigue
    || cur.maxMagicka !== det.prevMaxMagicka) {
    det.primed = true;
    det.prevMaxHealth = cur.maxHealth;
    det.prevMaxFatigue = cur.maxFatigue;
    det.prevMaxMagicka = cur.maxMagicka;
    det.prevHealth = cur.health;
    det.prevFatigue = cur.fatigue;
    det.prevMagicka = cur.magicka;
    return { reset: true, health: null, fatigue: null, magicka: null };
  }
  const delta = (prev, c, max) => {
    const lost = prev - c;
    return lost !== 0 ? { lost, lostPercent: lost / max } : null;
  };
  const r = {
    reset: false,
    health: delta(det.prevHealth, cur.health, cur.maxHealth),
    fatigue: delta(det.prevFatigue, cur.fatigue, cur.maxFatigue),
    magicka: delta(det.prevMagicka, cur.magicka, cur.maxMagicka),
  };
  det.prevHealth = cur.health;
  det.prevFatigue = cur.fatigue;
  det.prevMagicka = cur.magicka;
  return r;
}

export function createVitalsRig() {
  const trio = (make) => ({ health: make(), fatigue: make(), magicka: make() });
  return {
    main: trio(createSmoother),
    loss: trio(createSmoother),
    gain: trio(() => ({ amount: 1 })),
  };
}

const ratioOf = (cur, key) =>
  clamp01((cur[key] ?? 0) / (key === 'health' ? cur.maxHealth : key === 'fatigue' ? cur.maxFatigue : cur.maxMagicka));

export function synchronizeImmediately(rig, cur, indicators = vitalsIndicatorsEnabled()) {
  for (const k of VITAL_KEYS) {
    rig.main[k].amount = ratioOf(cur, k);
    if (indicators) {
      rig.gain[k].amount = rig.main[k].amount;
      rig.loss[k].amount = rig.main[k].amount;
    }
  }
}

export function applyVitalsChange(rig, key, change, cur) {
  rig.gain[key].amount = ratioOf(cur, key);
  if (change.lost !== 0) {
    if (change.lost > 0) rig.main[key].amount = clamp01(rig.main[key].amount - change.lostPercent);
    else rig.loss[key].amount = clamp01(rig.loss[key].amount + -1 * change.lostPercent);
    const target = rig.gain[key].amount;
    beginSmoothChange(rig.main[key], target);
    beginSmoothChange(rig.loss[key], target);
  }
}

export function updateAllVitals(rig, cur, dt) {
  for (const k of VITAL_KEYS) rig.gain[k].amount = ratioOf(cur, k);
  for (const k of VITAL_KEYS) cycleSmoother(rig.loss[k], dt);
  for (const k of VITAL_KEYS) cycleSmoother(rig.main[k], dt);
}

let _detector = createVitalsDetector();
let _rigs = { small: createVitalsRig(), large: createVitalsRig() };
let _lastLarge = null;
let _lastFrom = null;
let _lastHealthLost = 0;
let _lastHealthLostPercent = 0;
export const lastHealthLost = () => _lastHealthLost;
export const lastHealthLostPercent = () => _lastHealthLostPercent;

export function resetVitalsDetector() { _detector.primed = false; }

/**
 * @param {any} entity
 * @param {{ health: number, maxHealth: number } | null} [bar]
 * @returns {{ health: number, maxHealth: number, from: 'referee'|'save' }}
 */
export function hudHealth(entity, bar = null) {
  return bar ? { health: bar.health ?? 0, maxHealth: bar.maxHealth, from: 'referee' } : { health: entity?.health ?? 0, maxHealth: entity?.maxHealth, from: 'save' };
}

export function _resetHudVitals() {
  _detector = createVitalsDetector();
  _rigs = { small: createVitalsRig(), large: createVitalsRig() };
  _lastLarge = null;
  _lastFrom = null;
  _lastHealthLost = 0;
  _lastHealthLostPercent = 0;
}

export function updateHudVitals(isLarge, cur, dt, paused = false) {
  if (_lastLarge !== null && _lastLarge !== isLarge) _detector.primed = false;
  _lastLarge = isLarge;
  const from = cur.from ?? 'save';
  if (_lastFrom !== null && _lastFrom !== from) _detector.primed = false;
  _lastFrom = from;
  const indicators = vitalsIndicatorsEnabled();
  _lastHealthLost = 0;
  _lastHealthLostPercent = 0;
  if (!paused) {
    const ev = detectVitals(_detector, cur);
    _lastHealthLost = ev.health?.lost ?? 0;
    _lastHealthLostPercent = ev.health?.lostPercent ?? 0;
    if (ev.reset) {
      synchronizeImmediately(_rigs.small, cur, indicators);
      synchronizeImmediately(_rigs.large, cur, indicators);
    } else if (indicators) {
      for (const k of VITAL_KEYS) {
        const c = ev[k];
        if (c) { applyVitalsChange(_rigs.small, k, c, cur); applyVitalsChange(_rigs.large, k, c, cur); }
      }
    }
  }
  const rig = isLarge ? _rigs.large : _rigs.small;
  if (indicators) updateAllVitals(rig, cur, paused ? 0 : dt);
  else synchronizeImmediately(rig, cur, indicators);
  return rig;
}

export const mathfRound = (v) => {
  const f = Math.floor(v);
  const d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
};

export function drawVitalsBars(renderer, rig, skin, rects, indicators = vitalsIndicatorsEnabled()) {
  const filled = (rect, a) => {
    const h = mathfRound(rect.h * a);
    return { x: rect.x, y: rect.y + rect.h - h, w: rect.w, h };
  };
  if (indicators) {
    for (const k of VITAL_KEYS) {
      const a = rig.loss[k].amount;
      if (a > 0) renderer.drawScreenQuad(null, filled(rects[k], a), undefined, [...skin[k].loss, 1]);
    }
    for (const k of VITAL_KEYS) {
      const a = rig.gain[k].amount;
      if (a > 0) renderer.drawScreenQuad(null, filled(rects[k], a), undefined, [...skin[k].gain, 1]);
    }
  }
  for (const k of VITAL_KEYS) {
    const a = rig.main[k].amount;
    if (a > 0 && skin[k].img) {
      renderer.drawScreenQuad(skin[k].img.tex, filled(rects[k], a), { u0: 0, v0: 1 - a, u1: 1, v1: 1 });
    }
  }
}
