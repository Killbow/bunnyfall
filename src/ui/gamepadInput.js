import { bindings, noteHostInput } from './input.js';
import { getBinding, getAxisBinding, getAxisInversion, getJoystickUIBinding, DEFAULT_SHARES } from './inputActions.js';
import { unityAxes, unityButtons, axisNumber, axisKeyDown, axisKeyName, parseAxisKeyName, movementAxes, cameraAxes, controllerLookDegrees, controllerSettings, CURSOR_SPEED, NUM_AXES, AXIS_KEY_BASE } from './gamepad.js';
import { getBinding as getBindingOf, isPadCode } from './inputActions.js';
import {
  plusPadActive, ensurePlusPadLayout, plusToggleRun, crossbarInForce, crossbarApi, crossbarSlot, CROSSBAR_CODES, CROSSBAR_HOLD,
  LOOT_DPAD, HELM_DPAD, lockArm, lockPrompts, plusDpadByCode, NEXT_MODE, HOTBAR_ARRANGE_CODE, plusStickSens, scaleStick, plusBindCapturing, lootPrompts, quickActApi, cycleTab, spatialStep, scrollAt, domTargetAt, domPointer, domHoverChange, interactiveAt, markHover, showPrompts, windowPrompts, activeTabStrip, controlRectNear,
} from './plusPad.js';
import { padCursorAssist, createPadCursorState, stepPadCursor, linearPadCursorStep, padCursorCanvasTargets, pullTargetAmong, PAD_CURSOR } from './padCursor.js';
import { GAUNTLET_POINT, GAUNTLET_PRESS } from './plusCursor.js';
import { dfuCursorUrl } from './cursor.js';
import { overlayOpen } from './enhancedOverlays.js';
import { windowLayerOpen } from './kit/layerStack.js';
import { getInt, getBool } from '../platform/settings.js';
import { quickLootSelection, quickLootWheel } from '../items/quickLoot.js';
import { lookScale } from './lookSettings.js';
import { getInteractionMode, nextInteractionMode, MODE_ACTIONS } from '../player/interactionMode.js';
import { setControllerLook } from '../player/lookFilter.js';
import { cursorActive } from '../player/pointerLock.js';
import { padFamilyOf, setPadFamily } from './padGlyphs.js';

const MENU_BUTTONS = Object.freeze(['JoystickButton0', 'JoystickButton1', 'JoystickButton2', 'JoystickButton3', 'JoystickButton4', 'JoystickButton5',
  'JoystickButton8', 'JoystickButton9', 'JoystickAxis9Button0', 'JoystickAxis10Button0',
  'JoystickAxis7Button0', 'JoystickAxis7Button1', 'JoystickAxis6Button0', 'JoystickAxis6Button1']);
const DPAD_DOWN = 'JoystickAxis7Button1';
const modeActionOf = (mode) => Object.keys(MODE_ACTIONS).find((a) => MODE_ACTIONS[a] === mode) ?? null;
export const DPAD_HOLD_S = 0.45;
const SHARE_ACTIONS = new Set(DEFAULT_SHARES.map(([, action]) => action));
export const GLASS_PAD_ZOOM = 'JoystickButton9';
const DPAD_DIRS = Object.freeze([['JoystickAxis7Button0', 'up'], ['JoystickAxis7Button1', 'down'], ['JoystickAxis6Button1', 'left'], ['JoystickAxis6Button0', 'right']]);

const PADHIDE_CSS = 'html.plus-padhide.plus-padhide, html.plus-padhide.plus-padhide *, html.plus-padhide.plus-padhide *::before, html.plus-padhide.plus-padhide *::after { cursor: none !important; }';
let padHidden = false;
function padHideMouse(on) {
  const d = globalThis.document;
  if (!d?.documentElement || padHidden === !!on) return;
  padHidden = !!on;
  if (on && !d.getElementById('plus-padhide-style') && d.head) {
    const st = d.createElement('style'); st.id = 'plus-padhide-style'; st.textContent = PADHIDE_CSS; d.head.append(st);
  }
  d.documentElement.classList.toggle('plus-padhide', padHidden);
}

export const SWING_PX_PER_SEC = 800;

const MOUSE_CODE_OF_UI = Object.freeze({ LeftClick: 'Mouse0', RightClick: 'Mouse1', MiddleClick: 'Mouse2' });
const DOM_BUTTON_OF_UI = Object.freeze({ LeftClick: 0, MiddleClick: 1, RightClick: 2 });
export const CURSOR_SIZE = 32;
const CURSOR_ART = dfuCursorUrl();

