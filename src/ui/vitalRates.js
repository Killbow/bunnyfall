// @ts-check
// Net rate per real second of health, fatigue and magicka, for the HUD readouts.
// Exports: formatRate(perSecond), canMove(rate, cur, max), and createVitalRates(options) -> { update, reset }.
// update returns { rates: { health, fatigue, magicka }, roundsPerSecond, lastRoundAt, resting } or null. Fatigue is in
// displayed points. The rate is the expected per-round amount of each modelled effect plus the measured residual.
import { maxFatigue, FATIGUE_MULTIPLIER } from '../characters/statMods.js';
import { POISONS } from '../afflictions/poisons.js';
import { REGENERATION_FLAGS } from '../characters/specialAdvantages.js';
import { REGENERATE_AMOUNT, REGENERATE_PER_ROUNDS } from '../characters/passiveSpecials.js';

const VITALS = Object.freeze(['health', 'fatigue', 'magicka']);
// worldTick.js MAX_CATCHUP_ROUNDS, copied: importing worldTick from here loops back through the HUD modules.
const MAX_CATCHUP_ROUNDS = 2880;
/** A rate smaller than this is floating-point dust, not a rate. */
const RATE_EPSILON = 1e-6;

/** Per active poison minute: [vital, sign, lo, hiExclusive] (Random.Range), fatigue in displayed points. */
const POISON_ROUND = Object.freeze({
  [POISONS.Nux_Vomica]: [['health', -1, 2, 12]],
  [POISONS.Arsenic]: [['health', -1, 2, 3]],
  [POISONS.Moonseed]: [['health', -1, 1, 10]],
  [POISONS.Somnalius]: [['fatigue', -1, 10, 100]],
  [POISONS.Pyrrhic_Acid]: [['health', -1, 1, 30]],
  [POISONS.Magebane]: [['magicka', -1, 5, 15]],
  [POISONS.Indulcet]: [['fatigue', -1, 10, 100]],
  [POISONS.Quaesto_Vil]: [['fatigue', +1, 5, 10]],
  [POISONS.Aegrotat]: [['magicka', +1, 5, 10]],
});

const DEFAULTS = Object.freeze({
  /** Residual samples kept per vital (one per round that ran). */
  ringSize: 8,
  /** Samples needed before a residual counts. */
  minSamples: 3,
  /** Round-clock intervals kept, and the span (ms) they may cover. */
  clockIntervals: 16,
  clockSpanMs: 20000,
  /** An interval this many times faster or slower than the estimate is a change of time scale. */
  clockChangeRatio: 3,
  /** With no round for this many expected intervals, the estimate is capped by the gap. */
  gapIntervals: 2.5,
  /** With no round for this long, the round rate is unknown. */
  staleMs: 60000,
});

/** @param {unknown} v @returns {v is number} */
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** @param {unknown} v */
const num = (v) => (isNum(v) ? v : null);

/**
 * Text for a rate in points per real second, or '' when there is none. Two decimals below 0.1/s (never "+0.00/s"),
 * one decimal below 10/s, whole numbers from 10/s.
 * @param {number | null | undefined} perSecond
 */
export function formatRate(perSecond) {
  const v = Number(perSecond);
  if (perSecond === null || perSecond === undefined || !Number.isFinite(v) || Math.abs(v) < RATE_EPSILON) return '';
  const sign = v > 0 ? '+' : '-';
  const a = Math.abs(v);
  const hundredths = Math.max(0.01, Math.round(a * 100) / 100);
  let body;
  if (hundredths < 0.1) body = hundredths.toFixed(2);
  else {
    const tenths = Math.round(a * 10) / 10;
    body = tenths < 10 ? tenths.toFixed(1) : String(Math.round(a));
  }
  return `${sign}${body}/s`;
}

/**
 * A rate shows only when the vital can move that way.
 * @param {number | null | undefined} rate
 * @param {number | null | undefined} cur
 * @param {number | null | undefined} max
 */
export function canMove(rate, cur, max) {
  if (!isNum(rate) || !isNum(cur) || !isNum(max) || !(max > 0) || rate === 0) return false;
  return rate > 0 ? cur < max : cur > 0;
}

/** The three vitals as { cur, max }, fatigue in displayed points; null where the entity has no readable value. */
function readVitals(entity) {
  const magickaMax = (() => { try { return num(entity.maxMagicka); } catch { return null; } })();
  const rawFatigue = num(entity.fatigue);
  let fatigueMax = null;
  if (rawFatigue !== null && isNum(entity.stats?.strength) && isNum(entity.stats?.endurance)) {
    fatigueMax = Math.max(maxFatigue(entity), rawFatigue) / FATIGUE_MULTIPLIER;
  }
  return {
    health: { cur: num(entity.health), max: num(entity.maxHealth) },
    fatigue: { cur: rawFatigue === null ? null : rawFatigue / FATIGUE_MULTIPLIER, max: fatigueMax },
    magicka: { cur: num(entity.magicka), max: magickaMax },
  };
}

