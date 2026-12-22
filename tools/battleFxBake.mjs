// BUNNYFALL (2026-12-21, battle FX): bake a few of Binbun's Godot VFX (Battle, Stylized Hit, Explosion; CC0,
// https://bun3d.com) into sprite sheets the game plays as billboards (src/combat/battleFx.js).
//
//   xvfb-run -a node tools/battleFxBake.mjs --godot <Godot 4.8 binary> --packs <folder>
//
// <folder> is searched for BinbunVFX_Vol2 folders (each free pack unzips one; they are merged). The packs' scenes use
// Forward+ shaders, so Godot needs Vulkan (on a machine with no GPU, Mesa's lavapipe works: VK_ICD_FILENAMES pointing
// at lvp_icd.json). Each effect is rendered by tools/battleFxBake/bake.gd at 512 x 512 on black, 30 frames a second;
// here its frames are unmultiplied from black (alpha is the brightest channel: the effects are glow, drawn additively
// in Godot), shrunk DOWN times with a box filter (the game draws its sheets with nearest filtering, so this is their
// pixel size), cropped to what any frame covers, trimmed of the empty frames at the end, and packed. The sheets land
// in public/art/bunnyfall-battle-fx/<name>.png and src/combat/battleFxSheets.js is written from the result.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { readPng, writePng } from './pngIO.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (/** @type {string} */ name) => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args[i + 1] ?? null; };
const GODOT = flag('godot'), PACKS = flag('packs');
if (!GODOT || !PACKS) { console.error('Usage: xvfb-run -a node tools/battleFxBake.mjs --godot <Godot 4.8 binary> --packs <folder>'); process.exit(1); }

const SIZE = 512, FOV_DEG = 50, FPS = 30, DOWN = 4, COLS = 6, MARGIN = 2;
/**
 * The effects baked: the scene under BinbunVFX_Vol2/, frames rendered, and the camera (distance, height, look-at height).
 * `keep` leaves the effect's own colours (a sheet without it is drawn white and recoloured by the game).
 */
const JOBS = Object.freeze([
  { name: 'fire-burst', scene: 'ExplosionFX/effects/air/vfx_air_explosion_01.tscn', frames: 60, cam: [9, 0.8, 0.8], keep: true },
  { name: 'ray-burst', scene: 'StylizedHitFX/effects/impact/vfx_impact_01.tscn', frames: 50, cam: [3.5, 0.3, 0] },
  { name: 'shard-burst', scene: 'StylizedHitFX/effects/impact/vfx_impact_02.tscn', frames: 50, cam: [3.5, 0.3, 0] },
  { name: 'star-hit', scene: 'StylizedHitFX/effects/hit/vfx_hit_02.tscn', frames: 45, cam: [3, 0.3, 0] },
  { name: 'sun-burst', scene: 'StylizedHitFX/effects/big_impact/vfx_big_impact_02.tscn', frames: 60, cam: [4.5, 0.5, 0] },
  { name: 'heavy-impact', scene: 'StylizedHitFX/effects/big_impact/vfx_big_impact_01.tscn', frames: 60, cam: [4.5, 0.5, 0] },
]);

/** Every BinbunVFX_Vol2 folder under `dir`. */
function findVol2(/** @type {string} */ dir, out = /** @type {string[]} */ ([])) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (!statSync(p).isDirectory()) continue;
    if (n === 'BinbunVFX_Vol2') out.push(p); else findVol2(p, out);
  }
  return out;
}

const proj = mkdtempSync(join(tmpdir(), 'battlefx-'));
cpSync(join(ROOT, 'tools/battleFxBake'), proj, { recursive: true });
for (const v of findVol2(resolve(PACKS))) cpSync(v, join(proj, 'assets/BinbunVFX_Vol2'), { recursive: true, force: false, errorOnExist: false });
if (!existsSync(join(proj, 'assets/BinbunVFX_Vol2'))) { console.error(`no BinbunVFX_Vol2 under ${PACKS}`); process.exit(1); }
execFileSync(GODOT, ['--headless', '--path', proj, '--import'], { stdio: 'ignore' });

