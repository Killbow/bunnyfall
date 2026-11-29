import { createGestureRecognizer, TAP_PX, TAP_MS } from './touchGestures.js';
import { PIXEL_FONT_CSS } from './pixelifyFive.js';
import { overlayOpen } from './enhancedOverlays.js';
import { bindings, noteHostInput } from './input.js';
import { getBinding, getCombo, DEFAULT_SHARES } from './inputActions.js';
import { getPref } from './uiPrefs.js';
import { lookNormalisation, analogAxes, gyroLookDelta } from './touchLook.js';
import { lookScale } from './lookSettings.js';

const TOUCH_LOOK_GAIN = 2.0;
const STICK_RADIUS = 56;
const RUN_THROW = 0.8;
const NAV_POLL_MS = 150;
const FIXED_STICK_REACH = 2.5;
const FIXED_STICK_INSET = 36;
const GYRO_MAX_DT = 0.1;

export const EG_FLICK_PX = 40;
export const EG_FLICK_MS = 150;
export const egTouchFlick = (y0, t0, y, t) => y0 - y >= EG_FLICK_PX && t - t0 <= EG_FLICK_MS;
export function egFullThrow(a) {
  const m = Math.hypot(a.x, a.y);
  return m > 1e-9 ? { x: a.x / m, y: a.y / m } : { x: 0, y: 0 };
}
/** @type {() => ({ span?: boolean } | null)} */
let _touchSpire = () => null;
export function setTouchSpire(fn) { _touchSpire = typeof fn === 'function' ? fn : () => null; }
const touchSpire = () => { try { return _touchSpire() ?? null; } catch { return null; } };

/** @param {{ numeric?: boolean }} [o] */
let _openEntry = null;
export const openTouchEntry = (o = {}) => { try { return _openEntry?.(o) === true; } catch { return false; } };
export const TOUCH_ENTRY_Z = 39;

const edge = (side, px) => `${side}:calc(${px}px + env(safe-area-inset-${side}, 0px))`;

import { isTouchDevice } from './touchDevice.js';
export { isTouchDevice };
import { touchButtonSlots, layoutTouchCorner, attackStroke } from './touchButtons.js';

const KEY_NAMES = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyZ: 'z', Space: ' ', ShiftLeft: 'Shift', Tab: 'Tab', Escape: 'Escape', Enter: 'Enter', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', Equal: '=', Minus: '-' };
function synth(type, code) {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: KEY_NAMES[code] ?? code, bubbles: true }));
}

function codeFor(action) {
  const b = bindings();
  return getBinding(b, action) ?? getBinding(b, action, false);
}
const codesOf = (code) => (code == null ? [] : (getCombo(code) ?? [code]));

/**
 * @param canvas
 * @param hooks { look(dx,dy), attack?(dx,dy,held), tap?(x,y), locked?(), dial?, enhanced?, cycleMode?(), socialInteract?(), overlayActive?(), paused?(), stickRuns?(), aimHold?(), cardTable?(), cardHeld?() }
 * @returns { el, setLockDot(x,y)|setLockDot(null), axes(), dispose() }
 */