/** Variance of an integer drawn uniformly from lo..hi inclusive. */
const uniformVar = (lo, hi) => ((hi - lo + 1) ** 2 - 1) / 12;

/** Expected value and variance of spellcast.js rollMagnitude for a classic effect record, or null for another shape. */
function magnitudeOf(effect, casterLevel) {
  if (!effect || typeof effect !== 'object') return null;
  const lo = effect.magnitudeBaseLow, hi = effect.magnitudeBaseHigh;
  const lb = effect.magnitudeLevelBase, lh = effect.magnitudeLevelHigh;
  if (![lo, hi, lb, lh].every(isNum) || hi < lo || lh < lb) return null;
  const per = Math.max(1, isNum(effect.magnitudePerLevel) ? effect.magnitudePerLevel : 1);
  const mult = Math.max(0, Math.floor((isNum(casterLevel) ? casterLevel : 1) / per));
  return {
    mean: (lo + hi) / 2 + ((lb + lh) / 2) * mult,
    variance: uniformVar(lo, hi) + mult * mult * uniformVar(lb, lh),
  };
}

/** Whether an active entry runs its round at the next pass (effects.js tickActiveEffects). */
function actsNextRound(a) {
  if (a.ended) return false;
  if (a.heldItem) {
    const item = a.heldItem;
    return typeof item === 'object' && item.equipSlot !== null && item.equipSlot !== undefined
      && (num(item.currentCondition) ?? 1) > 0;
  }
  if (a.permanent) return false;
  return isNum(a.roundsRemaining) && a.roundsRemaining > 0;
}

/** An enemy's spell lands at its damageScale; the player's own spells land at 1. */
function casterScale(caster) {
  if (!caster || typeof caster !== 'object' || caster.isPlayer) return 1;
  const s = caster.damageScale;
  return isNum(s) && s > 0 ? s : 1;
}

let identitySeq = 0;
const identities = new WeakMap();
/** A stable small id per entry object, for the contributors' signature. */
function idOf(obj) {
  let id = identities.get(obj);
  if (id === undefined) { id = ++identitySeq; identities.set(obj, id); }
  return id;
}

/**
 * The expected per-round gain of each vital from the modelled entries, its variance, and the entries' signature.
 * A changed signature restarts that vital's residual.
 */
function predict(entity, list) {
  const out = {};
  for (const v of VITALS) out[v] = { mean: 0, variance: 0, sig: /** @type {string[]} */ ([]) };
  const add = (vital, mean, variance, tag) => {
    const o = out[vital];
    o.mean += mean;
    o.variance += variance;
    o.sig.push(tag);
  };
  for (const a of list) {
    if (!a || typeof a !== 'object') continue;
    const kind = a.kind;
    if (kind === 'poison') {
      if (a.ended || a.state !== 'active' || !(num(a.minutesRemaining) > 0)) continue;
      for (const [vital, sign, lo, hiExclusive] of POISON_ROUND[a.poison] ?? []) {
        add(vital, sign * (lo + hiExclusive - 1) / 2, uniformVar(lo, hiExclusive - 1), `p${idOf(a)}`);
      }
      continue;
    }
    let vital = null, sign = 0, scale = 1;
    if (kind === 'regenerate') { vital = 'health'; sign = +1; }
    else if (kind === 'continuousDamage') { vital = 'health'; sign = -1; scale = casterScale(a.caster); }
    else if (kind === 'continuousDamageSpellPoints') { vital = 'magicka'; sign = -1; }
    else if (kind === 'continuousDamageFatigue') { vital = 'fatigue'; sign = -1; }
    if (!vital || !actsNextRound(a)) continue;
    const m = magnitudeOf(a.effect, a.casterLevel);
    if (!m) { out[vital].sig.push(`?${idOf(a)}`); continue; }   // unknown amount: the residual measures it
    add(vital, sign * m.mean * scale, m.variance * scale * scale, `${kind[0]}${kind.length}:${idOf(a)}`);
  }
  // A career's general Regenerate Health heals REGENERATE_AMOUNT every REGENERATE_PER_ROUNDS-th round. The other
  // regeneration flags depend on where the player stands, so the residual measures them.
  if (entity.career && entity.career.regeneration === REGENERATION_FLAGS.general) {
    const p = 1 / REGENERATE_PER_ROUNDS;
    add('health', REGENERATE_AMOUNT * p, REGENERATE_AMOUNT * REGENERATE_AMOUNT * p * (1 - p), 'career');
  }
  /** @type {Record<string, { mean: number, variance: number, sig: string }>} */
  const res = {};
  for (const v of VITALS) res[v] = { ...out[v], sig: out[v].sig.join('|') };
  return res;
}

