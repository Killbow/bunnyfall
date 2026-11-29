// @ts-check
export const GHOST_HOLD = 0.55;
export const GHOST_RATE = 70;
export const GHOST_HOLD_MAX = 1.2;
export function stepGhost(g, pct, dt) {
  const p = Math.max(0, Math.min(100, pct));
  if (!g || p >= g.at) return { at: p, pct: p, hold: GHOST_HOLD, stood: 0 };
  const stood = (g.stood ?? 0) + dt;
  if (stood < GHOST_HOLD_MAX) {
    if (p < g.pct) return { at: g.at, pct: p, hold: GHOST_HOLD, stood };
    if (g.hold > 0) return { at: g.at, pct: p, hold: g.hold - dt, stood };
  }
  return { at: Math.max(p, g.at - GHOST_RATE * dt), pct: p, hold: 0, stood };
}
export const chunkFrame = (n) => ({ index: n % 2, cls: Math.floor(n / 2) % 2 ? 'fb' : 'fa' });
