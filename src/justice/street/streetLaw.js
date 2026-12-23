// @ts-check
// Street crimes: mugging townsfolk, protection money from shopkeepers, and moon sugar. Pure rules, no DOM and no clock:
// callers pass levels, minutes and a random source. The numbers are first drafts; docs/notes/street-crimes.md explains them.

export const STREET = Object.freeze({
  mug: Object.freeze({ base: 35, perLevel: 3, min: 10, max: 90, giddyBonus: 25, sugarShare: 0.3 }),
  // Gold a victim carries, by how well off their work makes them: [low, high] plus `perLevel` for each of their levels.
  purse: Object.freeze({
    rich: Object.freeze({ low: 30, high: 90, perLevel: 2 }),
    trade: Object.freeze({ low: 15, high: 45, perLevel: 1 }),
    common: Object.freeze({ low: 5, high: 25, perLevel: 0 }),
  }),
  // A crime with no witness is still reported `alone` percent of the time; each witness adds `perWitness`.
  report: Object.freeze({ alone: 10, seen: 45, perWitness: 15, max: 95, dayWitnessM: 24, nightWitnessM: 10 }),
  racket: Object.freeze({
    base: 30, perLevel: 2, perQuality: 2, min: 10, max: 85,
    duesBase: 4, duesPerQuality: 2, daysHeld: 7, most: 6,
    informBase: 8, informPerExtra: 4, informFreeRackets: 2,
  }),
  // A street job that works pays about what a quest pays at the player's level: the classic quest gold roll,
  // `low`..`high` times (level / levelStep + 1, at most `most`). Only `perDay` jobs a day (UTC) pay that much; after
  // that each job pays its small amount (the purse, dues and prices below). `wealth` scales a victim's or buyer's pay.
  pay: Object.freeze({
    low: 150, high: 200, levelStep: 2, most: 10, perDay: 3,
    wealth: Object.freeze({ rich: 1.25, trade: 1, common: 0.75 }),
  }),
  sugar: Object.freeze({
    price: Object.freeze({ rich: Object.freeze([35, 60]), trade: Object.freeze([25, 45]), common: Object.freeze([15, 30]) }),
    peddleSeen: 25, peddlePerWitness: 15, giddyMinutes: 120, spikeCaught: 20, purseLift: Object.freeze([4, 15]), pocketFind: 0.1,
  }),
});

export const RICH_JOBS = Object.freeze(new Set(['noble', 'courtier', 'merchant', 'retainer']));
export const COMMON_JOBS = Object.freeze(new Set(['labourer', 'farmer', 'fisher', 'homemaker', 'beggar', 'helper', 'server']));
export const WATCH_JOBS = Object.freeze(new Set(['guard', 'patrol']));

