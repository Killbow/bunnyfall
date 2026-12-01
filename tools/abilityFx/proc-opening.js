// Bunnyfall ability proc: an opening paid off (a counter, a blow from behind, an unaware or wounded foe, a mark cashed in).
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, glint, ringOut } from "./_kit.js";

export const meta = {
  name: "Opening flare",
  desc: "Over the struck foe a tall four-point star snaps open white and shrinks to the family's colour, a square bracket of light closes in round it like a found weak spot, and two small twinkles hang beside it.",
  tags: ["bunnyfall", "ability", "proc", "critical", "one-shot"],
  size: [56, 56],
  origin: [28, 28],
  duration: 0.55,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["long-blade"], seed: 25 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights();
  lights.add(0, 0, 24, C[5], 0.6, 0.2);
  ps.spawn(P.STAR, -11, -9, 0, -8, 0.35, C[5], 2, 0.08);
  ps.spawn(P.STAR, 10, 7, 0, -8, 0.3, WHITE, 1, 0.14);
  let t = 0.02;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      const k = 1 - clamp((t - 0.05) / 0.3), open = ease.outBack(clamp(t / 0.05), 2.5);
      if (k > 0) glint(p, 0, 0, 7 * open * k, 17 * open * k, C, k);
      // the bracket closes in, holds, then thins away
      const c = 18 - 9 * ease.outQuart(clamp(t / 0.14)), a = 1 - clamp((t - 0.3) / 0.2), col = t < 0.08 ? WHITE : C[5];
      if (a > 0) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = sx * c, y = sy * c;
        p.line(x, y, x - sx * 4, y, col, a);
        p.line(x, y, x, y - sy * 4, col, a);
      }
      ringOut(p, 0, 0, 2 + 12 * ease.outQuart(clamp(t / 0.25)), clamp(t / 0.28), C, 1, 1);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
