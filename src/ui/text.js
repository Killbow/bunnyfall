import { FNT_GLYPH_COUNT, FNT_GLYPH_DIM, FNT_ASCII_START, FNT_GLYPH_SPACING } from '../formats/fntFile.js';
import { packFontUrl, packBytes } from './uiPack.js';
import { getBool } from '../platform/settings.js';
import { getLocalizedFont } from './textManager.js';
import { createGlyphFace, FACE_POINT_SIZE } from './glyphFace.js';

export const SDF_POINT_SIZE = FACE_POINT_SIZE;
export const SDF_GLYPH_SPACING = 0;
export const SDF_SHADOW_SCALE = 0.4;
const SDF_RASTER = 90;
const SDF_PAGE = 2048;
export const SDF_CODES = Object.freeze([...Array.from({ length: 95 }, (_, i) => 32 + i), ...Array.from({ length: 96 }, (_, i) => 160 + i)]);

export const sdfOf = (fnt) => (fnt?.fontName ? getLocalizedFont(fnt.fontName) : null) ?? fnt?.sdf ?? null;
const sdfRatio = (fnt) => fnt.fixedHeight / SDF_POINT_SIZE;
function sdfGlyph(sdf, code) {
  if (sdf.glyphs.has(code) || sdf.add?.(code)) return sdf.glyphs.get(code);
  if (!sdf.glyphs.has(FNT_ERROR_CODE)) sdf.add?.(FNT_ERROR_CODE);
  return sdf.glyphs.get(FNT_ERROR_CODE) ?? null;
}
export const sdfGlyphWidth = (fnt, code) => (sdfGlyph(sdfOf(fnt), code)?.advance ?? 0) * sdfRatio(fnt) + SDF_GLYPH_SPACING;

async function loadSdfFace(renderer, fnt, name, url) {
  try {
    const family = `dfu-sdf-${name}`;
    const face = new globalThis.FontFace(family, await packBytes(url));
    await face.load();
    globalThis.document?.fonts?.add?.(face);
    const sdf = createGlyphFace(`"${family}"`, { raster: SDF_RASTER, page: SDF_PAGE, name: `${name}#sdf` });
    for (const code of SDF_CODES) sdf.add(code);
    sdf.flush(renderer);
    fnt.sdf = sdf;
  } catch (e) { console.warn(`[ui pack] the ${name} face did not load - the classic glyphs stand:`, e?.message ?? e); }
}

export const ATLAS_COLS = 16;
export const ATLAS_ROWS = FNT_GLYPH_COUNT / ATLAS_COLS;

export function buildFontAtlas(fnt) {
  const w = ATLAS_COLS * FNT_GLYPH_DIM, h = ATLAS_ROWS * FNT_GLYPH_DIM;
  const colors = new Uint32Array(w * h);
  const u8 = new Uint8Array(colors.buffer);
  for (let gi = 0; gi < FNT_GLYPH_COUNT; gi++) {
    const px = fnt.getGlyphPixels(gi, 255);
    const cx = (gi % ATLAS_COLS) * FNT_GLYPH_DIM, cy = Math.floor(gi / ATLAS_COLS) * FNT_GLYPH_DIM;
    for (let y = 0; y < FNT_GLYPH_DIM; y++) {
      for (let x = 0; x < FNT_GLYPH_DIM; x++) {
        if (!px[y * FNT_GLYPH_DIM + x]) continue;
        const o = ((cy + y) * w + cx + x) * 4;
        u8[o] = u8[o + 1] = u8[o + 2] = u8[o + 3] = 255;
      }
    }
  }
  return { width: w, height: h, colors };
}

export function glyphSrc(glyphIndex) {
  const cx = glyphIndex % ATLAS_COLS, cy = Math.floor(glyphIndex / ATLAS_COLS);
  return {
    u0: (cx * FNT_GLYPH_DIM) / (ATLAS_COLS * FNT_GLYPH_DIM),
    v0: (cy * FNT_GLYPH_DIM) / (ATLAS_ROWS * FNT_GLYPH_DIM),
    u1: ((cx + 1) * FNT_GLYPH_DIM) / (ATLAS_COLS * FNT_GLYPH_DIM),
    v1: ((cy + 1) * FNT_GLYPH_DIM) / (ATLAS_ROWS * FNT_GLYPH_DIM),
  };
}

