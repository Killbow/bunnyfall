// Wind as its own state in game minutes. Enhanced lane only: the classic sky reads nothing here.
// The day has a calm. A weather change is a front: the wind rises over the lead, holds, and decays over the tail.
// Gusts follow the wind strength, not the weather.

export const VIOLENCE = Object.freeze({
  sunny: 0.10, cloudy: 0.25, overcast: 0.30, fog: 0.08, rain: 0.55, snow: 0.45, thunder: 1.0,
  sandstorm: 0.95,
});

export const FRONT_LEAD_MIN = 180;
export const CROSS_LEAD_MIN = 6;
export const FRONT_HOLD_MIN = 60;
export const FRONT_TAIL_MIN = 120;
export const CALM_BLEND_MIN = 180;

export const WIND_ROW_CALM = 0.0046;
export const WIND_ROW_SPAN = 0.0262;

export const CALM_MIN = 0.06;
export const CALM_SPAN = 0.50;
export const DRIFT_MEAN = 0.85;
export const DRIFT_SWING = 0.15;

export const FAIR_STRENGTH = (CALM_MIN + CALM_SPAN / 2) * DRIFT_MEAN;
export const WIND_ROW_FAIR = WIND_ROW_CALM + FAIR_STRENGTH * WIND_ROW_SPAN;

export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    return mulberryDraw(a);
  };
}
function mulberryDraw(a) {
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const seededFirst = (seed) => mulberryDraw(((seed >>> 0) + 0x6D2B79F5) >>> 0);

export function frontFactor(sinceArrival, lead = FRONT_LEAD_MIN) {
  if (sinceArrival < -lead) return 0;
  if (sinceArrival < 0) {
    const u = (sinceArrival + lead) / lead;
    return u * u * (3 - 2 * u);
  }
  if (sinceArrival < FRONT_HOLD_MIN) return 1;
  const v = (sinceArrival - FRONT_HOLD_MIN) / FRONT_TAIL_MIN;
  if (v >= 1) return 0;
  const w = 1 - v;
  return w * w * (3 - 2 * w);
}

export function gustEnvelope(strength, tsec) {
  const s = Math.max(0, Math.min(1, strength));
  const slow = 0.20 * Math.sin(tsec * (0.20 + 0.25 * s));
  const mid = 0.14 * Math.sin(tsec * (0.70 + 0.9 * s) + 1.7);
  const sharp = (0.06 + 0.22 * s) * Math.max(0, Math.sin(tsec * (1.6 + 2.4 * s) + 0.4)) ** (1 + 2 * s);
  return 0.72 + slow + mid + sharp;
}

export function createWindModel({ seed = 7 } = {}) {
  let day = null;
  let calm = 0.2;
  let prevCalm = 0.2;
  let heading = 0.35;
  let last = null;
  let front = null;
  let nowMin = 0;
  let jumpPending = false;
  let arrivePending = false;
  let approach = 0;

  const rollDay = (d) => {
    const r = seededRng(seed * 1000003 + d);
    prevCalm = day === null ? CALM_MIN + r() * CALM_SPAN : calm;
    day = d;
    calm = CALM_MIN + r() * CALM_SPAN;
    heading = r() * Math.PI * 2;
  };

  return {
    tick(nowMinutes, weather, violenceWord = weather, approachNow = 0) {
      nowMin = nowMinutes;
      approach = Math.max(0, Math.min(1, approachNow || 0));
      const d = Math.floor(nowMinutes / 1440);
      if (d !== day) rollDay(d);
      if (weather !== last) {
        if (jumpPending) {
          // A jump (a load, a travel landing, a respawn roll, a day rolled out of sight) builds no front.
          front = null;
        } else if (last !== null) {
          const r = seededRng(seed * 7919 + Math.floor(nowMinutes));
          // Front strength uses the violence word, the table word before the ground law turned it:
          // a storm that falls as snow is still a blizzard.
          const violence = VIOLENCE[violenceWord] ?? VIOLENCE[weather] ?? 0.2;
          const lead = arrivePending ? CROSS_LEAD_MIN : FRONT_LEAD_MIN;
          front = {
            at: nowMinutes + lead,
            lead,
            strength: violence * (0.6 + r() * 0.8),
            turn: (r() - 0.5) * Math.PI * 0.8,
          };
        }
        last = weather;
      }
      jumpPending = false;
      arrivePending = false;
      if (front && nowMinutes - front.at > FRONT_HOLD_MIN + FRONT_TAIL_MIN) front = null;
    },

    arrive() { arrivePending = true; },

    leadMinutes() { return front?.lead ?? FRONT_LEAD_MIN; },

    jump() {
      front = null;
      jumpPending = true;
    },

    strength() {
      const drift = DRIFT_MEAN + DRIFT_SWING * Math.sin(nowMin / 1440 * Math.PI * 4 + calm * 9);
      // The day calm blends in from yesterday over CALM_BLEND_MIN, so the day boundary is no switch.
      const into = nowMin - Math.floor(nowMin / 1440) * 1440;
      const u = Math.min(1, into / CALM_BLEND_MIN);
      const c = prevCalm + (calm - prevCalm) * u * u * (3 - 2 * u);
      const f = front ? frontFactor(nowMin - front.at, front.lead) * front.strength : 0;
      // The approach is a floor under the front, not a second front: the wind that rose
      // ahead of a storm is the same wind.
      return Math.min(1, c * drift + Math.max(f, approach));
    },

    frontProgress() {
      return front ? frontFactor(nowMin - front.at, front.lead) : 0;
    },

    arrival() {
      return front && nowMin < front.at ? frontFactor(nowMin - front.at, front.lead) : 1;
    },

    inLead() {
      return !!front && nowMin < front.at;
    },

    heading() {
      const f = front ? frontFactor(nowMin - front.at, front.lead) : 0;
      return heading + (front ? front.turn * f : 0);
    },

    vector() {
      const m = WIND_ROW_CALM + this.strength() * WIND_ROW_SPAN;
      const h = this.heading();
      return [Math.cos(h) * m, Math.sin(h) * m];
    },

    gust(tsec) {
      return gustEnvelope(this.strength(), tsec);
    },

    state() { return { day, calm, prevCalm, heading, front: front ? { ...front } : null, last, jumpPending, arrivePending }; },
  };
}
