import { getPref, setPref } from './uiPrefs.js';

export const PEER_MENU_HOLD_S = 0.45;

export const PEER_MENU_DEFAULTS = Object.freeze({
  key: Object.freeze({ code: 'KeyE', hold: true }),
  pad: Object.freeze({ code: 'JoystickButton0', hold: true }),
});
const PREF = { key: 'peerMenuKey', pad: 'peerMenuPad' };

const validCode = (kind, code) => typeof code === 'string' && code.length > 0 && code.length < 40
  && (kind === 'pad' ? code.startsWith('Joystick') : !code.startsWith('Joystick') && !code.startsWith('Mouse'));

export function peerMenuBind(kind) {
  const def = PEER_MENU_DEFAULTS[kind];
  if (!def) return { code: null, hold: false };
  let v = null;
  try { v = getPref(PREF[kind]); } catch { v = null; }
  if (!v || typeof v !== 'object') return { ...def };
  const code = v.code === null ? null : validCode(kind, v.code) ? v.code : def.code;
  return { code, hold: typeof v.hold === 'boolean' ? v.hold : def.hold };
}
export function setPeerMenuBind(kind, patch) {
  if (!PREF[kind]) return false;
  const now = peerMenuBind(kind);
  const next = { ...now, ...patch };
  if (next.code !== null && !validCode(kind, next.code)) return false;
  return setPref(PREF[kind], { code: next.code, hold: !!next.hold });
}
export const resetPeerMenuBinds = () => { setPref(PREF.key, null); setPref(PREF.pad, null); };

export function createPeerMenuReader({ onFire, enabled = () => true, now = () => performance.now() / 1000, bindOf = peerMenuBind } = {}) {
  const downAt = new Map();
  const matching = (code) => ['key', 'pad'].map((k) => ({ kind: k, ...bindOf(k) })).find((b) => b.code && b.code === code) ?? null;
  return {
    down(code, repeat = false) {
      if (repeat || !enabled()) return false;
      const b = matching(code);
      if (!b) return false;
      if (!b.hold) { onFire?.(b.kind); return true; }
      downAt.set(code, now());
      return false;
    },
    up(code) { downAt.delete(code); },
    frame() {
      if (!downAt.size) return;
      if (!enabled()) { downAt.clear(); return; }
      const t = now();
      for (const [code, at] of [...downAt]) {
        const b = matching(code);
        if (!b || !b.hold) { downAt.delete(code); continue; }
        if (t - at >= PEER_MENU_HOLD_S) { downAt.delete(code); onFire?.(b.kind); }
      }
    },
    reset() { downAt.clear(); },
  };
}
