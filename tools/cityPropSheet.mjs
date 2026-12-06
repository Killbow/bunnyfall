// GRAND CITIES: draws every generated town piece (src/world/city/) into one contact sheet, without a GPU, so the
// owner can judge the models before any of them is placed in a town. Each piece is drawn twice (a three-quarter view
// from street height and one from above), textured as the game textures it (dfLook in Daggerfall's palette when
// ARENA2_PATH has ART_PAL.COL), lit by a low sun, beside a 1.8 m figure for scale.
// Run: [ARENA2_PATH=/path/to/arena2] node tools/cityPropSheet.mjs [out.png] [piece,...]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { CITY_TOWERS } from '../src/world/city/towerKit.js';
import { CITY_ART_ARCHIVE, cityPainting } from '../src/world/city/cityArt.js';
import { dfLook, lookSeed, setDfLookPalette } from '../src/world/dfLook.js';
import { DFPalette } from '../src/formats/dfPalette.js';

const out = process.argv[2] || 'tools/shots/city/props.png';
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const A = process.env.ARENA2_PATH;
if (A && existsSync(`${A}/ART_PAL.COL`)) { const p = new DFPalette(); p.load(readFileSync(`${A}/ART_PAL.COL`), 'ART_PAL.COL'); setDfLookPalette(p); }
else console.log('no ARENA2_PATH: pictures drawn as painted, before the palette snap');

const pics = new Map();
const pictureOf = (archive, record) => {
  const k = `${archive}_${record}`;
  if (!pics.has(k)) { const p = archive === CITY_ART_ARCHIVE ? cityPainting(record) : null; pics.set(k, p && dfLook(p, lookSeed(archive, record))); }
  return pics.get(k);
};

// The game samples top-down pictures with v up: v = 1 is the picture's top row (the home banner proves it).
const sample = (pic, u, v) => {
  if (!pic) return [255, 0, 255];
  const fu = u - Math.floor(u), fv = v - Math.floor(v);
  const x = Math.min(pic.width - 1, Math.floor(fu * pic.width)), y = Math.min(pic.height - 1, Math.floor((1 - fv) * pic.height));
  const i = (y * pic.width + x) * 4;
  return [pic.data[i], pic.data[i + 1], pic.data[i + 2]];
};

const SUN = norm([-0.55, 0.62, -0.56]), SKY = [176, 196, 214], GROUND = [118, 112, 96];
function norm(a) { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }

/** Renders `mesh` into a `W`x`H` cell seen from `yaw` and `pitch` (radians), orthographic, fitted with a margin. */
function render(mesh, W, H, yaw, pitch) {
  const img = new Uint8ClampedArray(W * H * 4), zb = new Float32Array(W * H).fill(-Infinity);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = y / H, c = SKY.map((s) => s * (0.82 + 0.25 * t)), i = (y * W + x) * 4;
    img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; img[i + 3] = 255;
  }
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // View space: x right, y up, z toward the eye.
  const view = (p) => { const x = p[0] * cy - p[2] * sy, z0 = p[0] * sy + p[2] * cy; return [x, p[1] * cp - z0 * sp, p[1] * sp + z0 * cp]; };
  const P = mesh.positions, N = mesh.normals, UV = mesh.uvs;
  // The figure stands to the right of the piece as this view sees it, clear of it.
  const reach = extentOf(P), figure = figureMesh((reach + 2.5) * cy, -(reach + 2.5) * sy), ground = groundMesh(reach * 1.6 + 4);
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const src of [P, figure.positions]) for (let i = 0; i < src.length; i += 3) {
    const v = view([src[i], Math.max(0, src[i + 1]), src[i + 2]]);
    lo = [Math.min(lo[0], v[0]), Math.min(lo[1], v[1])]; hi = [Math.max(hi[0], v[0]), Math.max(hi[1], v[1])];
  }
  const scale = Math.min((W * 0.9) / (hi[0] - lo[0]), (H * 0.9) / (hi[1] - lo[1]));
  const ox = W / 2 - ((lo[0] + hi[0]) / 2) * scale, oy = H / 2 + ((lo[1] + hi[1]) / 2) * scale;
  const draw = (pos, nrm, uvs, indices, subMeshes, flatColor) => {
    for (const sm of subMeshes) {
      const pic = flatColor ? null : pictureOf(sm.textureArchive, sm.textureRecord);
      for (let t = sm.startIndex; t < sm.startIndex + sm.primitiveCount * 3; t += 3) {
        const ids = [indices[t], indices[t + 1], indices[t + 2]];
        const vs = ids.map((k) => view([pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]));
        const n = [nrm[ids[0] * 3], nrm[ids[0] * 3 + 1], nrm[ids[0] * 3 + 2]], vn = view(n);
        if (vn[2] <= 0) continue;   // facing away from the eye
        const lit = 0.42 + 0.68 * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
        const sx = vs.map((v) => [ox + v[0] * scale, oy - v[1] * scale, v[2]]);
        const minX = Math.max(0, Math.floor(Math.min(...sx.map((s) => s[0])))), maxX = Math.min(W - 1, Math.ceil(Math.max(...sx.map((s) => s[0]))));
        const minY = Math.max(0, Math.floor(Math.min(...sx.map((s) => s[1])))), maxY = Math.min(H - 1, Math.ceil(Math.max(...sx.map((s) => s[1]))));
        const area = (sx[1][0] - sx[0][0]) * (sx[2][1] - sx[0][1]) - (sx[2][0] - sx[0][0]) * (sx[1][1] - sx[0][1]);
        if (Math.abs(area) < 1e-9) continue;
        for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((sx[1][0] - px) * (sx[2][1] - py) - (sx[2][0] - px) * (sx[1][1] - py)) / area;
          const w1 = ((sx[2][0] - px) * (sx[0][1] - py) - (sx[0][0] - px) * (sx[2][1] - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * sx[0][2] + w1 * sx[1][2] + w2 * sx[2][2], k = y * W + x;
          if (z <= zb[k]) continue;
          zb[k] = z;
          const u = w0 * uvs[ids[0] * 2] + w1 * uvs[ids[1] * 2] + w2 * uvs[ids[2] * 2];
          const v = w0 * uvs[ids[0] * 2 + 1] + w1 * uvs[ids[1] * 2 + 1] + w2 * uvs[ids[2] * 2 + 1];
          const c = flatColor ?? sample(pic, u, v), i = k * 4;
          img[i] = c[0] * lit; img[i + 1] = c[1] * lit; img[i + 2] = c[2] * lit;
        }
      }
    }
  };
  draw(P, N, UV, mesh.indices, mesh.subMeshes, null);
  draw(figure.positions, figure.normals, figure.uvs, figure.indices, figure.subMeshes, [70, 54, 44]);
  draw(ground.positions, ground.normals, ground.uvs, ground.indices, ground.subMeshes, GROUND);
  return img;
}

