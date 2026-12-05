// @ts-check
// The natural wonders, from the rock kit in the land's stone: an arch to ride through (along local z), a split peak,
// a lone monolith, a balanced rock and a ring of sea stacks.

/** @type {import('../generators.js').Generator} */
export function arch(site, k, r) {
  const H = 42 + r() * 40, legW = 11 + r() * 5, inner = 8;
  for (const side of [-1, 1]) {
    k.rock({ x: side * (inner + legW / 2), z: 0, y0: -4, y1: H - 6, w: legW, d: 12 + r() * 4, taper: 0.85, chip: 0.12, rot: 0 });
  }
  k.rock({ x: 0, z: 0, y0: H - 13, y1: H, w: 2 * (inner + legW) + 4, d: 12, taper: 0.9, chip: 0.12, rot: 0 });
  for (let i = 0; i < 4; i++) k.boulder((r() < 0.5 ? -1 : 1) * (inner + legW + 6 + r() * 12), (r() - 0.5) * 30, 2 + r() * 3, 0);
  return { keepOff: (x, z) => Math.abs(x) < inner + legW + 4 && Math.abs(z) < 20 };
}

/** @type {import('../generators.js').Generator} */
export function splitPeak(site, k, r) {
  const H = 125 + r() * 85;
  for (const side of [-1, 1]) {
    const h = H * (side < 0 ? 1 : 0.82 + r() * 0.12);
    k.rock({ x: side * 15, z: 0, y0: -6, y1: h, w: 22 + r() * 6, d: 30 + r() * 8, taper: 0.35, lean: [side * 9, 0, (r() - 0.5) * 6], chip: 0.18 });
  }
  k.rock({ x: 0, z: 0, y0: -6, y1: H * 0.22, w: 60, d: 46, taper: 0.6 });
  for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2; k.boulder(Math.cos(a) * 42, Math.sin(a) * 36, 3 + r() * 4, 0); }
}

/** @type {import('../generators.js').Generator} */
export function monolith(site, k, r) {
  const H = 62 + r() * 55;
  k.rock({ x: 0, z: 0, y0: -6, y1: H, w: 13 + r() * 4, d: 10 + r() * 3, taper: 0.55, chip: 0.1 });
  for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2; k.boulder(Math.cos(a) * (12 + r() * 10), Math.sin(a) * (12 + r() * 10), 1.5 + r() * 3, 0); }
}

/** @type {import('../generators.js').Generator} */
export function balancedRock(site, k, r) {
  const H = 27 + r() * 20;
  k.rock({ x: 0, z: 0, y0: -3, y1: H * 0.55, w: 6, d: 6, taper: 0.55, chip: 0.1 });
  k.rock({ x: (r() - 0.5) * 2, z: (r() - 0.5) * 2, y0: H * 0.5, y1: H, w: 14 + r() * 4, d: 11 + r() * 3, taper: 1.15, chip: 0.2 });
  for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; k.boulder(Math.cos(a) * 12, Math.sin(a) * 12, 1.5 + r() * 2.5, 0); }
}

/** @type {import('../generators.js').Generator} */
export function seaStacks(site, k, r) {
  const n = 3 + Math.floor(r() * 4);
  /** @type {number[][]} */
  const at = [];
  for (let tries = 0; at.length < n && tries < 200; tries++) {
    const a = r() * Math.PI * 2, d = 10 + r() * site.radius * 0.5;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (at.some(([px, pz]) => Math.hypot(px - x, pz - z) < 18)) continue;
    at.push([x, z]);
  }
  for (const [x, z] of at) k.rock({ x, z, y0: -14, y1: 18 + r() * 40, w: 8 + r() * 6, d: 7 + r() * 5, taper: 0.6, chip: 0.2 });
  return { meta: { columns: at.length } };
}
