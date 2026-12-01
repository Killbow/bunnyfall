// Bunnyfall ability proc: an ability shield goes up. The lattice of the half-dome follows the idea of impacts/shield-block.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY } from "./_kit.js";

export const meta = {
  name: "Ability shield",
  desc: "A rim of light sweeps up into a tall oval ward, a diamond lattice flickers across it from the top down, it holds a breath with a glint running round the rim, then breaks into motes that drift up and wink out.",
  tags: ["bunnyfall", "ability", "proc", "shield", "one-shot"],
  size: [64, 80],
  origin: [32, 40],
  duration: 0.9,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["long-blade"], seed: 29 },
};

const RX = 19, RY = 30;

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights();
  lights.add(0, 4, 22, C[4], 0.35, 0.5);
  const BREAK = 0.55;
  for (let i = 0; i < 16; i++) {
    const a = R.range(0, Math.PI * 2);
    ps.spawn(P.MOTE, Math.cos(a) * RX, Math.sin(a) * RY, R.range(-10, 10), R.range(-40, -15), R.range(0.2, 0.35), R.pick([C[4], C[5], WHITE]), 1, BREAK + R.range(0, 0.08));
  }
  let t = 0.02;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      const rise = ease.outQuart(clamp(t / 0.14)), fade = clamp((t - BREAK) / 0.12);
      if (fade < 1) {
        // the lattice: diamonds inside the oval, lit from the top down as it forms
        const sweep = -RY + 2 * RY * ease.outQuad(clamp((t - 0.06) / 0.18));
        p.shade(-RX, -RY, RX, RY, (x, y, out) => {
          const e = (x / RX) ** 2 + (y / RY) ** 2;
          if (e > 1 || y > sweep) return;
          const d1 = Math.round(x + y), d2 = Math.round(x - y), g = ((d1 % 8) + 8) % 8 === 4 || ((d2 % 8) + 8) % 8 === 4;
          if (!g) return;
          const near = sweep - y < 3 && t < 0.3;
          out.c = near ? WHITE : e > 0.6 ? C[4] : e > 0.25 ? C[3] : C[2];
          out.a = 1 - fade;
        });
        // the rim, drawn up both sides from the foot as it rises
        for (let j = 0, n = 160; j < n; j++) {
          const a = Math.PI / 2 + (j / n) * Math.PI * rise, x = Math.cos(a) * RX, y = Math.sin(a) * RY;
          const g = Math.abs(((t * 1.6) % 1) * n - j) < 4;
          const col = t < 0.16 || g ? WHITE : C[5];
          p.dot(x, y, col, 1 - fade);
          p.dot(-x, y, col, 1 - fade);
        }
        p.glowRing(0, 0, RX, 6, C[4], 0.2 * (1 - fade));
      }
      if (t > BREAK - 0.02 && t < BREAK + 0.08) p.glow(0, 0, 26, WHITE, 0.3);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
