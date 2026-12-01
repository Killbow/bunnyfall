// Bunnyfall ability impact, combinations: two weapons at once, two strokes that close into a cross with a flash where they meet.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, cut, ringOut } from "./_kit.js";

export const meta = {
  name: "Combination cross",
  desc: "A down stroke, then a second from the other side that crosses it; the moment the X closes a white diamond flashes at the crossing and a ring snaps out, rose and silver shavings flying off both strokes.",
  tags: ["bunnyfall", "ability", "impact", "dual", "one-shot"],
  size: [84, 72],
  origin: [42, 36],
  duration: 0.6,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.combination, second: FAMILY.silver, seed: 15 },
};

export function create(o) {
  const C = fit(o.palette, 7), S2 = fit(o.second, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  const X = 0.1;
  const cuts = [
    { x0: -17, y0: -15, x1: 16, y1: 14, w: 2.2, t0: 0, grow: 0.04, hold: 0.1, fade: 0.2 },
    { x0: 17, y0: -15, x1: -16, y1: 14, w: 2.2, t0: 0.06, grow: 0.04, hold: 0.06, fade: 0.2 },
  ];
  lights.add(0, 0, 34, C[4], 0.6, 0.25);
  for (let i = 0; i < 12; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(70, 160);
    ps.spawn(P.MOTE, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.35), R.pick([C[5], C[4], S2[5], WHITE]), 1, X);
  }
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      cut(p, cuts[0], t, C);
      cut(p, cuts[1], t, S2);
      const u = t - X;
      if (u > 0 && u < 0.18) {
        const r = Math.round(5 * (1 - u / 0.18)) + 1;
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const m = Math.abs(x) + Math.abs(y);
          if (m <= r) p.px(x, y, m < r ? WHITE : C[5]);
        }
        p.glow(0, 0, 22, C[5], 0.6 * (1 - u / 0.18));
      }
      ringOut(p, 0, 0, 3 + 17 * ease.outQuart(clamp(u / 0.28)), clamp(u / 0.3), C, 1, 1);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
