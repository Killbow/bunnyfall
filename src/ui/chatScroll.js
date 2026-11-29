export function smoothWheel(el) {
  let target = null;
  let frame = 0;
  const view = () => el.ownerDocument?.defaultView ?? globalThis;
  const maxTop = () => Math.max(0, (el.scrollHeight ?? 0) - (el.clientHeight ?? 0));
  const step = () => {
    frame = 0;
    if (target == null) return;
    const cur = el.scrollTop;
    const goal = Math.max(0, Math.min(maxTop(), target));
    const d = goal - cur;
    if (Math.abs(d) < 1) { el.scrollTop = goal; target = null; return; }
    el.scrollTop = cur + d * 0.28;
    if (el.scrollTop === cur) { target = null; return; }
    frame = view().requestAnimationFrame?.(step) ?? 0;
  };
  const go = (to) => {
    target = to;
    if (!frame) frame = view().requestAnimationFrame?.(step) ?? 0;
    if (!frame) { el.scrollTop = to; target = null; }
  };
  el.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const lines = e.deltaMode === 1, pages = e.deltaMode === 2;
    const dy = e.deltaY * (lines ? 18 : pages ? (el.clientHeight || 200) : 1);
    if (!dy) return;
    if (!lines && !pages && Math.abs(dy) < 50) { target = null; return; }
    const base = target ?? el.scrollTop;
    const next = Math.max(0, Math.min(maxTop(), base + dy));
    if (next === base) return;
    e.preventDefault?.();
    go(next);
  }, { passive: false });
  return {
    target: () => target,
    to: (top) => go(Math.max(0, Math.min(maxTop(), top))),
    stop: () => { target = null; },
  };
}
