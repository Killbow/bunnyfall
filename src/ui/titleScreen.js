import { DFPalette } from '../formats/dfPalette.js';
import { loadImg, drawImg, nativeMetrics } from './nativePanel.js';

export const TITLE_IMG = 'TITL00I0.IMG';

export const LOGO_URL = 'logo.png';

export const LOGO_MAX_WIDTH = 0.86;

export async function loadLogo(url = LOGO_URL, doc = globalThis.document) {
  if (!doc) return null;
  try {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const cv = doc.createElement('canvas');
    cv.width = bitmap.width;
    cv.height = bitmap.height;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0);
    const { data } = g.getImageData(0, 0, cv.width, cv.height);
    return { width: cv.width, height: cv.height, colors: new Uint8Array(data) };
  } catch {
    return null;
  }
}

export async function loadTitleArt({ renderer, fetchBytes, uploadLogo, doc } = {}) {
  const pixels = await loadLogo(LOGO_URL, doc ?? globalThis.document);
  if (pixels && uploadLogo) {
    return { kind: 'logo', tex: uploadLogo(pixels), width: pixels.width, height: pixels.height };
  }
  if (!renderer || !fetchBytes) return null;
  try {
    // Its own palette: reading a palettized IMG writes into the palette it is given, so a shared one repaints.
    const art = await loadImg({ renderer, fetchBytes, palette: new DFPalette() }, TITLE_IMG);
    return art ? { kind: 'native', art } : null;
  } catch (e) {
    console.warn('[title] TITL00I0.IMG unavailable - no title screen:', e?.message ?? e);
    return null;
  }
}

export function logoRect(canvasW, canvasH, logoW, logoH, maxWidth = LOGO_MAX_WIDTH) {
  if (!logoW || !logoH) return null;
  const fit = Math.min((canvasW * maxWidth) / logoW, (canvasH * maxWidth) / logoH);
  const w = Math.round(logoW * fit), h = Math.round(logoH * fit);
  return { x: Math.round((canvasW - w) / 2), y: Math.round((canvasH - h) / 2), w, h };
}

export class TitleScreen {
  constructor(art = null) {
    this.art = art;
    this.done = false;
  }

  get drawable() { return !!this.art; }

  draw(renderer, canvas) {
    // Opaque black first: the renderer clears to the pale sky, which would frame the art in blue.
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height }, undefined, [0, 0, 0, 1]);
    if (!this.art) return null;

    if (this.art.kind === 'native') {
      const m = nativeMetrics(canvas);
      drawImg(renderer, this.art.art, m, 0, 0);
      return m;
    }

    const rect = logoRect(canvas.width, canvas.height, this.art.width, this.art.height);
    // Alpha-blended, not the cutout: the logo's soft edges and shadow would jag under the a<0.5 threshold.
    renderer.drawScreenQuad(this.art.tex, rect, undefined, undefined, { blend: true });
    return rect;
  }
}