function defaultMakeEvent(type, init) {
  const Ctor = type.startsWith('pointer') && typeof globalThis.PointerEvent === 'function' ? globalThis.PointerEvent : globalThis.MouseEvent;
  return new Ctor(type, init);
}

function synth(type, code) {
  (globalThis.document ?? window).dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
}

export function hasGamepadApi() {
  return typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
}

export function pickPad(list) {
  let fallback = null;
  for (const p of list ?? []) {
    if (!p || p.connected === false) continue;
    if (p.mapping === 'standard') return p;
    if (p.mapping === '' && !fallback) fallback = p;
  }
  return fallback;
}

/**
 * @param canvas
 * @param hooks { look(dx, dy), attack(dx, dy, held), overlayActive(), paused?(), aimHold?() }
 * @returns { tick(dt), axes(), usingController(), dispose() }
 */
export function attachGamepad(canvas, hooks = {}, { getPads = null, dispatch = synth, makeEvent = defaultMakeEvent } = {}) {
  noteHostInput(hooks);
  if (!getPads && !hasGamepadApi()) return null;
  getPads ??= () => navigator.getGamepads();
  const axes = new Float32Array(NUM_AXES + 1);
  const buttons = new Set();
  const held = new Set();
  let analog = null;
  let usingController = false;
  let mouseMoved = false;
  let swinging = false;
  let lastMouse = null;
  let cursor = null;
  const cursorFeel = createPadCursorState();
  const capturedHeld = new Set();
  const cursorHeld = {};
  let cursorEl = null;
  const P = { layout: false, runLatch: false, runPrev: false, runIdle: 0, lbPrev: false, rbPrev: false, setOrder: 0,
    stale: new Set(), lastOverlay: false, lastFreed: false, btnPrev: null, stickPrev: false, handsOff: false, lootUp: false, lootRep: {}, helmUp: false, helm: {}, xbSet: null, xbHeld: new Set(), holdUsed: new Set(), xbPrev: new Set(), menuPrev: new Set(), placeTaken: new Set(), dh: {}, padMap: null, padMapCode: null, padMapSeen: false, padMapAge: 0, scroll: 0, domOver: null, promptAt: 0, tabs: false, plusCursor: null };
  let paneCapturing = () => false;
  import('./enhancedControls.js').then((m) => { if (typeof m.captureArmed === 'function') paneCapturing = m.captureArmed; }).catch(() => {});
  const capturing = () => paneCapturing() || plusBindCapturing();
  let lockGraceUntil = 0;
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const onLockChange = () => { lockGraceUntil = nowMs() + 300; };
  globalThis.document?.addEventListener?.('pointerlockchange', onLockChange);
  const onMouseMove = (e) => {
    if (e.isTrusted === false) return;
    if (nowMs() < lockGraceUntil) return;
    if (e.movementX || e.movementY) mouseMoved = true;
    if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) lastMouse = [e.clientX, e.clientY];
  };
  window.addEventListener('mousemove', onMouseMove);
  let keyboardUsed = false;
  // Only a real keystroke (isTrusted) counts as a hand on the keyboard; the pad's own presses are synthetic.
  const onKeyDown = (e) => { if (e.isTrusted === false) return; keyboardUsed = true; };
  window.addEventListener('keydown', onKeyDown, true);
  const cursorShow = (on) => {
    if (canvas?.style) canvas.style.cursor = on ? 'none' : '';
    if (typeof document === 'undefined' || !document.body) return;
    if (on && !cursorEl) {
      cursorEl = document.createElement('div');
      cursorEl.style.cssText = `position:fixed;left:0;top:0;width:${CURSOR_SIZE}px;height:${CURSOR_SIZE}px;pointer-events:none;background:url("${CURSOR_ART}") no-repeat;image-rendering:pixelated;display:none`;
      cursorEl.style.zIndex = '2147483001';
      document.body.appendChild(cursorEl);
    }
    if (!cursorEl) return;
    const plusNow = on && plusPadActive();
    if (P.plusCursor !== plusNow) {
      P.plusCursor = plusNow;
      cursorEl.style.width = plusNow ? '31px' : `${CURSOR_SIZE}px`;
      cursorEl.style.height = plusNow ? '32px' : `${CURSOR_SIZE}px`;
      cursorEl.style.backgroundImage = `url("${plusNow ? GAUNTLET_POINT : CURSOR_ART}")`;
    }
    if (plusNow) {
      const pressed = Object.values(cursorHeld).some(Boolean);
      const want = `url("${pressed ? GAUNTLET_PRESS : GAUNTLET_POINT}")`;
      if (cursorEl.style.backgroundImage !== want) cursorEl.style.backgroundImage = want;
    }
    cursorEl.style.display = on ? 'block' : 'none';
    if (on && cursor) { cursorEl.style.left = `${cursor[0]}px`; cursorEl.style.top = `${cursor[1]}px`; }
  };
  const domDown = {};
  const heldMask = () => (cursorHeld.LeftClick ? 1 : 0) | (cursorHeld.RightClick ? 2 : 0) | (cursorHeld.MiddleClick ? 4 : 0);
  const pointerAt = (type, button) => {
    if (!cursor) return;
    {
      const t = domTargetAt(cursor[0], cursor[1], canvas);
      const phase = type === 'pointerdown' ? 'down' : type === 'pointerup' ? 'up' : 'move';
      if (phase === 'move') {
        if (t !== P.domOver) { domHoverChange(P.domOver, t, { x: cursor[0], y: cursor[1], makeEvent }); P.domOver = t; }
        markHover(t ? interactiveAt(cursor[0], cursor[1]) : null);
      }
      if (phase === 'down') domDown[button] = t;
      const at = phase === 'up' ? (t ?? domDown[button]) : t;
      if (phase === 'up') domDown[button] = null;
      if (at) { domPointer(at, phase, { x: cursor[0], y: cursor[1], button, buttons: phase === 'move' ? heldMask() : undefined, makeEvent }); return; }
    }
    const buttons = type === 'pointerup' ? 0 : type === 'pointermove' ? heldMask() : (button === 0 ? 1 : button === 2 ? 2 : 4);
    canvas.dispatchEvent(makeEvent(type, { clientX: cursor[0], clientY: cursor[1], button, buttons, pointerType: 'mouse', pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
  };
  const cursorRelease = () => {
    for (const ui of Object.keys(cursorHeld)) if (cursorHeld[ui]) { cursorHeld[ui] = false; pointerAt('pointerup', DOM_BUTTON_OF_UI[ui]); }
  };

  const press = (code) => { if (!held.has(code)) { held.add(code); dispatch('keydown', code); } };
  const helmLetGo = () => {
    for (const [code, st] of Object.entries(P.helm)) { if (st.held) hooks.helm?.gesture?.(HELM_DPAD[code], 'release'); st.t = -1; st.held = false; }
  };
  const releaseAll = (keep = null) => {
    for (const code of [...held]) if (!keep?.has(code)) { held.delete(code); dispatch('keyup', code); }
  };
  const codeOf = (store, action) => getBinding(store, action) ?? getBinding(store, action, false);
  const padDownIn = (axesNow, code) => !!code && (buttons.has(code) || (code.startsWith('JoystickAxis') && axisKeyDown(axesNow, parseAxisKeyName(code) ?? -1)));

  function plusFrame({ b, wanted, overlay, dt, padDown, moving, axes: ax }) {
    const swallowed = new Set();
    const dpad = plusDpadByCode();
    const fireDpad = (action, code) => {
      if (!action) return;
      const name = action === NEXT_MODE ? modeActionOf(nextInteractionMode(getInteractionMode())) : action;
      if (SHARE_ACTIONS.has(name)) { try { if (hooks.padAction?.(name)) return; } catch (e) { console.warn('[gamepad] pad action:', e?.message ?? e); } }
      const c = name ? codeOf(b, name) : null;
      if (!c) { try { hooks.padAction?.(name); } catch (e) { console.warn('[gamepad] pad action:', e?.message ?? e); } return; }
      wanted.add(c);
      if (action === 'AutoMap' || action === 'TravelMap') { P.padMap = action; P.padMapCode = code; P.padMapSeen = false; P.padMapAge = 0; }
    };
    const runCode = getBindingOf(b, 'Run', false);
    if (plusToggleRun() && runCode && isPadCode(runCode)) {
      const d = padDown(runCode);
      if (d && !P.runPrev && !overlay) { P.runLatch = !P.runLatch; P.runIdle = 0; }
      P.runPrev = d;
      P.runIdle = moving ? 0 : P.runIdle + dt;
      if (overlay || P.runIdle > 0.5) P.runLatch = false;
      wanted.delete(runCode);
      if (P.runLatch) wanted.add(runCode);
    } else P.runLatch = false;
    const lb = buttons.has(CROSSBAR_HOLD[0]), rb = buttons.has(CROSSBAR_HOLD[1]);
    if (lb && !P.lbPrev) P.setOrder = 0;
    if (rb && !P.rbPrev) P.setOrder = 1;
    P.lbPrev = lb; P.rbPrev = rb;
    const xbOn = !overlay && crossbarInForce();
    const lootUp = !overlay && !lb && !rb && lootListed();
    P.lootUp = lootUp;
    const helmUp = !overlay && !lb && !rb && !lootUp && !!hooks.helm?.up?.();
    if (P.helmUp && !helmUp) helmLetGo();
    P.helmUp = helmUp;
    const boardUp = !overlay && !lb && !rb && !lootUp && !helmUp && !!hooks.board?.up?.();
    const set = !xbOn ? null : lb && rb ? P.setOrder : lb ? 0 : rb ? 1 : null;
    const downNow = new Set();
    for (const code of CROSSBAR_CODES) if (padDown(code)) downNow.add(code);
    if (xbOn) {
      // A hold button keeps its own binding (LB: Guard) from the first frame, until a slot is used in that hold.
      for (const c of CROSSBAR_HOLD) if (!buttons.has(c)) P.holdUsed.delete(c); else if (P.holdUsed.has(c)) wanted.delete(c);
      for (const code of CROSSBAR_CODES) {
        if (!downNow.has(code)) { P.xbHeld.delete(code); continue; }
        if (set !== null && !P.xbPrev.has(code)) { P.xbHeld.add(code); crossbarApi()?.press?.(crossbarSlot(set, code)); for (const c of CROSSBAR_HOLD) if (buttons.has(c)) { P.holdUsed.add(c); wanted.delete(c); } }
        if (P.xbHeld.has(code)) { swallowed.add(code); wanted.delete(code); continue; }
        const bare = dpad[code];
        if (bare && !lootUp && !helmUp && !boardUp) {
          wanted.delete(code); swallowed.add(code);
          if (bare.hold) continue;
          if (set === null && !P.xbPrev.has(code)) fireDpad(bare.tap, code);
        }
      }
      for (const [code, act] of Object.entries(dpad)) {
        const st = P.dh[code] ??= { t: -1, fired: false };
        if (!act.hold) { st.t = -1; continue; }
        const now = downNow.has(code);
        if (now && !P.xbPrev.has(code)) { st.t = set === null && !lootUp && !helmUp && !boardUp ? 0 : -1; st.fired = false; }
        if (st.t >= 0 && (set !== null || lootUp || helmUp || boardUp)) st.t = -1;
        if (st.t < 0) continue;
        if (now) {
          st.t += dt;
          if (!st.fired && st.t >= DPAD_HOLD_S) { st.fired = true; fireDpad(act.hold, code); }
        } else {
          if (!st.fired) fireDpad(act.tap, code);
          st.t = -1;
        }
      }
    } else { P.xbHeld.clear(); for (const st of Object.values(P.dh)) st.t = -1; }
    if (lootUp) {
      for (const [code, act] of Object.entries(LOOT_DPAD)) {
        wanted.delete(code); swallowed.add(code);
        const down = downNow.has(code), fresh = down && !P.xbPrev.has(code);
        if (act === 'up' || act === 'down') {
          if (!down) { P.lootRep[code] = 0; continue; }
          P.lootRep[code] = fresh ? 0.35 : (P.lootRep[code] ?? 0) - dt;
          if (fresh || P.lootRep[code] <= 0) { if (!fresh) P.lootRep[code] = 0.12; quickLootWheel(act === 'up' ? -1 : 1); }
        } else if (fresh) { const c = codeOf(b, act); if (c) wanted.add(c); }
      }
    }
    if (helmUp) {
      for (const [code, dir] of Object.entries(HELM_DPAD)) {
        wanted.delete(code); swallowed.add(code);
        const st = P.helm[code] ??= { t: -1, fired: false, held: false };
        const down = downNow.has(code);
        const glassTap = dpad[code]?.tap === 'Spyglass', glassHold = dpad[code]?.hold === 'Spyglass';
        if (down && !P.xbPrev.has(code)) { st.t = 0; st.fired = false; st.held = false; }
        if (st.t < 0) continue;
        if (down) {
          st.t += dt;
          if (!st.fired && st.t >= DPAD_HOLD_S) { st.fired = true; if (glassHold) fireDpad('Spyglass', code); else st.held = !!hooks.helm?.gesture?.(dir, 'hold'); }
        } else {
          if (!st.fired) { if (glassTap) fireDpad('Spyglass', code); else hooks.helm?.gesture?.(dir, 'tap'); }
          else if (st.held) hooks.helm?.gesture?.(dir, 'release');
          st.t = -1; st.held = false;
        }
      }
    }
    P.xbPrev = downNow;
    if (P.xbSet !== set) { P.xbSet = set; crossbarApi()?.setActive?.(set); }
    if (overlay && !capturing()) {
      const menuDown = new Set();
      for (const c of MENU_BUTTONS) if (padDown(c)) menuDown.add(c);
      const edge = (c) => menuDown.has(c) && !P.menuPrev.has(c);
      for (const c of MENU_BUTTONS) { wanted.delete(c); if (c !== 'JoystickButton0' && c !== 'JoystickButton1' && c !== 'JoystickAxis10Button0') swallowed.add(c); }
      const xbApi = crossbarApi();
      for (const c of [...P.placeTaken]) if (!menuDown.has(c)) P.placeTaken.delete(c);
      if (edge(HOTBAR_ARRANGE_CODE) && !P.stale.has(HOTBAR_ARRANGE_CODE)) { try { if (xbApi?.canArrange?.()) xbApi.arrange?.(); } catch (e) { console.warn('[gamepad] arrange:', e?.message ?? e); } }
      let inHand = false;
      try { inHand = !!xbApi?.holding?.() && !!xbApi?.crossbar?.(); } catch { inHand = false; }
      if (inHand && (lb || rb)) {
        const hset = lb && rb ? P.setOrder : lb ? 0 : 1;
        for (const code of CROSSBAR_CODES) {
          if (!edge(code) || P.stale.has(code) || P.placeTaken.has(code)) continue;
          P.placeTaken.add(code);
          try { xbApi.place?.(crossbarSlot(hset, code)); } catch (e) { console.warn('[gamepad] place:', e?.message ?? e); }
        }
      }
      for (const c of P.placeTaken) swallowed.add(c);
      const free = (c) => edge(c) && !P.placeTaken.has(c);
      if (!inHand && edge('JoystickButton4')) cycleTab(-1);
      if (!inHand && edge('JoystickButton5')) cycleTab(1);
      let closeMap = false;
      if (P.padMap) P.padMapSeen = true;
      const mapCode = P.padMapCode ?? DPAD_DOWN;
      if (P.padMap === 'AutoMap' && edge(mapCode) && !P.stale.has(mapCode)) {
        const c = codeOf(b, 'Escape'); if (c) { wanted.add(c); closeMap = true; }
        P.padMap = null;
      }
      if (cursor) {
        const arm = lockArm();
        for (const [c, dir] of DPAD_DIRS) {
          if (!free(c) || (closeMap && c === mapCode)) continue;
          const to = arm?.dpad?.(dir, cursor) ?? spatialStep(cursor, dir);
          if (to) { cursor[0] = to[0]; cursor[1] = to[1]; usingController = true; pointerAt('pointermove', 0); cursorShow(true); }
        }
        if (free('JoystickButton3')) { pointerAt('pointerdown', 2); pointerAt('pointerup', 2); }
        if (free('JoystickButton2')) { try { if (!arm?.auto?.()) quickActApi()?.act?.(globalThis.document?.elementFromPoint?.(cursor[0], cursor[1]) ?? null); } catch (e) { console.warn('[gamepad] quick act:', e?.message ?? e); } }
        const rv = ax[5] ?? 0;
        if (Math.abs(rv) > 0.25) {
          P.scroll += -rv * 900 * dt * plusStickSens('right');
          const step = Math.trunc(P.scroll);
          if (step) { P.scroll -= step; scrollAt(cursor[0], cursor[1], step); }
        } else P.scroll = 0;
      }
      P.menuPrev = menuDown;
    } else {
      P.menuPrev.clear(); P.placeTaken.clear();
      if (P.padMap) { P.padMapAge += dt; if (P.padMapSeen || P.padMapAge > 1) { P.padMap = null; P.padMapSeen = false; } }
    }
    return swallowed;
  }

  const hotbarPrompt = () => {
    try {
      const xb = crossbarApi();
      if (!xb?.canArrange?.()) return null;
      if (xb.holding?.()) return xb.crossbar?.() ? 'handxb' : 'hand';
      return xb.arranging?.() ? 'on' : 'off';
    } catch { return null; }
  };

  let domUp = false, domAt = 0;
  const lootListed = () => { try { return quickLootSelection() != null; } catch { return false; } };
  const domWindowUp = (dt) => {
    domAt -= dt;
    if (domAt > 0) return domUp;
    domAt = 0.2;
    domUp = false;
    const body = globalThis.document?.body;
    if (!body?.children) return false;
    // A kit window (Duty Finder, clues, the name picker, body loot...) has no enhanced- id but stands on the layer stack.
    try { if (windowLayerOpen(globalThis.document)) { domUp = true; return true; } } catch { }
    for (const n of body.children) {
      if (!n.id?.startsWith?.('enhanced-') || !n.getClientRects?.().length) continue;
      const cs = globalThis.getComputedStyle?.(n);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none')) continue;
      domUp = true; break;
    }
    return domUp;
  };

  const SWING_REPEAT = 0.4, STROKE_PX = 60;
  let swingT = 0, swingAlt = false, pulsed = false;
  function plusSwing(down, left, dt) {
    // Gesture mode makes one-frame strokes so the look runs on; aimHold keeps RT held so guns fire on release.
    const gesture = getInt('Controls', 'WeaponSwingMode', 0, 2) === 0 && !getBool('Controls', 'BowDrawback') && !hooks.aimHold?.();
    if (pulsed) { pulsed = false; hooks.attack?.(0, 0, false); }
    if (!down) {
      if (swinging) { swinging = false; if (!gesture) hooks.attack?.(0, 0, false); }
      swingT = 0;
      return;
    }
    const first = !swinging;
    swinging = true;
    swingT -= dt;
    if (!first && swingT > 0) return;
    swingT = SWING_REPEAT;
    let dx, dy;
    if (Math.hypot(left.h, left.v) > 0.5) { const m = Math.hypot(left.h, left.v); dx = (left.h / m) * STROKE_PX; dy = (-left.v / m) * STROKE_PX; }
    else { swingAlt = !swingAlt; dx = swingAlt ? STROKE_PX : -STROKE_PX; dy = STROKE_PX * 0.3; }
    if (gesture) { hooks.attack?.(dx, dy, true, first ? null : { repeat: true }); pulsed = true; }
    else if (first) hooks.attack?.(dx, dy, true);
  }

  function tick(dt) {
    const plus = plusPadActive();
    padHideMouse(plus && usingController);
    const s = controllerSettings();
    const pad = s.enabled ? pickPad(getPads()) : null;
    if (!pad) {
      analog = null;
      if (swinging) { swinging = false; hooks.attack?.(0, 0, false); }
      if (usingController) { usingController = false; setControllerLook(false); }
      capturedHeld.clear();
      setPadFamily(null);
      cursorRelease(); cursorShow(false);
      P.runLatch = false; P.xbHeld.clear(); P.xbPrev.clear(); P.menuPrev.clear();
      for (const st of Object.values(P.dh)) st.t = -1;
      if (P.xbSet !== null) { P.xbSet = null; crossbarApi()?.setActive?.(null); }
      showPrompts(null); markHover(null);
      releaseAll();
      mouseMoved = false; keyboardUsed = false;
      return;
    }
    unityAxes(pad, axes);
    unityButtons(pad, buttons);
    const b = bindings();
    if (plus && !P.layout) { P.layout = true; try { ensurePlusPadLayout(b); } catch (e) { console.warn('[gamepad] Plus layout:', e?.message ?? e); } }
    for (const code of capturedHeld) if (!padDownIn(axes, code)) capturedHeld.delete(code);
    const padDown = (code) => padDownIn(axes, code) && !capturedHeld.has(code) && !(plus && P.stale.has(code));
    const wanted = new Set(buttons);
    for (let key = AXIS_KEY_BASE; key < AXIS_KEY_BASE + NUM_AXES * 2; key++) if (axisKeyDown(axes, key)) wanted.add(axisKeyName(key));
    const mh = axisNumber(getAxisBinding(b, 'MovementHorizontal')), mvn = axisNumber(getAxisBinding(b, 'MovementVertical'));
    let moved = false;
    const overlay = !!hooks.overlayActive?.() || (plus && (!!hooks.paused?.() || overlayOpen() || domWindowUp(dt)));
    const freed = !overlay && usingController && cursorActive();
    const pointerMode = overlay || freed;
    if (plus) {
      const downAll = new Set(buttons);
      for (let key = AXIS_KEY_BASE; key < AXIS_KEY_BASE + NUM_AXES * 2; key++) if (axisKeyDown(axes, key)) downAll.add(axisKeyName(key));
      if (overlay !== P.lastOverlay || freed !== P.lastFreed) { P.lastOverlay = overlay; P.lastFreed = freed; P.stale = downAll; }
      else for (const c of [...P.stale]) if (!downAll.has(c)) P.stale.delete(c);
      for (const c of P.stale) wanted.delete(c);
    }
    if (mh && mvn && !pointerMode) {
      let [lh, lv] = [axes[mh], axes[mvn]];
      if (plus && Math.hypot(lh, lv) > s.deadzone) [lh, lv] = scaleStick(lh, lv, plusStickSens('left'));
      const m = movementAxes(lh, lv, { deadzone: s.deadzone, threshold: s.threshold, invertH: getAxisInversion(b, 'MovementHorizontal'), invertV: getAxisInversion(b, 'MovementVertical') });
      if (m) {
        for (const a of m.actions) { const c = codeOf(b, a); if (c) wanted.add(c); }
        analog = { x: m.x, y: m.y };
        moved = true;
      } else analog = null;
    } else analog = null;
    const ch = axisNumber(getAxisBinding(b, 'CameraHorizontal')), cv = axisNumber(getAxisBinding(b, 'CameraVertical'));
    let look = { x: 0, y: 0 };
    if (ch && cv) {
      look = cameraAxes(axes[ch], axes[cv], { deadzone: s.deadzone, invertH: getAxisInversion(b, 'CameraHorizontal'), invertV: getAxisInversion(b, 'CameraVertical') });
      if (look.x || look.y) moved = true;
    }
    if (mh && mvn && Math.hypot(axes[mh], axes[mvn]) > s.deadzone) moved = true;
    const stickNow = moved;
    // The pad takes the hands back only on a new press or a stick thrown from rest, not on held or drifting input.
    let padEdge = false;
    for (const c of buttons) if (!P.btnPrev?.has(c)) { padEdge = true; break; }
    if (stickNow && !P.stickPrev) padEdge = true;
    P.btnPrev = new Set(buttons); P.stickPrev = stickNow;
    const wasUsing = usingController;
    if (mouseMoved || keyboardUsed) { usingController = false; P.handsOff = true; }
    else if (padEdge || (usingController && (stickNow || buttons.size))) { usingController = true; P.handsOff = false; }
    setPadFamily(usingController || !P.handsOff ? padFamilyOf(pad.id) : null);
    const r0 = canvas?.getBoundingClientRect?.();
    if (usingController && (!wasUsing || !cursor)) {
      cursor = lastMouse ? [lastMouse[0], lastMouse[1]] : r0 ? [r0.left + r0.width / 2, r0.top + r0.height / 2] : [0, 0];
    }
    if (cursor && r0 && r0.width > 0) {
      cursor[0] = Math.min(r0.left + r0.width, Math.max(r0.left, cursor[0]));
      cursor[1] = Math.min(r0.top + r0.height, Math.max(r0.top, cursor[1]));
    }
    mouseMoved = false; keyboardUsed = false;
    setControllerLook(usingController);
    const swallowed = plus ? plusFrame({ b, wanted, overlay, dt, padDown, moving: !!analog, axes, s }) : null;
    const glassUp = !overlay && !!hooks.glass?.up?.();
    const zoomDown = buttons.has(GLASS_PAD_ZOOM), zoomFresh = zoomDown && !P.zoomPrev;
    P.zoomPrev = zoomDown;
    if (glassUp && zoomFresh) { P.glassZoom = true; try { hooks.glass.zoom?.(); } catch (e) { console.warn('[gamepad] glass:', e?.message ?? e); } }
    if (!zoomDown) P.glassZoom = false;
    if (P.glassZoom) wanted.delete(GLASS_PAD_ZOOM);
    const binding = !!capturing();
    if (binding) for (const code of wanted) if (padDownIn(axes, code)) capturedHeld.add(code);
    const uiDown = (code) => !binding && padDown(code) && !swallowed?.has(code);
    for (const [ui, mouse] of Object.entries(MOUSE_CODE_OF_UI)) {
      const code = getJoystickUIBinding(b, ui);
      if (code && uiDown(code) && !pointerMode) wanted.add(mouse);
    }
    const back = getJoystickUIBinding(b, 'Back');
    if (back && uiDown(back) && overlay) { wanted.delete(back); const c = codeOf(b, 'Escape'); if (c) wanted.add(c); }
    if (pointerMode && !binding) for (const ui of Object.keys(DOM_BUTTON_OF_UI)) { const c = getJoystickUIBinding(b, ui); if (c) wanted.delete(c); }
    for (const code of wanted) press(code);
    releaseAll(wanted);
    if (pointerMode && usingController && cursor) {
      let h = mh ? axes[mh] : 0, v = mvn ? axes[mvn] : 0;
      if (getAxisInversion(b, 'MovementHorizontal')) h = -h;
      if (getAxisInversion(b, 'MovementVertical')) v = -v;
      const sens = s.cursorSensitivity * (plus ? plusStickSens('left') : 1);
      let st = null;
      if (padCursorAssist()) {
        const near = controlRectNear(cursor[0], cursor[1], PAD_CURSOR.PULL_RADIUS);
        const target = pullTargetAmong(near ? [near, ...padCursorCanvasTargets()] : padCursorCanvasTargets(), cursor[0], cursor[1]);
        st = stepPadCursor(cursorFeel, { h, v, dt, deadzone: s.deadzone, speed: sens * CURSOR_SPEED, over: !!target?.inside, target, at: cursor });
        if (Math.abs(st.dx) < 0.05 && Math.abs(st.dy) < 0.05) st = null;
      } else if (Math.hypot(h, v) > s.deadzone) {
        st = linearPadCursorStep(h, v, dt, sens);
        if (plus && P.domOver && interactiveAt(cursor[0], cursor[1])) { st.dx *= 0.55; st.dy *= 0.55; }
      }
      if (st) {
        const r = canvas?.getBoundingClientRect?.() ?? { left: 0, top: 0, width: Infinity, height: Infinity };
        cursor[0] = Math.min(r.left + r.width, Math.max(r.left, cursor[0] + st.dx));
        cursor[1] = Math.min(r.top + r.height, Math.max(r.top, cursor[1] + st.dy));
        pointerAt('pointermove', 0);
      }
      for (const [ui, button] of Object.entries(DOM_BUTTON_OF_UI)) {
        const code = getJoystickUIBinding(b, ui);
        const down = !!code && uiDown(code);
        if (down && !cursorHeld[ui]) { cursorHeld[ui] = true; pointerAt('pointerdown', button); }
        else if (!down && cursorHeld[ui]) { cursorHeld[ui] = false; pointerAt('pointerup', button); }
      }
      cursorShow(true);
    } else { cursorRelease(); cursorShow(false); if (plus) markHover(null); }
    if (plus && overlay && usingController) {
      P.promptAt -= dt;
      if (P.promptAt <= 0) { P.promptAt = 0.25; P.tabs = !!activeTabStrip(); P.quick = !!quickActApi()?.available?.(); }
      const arm = lockArm(), uiBack = getJoystickUIBinding(b, 'Back') ?? 'JoystickButton1', uiClick = getJoystickUIBinding(b, 'LeftClick') ?? 'JoystickButton0';
      showPrompts(arm ? lockPrompts({ gentle: !!arm.gentle?.(), click: uiClick, back: uiBack })
        : windowPrompts({ tabs: P.tabs, quick: P.quick, uiBack, uiClick, hotbar: hotbarPrompt(), back: !globalThis.document?.querySelector?.('[data-no-back]') }), padFamilyOf(pad.id));
    } else if (plus && P.lootUp && usingController) showPrompts(lootPrompts({ take: getJoystickUIBinding(b, 'LeftClick') ?? 'JoystickButton0' }), padFamilyOf(pad.id));
    else if (plus && P.helmUp && usingController) showPrompts(hooks.helm?.prompts?.() ?? null, padFamilyOf(pad.id));
    else showPrompts(null);
    const swingBtn = getJoystickUIBinding(b, 'RightClick');
    const swingNow = !!swingBtn && uiDown(swingBtn) && !pointerMode;
    if (plus) plusSwing(swingNow, { h: mh ? axes[mh] : 0, v: mvn ? axes[mvn] : 0 }, dt);
    else if (swingNow && !swinging) { swinging = true; hooks.attack?.(0, 0, true); }
    else if (!swingNow && swinging) { swinging = false; hooks.attack?.(0, 0, false); }
    if ((look.x || look.y) && !pointerMode && hooks.look) {
      const toUnits = (deg) => ((deg * Math.PI) / 180) / lookScale();
      const lookSens = s.lookSensitivity * (plus ? plusStickSens('right') : 1);
      const dx = toUnits(controllerLookDegrees(look.x, dt, lookSens));
      const dy = toUnits(controllerLookDegrees(look.y, dt, lookSens));
      if (swinging && !plus && !hooks.aimHold?.()) hooks.attack?.(look.x * SWING_PX_PER_SEC * dt, -look.y * SWING_PX_PER_SEC * dt, true);
      else hooks.look(dx, -dy);
    }
  }

  return {
    tick,
    axes: () => analog,
    usingController: () => usingController,
    cursor: () => (cursor ? [cursor[0], cursor[1]] : null),
    held: () => new Set(held),
    dispose() { capturedHeld.clear(); padHideMouse(false); showPrompts(null); markHover(null); if (P.xbSet !== null) crossbarApi()?.setActive?.(null); cursorRelease(); cursorShow(false); cursorEl?.remove?.(); cursorEl = null; releaseAll(); setControllerLook(false); setPadFamily(null); window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('keydown', onKeyDown, true); globalThis.document?.removeEventListener?.('pointerlockchange', onLockChange); },
  };
}
