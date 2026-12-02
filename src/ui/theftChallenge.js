// @ts-check
import { MINE_ACT } from '../net/professionLaw.js';
import { MINE_POINTS } from '../professions/mineAct.js';
import { createTheftAct } from '../justice/theftAct.js';
import { holdCursor } from '../player/pointerLock.js';
import { projectToScreen, worldRectPx } from '../player/tapRay.js';
import { registerOverlay, swallowTapClick } from './enhancedOverlays.js';
import { worldViewportRect } from './hudLarge.js';
import { createProfHud } from './profHud.js';
import { FOCAL_FALLBACK, offsetOf, reachPx } from './profReticle.js';
import { t } from './textManager.js';

let active = false;

export const theftChallengeActive = () => active;

const centre = () => {
  const v = globalThis.visualViewport;
  return {
    x: (v?.offsetLeft ?? 0) + (v?.width ?? globalThis.innerWidth ?? 0) / 2,
    y: (v?.offsetTop ?? 0) + (v?.height ?? globalThis.innerHeight ?? 0) / 2,
    focal: FOCAL_FALLBACK,
  };
};

export function projectTheftTarget(canvas, at, proj, view) {
  if (!at || !proj || !view) return null;
  const bounds = canvas.getBoundingClientRect();
  const { width, height } = bounds;
  if (!(width > 0 && height > 0 && proj[5] > 0)) return null;
  const rect = worldViewportRect(width, height);
  const screen = projectToScreen(at, width, height, proj, view, rect);
  const viewport = worldRectPx(rect, width, height);
  if (!screen.front || screen.x < viewport.x || screen.x > viewport.x + viewport.w
      || screen.y < viewport.y || screen.y > viewport.y + viewport.h) return null;
  return { x: bounds.left + screen.x, y: bounds.top + screen.y, focal: viewport.h * proj[5] / 2 };
}

export function trackTheftVictim(project, feet, currentFeet, eye, dir, distance) {
  const reach = distance / Math.hypot(...dir);
  const offset = [0, 1, 2].map((axis) => eye[axis] + dir[axis] * reach - feet[axis]);
  return () => {
    const at = currentFeet();
    return at ? project(offset.map((delta, axis) => at[axis] + delta)) : null;
  };
}

/**
 * @param {number} skill
 * @param {{ anchor?: (() => ({ x: number, y: number, focal: number } | null)) | null, rng?: () => number }} [options]
 * @returns {Promise<{ glints: number, missed: boolean, detected: boolean, clean: boolean }>|null}
 */
export function playTheftChallenge(skill, { anchor = null, rng = Math.random } = {}) {
  const doc = globalThis.document;
  if (active || !doc?.body || typeof globalThis.requestAnimationFrame !== 'function') return null;
  active = true;
  const releaseCursor = holdCursor();
  const act = createTheftAct({ skill, rng });
  const shield = doc.createElement('div');
  shield.className = 'theft-challenge';
  shield.setAttribute('role', 'application');
  shield.setAttribute('aria-label', t('theft.glint.label', 'Pickpocketing glint challenge'));
  shield.style.cssText = 'position:fixed;inset:0;z-index:10001;cursor:crosshair;background:rgba(5,6,8,0.08);touch-action:none';
  doc.body.append(shield);
  const locate = anchor ?? centre;
  let shownAt = locate();
  const hud = createProfHud({ doc, anchor: () => shownAt });
  if (!hud) { shield.remove(); releaseCursor(); active = false; return null; }
  hud.element.style.zIndex = '10002';
  const draw = () => {
    hud.setMeter(act);
    hud.element.hidden = !shownAt;
  };
  draw();
  let frame = 0, last = performance.now(), settled = false;
  let pointer = null;
  let resolveDone;
  const promise = new Promise((resolve) => { resolveDone = resolve; });

  const finish = () => {
    if (settled) return;
    settled = true;
    if (frame) globalThis.cancelAnimationFrame(frame);
    globalThis.removeEventListener('keydown', onKey, { capture: true });
    globalThis.removeEventListener('pointerdown', onPointerDown, { capture: true });
    globalThis.removeEventListener('pointerup', onPointerUp, { capture: true });
    globalThis.removeEventListener('pointercancel', onPointerCancel, { capture: true });
    unregisterOverlay();
    shield.remove();
    hud.dispose();
    releaseCursor();
    active = false;
    resolveDone(act.report());
  };
  const press = (x, y) => {
    let hit = false;
    if (shownAt) {
      const off = offsetOf(MINE_POINTS[act.state.glint], act.state.aim, shownAt.focal);
      const radius = reachPx(MINE_ACT.radiusDeg, shownAt.focal);
      hit = Math.hypot(x - shownAt.x - off[0], y - shownAt.y - off[1]) <= radius;
    }
    act.tick(0, { attack: true, hit });
    if (act.state.done) finish();
    else draw();
  };
  const swallow = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const onPointerDown = (e) => {
    swallow(e);
    if (e.isPrimary && e.button === 0 && !doc.pointerLockElement) pointer = e.pointerId;
  };
  const onPointerUp = (e) => {
    swallow(e);
    if (pointer === null || pointer !== e.pointerId) return;
    pointer = null;
    swallowTapClick(doc);
    press(e.clientX, e.clientY);
  };
  const onPointerCancel = (e) => {
    swallow(e);
    if (pointer === e.pointerId) pointer = null;
  };
  const miss = () => {
    act.tick(0, { attack: true, hit: false });
    finish();
  };
  const onKey = (e) => {
    swallow(e);
    if (e.code === 'Escape') miss();
  };
  const step = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (!doc.pointerLockElement) act.tick(dt);
    if (act.state.done) { finish(); return; }
    shownAt = locate();
    draw();
    frame = globalThis.requestAnimationFrame(step);
  };
  const unregisterOverlay = registerOverlay(miss);
  globalThis.addEventListener('pointerdown', onPointerDown, { capture: true });
  globalThis.addEventListener('pointerup', onPointerUp, { capture: true });
  globalThis.addEventListener('pointercancel', onPointerCancel, { capture: true });
  globalThis.addEventListener('keydown', onKey, { capture: true });
  frame = globalThis.requestAnimationFrame(step);
  return promise;
}
