// @ts-check
// BUNNYFALL CHALK: a chalk mark's picture. The words are set in the game's italic text face on a canvas, a little
// crooked line by line, and grained so the surface shows through the strokes the way chalk does.
import { CHALK_COLOURS } from '../net/chalkLaw.js';

export const CHALK_INK = Object.freeze({ white: [242, 240, 230], red: [226, 104, 90], blue: [112, 170, 236], yellow: [242, 214, 98], green: [146, 212, 124], pink: [242, 162, 204] });
export const CHALK_FONT_PX = 64;
// Canvas pixels to one metre: a small mark's letters are about 16 cm, a big one's about 38 cm.
export const CHALK_PX_PER_M = Object.freeze([400, 170]);
export const CHALK_LINE_PX = 840;
const FACE = "italic 600 64px Alegreya, 'Alegreya', Georgia, serif";

/** A small seeded hash in 0..1. */
export function chalkNoise(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Breaks the words into lines no wider than CHALK_LINE_PX. @param {string} text @param {(s: string) => number} measure */
export function chalkLines(text, measure) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && measure(next) > CHALK_LINE_PX) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Waits (briefly) for the text face, so the first mark is not set in the fallback. */
async function faceReady(/** @type {any} */ doc) {
  try { if (doc?.fonts?.load) await Promise.race([doc.fonts.load(FACE, 'Ag'), new Promise((r) => setTimeout(r, 800))]); } catch { }
}

/**
 * The picture of one mark: top-down RGBA rows and its size in metres.
 * @param {{ text: string, colour: number, size: number, seed: number }} mark @param {any} [doc]
 * @returns {Promise<{ image: { width: number, height: number, data: Uint8Array }, w: number, h: number } | null>}
 */
export async function chalkImage({ text, colour, size, seed }, doc = globalThis.document) {
  if (!doc?.createElement) return null;
  await faceReady(doc);
  const canvas = doc.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.font = FACE;
  const lines = chalkLines(text, (s) => g.measureText(s).width);
  const lineH = Math.round(CHALK_FONT_PX * 1.2), pad = 24;
  const width = Math.min(2048, Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width), 8)) + pad * 2);
  const height = lineH * lines.length + pad * 2;
  canvas.width = width; canvas.height = height;
  g.font = FACE;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineWidth = 2.5;
  g.lineJoin = 'round';
  lines.forEach((l, i) => {
    g.save();
    g.translate(width / 2 + (chalkNoise(i, 7, seed) - 0.5) * 10, pad + lineH * (i + 0.5));
    g.rotate((chalkNoise(i, 3, seed) - 0.5) * 0.06);
    g.fillText(l, 0, 0);
    g.strokeText(l, 0, 0);
    g.restore();
  });
  const px = g.getImageData(0, 0, width, height);
  const ink = CHALK_INK[/** @type {keyof typeof CHALK_INK} */ (CHALK_COLOURS[colour] ?? 'white')] ?? CHALK_INK.white;
  const d = px.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      // Grain: fine speckle with a longer streak along the stroke, so the strokes look dragged.
      const grain = 0.45 + 0.55 * chalkNoise(x, y, seed) * (0.6 + 0.4 * chalkNoise(x >> 3, y, seed + 1));
      d[i] = ink[0]; d[i + 1] = ink[1]; d[i + 2] = ink[2];
      d[i + 3] = Math.round(d[i + 3] * Math.min(1, grain) * 0.92);
    }
  }
  const ppm = CHALK_PX_PER_M[size] ?? CHALK_PX_PER_M[0];
  return { image: { width, height, data: new Uint8Array(d.buffer, d.byteOffset, d.length) }, w: width / ppm, h: height / ppm };
}
