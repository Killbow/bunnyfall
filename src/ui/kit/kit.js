// The kit: the shared pieces every window is built from. Each builder returns plain DOM wearing the role classes
// (ui/kit/roles.js), so the worn theme dresses it; none of them knows a colour, a theme's name or a game rule.
// See docs/UI.md for the guide.

import { UI } from './roles.js';
import { openLayer } from './layerStack.js';
import { play, mountMotion } from './motion.js';
import { mountKitStyle } from './kitCss.js';
import { t } from '../textManager.js';

// A small element builder: h('button', { class: 'ui-btn', onclick }, 'Words', child).
export function h(tag, props = null, ...kids) {
  const doc = (props && props.doc) || globalThis.document;
  const n = doc.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false || k === 'doc') continue;
      if (k === 'class') n.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
      else if (k === 'data') for (const [d, dv] of Object.entries(v)) { if (dv != null) n.dataset[d] = String(dv); }
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k in n && k !== 'list' && k !== 'form') { try { n[k] = v; } catch { n.setAttribute(k, String(v)); } }
      else n.setAttribute(k, v === true ? '' : String(v));
    }
  }
  add(n, kids);
  return n;
}
function add(n, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    n.append(k.nodeType ? k : n.ownerDocument.createTextNode(String(k)));
  }
  return n;
}

export function mountKit(doc = globalThis.document) { mountKitStyle(doc); mountMotion(doc); }

// ── Buttons ──────────────────────────────────────────────────────────────────────────────────────────────────────
// A button. One primary a window; danger for a press that costs. A promise returned by onPress holds the button
// busy until it settles, so one press sends one request. `hint` is a key or pad hint shown before the label;
// `title` says why it does what it does, or why it cannot be pressed.
/** @param {{ label: string, kind?: 'primary' | 'danger' | 'quiet' | null, onPress?: (e: Event, btn: HTMLButtonElement) => (void | Promise<any>), hint?: string | null, title?: string | null, disabled?: boolean, doc?: Document | null, className?: string }} o */
export function uiButton({ label, kind = null, onPress = null, hint = null, title = null, disabled = false, doc = null, className = '' } = {}) {
  const d = doc ?? globalThis.document;
  const btn = h('button', { doc: d, type: 'button', class: [UI.btn, kind ? `ui-btn--${kind}` : '', className], title, disabled },
    hint ? h('span', { doc: d, class: UI.key }, hint) : null, h('span', { doc: d, class: 'ui-btn-label' }, label));
  if (onPress) {
    btn.addEventListener('click', (e) => {
      if (btn.disabled || btn.getAttribute('aria-busy') === 'true') return;
      let out;
      try { out = onPress(e, btn); } catch (err) { play(btn, 'shake'); throw err; }
      if (out && typeof out.then === 'function') holdBusy(btn, out);
    });
  }
  return btn;
}

// Holds a control busy while a request is out: no second press, no success shown before the answer.
export function holdBusy(btn, promise) {
  btn.setAttribute('aria-busy', 'true');
  const done = (ok) => {
    btn.removeAttribute('aria-busy');
    if (!ok && btn.isConnected) play(btn, 'shake');
  };
  return Promise.resolve(promise).then((v) => { done(v !== false); return v; }, (e) => { done(false); throw e; });
}

export const setLabel = (btn, label) => { const s = btn.querySelector('.ui-btn-label'); if (s) s.textContent = label; else btn.textContent = label; };

// ── Windows ──────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * A window's DOM: head (title, optional tabs, close), body, optional foot. It is not shown: openWindow shows it.
 * @returns {{ node: HTMLElement, head: HTMLElement, body: HTMLElement, foot: HTMLElement | null, titleEl: HTMLElement,
 *   closeBtn: HTMLButtonElement | null, setTitle: (s: string) => void }}
 */