export function attachTouch(canvas, hooks = {}) {
  noteHostInput(hooks);
  if (!isTouchDevice()) return null;

  const ui = document.createElement('div');
  ui.id = 'touch-ui';
  const face = hooks.enhanced ? `${PIXEL_FONT_CSS}font-weight:500;font-size:15px;` : 'font:600 15px system-ui,-apple-system,"Segoe UI",sans-serif';
  const entryFace = hooks.enhanced ? `${PIXEL_FONT_CSS}font-weight:600;font-size:18px;` : 'font:600 18px system-ui,-apple-system,sans-serif';
  ui.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:5;${face};-webkit-user-select:none;user-select:none;-webkit-touch-callout:none`;
  document.body.appendChild(ui);

  const buzz = (ms) => {
    if (!getPref('touchHaptics')) return;
    try { navigator.vibrate?.(ms); } catch { }
  };

  let fsAsked = false;
  function askFullscreen() {
    if (fsAsked || !getPref('touchFullscreen')) return;
    fsAsked = true;
    try {
      const de = document.documentElement;
      if (!de?.requestFullscreen || document.fullscreenElement) return;
      const lock = () => { try { globalThis.screen?.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { } };
      de.requestFullscreen({ navigationUI: 'hide' })?.then?.(lock, () => {});
    } catch { }
  }

  const stick = document.createElement('div');
  stick.style.cssText = `position:absolute;width:${STICK_RADIUS * 2}px;height:${STICK_RADIUS * 2}px;box-sizing:border-box;border:2px solid rgba(255,255,255,.28);border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.06),rgba(255,255,255,0) 70%);display:none`;
  const nub = document.createElement('div');
  nub.style.cssText = 'position:absolute;width:44px;height:44px;margin:-22px;left:50%;top:50%;background:rgba(255,255,255,.42);border-radius:50%;box-shadow:0 2px 10px rgba(0,0,0,.45)';
  stick.appendChild(nub);
  ui.appendChild(stick);
  const fixedStick = () => getPref('touchStickAnchor') === 'fixed';
  const fixedCentre = () => {
    const r = canvas.getBoundingClientRect();
    return [FIXED_STICK_INSET + STICK_RADIUS, r.height - FIXED_STICK_INSET - STICK_RADIUS];
  };
  function placeStick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    stick.style.left = `${cx + r.left - STICK_RADIUS}px`;
    stick.style.top = `${cy + r.top - STICK_RADIUS}px`;
    stick.style.display = 'block';
    nub.style.transform = 'translate(0,0)';
  }
  function restStick() {
    if (fixedStick()) { const [cx, cy] = fixedCentre(); placeStick(cx, cy); }
    else stick.style.display = 'none';
  }
  restStick();

  const dot = document.createElement('div');
  dot.style.cssText = 'position:absolute;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.75),0 0 6px rgba(0,0,0,.6);display:none';
  ui.appendChild(dot);
  function setLockDot(x, y) {
    if (x == null) { dot.style.display = 'none'; return; }
    if (dot.style.display !== 'block') buzz(20);
    const r = canvas.getBoundingClientRect();
    dot.style.left = `${x + r.left}px`;
    dot.style.top = `${y + r.top}px`;
    dot.style.display = 'block';
  }

  const held = new Set();
  const down = (code) => { if (!held.has(code)) { held.add(code); synth('keydown', code); } };
  const up = (code) => { if (held.has(code)) { held.delete(code); synth('keyup', code); } };
  const tapCodes = (ks) => {
    for (const k of ks) synth('keydown', k);
    for (const k of [...ks].reverse()) if (!held.has(k)) synth('keyup', k);
  };
  const tap = (code) => tapCodes(codesOf(code));
  const downAction = (action) => { const c = codeFor(action); for (const k of codesOf(c)) down(k); return c; };
  const upCode = (code, keep = null) => { for (const k of codesOf(code).reverse()) if (!keep?.has(k)) up(k); };
  const tapAction = (action) => tapCodes(codesOf(codeFor(action)));

  const BTN_REST = 'rgba(14,16,19,.55)', BTN_DOWN = 'rgba(120,120,120,.6)';
  function button(label, x, y, w, onDown, onUp) {
    const b = document.createElement('div');
    b.className = 'dftouch-btn';
    b.textContent = label;
    b.style.cssText = `position:absolute;${x};${y};width:${w}px;height:48px;line-height:48px;text-align:center;color:#eee;background:${BTN_REST};border:1px solid rgba(255,255,255,.22);border-radius:14px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:auto;touch-action:none;transition:transform .08s,background .08s`;
    const rest = () => { b.style.background = BTN_REST; b.style.transform = 'scale(1)'; };
    b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); askFullscreen(); b.style.background = BTN_DOWN; b.style.transform = 'scale(.94)'; buzz(10); onDown(); }, { passive: false });
    b.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); rest(); onUp && onUp(); }, { passive: false });
    b.addEventListener('touchcancel', () => { rest(); onUp && onUp(); });
    ui.appendChild(b);
    return b;
  }

  if (hooks.dial) button('◆', edge('left', 16), edge('top', 16), 48, () => tapAction('QuickDial'));
  button('≡', edge('left', hooks.dial ? 72 : 16), edge('top', 16), 48, () => tapAction('Escape'));
  const slotHeld = new Map();
  let slotButtons = [], cornerSig = '', attacking = null, attackSeq = 0;
  const placeRight = (b, px) => { b.style.right = `calc(${px}px + env(safe-area-inset-right, 0px))`; };
  let modeBtn = null, socialBtn = null;
  const afterFrames = (fn) => { const raf = globalThis.requestAnimationFrame; if (typeof raf === 'function') raf(() => raf(fn)); else fn(); };
  function layoutCorner() {
    const actions = touchButtonSlots(getPref).filter((a) => a.kind !== 'attack' || typeof hooks.attack === 'function');
    const sig = actions.map((a) => a.id).join(',');
    if (sig === cornerSig) return;
    cornerSig = sig;
    for (const [b, c] of slotHeld) { slotHeld.delete(b); upCode(c, liveNeeds()); }
    if (attacking) { attacking = null; hooks.attack?.(0, 0, false); }
    for (const b of slotButtons) b.remove();
    slotButtons = [];
    const { slots, mode, social } = layoutTouchCorner(actions, { mode: !!modeBtn, social: !!socialBtn });
    for (const { action, right } of slots) {
      let b = null;
      const at = [edge('right', right), edge('bottom', 16), action.w ?? 60];
      if (action.kind === 'hold') {
        b = button(action.glyph, ...at, () => { slotHeld.set(b, downAction(action.id)); }, () => {
          const c = slotHeld.get(b) ?? null; slotHeld.delete(b);
          const lift = () => { if (!slotHeld.has(b)) upCode(c, liveNeeds()); };
          if (action.liftLate) afterFrames(lift); else lift();
        });
        if (action.id === 'Jump') jumpSlides(b);
      } else if (action.kind === 'tap') {
        const shared = DEFAULT_SHARES.some(([, a]) => a === action.id);
        b = button(action.glyph, ...at, () => { if (!(shared && hooks.padAction?.(action.id))) tapAction(action.id); });
      } else if (action.kind === 'attack') {
        const seq = () => attackSeq;
        b = button(action.glyph, ...at, () => { if (hooks.paused?.()) return; const s = attackStroke(); if (attacking === b) hooks.attack(0, 0, false); attacking = b; attackSeq++; hooks.attack(s.dx, s.dy, true); },
          () => {
            if (attacking !== b) return;
            const mine = seq();
            afterFrames(() => { if (attacking === b && attackSeq === mine) { attacking = null; hooks.attack(0, 0, false); } });
          });
      }
      if (!b) continue;
      b.setAttribute?.('aria-label', action.label);
      slotButtons.push(b);
    }
    if (modeBtn) placeRight(modeBtn, mode);
    if (socialBtn) placeRight(socialBtn, social);
  }
  function jumpSlides(b) {
    let at = null, travel = 0;
    b.addEventListener('touchstart', (e) => { const t = e.changedTouches?.[0]; at = t ? [t.clientX, t.clientY] : null; travel = 0; }, { passive: false });
    b.addEventListener('touchmove', (e) => {
      e.preventDefault?.();
      const t = e.changedTouches?.[0];
      if (!t || !at || !touchSpire()) return;
      const dx = t.clientX - at[0], dy = t.clientY - at[1];
      at = [t.clientX, t.clientY];
      travel += Math.hypot(dx, dy);
      if (travel < TAP_PX || hooks.cardTable?.() || hooks.paused?.()) return;
      hooks.look?.(dx * TOUCH_LOOK_GAIN * lookNorm(), dy * TOUCH_LOOK_GAIN * lookNorm());
    }, { passive: false });
  }
  if (hooks.cycleMode) {
    modeBtn = button('grab', edge('right', 160), edge('bottom', 16), 64,
      () => { modeBtn.textContent = hooks.cycleMode(); });
  }
  if (hooks.socialInteract) socialBtn = button('☺', edge('right', hooks.cycleMode ? 232 : 160), edge('bottom', 16), 48, () => { hooks.socialInteract(); });
  layoutCorner();

  const nav = document.createElement('div');
  nav.style.cssText = 'position:absolute;inset:0;display:none;pointer-events:none';
  ui.appendChild(nav);
  const navBtn = (label, code, dx) => {
    const b = button(label, edge('right', dx), edge('top', 16), 44, () => tap(code));
    nav.appendChild(b);
  };
  navBtn('↑', 'ArrowUp', 262); navBtn('↓', 'ArrowDown', 212);
  navBtn('+', 'Equal', 162); navBtn('−', 'Minus', 112);
  navBtn('⏎', 'Enter', 62); navBtn('✕', 'Escape', 12);
  let entry = null;
  const sendText = (text) => { for (const ch of text) window.dispatchEvent(new KeyboardEvent('keydown', { key: ch, code: '', bubbles: true })); };
  function closeEntry() { if (entry) { entry.remove(); entry = null; } }
  function openEntry({ numeric = false } = {}) {
    if (entry) { entry.focus?.(); return true; }
    entry = document.createElement('input');
    entry.type = 'text';
    entry.autocapitalize = numeric ? 'off' : 'words';
    entry.autocomplete = 'off';
    if (numeric) entry.inputMode = 'numeric';
    entry.placeholder = numeric ? '0' : 'name';
    entry.style.cssText = `position:fixed;z-index:${TOUCH_ENTRY_Z};left:50%;${edge('top', 76)};transform:translateX(-50%);width:min(70vw,360px);height:48px;padding:0 16px;box-sizing:border-box;${entryFace};color:#eee;background:rgba(14,16,19,.85);border:1px solid rgba(255,255,255,.3);border-radius:14px;outline:none;pointer-events:auto`;
    entry.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const t = entry.value; closeEntry(); if (t) sendText(t); }
      else if (e.key === 'Escape') closeEntry();
    });
    document.body.appendChild(entry);
    entry.focus?.();
    return true;
  }
  _openEntry = openEntry;
  {
    const b = button('abc', edge('right', 312), edge('top', 16), 44, () => { openEntry(); });
    nav.appendChild(b);
    const ok = button('✓', edge('right', 362), edge('top', 16), 44, () => { if (!entry) return; const t = entry.value; closeEntry(); if (t) sendText(t); });
    nav.appendChild(ok);
  }
  const navTimer = setInterval(() => {
    const classicUp = !!hooks.overlayActive?.() && !overlayOpen();
    nav.style.display = classicUp ? 'block' : 'none';
    if (!classicUp) closeEntry();
    if (hooks.overlayActive?.()) dot.style.display = 'none';
    setGyro(!!getPref('touchGyroLook'));
    if (stickId === null && fixedStick() !== (stick.style.display === 'block')) restStick();
    if (!slotHeld.size && !attacking) layoutCorner();
  }, NAV_POLL_MS);

  let gyroOn = false, gyroT = 0;
  const onMotion = (e) => {
    const now = e.timeStamp ?? performance.now();
    const dt = gyroT ? (now - gyroT) / 1000 : 0;
    gyroT = now;
    if (!(dt > 0) || dt > GYRO_MAX_DT || hooks.paused?.() || hooks.cardTable?.()) return;
    const d = gyroLookDelta(e.rotationRate, globalThis.screen?.orientation?.type ?? 'landscape-primary', dt, lookScale(), getPref('touchGyroSensitivity'));
    if (d.dx || d.dy) hooks.look?.(d.dx, d.dy);
  };
  function setGyro(on) {
    if (on === gyroOn) return;
    gyroOn = on; gyroT = 0;
    try { window[on ? 'addEventListener' : 'removeEventListener']?.('devicemotion', onMotion); } catch { }
  }
  let motionAsked = false;
  function askMotion() {
    if (motionAsked || !getPref('touchGyroLook')) return;
    motionAsked = true;
    try { globalThis.DeviceMotionEvent?.requestPermission?.()?.catch?.(() => {}); } catch { }
  }
  setGyro(!!getPref('touchGyroLook'));

  let stickId = null, stickOrigin = null, stickStart = 0, stickTravel = 0;
  let stickX = 0, stickY = 0;
  let lookId = null;
  let flick = null;
  const gesture = createGestureRecognizer({ locked: () => !!hooks.locked?.() });
  const local = (tch) => { const r = canvas.getBoundingClientRect(); return [tch.clientX - r.left, tch.clientY - r.top, r.width]; };

  const stickHeld = new Map();
  const liveNeeds = () => {
    const s = new Set();
    for (const c of stickHeld.values()) for (const k of codesOf(c)) s.add(k);
    for (const c of slotHeld.values()) for (const k of codesOf(c)) s.add(k);
    return s;
  };
  function setStickKey(action, want) {
    const cur = stickHeld.get(action) ?? null;
    const code = want ? codeFor(action) : null;
    if (cur === code) return;
    if (cur != null) { stickHeld.delete(action); upCode(cur, liveNeeds()); }
    if (code != null) { for (const k of codesOf(code)) down(k); stickHeld.set(action, code); }
  }
  function releaseStick() { for (const a of [...stickHeld.keys()]) setStickKey(a, false); }

  function setStickKeys(dx, dy, mag) {
    const on = (action, v) => setStickKey(action, v);
    const dead = mag < 0.25;
    on('MoveForwards', !dead && dy < 0 && Math.abs(dy) >= Math.abs(dx) * 0.414);
    on('MoveBackwards', !dead && dy > 0 && Math.abs(dy) >= Math.abs(dx) * 0.414);
    on('MoveLeft', !dead && dx < 0 && Math.abs(dx) >= Math.abs(dy) * 0.414);
    on('MoveRight', !dead && dx > 0 && Math.abs(dx) >= Math.abs(dy) * 0.414);
    on('Run', !dead && (mag >= RUN_THROW || !!touchSpire()?.span) && hooks.stickRuns?.() !== false);
  }

  let swiping = false;
  const lookNorm = () => lookNormalisation(canvas.getBoundingClientRect().height, getPref('touchLookSensitivity'));
  function route(events) {
    const paused = !!hooks.paused?.();
    const table = !!hooks.cardTable?.();
    for (const ev of events) {
      if (table) { if (ev.type === 'swipe' && swiping) { swiping = false; hooks.attack?.(0, 0, false); } continue; }
      if (ev.type === 'look') {
        if (!paused) hooks.look?.(ev.dx * TOUCH_LOOK_GAIN * lookNorm(), ev.dy * TOUCH_LOOK_GAIN * lookNorm());
      } else if (ev.type === 'swipe') {
        if (ev.held) {
          if (paused) { if (swiping) { swiping = false; hooks.attack?.(0, 0, false); } continue; }
          if (swiping && hooks.aimHold?.()) { hooks.look?.(ev.dx * TOUCH_LOOK_GAIN * lookNorm(), ev.dy * TOUCH_LOOK_GAIN * lookNorm()); continue; }
          if (!swiping) buzz(15);
          swiping = true;
        } else swiping = false;
        hooks.attack?.(ev.dx, ev.dy, ev.held);
      } else if (ev.type === 'tap') {
        hooks.tap?.(ev.x, ev.y);
      }
    }
  }

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    askFullscreen(); askMotion();
    for (const t of e.changedTouches) {
      const [x, y, w] = local(t);
      const fixed = fixedStick();
      const fc = fixed ? fixedCentre() : null;
      const onStick = !fixed || Math.hypot(x - fc[0], y - fc[1]) <= STICK_RADIUS * FIXED_STICK_REACH;
      if (x < w / 2 && stickId === null && onStick && !hooks.cardHeld?.()) {
        stickId = t.identifier;
        stickStart = e.timeStamp; stickTravel = 0; stickX = stickY = 0;
        stickOrigin = fixed ? fc : [x, y];
        placeStick(stickOrigin[0], stickOrigin[1]);
      } else if (lookId === null) {
        lookId = t.identifier;
        flick = touchSpire() ? { y, t: e.timeStamp } : null;
        route(gesture.begin(x, y, e.timeStamp));
      }
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        const [x, y] = local(t);
        let dx = x - stickOrigin[0], dy = y - stickOrigin[1];
        const len = Math.hypot(dx, dy);
        stickTravel = Math.max(stickTravel, len);
        const mag = Math.min(1, len / STICK_RADIUS);
        if (len > STICK_RADIUS) { dx *= STICK_RADIUS / len; dy *= STICK_RADIUS / len; }
        nub.style.transform = `translate(${dx}px,${dy}px)`;
        setStickKeys(dx / STICK_RADIUS, dy / STICK_RADIUS, mag);
        ({ x: stickX, y: stickY } = analogAxes(dx, dy, STICK_RADIUS));
        if (touchSpire()?.span && (stickX || stickY)) ({ x: stickX, y: stickY } = egFullThrow({ x: stickX, y: stickY }));
      } else if (t.identifier === lookId) {
        const [x, y] = local(t);
        route(gesture.move(x, y, e.timeStamp));
        if (flick && e.timeStamp - flick.t > EG_FLICK_MS) flick = null;
        else if (flick && egTouchFlick(flick.y, flick.t, y, e.timeStamp)) {
          flick = null;
          if (!hooks.paused?.() && !hooks.cardTable?.()) { const c = downAction('Jump'); afterFrames(() => upCode(c, liveNeeds())); buzz(10); }
        }
      }
    }
  }, { passive: false });

  const endTouch = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        stickId = null;
        stickX = stickY = 0;
        restStick();
        releaseStick();
        if (e.type !== 'touchcancel' && stickTravel < TAP_PX && (e.timeStamp - stickStart) <= TAP_MS) {
          if (!hooks.cardTable?.()) hooks.tap?.(stickOrigin[0], stickOrigin[1], { lockOnly: true });
        }
      } else if (t.identifier === lookId) {
        lookId = null;
        flick = null;
        route(e.type === 'touchcancel' ? gesture.cancel() : gesture.end(e.timeStamp));
      }
    }
  };
  canvas.addEventListener('touchend', endTouch, { passive: false });
  canvas.addEventListener('touchcancel', endTouch, { passive: false });

  return {
    el: ui,
    setLockDot,
    axes: () => (stickId !== null && getPref('touchAnalogStick') ? { x: stickX, y: stickY } : null),
    dispose() { clearInterval(navTimer); setGyro(false); closeEntry(); ui.remove(); if (_openEntry === openEntry) _openEntry = null; },
  };
}
