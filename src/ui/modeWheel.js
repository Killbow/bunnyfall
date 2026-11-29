// @ts-check
import { getInteractionMode } from '../player/interactionMode.js';

export const MODE_WHEEL_SPOKES = Object.freeze([
  Object.freeze(['dialogue', 'Talk']),
  Object.freeze(['grab', 'Grab']),
  Object.freeze(['steal', 'Steal']),
  Object.freeze(['info', 'Info']),
]);

export const MODE_WHEEL_DEAD_ZONE = 18;
export const MODE_WHEEL_MAX_ARM = 60;

export function spokeOf(dx, dy, deadZone = MODE_WHEEL_DEAD_ZONE) {
  if (!(Math.hypot(dx, dy) >= deadZone)) return null;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'dialogue' : 'steal';
  return dx > 0 ? 'grab' : 'info';
}

export function createModeWheel(doc = globalThis.document ?? null) {
  let open = false;
  let code = null;
  let pick = null;
  let x = 0, y = 0;
  let spoke = null;
  let root = null;
  let listening = false;
  const swallowUp = new Set();
  const cells = new Map();

  function build() {
    if (root || !doc?.createElement) return;
    root = doc.createElement('div');
    root.className = 'mode-wheel';
    root.setAttribute('aria-hidden', 'true');
    Object.assign(root.style, {
      position: 'fixed', left: '50%', top: '50%', width: '200px', height: '200px', margin: '-100px 0 0 -100px',
      borderRadius: '50%', pointerEvents: 'none', zIndex: '40', display: 'none',
      background: 'radial-gradient(circle, rgba(14,16,19,0.15) 0 22%, rgba(14,16,19,0.72) 23% 100%)',
      border: '1px solid var(--iron, #2b323b)', boxShadow: '0 0 24px rgba(0,0,0,0.5)',
      font: '600 15px var(--data, system-ui, sans-serif)', letterSpacing: '0.08em', textTransform: 'uppercase',
    });
    const at = { dialogue: [50, 16], grab: [84, 50], steal: [50, 84], info: [16, 50] };
    for (const [mode, label] of MODE_WHEEL_SPOKES) {
      const c = doc.createElement('div');
      c.textContent = label;
      Object.assign(c.style, {
        position: 'absolute', left: `${at[mode][0]}%`, top: `${at[mode][1]}%`, transform: 'translate(-50%, -50%)',
        padding: '4px 8px', borderRadius: '3px', color: 'var(--dim, #9a9486)', whiteSpace: 'nowrap',
      });
      root.append(c);
      cells.set(mode, c);
    }
    doc.body?.append(root);
  }

  function listen() {
    const win = doc?.defaultView;
    if (listening || !win?.addEventListener) return;
    listening = true;
    win.addEventListener('keyup', (e) => { release(e); });
    win.addEventListener('blur', () => close(false));
    win.addEventListener('mousemove', (e) => { look(e.movementX, e.movementY); });
    win.addEventListener('mousedown', (e) => {
      if (!open) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowUp.add(e.button);
      close(true);
    }, true);
    win.addEventListener('mouseup', (e) => {
      if (!swallowUp.delete(e.button)) return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
  }

  function paint() {
    if (!root) return;
    root.style.display = open ? 'block' : 'none';
    if (!open) return;
    const now = getInteractionMode();
    for (const [mode, c] of cells) {
      const lit = mode === (spoke ?? now);
      c.style.color = lit ? 'var(--bone, #e9e4d9)' : 'var(--dim, #9a9486)';
      c.style.background = lit ? 'var(--brass, #c08a3e)' : 'transparent';
      c.style.textDecoration = mode === now ? 'underline' : 'none';
    }
  }

  function close(choose) {
    if (!open) return;
    open = false;
    const chosen = spoke, to = pick;
    code = null; pick = null; spoke = null;
    paint();
    if (choose && chosen && to) to(chosen);
  }

  function press(e, onPick) {
    if (open || e?.repeat || typeof onPick !== 'function') return false;
    open = true;
    code = e?.code ?? null;
    pick = onPick;
    x = 0; y = 0; spoke = null;
    listen();
    build();
    paint();
    return true;
  }

  function release(e) {
    if (!open || (code != null && e?.code !== code)) return false;
    close(true);
    return true;
  }

  function look(dx, dy) {
    if (!open) return false;
    x += dx || 0; y += dy || 0;
    const r = Math.hypot(x, y);
    if (r > MODE_WHEEL_MAX_ARM) { x *= MODE_WHEEL_MAX_ARM / r; y *= MODE_WHEEL_MAX_ARM / r; }
    const s = spokeOf(x, y);
    if (s !== spoke) { spoke = s; paint(); }
    return true;
  }

  return {
    press, release, look,
    cancel: () => close(false),
    isOpen: () => open,
    spoke: () => spoke,
  };
}

export const modeWheel = createModeWheel();

export const MODE_WHEEL_ACTION = 'ModeWheel';
