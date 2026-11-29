import { frameCpu, frameSampleAt } from '../platform/frameClock.js';
import { frameCapSkip, frameCapFps } from '../platform/frameCap.js';

const PERIOD_MS = 1000;
export const HITCH_MS = 50;
export const HITCH_KEEP_MS = 60_000;

/** @param {number[]} stamps */
export function hitchCount(stamps) {
  let n = 0;
  for (let i = 1; i < stamps.length; i++) if (stamps[i] - stamps[i - 1] >= HITCH_MS) n++;
  return n;
}

/** @param {{at:number, worstMs:number, hitches:number, cpu:any}[]} kept */
export function keptHitch(kept, now) {
  let worst = null, count = 0;
  for (const s of kept) { count += s.hitches; if (!worst || s.worstMs > worst.worstMs) worst = s; }
  if (!worst) return null;
  const c = worst.cpu;
  return { ms: worst.worstMs, agoS: Math.round((now - worst.at) / 1000), count,
    scriptMs: c ? c.ms : null, inFrameMs: c ? c.inFrameMs : null, beforeMs: c ? c.beforeMs : null, streamMs: c ? c.streamMs : null };
}

export function hitchLine(h) {
  if (!h) return '';
  return `\nhitch ${h.ms.toFixed(0)} ms  ${h.agoS} s ago  ${h.count} a minute`
    + (h.scriptMs != null ? `\nscript ${h.scriptMs.toFixed(0)}  frame ${h.inFrameMs.toFixed(0)}  before ${h.beforeMs.toFixed(0)}  stream ${h.streamMs.toFixed(0)}` : '');
}

/**
 * @param {number[]} stamps
 * @returns {{fps:number, meanMs:number, worstMs:number}}
 */
export function fpsStats(stamps) {
  const n = stamps.length;
  if (n < 2) return { fps: n, meanMs: 0, worstMs: 0 };
  let worst = 0;
  for (let i = 1; i < n; i++) worst = Math.max(worst, stamps[i] - stamps[i - 1]);
  const span = stamps[n - 1] - stamps[0];
  return { fps: Math.round(((n - 1) * 1000) / span), meanMs: span / (n - 1), worstMs: worst };
}

/** @param {{world?: number[], canvas?: number[], dpr?: number, scale?: number, retro?: boolean}|null} i */
export function sizeLine(i) {
  if (!i || !i.world || !i.canvas) return null;
  const dpr = Math.round((Number(i.dpr) || 1) * 100) / 100;
  return `world ${i.world[0]}x${i.world[1]}  canvas ${i.canvas[0]}x${i.canvas[1]}  dpr ${dpr}  scale ${i.retro ? 'retro' : `${Math.round((i.scale ?? 1) * 100)}%`}`;
}

/** @param {{inFrameMs?: number, beforeMs?: number, streamMs?: number}|null} cpu */
export function scriptSplitLine(cpu) {
  if (!cpu || !Number.isFinite(cpu.inFrameMs)) return '';
  return `\nin frame ${cpu.inFrameMs.toFixed(1)}  before ${cpu.beforeMs.toFixed(1)}  stream ${cpu.streamMs.toFixed(1)}`;
}

export function paceLine(lifted, cap) {
  if (!lifted && !(cap > 0)) return '';
  return `\n${lifted ? 'vsync off' : 'vsync'}  ${cap > 0 ? `cap ${cap}` : 'no cap'}`;
}

export function drawsLine(draws, binds, view, shadow) {
  return `\ndraws ${Math.round(draws)}  binds ${Math.round(binds)}` + (view >= 0.5 ? `  view ${Math.round(view)}` : '') + (shadow >= 0.5 ? `  shadow ${Math.round(shadow)}` : '');
}

