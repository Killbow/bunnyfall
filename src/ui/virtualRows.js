export const VIRTUAL_MIN = 120;
export const VIRTUAL_FIRST = 48;
const OVERSCAN = 0.5;
const OVERSCAN_LINES = 2;
const AIM_PASSES = 4;

/**
 * @param {any} container
 * @param {any[]} items
 * @param {(item: any) => any} build
 * @param {{ min?: number, first?: number, onAim?: (() => void) | null, sizes?: { get: (k: any) => any, set: (k: any, v: any) => any } | null }} [opts]
 */
export function virtualRows(container, items, build, { min = VIRTUAL_MIN, first = VIRTUAL_FIRST, onAim = null, sizes = null } = {}) {
  const total = items.length;
  if (total < min) {
    for (const it of items) container.append(build(it));
    return { container, whole: true, sync() {}, dispose() {}, range: () => [0, total] };
  }
  // Browser scroll anchoring is off: the window swaps lines for equal spacers and its own hold keeps the eye's row.
  container.style.overflowAnchor = 'none';
  const nodes = new Map();
  const sized = sizes ?? new Map();
  let knownSum = 0, known = 0;
  for (const it of items) { const h = sized.get(it); if (h > 0) { knownSum += h; known++; } }
  let start = 0, end = Math.min(total, first);
  let top = null, foot = null, geo = null, scrollers = null, queued = false;
  let whole = false, gone = false;
  for (let i = start; i < end; i++) { const n = build(items[i]); nodes.set(i, n); container.append(n); }

  const later = (f) => (typeof globalThis.requestAnimationFrame === 'function' ? globalThis.requestAnimationFrame(f) : setTimeout(f, 16));
  const onScroll = () => { if (queued || gone) return; queued = true; later(() => { queued = false; sync(); }); };
  const rect = (i) => nodes.get(i)?.getBoundingClientRect?.();

  const drawAll = () => {
    whole = true;
    top?.remove(); top = null;
    foot?.remove(); foot = null;
    const firstDrawn = nodes.get(start) ?? null;
    for (let i = 0; i < start; i++) container.insertBefore(build(items[i]), firstDrawn);
    for (let i = end; i < total; i++) container.append(build(items[i]));
    nodes.clear();
    start = 0; end = total;
  };

  const measure = () => {
    const r0 = rect(start);
    if (!r0 || !(r0.height > 0)) return null;
    let cols = 0, foot0 = r0.bottom;
    for (let i = start; i < end; i++) {
      const r = rect(i);
      if (Math.abs(r.top - r0.top) < 1) { cols++; foot0 = Math.max(foot0, r.bottom); continue; }
      return r.top - r0.top > 0 ? { cols, gap: Math.max(0, r.top - foot0) } : null;
    }
    return null;
  };

  const learn = () => {
    for (const [i, n] of nodes) {
      const h = n.getBoundingClientRect?.().height;
      if (!(h > 0)) continue;
      const it = items[i], was = sized.get(it);
      if (was > 0) { if (was === h) continue; knownSum -= was; known--; }
      sized.set(it, h); knownSum += h; known++;
    }
  };
  const pitchOf = (l) => {
    const { cols, gap } = geo, guess = known ? knownSum / known : 0;
    let h = 0;
    for (let i = l * cols, e = Math.min(total, i + cols); i < e; i++) { const s = sized.get(items[i]); h = Math.max(h, s > 0 ? s : guess); }
    return h + gap;
  };
  const lineCount = () => Math.ceil(total / geo.cols);
  const span = (a, b) => { let s = 0; for (let l = a; l < b; l++) s += pitchOf(l); return s; };
  const lineAt = (y) => {
    const lines = lineCount();
    if (!(y > 0)) return 0;
    let s = 0;
    for (let l = 0; l < lines; l++) { s += pitchOf(l); if (s > y) return l; }
    return lines - 1;
  };

  const band = () => {
    if (!scrollers) {
      scrollers = [];
      const doc = container.ownerDocument ?? globalThis.document;
      for (let a = container; a && a.nodeType === 1 && a !== doc?.body && a !== doc?.documentElement; a = a.parentElement) {
        const cs = globalThis.getComputedStyle?.(a);
        if (cs?.overflowY && cs.overflowY !== 'visible') { scrollers.push(a); a.addEventListener('scroll', onScroll, { passive: true }); }
        // Nothing above a fixed box clips the list, and the body is skipped, as a fixed overlay leaves it empty.
        if (cs?.position === 'fixed') break;
      }
    }
    let lo = 0, hi = globalThis.innerHeight ?? 0;
    for (const s of scrollers) { const r = s.getBoundingClientRect(); lo = Math.max(lo, r.top); hi = Math.min(hi, r.bottom); }
    const own = ownScroller();
    if (!(hi > lo) && own) { const r = own.getBoundingClientRect(); return [r.top, r.bottom]; }
    return [lo, hi];
  };
  // The first box with more to show than it holds, since a plain clipping column can be the whole list's height.
  const ownScroller = () => scrollers?.find((s) => s.scrollHeight > s.clientHeight) ?? scrollers?.[0] ?? null;
  // A row that held focus left with the window, so the scroller takes it and the keys keep scrolling the list.
  const keepFocus = () => {
    const s = ownScroller();
    if (!s) return;
    if (!s.hasAttribute?.('tabindex')) s.tabIndex = -1;
    s.focus?.({ preventScroll: true });
  };

  const spacer = (s, h, atTop) => {
    if (!(h > 0)) { s?.remove(); return null; }
    if (!s) {
      s = (container.ownerDocument ?? globalThis.document).createElement('div');
      s.className = 'vrows-gap';
      s.setAttribute('aria-hidden', 'true');
      Object.assign(s.style, { flex: '0 0 100%', gridColumn: '1 / -1', width: '100%', margin: '0', padding: '0', border: '0', pointerEvents: 'none' });
      if (atTop) container.insertBefore(s, container.firstChild); else container.append(s);
    }
    s.style.height = `${h}px`;
    return s;
  };
  const place = () => {
    const { cols, gap } = geo;
    const lines = lineCount();
    const above = Math.floor(start / cols);
    const below = Math.ceil(end / cols);
    top = spacer(top, above > 0 ? span(0, above) - gap : 0, true);
    foot = spacer(foot, below < lines ? span(below, lines) - gap : 0, false);
  };
  const hold = (i, was) => {
    const r = rect(i);
    if (!r || !Number.isFinite(was)) return;
    const d = r.top - was, s = ownScroller();
    if (s && Math.abs(d) >= 0.5) s.scrollTop += d;
  };

  const aim = (ns, ne) => {
    const active = (container.ownerDocument ?? globalThis.document)?.activeElement ?? null;
    let lostFocus = false;
    for (const [i, n] of nodes) if (i < ns || i >= ne) { if (active && n.contains?.(active)) lostFocus = true; n.remove(); nodes.delete(i); }
    const keepA = Math.max(ns, start), keepB = Math.min(ne, end);
    const add = (i, before) => { const n = build(items[i]); nodes.set(i, n); container.insertBefore(n, before); };
    if (keepA < keepB) {
      const anchor = nodes.get(keepA);
      for (let i = ns; i < keepA; i++) add(i, anchor);
      for (let i = keepB; i < ne; i++) add(i, foot);
    } else {
      for (let i = ns; i < ne; i++) add(i, foot);
    }
    start = ns; end = ne;
    place();
    if (lostFocus) keepFocus();
    onAim?.();
  };

  const steer = () => {
    const { cols } = geo;
    const lines = lineCount();
    const origin = (top ?? nodes.get(start))?.getBoundingClientRect().top;
    const [lo, hi] = band();
    if (!Number.isFinite(origin) || !(hi > lo)) { place(); return false; }
    const v0 = lineAt(lo - origin), v1 = lineAt(hi - origin);
    const line = (l) => Math.max(0, Math.min(lines - 1, l));
    const aligned = start % cols === 0 && (end === total || end % cols === 0);
    if (aligned && start <= line(v0 - 1) * cols && end >= Math.min(total, (line(v1 + 1) + 1) * cols)) { place(); return false; }
    const over = Math.max(OVERSCAN_LINES, Math.ceil(((hi - lo) * OVERSCAN) / (pitchOf(v0) || 1)));
    let eye = -1, was = NaN;
    for (const [i, n] of nodes) {
      if (eye >= 0 && i > eye) continue;
      const r = n.getBoundingClientRect();
      if (r.bottom > lo && r.top < hi) { eye = i; was = r.top; }
    }
    aim(line(v0 - over) * cols, Math.min(total, (line(v1 + over) + 1) * cols));
    if (eye < 0 || !nodes.has(eye)) { eye = v0 * cols; was = rect(eye)?.top; }
    learn();
    place();
    hold(eye, was);
    return true;
  };

  function sync({ draw = true, remeasure = false } = {}) {
    if (whole || gone || container.isConnected === false) return;
    if (remeasure || !geo) {
      const g = measure();
      if (!g) { if (!geo) drawAll(); return; }
      if (remeasure && geo) {
        for (const it of items) sized.set?.(it, 0);
        knownSum = 0; known = 0;
      }
      geo = g;
      learn();
    }
    if (!draw) { place(); return; }
    for (let pass = 0; pass < AIM_PASSES && steer(); pass++);
  }

  return {
    container,
    get whole() { return whole; },
    sync,
    dispose() {
      gone = true;
      for (const s of scrollers ?? []) s.removeEventListener('scroll', onScroll);
      scrollers = null;
    },
    range: () => [start, end],
  };
}
