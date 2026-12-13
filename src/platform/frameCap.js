import { getInt, onSettingChange } from './settings.js';

// Daggerfall Unity reads the target frame rate as an integer from 0 to 300.
export const FRAME_CAP_MAX = 300;
// Daggerfall Unity treats a target below 30 as disabled.
export const FRAME_CAP_FLOOR = 30;
export const FRAME_CAP_STOPS = Object.freeze([0, 30, 45, 60, 75, 90, 120, 144, 165, 240, FRAME_CAP_MAX]);
export const FRAME_CAP_SLACK_MS = 1;
export const PACER_LEAD_MS = 2;
export const PACER_SLEEP_MIN_MS = 1;

export function frameCapRate(n) {
  return Number.isFinite(n) && n >= FRAME_CAP_FLOOR ? Math.min(FRAME_CAP_MAX, Math.floor(n)) : 0;
}

export const LIFTED_OFF_FPS = FRAME_CAP_MAX;
let _lifted = false;

// The setting is read once and again only when it changes; a change also drops the pending deadline.
let _setting = -1;
onSettingChange((section, key) => {
  if (section !== 'Video' || key !== 'TargetFrameRate') return;
  _setting = -1; _state.due = 0; _state.at = -1;
});
export function frameCapSetting() {
  if (_setting < 0) _setting = frameCapRate(getInt('Video', 'TargetFrameRate', 0, 300));
  return _setting;
}

// Unlike Daggerfall Unity, the cap holds under VSync; Off holds at LIFTED_OFF_FPS where the shell lifted the wait.
export function frameCapFps() {
  return frameCapSetting() || (_lifted ? LIFTED_OFF_FPS : 0);
}

/**
 * @param {{due:number, at:number, held:boolean}} state
 * @param {number} now
 * @param {number} fps
 */
export function capStep(state, now, fps) {
  // A stamp that was already decided returns its earlier answer, so the host and the counter agree.
  if (state.at === now) return state.held;
  state.at = now;
  if (!fps) { state.due = 0; return (state.held = false); }
  const interval = 1000 / fps;
  if (state.due && now < state.due - FRAME_CAP_SLACK_MS) return (state.held = true);
  state.due = state.due && now - state.due < interval ? state.due + interval : now + interval;
  return (state.held = false);
}

const _state = { due: 0, at: -1, held: false };

export function frameCapSkip(now) { return capStep(_state, now, frameCapFps()); }

export function capTake(state, stamp, fps) {
  state.at = stamp;
  state.held = false;
  if (!fps) { state.due = 0; return; }
  const interval = 1000 / fps;
  const next = state.due && stamp - state.due < interval ? state.due + interval : stamp + interval;
  // The deadline never runs more than one frame ahead of the clock.
  state.due = Math.min(next, stamp + interval + FRAME_CAP_SLACK_MS);
}

export function _resetFrameCap() { _state.due = 0; _state.at = -1; _state.held = false; _lifted = false; _setting = -1; }

/** @param {{ raf: (cb: (t:number) => void) => number, caf: (id:number) => void, later: (fn: () => void, ms:number) => unknown, now: () => number, fps: () => number, take: (stamp:number) => void, due: () => number, report?: (e:unknown) => void }} seams */
export function createFramePacer({ raf, caf, later, now, fps, take, due, report = (e) => { setTimeout(() => { throw e; }); } }) {
  const queue = new Map();
  // Ids start clear of the browser's own so a cancel for an id from before the install reaches the browser.
  let nextId = 2 ** 30;
  let native = null, timer = null;
  const run = (stamp) => {
    native = null;
    // A frame that arrives before the cap is due waits for the next native frame.
    if (fps() > 0 && stamp < due() - FRAME_CAP_SLACK_MS) { arm(); return; }
    take(stamp);
    const batch = [...queue.values()];
    queue.clear();
    for (const cb of batch) { try { cb(stamp); } catch (e) { report(e); } }
  };
  function arm() {
    if (native != null || timer != null || queue.size === 0) return;
    const wait = fps() > 0 ? due() - PACER_LEAD_MS - now() : 0;
    if (wait >= PACER_SLEEP_MIN_MS) timer = later(() => { timer = null; native = raf(run); }, wait);
    else native = raf(run);
  }
  return {
    request(cb) { const id = nextId++; queue.set(id, cb); arm(); return id; },
    cancel(id) { if (!queue.delete(id)) caf(id); },
    get pending() { return queue.size; },
  };
}

export function installFramePacer(win = globalThis) {
  if (!win?.daggerShell?.framesLifted || typeof win.requestAnimationFrame !== 'function' || win.__framePacer) return false;
  _lifted = true;
  const raf = win.requestAnimationFrame.bind(win), caf = win.cancelAnimationFrame.bind(win);
  const pacer = createFramePacer({
    raf, caf, later: (fn, ms) => win.setTimeout(fn, ms), now: () => win.performance.now(),
    fps: frameCapFps, take: (stamp) => capTake(_state, stamp, frameCapFps()), due: () => _state.due,
    report: (e) => (typeof win.reportError === 'function' ? win.reportError(e) : win.setTimeout(() => { throw e; })),
  });
  win.requestAnimationFrame = (cb) => pacer.request(cb);
  win.cancelAnimationFrame = (id) => pacer.cancel(id);
  win.__framePacer = pacer;
  return true;
}
