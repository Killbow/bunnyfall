export const PAD = Object.freeze({ A: 0, B: 1, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 });
export const STICK_DIRECTION = 0.5;
export const REPEAT_DELAY_MS = 380;
export const REPEAT_MS = 120;

const pressed = (pad, i) => !!pad?.buttons?.[i]?.pressed;

export function padDirection(pad, prev = null, { stick = true } = {}) {
  if (pressed(pad, PAD.UP)) return 'up';
  if (pressed(pad, PAD.DOWN)) return 'down';
  if (pressed(pad, PAD.LEFT)) return 'left';
  if (pressed(pad, PAD.RIGHT)) return 'right';
  if (!stick) return null;
  const x = Number(pad?.axes?.[0]) || 0, y = Number(pad?.axes?.[1]) || 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < STICK_DIRECTION) return null;
  const still = { right: x >= STICK_DIRECTION, left: x <= -STICK_DIRECTION, down: y >= STICK_DIRECTION, up: y <= -STICK_DIRECTION };
  if (prev && still[prev]) return prev;
  return Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
}

export function pickDoorPad(pads) {
  const live = [...(pads ?? [])].filter((p) => p && p.connected !== false);
  return live.find((p) => p.mapping === 'standard') ?? live[0] ?? null;
}

export function nextFocus(from, candidates, dir) {
  const cx = (r) => r.x + r.w / 2, cy = (r) => r.y + r.h / 2;
  const fx = cx(from), fy = cy(from);
  let best = null, bestScore = Infinity;
  for (const c of candidates) {
    const dx = cx(c.rect) - fx, dy = cy(c.rect) - fy;
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    const across = dir === 'right' || dir === 'left' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 1) continue;
    const score = along + 2 * across;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

export function nearestTo(rect, candidates) {
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  let best = null, bestD = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.rect.x + c.rect.w / 2 - cx, c.rect.y + c.rect.h / 2 - cy);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

export const REFOCUS_MS = 500;
export const REFOCUS_SLOP = 8;
export function padDoorFrame(pad, ui, state, now, { stick = true } = {}) {
  const confirm = pressed(pad, PAD.A) || pressed(pad, PAD.START);
  const back = pressed(pad, PAD.B);
  const dir = padDirection(pad, state.dir, { stick });
  const focusOn = (c) => { if (c) { ui.focus(c.el); state.lastEl = c.el; state.lastRect = c.rect; state.lostAt = null; } };
  if (state.lastEl && !ui.connected(state.lastEl)) {
    const held = ui.active();
    if (held) { state.lastEl = held; state.lastRect = ui.candidates().find((c) => c.el === held)?.rect ?? null; state.lostAt = null; }
  }
  if (state.lastEl && !ui.connected(state.lastEl) && state.lastRect && !ui.active()) {
    state.lostAt ??= now;
    const same = nearestTo(state.lastRect, ui.candidates());
    const off = same ? Math.hypot(same.rect.x - state.lastRect.x, same.rect.y - state.lastRect.y) : Infinity;
    if (off <= REFOCUS_SLOP) focusOn(same);
    else if (now - state.lostAt > REFOCUS_MS) { state.lastEl = null; state.lastRect = null; state.lostAt = null; }
  }
  if (confirm && !state.confirm) {
    if (ui.cursorOut?.()) ui.pressAtCursor?.();
    else {
      const el = ui.active();
      if (el) ui.press(el);
      else focusOn(ui.candidates()[0]);
    }
  }
  if (back && !state.back) ui.back();
  let fire = false;
  if (dir && dir !== state.dir) { fire = true; state.heldAt = now; state.lastRepeat = now; }
  else if (dir && now - state.heldAt >= REPEAT_DELAY_MS && now - state.lastRepeat >= REPEAT_MS) { fire = true; state.lastRepeat = now; }
  if (fire) {
    const el = ui.active();
    if (!el) {
      focusOn(ui.candidates()[0]);
    } else if (!((dir === 'left' || dir === 'right') && ui.step(el, dir))) {
      const all = ui.candidates();
      const from = all.find((c) => c.el === el)?.rect;
      focusOn(from ? nextFocus(from, all.filter((c) => c.el !== el), dir) : all[0]);
    }
  }
  state.confirm = confirm; state.back = back; state.dir = dir;
}

export const DOOR_CURSOR_DEADZONE = 0.19;

export function padDoorCursorFrame(pad, cur, dt, env) {
  const h = Number(pad?.axes?.[0]) || 0, v = -(Number(pad?.axes?.[1]) || 0);
  const live = Math.hypot(h, v) > DOOR_CURSOR_DEADZONE;
  if (!cur.out && !live) return false;
  if (!cur.out) { cur.out = true; cur.pos ??= [env.bounds.w / 2, env.bounds.h / 2]; }
  const law = env.law;
  const speed = env.speed ?? law.SPEED;
  let st;
  if (law.assist()) {
    const near = env.near?.(cur.pos[0], cur.pos[1]) ?? null;
    const target = law.pullTarget(near ? [near] : [], cur.pos[0], cur.pos[1]);
    st = law.step(cur.feel, { h, v, dt, deadzone: DOOR_CURSOR_DEADZONE, speed, over: !!target?.inside, target, at: cur.pos });
  } else if (live) st = law.linear(h, v, dt, speed / law.SPEED);
  else return false;
  if (Math.abs(st.dx) < 0.05 && Math.abs(st.dy) < 0.05) return false;
  cur.pos[0] = Math.min(env.bounds.w - 1, Math.max(0, cur.pos[0] + st.dx));
  cur.pos[1] = Math.min(env.bounds.h - 1, Math.max(0, cur.pos[1] + st.dy));
  return true;
}

const FOCUSABLE = 'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function domDoorUi(doc = globalThis.document) {
  const win = doc.defaultView;
  const scrollParent = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cs = win.getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight || p.scrollWidth > p.clientWidth)) return p;
    }
    return null;
  };
  const reachable = (el, r) => {
    const vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x >= 0 && y >= 0 && x < vw && y < vh) {
      const hit = doc.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) return true;
    }
    const sc = scrollParent(el);
    if (!sc) return false;
    const s = sc.getBoundingClientRect();
    const px = (Math.max(0, s.left) + Math.min(vw, s.right)) / 2, py = (Math.max(0, s.top) + Math.min(vh, s.bottom)) / 2;
    const hit = doc.elementFromPoint(px, py);
    return !!hit && sc.contains(hit);
  };
  const candidates = () => {
    const out = [];
    for (const el of doc.querySelectorAll(FOCUSABLE)) {
      if (el.disabled || el.closest('[inert]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (win.getComputedStyle(el).visibility === 'hidden') continue;
      if (!reachable(el, r)) continue;
      out.push({ el, rect: { x: r.left, y: r.top, w: r.width, h: r.height } });
    }
    return out;
  };
  return {
    candidates,
    connected: (el) => !!el?.isConnected,
    active() {
      const el = doc.activeElement;
      if (!el || el === doc.body || el === doc.documentElement) return null;
      return candidates().some((c) => c.el === el) ? el : null;
    },
    focus(el) {
      doc.querySelector('.pad-focus')?.classList.remove('pad-focus');
      try { el.focus({ preventScroll: true, focusVisible: true }); } catch { el.focus(); }
      el.classList.add('pad-focus');
      el.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    },
    press(el) { el.click(); },
    back() {
      let target = doc.activeElement ?? doc.body;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable === true)) { target.blur?.(); target = doc.body; }
      target.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    },
    step(el, dir) {
      const d = dir === 'right' ? 1 : -1;
      if (el.tagName === 'SELECT') {
        const i = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + d));
        if (i === el.selectedIndex) return true;
        el.selectedIndex = i;
        el.dispatchEvent(new win.Event('change', { bubbles: true }));
        return true;
      }
      if (el.tagName === 'INPUT' && el.type === 'range') {
        if (d > 0) el.stepUp(); else el.stepDown();
        el.dispatchEvent(new win.Event('input', { bubbles: true }));
        el.dispatchEvent(new win.Event('change', { bubbles: true }));
        return true;
      }
      return false;
    },
  };
}

