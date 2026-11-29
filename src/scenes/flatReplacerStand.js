// Replacement pictures take the original billboard's size, so an HD sprite is as tall as the flat it replaces.

import { billboardSize } from '../world/rmbFlats.js';
import { hasTextureReplacement, preloadTextureRecord, decodedTexture } from '../render/textureReplacement.js';
import { LAST_CLASSIC_TEXTURE_ARCHIVE } from '../formats/textureFile.js';
import { flatNameBank } from '../systems/flatReplacer/flatReplacerLaw.js';

export const FLAT_SWAP_ARCHIVE_BASE = 7_000_000;

async function swapPicture(archive, record, getTexture) {
  if (hasTextureReplacement(archive, record, 0)) {
    await preloadTextureRecord(archive, record, 0).catch(() => null);
    const c = decodedTexture(archive, record, 0);
    if (c) return c;
  }
  if (archive > LAST_CLASSIC_TEXTURE_ARCHIVE) return null;
  const t = await getTexture(archive).catch(() => null);
  if (!t || record >= t.recordCount) return null;
  return t.getColor32(t.getDFBitmap(record, 0), 0);
}

export async function standFlatSwap(pn, { getTexture, renderer, stillWanted }) {
  const r = pn.flatSwap;
  if (!r) return null;
  const bornArchive = pn.drawArchive ?? pn.textureArchive;
  const bornRecord = pn.drawRecord ?? pn.textureRecord;
  const [born, pic] = await Promise.all([getTexture(bornArchive).catch(() => null), swapPicture(r.replaceArchive, r.replaceRecord, getTexture)]);
  if (!pic || !born || bornRecord >= born.recordCount) { pn.flatSwap = null; return null; }
  pn.flatNameBank = flatNameBank(r);
  const size = billboardSize(born, bornRecord);
  pn.width = size.w;
  pn.height = size.h;
  if (!stillWanted()) return { batch: null };
  const key = FLAT_SWAP_ARCHIVE_BASE + r.replaceArchive;
  renderer.uploadTexture(key, r.replaceRecord, pic);
  return { batch: renderer.createBillboardBatch(key, r.replaceRecord, size, [[pn.x, pn.y, pn.z]]) };
}
