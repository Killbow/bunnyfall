// Bunnyfall ability impact, hand-to-hand: a bursting storm-grey star, speed lines racing out and two rings of displaced air.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease, star } from "../../core/index.js";
import { FAMILY, ringOut } from "./_kit.js";

export const meta = {
  name: "Fist burst",
  desc: "A jagged white star punches out of the hit and overshoots, cools to storm grey and shrinks while short speed lines race outward and two rings of air pop round it; a few flecks spin away.",
  tags: ["bunnyfall", "ability", "impact", "fist", "one-shot"],
  size: [80, 72],
  origin: [40, 36],
  duration: 0.5,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["hand-to-hand"], seed: 11 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  lights.add(0, 0, 32, C[4], 0.6, 0.2);
  const lines = Array.from({ length: 10 }, (_, i) => ({ a: (i / 10) * Math.PI * 2 + R.range(-0.2, 0.2), r: R.range(10, 14), L: R.range(4, 8), v: R.range(60, 110) }));
  for (let i = 0; i < 8; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(50, 120);
    ps.spawn(P.MOTE, Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.35), R.pick([C[5], C[4], WHITE]), 1, 0.05);
  }
  const rot = R.range(0, 1);
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      // the star: in hard, overshoot, then shrink and cool
      if (t < 0.26) {
        const g = ease.outBack(clamp(t / 0.06), 3) * (1 - clamp((t - 0.08) / 0.18));
        const r1 = 13 * g, r0 = 5.5 * g;
        if (r1 > 1.5) {
          const col = t < 0.07 ? WHITE : t < 0.14 ? C[5] : C[4];
          p.poly(star(0, 0, r0, r1, 7, rot), col);
          if (r1 > 5) p.poly(star(0, 0, r0 * 0.55, r1 * 0.55, 7, rot), t < 0.14 ? WHITE : C[5]);
          p.glow(0, 0, r1 * 2, C[5], 0.5 * (1 - t / 0.26));
        }
      }
      for (const l of lines) {
        const u = t - 0.03;
        if (u < 0 || u > 0.22) continue;
        const r = l.r + l.v * u, len = l.L * (1 - u / 0.22);
        p.line(Math.cos(l.a) * r, Math.sin(l.a) * r, Math.cos(l.a) * (r + len), Math.sin(l.a) * (r + len), u < 0.06 ? WHITE : C[4]);
      }
      ringOut(p, 0, 0, 6 + 20 * ease.outQuart(clamp(t / 0.3)), clamp(t / 0.32), C, 1, 1);
      ringOut(p, 0, 0, 4 + 13 * ease.outQuart(clamp((t - 0.06) / 0.3)), clamp((t - 0.06) / 0.28), C, 1, 1);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
