// @ts-check
// Written by tools/battleFxBake.mjs: each battle FX sheet's cell, grid, frames, playback rate, pivot (the pixel over the
// effect's origin), metres a pixel stands for, and whether it keeps its own colours (else the game recolours it).
export const BATTLE_FX_SHEETS = Object.freeze({
  'fire-burst': { cell: [128,128], cols: 6, frames: 21, fps: 30, pivot: [64,76], m: 0.0658, keep: true },
  'ray-burst': { cell: [106,128], cols: 6, frames: 14, fps: 30, pivot: [64,64], m: 0.0256, keep: false },
  'shard-burst': { cell: [128,128], cols: 6, frames: 14, fps: 30, pivot: [64,64], m: 0.0256, keep: false },
  'star-hit': { cell: [128,78], cols: 6, frames: 15, fps: 30, pivot: [64,35], m: 0.022, keep: false },
  'sun-burst': { cell: [120,121], cols: 6, frames: 26, fps: 30, pivot: [56,57], m: 0.033, keep: false },
  'heavy-impact': { cell: [121,128], cols: 6, frames: 28, fps: 30, pivot: [64,64], m: 0.033, keep: false },
});