const outArt = join(ROOT, 'public/art/bunnyfall-battle-fx');
mkdirSync(outArt, { recursive: true });
/** @type {Record<string, any>} */
const sheets = {};
for (const job of JOBS) {
  const frameDir = join(proj, 'out', job.name);
  execFileSync(GODOT, ['--rendering-driver', 'vulkan', '--rendering-method', 'forward_plus', '--fixed-fps', String(FPS), '--path', proj, '--',
    `res://assets/BinbunVFX_Vol2/${job.scene}`, frameDir, String(job.frames), ...job.cam.map(String)], { stdio: 'ignore' });
  const origin = JSON.parse(readFileSync(join(frameDir, 'origin.json'), 'utf8'));
  const files = readdirSync(frameDir).filter((f) => f.endsWith('.png')).sort();
  const w = SIZE / DOWN;
  // each frame unmultiplied from black and shrunk
  const frames = files.map((f) => {
    const p = readPng(readFileSync(join(frameDir, f)));
    const out = new Uint8ClampedArray(w * w * 4);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < DOWN; dy++) for (let dx = 0; dx < DOWN; dx++) { const i = ((y * DOWN + dy) * p.width + x * DOWN + dx) * 4; r += p.data[i]; g += p.data[i + 1]; b += p.data[i + 2]; }
      const n = DOWN * DOWN; r /= n; g /= n; b /= n;
      const a = Math.max(r, g, b), o = (y * w + x) * 4;
      if (a < 6) continue;
      out[o] = (r / a) * 255; out[o + 1] = (g / a) * 255; out[o + 2] = (b / a) * 255; out[o + 3] = a;
    }
    return out;
  });
  // trim: the last frame kept still holds a twentieth of the brightest frame's light
  const light = frames.map((f) => { let s = 0; for (let i = 3; i < f.length; i += 4) s += f[i]; return s; });
  const peak = Math.max(...light);
  let last = light.length - 1;
  while (last > 0 && light[last] < peak * 0.05) last--;
  const kept = frames.slice(0, last + 1);
  // crop to what any kept frame covers
  let x0 = w, y0 = w, x1 = -1, y1 = -1;
  for (const f of kept) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (f[(y * w + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - MARGIN); y0 = Math.max(0, y0 - MARGIN); x1 = Math.min(w - 1, x1 + MARGIN); y1 = Math.min(w - 1, y1 + MARGIN);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, cols = Math.min(COLS, kept.length), rows = Math.ceil(kept.length / cols);
  const sheet = new Uint8ClampedArray(cw * cols * ch * rows * 4);
  kept.forEach((f, k) => {
    const ox = (k % cols) * cw, oy = Math.floor(k / cols) * ch;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const s = ((y0 + y) * w + x0 + x) * 4, d = ((oy + y) * cw * cols + ox + x) * 4;
      for (let c = 0; c < 4; c++) sheet[d + c] = f[s + c];
    }
  });
  writeFileSync(join(outArt, `${job.name}.png`), writePng({ width: cw * cols, height: ch * rows, data: sheet }));
  // metres per sheet pixel at the effect's origin: the view's height there over the picture, times the shrink
  const dist = Math.hypot(job.cam[0], job.cam[1]);
  const m = ((2 * dist * Math.tan((FOV_DEG * Math.PI) / 360)) / SIZE) * DOWN;
  sheets[job.name] = { cell: [cw, ch], cols, frames: kept.length, fps: FPS, pivot: [Math.round(origin.x / DOWN - x0), Math.round(origin.y / DOWN - y0)], m: Math.round(m * 10000) / 10000, keep: !!job.keep };
  console.log(`${job.name}: ${kept.length} frames, cell ${cw}x${ch}, ${m.toFixed(4)} m a pixel`);
}
rmSync(proj, { recursive: true, force: true });

const body = Object.entries(sheets).map(([k, v]) => `  '${k}': { cell: [${v.cell}], cols: ${v.cols}, frames: ${v.frames}, fps: ${v.fps}, pivot: [${v.pivot}], m: ${v.m}, keep: ${v.keep} },`).join('\n');
writeFileSync(join(ROOT, 'src/combat/battleFxSheets.js'), `// @ts-check
// Written by tools/battleFxBake.mjs: each battle FX sheet's cell, grid, frames, playback rate, pivot (the pixel over the
// effect's origin), metres a pixel stands for, and whether it keeps its own colours (else the game recolours it).
export const BATTLE_FX_SHEETS = Object.freeze({
${body}
});
`);
console.log(`${Object.keys(sheets).length} sheets -> ${outArt}`);
