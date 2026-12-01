// Bunnyfall ability effects: shared palettes and strokes. One ramp per ability family keeps its hue across wind-up,
// impact and procs.
import { WHITE, clamp, ease, hex } from "../../core/index.js";

// The ramps live in the game (src/combat/abilities/abilityRamps.js, copied in by tools/abilityFxBake.mjs) so the icons
// and the effects share them.
export { ABILITY_RAMPS as FAMILY } from "./_ramps.js";

/**
 * A hairline cut from (x0, y0) to (x1, y1): it whips out along its length in `grow` seconds, holds white-hot, then the
 * tail chases the head while it cools down the ramp. `w` is the half-width at its middle; it tapers to a hair at both ends.
 */
export function cut(p, s, t, C) {
  const u = t - s.t0;
  if (u < 0) return;
  const head = ease.outExpo(clamp(u / s.grow)), tail = ease.inQuad(clamp((u - s.grow - s.hold) / s.fade));
  if (tail >= 0.999) return;
  const n = C.length, dx = s.x1 - s.x0, dy = s.y1 - s.y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const age = clamp(u / (s.grow + s.hold + s.fade)), hot = u < s.grow + s.hold * 0.6;
  for (let d = tail; d <= head; d += 0.4 / L) {
    const x = s.x0 + dx * d, y = s.y0 + dy * d, w = s.w * Math.pow(Math.sin(Math.PI * d), 0.7) * (1 - tail * 0.7);
    const core = hot ? WHITE : C[clamp(n - 2 - Math.floor(age * 3), 1, n - 1)];
    p.px(x, y, core);
    for (let o = 0.5; o <= w; o += 0.5) {
      const edge = C[clamp(n - 3 - Math.floor(age * 3) - (o > w * 0.6 ? 1 : 0), 0, n - 1)];
      p.px(x + nx * o, y + ny * o, edge);
      if (o < w * 0.5) p.px(x - nx * o, y - ny * o, edge);
    }
  }
  if (!hot && age < 0.9) for (let d = 0; d <= tail; d += 1.2 / L) p.dot(s.x0 + dx * d, s.y0 + dy * d, C[1], 0.5 * (1 - age));
  const mx = s.x0 + dx * (tail + head) / 2, my = s.y0 + dy * (tail + head) / 2;
  p.glowLine(s.x0 + dx * tail, s.y0 + dy * tail, s.x0 + dx * head, s.y0 + dy * head, 6, C[n - 3], 0.35 * (1 - age));
  p.glow(mx, my, 14, C[n - 2], 0.2 * (1 - age));
}

/** A four-point star: long arms across (`L`), short arms up and down (`H`), white at the root, cooling out to the tips. */
export function glint(p, x, y, L, H, C, k = 1) {
  const n = C.length;
  const arm = (ax, ay, len) => {
    for (let d = 0; d <= len; d += 0.5) {
      const u = d / len, col = u < 0.35 ? WHITE : u < 0.7 ? C[n - 2] : C[n - 3];
      p.px(x + ax * d, y + ay * d, col);
      if (u < 0.25 && len > 6) { p.px(x + ax * d + ay, y + ay * d + ax, C[n - 2]); p.px(x + ax * d - ay, y + ay * d - ax, C[n - 2]); }
    }
  };
  if (L >= 1) { arm(1, 0, L); arm(-1, 0, L); }
  if (H >= 1) { arm(0, 1, H); arm(0, -1, H); }
  p.px(x, y, WHITE);
  p.glow(x, y, Math.max(L, H) * 1.4, C[n - 2], 0.45 * k);
}

/** A one-pixel ring that cools as it grows: `v` 0..1 its age. sy squashes it (1 round, 0.5 an ellipse). */
export function ringOut(p, x, y, r, v, C, sy = 1, w = 1) {
  if (r < 1 || v <= 0 || v >= 1) return;
  const n = C.length, col = v < 0.15 ? WHITE : C[clamp(n - 2 - Math.floor(v * 4), 1, n - 1)];
  const m = Math.ceil(r * 7);
  for (let j = 0; j < m; j++) {
    const a = (j / m) * Math.PI * 2;
    for (let o = 0; o < w; o += 0.5) {
      const X = x + Math.cos(a) * (r - o), Y = y + Math.sin(a) * (r - o) * sy;
      if (v < 0.45) p.px(X, Y, o > 0 ? C[clamp(n - 4 - Math.floor(v * 4), 1, n - 1)] : col); else p.dot(X, Y, col, 1 - (v - 0.45) / 0.55);
    }
  }
  p.glowRing(x, y, r, 4, C[n - 3], 0.25 * (1 - v));
}

export const H = hex;
