// BUNNYFALL (2026-12-22, kit pieces): HOME PIECES FROM QUATERNIUS'S FANTASY PROPS MEGAKIT, BAKED FOR THE GAME - fifteen
// props from the free (CC0) part of the kit (https://quaternius.com) turned once into what the renderer takes:
//
//   public/art/bunnyfall-props/props.json   the manifest: each piece's runs in the bin, its sub-meshes and box, the
//                                           four trim sheets' runs, and each tinted picture's base sheet and tint
//   public/art/bunnyfall-props/props.bin    the runs: positions (int16 across the piece's box), normals (int8, x127),
//                                           uvs (float32), indices (uint32), and the four sheets as RGBA, top row first
//
// What is changed on the way, so the pieces sit with the game's own furniture:
// - Each 2048-texel trim sheet is shrunk to PROPS_TEXELS with a box filter (chunky texels, near the 64 of a classic
//   wall at furniture size) and graded by hand (SHEET_GRADE); src/world/propsKitDecor.js then fits every
//   picture to Daggerfall's palette and grain (dfLook) at run time, as the home pieces are.
// - The kit colours its "_Vertex" materials (fruit, bottles, coins) and the stall's banner by vertex colour, which the
//   renderer does not draw. Those triangles are grouped by colour (TINT_JOIN) and each group gets a tinted copy of its
//   sheet as painted (ungraded, so gold stays gold), made at run time from the tint written here.
// - RETINT replaces a few of the kit's colours with the game's own (the stall's awning in the home pieces' crimson,
//   its side cloths in their gold).
// - Cloth and banner faces are doubled back to back (the kit draws them two-sided; the renderer culls back faces).
// - Each piece is turned to face -z, the way the home pieces stand, and stands on y = 0.
//
// Usage: node tools/propsDecorBake.mjs "<Fantasy Props MegaKit[Standard] folder>"
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPng } from './pngIO.mjs';
import { PROPS_KIT_PIECES, PROPS_KIT_SHEETS } from '../src/world/propsKitDecor.js';

const PROPS_TEXELS = 128;
/**
 * A hand grade for each sheet, so the kit's bright, clean paint sits with Daggerfall's darker wood and iron: `gain`
 * multiplies each channel, `sat` scales the colour away from grey (1 = as painted).
 * - furniture: the kit's orange pine taken down to a darker, browner oak
 * - metal: the lilac grey taken to blackened iron, a little blue
 * - props, cloth: kept, only a touch less saturated
 */
const SHEET_GRADE = Object.freeze({
  furniture: { gain: [0.86, 0.8, 0.74], sat: 0.85 },
  metal: { gain: [0.62, 0.64, 0.7], sat: 0.6 },
  props: { gain: [0.95, 0.95, 0.95], sat: 0.9 },
  cloth: { gain: [0.95, 0.94, 0.92], sat: 0.9 },
});
/** Triangles whose vertex colours lie within this many 0-255 steps of a group's colour join that group. */
const TINT_JOIN = 26;
/** The kit's own tints replaced with the game's, by material, as [from, to] in sRGB 0-255 (nearest `from` wins). */
// The stall's orange awning becomes the home pieces' crimson and its red side cloths their gold.
const RETINT = Object.freeze({ MI_Banner: [[[156, 82, 30], [150, 30, 44]], [[146, 32, 0], [196, 150, 60]]] });
/** Materials drawn from both sides. */
const TWO_SIDED = new Set(['MI_Banner', 'MI_Trim_Cloth']);
/** Materials whose vertex colour tints the sheet. */
const TINTED = (/** @type {string} */ name) => name.endsWith('_Vertex') || name === 'MI_Banner';
const SHEET_OF = (/** @type {string} */ name) => {
  const s = /Furniture/.test(name) ? 'furniture' : /Metal/.test(name) ? 'metal' : /Props/.test(name) ? 'props' : /Cloth|Banner/.test(name) ? 'cloth' : null;
  if (!s) throw new Error(`no sheet for ${name}`);
  return s;
};
const SHEET_FILE = Object.freeze({ furniture: 'T_Trim_Furniture_BaseColor.png', metal: 'T_Trim_Metal_BaseColor.png', props: 'T_Trim_Props_BaseColor.png', cloth: 'T_Trim_Cloth_BaseColor.png' });