/** @param {string|null|undefined} job @returns {'rich'|'trade'|'common'} */
export function wealthOf(job) {
  if (!job) return 'common';
  if (RICH_JOBS.has(job)) return 'rich';
  if (COMMON_JOBS.has(job)) return 'common';
  return 'trade';
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
/** @param {() => number} rng @param {number} lo @param {number} hi */
export const rollBetween = (rng, lo, hi) => lo + Math.floor(clamp(num(rng()), 0, 0.999999) * (hi - lo + 1));
/** A percent chance against one draw. @param {number} pct @param {() => number} rng */
export const rollPct = (pct, rng) => clamp(num(rng()), 0, 0.999999) * 100 < pct;

// Strength above 50 helps a threat, below 50 hurts it: half a point of chance for each point.
const strengthPart = (strength) => (num(strength, 50) - 50) / 2;

/**
 * Percent chance a threatened townsperson hands over their purse.
 * @param {{ level: number, targetLevel?: number|null, strength?: number, giddy?: boolean }} o
 */
export function muggingChance({ level, targetLevel = null, strength = 50, giddy = false }) {
  const m = STREET.mug;
  const gap = num(level, 1) - num(targetLevel ?? level, 1);
  return Math.round(clamp(m.base + m.perLevel * gap + strengthPart(strength) + (giddy ? m.giddyBonus : 0), m.min, m.max));
}

/** @param {string|null|undefined} job @param {number} level @param {() => number} rng */
export function purseOf(job, level, rng) {
  const p = STREET.purse[wealthOf(job)];
  return rollBetween(rng, p.low, p.high) + p.perLevel * Math.max(0, Math.floor(num(level, 1)));
}

/**
 * A quest's worth of gold at a level, as the classic quest gold roll (quest/item.js _createGold, no guild).
 * @param {number} level @param {() => number} rng @param {string|null} [job] scales by the payer's wealth when given
 */
export function questPay(level, rng, job = undefined) {
  const p = STREET.pay;
  const step = Math.min(p.most, Math.floor(Math.max(1, num(level, 1)) / p.levelStep) + 1);
  const gold = rollBetween(rng, p.low * step, p.high * step);
  return job === undefined ? gold : Math.round(gold * p.wealth[wealthOf(job)]);
}

/** @param {boolean} night */
export const witnessRadius = (night) => (night ? STREET.report.nightWitnessM : STREET.report.dayWitnessM);

/**
 * Percent chance the watch hears of a crime. A failed threat is always reported: the victim shouts.
 * @param {{ witnesses: number, failed?: boolean, seen?: number, alone?: number }} o
 */
export function reportChance({ witnesses, failed = false, seen = STREET.report.seen, alone = STREET.report.alone }) {
  if (failed) return 100;
  const w = Math.max(0, Math.floor(num(witnesses)));
  return w > 0 ? Math.min(STREET.report.max, seen + STREET.report.perWitness * (w - 1)) : alone;
}

/**
 * Settles one mugging: whether it worked, what it took, and whether the watch was called.
 * @param {{ level: number, targetLevel?: number|null, strength?: number, giddy?: boolean, job?: string|null, witnesses?: number, rng?: () => number }} o
 */
export function settleMugging({ level, targetLevel = null, strength = 50, giddy = false, job = null, witnesses = 0, rng = Math.random }) {
  const chance = muggingChance({ level, targetLevel, strength, giddy });
  const success = rollPct(chance, rng);
  const gold = success ? purseOf(job, targetLevel ?? level, rng) : 0;
  const sugar = success && num(rng()) < STREET.mug.sugarShare ? 1 : 0;
  const reported = rollPct(reportChance({ witnesses, failed: !success }), rng);
  return { chance, success, gold, sugar, reported };
}

/** Percent chance a shopkeeper agrees to pay. @param {{ level: number, quality: number, strength?: number }} o */
export function racketChance({ level, quality, strength = 50 }) {
  const r = STREET.racket;
  return Math.round(clamp(r.base + r.perLevel * num(level, 1) - r.perQuality * num(quality, 10) + strengthPart(strength), r.min, r.max));
}

/** Gold owed for one day. @param {number} quality */
export const duesPerDay = (quality) => STREET.racket.duesBase + STREET.racket.duesPerQuality * clamp(Math.floor(num(quality, 1)), 1, 20);

/** Percent chance a paying shop has told the watch by the time you collect. @param {number} rackets held */
export function informChance(rackets) {
  const r = STREET.racket;
  return r.informBase + r.informPerExtra * Math.max(0, Math.floor(num(rackets)) - r.informFreeRackets);
}

/** @param {string|null|undefined} job @param {() => number} rng */
export function sugarPrice(job, rng) {
  const [lo, hi] = STREET.sugar.price[wealthOf(job)];
  return rollBetween(rng, lo, hi);
}

/** @param {number} witnesses */
export const peddleReportChance = (witnesses) => (witnesses > 0
  ? Math.min(STREET.report.max, STREET.sugar.peddleSeen + STREET.sugar.peddlePerWitness * (Math.floor(witnesses) - 1))
  : 0);

// Save shape: { v: 1, rackets: [[key, name, quality, sugar, since, last], ...], spiked: [[key, day], ...], big: [utcDay, n] }.
const KEY_RE = /^\d{1,10}:\d{1,10}$/;
const NAME_MAX = 60;

/**
 * @typedef {{ key: string, name: string, quality: number, sugar: boolean, since: number, last: number }} Racket
 * @param {any} [record]
 */
export function createStreetBook(record = null) {
  /** @type {Map<string, Racket>} */
  const rackets = new Map();
  /** @type {Map<string, number>} */
  const spiked = new Map();
  const ok = record && typeof record === 'object' && record.v === 1;
  if (ok && Array.isArray(record.rackets)) {
    for (const e of record.rackets.slice(0, STREET.racket.most)) {
      const [key, name, quality, sugar, since, last] = Array.isArray(e) ? e : [];
      if (typeof key !== 'string' || !KEY_RE.test(key) || !Number.isSafeInteger(since) || !Number.isSafeInteger(last)) continue;
      rackets.set(key, { key, name: typeof name === 'string' ? name.slice(0, NAME_MAX) : '', quality: clamp(Math.floor(num(quality, 1)), 1, 20), sugar: !!sugar, since, last });
    }
  }
  if (ok && Array.isArray(record.spiked)) {
    for (const e of record.spiked.slice(-20)) {
      const [key, day] = Array.isArray(e) ? e : [];
      if (typeof key === 'string' && KEY_RE.test(key) && Number.isSafeInteger(day)) spiked.set(key, day);
    }
  }
  // Quest-sized paydays used on one UTC day.
  let bigDay = -1;
  let bigUsed = 0;
  if (ok && Array.isArray(record.big)) {
    const [bd, bn] = record.big;
    if (Number.isSafeInteger(bd) && Number.isSafeInteger(bn)) { bigDay = bd; bigUsed = clamp(bn, 0, STREET.pay.perDay); }
  }
  return {
    /** Quest-sized paydays left today. @param {number} utcDay */
    bigLeft: (utcDay) => (utcDay === bigDay ? Math.max(0, STREET.pay.perDay - bigUsed) : STREET.pay.perDay),
    /** Uses one quest-sized payday; false when today's are spent. @param {number} utcDay */
    takeBig(utcDay) {
      if (utcDay !== bigDay) { bigDay = utcDay; bigUsed = 0; }
      if (bigUsed >= STREET.pay.perDay) return false;
      bigUsed += 1;
      return true;
    },
    /** @param {string} key */
    racket: (key) => rackets.get(key) ?? null,
    rackets: () => [...rackets.values()],
    get count() { return rackets.size; },
    full: () => rackets.size >= STREET.racket.most,
    /** @param {{ key: string, name: string, quality: number, sugar: boolean }} shop @param {number} day */
    start(shop, day) {
      if (!KEY_RE.test(shop.key) || rackets.has(shop.key) || rackets.size >= STREET.racket.most) return null;
      const r = { key: shop.key, name: String(shop.name ?? '').slice(0, NAME_MAX), quality: clamp(Math.floor(num(shop.quality, 1)), 1, 20), sugar: !!shop.sugar, since: day, last: day };
      rackets.set(shop.key, r);
      return r;
    },
    /** Days of dues waiting, at most a week's worth. @param {string} key @param {number} day */
    owedDays(key, day) {
      const r = rackets.get(key);
      return r ? clamp(day - r.last, 0, STREET.racket.daysHeld) : 0;
    },
    /** Takes what is owed and starts the count again. @param {string} key @param {number} day */
    collect(key, day) {
      const r = rackets.get(key);
      if (!r) return null;
      const days = clamp(day - r.last, 0, STREET.racket.daysHeld);
      if (days < 1) return { days: 0, gold: 0, sugar: 0 };
      r.last = day;
      return { days, gold: days * duesPerDay(r.quality), sugar: r.sugar ? 1 : 0 };
    },
    /** @param {string} key */
    end: (key) => rackets.delete(key),
    /** @param {string} key @param {number} day */
    spikedToday: (key, day) => spiked.get(key) === day,
    /** @param {string} key @param {number} day */
    spike(key, day) {
      if (!KEY_RE.test(key)) return false;
      spiked.delete(key);
      spiked.set(key, day);
      while (spiked.size > 20) spiked.delete(spiked.keys().next().value);
      return true;
    },
    snapshot() {
      return {
        v: 1,
        rackets: [...rackets.values()].map((r) => [r.key, r.name, r.quality, r.sugar ? 1 : 0, r.since, r.last]),
        spiked: [...spiked.entries()],
        big: [bigDay, bigUsed],
      };
    },
  };
}

/**
 * Who is giddy on moon sugar, and until when (game minutes). Not saved: it wears off.
 */
export function createGiddy() {
  /** @type {Map<any, number>} */
  const until = new Map();
  return {
    /** @param {any} key @param {number} now */
    set(key, now) { if (key != null) until.set(key, now + STREET.sugar.giddyMinutes); },
    /** @param {any} key @param {number} now */
    is(key, now) {
      const t = key == null ? undefined : until.get(key);
      if (t === undefined) return false;
      if (t > now) return true;
      until.delete(key);
      return false;
    },
    clear() { until.clear(); },
  };
}
