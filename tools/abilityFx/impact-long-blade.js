// Bunnyfall ability impact, long blades: one clean steel crescent through the hit, a glint at the tip, shavings of light.
// The tapering smear (white rim, cooling inward and towards the tail) follows the crescent in melee/sword-slash.js,
// itself adapted from Sprite Fusion's open-source slash (https://www.spritefusion.com/pixel-art-vfx/slash),
// MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Lights, P, Rng, fit, clamp, ease, smooth, sparkle, TAU } from "../../core/index.js";
import { FAMILY } from "./_kit.js";

export const meta = {
  name: "Long blade crescent",
  desc: "A broad steel-blue crescent whips through the hit in two frames with a white rim, its tail chasing the head as it cools; the tip glints and throws a fan of sparks and pale shavings.",
  tags: ["bunnyfall", "ability", "impact", "sword", "one-shot"],
  size: [88, 72],
  origin: [44, 38],
  duration: 0.55,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["long-blade"], seed: 5, radius: 24 },
};

export function create(o) {
  const C = fit(o.palette, 7), n = C.length, R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [C[6], C[5], C[4], C[3]] }), lights = new Lights();
  const S = { cx: -4, cy: 6, R: o.radius, a0: -2.7, a1: 0.35, W: 7, sweep: 0.05, hold: 0.05, trail: 0.24 };
  const span = S.a1 - S.a0, tip = [S.cx + Math.cos(S.a1) * (S.R - 2), S.cy + Math.sin(S.a1) * (S.R - 2)];
  lights.add(0, 0, 32, C[4], 0.55, 0.22);
  for (let i = 0; i < 8; i++) {
    const a = S.a1 + Math.PI / 2 + R.range(-0.5, 0.4), v = R.range(90, 170);
    ps.spawn(P.MOTE, tip[0], tip[1], Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.24), R.pick([C[6], C[5]]), 1, S.sweep);
  }
  for (let i = 0; i < 12; i++) {
    const a = S.a0 + span * R.range(0.2, 1), x = S.cx + Math.cos(a) * S.R, y = S.cy + Math.sin(a) * S.R, v = R.range(25, 70);
    ps.spawn(P.MOTE, x, y, Math.cos(a) * v, Math.sin(a) * v - 8, R.range(0.2, 0.4), R.pick([C[5], C[4], C[4]]), 1, S.sweep * R.range(0.5, 1.2));
  }
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      const head = ease.outExpo(clamp(t / S.sweep)), tail = smooth(S.sweep + S.hold, S.sweep + S.hold + S.trail, t), age = clamp(t / (S.sweep + S.hold + S.trail));
      if (tail < 1 && head > tail) {
        const A0 = S.a0 + span * tail, A1 = S.a0 + span * head, W = S.W * (1 - tail * 0.6);
        p.arc(S.cx, S.cy, S.R, (u) => W * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.8)), 0.6), A0, A1, (u, v) => {
          const ci = v > 0.8 && age < 0.45 ? 0 : Math.round((1 - v) * (n - 2) * 0.7 + age * 2.6 - u * 0.6 + 0.6);
          return C[n - 1 - clamp(ci, 0, n - 1)];
        }, (u) => Math.min(1, u / 0.35));
        for (let u = 0; u <= 1; u += 0.1) {
          const a = A0 + (A1 - A0) * u;
          p.glow(S.cx + Math.cos(a) * (S.R - 3), S.cy + Math.sin(a) * (S.R - 3), 7, C[n - 3], 0.2 * (1 - age) * u);
        }
      }
      // a dotted trace of the edge's path, lingering after the smear has gone
      if (tail > 0.05 && t < 0.5) for (let u = 0; u <= tail; u += 0.04) {
        const a = S.a0 + span * u;
        p.dot(S.cx + Math.cos(a) * (S.R - 1), S.cy + Math.sin(a) * (S.R - 1), C[2], 0.6 * (1 - t / 0.5) * u);
      }
      const g = t - S.sweep * 0.7;
      if (g > 0 && g < 0.25) sparkle(p, tip[0], tip[1], 7 * ease.outBack(Math.min(1, g / 0.05)) * (1 - g / 0.25), C[5], C[3], 0.6);
      ps.draw(p);
      lights.draw(p);
      void TAU;
    },
  };
}