const KIT = process.argv[2];
if (!KIT) { console.error('Usage: node tools/propsDecorBake.mjs "<Fantasy Props MegaKit[Standard] folder>"'); process.exit(1); }
const DIR = join(KIT, 'Exports', 'glTF');
const OUT = fileURLToPath(new URL('../public/art/bunnyfall-props/', import.meta.url));

const COMP = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** A glTF file's accessors as plain float arrays (normalized integers scaled to 0..1). */
function readGltf(file) {
  const g = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  const bufs = g.buffers.map((b) => readFileSync(join(DIR, b.uri)));
  const acc = (i) => {
    const a = g.accessors[i], bv = g.bufferViews[a.bufferView], T = COMP[a.componentType], n = WIDTH[a.type];
    const buf = bufs[bv.buffer], off = buf.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const raw = new T(buf.buffer.slice(off, off + a.count * n * T.BYTES_PER_ELEMENT));
    if (!a.normalized) return { n, data: raw };
    const max = T === Uint8Array ? 255 : 65535;
    return { n, data: Float32Array.from(raw, (v) => v / max) };
  };
  if (g.meshes.length !== 1 || g.nodes.length !== 1) throw new Error(`${file}: expected one node and one mesh`);
  return g.meshes[0].primitives.map((p) => ({
    material: g.materials[p.material].name, pos: acc(p.attributes.POSITION).data, nrm: acc(p.attributes.NORMAL).data,
    uv: acc(p.attributes.TEXCOORD_0).data, col: p.attributes.COLOR_0 != null ? acc(p.attributes.COLOR_0) : null, idx: acc(p.indices).data,
  }));
}

/** A picture shrunk to `n` texels on a side (a box filter), RGBA, top row first. */
function shrink(img, n) {
  const s = img.width / n, out = new Uint8Array(n * n * 4), ch = img.data.length / (img.width * img.height);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const acc = [0, 0, 0];
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) { const i = ((y * s + dy) * img.width + x * s + dx) * ch; for (let k = 0; k < 3; k++) acc[k] += img.data[i + k]; }
    for (let k = 0; k < 3; k++) out[(y * n + x) * 4 + k] = Math.round(acc[k] / (s * s));
    out[(y * n + x) * 4 + 3] = 255;
  }
  return out;
}

/** Applies a sheet's grade in place. @param {Uint8Array} c */
function grade(c, { gain, sat }) {
  for (let i = 0; i < c.length; i += 4) {
    const l = 0.299 * c[i] + 0.587 * c[i + 1] + 0.114 * c[i + 2];
    for (let k = 0; k < 3; k++) c[i + k] = Math.max(0, Math.min(255, Math.round((l + (c[i + k] - l) * sat) * gain[k])));
  }
  return c;
}

const runs = [];
let offset = 0;
const put = (/** @type {ArrayBufferView} */ view) => { const at = offset; const b = Buffer.from(view.buffer, view.byteOffset, view.byteLength); runs.push(b); offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) { runs.push(Buffer.alloc(pad)); offset += pad; } return { at, bytes: b.length }; };

/** @type {Record<string, { at: number, bytes: number }>} */
const sheets = {};
/** @type {Record<string, { at: number, bytes: number }>} the ungraded sheets the tints are made from */
const tintBases = {};
for (const s of PROPS_KIT_SHEETS) {
  const img = readPng(readFileSync(join(DIR, SHEET_FILE[s])));
  const plain = shrink(img, PROPS_TEXELS);
  // tinted copies start from the sheet as painted, so a tint (gold coins on the metal sheet) keeps its own colour
  if (s !== 'furniture') tintBases[s] = put(plain);
  sheets[s] = put(grade(new Uint8Array(plain), SHEET_GRADE[s]));
}

