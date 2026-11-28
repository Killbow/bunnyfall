// Dialog data and crash.log helpers for a stopped or unresponsive game page; app/main.cjs shows them and restarts.
'use strict';

const GONE_WHY = Object.freeze({
  oom: 'It ran out of memory.',
  crashed: 'It crashed.',
  killed: 'It was stopped by the system.',
  'launch-failed': 'It could not start.',
  'integrity-failure': 'Its code failed a check.',
  'abnormal-exit': 'It closed unexpectedly.',
});
const LOOP_STOPS = 3;
const RESTART_SPAN_MS = 120_000;

const goneAsk = (reason, stops = 1) => ({
  type: 'error',
  message: 'The game stopped',
  detail: `${GONE_WHY[reason] ?? 'It closed unexpectedly.'} Your saves are kept - progress since your last save is lost.`
    + (stops >= LOOP_STOPS ? `\n\nIt has stopped ${stops} times in the last two minutes. Closing other programs, or lowering the graphics settings, may help.` : ''),
  buttons: ['Restart', 'Quit'],
  defaultId: 0,
  cancelId: 1,
});
const restarts = (choice) => choice === 0;

const hangAsk = () => ({
  type: 'warning',
  message: 'The game is not responding',
  detail: 'You can wait for it, or restart it - progress since your last save is lost.',
  buttons: ['Wait', 'Restart'],
  defaultId: 0,
  cancelId: 0,
});
const restartsHung = (choice) => choice === 1;

function createStopCount() {
  const at = [];
  return {
    stop(now) {
      at.push(now);
      while (at.length && now - at[0] > RESTART_SPAN_MS) at.shift();
      return at.length;
    },
  };
}

const goneLine = (what, details, at) => `${new Date(at).toISOString()} ${what} ${details?.reason ?? 'unknown'} exitCode=${details?.exitCode ?? '?'}${details?.type ? ` type=${details.type}` : ''}\n`;
const CRASH_LOG_MAX = 64 * 1024;
function logWith(text, line) {
  let out = `${text ?? ''}${line}`;
  if (out.length > CRASH_LOG_MAX) { out = out.slice(out.length - CRASH_LOG_MAX); out = out.slice(out.indexOf('\n') + 1); }
  return out;
}

// The trail is read field by field so no line is long: one line past CRASH_LOG_MAX would empty the log.

const TRAIL_KEEP = 20;
const TRAIL_FIELDS = Object.freeze([
  ['upS', 'up', 's'], ['textures', 'tex', ''], ['buffers', 'buf', ''], ['vaos', 'vao', ''], ['framebuffers', 'fbo', ''], ['programs', 'prog', ''],
  ['fps', 'fps', ''], ['frameMs', 'ms', ''], ['worstMs', 'worst', ''], ['hitchMs', 'hitch', ''], ['draws', 'draws', ''], ['binds', 'binds', ''],
  ['viewDraws', 'view', ''], ['shadowDraws', 'shadow', ''], ['heapMB', 'heap', 'MB'],
]);
const TRAIL_FLAGS = Object.freeze(['hidden', 'lost', 'restored']);
const TIME_MOST = 8.64e15;

function trailFrom(raw) {
  const samples = [];
  for (const s of Array.isArray(raw?.samples) ? raw.samples.slice(-TRAIL_KEEP) : []) {
    if (!Number.isFinite(s?.at) || Math.abs(s.at) > TIME_MOST) continue;
    const kept = { at: s.at };
    for (const [field] of TRAIL_FIELDS) kept[field] = Number.isFinite(s[field]) ? s[field] : null;
    for (const flag of TRAIL_FLAGS) kept[flag] = s[flag] === true;
    samples.push(kept);
  }
  if (!samples.length) return null;
  return { gpu: typeof raw.gpu === 'string' ? raw.gpu.replace(/\s+/g, ' ').slice(0, 160) : null, samples };
}

function trailLines(trail) {
  if (!trail?.samples?.length) return '';
  let out = `  gpu ${trail.gpu ?? 'unknown'}\n`;
  for (const s of trail.samples) {
    out += `  ${new Date(s.at).toISOString()}${TRAIL_FIELDS.map(([field, label, unit]) => ` ${label}=${s[field] == null ? '-' : `${s[field]}${unit}`}`).join('')}`
      + `${TRAIL_FLAGS.filter((flag) => s[flag]).map((flag) => ` ${flag}`).join('')}\n`;
  }
  return out;
}

// The GPU process exit reaches the shell before the page's lost-context sample, so the entry waits for that sample.

const GPU_GONE_WAIT_MS = 2_000;

/**
 * @param {{ write: (details: any, at: number) => void, timers?: { setTimeout: Function, clearTimeout: Function } }} o
 */
function createGpuGoneWait({ write, timers = globalThis }) {
  let held = null;
  const flush = () => {
    if (!held) return;
    const { details, at, timer } = held;
    held = null;
    timers.clearTimeout(timer);
    write(details, at);
  };
  return {
    gone(details, at) {
      flush();
      held = { details, at, timer: timers.setTimeout(flush, GPU_GONE_WAIT_MS) };
    },
    heard(trail) {
      if (trail?.samples?.at(-1)?.lost) flush();
    },
    flush,
  };
}

module.exports = {
  GONE_WHY, LOOP_STOPS, RESTART_SPAN_MS, goneAsk, restarts, hangAsk, restartsHung, createStopCount, goneLine, CRASH_LOG_MAX, logWith,
  TRAIL_KEEP, trailFrom, trailLines, GPU_GONE_WAIT_MS, createGpuGoneWait,
};
