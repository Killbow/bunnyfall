// GRAND CITIES: draws every generated town piece (src/world/city/) into one contact sheet, without a GPU, so the
// owner can judge the models before any of them is placed in a town. Each piece is drawn twice (a three-quarter view
// from street height and one from above), textured as the game textures it (dfLook in Daggerfall's palette when
// ARENA2_PATH has ART_PAL.COL), lit by a low sun, on the ground beside a 1.8 m figure for scale.
// Run: [ARENA2_PATH=/path/to/arena2] node tools/cityPropSheet.mjs [out.png] [piece,...]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { target, orthoView, fitOrtho, drawMesh, blit } from './lib/softRaster.mjs';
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
/** The game's picture of a record (dfLook applied), top-down. */
export const cityPictureOf = (archive, record) => {
  const k = `${archive}_${record}`;
  if (!pics.has(k)) { const p = archive === CITY_ART_ARCHIVE ? cityPainting(record) : null; pics.set(k, p && dfLook(p, lookSeed(archive, record))); }
  return pics.get(k);
};

const solid = (positions, indices) => ({ positions, uvs: new Array((positions.length / 3) * 2).fill(0), indices, subMeshes: [{ startIndex: 0, primitiveCount: indices.length / 3 }] });
/** The ground at y = 0, a square `r` from the middle (it hides the plinths' feet, as the land does). */
const groundMesh = (r) => solid([-r, 0, -r, r, 0, -r, r, 0, r, -r, 0, r], [0, 1, 2, 0, 2, 3]);
/** A 1.8 m person, as two stacked boxes and a head, standing at (fx, fz). */
function figureMesh(fx, fz) {
  const positions = [], indices = [];
  const box = (y0, y1, w) => {
    const x0 = fx - w / 2, x1 = fx + w / 2, z0 = fz - w / 3, z1 = fz + w / 3, b = positions.length / 3;
    for (const y of [y0, y1]) positions.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    for (const [a, c, d, e] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) indices.push(b + a, b + c, b + d, b + a, b + d, b + e);
  };
  box(0, 0.9, 0.38); box(0.9, 1.55, 0.46); box(1.55, 1.8, 0.22);
  return solid(positions, indices);
}

const pieces = Object.entries(CITY_TOWERS).filter(([name]) => !only || only.has(name));
const CW = 360, CH = 520, views = [[0.65, 0.12], [2.2, 0.62]];
const W = CW * views.length, H = CH * pieces.length, sheet = new Uint8ClampedArray(W * H * 4), report = [];
pieces.forEach(([name, build], row) => {
  const mesh = build(), P = mesh.positions;
  let top = -Infinity, reach = 0;
  for (let i = 0; i < P.length; i += 3) { top = Math.max(top, P[i + 1]); reach = Math.max(reach, Math.hypot(P[i], P[i + 2])); }
  report.push(`${name}: ${mesh.indices.length / 3} triangles, ${top.toFixed(1)} m tall`);
  views.forEach(([yaw, pitch], col) => {
    const t = target(CW, CH), v = orthoView(yaw, pitch);
    const fig = figureMesh((reach + 2.5) * Math.cos(yaw), -(reach + 2.5) * Math.sin(yaw));
    const pts = []; for (const src of [P, fig.positions]) for (let i = 0; i < src.length; i += 3) pts.push([src[i], Math.max(0, src[i + 1]), src[i + 2]]);
    const cam = { ...fitOrtho(t, v.view, pts), forward: v.forward };
    drawMesh(t, cam, mesh, null, cityPictureOf);
    drawMesh(t, cam, fig, null, null, { flat: [70, 54, 44] });
    drawMesh(t, cam, groundMesh(reach * 1.6 + 4), null, null, { flat: [118, 112, 96] });
    blit(sheet, W, t, col * CW, row * CH);
  });
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writePng({ width: W, height: H, data: sheet }));
console.log(report.join('\n'));
console.log(`wrote ${out} (${W}x${H}): rows in order ${pieces.map(([n]) => n).join(', ')}`);
