// Packs the Forts of Daggerfall people's sprites (vanilla resolution, the mod's default) into one sheet per kind.
// The mod's sprite pack (945 MB, 25.7k PNGs) is not in git; point this at its unpacked Textures folder:
//
//   node tools/fortSoldierSprites.mjs <...>/fortsofdaggerfallsprites/Textures
//
// For every kind in src/mods/forts/people/fortKinds.js it reads <src>_<record>-<frame>.png (records 0-24) and the corpse
// <corpse>_0-0.png, lays the frames side by side in rows, and writes an indexed (palette) PNG to
// public/art/forts-of-daggerfall/<id>.png, plus index.json: { id: { w, h, f: [[record, frame, x, y, w, h], ...] } }
// with the corpse as record 30. The vanilla frames use Daggerfall's palette, so most sheets keep every colour; a sheet
// with more than 255 colours keeps the 255 most used and maps the rest to the nearest.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { FORT_KINDS, FORT_CORPSE_RECORD } from '../src/mods/forts/people/fortKinds.js';

const SRC = process.argv[2];
if (!SRC || !existsSync(SRC)) { console.error('usage: node tools/fortSoldierSprites.mjs <fortsofdaggerfallsprites/Textures>'); process.exit(2); }
const OUT = new URL('../public/art/forts-of-daggerfall/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const ROW_WIDTH = 1024;

function read(file) { return PNG.sync.read(readFileSync(file)); }

function framesOf(kind) {
  const out = [];
  for (let r = 0; r < 25; r++) {
    for (let f = 0; f < 16; f++) {
      const file = join(SRC, `${kind.src}_${r}-${f}.png`);
      if (!existsSync(file)) break;
      out.push({ r, f, img: read(file) });
    }
  }
  const corpse = join(SRC, `${kind.corpse}_0-0.png`);
  if (existsSync(corpse)) out.push({ r: FORT_CORPSE_RECORD, f: 0, img: read(corpse) });
  return out;
}

function pack(frames) {
  let x = 0, y = 0, rowH = 0, w = 0;
  for (const fr of frames) {
    if (x + fr.img.width > ROW_WIDTH) { y += rowH; x = 0; rowH = 0; }
    fr.x = x; fr.y = y; x += fr.img.width; rowH = Math.max(rowH, fr.img.height); w = Math.max(w, x);
  }
  return { w, h: y + rowH };
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** An 8-bit indexed PNG: index 0 transparent. */
function indexedPng(w, h, rgba) {
  const counts = new Map();
  for (let i = 0; i < w * h; i++) {
    if (rgba[i * 4 + 3] < 128) continue;
    const key = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const colours = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 255).map(([k]) => k);
  const index = new Map(colours.map((k, i) => [k, i + 1]));
  const nearest = (k) => {
    let best = 1, bd = Infinity;
    const r = k >> 16, g = (k >> 8) & 255, b = k & 255;
    colours.forEach((c, i) => { const d = (r - (c >> 16)) ** 2 + (g - ((c >> 8) & 255)) ** 2 + (b - (c & 255)) ** 2; if (d < bd) { bd = d; best = i + 1; } });
    index.set(k, best);
    return best;
  };
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (rgba[i * 4 + 3] < 128) continue;
      const key = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
      raw[y * (w + 1) + 1 + x] = index.get(key) ?? nearest(key);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  const plte = Buffer.alloc(3 * (colours.length + 1));
  colours.forEach((c, i) => { plte[3 * (i + 1)] = c >> 16; plte[3 * (i + 1) + 1] = (c >> 8) & 255; plte[3 * (i + 1) + 2] = c & 255; });
  const trns = Buffer.from([0]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const index = {};
let bytes = 0;
const seen = new Set();
for (const kind of FORT_KINDS) {
  if (seen.has(kind.id)) continue;
  seen.add(kind.id);
  const frames = framesOf(kind);
  if (!frames.length) { console.warn(`no frames for ${kind.id} (${kind.name}, archive ${kind.src})`); continue; }
  const { w, h } = pack(frames);
  const rgba = new Uint8Array(w * h * 4);
  for (const fr of frames) {
    for (let y = 0; y < fr.img.height; y++) {
      rgba.set(fr.img.data.subarray(y * fr.img.width * 4, (y + 1) * fr.img.width * 4), ((fr.y + y) * w + fr.x) * 4);
    }
  }
  const png = indexedPng(w, h, rgba);
  writeFileSync(new URL(`${kind.id}.png`, OUT), png);
  bytes += png.length;
  index[kind.id] = { w, h, f: frames.map((fr) => [fr.r, fr.f, fr.x, fr.y, fr.img.width, fr.img.height]) };
}
writeFileSync(new URL('index.json', OUT), JSON.stringify(index));
console.log(`${Object.keys(index).length} sheets, ${Math.round(bytes / 1024)} KB`);
