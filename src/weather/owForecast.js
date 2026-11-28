// @ts-check
// Overworld forecast: weatherAt and forecastAt asked for places and minutes ahead, through the same ground rule as
// the live sky, so the words match what the traveler will meet. Pure; the host is overworldForecastHost.js.
import { t, intlLocale } from '../ui/textManager.js';

export const FORECAST_WORDS = Object.freeze({
  get fog() { return t('forecast.word.fog', 'Fog'); },
  get rain() { return t('forecast.word.rain', 'Rain'); },
  get thunder() { return t('forecast.word.thunder', 'Thunderstorm'); },
  get snow() { return t('forecast.word.snow', 'Snow'); },
  get sandstorm() { return t('forecast.word.sandstorm', 'Sandstorm'); },
});
const FORECAST_TURNS = Object.freeze({
  get fog() { return t('forecast.turn.fog', 'fog'); },
  get rain() { return t('forecast.turn.rain', 'rain'); },
  get thunder() { return t('forecast.turn.thunder', 'thunderstorm'); },
  get snow() { return t('forecast.turn.snow', 'snow'); },
  get sandstorm() { return t('forecast.turn.sandstorm', 'sandstorm'); },
});
export const FORECAST_NOTABLE = Object.freeze(new Set(['fog', 'rain', 'thunder', 'snow', 'sandstorm']));
export const ROUTE_STEP_M = 400;
export const ROUTE_AHEAD_M = 40000;
export const ROUTE_SAMPLES_MAX = 101;
export const HERE_HOURS = 6;
export const HERE_STEP_MIN = 15;
export const PACE_TAU_S = 3;
export const PACE_MIN_MPS = 0.5;
export const PACE_JUMP_MPS = 20000;
export const PACE_GAP_S = 1;
// A weather clock step this many game minutes past what the pace predicts is a jump, such as a shared minute heard
// again or a rest.
export const PACE_CLOCK_STEP_MIN = 2;

const say = (w) => FORECAST_WORDS[w] ?? w;
const notable = (w) => FORECAST_NOTABLE.has(w);

export function etaWords(min) {
  if (!(min > 0)) return t('forecast.eta.now', 'now');
  if (min < 57.5) return t('forecast.eta.min', 'in {n} min', { n: Math.max(5, Math.round(min / 5) * 5) });
  return t('forecast.eta.hours', 'in about {n} h', { n: Math.round(min / 60) });
}
export const kmWords = (m) => {
  const tenths = m < 9950, n = tenths ? Math.round(m / 100) / 10 : Math.round(m / 1000);
  return t('forecast.km', '{n} km', { n: new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: tenths ? 1 : 0, maximumFractionDigits: tenths ? 1 : 0 }).format(n) });
};

export function samplesAlong(points, step = ROUTE_STEP_M, ahead = ROUTE_AHEAD_M, max = ROUTE_SAMPLES_MAX, whole = true) {
  const out = [];
  if (!points || points.length < 2) return out;
  let walked = 0, next = step;
  for (let i = 1; i < points.length && out.length < max; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az);
    while (next <= walked + len && next <= ahead && out.length < max) {
      const t = len > 0 ? (next - walked) / len : 1;
      out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, d: next, end: false });
      next += step;
    }
    walked += len;
    if (walked > ahead) return out;
  }
  const [ex, ez] = points[points.length - 1];
  if (walked <= ahead && out.length < max) out.push({ x: ex, z: ez, d: walked, end: !!whole });
  return out;
}

export function wayMinuteAt(points, mpm) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return (d) => {
    let m = 0;
    for (let i = 0; i < cum.length - 1 && d > cum[i]; i++) m += (Math.min(d, cum[i + 1]) - cum[i]) * (mpm[i] ?? 0);
    if (d > cum[cum.length - 1]) m += (d - cum[cum.length - 1]) * (mpm[mpm.length - 1] ?? 0);
    return m;
  };
}

/** @returns {{ kind: 'ahead'|'clearing'|'steady', word: string, d: number, min: number, all: boolean }} */
export function routeForecast(samples, { nowWord, now, minuteAt, wordAt }) {
  let last = null;
  for (const s of samples) {
    const at = minuteAt(s.d);
    const w = s.w ?? wordAt(s.x, s.z, at);
    last = { s, w, at };
    if (w !== nowWord && (notable(w) || notable(nowWord))) return { kind: notable(w) ? 'ahead' : 'clearing', word: notable(w) ? w : nowWord, d: s.d, min: at - now, all: false };
  }
  return { kind: 'steady', word: nowWord, d: last?.s.d ?? 0, min: 0, all: !!last?.s.end };
}

export function routeLine(f, dest = null) {
  const word = say(f.word), km = kmWords(f.d);
  if (f.kind === 'ahead') return t('forecast.route.ahead', '{word} ahead, {km}, {eta}', { word, km, eta: etaWords(f.min) });
  if (f.kind === 'clearing') return t('forecast.route.clears', '{word} clears {km} ahead', { word, km });
  if (notable(f.word)) {
    if (!f.all) return t('forecast.route.forNext', '{word} for the next {km}', { word, km });
    return dest ? t('forecast.route.allTo', '{word} all the way to {dest}', { word, dest }) : t('forecast.route.all', '{word} all the way', { word });
  }
  if (!f.all) return t('forecast.route.fairAhead', 'Fair weather ahead');
  return dest ? t('forecast.route.fairAllTo', 'Fair weather all the way to {dest}', { dest }) : t('forecast.route.fairAll', 'Fair weather all the way');
}

export function hereLine(fc, hours = HERE_HOURS) {
  if (!fc?.now) return '';
  const nowWord = fc.now.word;
  if (notable(nowWord)) {
    const clear = fc.steps.find((s) => s.word !== nowWord), word = say(nowWord);
    if (!clear) return t('forecast.here.forNext', '{word} for the next {hours} h', { word, hours });
    const eta = etaWords(clear.at - fc.at);
    return notable(clear.word) ? t('forecast.here.turns', '{word}, then {next} {eta}', { word, next: FORECAST_TURNS[clear.word], eta }) : t('forecast.here.clearing', '{word}, clearing {eta}', { word, eta });
  }
  const comes = fc.steps.find((s) => notable(s.word));
  return comes ? t('forecast.here.comes', '{word} {eta}', { word: say(comes.word), eta: etaWords(comes.at - fc.at) }) : t('forecast.here.fair', 'Fair for the next {hours} h', { hours });
}

export function paceMeter(tau = PACE_TAU_S) {
  let last = null, v = 0, r = 0, warm = 0;
  return {
    step(t, x, z, minute) {
      if (last && t > last.t) {
        const dt = t - last.t;
        const sp = Math.hypot(x - last.x, z - last.z) / dt;
        const clockJump = minute < last.m || (warm > 0 && minute - last.m > PACE_CLOCK_STEP_MIN + 4 * r * dt);
        if (sp > PACE_JUMP_MPS || clockJump || dt > PACE_GAP_S) { v = 0; r = 0; warm = 0; }
        else {
          const k = warm > 0 ? 1 - Math.exp(-dt / tau) : 1;
          v += (sp - v) * k;
          r += ((minute - last.m) / dt - r) * k;
          warm += dt;
        }
      }
      last = { t, x, z, m: minute };
    },
    get v() { return v; },
    get r() { return r; },
    minutesFor(d) { return warm >= tau / 2 && v >= PACE_MIN_MPS ? (d / v) * r : null; },
    reset() { last = null; v = 0; r = 0; warm = 0; },
  };
}
