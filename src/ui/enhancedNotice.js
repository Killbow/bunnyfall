import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { isEnhanced, isEnhancedPlus } from './uiSkin.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';
import { placeHudPieces } from './hudPlacer.js';

export const ENHANCED_NOTICE_ID = 'enhanced-notice';
export const NOTICE_SLIDE_MS = 260;  import { TOAST_FADE_MS } from './enhancedFrame.js'; export { TOAST_FADE_MS };
export const NOTICE_WATCHDOG_MS = 400;
export const NOTICE_HINT = 'click or press a key';

let stack = null;
const panels = new Map();
let schedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
let cancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };
export function _setNoticeClockForTests(s, c) { schedule = s ?? schedule; cancel = c ?? cancel; }

function buildStack(doc) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const root = doc.createElement('div');
  root.id = ENHANCED_NOTICE_ID;
  root.className = 'notice-stack';
  root.setAttribute('aria-live', 'polite');
  doc.body.append(root);
  placeHudPieces(doc);
  return root;
}

function buildPanel(doc, key, toast = false, hint = undefined) {
  const host = doc.createElement('div');
  host.className = toast ? 'notice notice-toast' : 'notice';
  host.dataset.owner = key;
  const body = doc.createElement('div');
  body.className = 'notice-body';
  host.append(body);
  const caption = toast ? false : (hint === undefined ? NOTICE_HINT : hint);
  let hintNode = null;
  if (caption) {
    hintNode = doc.createElement('div');
    hintNode.className = 'notice-hint';
    hintNode.textContent = String(caption);
    host.append(hintNode);
  }
  const firstToast = !toast && typeof stack.insertBefore === 'function'
    ? (stack.children ? [...stack.children].find((c) => c.className?.includes?.('notice-toast')) : null) : null;
  if (firstToast) stack.insertBefore(host, firstToast); else stack.append(host);
  void host.offsetWidth;
  host.className = toast ? 'notice notice-toast notice-in' : 'notice notice-in';
  return { host, body, hintNode, rows: [], last: {}, watchdog: null, toast, key };
}

function paintRow(doc, node, row) {
  const rec = typeof row === 'string' ? { text: row } : (row ?? {});
  const cls = `notice-row${rec.center ? ' center' : ''}${rec.highlight ? ' highlight' : ''}${Array.isArray(rec.cells) ? ' cells' : ''}${rec.cls ? ` ${rec.cls}` : ''}`;
  if (node.className !== cls) node.className = cls;
  if (Array.isArray(rec.cells)) {
    const want = rec.cells.map((c) => c?.text ?? '');
    const have = node.children ?? [];
    while (have.length < want.length) { const s = doc.createElement('span'); s.className = 'notice-cell'; node.append(s); }
    for (let i = 0; i < have.length; i++) {
      const s = have[i];
      const t = want[i] ?? '';
      if (s.style.display !== (i < want.length ? '' : 'none')) s.style.display = i < want.length ? '' : 'none';
      if (s.textContent !== t) s.textContent = t;
    }
    return;
  }
  const t = rec.text ?? '';
  if (node.children?.length) { for (const c of [...node.children]) c.remove(); }
  if (node.textContent !== t) node.textContent = t;
}

export function drawEnhancedNotice(frame, doc = (typeof document === 'undefined' ? null : document), key = 'box') {
  if (!doc) return null;
  const lines = frame?.visible === false ? [] : (frame?.rows ?? []);
  let p = panels.get(key);
  if (!p && !lines.length) return null;
  if (!stack) stack = buildStack(doc);
  if (!p) { p = buildPanel(doc, key, !!frame?.toast, frame?.hint); panels.set(key, p); }
  const { host, body, rows, last } = p;
  if (p.hintNode && typeof frame?.hint === 'string' && p.hintNode.textContent !== frame.hint) p.hintNode.textContent = frame.hint;
  disarmDraw(p.watchdog);
  p.watchdog = frame?.hold ? null : armDrawWatchdog(NOTICE_WATCHDOG_MS, () => { if (panels.get(key) === p) releaseEnhancedNotice(key); }, { schedule, cancel });

  const shown = lines.length > 0;
  if (last.on !== shown) { last.on = shown; host.style.display = shown ? '' : 'none'; }
  if (!shown) return host;
  while (rows.length < lines.length) {
    const n = doc.createElement('div');
    n.className = 'notice-row';
    body.append(n);
    rows.push(n);
  }
  for (let i = 0; i < rows.length; i++) {
    const n = rows[i];
    if (i >= lines.length) { if (n.style.display !== 'none') n.style.display = 'none'; continue; }
    if (n.style.display === 'none') n.style.display = '';
    paintRow(doc, n, lines[i]);
  }
  return host;
}

