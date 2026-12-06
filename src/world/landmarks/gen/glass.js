// @ts-check
// The Black Glass Fields: clusters of jagged obsidian shards, the tallest in each cluster's heart.
import { MAT } from '../landmarkKit.js';

/** @type {import('../generators.js').Generator} */
export function glass(site, k, r) {
  const clusters = 4 + Math.floor(r() * 3);
  const shards = 30 + Math.floor(r() * 31);
  /** @type {number[][]} */
  const hearts = [];
  for (let tries = 0; hearts.length < clusters && tries < 200; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * site.radius * 0.6;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (hearts.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 60)) continue;
    hearts.push([x, z]);
  }
  for (let i = 0; i < shards; i++) {
    const [hx, hz] = hearts[i % hearts.length];
    const a = r() * Math.PI * 2, d = r() * 30;
    const h = 4 + (34 - 4) * Math.max(0, 1 - d / 30) * (0.5 + 0.5 * r());
    k.far = h > 12;
    k.shard({ x: hx + Math.cos(a) * d, z: hz + Math.sin(a) * d, h, w: 1.5 + h * 0.3, lean: [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5], mat: MAT.obsidian });
  }
  k.far = true;
  return { meta: { shards } };
}
