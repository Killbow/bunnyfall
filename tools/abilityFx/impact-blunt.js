// Bunnyfall ability impact, blunt weapons: a soft white thud, a stone shockwave ring, cracks, tumbling chips and dust.
import { Particles, Bits, B, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, ringOut } from "./_kit.js";

export const meta = {
  name: "Blunt quake",
  desc: "A lumpy white thud squashes flat, a ring of stone-coloured force bursts out round it with a second one behind, short dark cracks star out, chips of stone tumble away and dust puffs hang and thin.",
  tags: ["bunnyfall", "ability", "impact", "hammer", "mace", "one-shot"],
  size: [88, 76],
  origin: [44, 36],
  duration: 0.75,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.blunt, seed: 9 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] });
  const bits = new Bits({ ground: () => 34 }), lights = new Lights();
  lights.add(0, 0, 36, C[4], 0.6, 0.25);
  const cracks = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + R.range(-0.3, 0.3), L = R.range(7, 12), pts = [[0, 0]];
    for (let d = 3; d <= L; d += 3) pts.push([Math.cos(a) * d + R.range(-1.2, 1.2), Math.sin(a) * d * 0.8 + R.range(-1.2, 1.2)]);
    return pts;
  });
  for (let i = 0; i < 7; i++) {
    const a = R.range(-Math.PI, 0), v = R.range(70, 150);
    bits.add({ kind: B.CHUNK, x: R.range(-3, 3), y: R.range(-3, 3), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, a: R.range(0, 6), va: R.range(-14, 14), s: R.range(1.6, 2.8), ramp: [C[2], C[3], C[4], C[5]], g: 1, life: R.range(0.45, 0.65) });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + R.range(-0.3, 0.3), v = R.range(35, 55);
    ps.spawn(P.DUST, Math.cos(a) * 8, Math.sin(a) * 6, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 8, R.range(0.3, 0.4), C[5], R.range(2, 3), 0.06);
  }
  for (let i = 0; i < 6; i++) {
    const a = R.range(0, Math.PI * 2), v = R.range(120, 220);
    ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.22), WHITE, 1, 0.02);
  }
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    draw(p) {
      ps.draw(p, "back");
      if (t < 0.45) {
        const k = 1 - t / 0.45;
        for (const pts of cracks) p.polyline(pts, t < 0.08 ? C[5] : C[2], Math.min(1, k * 1.5));
      }
      ringOut(p, 0, 0, 5 + 22 * ease.outQuart(clamp(t / 0.32)), clamp(t / 0.36), C, 0.8, 2);
      ringOut(p, 0, 0, 4 + 15 * ease.outQuart(clamp((t - 0.07) / 0.32)), clamp((t - 0.07) / 0.3), C, 0.8, 1);
      if (t < 0.14) {
        const r = 7 * (1 - t / 0.14) + 2;
        p.ellipse(0, 0, r * 1.2, r * 0.85, (d) => (d < 0.6 ? WHITE : C[5]));
        p.glow(0, 0, 22, C[5], 0.6 * (1 - t / 0.14));
      }
      bits.draw(p);
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
