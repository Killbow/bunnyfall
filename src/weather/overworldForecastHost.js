// Streaming-host half of the overworld forecast (owForecast.js): reads the world weather map at the sky minute
// and caches the forecast line, the way-ahead pass, and place cards.
import { weatherAt, forecastAt } from './weatherMap.js';
import { weatherMapOn, precipLawOn } from './weatherSim.js';
import { fieldFromNative } from './weatherField.js';
import { wayStillToWalk } from '../travel/travelRoute.js';
import { samplesAlong, routeForecast, routeLine, hereLine, paceMeter, wayMinuteAt, FORECAST_NOTABLE, HERE_HOURS, HERE_STEP_MIN } from './owForecast.js';
import { textRevision } from '../ui/textManager.js';

export const FORECAST_EVERY_MS = 2000;
export const FORECAST_SLICE = 4;
export const FORECAST_CARDS_MAX = 64;

export function wayAhead(me, trip, route, seg, paceOf, sea = false) {
  const w = wayStillToWalk(me, route, seg, trip?.natives);
  if (!w) return null;
  const points = [w.points[0]], paces = [];
  let whole = true;
  for (let i = 0; i < w.of.length; i++) {
    const p = paceOf(w.of[i]);
    if (!p || !!p.sea !== !!sea) { whole = false; break; }
    points.push(w.points[i + 1]); paces.push(p);
  }
  return { points, paces, whole, dest: trip.plan?.summary?.name ?? null };
}

function changeAt(x, z, from, to, word, read) {
  let lo = from, hi = to;
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (read(x, z, m) === word) lo = m; else hi = m; }
  return hi;
}

/**
 * @param {{ climateAt: (px: number, py: number) => number, ground: any, minuteNow: () => number, here: () => ({ x: number, z: number }),
 * alt?: () => (number|null), tvTrip: any, tvTripLive: () => boolean, travel: () => any, shared?: () => boolean,
 * rateNow?: () => number, held?: () => boolean }} host
 */
export function createOverworldForecast(host) {
  const { climateAt, ground, minuteNow, here, tvTrip, tvTripLive, travel } = host;
  const route = () => travel()?.route ?? null, seg = () => travel()?.state?.autopilot?.seg ?? 0;
  const paceOf = (of) => travel()?.wayPace?.(of) ?? null, paceNow = () => travel()?.paceNow ?? null;
  const alt = host.alt ?? (() => null);
  const shared = host.shared ?? (() => false), rateNow = host.rateNow ?? (() => 1), held = host.held ?? (() => false);
  const pace = paceMeter();
  const cards = new Map();
  let kept = { at: -Infinity, line: '', plan: null, route: false };
  let pass = null;
  // Words are read at the whole minute the sky is sampled at; the pace uses the unfloored clock.
  const wordAt = (x, z, minute, a = null) => weatherAt(x, z, Math.floor(minute), climateAt, { ground, alt: a }).word;
  const hereAt = (n, minute, a = null) => {
    const [x, z] = fieldFromNative(n.x, n.z), m = Math.floor(minute);
    const fc = forecastAt(x, z, m, climateAt, { hours: HERE_HOURS, step: HERE_STEP_MIN, ground, alt: a });
    const k = fc.steps.findIndex((s) => s.word !== fc.now.word);
    if (k >= 0) fc.steps[k] = { ...fc.steps[k], at: changeAt(x, z, k ? fc.steps[k - 1].at : m, fc.steps[k].at, k ? fc.steps[k - 1].word : fc.now.word, (px, pz, mm) => wordAt(px, pz, mm, a)) };
    return hereLine(fc);
  };
  // Any new input to hereAt must join this key, or the cached line goes stale.
  let hereKept = { key: '', line: '' };
  const hereNow = (n, minute, a) => {
    const key = `${n.x},${n.z},${a},${Math.floor(minute)},${textRevision()},${precipLawOn()}`;
    if (key !== hereKept.key) hereKept = { key, line: hereAt(n, minute, a) };
    return hereKept.line;
  };
  const off = () => { pace.reset(); pass = null; kept = { at: -Infinity, line: '', plan: null, route: false }; return ''; };
  function begin(n, minute, fx, fz) {
    const now = paceNow();
    if (!tvTripLive() || !now) return null;
    const w = wayAhead(n, tvTrip, route(), seg(), paceOf, now.sea);
    const mpmNow = pace.minutesFor(1);
    if (!w || w.points.length < 2 || mpmNow == null) return null;
    // Each stretch scales the measured minutes per meter by its force and, online, by its clock rate.
    const pNow = now.fwd * (shared() ? rateNow() : 1);
    const mpm = w.paces.map((p) => mpmNow * pNow / (p.fwd * (shared() ? p.rate : 1)));
    const points = w.points.map(([x, z]) => fieldFromNative(x, z));
    const samples = samplesAlong(points, undefined, undefined, undefined, w.whole);
    if (!samples.length) return null;
    const along = wayMinuteAt(points, mpm);
    return { plan: tvTrip.plan, samples, now: minute, minuteAt: (d) => minute + along(d), nowWord: wordAt(fx, fz, minute, alt()), i: 0, met: false, dest: w.dest };
  }
  return {
    line(nowMs) {
      if (!weatherMapOn() || held()) return off();
      const n = here(), minute = minuteNow();
      const [fx, fz] = fieldFromNative(n.x, n.z);
      const driving = !!paceNow();
      if (driving) pace.step(nowMs / 1000, fx, fz, minute);
      else { pace.reset(); pass = null; }
      const plan = tvTripLive() ? tvTrip.plan : null;
      if (pass && pass.plan !== plan) pass = null;
      if (!pass && (nowMs - kept.at >= FORECAST_EVERY_MS || kept.plan !== plan || (!driving && kept.route))) {
        const changed = kept.plan !== plan;
        pass = driving ? begin(n, minute, fx, fz) : null;
        if (!pass || changed) kept = { at: nowMs, line: hereNow(n, minute, alt()), plan, route: false };
        if (!pass) return kept.line;
      }
      if (pass) {
        const news = (w) => w !== pass.nowWord && (FORECAST_NOTABLE.has(w) || FORECAST_NOTABLE.has(pass.nowWord));
        for (let k = 0; k < FORECAST_SLICE && pass.i < pass.samples.length && !pass.met; k++, pass.i++) {
          const s = pass.samples[pass.i];
          s.w = wordAt(s.x, s.z, pass.minuteAt(s.d));
          pass.met = news(s.w);
        }
        if (pass.met || pass.i >= pass.samples.length) {
          const f = routeForecast(pass.samples.slice(0, pass.i), { nowWord: pass.nowWord, now: pass.now, minuteAt: pass.minuteAt, wordAt });
          kept = { at: nowMs, line: routeLine(f, pass.dest), plan: pass.plan, route: true };
          pass = null;
        }
      }
      return kept.line;
    },
    cardsKept: () => cards.size,
    placeLine(n) {
      if (!weatherMapOn() || held()) return '';
      const minute = Math.floor(minuteNow());
      const key = `${Math.round(n.x)},${Math.round(n.z)}`;
      const c = cards.get(key);
      if (c && c.minute === minute) return c.line;
      const line = hereAt(n, minute);
      if (cards.size >= FORECAST_CARDS_MAX) cards.delete(cards.keys().next().value);
      cards.set(key, { minute, line });
      return line;
    },
  };
}
