import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { swallowBrowserKey } from './input.js';
import { openTouchEntry } from './touch.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { noticeShown } from './enhancedNotice.js';
import { t } from './textManager.js';

export function quietRenderer(renderer) {
  const noop = () => undefined;
  return new Proxy(renderer ?? {}, {
    get(t, k) {
      if (k === 'canvas') return t.canvas;
      const v = Reflect.get(t, k);
      return typeof v === 'function' ? noop : v;
    },
  });
}

export const PORT_WATCHDOG_MS = 250;

const el = (doc, tag, cls, text) => {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export const centreOf = ([x, y, w, h], ox = 0, oy = 0) => [ox + x + w / 2, oy + y + h / 2];

export const HOLD_REPEAT = Object.freeze({ delay: 400, every: 100, fast: 40, fastAfter: 10 });
export const holdRepeatDelay = (n) => (n <= 0 ? HOLD_REPEAT.delay : n < HOLD_REPEAT.fastAfter ? HOLD_REPEAT.every : HOLD_REPEAT.fast);
export const typedSpinValue = (text) => (/^\s*\d{1,3}\s*$/.test(String(text ?? '')) ? Number(String(text).trim()) : null);

function buttonNode(doc, b, acts, extra = '') {
  const n = el(doc, 'button', `act port-btn${b.primary ? ' primary' : ''}${b.on ? ' on' : ''}${extra}`);
  n.type = 'button';
  n.tabIndex = -1;
  if (b.key) n.append(el(doc, 'span', 'dlg-key', b.key));
  n.append(el(doc, 'span', 'port-btnlabel', b.label));
  if (b.disabled) n.disabled = true;
  if (b.act && !b.disabled) n.dataset.a = String(acts.push(b.act) - 1);
  if (b.title) n.title = b.title;
  return n;
}

function tileNode(doc, t, acts) {
  const n = el(doc, t.act && !t.disabled ? 'button' : 'div', `port-tile${t.on ? ' on' : ''}${t.disabled ? ' off' : ''}${t.wide ? ' wide' : ''}`);
  if (n.tagName === 'BUTTON') { n.type = 'button'; n.tabIndex = -1; n.dataset.a = String(acts.push(t.act) - 1); }
  const pic = el(doc, 'span', 'port-pic');
  if (t.icon) { const img = el(doc, 'img'); img.src = t.icon; img.alt = ''; pic.append(img); }
  else pic.textContent = (t.label ?? '').split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
  n.append(pic);
  if (t.showLabel) {
    const words = el(doc, 'span', 'port-tilewords');
    words.append(el(doc, 'span', 'port-tilename', t.label));
    if (t.sub) words.append(el(doc, 'span', 'port-tilesub', t.sub));
    n.append(words);
  }
  if (t.badge != null && t.badge !== '') n.append(el(doc, 'span', 'port-badge', String(t.badge)));
  n.title = t.sub ? `${t.label} - ${t.sub}` : (t.label ?? '');
  return n;
}

function blockNode(doc, b, acts, canvases) {
  switch (b.type) {
    case 'stats': {
      const n = el(doc, 'dl', 'port-stats');
      for (const [k, v, cls] of b.items) {
        const row = el(doc, 'div', `port-stat${cls ? ` ${cls}` : ''}`);
        row.append(el(doc, 'dt', null, k), el(doc, 'dd', null, v == null || v === '' ? '-' : String(v)));
        n.append(row);
      }
      return n;
    }
    case 'heading': return el(doc, 'h3', 'port-heading', b.text);
    case 'text': {
      const n = el(doc, 'div', `port-text${b.center ? ' center' : ''}${b.scroll ? ' scroll' : ''}`);
      for (const r of b.rows) n.append(el(doc, 'p', null, typeof r === 'string' ? r : (r?.text ?? '')));
      return n;
    }
    case 'actions': {
      const n = el(doc, 'div', `port-actions ${b.layout ?? 'column'}`);
      for (const it of b.items) n.append(buttonNode(doc, it, acts));
      return n;
    }
    case 'chips': {
      const n = el(doc, 'div', 'port-chiprow');
      if (b.label) n.append(el(doc, 'span', 'port-chiplabel', b.label));
      const set = el(doc, 'div', 'port-chips');
      for (const it of b.items) {
        const c = buttonNode(doc, it, acts, ' port-chip');
        if (it.icon) { const img = el(doc, 'img', 'port-chipicon'); img.src = it.icon; img.alt = ''; c.prepend(img); }
        set.append(c);
      }
      n.append(set);
      return n;
    }
    case 'tiles': {
      const n = el(doc, 'div', 'port-tiles-wrap');
      if (b.title) n.append(el(doc, 'h3', 'port-heading', b.title));
      const grid = el(doc, 'div', `port-tiles${b.list ? ' list' : ''} port-scroll`);
      grid.dataset.scrollKey = b.key ?? b.title ?? 'tiles';
      if (b.maxHeight) grid.style.maxHeight = `${b.maxHeight}px`;
      if (!b.items.length) grid.append(el(doc, 'p', 'port-empty', b.empty ?? t('port.empty.nothing', 'Nothing here.')));
      for (const t of b.items) grid.append(tileNode(doc, { ...t, showLabel: b.list || t.showLabel }, acts));
      n.append(grid);
      return n;
    }
    case 'rows': {
      const n = el(doc, 'div', 'port-rows-wrap');
      if (b.title) n.append(el(doc, 'h3', 'port-heading', b.title));
      const list = el(doc, 'div', 'port-rows port-scroll');
      list.dataset.scrollKey = b.key ?? b.title ?? 'rows';
      if (b.maxHeight) list.style.maxHeight = `${b.maxHeight}px`;
      if (!b.items.length) list.append(el(doc, 'p', 'port-empty', b.empty ?? t('port.empty.nothing', 'Nothing here.')));
      for (const r of b.items) {
        const row = el(doc, r.act && !r.disabled ? 'button' : 'div', `port-row${r.on ? ' on' : ''}${r.muted ? ' muted' : ''}`);
        if (row.tagName === 'BUTTON') { row.type = 'button'; row.tabIndex = -1; row.dataset.a = String(acts.push(r.act) - 1); }
        row.append(el(doc, 'span', 'port-rowmark', '\u25c6'));
        const words = el(doc, 'span', 'port-rowwords');
        words.append(el(doc, 'span', 'port-rowname', r.label));
        if (r.sub) words.append(el(doc, 'span', 'port-rowsub', r.sub));
        row.append(words);
        if (r.value != null) row.append(el(doc, 'span', 'port-rowvalue', String(r.value)));
        if (r.hint) row.title = r.hint;
        list.append(row);
      }
      n.append(list);
      return n;
    }
    case 'field': {
      const n = el(doc, 'div', `port-fieldrow${b.active ? ' active' : ''}`);
      if (b.label) n.append(el(doc, 'span', 'port-fieldlabel', b.label));
      const f = el(doc, 'span', 'port-field');
      if (b.active) f.dataset.entry = b.numeric ? 'numeric' : 'text';
      f.append(el(doc, 'span', 'port-fieldvalue', b.value || (b.active ? '' : (b.placeholder ?? ''))));
      if (b.active) f.append(el(doc, 'span', 'port-caret', '_'));
      n.append(f);
      if (b.button) n.append(buttonNode(doc, b.button, acts));
      return n;
    }
    case 'spinner': {
      const n = el(doc, 'div', `port-spin${b.disabled ? ' off' : ''}`);
      n.append(el(doc, 'span', 'port-spinlabel', b.label));
      n.append(buttonNode(doc, { label: '\u2212', act: b.down, disabled: b.disabled }, acts, ' port-spinbtn'));
      if (b.set && !b.disabled) n.append(spinField(doc, b, acts));
      else n.append(el(doc, 'span', 'port-spinvalue', b.disabled ? '-' : String(b.value)));
      n.append(buttonNode(doc, { label: '+', act: b.up, disabled: b.disabled }, acts, ' port-spinbtn'));
      return n;
    }
    case 'check': {
      const n = el(doc, 'div', 'port-spin port-check');
      n.append(el(doc, 'span', 'port-spinlabel', b.label));
      const box = buttonNode(doc, { label: b.on ? '\u2713' : '', on: b.on, act: b.act, title: b.title }, acts, ' port-checkbox');
      box.setAttribute('role', 'checkbox');
      box.setAttribute('aria-checked', b.on ? 'true' : 'false');
      box.setAttribute('aria-label', b.label);
      if (b.title) n.title = b.title;
      n.append(box);
      return n;
    }
    case 'group': {
      const n = el(doc, 'section', `port-group${b.cls ? ` ${b.cls}` : ''}`);
      if (b.title) n.append(el(doc, 'h3', 'port-heading', b.title));
      for (const c of b.blocks) if (c) n.append(blockNode(doc, c, acts, canvases));
      return n;
    }
    case 'cols': {
      const n = el(doc, 'div', `port-cols${b.cls ? ` ${b.cls}` : ''}`);
      n.style.setProperty('--port-cols', b.template ?? `repeat(${b.cols.length}, minmax(0, 1fr))`);
      for (const col of b.cols) {
        const c = el(doc, 'div', 'port-col');
        for (const x of col) if (x) c.append(blockNode(doc, x, acts, canvases));
        n.append(c);
      }
      return n;
    }
    case 'picture': {
      const n = el(doc, 'div', `port-picture${b.cls ? ` ${b.cls}` : ''}`);
      if (b.src) { const img = el(doc, 'img'); img.src = b.src; img.alt = b.alt ?? ''; n.append(img); }
      else n.append(el(doc, 'span', 'port-pictureword', b.alt ?? ''));
      if (b.paint) {
        const cv = el(doc, 'canvas', 'port-picture-animation');
        cv.width = 260;
        cv.height = 110;
        cv.setAttribute('aria-hidden', 'true');
        n.append(cv);
        canvases.push({ cv, paint: b.paint });
      }
      return n;
    }
    case 'canvas': {
      const n = el(doc, 'div', 'port-screen');
      const cv = el(doc, 'canvas', 'port-canvas');
      n.append(cv);
      canvases.push({ cv, paint: b.paint });
      return n;
    }
    case 'iconGrid': {
      const n = el(doc, 'div', 'port-icongrid port-scroll');
      n.dataset.scrollKey = b.key ?? 'icons';
      for (const it of b.items) {
        const c = el(doc, 'button', `port-iconcell${it.on ? ' on' : ''}`);
        c.type = 'button'; c.tabIndex = -1;
        c.dataset.a = String(acts.push(it.act) - 1);
        if (it.icon) { const img = el(doc, 'img'); img.src = it.icon; img.alt = ''; c.append(img); }
        else c.append(el(doc, 'span', 'port-iconnum', String(it.label ?? '')));
        c.title = it.title ?? '';
        n.append(c);
      }
      return n;
    }
    default: return null;
  }
}

function spinField(doc, b, acts) {
  const f = el(doc, 'input', 'port-spinvalue port-spinfield');
  f.type = 'text';
  f.inputMode = 'numeric';
  f.maxLength = 3;
  f.autocomplete = 'off';
  f.defaultValue = String(b.value);
  f.setAttribute('aria-label', b.label);
  if (b.min != null && b.max != null) f.title = `${b.min} to ${b.max}`;
  f.dataset.s = String(acts.push(b.set) - 1);
  return f;
}

const viewSig = (view) => JSON.stringify(view, (k, v) => (typeof v === 'function' ? undefined : v));

export function portWindow(win, spec, doc = globalThis.document) {
  let host = null, winEl = null, body = null, sig = '', acts = [], canvases = [], watchdog = null;
  const scrolls = new Map();
  let hold = null;
  let swallowClick = false;
  const stopHold = () => {
    if (!hold) return;
    clearTimeout(hold.timer);
    if (hold.n > 0) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 0); }
    hold = null;
  };
  const startHold = (pos) => {
    stopHold();
    const h = { pos, n: 0, timer: null };
    const tick = () => {
      if (hold !== h || !host) return;
      let view = null;
      try { view = win.done ? null : spec.view(proxy); } catch { view = null; }
      if (!view) { stopHold(); return; }
      const vs = viewSig(view);
      if (vs !== sig) { sig = vs; render(view); } else acts = collectActs(view);
      const btn = body?.querySelectorAll?.('.port-spinbtn')?.[h.pos] ?? null;
      const fn = btn && !btn.disabled && btn.dataset.a != null ? acts[Number(btn.dataset.a)] : null;
      if (typeof fn !== 'function') { stopHold(); return; }
      fn();
      h.n += 1;
      h.timer = setTimeout(tick, holdRepeatDelay(h.n));
    };
    h.timer = setTimeout(tick, holdRepeatDelay(0));
    hold = h;
  };
  const onRelease = () => stopHold();
  const commitTyped = () => {
    const f = doc.activeElement;
    if (f && host?.contains?.(f) && f.matches?.('input[data-s]')) f.blur();
  };

  const unmount = () => {
    disarmDraw(watchdog);
    watchdog = null;
    stopHold();
    doc.removeEventListener?.('pointerup', onRelease, true);
    doc.removeEventListener?.('pointercancel', onRelease, true);
    globalThis.removeEventListener?.('blur', onRelease);
    if (!host) return;
    try { host.remove(); } catch { }
    host = null; winEl = null; body = null; sig = ''; acts = []; canvases = [];
  };

  const mount = () => {
    injectEnhancedStyle(doc);
    injectEnhancedFonts(doc);
    host = el(doc, 'div', `port-host port-${spec.kind}`);
    const shell = el(doc, 'div', 'px-home px-over port-shell');
    winEl = el(doc, 'section', 'px-win port-win');
    winEl.setAttribute('role', 'dialog');
    body = el(doc, 'div', 'port-inner');
    winEl.append(body);
    shell.append(winEl);
    host.append(shell);
    host.addEventListener('pointerdown', (e) => {
      if (e.target.closest?.('button')) e.preventDefault();
      e.stopPropagation();
      const spin = e.target.closest?.('.port-spinbtn[data-a]');
      if (spin && !spin.disabled && (e.button ?? 0) === 0) {
        startHold([...body.querySelectorAll('.port-spinbtn')].indexOf(spin));
        spin.addEventListener('pointerup', onRelease, { once: true });
        spin.addEventListener('pointercancel', onRelease, { once: true });
      }
    });
    doc.addEventListener?.('pointerup', onRelease, true);
    doc.addEventListener?.('pointercancel', onRelease, true);
    globalThis.addEventListener?.('blur', onRelease);
    host.addEventListener('change', (e) => {
      const f = e.target.closest?.('input[data-s]');
      if (!f) return;
      const v = typedSpinValue(f.value);
      const fn = acts[Number(f.dataset.s)];
      if (v == null || typeof fn !== 'function') { f.value = f.defaultValue; return; }
      fn(v);
      sig = '';
    });
    host.addEventListener('keydown', (e) => {
      const f = e.target.closest?.('input[data-s]');
      if (!f) return;
      e.stopPropagation();
      swallowBrowserKey(e);
      if (e.key === 'Enter') { e.preventDefault(); f.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); f.value = f.defaultValue; f.blur(); }
    });
    host.addEventListener('click', (e) => {
      if (swallowClick) { swallowClick = false; e.stopPropagation(); return; }
      const typed = e.target.closest?.('.port-field[data-entry]');
      if (typed && openTouchEntry({ numeric: typed.dataset.entry === 'numeric' })) { e.stopPropagation(); return; }
      const b = e.target.closest?.('[data-a]');
      e.stopPropagation();
      if (b && !b.disabled) commitTyped();
      if (noticeShown(win)) { win.click?.(-1, -1); return; }
      if (!b || b.disabled) return;
      const fn = acts[Number(b.dataset.a)];
      if (typeof fn === 'function') fn();
    });
    host.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    doc.body.append(host);
  };

  const render = (view) => {
    for (const s of body.querySelectorAll('[data-scroll-key]')) scrolls.set(s.dataset.scrollKey, s.scrollTop);
    const fieldsOf = () => [...body.querySelectorAll('input[data-s]')];
    const had = doc.activeElement;
    const fi = had ? fieldsOf().indexOf(had) : -1;
    const kept = fi >= 0 ? { value: had.value, dirty: had.value !== had.defaultValue, a: had.selectionStart, b: had.selectionEnd } : null;
    body.replaceChildren();
    acts = [];
    canvases = [];
    winEl.className = `px-win port-win size-${view.size ?? 'medium'}`;
    const head = el(doc, 'header', 'port-head');
    const titles = el(doc, 'div', 'port-titles');
    titles.append(el(doc, 'h2', 'port-title', view.title ?? ''));
    if (view.sub) titles.append(el(doc, 'span', 'port-sub', view.sub));
    head.append(titles);
    const main = el(doc, 'div', 'port-body');
    main.dataset.scrollKey = `body:${view.title ?? ''}`;
    for (const b of view.blocks ?? []) { const n = b && blockNode(doc, b, acts, canvases); if (n) main.append(n); }
    body.append(head, main);
    if (view.foot?.length) {
      const foot = el(doc, 'footer', 'port-foot');
      for (const f of view.foot) foot.append(buttonNode(doc, f, acts));
      body.append(foot);
    }
    for (const s of body.querySelectorAll('[data-scroll-key]')) {
      const v = scrolls.get(s.dataset.scrollKey);
      if (v) s.scrollTop = v;
    }
    const nf = kept ? fieldsOf()[fi] : null;
    if (nf) {
      if (kept.dirty) nf.value = kept.value;
      nf.focus?.({ preventScroll: true });
      try { nf.setSelectionRange?.(kept.a, kept.b); } catch { }
    }
  };

  const collectActs = (view) => {
    const out = [];
    const walk = (b) => {
      if (!b) return;
      switch (b.type) {
        case 'actions': case 'chips': for (const it of b.items) if (it.act && !it.disabled) out.push(it.act); return;
        case 'tiles': for (const t of b.items) if (t.act && !t.disabled) out.push(t.act); return;
        case 'rows': for (const r of b.items) if (r.act && !r.disabled) out.push(r.act); return;
        case 'field': if (b.button?.act && !b.button.disabled) out.push(b.button.act); return;
        case 'check': if (b.act) out.push(b.act); return;
        case 'spinner': if (!b.disabled) { if (b.down) out.push(b.down); if (b.set) out.push(b.set); if (b.up) out.push(b.up); } return;
        case 'iconGrid': for (const it of b.items) out.push(it.act); return;
        case 'group': for (const c of b.blocks) walk(c); return;
        case 'cols': for (const col of b.cols) for (const c of col) walk(c); return;
        default:
      }
    };
    for (const b of view.blocks ?? []) walk(b);
    for (const f of view.foot ?? []) if (f.act && !f.disabled) out.push(f.act);
    return out;
  };

  const draw = (renderer, canvas, font, ...rest) => {
    try { win.draw(quietRenderer(renderer), canvas, font, ...rest); } catch (e) { console.warn(`[port] ${spec.kind}: the classic draw threw`, e); }
    if (win.done) { unmount(); return; }
    let view = null;
    try { view = spec.view(proxy); } catch (e) { console.warn(`[port] ${spec.kind}: the view threw`, e); }
    if (!view) { unmount(); return; }
    if (!host) mount();
    const s = viewSig(view);
    if (s !== sig) { sig = s; render(view); } else acts = collectActs(view);
    for (const c of canvases) { try { c.paint?.(c.cv); } catch { } }
    disarmDraw(watchdog);
    watchdog = armDrawWatchdog(PORT_WATCHDOG_MS, unmount);
  };

  win.inPort = true;
  const proxy = new Proxy(win, {
    get(t, k, r) {
      if (k === 'draw') return draw;
      if (k === 'done') { const d = Reflect.get(t, k, r); if (d) unmount(); return d; }
      if (k === 'dispose') return (...a) => { unmount(); return t.dispose?.apply(r, a); };
      if (k === '__port') return spec.kind;
      return Reflect.get(t, k, r);
    },
  });
  return proxy;
}