/** @param {number[]} xs */
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

/**
 * The smoothed per-round residual: the mean of the samples near the median, so a blow in one round is dropped.
 * It reads 0 while within three standard errors of the modelled rolls' own noise.
 * @param {number[]} samples
 * @param {number} variance
 * @param {number} minSamples
 */
export function residualOf(samples, variance, minSamples) {
  if (samples.length < minSamples) return 0;
  const m = median(samples);
  const mad = median(samples.map((x) => Math.abs(x - m)));
  const sigma = Math.sqrt(Math.max(0, variance));
  const tol = Math.max(4 * mad, 2 + 0.25 * Math.abs(m), 3 * sigma);
  const kept = samples.filter((x) => Math.abs(x - m) <= tol);
  if (kept.length < minSamples) return 0;
  const mean = kept.reduce((s, x) => s + x, 0) / kept.length;
  const noise = (3 * sigma) / Math.sqrt(kept.length);
  return Math.abs(mean) <= noise + 1e-9 ? 0 : mean;
}

/** The round clock: rounds per ms measured from how fast the game minute advances against real time. */
function createClock(opt) {
  /** @type {{ rounds: number, ms: number }[]} */
  let intervals = [];
  let pendingSlow = null;   // one slow interval not yet confirmed (a pause looks like that once, a slowdown twice)
  let last = null;
  const estimate = () => {
    let r = 0, ms = 0;
    for (const iv of intervals) { r += iv.rounds; ms += iv.ms; }
    return ms > 0 && r > 0 ? r / ms : null;
  };
  const trim = () => {
    while (intervals.length > opt.clockIntervals) intervals.shift();
    let span = intervals.reduce((s, iv) => s + iv.ms, 0);
    while (intervals.length > 1 && span > opt.clockSpanMs) span -= /** @type {any} */ (intervals.shift()).ms;
  };
  return {
    reset() { intervals = []; pendingSlow = null; last = null; },
    perMs() { return estimate(); },
    tick(t, rounds) {
      if (!(rounds > 0)) return;
      if (last && t > last.t) {
        const iv = { rounds, ms: t - last.t };
        const est = estimate();
        const r = iv.rounds / iv.ms;
        if (est === null) intervals.push(iv);
        else if (r > est * opt.clockChangeRatio) { intervals = [iv]; pendingSlow = null; }
        else if (r < est / opt.clockChangeRatio) {
          // The second slow interval is the new scale's own; the first straddled the change.
          if (pendingSlow) { intervals = [iv]; pendingSlow = null; }
          else pendingSlow = iv;
        } else { intervals.push(iv); pendingSlow = null; }
        trim();
      }
      if (!last || t >= last.t) last = { t };
    },
    /** The estimate, capped by the gap when the next round is long overdue; null while unknown or stale. */
    perSecondAt(now) {
      const est = estimate();
      if (est === null || !last) return null;
      const gap = now - last.t;
      if (gap > opt.staleMs) return null;
      let perMs = est;
      if (gap > opt.gapIntervals / est) {
        perMs = Math.min(est, pendingSlow ? (pendingSlow.rounds + 1) / (pendingSlow.ms + gap) : 1 / gap);
      }
      return perMs * 1000;
    },
    lastT() { return last ? last.t : null; },
  };
}

/**
 * @param {Partial<typeof DEFAULTS>} [options] positive numbers override the matching default
 */