/** Pictures: the four sheets first (records 0-3, in PROPS_KIT_SHEETS order), then each tint once. */
const tints = [];
const recordOf = (sheet, tint) => {
  if (!tint) return PROPS_KIT_SHEETS.indexOf(sheet);
  let i = tints.findIndex((t) => t.sheet === sheet && t.tint.every((v, k) => v === tint[k]));
  if (i < 0) { tints.push({ sheet, tint }); i = tints.length - 1; }
  return PROPS_KIT_SHEETS.length + i;
};
const toSrgb = (/** @type {number} */ v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Splits a tinted primitive's triangles into colour groups: [{ tint, tris: [a, b, c][] }]. */
function tintGroups(p) {
  const groups = [];
  for (let k = 0; k < p.idx.length; k += 3) {
    const tri = [p.idx[k], p.idx[k + 1], p.idx[k + 2]];
    const c = [0, 1, 2].map((ch) => toSrgb(tri.reduce((s, v) => s + p.col.data[v * p.col.n + ch], 0) / 3));
    let g = groups.find((x) => dist(x.sum.map((v) => v / x.tris.length), c) <= TINT_JOIN);
    if (!g) { g = { sum: [0, 0, 0], tris: [] }; groups.push(g); }
    g.tris.push(tri); for (let ch = 0; ch < 3; ch++) g.sum[ch] += c[ch];
  }
  const swap = RETINT[p.material];
  return groups.map((g) => {
    let tint = g.sum.map((v) => Math.round(v / g.tris.length));
    if (swap) tint = [...swap.reduce((best, s) => (dist(s[0], tint) < dist(best[0], tint) ? s : best))[1]];
    return { tint, tris: g.tris };
  });
}

function quantize(p, box) {
  const q = new Int16Array(p.length);
  for (let i = 0; i < p.length; i++) { const k = i % 3, span = box[k + 3] - box[k] || 1; q[i] = Math.round(((p[i] - box[k]) / span) * 65535) - 32768; }
  return q;
}

function pieceOf(file) {
  const prims = readGltf(file);
  const P = [], N = [], U = [], I = [], subs = [];
  for (const p of prims) {
    const sheet = SHEET_OF(p.material), two = TWO_SIDED.has(p.material);
    const groups = TINTED(p.material) && p.col ? tintGroups(p) : [{ tint: null, tris: Array.from({ length: p.idx.length / 3 }, (_, t) => [p.idx[t * 3], p.idx[t * 3 + 1], p.idx[t * 3 + 2]]) }];
    for (const g of groups) {
      const start = I.length;
      for (const back of two ? [false, true] : [false]) {
        const slot = new Map();
        const vert = (v) => {
          if (slot.has(v)) return slot.get(v);
          const at = P.length / 3, s = back ? -1 : 1;
          // turned half round (x and z negated) so the piece faces -z
          P.push(-p.pos[v * 3], p.pos[v * 3 + 1], -p.pos[v * 3 + 2]);
          N.push(-p.nrm[v * 3] * s, p.nrm[v * 3 + 1] * s, -p.nrm[v * 3 + 2] * s);
          U.push(p.uv[v * 2], 1 - p.uv[v * 2 + 1]);
          slot.set(v, at);
          return at;
        };
        for (const [a, b, c] of g.tris) back ? I.push(vert(a), vert(c), vert(b)) : I.push(vert(a), vert(b), vert(c));
      }
      subs.push({ record: recordOf(sheet, g.tint), start, count: (I.length - start) / 3 });
    }
  }
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], P[i + k]); box[k + 3] = Math.max(box[k + 3], P[i + k]); }
  const normals = Int8Array.from(N, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127));
  return {
    vertices: P.length / 3, indices: I.length, box: box.map((v) => Math.round(v * 10000) / 10000),
    positions: put(quantize(P, box)), normals: put(normals), uvs: put(new Float32Array(U)), index: put(new Uint32Array(I)), subMeshes: subs,
  };
}

/** @type {Record<string, any>} */
const pieces = {};
for (const { id, file } of PROPS_KIT_PIECES) pieces[id] = pieceOf(`${file}.gltf`);

mkdirSync(OUT, { recursive: true });
writeFileSync(OUT + 'props.json', JSON.stringify({ version: 1, texels: PROPS_TEXELS, sheets, tintBases, tints, pieces }));
writeFileSync(OUT + 'props.bin', Buffer.concat(runs));
for (const [k, p] of Object.entries(pieces)) console.log(`${k}: ${p.vertices} vertices, ${p.indices / 3} triangles, ${p.subMeshes.length} parts, box ${p.box}`);
console.log(`${tints.length} tints; bin ${offset} bytes -> ${OUT}`);
