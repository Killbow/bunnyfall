import { injectEnhancedStyle } from './enhancedStyle.js';
import { inClassicScope } from './enhancedScope.js';
import { replayClick } from './enhancedDialog.js';
import { nativeMetrics } from './nativePanel.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';

export const PICKER_WATCHDOG_MS = 150;

let active = null;

const el = (doc, tag, cls, text) => {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

export function closeEnhancedPicker() {
  if (!active) return;
  disarmDraw(active.watchdog);
  try { active.shell.remove(); } catch { }
  active = null;
}

export function pickRow(a, index, geo) {
  const p = a.picker;
  if (!p || index < 0 || index >= p.items.length) return false;
  const rows = p.rowsDisplayed;
  if (index < p.scrollIndex || index >= p.scrollIndex + rows) p.scrollIndex = Math.max(0, Math.min(index, p.items.length - rows));
  const rh = p.rowHeight(p.pickerFont ?? p._font);
  const row = index - p.scrollIndex;
  const vx = geo.x + geo.list[0] + 10;
  const vy = geo.y + geo.list[1] + row * rh + Math.max(1, Math.floor(rh / 2));
  replayClick(a.canvas, a.m, vx, vy);
  return replayClick(a.canvas, a.m, vx, vy);
}

function build(doc, picker, geo) {
  injectEnhancedStyle(doc);
  const shell = el(doc, 'div', 'dlg-shell pick-shell');
  const win = el(doc, 'section', 'dlg-win px-win pick-win');
  win.setAttribute('role', 'listbox');
  const list = el(doc, 'div', 'pick-list');
  const rows = picker.items.map((label, i) => {
    const b = el(doc, 'button', 'pick-row');
    b.type = 'button';
    b.tabIndex = -1;
    b.append(el(doc, 'span', 'pick-mark', '\u25c6'), el(doc, 'span', 'pick-label', String(label ?? '')));
    if (i < 9) b.append(el(doc, 'span', 'pick-num', String(i + 1)));
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('click', (e) => { e.stopPropagation(); if (!active || active.spent) return; active.spent = true; pickRow(active, i, geo); closeEnhancedPicker(); });
    list.append(b);
    return b;
  });
  const acts = el(doc, 'footer', 'dlg-acts');
  if (picker.allowCancel) {
    const cancel = el(doc, 'button', 'dlg-btn');
    cancel.type = 'button';
    cancel.tabIndex = -1;
    cancel.append(el(doc, 'span', 'dlg-key', 'Esc'), el(doc, 'span', 'dlg-label', 'Cancel'));
    cancel.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    cancel.addEventListener('click', (e) => { e.stopPropagation(); if (!active || active.spent) return; active.spent = true; replayClick(active.canvas, active.m, 1, 1); closeEnhancedPicker(); });
    acts.append(cancel);
  }
  win.append(list, acts);
  shell.append(win);
  shell.addEventListener('pointerdown', (e) => { if (e.target === shell) e.stopPropagation(); });
  doc.body.append(shell);
  return { shell, list, rows };
}

export function drawEnhancedPicker(picker, renderer, canvas, geo, doc = globalThis.document) {
  if (!doc?.body || inClassicScope() || !picker?.items) return false;
  const sig = JSON.stringify(picker.items);
  if (active && (active.picker !== picker || active.sig !== sig)) closeEnhancedPicker();
  if (!active) {
    let built = null;
    try { built = build(doc, picker, geo); } catch { return false; }
    active = { picker, sig, ...built };
  }
  active.canvas = renderer?.canvas ?? (canvas?.getBoundingClientRect ? canvas : active.canvas);
  active.m = nativeMetrics(canvas);
  const sel = picker.selectedIndex;
  if (active.sel !== sel) {
    active.rows[active.sel]?.classList.remove('on');
    active.rows[sel]?.classList.add('on');
    active.rows[sel]?.scrollIntoView?.({ block: 'nearest' });
    active.sel = sel;
  }
  disarmDraw(active.watchdog);
  active.watchdog = armDrawWatchdog(PICKER_WATCHDOG_MS, closeEnhancedPicker);
  return true;
}
