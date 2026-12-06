// WILD LANDS PART 4: the landmark materials (src/render/landmarkArt.js): seven 256-px tiles with relief maps, the
// same bytes on every client; the flame bright, the black glass dark with highlights.
import assert from 'node:assert/strict';
import { landmarkArt, uploadLandmarkArt } from '../src/render/landmarkArt.js';
import { LANDMARK_ARCHIVE, MAT, MAT_COUNT } from '../src/world/landmarks/landmarkKit.js';
import { isEmissive } from '../src/world/emissiveTextures.js';

const art = landmarkArt();
assert.equal(art.length, MAT_COUNT);
for (const p of art) {
  assert.equal(p.width, 256); assert.equal(p.height, 256);
  assert.equal(p.data.length, 256 * 256 * 4); assert.equal(p.relief.length, 256 * 256 * 4);
}
const lum = (p) => {
  let sum = 0, max = 0;
  for (let i = 0; i < p.data.length; i += 4) { const l = (0.2126 * p.data[i] + 0.7152 * p.data[i + 1] + 0.0722 * p.data[i + 2]) / 255; sum += l; max = Math.max(max, l); }
  return { mean: sum / (p.data.length / 4), max };
};
assert.ok(lum(art[MAT.flame]).mean > 0.6, `flame mean ${lum(art[MAT.flame]).mean}`);
const ob = lum(art[MAT.obsidian]);
assert.ok(ob.mean < 0.2 && ob.max > 0.7, `obsidian mean ${ob.mean} max ${ob.max}`);
assert.ok(lum(art[MAT.bone]).mean > lum(art[MAT.weathered]).mean, 'bone is paler than weathered stone');
assert.ok(isEmissive(LANDMARK_ARCHIVE, MAT.flame), 'the flame glows');
assert.ok(!isEmissive(LANDMARK_ARCHIVE, MAT.bronze));

// Same bytes from a fresh module (no shared cache).
const again = await import(`../src/render/landmarkArt.js?again`);
assert.deepEqual(again.landmarkArt()[MAT.dressed].data, art[MAT.dressed].data);

// Uploads every record under the landmark archive, with its relief.
const ups = [], reliefs = [];
uploadLandmarkArt({ uploadTexture: (a, r) => ups.push([a, r]), uploadReliefTexture: (a, r) => reliefs.push([a, r]) });
assert.deepEqual(ups.map(([a]) => a), Array(MAT_COUNT).fill(LANDMARK_ARCHIVE));
assert.deepEqual(ups.map(([, r]) => r), [...Array(MAT_COUNT).keys()]);
assert.equal(reliefs.length, MAT_COUNT);
console.log('landmarkArt: ok');
