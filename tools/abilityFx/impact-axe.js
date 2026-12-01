// Bunnyfall ability impact, axes: a heavy two-stroke bite that closes in a V, a white-hot notch, blood-dark chips and embers.
import { Particles, Lights, P, Rng, fit, WHITE, clamp } from "../../core/index.js";
import { FAMILY, cut } from "./_kit.js";

export const meta = {
  name: "Axe bite",
  desc: "Two thick strokes chop down into a V that bites into the hit; a white-hot notch flares where they meet, ember-red chips spit out and fall, and a few embers drift up as it cools.",
  tags: ["bunnyfall", "ability", "impact", "axe", "one-shot"],
  size: [80, 72],
  origin: [40, 34],
  duration: 0.65,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.axe, seed: 7 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  const V = [0, 8];
  const cuts = [
    { x0: -17, y0: -17, x1: V[0] + 1, y1: V[1] + 1, w: 3, t0: 0, grow: 0.04, hold: 0.07, fade: 0.2 },
    { x0: 16, y0: -18, x1: V[0] - 1, y1: V[1] + 1, w: 2.6, t0: 0.05, grow: 0.04, hold: 0.06, fade: 0.2 },
  ];
  lights.add(V[0], V[1], 30, C[4], 0.6, 0.25);
  lights.add(V[0], V[1], 12, C[6], 0.6, 0.1);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + R.range(-1.2, 1.2), v = R.range(70, 170);
    ps.spawn(P.GRIT, V[0], V[1] - 2, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.35, 0.5), R.pick([C[2], C[3], C[3], C[4]]), R.chance(0.4) ? 2 : 1, 0.09);
  }
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(140, 260);
    ps.spawn(P.SPARK, V[0], V[1] - 1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), WHITE, 1, 0.09);
  }
  for (let i = 0; i < 6; i++) ps.spawn(P.EMBER, V[0] + R.range(-6, 6), V[1] + R.range(-4, 2), R.range(-10, 10), R.range(-30, -10), R.range(0.35, 0.55), R.pick([C[4], C[5]]), 1, 0.12 + R.range(0, 0.1));
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      for (const c of cuts) cut(p, c, t, C);
      const u = t - 0.09;
      if (u > 0 && u < 0.16) {
        const r = Math.round(4 * (1 - u / 0.16)) + 1;
        for (let y = -r; y <= 1; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) * 0.8 <= r) p.px(V[0] + x, V[1] + y, Math.abs(x) + Math.abs(y) < r - 1 ? WHITE : C[5]);
        p.glow(V[0], V[1], 18, C[5], 0.5 * clamp(1 - u / 0.16));
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
