// @ts-check
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { armDrawWatchdog, disarmDraw } from './drawWatchdog.js';

export const ENHANCED_INPUT_BOX_ID = 'enhanced-inputbox';
export const INPUT_BOX_WATCHDOG_MS = 400;

let host = null;
let owner = null;
let watchdog = null;
const last = {};
let schedule = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : null);
let cancel = (t) => { if (t != null && typeof clearTimeout === 'function') clearTimeout(t); };
export function _setInputBoxClockForTests(s, c) { schedule = s ?? schedule; cancel = c ?? cancel; }

function build(doc) {
  injectEnhancedStyle(doc);
  injectEnhancedFonts(doc);
  const root = doc.createElement('div');
  root.id = ENHANCED_INPUT_BOX_ID;
  root.className = 'inputbox';
  root.setAttribute('role', 'dialog');
  const rows = doc.createElement('div'); rows.className = 'inputbox-rows';
  const field = doc.createElement('div'); field.className = 'inputbox-field';
  const label = doc.createElement('span'); label.className = 'inputbox-label';
  const before = doc.createElement('span');
  const caret = doc.createElement('span'); caret.className = 'inputbox-caret';
  const after = doc.createElement('span');
  field.append(label, before, caret, after);
  const hint = doc.createElement('div'); hint.className = 'notice-hint';
  root.append(rows, field, hint);
  doc.body.append(root);
  return { root, rows, field, label, before, caret, after, hint, rowNodes: [] };
}

export function drawEnhancedInputBox(frame, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc || !frame) return null;
  if (!host) host = build(doc);
  if (owner !== frame.key) { owner = frame.key; for (const k of Object.keys(last)) delete last[k]; }
  disarmDraw(watchdog);
  const key = frame.key;
  watchdog = armDrawWatchdog(INPUT_BOX_WATCHDOG_MS, () => { if (owner === key) releaseEnhancedInputBox(key); }, { schedule, cancel });
  const rows = Array.isArray(frame.rows) ? frame.rows.map((r) => String(r ?? '')) : [];
  const rk = rows.join('\n');
  if (last.rows !== rk) {
    last.rows = rk;
    while (host.rowNodes.length < rows.length) { const n = doc.createElement('div'); n.className = 'notice-row center'; host.rows.append(n); host.rowNodes.push(n); }
    host.rowNodes.forEach((n, i) => { n.style.display = i < rows.length ? '' : 'none'; if (i < rows.length && n.textContent !== rows[i]) n.textContent = rows[i]; });
    host.rows.style.display = rows.length ? '' : 'none';
  }
  const value = String(frame.value ?? '');
  const cur = Math.max(0, Math.min(value.length, Number.isInteger(frame.cursor) ? frame.cursor : value.length));
  const label = String(frame.label ?? '');
  if (last.label !== label) { last.label = label; host.label.textContent = label; }
  const b = value.slice(0, cur), a = value.slice(cur);
  if (last.before !== b) { last.before = b; host.before.textContent = b; }
  if (last.after !== a) { last.after = a; host.after.textContent = a; }
  const hint = String(frame.hint ?? '');
  if (last.hint !== hint) { last.hint = hint; host.hint.textContent = hint; host.hint.style.display = hint ? '' : 'none'; }
  const cls = frame.atTop ? 'inputbox top' : 'inputbox';
  if (host.root.className !== cls) host.root.className = cls;
  if (last.on !== true) { last.on = true; host.root.style.display = ''; }
  return host.root;
}

export function releaseEnhancedInputBox(key) {
  if (!host || owner !== key) return;
  disarmDraw(watchdog); watchdog = null;
  try { host.root.remove(); } catch { }
  host = null; owner = null;
  for (const k of Object.keys(last)) delete last[k];
}

export const enhancedInputBoxOwner = () => owner;
