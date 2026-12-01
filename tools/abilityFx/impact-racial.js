// Bunnyfall ability impact, racial abilities: a rune ring of the blood flares round the hit and burns out.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY, glint, ringOut } from "./_kit.js";

// six small runes, 3 x 4: generic tick marks, not any game's alphabet
const RUNES = [
  ["#.#", ".#.", ".#.", "#.#"],
  ["##.", "#..", "##.", "#.."],
  [".#.", "###", ".#.", ".#."],
  ["#..", "##.", "#.#", "#.."],
  ["###", "#.#", "..#", "..#"],
  [".#.", "#.#", ".#.", "#.#"],
];

export const meta = {
  name: "Racial rune ring",
  desc: "A small flare at the hit, then a coral ring opens round it and six little runes stamp onto it one after another, glow, turn a notch and burn out to amber motes rising.",
  tags: ["bunnyfall", "ability", "impact", "rune", "one-shot"],
  size: [80, 76],
  origin: [40, 38],
  duration: 0.85,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.racial, seed: 17 },
};

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights();
  lights.add(0, 0, 30, C[4], 0.55, 0.3);
  for (let i = 0; i < 8; i++) ps.spawn(P.EMBER, R.range(-14, 14), R.range(-6, 10), R.range(-8, 8), R.range(-35, -15), R.range(0.3, 0.5), R.pick([C[4], C[5]]), 1, 0.28 + R.range(0, 0.15));
  let t = 0.025; // the hit is now: the first frame already shows it
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      if (t < 0.16) glint(p, 0, 0, 9 * (1 - t / 0.16), 9 * (1 - t / 0.16), C, 1 - t / 0.16);
      const open = ease.outBack(clamp(t / 0.12)), fade = clamp((t - 0.42) / 0.26), r = 15 * open;
      if (r > 2 && fade < 1) {
        const col = t < 0.08 ? WHITE : fade > 0.5 ? C[3] : C[4];
        for (let j = 0, m = Math.ceil(r * 7); j < m; j++) {
          const a = (j / m) * Math.PI * 2;
          p.dot(Math.cos(a) * r, Math.sin(a) * r, col, 1 - fade);
          p.dot(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3), C[2], 0.6 * (1 - fade));
        }
        p.glowRing(0, 0, r, 4, C[4], 0.3 * (1 - fade));
        const turn = ease.outQuad(clamp((t - 0.2) / 0.3)) * 0.5;
        RUNES.forEach((rows, i) => {
          const when = 0.06 + i * 0.035;
          if (t < when) return;
          const a = -Math.PI / 2 + (i / 6) * Math.PI * 2 + turn, x = Math.cos(a) * (r + 5) - 1, y = Math.sin(a) * (r + 5) - 2;
          const hot = t - when < 0.05;
          rows.forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch === "#") p.dot(x + rx, y + ry, hot ? WHITE : C[5], 1 - fade); }));
          p.glow(x + 1, y + 2, 6, C[5], 0.25 * (1 - fade));
        });
      }
      ringOut(p, 0, 0, 4 + 20 * ease.outQuart(clamp((t - 0.04) / 0.3)), clamp((t - 0.04) / 0.32), C, 1, 1);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