export function uiWindow({ title = '', sub = null, body = null, foot = null, size = 'md', onClose = null, id = null,
  className = '', closeLabel = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  const titleEl = h('h2', { doc: d, class: UI.title }, title);
  const closeBtn = onClose ? h('button', { doc: d, type: 'button', class: UI.close, 'aria-label': closeLabel ?? t('kit.close', 'Close'),
    title: t('kit.close.title', 'Close (Esc)'), onclick: () => onClose('button') }, '✕') : null;
  const head = h('header', { doc: d, class: UI.head }, titleEl, sub ? h('p', { doc: d, class: UI.sub }, sub) : null, closeBtn);
  const bodyEl = h('div', { doc: d, class: UI.body }, body);
  const footEl = foot ? h('footer', { doc: d, class: UI.foot }, foot) : null;
  const node = h('section', { doc: d, id, class: [UI.window, className], data: { size } }, head, bodyEl, footEl);
  if (title) node.setAttribute('aria-label', title);
  return { node, head, body: bodyEl, foot: footEl, titleEl, closeBtn, setTitle: (s) => { titleEl.textContent = s; node.setAttribute('aria-label', s); } };
}

/**
 * Builds a window and stands it over the game. Closing it (the close button, Escape, the controller's back, or
 * close()) removes it, gives focus back and calls onClose once. It takes uiWindow's options as well as its own.
 * @param {Record<string, any>} [opts]
 */
export function openWindow({ modal = false, outside = false, onClose = null, motion = 'pop', focus = null, rung, host = null, doc = null, ...win } = {}) {
  const d = doc ?? globalThis.document;
  mountKit(d);
  let handle = null;
  const w = uiWindow({ ...win, doc: d, onClose: (why) => handle?.close(why) });
  const shell = h('div', { doc: d, class: UI.layer }, w.node);
  handle = openLayer({ node: shell, host, modal, outside, rung, motion, focus, onClose });
  return { ...w, shell, close: handle.close, isOpen: handle.isOpen, toFront: handle.toFront };
}

// ── Dialogs ──────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Asks a yes or no and resolves true or false. Escape, the controller's back and a press outside answer no.
 * A danger dialog puts focus on the safe answer.
 */
export function confirmDialog({ title = null, text = '', detail = null, confirm = null, cancel = null, danger = false, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  return new Promise((resolve) => {
    let answer = false, win = null;
    const yes = uiButton({ doc: d, label: confirm ?? t('kit.confirm', 'Confirm'), kind: danger ? 'danger' : 'primary', onPress: () => { answer = true; win.close('answered'); } });
    const no = uiButton({ doc: d, label: cancel ?? t('kit.cancel', 'Cancel'), onPress: () => win.close('answered') });
    win = openWindow({
      doc: d, modal: true, rung: 'system', size: 'sm', title: title ?? t('kit.confirm.title', 'Are you sure?'),
      body: [h('p', { doc: d, class: 'ui-text' }, text), detail ? h('p', { doc: d, class: UI.note, data: { kind: danger ? 'danger' : null } }, detail) : null],
      foot: [no, yes], focus: danger ? no : yes, onClose: () => { resolve(answer); },
    });
    win.node.setAttribute('role', 'alertdialog');
  });
}

// Says one thing and waits for it to be read. (A question stands above whatever asked it: the top rung.)
export function alertDialog({ title = null, text = '', ok = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  return new Promise((resolve) => {
    let win = null;
    const btn = uiButton({ doc: d, label: ok ?? t('kit.ok', 'OK'), kind: 'primary', onPress: () => win.close('answered') });
    win = openWindow({ doc: d, modal: true, rung: 'system', size: 'sm', title: title ?? t('kit.notice', 'Notice'), body: h('p', { doc: d }, text), foot: btn, focus: btn, onClose: () => { resolve(); } });
  });
}

// Asks for a line of text; resolves the text, or null when dismissed.
export function promptDialog({ title = null, text = '', value = '', placeholder = '', confirm = null, cancel = null, maxLength = 200, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  return new Promise((resolve) => {
    let out = null, win = null;
    const input = uiInput({ doc: d, value, placeholder, maxLength });
    const send = () => { out = input.value; win.close('answered'); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
    const yes = uiButton({ doc: d, label: confirm ?? t('kit.ok', 'OK'), kind: 'primary', onPress: send });
    const no = uiButton({ doc: d, label: cancel ?? t('kit.cancel', 'Cancel'), onPress: () => win.close('answered') });
    win = openWindow({ doc: d, modal: true, rung: 'system', size: 'sm', title: title ?? t('kit.prompt', 'Enter a value'),
      body: [text ? h('p', { doc: d }, text) : null, input], foot: [no, yes], focus: input, onClose: () => { resolve(out); } });
  });
}

// ── Panels, text, states ─────────────────────────────────────────────────────────────────────────────────────────
export function uiPanel({ heading = null, note = null, doc = null, className = '' } = {}, ...kids) {
  const d = doc ?? globalThis.document;
  return h('section', { doc: d, class: [UI.panel, className] },
    heading ? h('h3', { doc: d, class: UI.heading }, heading) : null, note ? h('p', { doc: d, class: UI.note }, note) : null, kids);
}
export const uiNote = (text, kind = null, doc = null) => h('p', { doc: doc ?? globalThis.document, class: UI.note, data: { kind } }, text);
export const uiChip = (text, kind = null, doc = null) => h('span', { doc: doc ?? globalThis.document, class: UI.chip, data: { kind } }, text);
export const uiKey = (text, doc = null) => h('kbd', { doc: doc ?? globalThis.document, class: UI.key }, text);

// What a list says when it holds nothing, and what to do about it.
export function uiEmpty(title, hint = null, doc = null) {
  const d = doc ?? globalThis.document;
  return h('div', { doc: d, class: UI.empty, role: 'status' }, h('strong', { doc: d }, title), hint ? h('span', { doc: d }, hint) : null);
}
export function uiLoading(text = null, doc = null) {
  const d = doc ?? globalThis.document;
  return h('div', { doc: d, class: UI.loading, role: 'status', 'aria-live': 'polite' }, text ?? t('kit.loading', 'Loading…'));
}
// What a window says when its data did not arrive. With onRetry it carries one Try again button.
export function uiError(title, { hint = null, onRetry = null, retryLabel = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  const retry = onRetry ? uiButton({ doc: d, label: retryLabel ?? t('kit.retry', 'Try again'), onPress: onRetry }) : null;
  return h('div', { doc: d, class: UI.empty, role: 'alert', data: { kind: 'error' } },
    h('strong', { doc: d }, title), hint ? h('span', { doc: d }, hint) : null, retry);
}
// Holds an empty, loading or error state inside a list or a grid, across every column.
export function uiListState(node, tag = 'li', doc = null) {
  return h(tag, { doc: doc ?? globalThis.document, class: UI.listState }, node);
}

// ── Tabs ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * @param {object} o
 * @param {{ id: string, label: string, count?: number | string, title?: string }[]} o.tabs
 * @param {string} [o.value] @param {(id: string) => void} [o.onChange]
 * @param {string | null} [o.label] what the tab list is called, for a screen reader
 * @param {Document | null} [o.doc]
 * @returns {{ node: HTMLElement, value: () => string, set: (id: string, silent?: boolean) => void, setCount: (id: string, n: any) => void }}
 */
export function uiTabs({ tabs = [], value = null, onChange = null, label = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  let at = value ?? tabs[0]?.id ?? null;
  const btns = new Map();
  const node = h('div', { doc: d, class: UI.tabs, role: 'tablist', 'aria-label': label });
  const paint = () => { for (const [id, b] of btns) { const on = id === at; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; } };
  const set = (id, silent = false) => { if (!btns.has(id) || id === at) return; at = id; paint(); if (!silent) onChange?.(id); };
  for (const tab of tabs) {
    const b = h('button', { doc: d, type: 'button', class: UI.tab, role: 'tab', title: tab.title, onclick: () => set(tab.id) },
      tab.label, tab.count != null ? h('span', { doc: d, class: 'ui-count' }, tab.count) : null);
    btns.set(tab.id, b);
    node.append(b);
  }
  node.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const ids = [...btns.keys()];
    const next = ids[(ids.indexOf(at) + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    e.preventDefault(); set(next); btns.get(next)?.focus();
  });
  paint();
  return { node, value: () => at, set, setCount: (id, n) => { const c = btns.get(id)?.querySelector('.ui-count'); if (c) c.textContent = String(n); } };
}

// ── Fields ───────────────────────────────────────────────────────────────────────────────────────────────────────
export function uiInput({ value = '', placeholder = '', type = 'text', maxLength = null, onInput = null, multiline = false, name = null, doc = null, label = null } = {}) {
  const d = doc ?? globalThis.document;
  const n = h(multiline ? 'textarea' : 'input', { doc: d, class: UI.input, placeholder, name, 'aria-label': label, autocomplete: 'off', spellcheck: false });
  if (!multiline) n.type = type;
  if (maxLength) n.maxLength = maxLength;
  n.value = value ?? '';
  if (onInput) n.addEventListener('input', () => onInput(n.value, n));
  return n;
}
export function uiField(label, control, note = null, doc = null) {
  const d = doc ?? globalThis.document;
  return h('label', { doc: d, class: UI.field }, h('span', { doc: d, class: UI.label }, label), control, note ? h('span', { doc: d, class: UI.note }, note) : null);
}
export function uiSelect({ options = [], value = null, onChange = null, label = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  const n = h('select', { doc: d, class: [UI.input, UI.select], 'aria-label': label });
  for (const o of options) n.append(h('option', { doc: d, value: o.value }, o.label ?? o.value));
  if (value != null) n.value = value;
  if (onChange) n.addEventListener('change', () => onChange(n.value, n));
  return n;
}
export function uiCheck({ label, checked = false, onChange = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  const box = h('input', { doc: d, type: 'checkbox' });
  box.checked = !!checked;
  if (onChange) box.addEventListener('change', () => onChange(box.checked, box));
  return h('label', { doc: d, class: UI.check }, box, h('span', { doc: d }, label));
}

// ── Lists ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function uiRow({ label, note = null, value = null, onPress = null, selected = false, title = null, doc = null, lead = null } = {}) {
  const d = doc ?? globalThis.document;
  const n = h(onPress ? 'button' : 'div', { doc: d, class: [UI.row, selected ? 'on' : ''], title },
    lead, h('span', { doc: d, class: 'ui-row-main' }, label),
    note != null ? h('span', { doc: d, class: 'ui-row-note' }, note) : null, value != null ? h('span', { doc: d, class: 'ui-row-value' }, value) : null);
  if (onPress) { n.type = 'button'; n.addEventListener('click', (e) => onPress(e, n)); }
  return n;
}

// A list that can be searched, sorted and filtered, and that says so when it is empty. Giving `text` (what a
// search reads of an item) shows the search field; `empty` is said when there is nothing at all.
/**
 * @param {{ items?: any[], render: (item: any) => HTMLElement, text?: ((item: any) => string) | null, sorts?: { id: string, label: string, by: (a: any, b: any) => number }[] | null, filters?: { id: string, label: string, test: (item: any) => boolean }[] | null, empty?: string | null, emptyHint?: string | null, placeholder?: string | null, doc?: Document | null }} o
 * @returns {{ node: HTMLElement, list: HTMLElement, set: (items: any[]) => void, refresh: () => void, shown: () => any[] }}
 */
export function uiList({ items = [], render, text = null, sorts = null, filters = null, empty = null, emptyHint = null, placeholder = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  let all = items, query = '', sortId = sorts?.[0]?.id ?? null, filterId = filters?.[0]?.id ?? null, shown = [];
  const list = h('div', { doc: d, class: UI.list, role: 'list' });
  const search = text ? uiInput({ doc: d, type: 'search', placeholder: placeholder ?? t('kit.search', 'Search'), label: placeholder ?? t('kit.search', 'Search'), onInput: (v) => { query = v.trim().toLowerCase(); refresh(); } }) : null;
  if (search) search.classList.add(UI.search);
  const sortSel = sorts?.length > 1 ? uiSelect({ doc: d, label: t('kit.sort', 'Sort by'), options: sorts.map((s) => ({ value: s.id, label: s.label })), value: sortId, onChange: (v) => { sortId = v; refresh(); } }) : null;
  const filterTabs = filters?.length > 1 ? uiTabs({ doc: d, tabs: filters, value: filterId, onChange: (v) => { filterId = v; refresh(); } }) : null;
  const tools = (search || sortSel || filterTabs) ? h('div', { doc: d, class: UI.bar }, filterTabs?.node, search, sortSel) : null;
  if (search) search.style.flex = '1 1 160px';
  if (sortSel) sortSel.style.width = 'auto';
  function refresh() {
    const f = filters?.find((x) => x.id === filterId);
    const s = sorts?.find((x) => x.id === sortId);
    shown = all.filter((it) => (!f?.test || f.test(it)) && (!query || String(text(it) ?? '').toLowerCase().includes(query)));
    if (s?.by) shown = [...shown].sort(s.by);
    list.replaceChildren();
    if (!shown.length) {
      list.append(all.length ? uiEmpty(t('kit.nomatch', 'Nothing matches.'), t('kit.nomatch.hint', 'Try another search or filter.'), d)
        : uiEmpty(empty ?? t('kit.empty', 'Nothing here yet.'), emptyHint, d));
      return;
    }
    for (const it of shown) { const n = render(it); if (n) { if (!n.getAttribute('role')) n.setAttribute('role', 'listitem'); list.append(n); } }
  }
  refresh();
  const node = h('div', { doc: d, class: UI.stack }, tools, list);
  node.style.minHeight = '0';
  return { node, list, set: (next) => { all = next ?? []; refresh(); }, refresh, shown: () => shown };
}

// ── Meters ───────────────────────────────────────────────────────────────────────────────────────────────────────
// A bar. kind names a meaning (health, magicka, fatigue, ok, warn, danger), never a colour.
export function uiMeter({ value = 0, max = 1, kind = null, label = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  const fill = h('span', { doc: d, class: UI.fill });
  const node = h('div', { doc: d, class: UI.meter, role: 'progressbar', 'aria-label': label, data: { kind } }, fill);
  const set = (v, m = max) => {
    const f = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0;
    node.style.setProperty('--ui-meter', String(f));
    node.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  };
  node.setAttribute('aria-valuemin', '0'); node.setAttribute('aria-valuemax', '100');
  set(value, max);
  return { node, set };
}

// ── Tooltips ─────────────────────────────────────────────────────────────────────────────────────────────────────
const TIP_GAP = 10;
function placeNear(node, x, y, win) {
  const w = node.offsetWidth, hgt = node.offsetHeight;
  const vw = win.innerWidth, vh = win.innerHeight;
  node.style.left = `${Math.max(8, Math.min(x, vw - w - 8))}px`;
  node.style.top = `${Math.max(8, y + hgt + 8 > vh ? y - hgt - TIP_GAP * 2 : y)}px`;
}

/**
 * Gives an element a tooltip, shown under the pointer and at keyboard or pad focus.
 * @param {HTMLElement} el
 * @param {string | (() => (string | { title?: string, text?: string } | HTMLElement | null))} content
 * @returns {() => void} Takes the tooltip off.
 */
export function attachTip(el, content) {
  const doc = el.ownerDocument, win = doc.defaultView ?? globalThis;
  let tip = null;
  const hide = () => { tip?.remove(); tip = null; };
  const show = (x, y) => {
    const c = typeof content === 'function' ? content() : content;
    if (c == null || c === '') return hide();
    if (!tip) { mountKit(doc); tip = h('div', { doc, class: UI.tip, role: 'tooltip' }); doc.body.append(tip); }
    tip.replaceChildren();
    if (c.nodeType) tip.append(c);
    else if (typeof c === 'object') add(tip, [c.title ? h('strong', { doc }, c.title) : null, c.text ?? '']);
    else tip.textContent = String(c);
    placeNear(tip, x, y, win);
  };
  const onMove = (e) => show(e.clientX + TIP_GAP, e.clientY + TIP_GAP * 1.6);
  const onFocus = () => { const r = el.getBoundingClientRect(); show(r.left, r.bottom + 4); };
  el.addEventListener('pointerenter', onMove);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', hide);
  el.addEventListener('pointerdown', hide);
  el.addEventListener('focus', onFocus);
  el.addEventListener('blur', hide);
  return () => {
    hide();
    el.removeEventListener('pointerenter', onMove); el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', hide); el.removeEventListener('pointerdown', hide);
    el.removeEventListener('focus', onFocus); el.removeEventListener('blur', hide);
  };
}

// ── Context menus ────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Opens a menu at a point or under an element. Escape, the controller's back, a press outside or a choice closes it.
 * @param {object} o
 * @param {{ label: string, onPress?: () => void, kind?: 'danger', disabled?: boolean, note?: string, title?: string }[]} o.items
 * @param {{ x: number, y: number }} [o.at] @param {HTMLElement} [o.anchor] @param {string | null} [o.label]
 * @param {Document | null} [o.doc]
 */
export function openMenu({ items = [], at = null, anchor = null, label = null, doc = null } = {}) {
  const d = doc ?? anchor?.ownerDocument ?? globalThis.document;
  mountKit(d);
  const win = d.defaultView ?? globalThis;
  let handle = null;
  const node = h('div', { doc: d, class: UI.menu, role: 'menu', 'aria-label': label });
  for (const it of items) {
    if (!it) continue;
    if (it.rule) { node.append(h('hr', { doc: d, class: UI.rule })); continue; }
    node.append(h('button', { doc: d, type: 'button', class: UI.menuItem, role: 'menuitem', disabled: !!it.disabled, title: it.title, data: { kind: it.kind },
      onclick: () => { handle.close('picked'); it.onPress?.(); } }, h('span', { doc: d }, it.label), it.note ? h('span', { doc: d, class: 'ui-row-note' }, it.note) : null));
  }
  node.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = [...node.querySelectorAll('button:not(:disabled)')];
    if (!rows.length) return;
    const i = rows.indexOf(d.activeElement);
    e.preventDefault();
    rows[(i + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length].focus();
  });
  handle = openLayer({ node, rung: 'menu', outside: true, anchor, focus: 'button:not(:disabled)', motion: null });
  const r = anchor?.getBoundingClientRect();
  placeNear(node, at?.x ?? r?.left ?? 8, at?.y ?? (r ? r.bottom + 2 : 8), win);
  play(node, 'rise');
  return handle;
}

// ── Toasts ───────────────────────────────────────────────────────────────────────────────────────────────────────
// A passing notice. kind: ok, warn, danger or none. Say what happened, after it happened.
export const TOAST_MAX = 4;
export function toast(text, { kind = null, ms = 3600, title = null, doc = null } = {}) {
  const d = doc ?? globalThis.document;
  if (!d?.body) return () => {};
  mountKit(d);
  let tray = d.querySelector('.ui-toasts');
  if (!tray) { tray = h('div', { doc: d, class: 'ui-toasts', 'aria-live': 'polite' }); d.body.append(tray); }
  const node = h('div', { doc: d, class: UI.toast, role: 'status', data: { kind } }, title ? h('strong', { doc: d }, title) : null, h('span', { doc: d }, text));
  // The same words said again replace the last; no more than TOAST_MAX stand at once.
  for (const old of [...tray.children]) if (old.textContent === node.textContent) old.remove();
  tray.append(node);
  while (tray.childElementCount > TOAST_MAX) tray.firstElementChild.remove();
  play(node, 'slide-in');
  let gone = false;
  const drop = () => { if (gone) return; gone = true; play(node, 'fade-out', { keep: true }).then(() => { node.remove(); if (!tray.childElementCount) tray.remove(); }); };
  (d.defaultView ?? globalThis).setTimeout(drop, ms);
  return drop;
}

export { UI, play, openLayer };
export { mountSheet } from './kitCss.js';