export const spaceGlyphWidth = (fnt) => fnt.fixedWidth - 1;

export const FNT_SPACE_CODE = 32;
export const FNT_ERROR_CODE = 63;

export const asciiFold = (code) => (code > 127 ? FNT_ERROR_CODE : code);

export const hasGlyph = (code) =>
  code === FNT_SPACE_CODE || (code >= FNT_ASCII_START && code < FNT_ASCII_START + FNT_GLYPH_COUNT);

export function measureText(fnt, text) {
  let w = 0;
  if (sdfOf(fnt)) {
    for (const ch of text) w += sdfGlyphWidth(fnt, ch.codePointAt(0));
    return w;
  }
  for (const ch of text) {
    let code = asciiFold(ch.charCodeAt(0));
    // A code the font lacks measures as a question mark but draws as a space, as in DFU.
    if (!hasGlyph(code)) code = FNT_ERROR_CODE;
    w += (code === FNT_SPACE_CODE ? spaceGlyphWidth(fnt) : fnt.glyphWidth(code - FNT_ASCII_START)) + FNT_GLYPH_SPACING;
  }
  return w;
}

export function makeFont(renderer, fnt, name) {
  fnt.fontName ??= name;
  const font = { fnt, tex: renderer.uploadTexture('fnt', name, buildFontAtlas(fnt)) };
  const url = packFontUrl(name);
  if (url && typeof globalThis.FontFace === 'function' && getBool('GUI', 'SDFFontRendering')) loadSdfFace(renderer, fnt, name, url);
  return font;
}

export function drawText(renderer, font, text, x, y, scale = 1, color = [1, 1, 1, 1]) {
  let cx = x;
  const { fnt } = font;
  const sdf = sdfOf(fnt);
  if (sdf) {
    const r = sdfRatio(fnt) * scale;
    const baseline = y + (fnt.fixedHeight - 2) * scale;
    const glyphs = [];
    for (const ch of text) glyphs.push(sdfGlyph(sdf, ch.codePointAt(0)));
    // A page that grew goes up before any glyph draws from it.
    sdf.flush?.(renderer);
    for (const g of glyphs) {
      if (!g) continue;
      if (g.code !== FNT_SPACE_CODE && g.w > 0 && g.h > 0) {
        renderer.drawScreenQuad(sdf.texOf?.(g) ?? sdf.tex, { x: cx + g.offX * r, y: baseline - g.offY * r, w: g.w * r, h: g.h * r }, g.src, color);
      }
      cx += (g.advance * sdfRatio(fnt) + SDF_GLYPH_SPACING) * scale;
    }
    return cx - x;
  }
  // Stub renderers have only drawScreenQuad, so the per-glyph path below is live code.
  const run = typeof renderer?.drawScreenQuadRun === 'function' ? [] : null;
  for (const ch of text) {
    let code = asciiFold(ch.charCodeAt(0));
    if (!hasGlyph(code)) code = FNT_SPACE_CODE;
    if (code === FNT_SPACE_CODE) {
      // A drawn space adds no glyph spacing, while measureText adds it for every glyph, as in DFU.
      cx += spaceGlyphWidth(fnt) * scale;
      continue;
    }
    const gi = code - FNT_ASCII_START;
    const gw = fnt.glyphWidth(gi);
    if (gw > 0) {
      const src = glyphSrc(gi);
      const cellU = src.u1 - src.u0;
      const dst = { x: cx, y, w: gw * scale, h: fnt.fixedHeight * scale };
      const uv = { u0: src.u0, v0: src.v0, u1: src.u0 + cellU * (gw / FNT_GLYPH_DIM), v1: src.v0 + (src.v1 - src.v0) * (fnt.fixedHeight / FNT_GLYPH_DIM) };
      if (run) run.push({ dst, src: uv });
      else renderer.drawScreenQuad(font.tex, dst, uv, color);
    }
    cx += (gw + FNT_GLYPH_SPACING) * scale;
  }
  if (run && run.length) renderer.drawScreenQuadRun(font.tex, run, color);
  return cx - x;
}
