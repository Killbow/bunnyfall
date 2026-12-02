// @ts-check
// The build tool's side of the hold (decorHold.js): one gizmo per placer, the aim it locks, the view its rays come
// from, the listeners it needs while placing, and its draw. decorTool.js wires it with a few calls.

import { createDecorHold, decorHoldRay, decorHoldEye, drawDecorGizmo } from './decorHold.js';
import { createDecorGizmo } from './decorGizmo.js';
import { PoiGizmoPass } from '../render/poiGizmoPass.js';
import { decorMountFrame, DECOR_MOUNT_LIFT } from '../net/decorLaw.js';

/**
 * @param {{ deps: any, placing: () => any, aimHit: (o: number[], d: number[]) => { point: number[], normal: number[] | null } | null,
 *   room: (p: any, dir: number[], from: number[]) => number, place: () => void, back: () => void }} o
 */
export function createDecorHoldHost({ deps, placing, aimHit, room, place, back }) {
  /** @type {{ proj: any, viewM: any } | null} */
  let pv = null;
  let pass = null;
  const origin = () => deps.origin?.() ?? [0, 0, 0];

  function view() {
    const v = deps.view?.(), eye = decorHoldEye(placing(), deps.eye?.() ?? null);
    if (!v || !pv || !eye) return null;
    return { ...v, eye: [...eye], proj: pv.proj, viewM: pv.viewM, fovY: 2 * Math.atan(1 / pv.proj[5]) };
  }
  function centreOf(p) {
    const o = origin(), pc = p.piece;
    if (!pc || !p.lock) return null;
    if (p.entry.mount) return [o[0] + pc.pos[0], o[1] + pc.pos[1], o[2] + pc.pos[2]];
    return [o[0] + pc.pos[0], p.lock.point[1] + p.placer.state().raise, o[2] + pc.pos[2]];
  }
  function gizmo() {
    const p = placing();
    if (!p?.placer || p.door || p.browse || !p.lock) return null;
    if (p.gizmo?.placer !== p.placer) {
      p.gizmo = { placer: p.placer, g: createDecorGizmo({ placer: p.placer, entry: p.entry, centre: () => centreOf(p), room: (dir, from) => room(p, dir, from) }) };
    }
    return p.gizmo.g;
  }
  // With no ray, the hold takes the aim as it is; with one, it moves to where the ray meets the room, nudge reset.
  function lockAt(o = null, d = null) {
    const p = placing();
    if (!p?.piece || !p.placer || p.door || p.browse) return false;
    const hit = o && d ? aimHit(o, d) : p.aim;
    if (!hit?.point) return false;
    p.lock = { point: [...hit.point], normal: hit.normal ? [...hit.normal] : null, yaw: p.aimYaw ?? 0 };
    if (o) p.placer.setNudge([0, 0]);
    return true;
  }
  // Move holds a placed piece where it stands: the lock is the point its placer would set it on.
  function holdWhere(p) {
    const o = origin(), e = p.editing;
    if (!e || !p.placer || p.door) return false;
    if (p.entry.mount) {
      const n = decorMountFrame([e.rot?.[0] ?? 0, e.rot?.[1] ?? 0, 0]).normal;
      p.lock = { point: [0, 1, 2].map((i) => o[i] + e.pos[i] - n[i] * DECOR_MOUNT_LIFT), normal: n, yaw: p.aimYaw ?? 0 };
    } else {
      const at = [0, 1, 2].map((i) => o[i] + e.pos[i]);
      const trial = p.placer.pieceAt(at, o, p.id, [0, 1, 0], 0);
      if (!trial) return false;
      at[1] -= trial.pos[1] - e.pos[1];
      p.lock = { point: at, normal: [0, 1, 0], yaw: p.aimYaw ?? 0 };
    }
    hold.enter();
    return true;
  }

  const hold = createDecorHold({
    gizmo, lockAt, view, place, back, doc: deps.doc ?? null, canvas: deps.canvas ?? null,
    cursor: deps.cursor ?? { hold: () => () => {}, look: () => {} },
    ray: (x, y) => decorHoldRay(view(), x, y),
    snap: () => !!placing()?.placer?.state().snap,
  });

  const stop = (e) => { e.preventDefault?.(); e.stopImmediatePropagation?.(); };
  const onMove = (e) => { if (hold.active() && placing() && !placing().suspended) hold.move(e); };
  const onTouchStart = (e) => { if (placing() && !placing().suspended && hold.touchStart(e)) stop(e); };
  const onTouchMove = (e) => { if (hold.touchMove(e)) stop(e); };
  const onTouchEnd = (e) => { if (hold.touchEnd(e)) stop(e); };
  const onBlur = () => hold.leave();
  let listening = false;

  return {
    hold,
    /** Each frame while placing: a moved piece takes the hold once its placer is ready. */
    tick(p) {
      if (p.wantHold && p.placer) { p.wantHold = false; holdWhere(p); }
    },
    listen(on) {
      const w = deps.win;
      if (!w?.addEventListener || on === listening) return;
      listening = on;
      const f = on ? 'addEventListener' : 'removeEventListener';
      w[f]('mousemove', onMove, true);
      w[f]('touchstart', onTouchStart, { capture: true, passive: false });
      w[f]('touchmove', onTouchMove, { capture: true, passive: false });
      w[f]('touchend', onTouchEnd, true);
      w[f]('touchcancel', onTouchEnd, true);
      w[f]('blur', onBlur, false);
    },
    draw(proj, viewM) {
      pv = { proj, viewM };
      const out = hold.lines(), gl = deps.renderer?.gl;
      if (!out || !gl) return false;
      pass ??= new PoiGizmoPass(gl);
      const vp = deps.renderer.worldViewportPx, v = deps.view?.();
      const vw = vp ? vp[2] : 0, vh = vp ? vp[3] : 0;
      return drawDecorGizmo(pass, out, proj, viewM, { vw, vh, scale: v && vh ? vh / (v.h * (v.rect?.h ?? 1)) : 0 });
    },
  };
}
