import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createFramePacer, capStep, capTake, frameCapSetting, frameCapFps, _resetFrameCap, PACER_SLEEP_MIN_MS,
  installFramePacer, frameCapSkip, LIFTED_OFF_FPS,
} from '../src/platform/frameCap.js';
import { setValue, resetToDefaults, _resetForTests } from '../src/platform/settings.js';

// A virtual clock with a display that fires frame callbacks every 1000 / hz ms and a timer queue.
function rig({ hz, cap }) {
  let t = 0;
  const frames = [], timers = [];
  let rafCbs = [], nextRaf = 1, nextTick = 1000 / hz;
  const state = { due: 0, at: -1, held: false }, host = { due: 0, at: -1, held: false };
  const stats = { timers: 0, shortTimers: 0, frames: 0 };
  const pacer = createFramePacer({
    raf: (cb) => { const id = nextRaf++; rafCbs.push([id, cb]); return id; },
    caf: () => {},
    later: (fn, ms) => { stats.timers++; if (ms < PACER_SLEEP_MIN_MS) stats.shortTimers++; timers.push([t + ms, fn]); return 1; },
    now: () => t,
    fps: () => cap.value,
    take: (stamp) => capTake(state, stamp, cap.value),
    due: () => state.due,
  });
  const frame = (now) => {
    if (capStep(host, now, cap.value)) { pacer.request(frame); return; }
    stats.frames++; frames.push(now); pacer.request(frame);
  };
  pacer.request(frame);
  return {
    stats, frames,
    run(ms) {
      const end = t + ms;
      for (;;) {
        timers.sort((a, b) => a[0] - b[0]);
        const nt = timers.length ? timers[0][0] : Infinity;
        const next = Math.min(nt, nextTick);
        if (next > end) break;
        t = next;
        if (nt <= nextTick && timers.length && timers[0][0] === next) { timers.shift()[1](); continue; }
        nextTick += 1000 / hz;
        const cbs = rafCbs; rafCbs = [];
        for (const [, cb] of cbs) cb(t);
      }
      t = end;
    },
  };
}

test('uncapped passes straight through the native frame with no timers', () => {
  const r = rig({ hz: 1000, cap: { value: 0 } });
  r.run(1000);
  assert.equal(r.stats.timers, 0);
  assert.ok(r.stats.frames >= 995, `frames ${r.stats.frames}`);
});

test('a 60 cap holds its rate and never arms a short timer', () => {
  const r = rig({ hz: 1000, cap: { value: 60 } });
  r.run(2000);
  assert.ok(Math.abs(r.stats.frames - 120) <= 3, `frames ${r.stats.frames}`);
  assert.equal(r.stats.shortTimers, 0);
});

test('a 144 cap holds its rate on a fast and on a 240 Hz display', () => {
  for (const hz of [1000, 240]) {
    const r = rig({ hz, cap: { value: 144 } });
    r.run(2000);
    assert.ok(Math.abs(r.stats.frames - 288) <= 8, `${hz} Hz: frames ${r.stats.frames}`);
    assert.equal(r.stats.shortTimers, 0);
  }
});

test('a cap change takes effect on the next frame', () => {
  const cap = { value: 0 };
  const r = rig({ hz: 1000, cap });
  r.run(1000);
  const open = r.stats.frames;
  cap.value = 60;
  r.run(1000);
  assert.ok(Math.abs(r.stats.frames - open - 60) <= 3, `frames ${r.stats.frames - open}`);
  cap.value = 0;
  const before = r.stats.frames;
  r.run(500);
  assert.ok(r.stats.frames - before >= 490);
});

test('a callback that throws does not stop the others', () => {
  const errs = [];
  let id = 0, ran = null;
  const p = createFramePacer({ raf: (cb) => { ran = cb; return ++id; }, caf() {}, later() {}, now: () => 0, fps: () => 0, take() {}, due: () => 0, report: (e) => errs.push(e) });
  let ok = false;
  p.request(() => { throw new Error('x'); });
  p.request(() => { ok = true; });
  ran(1);
  assert.equal(errs.length, 1);
  assert.ok(ok);
});

test('the frame cap setting is cached and follows a change', () => {
  _resetForTests(); _resetFrameCap();
  assert.equal(frameCapSetting(), 0);
  setValue('Video', 'TargetFrameRate', 60);
  assert.equal(frameCapSetting(), 60);
  assert.equal(frameCapFps(), 60);
  setValue('Video', 'TargetFrameRate', 20);
  assert.equal(frameCapSetting(), 0);
  setValue('Video', 'TargetFrameRate', 144);
  resetToDefaults();
  assert.equal(frameCapSetting(), 0);
});

// The installed pacer and a scene loop that asks frameCapSkip, sharing the module's state as the game does.
function installedRig(hz) {
  let t = 0, rafCbs = [], nextTick = 1000 / hz, frames = 0, longest = 0;
  const timers = [];
  const win = {
    daggerShell: { framesLifted: true },
    requestAnimationFrame: (cb) => { rafCbs.push(cb); return rafCbs.length; },
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => { longest = Math.max(longest, ms); timers.push([t + ms, fn]); return 1; },
    performance: { now: () => t },
  };
  assert.ok(installFramePacer(win));
  const loop = (now) => { if (!frameCapSkip(now)) frames++; win.requestAnimationFrame(loop); };
  win.requestAnimationFrame(loop);
  return {
    get frames() { return frames; },
    get longest() { return longest; },
    run(ms) {
      const end = t + ms;
      for (;;) {
        timers.sort((a, b) => a[0] - b[0]);
        const nt = timers.length ? timers[0][0] : Infinity;
        const next = Math.min(nt, nextTick);
        if (next > end) break;
        t = next;
        if (timers.length && timers[0][0] === next && nt <= nextTick) { timers.shift()[1](); continue; }
        nextTick += 1000 / hz;
        const cbs = rafCbs; rafCbs = [];
        for (const cb of cbs) cb(t);
      }
      t = end;
    },
  };
}

test('installed with lifted frames, Off holds 300 and a later cap applies on the next frames', () => {
  _resetForTests(); _resetFrameCap();
  const r = installedRig(1000);
  r.run(10000);
  assert.ok(Math.abs(r.frames - LIFTED_OFF_FPS * 10) <= 30, `Off frames ${r.frames}`);
  setValue('Video', 'TargetFrameRate', 60);
  const off = r.frames;
  r.run(5000);
  assert.ok(Math.abs(r.frames - off - 300) <= 5, `60 cap frames ${r.frames - off}`);
  assert.ok(r.longest < 1000 / 60, `longest timer ${r.longest} ms`);
  setValue('Video', 'TargetFrameRate', 0);
  const capped = r.frames;
  r.run(1000);
  assert.ok(Math.abs(r.frames - capped - LIFTED_OFF_FPS) <= 5, `back to Off frames ${r.frames - capped}`);
  resetToDefaults(); _resetFrameCap();
});

test('the deadline never runs ahead of the clock when frames come faster than the rate', () => {
  const s = { due: 0, at: -1, held: false };
  for (let t = 1; t <= 1000; t++) capTake(s, t, 300);
  assert.ok(s.due <= 1000 + 1000 / 300 + 1, `due ${s.due}`);
});
