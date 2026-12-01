// Bunnyfall ability proc: a self buff takes hold (speed, strength, a veil, a stance): chevrons climb and motes rise.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY } from "./_kit.js";

export const meta = {
  name: "Ability buff",
  desc: "Three chevrons climb one after another out of a short flash, each white for a frame then the family's colour, thinning as they rise; motes stream up beside them and a last twinkle tops it off.",
  tags: ["bunnyfall", "ability", "proc", "buff", "one-shot"],
  size: [48, 72],
  origin: [24, 56],
  duration: 0.8,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.utility, seed: 31 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights();
  lights.add(0, -12, 26, C[4], 0.45, 0.4);
  for (let i = 0; i < 10; i++) ps.spawn(P.MOTE, R.range(-14, 14), R.range(-6, 4), R.range(-4, 4), R.range(-90, -50), R.range(0.3, 0.5), R.pick([C[4], C[5], WHITE]), 1, R.range(0, 0.25));
  ps.spawn(P.STAR, 0, -48, 0, -6, 0.3, WHITE, 2, 0.42);
  let t = 0.02;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      for (let i = 0; i < 3; i++) {
        const u = (t - i * 0.08) / 0.5;
        if (u <= 0 || u >= 1) continue;
        const y = -4 - 40 * ease.outQuad(u), w = 9 - 3 * u, a = 1 - u * u, col = u < 0.08 ? WHITE : i === 0 ? C[5] : C[4];
        p.line(-w, y + w * 0.7, 0, y, col, a);
        p.line(0, y, w, y + w * 0.7, col, a);
        p.line(-w, y + w * 0.7 + 1, 0, y + 1, C[3], a * 0.8);
        p.line(0, y + 1, w, y + w * 0.7 + 1, C[3], a * 0.8);
        p.glow(0, y + 2, 10, C[4], 0.3 * a);
      }
      if (t < 0.15) for (let j = 0; j < 40; j++) { const a = (j / 40) * Math.PI * 2, r = 4 + 10 * (t / 0.15); p.px(Math.cos(a) * r, Math.sin(a) * r * 0.3, t < 0.07 ? WHITE : C[5]); }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
