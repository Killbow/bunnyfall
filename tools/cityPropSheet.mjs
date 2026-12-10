// GRAND CITIES: draws every generated town piece (src/world/city/) into one contact sheet, without a GPU, so the
// owner can judge the models before any of them is placed in a town. Each piece is drawn twice (a three-quarter view
// from street height and one from above), textured as the game textures it (dfLook in Daggerfall's palette when
// ARENA2_PATH has ART_PAL.COL), lit by a low sun, on the ground beside a 1.8 m figure for scale.
// The street pieces (Part 7, src/world/city/props/) draw three to a row from their front (-z), a wall piece hung on a
// wall 3 m up. Name pieces or families (towers, market, doorstep, yard; props for the last three).
// STYLE= (desert, mountain, swamp; temperate by default) builds the pieces in that climate's look and lays its pictures
// (biomeLook.js), WINTER=1 its snow; the wall walks (walls) draw with the towers.
// Run: [ARENA2_PATH=/path/to/arena2] [STYLE=desert] node tools/cityPropSheet.mjs [out.png] [piece|family,...]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { writePng } from './pngIO.mjs';
import { target, orthoView, fitOrtho, drawMesh, blit } from './lib/softRaster.mjs';
import { CITY_TOWERS } from '../src/world/city/towerKit.js';
import { CITY_ART_ARCHIVE, cityPainting } from '../src/world/city/cityArt.js';
import { PROP_ART_ARCHIVE, propPainting } from '../src/world/city/propArt.js';
import { CITY_PROPS } from '../src/world/city/props/index.js';
import { wallWalkMesh } from '../src/world/city/wallWalk.js';
import { biomeRemap } from '../src/world/city/biomeLook.js';
import { dfLook, lookSeed, setDfLookPalette } from '../src/world/dfLook.js';
import { DFPalette } from '../src/formats/dfPalette.js';

const out = process.argv[2] || 'tools/shots/city/props.png';
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const A = process.env.ARENA2_PATH;
if (A && existsSync(`${A}/ART_PAL.COL`)) { const p = new DFPalette(); p.load(readFileSync(`${A}/ART_PAL.COL`), 'ART_PAL.COL'); setDfLookPalette(p); }
else console.log('no ARENA2_PATH: pictures drawn as painted, before the palette snap');

const STYLE = process.env.STYLE ?? 'temperate', BASE = { desert: 0, mountain: 100, temperate: 300, swamp: 400 }[STYLE] ?? 300;
const biome = biomeRemap(BASE, process.env.WINTER === '1');
const pics = new Map();
/** The game's picture of a record (dfLook applied), top-down. */
export const cityPictureOf = (archive, record) => {
  const k0 = `${archive}_${record}`, k = biome.get(k0) ?? k0;
  [archive, record] = k.split('_').map(Number);
  if (!pics.has(k)) { const p = archive === CITY_ART_ARCHIVE ? cityPainting(record) : archive === PROP_ART_ARCHIVE ? propPainting(record) : null; pics.set(k, p && dfLook(p, lookSeed(archive, record))); }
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

const wants = (name, family) => !only || only.has(name) || only.has(family) || (family !== 'towers' && only.has('props'));
const walks = { wallWalk: () => wallWalkMesh({ u0: -6, u1: 6, yaw: 0, desert: STYLE === 'desert' }) };
const towers = Object.entries({ ...CITY_TOWERS, ...walks }).filter(([name]) => wants(name, 'towers')).map(([name, build]) => ({ name, build, mount: 'ground', prop: false }));
const props = Object.entries(CITY_PROPS).filter(([name, p]) => wants(name, p.family)).map(([name, p]) => ({ name, build: () => p.build(STYLE), mount: p.mount, prop: true }));
// Towers alone keep their tall rows; with any street piece, the sheet is the street pieces' grid.
const pieces = props.length ? props : towers, grid = props.length > 0;
const CW = grid ? 300 : 360, CH = grid ? 300 : 520, PER = grid ? 3 : 1, WALL_Y = 3;
// Towers are the same all round; a street piece is seen from its front (-z): three-quarters from the street, and from
// above the other front corner.
const views = grid ? [[Math.PI - 0.62, 0.16], [Math.PI + 0.85, 0.6]] : [[0.65, 0.12], [2.2, 0.62]];
const W = CW * views.length * PER, H = CH * Math.ceil(pieces.length / PER), sheet = new Uint8ClampedArray(W * H * 4), report = [];
/** The wall a wall piece hangs on: the plane z = 0 behind it, from the ground to above its mount. */
const wallMesh = (r) => solid([-r, 0, 0.01, r, 0, 0.01, r, WALL_Y + 0.8, 0.01, -r, WALL_Y + 0.8, 0.01], [0, 1, 2, 0, 2, 3]);
pieces.forEach(({ name, build, mount }, k) => {
  const mesh = build(), P = Float32Array.from(mesh.positions);
  if (mount === 'wall') for (let i = 1; i < P.length; i += 3) P[i] += WALL_Y;
  const shown = { ...mesh, positions: P };
  let top = -Infinity, bottom = Infinity, reach = 0;
  for (let i = 0; i < P.length; i += 3) { top = Math.max(top, P[i + 1]); bottom = Math.min(bottom, P[i + 1]); reach = Math.max(reach, Math.hypot(P[i], P[i + 2])); }
  report.push(`${name}: ${mesh.indices.length / 3} triangles, ${(top - (mount === 'wall' ? bottom : 0)).toFixed(2)} m ${mount === 'wall' ? 'deep on the wall' : 'tall'}, ${(2 * reach).toFixed(1)} m across`);
  const row = Math.floor(k / PER), slot = k % PER;
  views.forEach(([yaw, pitch], col) => {
    const t = target(CW, CH), v = orthoView(yaw, pitch);
    // The figure stands beside the piece on the side the eye sees: to its right as the street looks at it.
    const side = grid ? [reach + 0.9, 0, -0.4] : [(reach + 2.5) * Math.cos(yaw), 0, -(reach + 2.5) * Math.sin(yaw)];
    const fig = figureMesh(side[0], side[2]);
    const extra = mount === 'wall' ? [wallMesh(reach + 0.6)] : [];
    const pts = []; for (const src of [P, fig.positions]) for (let i = 0; i < src.length; i += 3) pts.push([src[i], Math.max(0, src[i + 1]), src[i + 2]]);
    const cam = { ...fitOrtho(t, v.view, pts), forward: v.forward };
    drawMesh(t, cam, shown, null, cityPictureOf);
    drawMesh(t, cam, fig, null, null, { flat: [70, 54, 44] });
    for (const m of extra) drawMesh(t, cam, m, null, null, { flat: [150, 140, 122] });
    drawMesh(t, cam, groundMesh(reach * 1.6 + (grid ? 1.5 : 4)), null, null, { flat: [118, 112, 96] });
    blit(sheet, W, t, (slot * views.length + col) * CW, row * CH);
  });
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, writePng({ width: W, height: H, data: sheet }));
console.log(report.join('\n'));
console.log(`wrote ${out} (${W}x${H}): ${grid ? `${PER} to a row` : 'rows'} in order ${pieces.map((p) => p.name).join(', ')}`);
