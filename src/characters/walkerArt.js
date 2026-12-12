// @ts-check
// Redrawn walking townsfolk: replacement frames for the classic walker archives (PERSON_TEXTURES in mobilePerson.js).
// Each archive has one sheet, public/art/bunnyfall-walkers/<archive>.png, holding every frame of records 0-4 (walk:
// front, front three-quarter, side, back three-quarter, back; 4 frames each) and record 5 (idle, 2 frames);
// walkerSheets.json gives each frame's rectangle. Both are made by tools/walkerSprites.mjs from a repainted pose sheet.
// The guard (GUARD_TEXTURE) keeps its classic art.
// Not lazy: a walker frame is drawn the moment it is asked for, so the art must arrive when its archive loads.
import { addVendorTextures, decodePng } from '../render/textureReplacement.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { PERSON_TEXTURES } from './mobilePerson.js';
import SHEETS from './walkerSheets.json' with { type: 'json' };

export const WALKER_ART_ARCHIVES = Object.freeze(Object.values(PERSON_TEXTURES).flatMap((t) => [...t.male, ...t.female]));
export const WALKER_FRAMES = Object.freeze([4, 4, 4, 4, 4, 2]);

export const walkerSheetUrl = (/** @type {number} */ archive, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') =>
  new URL(`art/bunnyfall-walkers/${archive}.png`, root).href;

/** @returns {{ archive: number, record: number, frame: number, rect: number[] }[]} */
export function walkerArtEntries() {
  const out = [];
  for (const archive of WALKER_ART_ARCHIVES) {
    const rects = /** @type {Record<string, number[]> | undefined} */ (/** @type {any} */ (SHEETS)[archive]);
    if (!rects) continue;
    WALKER_FRAMES.forEach((frames, record) => {
      for (let frame = 0; frame < frames; frame++) {
        const rect = rects[`${record}-${frame}`];
        if (rect) out.push({ archive, record, frame, rect });
      }
    });
  }
  return out;
}

/** @param {{ width: number, height: number, data: Uint8Array }} sheet @param {number[]} rect */
export function cropFrame(sheet, [x, y, w, h]) {
  const data = new Uint8Array(w * h * 4);
  for (let row = 0; row < h; row++) data.set(sheet.data.subarray(((y + row) * sheet.width + x) * 4, ((y + row) * sheet.width + x + w) * 4), row * w * 4);
  return { width: w, height: h, data };
}

let _installed = false;
/** @returns {number} */
export function installWalkerArt({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  const load = fetchBytes ?? (async (/** @type {number} */ archive) => {
    const r = await fetch(walkerSheetUrl(archive));
    if (!r.ok) throw new Error(`walker sheet ${archive}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  // One download and one decode per sheet, shared by its 22 frames; a failed one is asked again next time.
  /** @type {Map<number, Promise<{ width: number, height: number, data: Uint8Array }>>} */
  const sheets = new Map();
  const sheetOf = (/** @type {number} */ archive) => {
    let p = sheets.get(archive);
    if (!p) {
      p = load(archive).then(decodePng);
      p.catch(() => sheets.delete(archive));
      sheets.set(archive, p);
    }
    return p;
  };
  return addVendorTextures(walkerArtEntries().map((e) => ({
    archive: e.archive, record: e.record, frame: e.frame, fileName: `${e.archive}_${e.record}-${e.frame}`,
    build: async () => cropFrame(await sheetOf(e.archive), e.rect),
  })));
}
