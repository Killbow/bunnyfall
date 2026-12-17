// A yardstick for timing tests. A ceiling in milliseconds means one thing on an idle machine and another under a full
// parallel test run or on a slower host. referenceMs runs a fixed workload shaped like mesh and bake work (typed
// arrays, maths, a Map) on the same clock the test uses; slowdown() says how much slower than NOMINAL it ran here and
// now, and scaled() stretches a ceiling by that (never shrinks it). A real regression slows the work, not the
// yardstick, so it still fails.
// The yardstick's median on the 4-core container these ceilings were checked on, idle (2026-12-16).
const NOMINAL = { wall: 310, cpu: 314 };

function workload() {
  let acc = 0;
  for (let r = 0; r < 32; r++) {
    const a = new Float32Array(300000);
    for (let i = 0; i < a.length; i++) { a[i] = Math.sin(i * 0.001) * Math.sqrt(i + r); acc += a[i]; }
    const m = new Map();
    for (let i = 0; i < 40000; i++) m.set(i * 7 + r, a[i]);
    for (const v of m.values()) acc += v;
  }
  return acc;
}

/** Milliseconds the yardstick takes now, on the wall clock or in CPU time. @param {'wall'|'cpu'} clock */
export function referenceMs(clock = 'wall') {
  const c0 = process.cpuUsage(), t0 = performance.now();
  globalThis.__workSink = workload();
  if (clock === 'cpu') { const c = process.cpuUsage(c0); return (c.user + c.system) / 1000; }
  return performance.now() - t0;
}

export const NOMINAL_MS = Object.freeze(NOMINAL);

/** How many times slower than nominal the yardstick runs (the median of `n` runs), at least 1. */
export function slowdown(clock = 'wall', n = 3) {
  const runs = Array.from({ length: n }, () => referenceMs(clock)).sort((a, b) => a - b);
  return Math.max(1, runs[n >> 1] / NOMINAL[clock]);
}

/** A ceiling stretched by the slowdown measured before and after the timed work (the larger). */
export const scaled = (ceilingMs, before, after = before) => ceilingMs * Math.max(before, after);
