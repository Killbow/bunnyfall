// Bunnyfall ability wind-up: the family's colour gathers in to a point in front of the hands, then its sign flashes as
// the blow is released. `motif` picks the sign: needle, blade, ember, stone, wind, leaf, twin, rune, mote or crown.
import { Particles, Lights, P, Rng, fit, WHITE, clamp, ease, star } from "../../core/index.js";
import { FAMILY, glint, ringOut } from "./_kit.js";

export const meta = {
  name: "Ability wind-up",
  desc: "Streaks and motes in the family's colour spiral in from a wide ring that tightens to a point, light swells, and on the last frames the family's sign flashes there: a needle, a blade, an ember, a stone ring, a gust, a drawn bow, two crossing motes, a rune, a twinkle or a crown.",
  tags: ["bunnyfall", "ability", "charge", "wind-up", "one-shot"],
  size: [72, 72],
  origin: [36, 36],
  duration: 0.6,
  loop: false,
  fps: 20,
  bg: "dark",
  options: { palette: FAMILY["long-blade"], motif: "blade", seed: 23 },
};

const GATHER = 0.36;

export function create(o) {
  const C = fit(o.palette, 7), R = new Rng(o.seed), ps = new Particles({ rng: R }), lights = new Lights(), m = o.motif;
  // streaks pulled in from a ring, each with a sideways twist so the gather spirals
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + R.range(-0.2, 0.2), r = R.range(22, 30), life = R.range(0.16, 0.22), d = R.range(0, GATHER - life);
    const sp = (r - 3) / life / 1.9, tw = m === "wind" ? 0.6 : 0.25;
    ps.spawn(P.STREAK, Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a + tw) * sp, -Math.sin(a + tw) * sp, life, R.pick([C[3], C[4], C[5]]), 1, d);
  }
  if (m === "ember") for (let i = 0; i < 8; i++) ps.spawn(P.EMBER, R.range(-14, 14), R.range(4, 16), R.range(-6, 6), R.range(-40, -20), R.range(0.3, 0.45), R.pick([C[4], C[5]]), 1, R.range(0, 0.25));
  if (m === "stone") for (let i = 0; i < 10; i++) {
    const a = R.range(0, Math.PI * 2), r = R.range(16, 24), life = 0.22;
    ps.spawn(P.GRIT, Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a) * r / life, -Math.sin(a) * r / life - 60, life, R.pick([C[3], C[4]]), R.chance(0.5) ? 2 : 1, R.range(0, 0.12));
  }
  if (m === "leaf") for (let i = 0; i < 5; i++) ps.spawn(P.FLAKE, R.range(-16, 16), R.range(-18, -8), R.range(-10, 10), R.range(-6, 6), R.range(0.3, 0.45), R.pick([C[3], C[4]]), 2, R.range(0.05, 0.25));
  lights.add(0, 0, 26, C[4], 0.5, GATHER + 0.1);
  let t = 0;
  const flash = (u) => clamp(1 - u / 0.2);
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      // the ring tightening in, and the swelling core
      if (t < GATHER) {
        const g = ease.inQuad(clamp(t / GATHER)), r = 24 - 20 * g;
        for (let j = 0, n = Math.ceil(r * 6); j < n; j++) {
          const a = (j / n) * Math.PI * 2 + t * (m === "wind" ? 9 : 3);
          if (j % 3 !== 0 || g > 0.5) p.dot(Math.cos(a) * r, Math.sin(a) * r, g > 0.7 ? C[5] : C[3], 0.35 + 0.65 * g);
        }
        p.circle(0, 0, 1 + 2 * g, g > 0.8 ? WHITE : C[5]);
        p.glow(0, 0, 8 + 10 * g, C[4], 0.25 + 0.35 * g);
      }
      const u = t - GATHER;
      if (u >= 0 && u < 0.24) {
        const k = flash(u), pop = ease.outBack(clamp(u / 0.06), 2.5);
        const hot = u < 0.06 ? WHITE : C[5];
        if (m === "needle") glint(p, 0, 0, 3 * pop * k, 15 * pop * k, C, k);
        else if (m === "blade") {
          const L = 16 * pop * k;
          p.line(-L * 0.7, L * 0.7, L * 0.7, -L * 0.7, hot);
          p.line(-L * 0.7 + 1, L * 0.7, L * 0.7, -L * 0.7 + 1, C[4]);
          glint(p, L * 0.5, -L * 0.5, 5 * k, 5 * k, C, k);
        } else if (m === "ember") {
          p.poly(star(0, 0, 3 * pop, 8 * pop * k + 2, 5, -Math.PI / 2), hot);
          p.glow(0, 0, 18, C[4], 0.6 * k);
        } else if (m === "stone") {
          ringOut(p, 0, 0, 3 + 16 * ease.outQuart(clamp(u / 0.2)), clamp(u / 0.24), C, 0.6, 2);
          p.circle(0, 0, 4 * k + 1, hot);
        } else if (m === "wind") {
          for (let s = 0; s < 3; s++) {
            const a0 = s * (Math.PI * 2 / 3) + u * 14, r = 5 + 12 * ease.outQuart(clamp(u / 0.2));
            p.arc(0, 0, r, 1.5, a0, a0 + 1.6, hot, k);
          }
        } else if (m === "leaf") {
          // a drawn bow: an arc on the left, the string pulled back to the point, a glint at the nock
          p.arc(4, 0, 15, 1.5, Math.PI * 0.62, Math.PI * 1.38, C[4], k);
          p.line(-10, -13, 0, 0, C[5], k);
          p.line(-10, 13, 0, 0, C[5], k);
          glint(p, 0, 0, 12 * pop * k, 3 * k, C, k);
        } else if (m === "twin") {
          for (const s of [0, Math.PI]) {
            const a = s + u * 22, x = Math.cos(a) * 8, y = Math.sin(a) * 5;
            p.circle(x, y, 2, hot);
            p.glow(x, y, 8, C[4], 0.4 * k);
          }
          glint(p, 0, 0, 6 * k, 6 * k, C, k);
        } else if (m === "rune") {
          ringOut(p, 0, 0, 9 * pop, Math.max(0.01, u / 0.26), C, 1, 1);
          for (let i = 0; i < 4; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 2 + u * 4;
            p.line(Math.cos(a) * 11 * pop, Math.sin(a) * 11 * pop, Math.cos(a) * 14 * pop, Math.sin(a) * 14 * pop, hot, k);
          }
          glint(p, 0, 0, 4 * k, 4 * k, C, k);
        } else if (m === "mote") {
          for (let i = 0; i < 5; i++) {
            const a = i * 1.3 + u * 6, r = 4 + 10 * ease.outQuad(clamp(u / 0.2));
            glint(p, Math.cos(a) * r, Math.sin(a) * r - u * 20, 2 * k, 2 * k, C, k * 0.6);
          }
        } else if (m === "crown") {
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i - 2) * 0.42, L = (i % 2 ? 10 : 16) * pop * k;
            p.line(Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * L, Math.sin(a) * L, i === 2 ? WHITE : hot);
          }
          glint(p, 0, 0, 7 * k, 4 * k, C, k);
        }
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
