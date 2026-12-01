// Bunnyfall ability impact, short blades: three hairline nicks crossing in quick succession, a pinch of dusk smoke.
import { Particles, Lights, P, Rng, fit, WHITE } from "../../core/index.js";
import { FAMILY, cut } from "./_kit.js";

export const meta = {
  name: "Short blade nick",
  desc: "Three thin white nicks flick across the hit one after another, each cooling to dusk violet and thinning away; a diamond spark pops where they cross, a wisp of violet smoke curls off and a few motes flick out.",
  tags: ["bunnyfall", "ability", "impact", "dagger", "one-shot"],
  size: [80, 64],
  origin: [40, 34],
  duration: 0.75,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["short-blade"], seed: 3 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  const cuts = [
    { x0: -15, y0: -11, x1: 13, y1: 9, w: 1.6, t0: 0, grow: 0.035, hold: 0.05, fade: 0.18 },
    { x0: -13, y0: 10, x1: 14, y1: -9, w: 1.4, t0: 0.07, grow: 0.035, hold: 0.04, fade: 0.17 },
    { x0: -17, y0: 1, x1: 16, y1: -3, w: 1.1, t0: 0.14, grow: 0.03, hold: 0.04, fade: 0.16 },
  ];
  lights.add(0, 0, 26, C[4], 0.5, 0.2);
  for (const [k, c] of cuts.entries()) for (let i = 0; i < 3; i++) {
    const a = Math.atan2(c.y1 - c.y0, c.x1 - c.x0) + R.range(-0.5, 0.5), v = R.range(60, 140);
    ps.spawn(P.MOTE, c.x1 * 0.6, c.y1 * 0.6, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), R.pick([C[5], C[4], WHITE]), 1, c.t0 + c.grow + 0.02 * k);
  }
  for (let i = 0; i < 3; i++) ps.spawn(P.VAPOUR, R.range(-4, 4), R.range(-2, 3), R.range(-12, 12), R.range(-22, -8), R.range(0.4, 0.55), C[3], R.range(3, 4.4), 0.05 + i * 0.05);
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      ps.draw(p, "back");
      for (const c of cuts) cut(p, c, t, C);
      if (t < 0.1) { const r = t < 0.05 ? 2 : 1; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) p.px(x, y, WHITE); }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
