export const BUILD_SLICE_MS = 6;

export const BUILD_SLICE_FLOOR_MS = 3;
export const BUILD_SLICE_MARGIN_MS = 2.5;
export const BUILD_STREAM_AGE_MS = 2000;
export const BUILD_OVERWORLD_FRAME_MS = 1000 / 30;
export const BUILD_SLICE_OVERWORLD_MS = 20;
export const BOOT_SLICE_MS = 48;
export const BOOT_PAINT_INTERVAL_MS = 100;

const postTask = (fn) => {
  const { port1, port2 } = new globalThis.MessageChannel();
  port1.onmessage = () => { port1.close(); fn(); };
  port2.postMessage(0);
};
const pageHidden = () => typeof document !== 'undefined' && document.hidden === true;

// The breather resumes inside the frame's own animation-frame callback, so a slice is what the frame left.
/**
 * @param {{ intervalMs: number, busyMs: number, streamingMs?: number, awaited?: boolean, overworld?: boolean }} frame
 * @returns {number}
 */
export function frameFitBudget({ intervalMs, busyMs, streamingMs = 0, awaited = false, overworld = false }) {
  if (overworld) {
    // Under 30 fps the frame has no room to lend, so the build takes the floor slice and the frame rate holds.
    if (intervalMs > BUILD_OVERWORLD_FRAME_MS) return BUILD_SLICE_FLOOR_MS;
    const left = BUILD_OVERWORLD_FRAME_MS - busyMs - BUILD_SLICE_MARGIN_MS;
    return Number.isNaN(left) ? BUILD_SLICE_MS : Math.max(BUILD_SLICE_MS, Math.min(BUILD_SLICE_OVERWORLD_MS, left));
  }
  if (awaited || streamingMs > BUILD_STREAM_AGE_MS) return BUILD_SLICE_MS;
  const left = intervalMs - busyMs - BUILD_SLICE_MARGIN_MS;
  if (Number.isNaN(left)) return BUILD_SLICE_MS;
  return Math.max(BUILD_SLICE_FLOOR_MS, Math.min(BUILD_SLICE_MS, left));
}

// An await on a settled promise resumes as a microtask and never frees the frame, so the build breathes here.
/**
 * @param {{now?: () => number, raf?: (fn: () => void) => unknown, sliceMs?: number, budget?: ?(() => number), onSlice?: ?((ms: number) => void), frames?: ?(() => number), booting?: ?(() => boolean), post?: (fn: () => void) => unknown, hidden?: () => boolean}} [opts]
 * @returns {{breathe: () => Promise<void>, wait: <T>(p: Promise<T>) => Promise<T>, reset: () => void, left: () => number, yields: number}}
 */
export function createBreather({
  now = () => performance.now(),
  raf = (fn) => requestAnimationFrame(fn),
  sliceMs = BUILD_SLICE_MS,
  budget = null,
  onSlice = null,
  frames = null,
  booting = null,
  post = postTask,
  hidden = pageHidden,
} = {}) {
  const budgetNow = () => (booting?.() ? BOOT_SLICE_MS : budget ? budget() : sliceMs);
  let sliceStart = now();
  let sliceBudget = budgetNow();
  let paintedAt = sliceStart;
  const framesNow = frames ?? (() => 0);
  let sliceFrame = null;
  let gen = 0;
  const begin = (/** @type {?number} */ frame) => { gen++; sliceStart = now(); sliceFrame = frame; sliceBudget = budgetNow(); };
  const resumeAfter = (/** @type {number} */ f, /** @type {number} */ t) => {
    if (f === framesNow()) { sliceStart += now() - t; return; }
    if (sliceFrame !== null && sliceFrame === f) onSlice?.(t - sliceStart);
    begin(framesNow());
  };
  const b = {
    yields: 0,
    async breathe() {
      const spent = now() - sliceStart;
      if (spent < sliceBudget) return;
      b.yields++;
      // A slice reports its time only when it began at a resume and no frame ran inside it,
      // since a frame's script would inflate it.
      if (sliceFrame !== null && sliceFrame === framesNow()) onSlice?.(spent);
      const toTask = booting?.() && (hidden() || now() + BOOT_SLICE_MS - paintedAt <= BOOT_PAINT_INTERVAL_MS);
      await new Promise((resolve) => (toTask ? post(resolve) : raf(resolve)));
      begin(framesNow());
      if (!toTask) paintedAt = sliceStart;
    },
    // Time spent waiting on a worker is not build work, so it does not use up the slice and cost a frame.
    // A slice another task began during the wait stays as it is; a frame that ran during it ends the old slice.
    /** @template T @param {Promise<T>} p @returns {Promise<T>} */
    async wait(p) {
      const g = gen, f = framesNow(), t = now();
      try { return await p; } finally { if (g === gen) resumeAfter(f, t); }
    },
    reset() { begin(null); },
    left() { return Math.max(0, sliceBudget - (now() - sliceStart)); },
  };
  return b;
}
