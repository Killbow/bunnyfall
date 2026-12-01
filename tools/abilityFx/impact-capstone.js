// Bunnyfall ability overlay, capstones: a crown of gold rays bursts over the family's own hit and turns as it fades.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, ringOut } from "./_kit.js";

export const meta = {
  name: "Capstone crown",
  desc: "A white-gold core flashes, eight rays shoot out long and short like a crown of light and turn a little as they shorten and cool, a gold ring breaks outward and twinkling stars hang and fall.",
  tags: ["bunnyfall", "ability", "impact", "capstone", "holy", "one-shot"],
  size: [96, 88],
  origin: [48, 44],
  duration: 0.85,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.capstone, seed: 21 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  lights.add(0, 0, 44, C[4], 0.7, 0.35);
  lights.add(0, 0, 16, C[6], 0.8, 0.12);
  for (let i = 0; i < 10; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(40, 90);
    ps.spawn(P.STAR, Math.cos(a) * 10, Math.sin(a) * 10, Math.cos(a) * v, Math.sin(a) * v, R.range(0.35, 0.6), R.pick([C[5], C[6], WHITE]), R.chance(0.5) ? 2 : 1, 0.06 + R.range(0, 0.1));
  }
  for (let i = 0; i < 10; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(150, 260);
    ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), WHITE, 1, 0.03);
  }
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      const grow = ease.outExpo(clamp(t / 0.07)), fade = clamp((t - 0.12) / 0.45), turn = ease.outQuad(clamp(t / 0.6)) * 0.35;
      if (fade < 1) for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i / 8) * Math.PI * 2 + turn, L = (i % 2 ? 15 : 28) * grow * (1 - fade * 0.7), w = i % 2 ? 1 : 2;
        for (let d = 4; d <= L; d += 0.5) {
          const u = d / L, col = u < 0.4 && fade < 0.4 ? WHITE : u < 0.75 ? C[5] : C[4];
          const x = Math.cos(a) * d, y = Math.sin(a) * d;
          if (u > fade * 0.9 || u < 0.3) p.dot(x, y, col, 1 - fade * fade);
          if (w > 1 && u < 0.6) p.dot(x - Math.sin(a) * 0.8, y + Math.cos(a) * 0.8, C[4], 1 - fade);
        }
        p.glowLine(0, 0, Math.cos(a) * L, Math.sin(a) * L, 4, C[4], 0.25 * (1 - fade));
      }
      if (t < 0.2) {
        const r = 5 * (1 - t / 0.2) + 1;
        p.circle(0, 0, r, (d) => (d < 0.6 ? WHITE : C[5]));
      }
      ringOut(p, 0, 0, 6 + 26 * ease.outQuart(clamp((t - 0.03) / 0.4)), clamp((t - 0.03) / 0.42), C, 1, 2);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
