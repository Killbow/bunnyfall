// The pictures of a pixel's hand-built statics go up with the pixel (src/world/staticPictures.js): every painted
// pseudo-archive picture, and a classic one only when no model put it up already. Without it the Grand Cities' street
// pieces, the townhouses' doors and beams and the towers' own paint drew nothing in game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadStaticPictures } from '../src/world/staticPictures.js';

const mesh = (...pairs) => ({ subMeshes: pairs.map(([a, r]) => ({ textureArchive: a, textureRecord: r })) });
const rig = (up = new Set()) => {
  const asked = [], uploaded = [];
  return {
    asked, uploaded,
    pipe: {
      getTexture: async (a) => { asked.push(a); return a === 404 ? null : { recordCount: 30 }; },
      uploadRecord: (a, r, o) => { uploaded.push(`${a}_${r}${o?.opaque ? '#opaque' : ''}`); },
      has: (k) => up.has(k),
    },
  };
};
const keyOf = (own) => (own ? (a, r) => `${a}_${r}` : (a, r) => (a === 302 ? `303_${r}` : `${a}_${r}`));

test('painted pictures go up once each, opaque, whatever is already up', async () => {
  const { pipe, uploaded } = rig(new Set(['99190_1']));
  const n = await uploadStaticPictures([[mesh([99190, 1], [99190, 2]), null, true], [mesh([99190, 1]), null, true]], keyOf, pipe);
  assert.equal(n, 2);
  assert.deepEqual(uploaded.sort(), ['99190_1#opaque', '99190_2#opaque']);
});

test('a classic picture goes up only when no model put it up, under the climate key the batch draws', async () => {
  const { pipe, uploaded } = rig(new Set(['128_3']));
  await uploadStaticPictures([[mesh([128, 3], [128, 1], [302, 0]), null, false]], keyOf, pipe);
  assert.deepEqual(uploaded.sort(), ['128_1#opaque', '303_0#opaque']);
});

test('an archive that will not load, or a record past its end, is left out', async () => {
  const { pipe, uploaded } = rig();
  await uploadStaticPictures([[mesh([404, 0], [99190, 40], [99190, 3]), null, true]], keyOf, pipe);
  assert.deepEqual(uploaded, ['99190_3#opaque']);
});
