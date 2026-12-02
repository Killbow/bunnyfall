// The Orrery Heart's ground warning, seen from straight above: a red rim with ticks chasing round it, a dithered
// fill that breathes, and a hot centre. Drawn flat on the floor by the game, so it is a top-down disc.
import { PAL, fit, TAU, WHITE } from "../../core/index.js";

const D = 1.2, R = 30;

export const meta = {
  name: "Engine warning",
  desc: "A top-down red warning disc: a hard rim with ticks chasing round it, a breathing dithered fill and a hot centre.",
  tags: ["ground", "warning", "telegraph", "loop"],
  size: [68, 68],
  origin: [34, 34],
  duration: D,
  loop: true,
  fps: 20,
  bg: "dark",
  options: { palette: PAL.blood, seed: 1 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), ph = t / D, breathe = 0.5 + 0.5 * Math.sin(ph * TAU);
  // the fill: translucent, denser towards the rim
  p.disc(0, 0, R - 2, (d) => (d > 0.7 ? C[3] : C[2]), (d) => (0.16 + 0.22 * d * d) * (0.75 + 0.25 * breathe));
  // the rim, two steps
  p.ring(0, 0, R, 2, (v) => (v > 0.5 ? C[5] : C[4]), 1);
  p.ring(0, 0, R - 4, 1, C[3], 0.7);
  // ticks chasing round the rim, three to a loop
  for (let j = 0; j < 24; j++) {
    const g = (j / 24) * TAU, chase = ((ph * 3 + j / 24) % 1), hot = chase < 0.12;
    const x = Math.cos(g) * (R - 6), y = Math.sin(g) * (R - 6);
    p.px(x, y, hot ? WHITE : j % 2 ? C[4] : C[5]);
    if (j % 3 === 0) p.px(Math.cos(g) * (R - 7), Math.sin(g) * (R - 7), hot ? C[6] : C[4]);
  }
  // the centre
  p.disc(0, 0, 3, (d) => (d < 0.5 ? C[6] : C[5]), 1);
  p.glowRing(0, 0, R - 1, 4, C[5], 0.25 + 0.2 * breathe);
  p.glow(0, 0, 8, C[5], 0.3 + 0.2 * breathe);
}
