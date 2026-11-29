import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { nativeMetrics } from './nativePanel.js';

let hudScaleVar = null;

function applyScale(node) {
  if (hudScaleVar !== null) node.style.setProperty('--hud-scale', hudScaleVar);
}

export function setEnhancedMidTextScale(scale, doc = (typeof document === 'undefined' ? null : document)) {
  hudScaleVar = String(scale);
  if (!doc) return;
  doc.getElementById?.(ENHANCED_MID_TEXT_ID)?.style?.setProperty('--hud-scale', hudScaleVar);
  for (const h of labelHosts.values()) h.node.style.setProperty('--hud-scale', hudScaleVar);
}

/** @type {Map<string, { node: any, last: Record<string, any> }>} */
const labelHosts = new Map();
export function drawEnhancedHudLabel(id, frame, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc) return null;
  const text = frame?.visible === false ? '' : String(frame?.text ?? '');
  let h = labelHosts.get(id);
  if (!h && !text) return null;
  if (!h) {
    injectEnhancedStyle(doc);
    injectEnhancedFonts(doc);
    const node = doc.createElement('div');
    node.id = id;
    node.className = 'hudmid';
    node.setAttribute('aria-hidden', 'true');
    applyScale(node);
    doc.body.append(node);
    h = { node, last: {} };
    labelHosts.set(id, h);
  }
  const { node, last } = h;
  if (last.text !== text) { last.text = text; node.textContent = text; }
  const top = Number.isFinite(frame?.top) ? `${frame.top.toFixed(1)}px` : null;
  if (top !== null && last.top !== top) { last.top = top; node.style.setProperty('--hudmid-top', top); }
  const shown = text !== '';
  if (last.on !== shown) { last.on = shown; node.style.display = shown ? '' : 'none'; }
  return node;
}

export const ENHANCED_MID_TEXT_ID = 'enhanced-midtext';

let midHost = null;
const lastMid = {};

export function midTextTopPx(canvas, y) {
  if (!canvas?.width || !canvas?.height || !Number.isFinite(y)) return null;
  const m = nativeMetrics(canvas);
  const dpr = canvas.clientWidth > 0 ? canvas.width / canvas.clientWidth : 1;
  return (m.oy + y * m.s) / dpr;
}

export function drawEnhancedMidText(frame, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc) return null;
  const text = frame?.visible === false ? '' : String(frame?.text ?? '');
  if (!midHost && !text) return null;
  if (!midHost) {
    injectEnhancedStyle(doc);
    injectEnhancedFonts(doc);
    midHost = doc.createElement('div');
    midHost.id = ENHANCED_MID_TEXT_ID;
    midHost.className = 'hudmid';
    midHost.setAttribute('aria-hidden', 'true');
    applyScale(midHost);
    doc.body.append(midHost);
  }
  if (lastMid.text !== text) { lastMid.text = text; midHost.textContent = text; }
  const top = Number.isFinite(frame?.top) ? `${frame.top.toFixed(1)}px` : null;
  if (top !== null && lastMid.top !== top) { lastMid.top = top; midHost.style.setProperty('--hudmid-top', top); }
  const shown = text !== '';
  if (lastMid.on !== shown) { lastMid.on = shown; midHost.style.display = shown ? '' : 'none'; }
  return midHost;
}

export const ENHANCED_STATUS_ID = 'enhanced-netstatus';

let statusHost = null;
const lastStatus = {};

export function drawEnhancedStatusLine(text, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc) return null;
  const line = String(text ?? '');
  if (!statusHost && !line) return null;
  if (!statusHost) {
    injectEnhancedStyle(doc);
    injectEnhancedFonts(doc);
    statusHost = doc.createElement('div');
    statusHost.id = ENHANCED_STATUS_ID;
    statusHost.className = 'hudstatus';
    statusHost.setAttribute('aria-hidden', 'true');
    doc.body.append(statusHost);
  }
  if (lastStatus.text !== line) { lastStatus.text = line; statusHost.textContent = line; }
  const shown = line !== '';
  if (lastStatus.on !== shown) { lastStatus.on = shown; statusHost.style.display = shown ? '' : 'none'; }
  return statusHost;
}

export function destroyEnhancedHudText() {
  try { midHost?.remove(); } catch { }
  try { statusHost?.remove(); } catch { }
  midHost = null; statusHost = null;
  for (const h of labelHosts.values()) { try { h.node.remove(); } catch { } }
  labelHosts.clear();
  hudScaleVar = null;
  for (const k of Object.keys(lastMid)) delete lastMid[k];
  for (const k of Object.keys(lastStatus)) delete lastStatus[k];
}