const PAD_FOCUS_CSS = '.pad-focus { outline: 2px solid #d9b25a !important; outline-offset: 2px !important; }';
const DOOR_CURSOR_CSS = 'position:fixed;left:0;top:0;width:31px;height:32px;pointer-events:none;background-repeat:no-repeat;image-rendering:pixelated;display:none';

export function attachMenuPad({ doc = globalThis.document, getPads = () => globalThis.navigator?.getGamepads?.() ?? [], focusStyle = true, cursor = null } = {}) {
  const win = doc?.defaultView;
  if (!win || typeof win.requestAnimationFrame !== 'function') return () => {};
  const ui = domDoorUi(doc);
  const style = focusStyle ? doc.createElement('style') : null;
  if (style) {
    style.textContent = PAD_FOCUS_CSS;
    doc.head.append(style);
  }
  const state = { confirm: false, back: false, dir: null, heldAt: 0, lastRepeat: 0, lastEl: null, lastRect: null, lostAt: null };
  const law = cursor?.law ?? null;
  const cur = { pos: null, out: false, feel: law ? law.createState() : null };
  const el = law ? doc.createElement('div') : null;
  if (el) {
    el.className = 'pad-door-cursor';
    el.style.cssText = DOOR_CURSOR_CSS;
    el.style.zIndex = '2147483001';
    if (cursor.art) el.style.backgroundImage = `url("${cursor.art}")`;
    doc.body.append(el);
  }
  const show = () => {
    if (!el) return;
    el.style.display = cur.out ? 'block' : 'none';
    if (cur.out && cur.pos) { el.style.left = `${cur.pos[0]}px`; el.style.top = `${cur.pos[1]}px`; }
  };
  const near = (x, y) => {
    let n = null;
    for (let i = -1; i < 8 && !n; i++) {
      const a = (i / 8) * Math.PI * 2, r = i < 0 ? 0 : law.PULL_RADIUS;
      n = doc.elementFromPoint(x + Math.cos(a) * r, y + Math.sin(a) * r)?.closest?.(FOCUSABLE) ?? null;
    }
    const b = n?.getBoundingClientRect?.();
    return b && b.width > 0 ? { x: b.left, y: b.top, w: b.width, h: b.height } : null;
  };
  let hover = null;
  const hoverTo = (n) => {
    if (n === hover) return;
    hover?.classList?.remove('pad-focus');
    hover = n;
    n?.classList?.add('pad-focus');
  };
  if (law) ui.cursorOut = () => cur.out;
  ui.pressAtCursor = () => {
    const n = cur.pos ? doc.elementFromPoint(cur.pos[0], cur.pos[1])?.closest?.(FOCUSABLE) : null;
    if (!n || n.disabled) return false;
    try { n.focus({ preventScroll: true }); } catch { }
    n.click();
    return true;
  };
  const focus = ui.focus;
  ui.focus = (n) => {
    focus(n);
    if (!cur.out) return;
    const b = n.getBoundingClientRect();
    cur.pos = [b.left + b.width / 2, b.top + b.height / 2];
    cur.feel.vx = 0; cur.feel.vy = 0;
    show();
  };
  const onMouse = (e) => {
    if (e.isTrusted === false || !(e.movementX || e.movementY) || !cur.out) return;
    cur.out = false; cur.pos = [e.clientX, e.clientY]; hoverTo(null); show();
  };
  if (law) win.addEventListener('mousemove', onMouse);
  let raf = 0, live = true, last = null;
  const loop = () => {
    if (!live) return;
    const now = win.performance?.now?.() ?? Date.now();
    const dt = last == null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    let pad = null;
    try { pad = pickDoorPad(getPads()); } catch { pad = null; }
    if (pad) {
      const bounds = { w: doc.documentElement.clientWidth, h: doc.documentElement.clientHeight };
      if (law && padDoorCursorFrame(pad, cur, dt, { law, near, bounds })) {
        show();
        hoverTo(doc.elementFromPoint(cur.pos[0], cur.pos[1])?.closest?.(FOCUSABLE) ?? null);
      }
      padDoorFrame(pad, ui, state, now, { stick: !law });
    }
    raf = win.requestAnimationFrame(loop);
  };
  raf = win.requestAnimationFrame(loop);
  return () => {
    live = false;
    win.cancelAnimationFrame(raf);
    if (law) win.removeEventListener('mousemove', onMouse);
    style?.remove();
    el?.remove();
    doc.querySelector('.pad-focus')?.classList.remove('pad-focus');
  };
}
