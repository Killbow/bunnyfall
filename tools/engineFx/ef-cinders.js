// A red node of the Orrery Heart dies: it flashes white, cracks and drops as chunky cinders that bounce on the floor,
// lie there glowing and cool from red to black.
import { Particles, Lights, P, Rng, fit, sparkle, PAL, WHITE } from "../../core/index.js";

export const meta = {
  name: "Engine cinders",
  desc: "A red node flashes, cracks and drops as cinders that bounce on the floor, glow, and cool from red to black.",
  tags: ["fire", "ember", "death", "cool"],
  size: [168, 112],
  origin: [84, 104],
  duration: 3.2,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: PAL.blood, seed: 3, height: 64 },
};

const G = 260, COOL = 1.5;

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), H = o.height ?? 64;
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
  lights.add(0, -H, 30, C[5], 0.9, 0.45);
  const bits = [];
  for (let i = 0; i < 16; i++) {
    const a = R.range(-Math.PI * 0.95, -Math.PI * 0.05), sp = R.range(25, 80);
    bits.push({ x: R.range(-2, 2), y: -H + R.range(-2, 2), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, s: R.int(1, 3), rest: -1, cool: R.range(0.7, 1.2) });
  }
  for (let i = 0; i < 22; i++) {
    const a = R.range(0, Math.PI * 2), sp = R.range(50, 150);
    ps.spawn(P.SPARK, 0, -H, Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.15, 0.5));
  }
  let t = 0;
  return {
    update(dt) {
      t += dt; ps.update(dt); lights.update(dt);
      for (const b of bits) {
        if (t < 0.12) continue;
        if (b.rest >= 0) continue;
        b.vy += G * dt; b.x = Math.max(-76, Math.min(76, b.x + b.vx * dt)); b.y += b.vy * dt;
        if (b.y >= 0) { b.y = 0; if (Math.abs(b.vy) > 40) { b.vy *= -0.35; b.vx *= 0.6; } else { b.vy = 0; b.vx = 0; b.rest = t; } }
      }
    },
    draw(p) {
      if (t < 0.12) { sparkle(p, 0, -H, 11 * (1 - t / 0.12) + 2, WHITE, C[5]); p.disc(0, -H, 4, C[6], 1); }
      for (const b of bits) {
        if (t < 0.12) continue;
        const age = Math.max(b.rest >= 0 ? (t - b.rest) / (COOL * b.cool) : 0, (t - 2.4) / 0.75);
        if (age >= 1) continue;
        const c = age < 0.2 ? C[6] : age < 0.45 ? C[5] : age < 0.7 ? C[3] : C[1];
        p.rect(b.x - b.s / 2, b.y - b.s, b.s, b.s, c, 1);
        if (age < 0.6) p.glow(b.x, b.y - b.s / 2, 4 + b.s, C[5], 0.35 * (1 - age / 0.6));
      }
      ps.draw(p, "front"); lights.draw(p);
    },
  };
}