export function releaseEnhancedNotice(key) {
  const p = panels.get(key);
  if (!p) return;
  panels.delete(key);
  disarmDraw(p.watchdog);
  if (p.toast && p.toastOwner != null) {
    const mine = toasts.get(p.toastOwner);
    if (mine) { mine.delete(p.rowId); if (!mine.size) toasts.delete(p.toastOwner); }
  }
  p.host.className = p.toast ? 'notice notice-toast notice-out' : 'notice notice-out';
  const gone = () => {
    try { p.host.remove(); } catch { }
    if (!panels.size) { try { stack?.remove(); } catch { } stack = null; }
  };
  if (schedule(gone, p.toast && isEnhancedPlus() ? TOAST_FADE_MS : NOTICE_SLIDE_MS) == null) gone();
}

let seq = 0;
export const noticeKey = (prefix = 'box') => `${prefix}${++seq}`;

export function noticeDraw(box, rows) {
  if (!isEnhanced()) return false;
  if (box.done) return true;
  box._noticeKey ??= noticeKey();
  return drawEnhancedNotice({ rows, hint: box.noticeHint }, undefined, box._noticeKey) != null;
}

export function noticeRelease(owner) {
  if (owner?._noticeKey) releaseEnhancedNotice(owner._noticeKey);
}

export function noticeFrame(owner, rows, { hint = undefined } = {}) {
  if (!rows || !isEnhanced()) { noticeRelease(owner); return false; }
  owner._noticeKey ??= noticeKey();
  return drawEnhancedNotice({ rows, hint }, undefined, owner._noticeKey) != null;
}

export const noticeShown = (owner) => owner?._noticeKey != null && panels.has(owner._noticeKey);

export function noticeHold(owner, rows, { hint = undefined } = {}) {
  if (!rows || !isEnhanced()) { noticeRelease(owner); return false; }
  owner._noticeKey ??= noticeKey();
  return drawEnhancedNotice({ rows, hold: true, hint }, undefined, owner._noticeKey) != null;
}

const toasts = new Map();
const toastKey = (owner, id) => `${owner}:${id}`;

export function drawEnhancedToasts(frame, doc = (typeof document === 'undefined' ? null : document), key = 'hud') {
  if (!doc) return [];
  const ids = frame?.ids ?? [];
  const rows = frame?.rows ?? [];
  const visible = frame?.visible !== false;
  let mine = toasts.get(key);
  if (!mine && !ids.length) return [];
  if (!mine) { mine = new Set(); toasts.set(key, mine); }
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const host = drawEnhancedNotice({ rows: Array.isArray(rows[i]) ? rows[i] : [rows[i] ?? ''], visible, toast: true }, doc, toastKey(key, ids[i]));
    if (host && frame?.silent && host.getAttribute?.('aria-hidden') !== 'true') host.setAttribute?.('aria-hidden', 'true');
    if (host) {
      const p = panels.get(toastKey(key, ids[i]));
      if (p) { p.toastOwner = key; p.rowId = ids[i]; }
      mine.add(ids[i]); out.push(host);
    }
  }
  for (const id of [...mine]) {
    if (ids.includes(id)) continue;
    if (!visible && !ids.length) { drawEnhancedNotice({ visible: false, toast: true }, doc, toastKey(key, id)); out.push(panels.get(toastKey(key, id))?.host); continue; }
    releaseEnhancedNotice(toastKey(key, id));
    mine.delete(id);
  }
  if (!mine.size) toasts.delete(key);
  return out.filter(Boolean);
}

export function releaseEnhancedToasts(key) {
  const mine = toasts.get(key);
  if (!mine) return;
  for (const id of mine) releaseEnhancedNotice(toastKey(key, id));
  toasts.delete(key);
}

export const enhancedNoticeKeys = () => [...panels.keys()];
export const enhancedToastOwners = () => [...toasts.keys()];

export function destroyEnhancedNotice() {
  for (const p of panels.values()) { disarmDraw(p.watchdog); try { p.host.remove(); } catch { } }
  panels.clear();
  toasts.clear();
  try { stack?.remove(); } catch { }
  stack = null;
}
