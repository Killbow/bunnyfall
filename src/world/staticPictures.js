// @ts-check
// The pictures a pixel's hand-built statics wear, onto the GPU before their batch draws. A classic model's pictures go
// up with the model (dataPipeline.js getGpuMesh); a mesh made in code (the Grand Cities' kits: towers, townhouses,
// street pieces) has nobody to carry its own, so its painted pseudo-archive (pseudoArchives.js) drew nothing, and a
// classic picture it borrows drew only when a classic model in the pixel happened to wear it too. Uploads go through
// the pixel's pipeline, which holds each picture for the pixel and can make it again after the texture cache drops it.
import { PSEUDO_ARCHIVE_FLOOR } from './eliteGates/pseudoArchives.js';
import { propEmitter } from './city/propArt.js';
import { BRIDGE_ARCHIVE } from './bridgeKit.js';

/**
 * @param {Iterable<any[]>} statics the pixel's statics: [mesh, matrix, own, name, roof] (pixelBuild.js)
 * @param {(own: boolean, roof: any) => (archive: number, record: number) => string} keyOf the batch's texture key for a
 *   piece: its own pictures or the town's, and a classic building's roof material (city/roofLaw.js)
 * @param {{ getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number, opts?: any) => any,
 *   has: (key: string) => boolean }} pipe
 * @returns {Promise<number>} the pictures uploaded
 */
export async function uploadStaticPictures(statics, keyOf, { getTexture, uploadRecord, has }) {
  const seen = new Set();
  let n = 0;
  for (const entry of statics) for (const sm of entry[0]?.subMeshes ?? []) {
    const own = entry[2];
    const key = keyOf(!!own, entry[4] ?? null)(sm.textureArchive, sm.textureRecord);
    if (seen.has(key)) continue;
    seen.add(key);
    const [archive, record] = key.split('_').map(Number);
    if (!Number.isFinite(archive) || !Number.isFinite(record)) continue;
    // A classic picture already up belongs to a model of the pixel that holds it; a painted one is this pixel's.
    if ((archive <= PSEUDO_ARCHIVE_FLOOR || archive === BRIDGE_ARCHIVE) && has(key)) continue;
    const t = await getTexture(archive).catch(() => null);
    if (!t || (Number.isFinite(t.recordCount) && record >= t.recordCount)) continue;
    // A lantern's glass or crystal holds its own light: it casts no shadow (render/renderer.js _markEmitter).
    uploadRecord(archive, record, { opaque: true, emitter: propEmitter(sm.textureArchive, sm.textureRecord) });
    n++;
  }
  return n;
}
