// @ts-check
// Keep this file out of the relay import graph; it imports only wire.js.
import { sharedClassicMinutes, wallMsForClassicMinutes, ONLINE_MINUTES_PER_MS } from './wire.js';

// A new fromMs is an aligned instant from tools/skyCutover.mjs and falls after the carrying build is live.
/** @type {ReadonlyArray<Readonly<{fromMs: number, minutesPerMs: number}>>} */
export const SKY_SEGMENTS = Object.freeze([
  Object.freeze({ fromMs: Date.UTC(2026, 9, 3, 17, 7, 30), minutesPerMs: 24 / 60 / 1000 }),
]);

/** @param {ReadonlyArray<{fromMs: number, minutesPerMs: number}>} segments */
export function skyLawOf(segments) {
  const starts = segments.reduce((/** @type {number[]} */ out, s, i) => {
    out.push(i === 0 ? sharedClassicMinutes(s.fromMs) : out[i - 1] + (s.fromMs - segments[i - 1].fromMs) * segments[i - 1].minutesPerMs);
    return out;
  }, []);
  const segmentAt = (nowMs) => {
    for (let i = segments.length - 1; i >= 0; i--) if (nowMs >= segments[i].fromMs) return i;
    return -1;
  };
  const minutesAt = (nowMs) => {
    const i = segmentAt(nowMs);
    return i < 0 ? sharedClassicMinutes(nowMs) : starts[i] + (nowMs - segments[i].fromMs) * segments[i].minutesPerMs;
  };
  const wallMsAt = (classicMinutes) => {
    for (let i = segments.length - 1; i >= 0; i--) {
      if (classicMinutes >= starts[i]) return segments[i].fromMs + (classicMinutes - starts[i]) / segments[i].minutesPerMs;
    }
    return wallMsForClassicMinutes(classicMinutes);
  };
  const rateAt = (nowMs) => {
    const i = segmentAt(nowMs);
    return i < 0 ? ONLINE_MINUTES_PER_MS : segments[i].minutesPerMs;
  };
  return { minutesAt, wallMsAt, rateAt };
}

const LAW = skyLawOf(SKY_SEGMENTS);

export const skyClassicMinutes = (nowMs) => LAW.minutesAt(nowMs);
export const wallMsForSkyMinutes = (classicMinutes) => LAW.wallMsAt(classicMinutes);
export const skyMinutesPerMsAt = (nowMs) => LAW.rateAt(nowMs);

export function alignedSkySwitches(minutesPerMs, afterMs, { count = 6, withinMs = 24 * 3600 * 1000, segments = SKY_SEGMENTS } = {}) {
  const law = segments === SKY_SEGMENTS ? LAW : skyLawOf(segments);
  const dayMs = 1440 / minutesPerMs;
  const gap = (t) => {
    const want = (((t % dayMs) + dayMs) % dayMs) * minutesPerMs;
    const have = ((law.minutesAt(t) % 1440) + 1440) % 1440;
    return ((want - have + 2160) % 1440) - 720;
  };
  const out = [];
  for (let t = Math.ceil(afterMs / 1000) * 1000; t <= afterMs + withinMs && out.length < count; t += 1000) {
    if (law.rateAt(t - 1) !== minutesPerMs && Math.abs(gap(t)) < 1e-6) out.push(t);
  }
  return out;
}
