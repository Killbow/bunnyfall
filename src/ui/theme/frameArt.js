// The art a theme's frame is cut from: the stone-and-brass window border as an SVG, the grain and the marble. A leaf:
// no imports, so the themes (themes.js) and the frame sheet (ui/enhancedFrame.js) can both read it.

// The literal tones of the Enhanced Plus frame. For a canvas or an SVG, which cannot read a CSS variable; a
// stylesheet reads the tokens instead (FRAME_TONES in ui/enhancedFrame.js).
export const FRAME_HEX = Object.freeze({
  outline: '#050608',
  stoneHi: '#c2b79a', stoneLit: '#9a9079', stoneMid: '#7a7260', stoneLo: '#5a5446',
  stoneDim: '#3a352a', stoneDark: '#25221b',
  brassHi: '#f3cf86', brass: '#c08a3e', brassLo: '#7a5424', brassDark: '#3d2a12',
  ground: 'rgba(12,14,18,0.93)', groundPanel: 'rgba(15,17,22,0.92)',
  groundButton: '#1c1f26', groundButtonHi: '#262a33', groundChip: 'rgba(12,14,18,0.84)',
  gold: 'rgb(243,239,44)', groove: 'rgba(163,152,128,0.26)',
});
const T = FRAME_HEX;

export const BAND = 12;
export const EDGE = 8;
export const OUTSET = EDGE - 2;
export function frameSvg(t = T) {
  const N = BAND * 2 + 1;
  const lit = [t.outline, t.stoneHi, t.stoneLit, t.stoneMid, t.stoneLo, t.outline, '#16140f', '#0c0d10'];
  const shade = [t.outline, t.stoneDark, t.stoneDim, '#443e31', '#4f4838', t.outline, t.stoneLo, '#1c1a15'];
  const F = 11;
  const rects = [];
  const px = (x, y, c) => { if (c) rects.push(`<rect x='${x}' y='${y}' width='1' height='1' fill='${c}'/>`); };
  const fitting = (i, j) => {
    if (i >= F || j >= F) return null;
    if (i + j > F + 4) return null;
    if (i === 0 || j === 0 || i === F - 1 || j === F - 1 || i + j === F + 4) return t.outline;
    const r = 4;
    if (i >= r && i <= r + 2 && j >= r && j <= r + 2) {
      if (i === r + 1 && j === r + 1) return t.brassHi;
      return (i === r || j === r) ? t.brassDark : t.brassLo;
    }
    if (i === 1 || j === 1) return t.brassHi;
    if (i === F - 2 || j === F - 2 || i + j === F + 3) return t.brassLo;
    return t.brass;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const inL = x < BAND, inR = x > BAND, inT = y < BAND, inB = y > BAND;
      const dt = y, db = N - 1 - y, dl = x, dr = N - 1 - x;
      if ((inL || inR) && (inT || inB)) {
        const i = inT ? dt : db, j = inL ? dl : dr;
        const f = fitting(i, j);
        if (f) { px(x, y, f); continue; }
        if (i < EDGE && j < EDGE) px(x, y, i <= j ? (inT ? lit[i] : shade[i]) : (inL ? lit[j] : shade[j]));
        else if (i < EDGE) px(x, y, inT ? lit[i] : shade[i]);
        else if (j < EDGE) px(x, y, inL ? lit[j] : shade[j]);
      } else if (inT) { if (dt < EDGE) px(x, y, lit[dt]); }
      else if (inB) { if (db < EDGE) px(x, y, shade[db]); }
      else if (inL) { if (dl < EDGE) px(x, y, lit[dl]); }
      else if (inR) { if (dr < EDGE) px(x, y, shade[dr]); }
    }
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${N}' height='${N}' shape-rendering='crispEdges'>${rects.join('')}</svg>`;
}

// A window's border-image value for a set of tones.
export const frameImage = (t = T) => `url("data:image/svg+xml,${encodeURIComponent(frameSvg(t))}") ${BAND} / ${BAND}px / ${OUTSET}px stretch`;

export const GRAIN = 'repeating-conic-gradient(rgba(255,255,255,0.022) 0 25%, transparent 0 50%) 0 0 / 4px 4px';

export const MARBLE = (tone, a) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='m' x='0%' y='0%' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.022 0.05' numOctaves='5' seed='7' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 0 ${tone} 0 0 0 ${a} 0'/></filter><rect width='220' height='220' filter='url(%23m)'/></svg>`,
).replace(/%2523/g, '%23')}") 0 0 / 220px 220px`;
export const GRIT = (a) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><filter id='g' x='0%' y='0%' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='3' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${a} 0'/></filter><rect width='96' height='96' filter='url(%23g)'/></svg>`,
).replace(/%2523/g, '%23')}")`;
