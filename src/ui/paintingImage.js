import { CifRciFile } from '../formats/cifRciFile.js';
import { bitmapToColor32 } from '../formats/color32Order.js';

let _deps = null;
export function setPaintingArtDeps(deps) {
  _deps = (deps?.renderer && deps?.fetchBytes && deps?.palette) ? deps : null;
}
export const paintingArtReady = () => !!_deps;

const _cache = new Map();
const _pending = new Set();
export function _resetPaintingImagesForTests() { _cache.clear(); _pending.clear(); _deps = null; }

const keyOf = (info) => `${info?.filename ?? ''}:${info?.fileIdx ?? 0}`;

export function paintingImage(info) {
  if (!info?.filename) return null;
  const key = keyOf(info);
  if (_cache.has(key)) return _cache.get(key);
  if (!_deps || _pending.has(key)) return null;
  _pending.add(key);
  (async () => {
    try {
      const cif = new CifRciFile();
      const name = info.filename;
      cif.load(await _deps.fetchBytes(name), name, _deps.palette);
      const bmp = cif.getDFBitmap(info.fileIdx, 0);
      _cache.set(key, {
        tex: _deps.renderer.uploadTexture('img', `paint:${key}`, bitmapToColor32(bmp, _deps.palette)),
        w: bmp.width, h: bmp.height,
      });
    } catch (e) {
      console.warn(`[painting] ${info.filename} record ${info.fileIdx} unavailable:`, e?.message ?? e);
      _cache.set(key, null);
    } finally { _pending.delete(key); }
  })();
  return null;
}