export function createVitalRates(options = {}) {
  const opt = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) {
    const v = /** @type {any} */ (options)?.[k];
    if (isNum(v) && v > 0) /** @type {any} */ (opt)[k] = v;
  }
  const clock = createClock(opt);
  /** @type {any} */
  let s;

  function fresh(entity) {
    clock.reset();
    s = {
      entity,
      lastNow: null,
      minutes: null,
      rounds: new Map(),
      prevVitals: null,
      prevPred: null,
      rings: { health: [], fatigue: [], magicka: [] },
      sigs: { health: null, fatigue: null, magicka: null },
      resting: false,
      pushes: 0,
      resid: { health: null, fatigue: null, magicka: null },
    };
  }

  function reset() { s = undefined; clock.reset(); }

  /** Passes run since the last update, from the entries' countdowns: the largest drop of roundsRemaining. */
  function countdownPasses(list) {
    let passes = null;
    const next = new Map();
    for (const a of list) {
      if (!a || typeof a !== 'object' || a.heldItem || a.permanent || !isNum(a.roundsRemaining)) continue;
      next.set(a, a.roundsRemaining);
      if (!s.rounds.has(a)) continue;
      const drop = s.rounds.get(a) - a.roundsRemaining;
      if (drop >= 0) passes = Math.max(passes ?? 0, drop);
    }
    s.rounds = next;
    return passes;
  }

  function clearMeasurements() {
    clock.reset();
    for (const v of VITALS) s.rings[v] = [];
  }

  function step(entity, nowMs) {
    if (!entity || typeof entity !== 'object' || entity.isPlayer !== true) return null;
    if (!isNum(entity.health) || !isNum(entity.maxHealth)) return null;
    const rawList = entity.activeEffects;
    const list = rawList === undefined || rawList === null ? [] : Array.isArray(rawList) ? rawList : null;
    if (!list || !isNum(nowMs)) return null;
    const first = !s || s.entity !== entity;
    if (first) fresh(entity);

    const vitals = readVitals(entity);
    const resting = entity.isResting === true || entity.isLoitering === true;
    const minutes = num(entity.lastGameMinutes);
    const dtMs = s.lastNow === null ? 0 : Math.max(0, nowMs - s.lastNow);

    // Rounds run since the last update, and whether the clock jumped (a load, a rest, a raise of time). A clock that
    // stepped back or further than the game catches up in one go (MAX_CATCHUP_ROUNDS) is a load.
    let passes = 0;
    let jumped = false;
    const cd = countdownPasses(list);
    if (!first) {
      if (minutes !== null && s.minutes !== null) {
        const d = minutes - s.minutes;
        const perMs = clock.perMs();
        const limit = Math.max(3, (perMs !== null ? 4 * perMs * dtMs : 0.1 * dtMs) + 2);
        if (d < 0 || d > MAX_CATCHUP_ROUNDS || d > limit) jumped = true;
        else passes = d;
      } else if (minutes === null && s.minutes === null) {
        passes = cd ?? 0;
        if (passes > 50) { jumped = true; passes = 0; }
      } else {
        jumped = true;   // the clock field came or went: start afresh
      }
    }
    if (jumped || resting || s.resting) clearMeasurements();

    // A frame clipped at a full or empty bar measures the clip, not the sources, and is dropped.
    if (!jumped && !resting && !s.resting && passes > 0) {
      clock.tick(nowMs, passes);
      if (s.prevVitals && s.prevPred) {
        for (const v of VITALS) {
          const now = vitals[v], before = s.prevVitals[v];
          if (now.cur === null || before.cur === null || now.max === null) continue;
          if (now.cur >= now.max || now.cur <= 0) continue;
          const ring = s.rings[v];
          ring.push((now.cur - before.cur) / passes - s.prevPred[v].mean);
          while (ring.length > opt.ringSize) ring.shift();
          s.pushes++;
        }
      }
    }

    const pred = predict(entity, list);
    for (const v of VITALS) {
      if (s.sigs[v] !== null && s.sigs[v] !== pred[v].sig) s.rings[v] = [];
      s.sigs[v] = pred[v].sig;
    }

    const rps = resting ? null : clock.perSecondAt(nowMs);
    /** @type {Record<string, number | null>} */
    const rates = {};
    for (const v of VITALS) {
      if (rps === null || vitals[v].cur === null) { rates[v] = null; continue; }
      const ring = s.rings[v], variance = pred[v].variance;
      // residualOf is pure in the ring, the variance and minSamples: between pushes the last answer stands.
      let m = s.resid[v];
      if (!m || m.ring !== ring || m.pushes !== s.pushes || m.variance !== variance) {
        m = s.resid[v] = { ring, pushes: s.pushes, variance, value: residualOf(ring, variance, opt.minSamples) };
      }
      const r = (pred[v].mean + m.value) * rps;
      rates[v] = Math.abs(r) < RATE_EPSILON ? 0 : r;
    }

    s.prevVitals = vitals;
    s.prevPred = pred;
    s.minutes = minutes;
    s.resting = resting;
    s.lastNow = nowMs;

    return { rates, roundsPerSecond: rps, lastRoundAt: clock.lastT(), resting };
  }

  /**
   * @param {any} entity the player entity
   * @param {number} nowMs a monotonic real-time clock
   */
  function update(entity, nowMs) {
    try {
      return step(entity, nowMs);
    } catch {
      return null;   // a shape not foreseen: nothing rather than a wrong number
    }
  }

  return { update, reset };
}
