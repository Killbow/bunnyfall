import { getPref, setPref } from './uiPrefs.js';
import { capturePointer, releasePointer } from './pointerCapture.js';

export const CHAT_BOX_PRESETS = Object.freeze({
  small: Object.freeze([352, 140]),
  medium: Object.freeze([null, null]),
  large: Object.freeze([600, 360]),
});
export const CHAT_BOX_CUSTOM = 'custom';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function chatBoxPreset(w = num(getPref('chatWidth')), h = num(getPref('chatListHeight'))) {
  for (const [id, [pw, ph]] of Object.entries(CHAT_BOX_PRESETS)) if (pw === w && ph === h) return id;
  return CHAT_BOX_CUSTOM;
}
export function setChatBoxPreset(id) {
  const p = Object.hasOwn(CHAT_BOX_PRESETS, id) ? CHAT_BOX_PRESETS[id] : null;
  if (!p) return false;
  setPref('chatWidth', p[0]);
  setPref('chatListHeight', p[1]);
  return true;
}
export function resetChatBox() {
  for (const k of ['chatWidth', 'chatListHeight', 'chatLeft', 'chatTop', 'chatDrawerW']) setPref(k, null);
}

export function savedChatPlace() {
  const x = getPref('chatLeft'), y = getPref('chatTop');
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function shownPlace(x, y, w, h, vw, vh) {
  return {
    x: Math.round(Math.min(Math.max(0, x), Math.max(0, vw - w))),
    y: Math.round(Math.min(Math.max(0, y), Math.max(0, vh - Math.min(h, 120)))),
  };
}

export const isBarGap = (target, bar, strip) => target === bar || target === strip;

export function pointerDrag(node, { start, move, end = null }) {
  let d = null;
  node.addEventListener('pointerdown', (e) => {
    if (d || (e.button != null && e.button !== 0)) return;
    const st = start(e);
    if (st == null) return;
    e.preventDefault?.();
    d = { st, id: e.pointerId ?? null, x: Number(e.clientX) || 0, y: Number(e.clientY) || 0 };
    if (d.id != null) capturePointer(node, d.id);
  });
  node.addEventListener('pointermove', (e) => {
    if (!d || (d.id != null && e.pointerId != null && e.pointerId !== d.id)) return;
    move(d.st, (Number(e.clientX) || 0) - d.x, (Number(e.clientY) || 0) - d.y);
  });
  const stop = () => {
    if (!d) return;
    const { st, id } = d;
    d = null;
    if (id != null) releasePointer(node, id);
    end?.(st);
  };
  node.addEventListener('pointerup', stop);
  node.addEventListener('pointercancel', stop);
  return { active: () => !!d };
}

export const CHAT_POP_SIZE = Object.freeze({ w: 560, h: 640, minW: 300, minH: 240 });

export function chatPopFeatures() {
  const w = num(getPref('chatPopW')), h = num(getPref('chatPopH'));
  const x = getPref('chatPopX'), y = getPref('chatPopY');
  let f = `popup=yes,width=${Math.round(Math.max(CHAT_POP_SIZE.minW, w ?? CHAT_POP_SIZE.w))},height=${Math.round(Math.max(CHAT_POP_SIZE.minH, h ?? CHAT_POP_SIZE.h))}`;
  if (Number.isFinite(x) && Number.isFinite(y)) f += `,left=${Math.round(x)},top=${Math.round(y)}`;
  return f;
}

export function createPopMemory() {
  let seen = null;
  return {
    sample(pw) {
      try {
        const g = { chatPopW: pw.innerWidth, chatPopH: pw.innerHeight, chatPopX: pw.screenX, chatPopY: pw.screenY };
        if (Object.values(g).every(Number.isFinite) && g.chatPopW > 0 && g.chatPopH > 0) seen = g;
      } catch { }
    },
    save() {
      if (!seen) return;
      for (const [k, v] of Object.entries(seen)) if (getPref(k) !== Math.round(v)) setPref(k, Math.round(v));
    },
  };
}
