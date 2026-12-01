// Bunnyfall ability impact, archery: a piercing star stretched along the shot, a snapped ring, fletching flecks drifting down.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, glint, ringOut } from "./_kit.js";

export const meta = {
  name: "Arrow pierce",
  desc: "A long thin star flares across the hit along the line of the shot and snaps shut, a small ring pops round it, sparks carry on through and moss-green and straw flecks of fletching flutter down.",
  tags: ["bunnyfall", "ability", "impact", "arrow", "bow", "one-shot"],
  size: [88, 64],
  origin: [44, 30],
  duration: 0.6,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.archery, seed: 13 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  lights.add(0, 0, 30, C[4], 0.55, 0.2);
  for (let i = 0; i < 7; i++) {
    const a = R.range(-0.35, 0.35), v = R.range(160, 300);
    ps.spawn(P.SPARK, 2, 0, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.12, 0.25), WHITE, 1, 0.02);
  }
  for (let i = 0; i < 9; i++) {
    const a = R.range(-Math.PI, 0), v = R.range(30, 80);
    ps.spawn(P.FLAKE, R.range(-4, 4), R.range(-3, 3), Math.cos(a) * v, Math.sin(a) * v, R.range(0.35, 0.55), R.pick([C[3], C[4], C[5]]), R.chance(0.4) ? 2 : 1, 0.04);
  }
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      if (t < 0.22) {
        const k = 1 - ease.inQuad(clamp(t / 0.22)), open = ease.outExpo(clamp(t / 0.04));
        glint(p, 0, 0, 26 * open * k, 8 * open * k, C, k);
      }
      if (t < 0.12) p.line(-30, 0, -8, 0, (u) => (u > 0.7 ? WHITE : C[3]), (u) => u * (1 - t / 0.12));
      ringOut(p, 0, 0, 3 + 11 * ease.outQuart(clamp((t - 0.02) / 0.22)), clamp((t - 0.02) / 0.26), C, 1, 1);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
