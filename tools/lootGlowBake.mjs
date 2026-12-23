// BUNNYFALL (2026-12-22, loot glow): bake Binbun's Loot VFX (CC0, https://binbun3d.itch.io/loot-vfx) into looping
// sprite sheets, one for each loot rarity from Rare up, recoloured to the rarity's own colour (src/items/lootRarity.js
// RARITIES). The game plays them as billboards at the foot of each find that draws a line of light (src/items/lootLines.js,
// src/items/lootGlow.js): Rare and better, as the lines and the drop chime.
//
//   xvfb-run -a node tools/lootGlowBake.mjs --godot <Godot 4.8 binary> --packs <folder>
//
// <folder> is searched for the pack's assets/BinbunVFX/loot_effects folder. As in tools/battleFxBake.mjs, Godot needs
// Vulkan (Mesa's lavapipe works: VK_ICD_FILENAMES pointing at lvp_icd.json). Each effect runs WARM frames first so its
// particles are steady, then 2 * LOOP frames are rendered by tools/loopFxBake/bake.gd at 512 x 512 on black. Frame i
// of the loop is frame LOOP + i faded into frame i (weight i / LOOP), so the last frame runs on into the first without
// a jump. Frames are unmultiplied from black (alpha is the brightest channel), shrunk DOWN times, cropped to what any
// frame covers, packed, and written to public/art/bunnyfall-loot-fx/<rarity>.png; src/items/lootGlowSheets.js is
// written from the result.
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
if (!GODOT || !PACKS) { console.error('Usage: xvfb-run -a node tools/lootGlowBake.mjs --godot <Godot 4.8 binary> --packs <folder>'); process.exit(1); }

const SIZE = 512, FOV_DEG = 50, FPS = 15, LOOP = 24, WARM = 45, DOWN = 4, COLS = 6, MARGIN = 2;
const CAM = Object.freeze([3, 1.3, 0.5]);
const ALPHA_LIFT = 0.7;
/**
 * One sheet for each rarity from Rare up: the pack's ground effect it starts from (the higher the rarity, the taller
 * and busier), and the two colours it is painted in (the rarity's colour and a darker shade of it), hand-picked
 * against RARITIES so the glow matches the name colour in the windows. Paler centres were tried first and vanished on
 * snow and sunlit stone, where a glow drawn over a bright ground adds almost nothing.
 */
const JOBS = Object.freeze([
  { name: 'rare', scene: 'ground_loot_vfx_rare', primary: '#f2cf4a', secondary: '#8a6a10', emission: 1.3 },
  { name: 'legendary', scene: 'ground_loot_vfx_legendary', primary: '#f08a30', secondary: '#8a3008', emission: 1.3 },
  { name: 'aetheric', scene: 'ground_loot_vfx_epic', primary: '#a8e0ff', secondary: '#2a6ea8', emission: 1.3 },
  { name: 'artifact', scene: 'ground_loot_vfx_epic', primary: '#b47cf0', secondary: '#4a1c8a', emission: 1.3 },
  { name: 'gilded', scene: 'ground_loot_vfx_mythic', primary: '#ff4a56', secondary: '#8a0a14', emission: 1.4 },
]);

/** The folder that holds loot_effects/ and shared/ (assets/BinbunVFX) under `dir`. */
function findPack(/** @type {string} */ dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (!statSync(p).isDirectory()) continue;
    if (n === 'BinbunVFX' && existsSync(join(p, 'loot_effects'))) return p;
    const deeper = findPack(p);
    if (deeper) return deeper;
  }
  return null;
}

const pack = findPack(resolve(PACKS));
if (!pack) { console.error(`no BinbunVFX/loot_effects under ${PACKS}`); process.exit(1); }
const proj = mkdtempSync(join(tmpdir(), 'lootglow-'));
cpSync(join(ROOT, 'tools/loopFxBake'), proj, { recursive: true });
cpSync(pack, join(proj, 'assets/BinbunVFX'), { recursive: true });
execFileSync(GODOT, ['--headless', '--path', proj, '--import'], { stdio: 'ignore' });

