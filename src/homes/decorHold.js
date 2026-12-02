// @ts-check
// Holding a piece under the build gizmo (decorGizmo.js). While aiming, Interact places at once and a left click drops
// the piece where the aim is and holds it: the cursor shows, a press on a handle drags it, a press on bare floor moves
// the hold there, the right mouse held looks around, Enter or Interact places, and Escape lets go back to aiming.
// Every way out releases the cursor hold once. A finger on a handle drags it; a finger elsewhere is left to the look.

import { rayDirFromScreen } from '../player/tapRay.js';
import { GIZMO_DIM } from '../poi/poiGizmoLook.js';

/**
 * Where the hold's rays start: the flying build camera while placing (a yard draws from it, though the player's own
 * eye stays at their head), else the eye. @param {{ fly?: number[], suspended?: boolean } | null} p @param {number[] | null} eye
 */
export function decorHoldEye(p, eye) {
  if (p?.fly && !p.suspended) return [...p.fly];
  return eye ? [...eye] : null;
}

/**
 * @param {{ gizmo: () => any, lockAt: (o?: number[] | null, d?: number[] | null) => boolean,
 *   cursor: { hold: () => () => void, look: () => void }, ray: (x: number, y: number) => { o: number[], d: number[] } | null,
 *   view: () => any, place: () => void, back: () => void, snap: () => boolean, doc?: any, canvas?: any }} deps
 *   `canvas`, when given, is the only thing a finger may grab the piece through: the build bar and the touch controls
 *   above it keep their own taps.
 */
export function createDecorHold({ gizmo, lockAt, cursor, ray, view, place, back, snap, doc = null, canvas = null }) {
  let on = false, looking = false, dragging = false, finger = null;
  /** @type {null | (() => void)} */
  let release = null;
  let tipEl = null;

  function tip(text, x = 0, y = 0) {
    if (!doc?.createElement) return;
    if (!tipEl && text) {
      tipEl = doc.createElement('div');
      tipEl.className = 'dfdecor-gizmo-tip';
      tipEl.style.cssText = 'position:fixed;z-index:60;pointer-events:none;padding:2px 7px;border-radius:9px;font:600 12px/1.4 serif;'
        + 'color:#fff2c2;background:rgba(36,22,58,.82);border:1px solid #b48cff;box-shadow:0 0 6px rgba(180,140,255,.5)';
      doc.body?.append?.(tipEl);
    }
    if (!tipEl) return;
    tipEl.style.display = text ? 'block' : 'none';
    if (text) { tipEl.textContent = text; tipEl.style.left = `${x + 16}px`; tipEl.style.top = `${y + 14}px`; }
  }
  function enter() {
    if (on) return;
    on = true;
    release = cursor.hold();
  }
  function stopDrag() {
    if (dragging) gizmo()?.end();
    dragging = false;
    finger = null;
    tip(null);
  }
  function leave() {
    if (!on) return;
    on = false;
    looking = false;
    stopDrag();
    const r = release;
    release = null;
    r?.();
  }
  function grab(x, y) {
    const g = gizmo(), r = ray(x, y), v = view();
    if (!g || !r || !v) return null;
    const h = g.pick(r.o, r.d, v);
    if (!h || !g.begin(h, r.o, r.d, v)) return null;
    dragging = true;
    return h;
  }
  function dragTo(x, y, fine) {
    const r = dragging ? ray(x, y) : null;
    const out = r ? gizmo()?.drag(r.o, r.d, { snap: snap(), fine }) : null;
    if (out?.readout) tip(out.readout, x, y);
  }

  return {
    active: () => on,
    dragging: () => dragging,
    enter,
    leave,
    /** A mouse press: while aiming, a left click holds; in the hold, it drags a handle or moves the hold. */
    down(e) {
      if (!on) {
        if (e.button !== 0 || !lockAt()) return false;
        enter();
        return true;
      }
      if (e.button === 2) {
        looking = true;
        stopDrag();
        const r = release;
        release = null;
        r?.();
        cursor.look();
        return true;
      }
      if (e.button !== 0) return true;
      if (!grab(e.clientX, e.clientY)) {
        const r = ray(e.clientX, e.clientY);
        if (r) lockAt(r.o, r.d);
      }
      return true;
    },
    move(e) {
      if (!on || looking) return false;
      if (dragging) dragTo(e.clientX, e.clientY, !!e.shiftKey);
      else {
        const g = gizmo(), r = ray(e.clientX, e.clientY), v = view();
        if (g && r && v) g.pick(r.o, r.d, v);
      }
      return true;
    },
    up(e) {
      if (!on) return false;
      if (e.button === 2 && looking) {
        looking = false;
        release = cursor.hold();
      } else if (e.button === 0) stopDrag();
      return true;
    },
    /** @param {{ code?: string }} e @param {string | null} act the host's action for the key */
    key(e, act) {
      if (act === 'Interact' || (on && e.code === 'Enter')) { place(); return true; }
      if (on && (act === 'Escape' || e.code === 'Escape')) { leave(); back(); return true; }
      return false;
    },
    touchStart(e) {
      const t = e.changedTouches?.[0];
      if (!on || !t || finger != null || (canvas && e.target !== canvas)) return false;
      if (!grab(t.clientX, t.clientY)) return false;
      finger = t.identifier;
      return true;
    },
    touchMove(e) {
      const t = [...(e.changedTouches ?? [])].find((c) => c.identifier === finger);
      if (!t || !dragging) return false;
      dragTo(t.clientX, t.clientY, false);
      return true;
    },
    touchEnd(e) {
      const t = [...(e.changedTouches ?? [])].find((c) => c.identifier === finger);
      if (!t) return false;
      stopDrag();
      return true;
    },
    lines() {
      const v = on ? view() : null;
      return v ? gizmo()?.lines(v) ?? null : null;
    },
  };
}

/** The ray under a client point, from a view `{ eye, proj, viewM, w, h, rect, canvasRect }`. */
export function decorHoldRay(v, clientX, clientY) {
  if (!v?.proj || !v.viewM) return null;
  const sx = clientX - (v.canvasRect?.left ?? 0), sy = clientY - (v.canvasRect?.top ?? 0);
  const d = rayDirFromScreen(sx, sy, v.w, v.h, v.proj, v.viewM, v.eye, v.rect ?? null);
  return d ? { o: [...v.eye], d } : null;
}

/** Draws the gizmo's lines in a PoiGizmoPass: dim where the room hides them, full where it does not. */
export function drawDecorGizmo(pass, out, proj, viewM, { vw = 0, vh = 0, scale = 0 } = {}) {
  if (!pass || !out) return false;
  const a = pass.draw(proj, viewM, out.lines, { onTop: false, hidden: true, vw, vh, scale, alpha: GIZMO_DIM, tris: out.tris, toEye: out.L });
  const b = pass.draw(proj, viewM, out.lines, { onTop: false, vw, vh, scale, tris: out.tris, toEye: out.L });
  return a || b;
}
