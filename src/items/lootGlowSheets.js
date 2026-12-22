// @ts-check
// Written by tools/lootGlowBake.mjs: each rarity's looping glow sheet (public/art/bunnyfall-loot-fx/<rarity>.png), its
// cell, grid, frames, playback rate, pivot (the pixel over the spot the loot lies on) and metres a pixel stands for.
export const LOOT_GLOW_SHEETS = Object.freeze({
  rare: Object.freeze({ cell: [56,57], cols: 6, frames: 24, fps: 15, pivot: [28,45], m: 0.0226 }),
  legendary: Object.freeze({ cell: [68,84], cols: 6, frames: 24, fps: 15, pivot: [34,69], m: 0.0226 }),
  aetheric: Object.freeze({ cell: [61,68], cols: 6, frames: 24, fps: 15, pivot: [30,54], m: 0.0226 }),
  artifact: Object.freeze({ cell: [60,66], cols: 6, frames: 24, fps: 15, pivot: [30,53], m: 0.0226 }),
  gilded: Object.freeze({ cell: [68,93], cols: 6, frames: 24, fps: 15, pivot: [34,76], m: 0.0226 }),
});