const outArt = join(ROOT, 'public/art/bunnyfall-loot-fx');
mkdirSync(outArt, { recursive: true });
const w = SIZE / DOWN;
/** @type {Record<string, any>} */
const sheets = {};
for (const job of JOBS) {
  const frameDir = join(proj, 'out', job.name);
  const props = JSON.stringify({ primary_color: job.primary, secondary_color: job.secondary, emission: job.emission });
  execFileSync(GODOT, ['--rendering-driver', 'vulkan', '--rendering-method', 'forward_plus', '--fixed-fps', String(FPS), '--path', proj, '--',
    `res://assets/BinbunVFX/loot_effects/effects/ground/${job.scene}.tscn`, frameDir, String(LOOP * 2), String(WARM), ...CAM.map(String), props], { stdio: 'ignore' });
  const origin = JSON.parse(readFileSync(join(frameDir, 'origin.json'), 'utf8'));
  const files = readdirSync(frameDir).filter((f) => f.endsWith('.png')).sort();
  if (files.length < LOOP * 2) throw new Error(`${job.name}: ${files.length} frames rendered, ${LOOP * 2} wanted`);
  // each rendered frame shrunk, still premultiplied on black
  const raw = files.map((f) => {
    const p = readPng(readFileSync(join(frameDir, f)));
    const out = new Float32Array(w * w * 3);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < DOWN; dy++) for (let dx = 0; dx < DOWN; dx++) { const i = ((y * DOWN + dy) * p.width + x * DOWN + dx) * 4; r += p.data[i]; g += p.data[i + 1]; b += p.data[i + 2]; }
      const n = DOWN * DOWN, o = (y * w + x) * 3;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
    }
    return out;
  });
  // the loop: frame LOOP + i faded into frame i, then unmultiplied
  const frames = [];
  for (let i = 0; i < LOOP; i++) {
    const t = i / LOOP, a0 = raw[LOOP + i], a1 = raw[i], out = new Uint8ClampedArray(w * w * 4);
    for (let k = 0; k < w * w; k++) {
      const r = a0[k * 3] * (1 - t) + a1[k * 3] * t, g = a0[k * 3 + 1] * (1 - t) + a1[k * 3 + 1] * t, b = a0[k * 3 + 2] * (1 - t) + a1[k * 3 + 2] * t;
      const a = Math.max(r, g, b);
      if (a < 6) continue;
      // the colour unmultiplied at the rendered brightness, then the alpha lifted (ALPHA_LIFT) so the glow still reads
      // as colour over a bright ground, not only as light over a dark one
      out[k * 4] = (r / a) * 255; out[k * 4 + 1] = (g / a) * 255; out[k * 4 + 2] = (b / a) * 255; out[k * 4 + 3] = 255 * Math.pow(a / 255, ALPHA_LIFT);
    }
    frames.push(out);
  }
  let x0 = w, y0 = w, x1 = -1, y1 = -1;
  for (const f of frames) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (f[(y * w + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - MARGIN); y0 = Math.max(0, y0 - MARGIN); x1 = Math.min(w - 1, x1 + MARGIN); y1 = Math.min(w - 1, y1 + MARGIN);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, cols = COLS, rows = Math.ceil(frames.length / cols);
  const sheet = new Uint8ClampedArray(cw * cols * ch * rows * 4);
  frames.forEach((f, k) => {
    const ox = (k % cols) * cw, oy = Math.floor(k / cols) * ch;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const s = ((y0 + y) * w + x0 + x) * 4, d = ((oy + y) * cw * cols + ox + x) * 4;
      for (let c = 0; c < 4; c++) sheet[d + c] = f[s + c];
    }
  });
  writeFileSync(join(outArt, `${job.name}.png`), writePng({ width: cw * cols, height: ch * rows, data: sheet }));
  const dist = Math.hypot(CAM[0], CAM[1] - CAM[2]);
  const m = ((2 * dist * Math.tan((FOV_DEG * Math.PI) / 360)) / SIZE) * DOWN;
  sheets[job.name] = { cell: [cw, ch], cols, frames: frames.length, fps: FPS, pivot: [Math.round(origin.x / DOWN - x0), Math.round(origin.y / DOWN - y0)], m: Math.round(m * 10000) / 10000 };
  console.log(`${job.name}: ${frames.length} frames, cell ${cw}x${ch}, ${m.toFixed(4)} m a pixel`);
}
rmSync(proj, { recursive: true, force: true });

const body = Object.entries(sheets).map(([k, v]) => `  ${k}: Object.freeze({ cell: [${v.cell}], cols: ${v.cols}, frames: ${v.frames}, fps: ${v.fps}, pivot: [${v.pivot}], m: ${v.m} }),`).join('\n');
writeFileSync(join(ROOT, 'src/items/lootGlowSheets.js'), `// @ts-check
// Written by tools/lootGlowBake.mjs: each rarity's looping glow sheet (public/art/bunnyfall-loot-fx/<rarity>.png), its
// cell, grid, frames, playback rate, pivot (the pixel over the spot the loot lies on) and metres a pixel stands for.
export const LOOT_GLOW_SHEETS = Object.freeze({
${body}
});
`);
console.log(`${Object.keys(sheets).length} sheets -> ${outArt}`);
