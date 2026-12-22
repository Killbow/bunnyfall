// BUNNYFALL (2026-12-21, mine track): THE CAVERN MINES' TRACK, TIMBER AND CARTS, BAKED FOR THE GAME - a few pieces of
// Loafbrr's "Mines and Caves Set" (CC0, https://loafbrr.itch.io) turned once into what the renderer takes, the way
// tools/mineArtBake.mjs bakes the entrance and the ores:
//
//   public/art/bunnyfall-mine/mine-track.json   the manifest: each piece's runs in the bin, its sub-meshes, its box, and
//                                               each texture's record and size
//   public/art/bunnyfall-mine/mine-track.bin    the runs: positions (int16 across the piece's box), normals (int8, x127),
//                                               uvs (float32), indices (uint32), and every texture's color32 bytes
//
// The set's glTF carries no pictures (its Godot materials point at loose PNGs), so each material is given its diffuse
// picture here by name before the World Builder's own law reads it (src/poi/gltfImport.js readGltf, bakeGltf,
// poiMaterialOf; src/poi/poiRuntime.js poiPartModels, bakeAlbedo). Every node named "-colonly" is a collision copy and
// is left out. The set's pictures are atlases (many planks and straps on one sheet), so each is shrunk to
// MINE_TRACK_TEXELS rather than Daggerfall's 64: one strap then keeps about as many texels as a 64-texel wall does.
//
// Usage: node tools/mineTrackBake.mjs <MineAndCavesSet folder>   (the folder that holds gltf/ and Textures/)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGltf, bakeGltf, poiMaterialOf } from '../src/poi/gltfImport.js';
import { poiPartModels, bakeAlbedo } from '../src/poi/poiRuntime.js';
import { readPng } from './pngIO.mjs';
import { MINE_TRACK_PIECES, MINE_TRACK_RECORD_FROM } from '../src/world/mine/mineTrack.js';

const MINE_TRACK_TEXELS = 128;
// The pack's pictures are PBR albedo, dark (90th percentile ~85 of 255) for engines with strong lights. The mine's own
// art (mine-art.json, rock and timber) sits at ~170 under the same lamps, so each picture is lifted to that.
const MINE_TRACK_LEVEL = 170;
const OUT = fileURLToPath(new URL('../public/art/bunnyfall-mine/', import.meta.url));
/** The set's materials and the diffuse picture each one wears. */
const PICTURES = Object.freeze({
  Mine_Carts: 'Textures/MineCarts/Mine_Carts_1k_Diffuse.png',
  MinesTrim: 'Textures/MineTrim/MineTrim_1k_Diffuse.png',
  Mines_Ground: 'Textures/MinesGround/Mines_Ground_1k_Diffuse.png',
  Mines_Walls: 'Textures/MineWalls/Mine_Walls_1k_Diffuse.png',
});
/** Each piece the game lays, by the set's node name. */
const NODES = Object.freeze({ rail: 'Rail_B', railEnd: 'Rail_End', post: 'Post_A', beam: 'Beam_A', cartA: 'Mine_Cart_AB_grp', cartB: 'Mine_Cart_BB_grp' });

const SET = process.argv[2];
if (!SET) { console.error('Usage: node tools/mineTrackBake.mjs <MineAndCavesSet folder>'); process.exit(1); }

/** A GLB's JSON and binary chunks. */
function splitGlb(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const binAt = 20 + jsonLen;
  const binLen = dv.getUint32(binAt, true);
  return { json, bin: bytes.subarray(binAt + 8, binAt + 8 + binLen) };
}

/** A GLB from a JSON and a binary chunk. */
function joinGlb(json, bin) {
  const pad = (/** @type {Buffer} */ b, fill) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4), fill)]) : b);
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), b = pad(Buffer.from(bin), 0);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(b.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return new Uint8Array(Buffer.concat([head, jh, j, bh, b]));
}

/**
 * The set with its pictures inside and one scene per piece: that piece's node alone at the origin, its collision copies
 * left out.
 */
function setWithPictures(src) {
  const { json, bin } = splitGlb(src);
  const g = structuredClone(json);
  const parts = [Buffer.from(bin)];
  let at = bin.length;
  g.images = []; g.textures = []; g.samplers = [{ magFilter: 9728, minFilter: 9728 }];
  for (const m of g.materials) {
    const file = PICTURES[m.name];
    if (!file) throw new Error(`material ${m.name} has no picture`);
    const png = readFileSync(join(SET, file));
    const padTo = (4 - (at % 4)) % 4;
    if (padTo) { parts.push(Buffer.alloc(padTo)); at += padTo; }
    g.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: png.length });
    parts.push(png); at += png.length;
    g.images.push({ name: m.name, mimeType: 'image/png', bufferView: g.bufferViews.length - 1 });
    g.textures.push({ source: g.images.length - 1, sampler: 0 });
    m.pbrMetallicRoughness = { ...(m.pbrMetallicRoughness ?? {}), baseColorTexture: { index: g.textures.length - 1 } };
  }
  g.buffers = [{ byteLength: at }];
  for (const n of g.nodes) if (n.children) n.children = n.children.filter((c) => !String(g.nodes[c].name).endsWith('-colonly'));
  return { g, bin: Buffer.concat(parts) };
}

