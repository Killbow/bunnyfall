const WINDOW_MS = 1000;

let open = null;
let openAt = null;
let samples = [];
let lent = 0;
let lastOwn = 0;
const BEGINS = 15;
const intervals = new Float64Array(BEGINS);
let intervalCount = 0, intervalAt = 0, lastBegin = null;
let begun = 0;

export function frameBegin(now, startedAt = (typeof performance !== 'undefined' ? performance.now() : now)) {
  if (lastBegin != null && now > lastBegin) {
    intervals[intervalAt] = now - lastBegin;
    intervalAt = (intervalAt + 1) % BEGINS;
    if (intervalCount < BEGINS) intervalCount++;
  }
  lastBegin = now;
  open = now;
  openAt = startedAt;
  begun++;
}

export const framesBegun = () => begun;

export function frameInterval() {
  if (!intervalCount) return 1000 / 60;
  const s = sortedIntervals.subarray(0, intervalCount);
  s.set(intervals.subarray(0, intervalCount));
  s.sort();
  return s[intervalCount >> 1];
}
const sortedIntervals = new Float64Array(BEGINS);

export const lastBusy = () => lastOwn;

export function lendFrame(ms) { if (ms > 0) lent += ms; }

// Null outside a frame; a host that returns early calls frameAbort so the mark clears.
export const frameMark = () => open;

// Closes the frame without a sample; frameEnd would fold an early return into the window's mean.
export function frameAbort() { open = null; openAt = null; }

export function frameEnd(now = (typeof performance !== 'undefined' ? performance.now() : null)) {
  if (open == null || now == null) { open = null; openAt = null; return; }
  lastOwn = Math.max(0, now - open);
  const busy = lastOwn + lent;
  const at = Math.min(Math.max(openAt ?? open, open), Math.max(open, now));
  const inFrame = Math.max(0, now - at);
  const before = Math.max(0, at - open);
  const stream = lent;
  lent = 0;
  const stamp = open;
  open = null;
  openAt = null;
  samples.push([now, busy, inFrame, before, stream, stamp]);
  const cut = now - WINDOW_MS;
  let i = 0;
  while (i < samples.length && samples[i][0] < cut) i++;
  if (i) samples = samples.slice(i);
}

export function frameCpu() {
  if (!samples.length) return null;
  let sum = 0, worst = 0, inFrame = 0, before = 0, stream = 0;
  for (const [, b, f, w, l] of samples) { sum += b; if (b > worst) worst = b; inFrame += f; before += w; stream += l; }
  const n = samples.length;
  return { meanMs: sum / n, worstMs: worst, frames: n, inFrameMs: inFrame / n, beforeMs: before / n, streamMs: stream / n };
}

export function frameSampleAt(stamp) {
  for (let i = samples.length - 1; i >= 0; i--) {
    const [, b, f, w, l, at] = samples[i];
    if (at === stamp) return { ms: b, inFrameMs: f, beforeMs: w, streamMs: l };
  }
  return null;
}

export function _resetFrameClock() { open = null; openAt = null; samples = []; lent = 0; lastOwn = 0; intervalCount = 0; intervalAt = 0; lastBegin = null; begun = 0; }
