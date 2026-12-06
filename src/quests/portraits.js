// @ts-check
// BUNNYFALL: faces in a quest file's conversations. A handcrafted character names its picture in the cast
// (`portrait: true` reads public/art/quests/<slug>/<symbol>.png, a string names the file); anyone else shows the face
// Daggerfall gives the NPC the player clicked (its talk portrait, read through ui/nativeTalk.js).

import { setNpcPortrait, npcPortraitPixels, npcPortraitKey } from '../ui/nativeTalk.js';

/** @param {string} symbol */
const bare = (symbol) => String(symbol).replace(/^_+|_+$/g, '');

/**
 * The served path of a handcrafted character's picture, or null.
 * @param {{ slug: string, cast?: Record<string, any> }} file
 * @param {string} symbol
 */
export function handcraftedPortrait(file, symbol) {
  const p = file?.cast?.[symbol]?.portrait;
  if (!p) return null;
  return `art/quests/${file.slug}/${typeof p === 'string' ? p : `${bare(symbol)}.png`}`;
}

/** @param {Uint8ClampedArray} rgba @param {number} w @param {number} h */
function pixelsToUrl(rgba, w, h) {
  const doc = globalThis.document;
  if (!doc) return null;
  const c = doc.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  g.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
  return c.toDataURL();
}

/**
 * A townsperson's Daggerfall face as an image address, once the talk portrait has loaded (or null after a wait).
 * @param {{ archive: string, record: number }|null} face
 * @returns {Promise<string|null>}
 */
export function townsfolkPortrait(face, waitMs = 2000) {
  if (!face) return Promise.resolve(null);
  setNpcPortrait(face.archive, face.record);
  const key = npcPortraitKey();
  const start = Date.now();
  return new Promise((resolve) => {
    const look = () => {
      if (npcPortraitKey() !== key) { resolve(null); return; }
      const px = npcPortraitPixels();
      if (px) { resolve(pixelsToUrl(px.rgba, px.w, px.h)); return; }
      if (Date.now() - start > waitMs) { resolve(null); return; }
      setTimeout(look, 50);
    };
    look();
  });
}
