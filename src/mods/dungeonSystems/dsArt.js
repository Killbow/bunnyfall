// @ts-check
// Dungeon Systems' pictures, in one pseudo-archive (registered in world/eliteGates/pseudoArchives.js). The mod borrows
// vanilla textures and tints materials at run time; Bunnyfall paints its own surfaces here (stone, oak, iron, rust,
// mosaic, glass, the indicator lamps) and loads the mod's banner and flag PNGs (vendor/dungeonsystems/Textures).
// Plaque lettering is drawn on a canvas. Records are handed out by name on first use and uploaded once per renderer.

import { PAINTERS, paint, noise, hash } from './dsMesh.js';
import { toColor32Order } from '../../formats/color32Order.js';

export const DS_ARCHIVE = 112420;

const IN_BROWSER = typeof window !== 'undefined';
// @ts-ignore - import.meta.glob is Vite's, rewritten at build time
const PNG_URLS = IN_BROWSER ? import.meta.glob('../../../vendor/dungeonsystems/Textures/*.png', { eager: true, query: '?url', import: 'default' }) : {};
export const bannerUrl = (name) => PNG_URLS[`../../../vendor/dungeonsystems/Textures/${name}.png`] ?? null;
/** Every banner and flag the mod ships (without _hd). */
export const BANNERS = Object.freeze(Object.keys(PNG_URLS).map((k) => k.replace(/^.*\//, '').replace(/\.png$/, '')).filter((n) => !n.endsWith('_hd')).sort());

const clamp = (v) => Math.max(0, Math.min(1, v));
const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const flat = (c) => () => c;

/** Surfaces the demo and the forts build with (the mod's Med_C1_Main, Med_C1_Alt, Med_Wood1, Mosaic1, stone_floor_1, Metal1, Rust1). */
export const SURFACES = {
  stone: (u, v) => {
    // Coursed blocks half a metre high, a metre long, offset each course.
    const row = Math.floor(v * 2), x = u + (row % 2) * 0.5, joint = Math.min((x % 1 + 1) % 1, (v * 2) % 1) < 0.035;
    const n = 0.82 + 0.18 * noise(u * 9, v * 9) + 0.08 * (hash(Math.floor(x), row) - 0.5);
    return joint ? [0.2, 0.19, 0.18] : tone([0.5, 0.47, 0.43], n);
  },
  stoneAlt: (u, v) => tone([0.42, 0.42, 0.44], 0.78 + 0.25 * noise(u * 7, v * 7) + 0.1 * noise(u * 30, v * 30)),
  floor: (u, v) => {
    const joint = Math.min(u % 1, v % 1) < 0.03;
    return joint ? [0.16, 0.15, 0.14] : tone([0.4, 0.37, 0.33], 0.8 + 0.2 * noise(u * 6, v * 6) + 0.1 * (hash(Math.floor(u), Math.floor(v)) - 0.5));
  },
  mosaic: (u, v) => {
    const cx = Math.floor(u * 8), cy = Math.floor(v * 8), grout = Math.min((u * 8) % 1, (v * 8) % 1) < 0.1;
    if (grout) return [0.25, 0.23, 0.2];
    const ring = Math.abs(Math.hypot(u % 1 - 0.5, v % 1 - 0.5) - 0.3) < 0.07;
    const base = ring ? [0.62, 0.48, 0.16] : (cx + cy) % 2 ? [0.18, 0.26, 0.46] : [0.66, 0.62, 0.55];
    return tone(base, 0.85 + 0.2 * hash(cx, cy));
  },
  metal: (u, v) => tone([0.4, 0.42, 0.45], 0.8 + 0.15 * noise(u * 20, v * 3) + 0.08 * noise(u * 40, v * 40)),
  rust: (u, v) => {
    const n = noise(u * 10, v * 10), pit = hash(Math.floor(u * 48), Math.floor(v * 48)) > 0.95;
    return pit ? [0.18, 0.08, 0.04] : [0.42 + 0.2 * n, 0.2 + 0.1 * n, 0.08 + 0.04 * n];
  },
  oak: PAINTERS.wood,
  glass: (u, v) => {
    const streak = 0.5 + 0.5 * Math.sin((u * 1.4 + v * 0.8) * 9 + noise(u * 3, v * 3) * 2);
    return [0.55 + 0.15 * streak, 0.68 + 0.12 * streak, 0.74 + 0.1 * streak];
  },
  ash: (u, v) => {
    const n = noise(u * 12, v * 12), bar = (u * 6) % 1 < 0.25;
    return bar ? [0.12, 0.08, 0.06] : [0.9 + 0.1 * n, 0.32 + 0.25 * n, 0.08];
  },
  ashCold: (u) => ((u * 6) % 1 < 0.25 ? [0.1, 0.1, 0.1] : [0.34, 0.33, 0.32]),
  water: (u, v) => { const w = 0.5 + 0.5 * Math.sin(u * 14 + Math.sin(v * 9) * 2); return [0.2 + 0.1 * w, 0.4 + 0.12 * w, 0.85]; },
  portal: (u, v) => { const w = 0.5 + 0.5 * Math.sin(v * 12 + Math.sin(u * 8) * 2); return [0.1 + 0.15 * w, 0.5 + 0.2 * w, 0.95]; },
  red: flat([0.86, 0.14, 0.1]), green: flat([0.2, 0.8, 0.25]), blue: flat([0.2, 0.38, 0.95]), yellow: flat([0.98, 0.78, 0.2]),
  lampAmber: flat([1, 0.65, 0.12]), lampGreen: flat([0.3, 1, 0.5]), lampRed: flat([1, 0.12, 0.1]), black: flat([0.05, 0.05, 0.05]),
};
/** Surfaces that glow (their emission is the picture itself). */
const GLOWS = new Set(['ash', 'water', 'portal', 'red', 'green', 'blue', 'yellow', 'lampAmber', 'lampGreen', 'lampRed']);

function painted(key, size = 64) {
  const fn = SURFACES[key];
  if (!fn) return paint(key);   // the props' painters
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = fn(x / size, y / size), o = (y * size + x) * 4;
    rgba[o] = clamp(c[0]) * 255; rgba[o + 1] = clamp(c[1]) * 255; rgba[o + 2] = clamp(c[2]) * 255; rgba[o + 3] = 255;
  }
  return { key, size, rgba };
}

/** A wooden board with gold capitals (the mod's TextMesh plaque lettering). Browser only. */
function lettering(title) {
  const w = 512, h = 128;
  const canvas = new OffscreenCanvas(w, h), g = canvas.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = PAINTERS.wood(x / 128, y / 512), o = (y * w + x) * 4;
    img.data[o] = c[0] * 200; img.data[o + 1] = c[1] * 200; img.data[o + 2] = c[2] * 200; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = '#ffe09c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 58;
  do { g.font = `bold ${size}px Georgia, serif`; size -= 2; } while (size > 16 && g.measureText(title).width > w - 30);
  g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowOffsetX = 2; g.shadowOffsetY = 2;
  g.fillText(title, w / 2, h / 2 + 2);
  const data = g.getImageData(0, 0, w, h);
  return toColor32Order({ width: w, height: h, data: new Uint8Array(data.data.buffer) });
}

async function decode(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const bmp = await createImageBitmap(await r.blob());
  const canvas = new OffscreenCanvas(bmp.width, bmp.height), g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, bmp.width, bmp.height);
  return toColor32Order({ width: bmp.width, height: bmp.height, data: new Uint8Array(d.data.buffer) });
}

/**
 * The archive for one renderer: record(name) gives a stable record number and uploads the picture the first time.
 * Names: a surface or painter key, 'plaque:<TITLE>', 'banner:<file>'.
 * @param {any} renderer @param {{ hd?: boolean }} [opts]
 */
export function createArt(renderer, { hd = false } = {}) {
  const records = new Map();
  const sizes = new Map();   // banner name -> [w, h] once loaded
  const waiting = new Map();
  let next = 0;
  const upload = (record, color32, { cutout = false, glow = false } = {}) => {
    if (!renderer?.uploadTexture) return;
    renderer.uploadTexture(DS_ARCHIVE, record, color32, cutout ? { cutout: true } : undefined);
    if (glow) renderer.uploadEmissionTexture?.(DS_ARCHIVE, record, color32, { white: true });
  };
  function record(name) {
    if (records.has(name)) return records.get(name);
    const r = next++;
    records.set(name, r);
    try {
      if (name.startsWith('plaque:')) {
        const c = IN_BROWSER ? lettering(name.slice(7)) : null;
        if (c) upload(r, { width: c.width, height: c.height, colors: c.data });
      } else if (name.startsWith('banner:')) {
        const file = name.slice(7), url = bannerUrl(hd ? `${file}_hd` : file) ?? bannerUrl(file);
        if (url && IN_BROWSER) {
          const p = decode(url).then((c) => {
            if (!c) return null;
            sizes.set(file, [c.width, c.height]);
            upload(r, { width: c.width, height: c.height, colors: c.data }, { cutout: true });
            return c;
          }).catch(() => null);
          waiting.set(file, p);
        }
      } else {
        const p = painted(name, hd ? 256 : 64);
        upload(r, { width: p.size, height: p.size, colors: new Uint8Array(p.rgba.buffer) }, { glow: GLOWS.has(name) });
      }
    } catch { /* a missing picture draws the renderer's stand-in */ }
    return r;
  }
  return {
    archive: DS_ARCHIVE, record,
    /** Resolves to [width, height] of a banner once its PNG is in (null if it is not shipped). */
    async bannerSize(file) { record(`banner:${file}`); await waiting.get(file); return sizes.get(file) ?? null; },
  };
}
