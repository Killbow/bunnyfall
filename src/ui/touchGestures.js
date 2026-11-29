export const TAP_PX = 12;
export const TAP_MS = 300;
export const HOLD_MS = 160;

/**
 * @param {object} [opts]
 * @param {() => boolean} [opts.locked]
 * @returns
 */
export function createGestureRecognizer({
  tapPx = TAP_PX, tapMs = TAP_MS, holdMs = HOLD_MS,
  locked = () => false,
} = {}) {
  let state = 'idle';
  let ox = 0, oy = 0, ot = 0, lx = 0, ly = 0;
  let travel = 0, bufDx = 0, bufDy = 0;
  return {
    get state() { return state; },
    begin(x, y, t) {
      state = 'pending';
      ox = lx = x; oy = ly = y; ot = t;
      travel = 0; bufDx = 0; bufDy = 0;
      return [];
    },
    move(x, y, t) {
      if (state === 'idle') return [];
      const dx = x - lx, dy = y - ly;
      lx = x; ly = y;
      travel += Math.hypot(dx, dy);
      if (state === 'look') return [{ type: 'look', dx, dy }];
      if (state === 'swipe') return [{ type: 'swipe', dx, dy, held: true }];
      bufDx += dx; bufDy += dy;
      if (travel < tapPx) return [];
      if (locked() || (t - ot) >= holdMs) {
        state = 'swipe';
        return [{ type: 'swipe', dx: bufDx, dy: bufDy, held: true }];
      }
      state = 'look';
      return [{ type: 'look', dx: bufDx, dy: bufDy }];
    },
    end(t) {
      const s = state;
      state = 'idle';
      if (s === 'pending') {
        if (travel < tapPx && (t - ot) <= tapMs) return [{ type: 'tap', x: ox, y: oy }];
        return [];
      }
      if (s === 'swipe') return [{ type: 'swipe', dx: 0, dy: 0, held: false }];
      return [];
    },
    cancel() {
      const s = state;
      state = 'idle';
      return s === 'swipe' ? [{ type: 'swipe', dx: 0, dy: 0, held: false }] : [];
    },
  };
}
