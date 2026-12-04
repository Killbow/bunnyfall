// @ts-check
// The paperdoll quick-pick ring: hold its key, flick toward a look, release. Same open/steer/release shape as
// ui/modeWheel.js; its spokes are "The usual paperdoll" (the plain doll, picked by hand) and each approved skin.
import { currentSkinLooks } from '../characters/skinLooks.js';
import { approvedSkins } from '../characters/customSkins.js';
import { modeWheel } from './modeWheel.js';
import { t } from './textManager.js';

export const SKIN_RING_DEAD_ZONE = 18;
export const SKIN_RING_MAX_ARM = 60;
export const SKIN_RING_ACTION = 'SkinRing';

/** Spoke 0 straight up, clockwise; null inside the dead zone. */
export function ringSpokeOf(dx, dy, n, deadZone = SKIN_RING_DEAD_ZONE) {
  if (!(Math.hypot(dx, dy) >= deadZone) || !(n >= 1)) return null;
  const turn = Math.atan2(dx, -dy) / (2 * Math.PI);
  return (((Math.round(turn * n) % n) + n) % n);
}

/** @param {() => boolean} [blocked] true while another held wheel is open: this ring stays shut (first open wins) */
export function createSkinRing(doc = globalThis.document ?? null, blocked = () => false) {
  let open = false;
  let code = null;
  let x = 0, y = 0;
  let spoke = /** @type {number|null} */ (null);
  /** @type {Array<{ id?: string|null, label: string }>} */
  let spokes = [];
  let root = null;
  let listening = false;
  const swallowUp = new Set();
  /** @type {any[]} */
  let cells = [];

  function build() {
    if (!doc?.createElement) return;
    if (!root) {
      root = doc.createElement('div');
      root.className = 'skin-ring';
      root.setAttribute('aria-hidden', 'true');
      doc.body?.append(root);
    }
    const n = spokes.length;
    const r = Math.max(84, 14 * n);
    const size = 2 * r + 120;
    root.replaceChildren();
    Object.assign(root.style, {
      position: 'fixed', left: '50%', top: '50%', width: `${size}px`, height: `${size}px`, margin: `-${size / 2}px 0 0 -${size / 2}px`,
      borderRadius: '50%', pointerEvents: 'none', zIndex: '40', display: 'none',
      background: 'radial-gradient(circle, rgba(14,16,19,0.15) 0 12%, rgba(14,16,19,0.72) 13% 100%)',
      border: '1px solid var(--iron, #2b323b)', boxShadow: '0 0 24px rgba(0,0,0,0.5)',
      font: '600 14px var(--data, system-ui, sans-serif)', letterSpacing: '0.04em',
    });
    cells = spokes.map((s, i) => {
      const a = (i * 2 * Math.PI) / n;
      const c = doc.createElement('div');
      c.textContent = s.label;
      Object.assign(c.style, {
        position: 'absolute', left: `${size / 2 + Math.sin(a) * r}px`, top: `${size / 2 - Math.cos(a) * r}px`,
        transform: 'translate(-50%, -50%)', padding: '4px 8px', borderRadius: '3px', color: 'var(--dim, #9a9486)', whiteSpace: 'nowrap',
      });
      root.append(c);
      return c;
    });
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
    cells.forEach((c, i) => {
      const lit = i === spoke;
      c.style.color = lit ? 'var(--bone, #e9e4d9)' : 'var(--dim, #9a9486)';
      c.style.background = lit ? 'var(--brass, #c08a3e)' : 'transparent';
    });
  }

  function close(choose) {
    if (!open) return;
    open = false;
    const chosen = spoke;
    const picked = chosen != null ? spokes[chosen] : null;
    code = null; spoke = null;
    paint();
    if (choose && picked) {
      const looks = currentSkinLooks();
      if (picked.id === undefined) looks?.followRules();
      else looks?.pickByHand(picked.id);
    }
  }

  /** Opens only when a looks runtime is live and there is a skin to pick. */
  function press(e) {
    if (open || e?.repeat || blocked()) return false;
    const skins = approvedSkins();
    if (!currentSkinLooks() || !skins.length) return false;
    spokes = [{ id: null, label: t('skins.ring.usual', 'The usual paperdoll') }, ...skins.map((s) => ({ id: s.id, label: s.name }))];
    spokes.push({ label: t('skins.looks.follow', 'Follow my rules again') });
    open = true;
    code = e?.code ?? null;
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
    if (r > SKIN_RING_MAX_ARM) { x *= SKIN_RING_MAX_ARM / r; y *= SKIN_RING_MAX_ARM / r; }
    const s = ringSpokeOf(x, y, spokes.length);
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

export const skinRing = createSkinRing(undefined, () => modeWheel.isOpen());