/** @param {{enabled: () => boolean, raf?: (fn) => number, stats?: () => any, info?: () => any}} opts */
export function mountFpsCounter({ enabled = () => true, raf = (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null), stats = null, info = null } = {}) {
  const el = document.createElement('div');
  el.id = 'fps-counter';
  el.style.cssText = 'position:fixed;top:calc(8px + env(safe-area-inset-top, 0px));right:calc(8px + env(safe-area-inset-right, 0px));z-index:9;padding:4px 8px;border-radius:8px;'
    + 'max-width:calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));box-sizing:border-box;'
    + 'font:600 13px/1.3 ui-monospace,Menlo,Consolas,monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;color:#e9e4d9;background:rgba(14,16,19,.65);pointer-events:none;'
    + '-webkit-user-select:none;user-select:none;white-space:pre-wrap;overflow-wrap:anywhere;text-align:right;display:none';
  el.style.display = 'none';
  document.body.appendChild(el);
  let stamps = [];
  let shown = false;
  let sumDraws = 0, sumBinds = 0, samples = 0;
  let sumView = 0, sumShadow = 0;
  let last = null;
  const kept = [];
  let gapMs = 0, gapCpu = null;
  let hid = false;
  const onVisibility = () => { hid = true; };
  if (typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', onVisibility);
  const described = () => { const i = info?.(); return i ? { gpu: i.gpu ?? null, world: i.world ?? null, canvas: i.canvas ?? null, dpr: i.dpr ?? null, scale: i.scale ?? null, retro: !!i.retro } : null; };
  if (typeof globalThis.window !== 'undefined' && globalThis.window) globalThis.window.__fpsStats = () => (last && info ? { ...last, ...described() } : last);
  let handle = 0;
  let live = true;
  function tick(now) {
    if (hid) { hid = false; stamps = []; sumDraws = 0; sumBinds = 0; samples = 0; sumView = 0; sumShadow = 0; gapMs = 0; gapCpu = null; }
    if (frameCapSkip(now)) { if (live && raf) handle = raf(tick); return; }
    const prev = stamps.length ? stamps[stamps.length - 1] : null;
    stamps.push(now);
    if (prev != null && now - prev >= HITCH_MS && now - prev > gapMs) { gapMs = now - prev; gapCpu = frameSampleAt(prev); }
    const st = stats?.();
    if (st) { sumDraws += st.draws; sumBinds += st.texBinds; sumView += st.viewDraws ?? 0; sumShadow += st.shadowDraws ?? 0; samples++; }
    const on = !!enabled();
    if (on !== shown) { shown = on; el.style.display = on ? 'block' : 'none'; }
    if (now - stamps[0] >= PERIOD_MS) {
      {
        const { fps, meanMs, worstMs } = fpsStats(stamps);
        const cpu = frameCpu();
        const gpu = samples ? drawsLine(sumDraws / samples, sumBinds / samples, sumView / samples, sumShadow / samples) : '';
        const i = on ? info?.() : null;
        const size = sizeLine(i);
        const hitches = hitchCount(stamps);
        if (hitches) kept.push({ at: now, worstMs, hitches, cpu: gapCpu });
        while (kept.length && now - kept[0].at > HITCH_KEEP_MS) kept.shift();
        const hitch = keptHitch(kept, now);
        if (on) el.textContent = `${fps} fps\n${meanMs.toFixed(1)} ms  worst ${worstMs.toFixed(0)}`
          + (cpu ? `\nscript ${cpu.meanMs.toFixed(1)} ms  worst ${cpu.worstMs.toFixed(0)}` : '') + scriptSplitLine(cpu) + gpu
          + hitchLine(hitch)
          + paceLine(!!globalThis.window?.daggerShell?.framesLifted, frameCapFps())
          + (i ? `\ngpu ${i.gpu ?? 'unknown'}` : '') + (size ? `\n${size}` : '');
        last = { fps, meanMs, worstMs, scriptMs: cpu?.meanMs ?? null, scriptWorstMs: cpu?.worstMs ?? null, draws: samples ? sumDraws / samples : null, binds: samples ? sumBinds / samples : null,
          viewDraws: samples ? sumView / samples : null, shadowDraws: samples ? sumShadow / samples : null,
          scriptInFrameMs: cpu?.inFrameMs ?? null, scriptBeforeMs: cpu?.beforeMs ?? null, scriptStreamMs: cpu?.streamMs ?? null,
          hitch };
      }
      stamps = [now];
      gapMs = 0; gapCpu = null;
      sumDraws = 0; sumBinds = 0; samples = 0;
      sumView = 0; sumShadow = 0;
    }
    if (live && raf) handle = raf(tick);
  }
  if (raf) handle = raf(tick);
  return {
    el,
    tick,
    last: () => last,
    dispose() {
      live = false; if (handle && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(handle); el.remove();
      if (typeof document.removeEventListener === 'function') document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
