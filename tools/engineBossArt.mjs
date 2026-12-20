// ENGINE FALL: draw the Orrery Heart's layers as pixel art, from the owner's concept
// (docs/archive/superpowers/specs/2026-12-01-engine-fall-boss-art.webp): a dark sphere core, a red cage over it (closed and
// open), two heavy rings and the red nodes on them (dim and lit). Each layer is its own PNG so the game can spin, lay
// down and fold the rings in code (src/systems/engineFall/engineBoss.js).
//
//   node tools/engineBossArt.mjs        writes public/art/bunnyfall-engine/<layer>.png
//
// Light comes from the top left; ramps are stepped (no smooth gradients) and edges are hard, so it reads at
// Daggerfall's scale.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'public/art/bunnyfall-engine');

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SHELL = ['#0e090b', '#1a1114', '#271a1e', '#36242a', '#4a3138', '#5e4048'].map(hex);
const STONE = ['#120c0e', '#1f1518', '#2d1f23', '#3e2b30', '#553b41', '#70505a'].map(hex);
const RED = ['#3a0a14', '#6a101c', '#a01824', '#d42a30', '#ff5a50', '#ffb0a0', '#fff0e8'].map(hex);
const L = (() => { const v = [-0.55, -0.6, 0.58], n = Math.hypot(...v); return v.map((x) => x / n); })();
// 4x4 Bayer, for a one-step dither between two ramp steps
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function image(w, h) {
  const png = new PNG({ width: w, height: h });
  png.data.fill(0);
  const put = (x, y, c, a = 255) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = a;
  };
  const get = (x, y) => { const i = (y * w + x) * 4; return png.data[i + 3]; };
  return { png, put, get, w, h };
}
const ramp = (R, v, x, y) => {
  const f = Math.max(0, Math.min(R.length - 1, v * (R.length - 1)));
  const lo = Math.floor(f), frac = f - lo;
  return R[Math.min(R.length - 1, frac > BAYER[(y & 3) * 4 + (x & 3)] ? lo + 1 : lo)];
};
const save = (name, img) => { writeFileSync(join(OUT, `${name}.png`), PNG.sync.write(img.png)); console.log(`engineBossArt: ${name}.png ${img.w}x${img.h}`); };

// The core: a dark sphere lit from the top left, a red heart glowing through seams, a rim of red light at the bottom.
function core() {
  const S = 64, c = 31.5, r = 26, img = image(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - c) / r, dy = (y - c) / r, d2 = dx * dx + dy * dy;
    if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2), lit = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
    let col = ramp(SHELL, 0.12 + lit * 0.78, x, y);
    const heart = Math.hypot(x - c, y - c - 1);
    if (heart < 9) col = heart < 3 ? RED[6] : heart < 5 ? RED[5] : heart < 7 ? RED[4] : RED[3];
    else if (heart < 12 && (x + y) % 2 === 0) col = RED[1];
    // seams: two arcs of red cracks round the sphere
    const lat = Math.asin(Math.max(-1, Math.min(1, dy))), lon = Math.atan2(dx, nz);
    if (Math.abs(lat - 0.15 * Math.sin(lon * 3)) < 0.05 && nz > 0.25) col = lit > 0.5 ? RED[4] : RED[3];
    if (Math.abs(lon - 0.35 + 0.12 * Math.sin(lat * 4)) < 0.045 && nz > 0.3) col = lit > 0.5 ? RED[3] : RED[2];
    if (d2 > 0.86 && dy > 0.25) col = RED[d2 > 0.94 ? 2 : 1]; // rim light from the red below
    if (d2 > 0.93 && dy <= 0.25) col = SHELL[0];
    img.put(x, y, col);
  }
  save('core', img);
}

