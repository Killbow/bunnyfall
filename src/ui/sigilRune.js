// @ts-check
// A leaf with no imports, so the stylesheet module can import it for CSS alone.
export const SIGIL_RUNE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'
  + '<path fill="currentColor" fill-rule="evenodd" d="M6 1H10V2H12V3H13V5H14V11H13V13H12V14H10V15H6V14H4V13H3V11H2V5H3V3H4V2H6Z'
  + 'M6 3V4H5V5H4V11H5V12H6V13H10V12H11V11H12V5H11V4H10V3Z"/>'
  + '<rect fill="currentColor" x="7" y="4" width="2" height="8"/><rect fill="currentColor" x="4" y="7" width="8" height="2"/>'
  + '<rect fill="currentColor" x="6" y="6" width="4" height="4"/></svg>';
// The outline is drawn into the picture because a masked glyph's drop shadow is clipped by its own mask.
export const SIGIL_RUNE_TILE_SVG = SIGIL_RUNE_SVG
  .replace('viewBox="0 0 16 16"', 'viewBox="-1 -1 18 18"')
  .replace('<path fill="currentColor"', '<g fill="#72f0d8" stroke="#050608" stroke-width="2" paint-order="stroke"><path')
  .replaceAll('<rect fill="currentColor"', '<rect')
  .replace('</svg>', '</g></svg>');
export const SIGIL_RUNE_TILE_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(SIGIL_RUNE_TILE_SVG)}")`;
const _setRunes = new Map();
export function sigilRuneTileUrl(colour) {
  const c = String(colour ?? '').toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(c)) return SIGIL_RUNE_TILE_URL;
  let u = _setRunes.get(c);
  if (!u) { u = `url("data:image/svg+xml;utf8,${encodeURIComponent(SIGIL_RUNE_TILE_SVG.replace('#72f0d8', c))}")`; _setRunes.set(c, u); }
  return u;
}
export const sigilRuneTileSrc = (colour) => sigilRuneTileUrl(colour).slice(5, -2);