/** A picture shrunk to at most `n` texels on a side (a box filter), RGBA, top row first. */
function shrink(img, n) {
  const s = Math.max(1, Math.ceil(Math.max(img.width, img.height) / n));
  const w = Math.max(1, Math.floor(img.width / s)), h = Math.max(1, Math.floor(img.height / s));
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const acc = [0, 0, 0, 0];
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) { const i = ((y * s + dy) * img.width + x * s + dx) * 4; for (let k = 0; k < 4; k++) acc[k] += img.data[i + k]; }
    for (let k = 0; k < 4; k++) out[(y * w + x) * 4 + k] = Math.round(acc[k] / (s * s));
  }
  return { width: w, height: h, data: out };
}

const runs = [];
let offset = 0;
const put = (/** @type {ArrayBufferView} */ view) => { const at = offset; const b = Buffer.from(view.buffer, view.byteOffset, view.byteLength); runs.push(b); offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) { runs.push(Buffer.alloc(pad)); offset += pad; } return { at, bytes: b.length }; };

/** @type {{ record: number, name: string, width: number, height: number, at: number, bytes: number }[]} */
const textures = [];
/** A material's picture in the bin, once per picture; answers its record. */
function textureOf(model, mat) {
  const raw = model.images[mat.texture];
  const name = raw?.name ?? 'plain';
  const had = textures.find((t) => t.name === name);
  if (had) return had.record;
  const p = readPng(raw.bytes);
  const albedo = bakeAlbedo(shrink({ width: p.width, height: p.height, data: p.data }, MINE_TRACK_TEXELS), mat);
  levelPicture(albedo.colors, MINE_TRACK_LEVEL);
  const record = MINE_TRACK_RECORD_FROM + textures.length;
  textures.push({ record, name, width: albedo.width, height: albedo.height, ...put(albedo.colors) });
  return record;
}

/** Scales a picture so the 90th percentile of its lit texels' brightness lands on `level` (atlas gaps left out). @param {Uint8Array} c @param {number} level */
function levelPicture(c, level) {
  const lum = [];
  for (let i = 0; i < c.length; i += 4) { const l = (c[i] + c[i + 1] + c[i + 2]) / 3; if (l > 8) lum.push(l); }
  if (!lum.length) return;
  lum.sort((a, b) => a - b);
  const gain = level / Math.max(1, lum[Math.floor(lum.length * 0.9)]);
  for (let i = 0; i < c.length; i += 4) for (let k = 0; k < 3; k++) c[i + k] = Math.min(255, Math.round(c[i + k] * gain));
}

function quantize(p, box) {
  const q = new Int16Array(p.length);
  for (let i = 0; i < p.length; i++) { const k = i % 3, span = box[k + 3] - box[k] || 1; q[i] = Math.round(((p[i] - box[k]) / span) * 65535) - 32768; }
  return q;
}

function pieceOf(model, part, key) {
  // drawn opaque and one-sided, as the mine's other models are
  const mats = part.materials.map((i) => ({ ...poiMaterialOf(i >= 0 ? model.materials[i] : null), alpha: 'opaque', twoSided: false }));
  const records = mats.map((m) => textureOf(model, m));
  const { opaque } = poiPartModels(part.mesh, mats, (m) => records[mats.indexOf(m)]);
  if (!opaque) throw new Error(`${key}: no opaque model`);
  const normals = new Int8Array(opaque.normals.length);
  for (let i = 0; i < normals.length; i++) normals[i] = Math.round(Math.max(-1, Math.min(1, opaque.normals[i])) * 127);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < opaque.positions.length; i += 3) for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], opaque.positions[i + k]); box[k + 3] = Math.max(box[k + 3], opaque.positions[i + k]); }
  return {
    vertices: opaque.positions.length / 3, indices: opaque.indices.length, box: box.map((v) => Math.round(v * 1000) / 1000),
    positions: put(quantize(opaque.positions, box)), normals: put(normals), uvs: put(new Float32Array(opaque.uvs)), index: put(new Uint32Array(opaque.indices)),
    subMeshes: opaque.subMeshes.map((s) => ({ record: s.textureRecord, start: s.startIndex, count: s.primitiveCount })),
  };
}

const { g, bin } = setWithPictures(new Uint8Array(readFileSync(join(SET, 'gltf/Modular_Mine_Set.glb'))));
/** @type {Record<string, any>} */
const pieces = {};
for (const key of MINE_TRACK_PIECES) {
  const node = g.nodes.findIndex((n) => n.name === NODES[key]);
  if (node < 0) throw new Error(`no node ${NODES[key]}`);
  const one = structuredClone(g);
  delete one.nodes[node].translation;
  one.scenes = [{ nodes: [node] }]; one.scene = 0;
  const model = readGltf(joinGlb(one, bin));
  const [part] = bakeGltf(model, { split: 'whole' });
  pieces[key] = pieceOf(model, part, key);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(OUT + 'mine-track.json', JSON.stringify({ version: 1, texels: MINE_TRACK_TEXELS, pieces, textures: textures.map(({ name, ...t }) => t) }));
writeFileSync(OUT + 'mine-track.bin', Buffer.concat(runs));
for (const [k, p] of Object.entries(pieces)) console.log(`${k}: ${p.vertices} vertices, ${p.indices / 3} triangles, box ${p.box}`);
console.log(`${textures.length} textures; bin ${offset} bytes -> ${OUT}`);
