// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA'S TOP (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md, "What
// she is") - a dark-elven woman in priestess robes, composed as a peer's paperdoll is (src/net/remotePlayers.js) and
// cut at the waist: the upper half of what the doll draws, uploaded bottom-up so her host stands it on the spider's
// front (widowModel.js WIDOW_BODY.waist) as a billboard.
import { composePaperDollPixels } from '../../ui/paperDoll.js';
import { PEER_ARCHIVE, peerStubEntity, alphaBounds, cropRgba } from '../../net/remotePlayers.js';

/** Her fixed look (a peer look, read by peerStubEntity). */
export const WIDOW_LOOK = Object.freeze({
  race: 'DarkElf', gender: 'female', faceIndex: 3,
  // her robes dark, to sit with her chitin (DYE_COLORS.Grey: Purple and DarkBrown come up pink and orange on this robe)
  items: Object.freeze([Object.freeze({ templateIndex: 201, group: 'WomensClothing', equipSlot: 17, dye: 1 })]),
});
export const WIDOW_DOLL_RECORD = 'widow_doll';
// her top, waist to crown, in metres (a woman's top half, a little over life)
const TOP_M = 1.1;

/**
 * Composes, crops and uploads her top; null when the doll will not draw.
 * @param {any} deps @param {{ uploadTexture: Function }} renderer @param {Function} [compose]
 * @returns {Promise<{ archive: number, rec: string, w: number, h: number } | null>}
 */
export async function widowDollTexture(deps, renderer, compose = composePaperDollPixels) {
  const px = await compose(deps, peerStubEntity(WIDOW_LOOK), { context: 'town', background: false });
  if (!px?.rgba) return null;
  const all = alphaBounds(px.rgba, px.width, px.height);
  if (!all) return null;
  const r = { x: all.x, y: all.y, w: all.w, h: Math.max(1, Math.floor(all.h / 2)) };
  const crop = cropRgba(px.rgba, px.width, r, { bottomUp: true });
  renderer.uploadTexture(PEER_ARCHIVE, WIDOW_DOLL_RECORD, { width: r.w, height: r.h, colors: new Uint32Array(crop.buffer) });
  return { archive: PEER_ARCHIVE, rec: WIDOW_DOLL_RECORD, w: TOP_M * (r.w / r.h), h: TOP_M };
}