// The cage: meridian and latitude bars over the sphere. Open, the bars peel back to the edges and the middle is bare.
function cage(open) {
  const S = 64, c = 31.5, R = 28, img = image(S, S);
  const bar = (x, y, z) => {
    if (z < -0.05) return;
    const lit = Math.max(0, (x / R) * L[0] + (y / R) * L[1] + z * L[2]);
    const col = lit > 0.62 ? RED[5] : lit > 0.4 ? RED[4] : lit > 0.18 ? RED[3] : RED[2];
    img.put(c + x, c + y, col);
    img.put(c + x + 1, c + y, lit > 0.4 ? RED[3] : RED[1]);
  };
  const meridians = open ? [-1.45, -1.25, 1.25, 1.45] : [-1.05, -0.52, 0, 0.52, 1.05];
  for (const lon of meridians) {
    for (let k = 0; k <= 160; k++) {
      const lat = -Math.PI / 2 + (k / 160) * Math.PI;
      // an open cage's bars bow outward, past the sphere's edge
      const bow = open ? 1 + 0.22 * Math.cos(lat) : 1;
      const x = R * bow * Math.cos(lat) * Math.sin(lon), y = R * Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
      bar(x, y, open ? Math.max(z, 0) : z);
    }
  }
  for (const lat of [-0.62, 0, 0.62]) {
    for (let k = 0; k <= 200; k++) {
      const lon = -Math.PI / 2 + (k / 200) * Math.PI;
      if (open && Math.abs(lon) < 1.15) continue; // the band is broken open over the heart
      const x = R * Math.cos(lat) * Math.sin(lon), y = R * Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
      bar(x, y, z);
    }
  }
  // rivets where bars cross, and the clasp at the top
  for (const lon of meridians) for (const lat of [-0.62, 0, 0.62]) {
    if (open && Math.abs(lon) < 1.15) continue;
    const x = R * Math.cos(lat) * Math.sin(lon), y = R * Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
    if (z > 0.1) { img.put(c + x, c + y, RED[6]); img.put(c + x + 1, c + y, RED[5]); }
  }
  for (let dx = -3; dx <= 3; dx++) img.put(c + dx, c - R, Math.abs(dx) < 2 ? RED[5] : RED[3]);
  save(open ? 'cage-open' : 'cage-closed', img);
}

// A ring seen face on: a thick band of dark stone with a bevel lit from the top left, notches round it.
function ring(name, size, outer, inner, segs, tone) {
  const img = image(size, size), c = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > outer || d < inner) continue;
    const across = (d - inner) / (outer - inner), a = Math.atan2(dy, dx);
    // a rounded band: its normal tilts outward at the outer edge and inward at the inner one
    const tilt = (across - 0.5) * 1.6, nx = (dx / d) * tilt, ny = (dy / d) * tilt, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    let col = ramp(STONE, 0.1 + lit * 0.8 + tone, x, y);
    const seg = ((a / (2 * Math.PI)) * segs + segs) % 1;
    if (seg < 0.04 || seg > 0.96) col = STONE[0];
    if (across < 0.1 || across > 0.92) col = across > 0.92 && dy < 0 ? STONE[4] : STONE[0];
    if (Math.abs(across - 0.5) < 0.08 && (seg > 0.45 && seg < 0.55)) col = RED[1];
    img.put(x, y, col);
  }
  save(name, img);
}

// A node: a red bead in an iron socket. Dim, it smoulders; lit, it burns white at the heart with a halo.
function node(lit) {
  const S = lit ? 20 : 12, c = (S - 1) / 2, img = image(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c);
    if (lit) {
      if (d < 2) img.put(x, y, RED[6]);
      else if (d < 3.5) img.put(x, y, RED[5]);
      else if (d < 5) img.put(x, y, RED[4]);
      else if (d < 6.2) img.put(x, y, RED[3]);
      else if (d < 9.5 && BAYER[(y & 3) * 4 + (x & 3)] < (9.5 - d) / 4) img.put(x, y, RED[3], 150);
    } else {
      if (d < 2.2) img.put(x, y, (x < c && y < c) ? RED[3] : RED[2]);
      else if (d < 3.8) img.put(x, y, RED[1]);
      else if (d < 5.2) img.put(x, y, x + y < 2 * c ? STONE[3] : STONE[1]);
    }
  }
  save(lit ? 'node-lit' : 'node-dim', img);
}

mkdirSync(OUT, { recursive: true });
core();
cage(false);
cage(true);
ring('ring-a', 96, 46, 37, 16, 0);
ring('ring-b', 96, 44, 38, 12, -0.08);
node(false);
node(true);
