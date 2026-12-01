// Bunnyfall ability self effect, utilities: a soft spiral of mint motes winding up round the caster.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease, sparkle } from "../../core/index.js";
import { FAMILY, ringOut } from "./_kit.js";

export const meta = {
  name: "Utility motes",
  desc: "A thin mint ring settles at the feet while a dozen motes wind up round the caster in a loose spiral, passing behind and in front, twinkle at the top and wink out.",
  tags: ["bunnyfall", "ability", "self", "utility", "one-shot"],
  size: [64, 88],
  origin: [32, 74],
  duration: 1.0,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.utility, seed: 19 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights();
  const motes = Array.from({ length: 12 }, (_, i) => ({ ph: (i / 12) * Math.PI * 2 + R.range(-0.15, 0.15), d: (i % 3) * 0.05 + R.range(0, 0.03), r: R.range(14, 18), h: R.range(46, 60), life: R.range(0.55, 0.65) }));
  lights.add(0, -10, 30, C[4], 0.4, 0.5);
  for (let i = 0; i < 5; i++) ps.spawn(P.STAR, R.range(-10, 10), R.range(-60, -40), 0, R.range(-12, -4), R.range(0.25, 0.4), C[5], 2, 0.4 + i * 0.06);
  let t = 0;
  const pos = (m, u) => {
    const a = m.ph + u * Math.PI * 2.2, r = m.r * (1 - u * 0.45);
    return [Math.cos(a) * r, -m.h * ease.outQuad(u) - 2, Math.sin(a)];
  };
  const drawMotes = (p, back) => {
    for (const m of motes) {
      const u = (t - m.d) / m.life;
      if (u <= 0 || u >= 1) continue;
      const [x, y, z] = pos(m, u);
      if ((z < 0) !== back) continue;
      const col = z < 0 ? C[3] : u < 0.15 ? WHITE : C[5];
      p.px(x, y, col);
      const [x2, y2] = pos(m, Math.max(0, u - 0.06));
      p.line(x2, y2, x, y, z < 0 ? C[2] : C[4], 0.7 * (1 - u));
      p.glow(x, y, 5, C[4], 0.3 * (1 - u));
      if (u > 0.9 && !back) sparkle(p, x, y, 2, WHITE, C[5]);
    }
  };
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    drawBack(p) { drawMotes(p, true); },
    draw(p) {
      ringOut(p, 0, 0, 6 + 10 * ease.outQuart(clamp(t / 0.35)), clamp(t / 0.6), C, 0.3, 1);
      drawMotes(p, false);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
