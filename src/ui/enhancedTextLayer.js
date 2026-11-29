// @ts-check
import { PIXEL_FONT_CSS, PIXELIFY_FIVE_FACE } from './pixelifyFive.js';
import { injectEnhancedFonts } from './enhancedStyle.js';

const STYLE_ID = 'dagger-enhanced-textlayer-style';
export const TEXT_LAYER_CSS = `${PIXELIFY_FIVE_FACE}
.etl-layer { position: fixed; inset: 0; pointer-events: none; z-index: 6; ${PIXEL_FONT_CSS} }
.etl-line { position: absolute; left: 0; top: 0; white-space: pre; line-height: 1; }`;

export const TEXT_LAYER_FIT = 0.9;

/** @type {Map<string, { root: any, nodes: any[], doc: any }>} */
const layers = new Map();

const css = (c) => `rgba(${Math.round((c?.[0] ?? 1) * 255)}, ${Math.round((c?.[1] ?? 1) * 255)}, ${Math.round((c?.[2] ?? 1) * 255)}, ${c?.[3] ?? 1})`;

export function drawEnhancedTextLayer(id, items, canvas, doc = (typeof document === 'undefined' ? null : document)) {
  if (!doc) return null;
  let layer = layers.get(id);
  if (layer && layer.doc !== doc) { layer.root.remove?.(); layer = null; }
  if (!layer) {
    if (!doc.getElementById(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = TEXT_LAYER_CSS;
      doc.head.append(style);
    }
    injectEnhancedFonts(doc);
    const root = doc.createElement('div');
    root.className = 'etl-layer';
    root.id = id;
    root.setAttribute('aria-hidden', 'true');
    doc.body.append(root);
    layer = { root, nodes: [], doc };
    layers.set(id, layer);
  }
  const dpr = canvas?.clientWidth > 0 ? canvas.width / canvas.clientWidth : 1;
  layer.root.style.display = '';
  items.forEach((it, i) => {
    let n = layer.nodes[i];
    if (!n) { n = doc.createElement('div'); n.className = 'etl-line'; layer.root.append(n); layer.nodes[i] = n; }
    if (n.textContent !== it.text) n.textContent = it.text;
    const sx = (it.shadowPos?.[0] ?? 0) / dpr, sy = (it.shadowPos?.[1] ?? 0) / dpr;
    n.style.cssText = `transform: translate(${(it.x / dpr).toFixed(1)}px, ${(it.y / dpr).toFixed(1)}px);`
      + `font-size: ${((it.cell * TEXT_LAYER_FIT) / dpr).toFixed(1)}px; color: ${css(it.color)};`
      + (sx || sy ? `text-shadow: ${sx.toFixed(1)}px ${sy.toFixed(1)}px 0 ${css(it.shadow)};` : '');
  });
  for (let i = items.length; i < layer.nodes.length; i++) layer.nodes[i].style.display = 'none';
  return layer.root;
}

export function hideEnhancedTextLayer(id) {
  const layer = layers.get(id);
  if (layer && layer.root.style.display !== 'none') layer.root.style.display = 'none';
}
