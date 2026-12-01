// Bunnyfall ability proc: an on-strike rider takes hold (a mark for a follow-up, a bleed, cracked armour, a slow).
import { Lights, fit, WHITE, clamp, ease } from "../../core/index.js";
import { FAMILY } from "./_kit.js";

export const meta = {
  name: "Rider sigil",
  desc: "A diamond sigil with four ticks stamps down onto the foe from twice its size, flashes white on contact, blinks twice in the family's colour and dithers away, leaving a dotted outline that fades last.",
  tags: ["bunnyfall", "ability", "proc", "mark", "one-shot"],
  size: [48, 48],
  origin: [24, 24],
  duration: 0.75,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY.axe, seed: 27 },
};

function diamond(p, r, col, a, gap = false) {
  for (let i = 0; i <= r * 4; i++) {
    const s = i / (r * 4) * 4, q = Math.floor(s) % 4, f = s - Math.floor(s);
    const pts = [[0, -r], [r, 0], [0, r], [-r, 0]], A = pts[q], B = pts[(q + 1) % 4];
    if (gap && i % 2) continue;
    p.dot(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, col, a);
  }
}

export function create(o) {
  const C = fit(o.palette, 7), lights = new Lights();
  lights.add(0, 0, 20, C[5], 0.5, 0.25);
  let t = 0.02;
  return {
    update(dt) { t += dt; lights.update(dt); },
    draw(p) {
      const land = 0.1, s = ease.outBack(clamp(t / land), 1.5), r = 18 - 9 * s;
      const fade = clamp((t - 0.45) / 0.28), blink = t > land && Math.floor((t - land) / 0.08) % 3 === 1;
      const col = t < land + 0.05 ? WHITE : blink ? C[4] : C[5];
      if (fade < 1) {
        diamond(p, r, col, 1 - fade);
        diamond(p, r - 3, C[3], (1 - fade) * 0.8, true);
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) p.line(dx * (r + 2), dy * (r + 2), dx * (r + 5), dy * (r + 5), col, 1 - fade);
        p.circle(0, 0, 1.2, col, 1 - fade);
        p.glow(0, 0, r + 6, C[4], 0.3 * (1 - fade));
      }
      if (t > land && t < land + 0.12) p.glow(0, 0, 16, WHITE, 0.4 * (1 - (t - land) / 0.12));
      lights.draw(p);
    },
  };
}
