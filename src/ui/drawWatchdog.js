// @ts-check
export const DRAW_STALL_MS = 3000;
export const DRAW_FRAMES_UNDRAWN = 2;

let ticks = 0;
let armed = 0;
let running = false;
let raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : null);
let wall = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const defaultSchedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
const defaultCancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };

function tick() {
  ticks++;
  if (armed > 0 && raf(tick) != null) return;
  running = false;
}
function startTicking() {
  if (running) return;
  running = raf(tick) != null;
}

/**
 * @param {number} ms
 * @param {() => void} release
 * @param {{ schedule?: (fn: () => void, ms: number) => any, cancel?: (t: any) => void }} [seams]
 */
export function armDrawWatchdog(ms, release, { schedule = defaultSchedule, cancel = defaultCancel } = {}) {
  const h = { t: null, cancel, live: true, mark: ticks, at: wall() };
  armed++;
  startTicking();
  const check = () => {
    h.t = null;
    if (!h.live) return;
    const since = wall() - h.at;
    if (since < ms) { h.t = schedule(check, ms - since); return; }
    if (ticks - h.mark >= DRAW_FRAMES_UNDRAWN || wall() - h.at >= DRAW_STALL_MS) {
      disarmDraw(h);
      release();
      return;
    }
    h.t = schedule(check, ms);
  };
  h.t = schedule(check, ms);
  return h;
}

/** @returns {boolean} */
export function refreshDraw(h) {
  if (!h || !h.live) return false;
  h.mark = ticks; h.at = wall();
  return true;
}

export function disarmDraw(h) {
  if (!h || !h.live) return;
  h.live = false;
  armed--;
  if (h.t != null) { h.cancel(h.t); h.t = null; }
}

/** @param {{ raf?: ((fn: () => void) => any) | null, wall?: (() => number) | null }} [seams] */
export function _setDrawWatchdogForTests({ raf: r, wall: w } = {}) {
  if (r !== undefined) { raf = r ?? (() => null); running = false; }
  if (w !== undefined) wall = w ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  return { ticks, armed };
}
export function _frameForTests(n = 1) { ticks += n; }