const extentOf = (P) => { let r = 0; for (let i = 0; i < P.length; i += 3) r = Math.max(r, Math.hypot(P[i], P[i + 2])); return r; };

// The ground at y = 0, a square `r` from the middle (it hides the plinths' feet, as the land does).
function groundMesh(r) {
  return { positions: [-r, 0, -r, r, 0, -r, r, 0, r, -r, 0, r], normals: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uvs: new Array(8).fill(0), indices: [0, 2, 1, 0, 3, 2], subMeshes: [{ startIndex: 0, primitiveCount: 2 }] };
}

// A 1.8 m person, as two stacked boxes and a head, standing at (fx, fz).
function figureMesh(fx, fz) {
  const positions = [], normals = [], indices = [];
  const box = (cx, y0, y1, w) => {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = fz - w / 3, z1 = fz + w / 3;
    const faces = [[[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
      [[0, 0, 1], [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]]], [[0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]],
      [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]]];
    for (const [n, q] of faces) {
      const b = positions.length / 3;
      for (const p of q) { positions.push(...p); normals.push(...n); }
      indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };
  box(fx, 0, 0.9, 0.38); box(fx, 0.9, 1.55, 0.46); box(fx, 1.55, 1.8, 0.22);
  return { positions, normals, uvs: new Array((positions.length / 3) * 2).fill(0), indices, subMeshes: [{ startIndex: 0, primitiveCount: indices.length / 3 }] };
}

const pieces = Object.entries(CITY_TOWERS).filter(([name]) => !only || only.has(name));
const CW = 360, CH = 520, views = [[0.65, 0.12], [2.2, 0.62]];
const W = CW * views.length, H = CH * pieces.length;
const sheet = new Uint8ClampedArray(W * H * 4);
const report = [];
pieces.forEach(([name, build], row) => {
  const mesh = build();
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < mesh.positions.length; i += 3) { lo = Math.min(lo, mesh.positions[i]); hi = Math.max(hi, mesh.positions[i]); }
  report.push(`${name}: ${mesh.indices.length / 3} triangles, ${hi.toFixed(1)} m tall`);
  views.forEach(([yaw, pitch], col) => {
    const cell = render(mesh, CW, CH, yaw, pitch);
    for (let y = 0; y < CH; y++) sheet.set(cell.subarray(y * CW * 4, (y + 1) * CW * 4), ((row * CH + y) * W + col * CW) * 4);
  });
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writePng({ width: W, height: H, data: sheet }));
console.log(report.join('\n'));
console.log(`wrote ${out} (${W}x${H}): rows in order ${pieces.map(([n]) => n).join(', ')}`);
