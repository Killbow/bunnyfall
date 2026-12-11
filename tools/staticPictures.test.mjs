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

test("a lamp's own glass and rune crystal go up as emitters, under whatever key the batch draws, and nothing else does", async () => {
  const { PROP_ART_ARCHIVE: A, PROP_TEX } = await import('../src/world/city/propArt.js');
  const flags = new Map();
  const pipe = { getTexture: async () => ({ recordCount: 64 }), uploadRecord: (a, r, o) => flags.set(`${a}_${r}`, !!o?.emitter), has: () => false };
  // The rune crystal drawn under a swapped key (a climate's look): the flag follows the picture, not the key.
  const swap = () => (a, r) => (r === PROP_TEX.rune ? `${a}_60` : `${a}_${r}`);
  await uploadStaticPictures([[mesh([A, PROP_TEX.glass], [A, PROP_TEX.rune], [A, PROP_TEX.iron], [128, 1]), null, true]], swap, pipe);
  assert.deepEqual(Object.fromEntries(flags), { [`${A}_${PROP_TEX.glass}`]: true, [`${A}_60`]: true, [`${A}_${PROP_TEX.iron}`]: false, '128_1': false });
});

test("a lamp's own head casts no shadow of its light: every face within 0.55 m of the flame is the light's", async () => {
  // The cage's plate, the rune lantern's claws and the oil lamp's post top stood a quarter metre from the flame, and a
  // point light's shadow of them lay metres wide on the street: hard bands and squares round every lamp.
  const { CITY_PROPS } = await import('../src/world/city/props/index.js');
  const { propEmitter, PROP_ART_ARCHIVE } = await import('../src/world/city/propArt.js');
  for (const [name, light] of [['lanternPost', [0, 3.25, 0]], ['runeLantern', [0, 3.5, 0]], ['wallLantern', [0, -0.33, -0.47]]]) {
    const m = CITY_PROPS[name].build('temperate');
    let near = 0;
    for (const s of m.subMeshes) {
      if (propEmitter(PROP_ART_ARCHIVE, s.textureRecord)) continue;
      for (let i = s.startIndex; i < s.startIndex + s.primitiveCount * 3; i++) {
        const v = m.indices[i] * 3, d = Math.hypot(m.positions[v] - light[0], m.positions[v + 1] - light[1], m.positions[v + 2] - light[2]);
        if (d < 0.55) near++;
      }
    }
    assert.equal(near, 0, `${name}: ${near} corners of shadow-casting faces within 0.55 m of its light`);
  }
});

test('vendor stand-in recordCount updates live and roofRemap registers city art before getTexture', async () => {
  const { clearVendorTextures, vendorTextureStandIn, isVendorArchive } = await import('../src/render/textureReplacement.js');
  const { CITY_ART_ARCHIVE, CITY_TEX } = await import('../src/world/city/cityArt.js');
  const { addCityTextures } = await import('../src/world/city/cityTowerBuild.js');
  const { roofRemap } = await import('../src/world/city/roofLaw.js');
  clearVendorTextures();
  try {
    const standIn = vendorTextureStandIn(CITY_ART_ARCHIVE);
    assert.equal(standIn.recordCount, 0);
    assert.deepEqual(standIn.getSize(CITY_TEX.roofSlate), { width: 0, height: 0 });
    let seenBeforeGet = false;
    const uploaded = [];
    await roofRemap([{ textureArchive: 369, textureRecord: 0 }], new Map(), 'slate', false, {
      getTexture: async (a) => { seenBeforeGet = isVendorArchive(a); return standIn; },
      uploadRecord: (a, r) => uploaded.push(`${a}_${r}`),
    });
    assert.equal(seenBeforeGet, true, 'roofRemap registers archive 99189 before getTexture');
    assert.ok(standIn.recordCount > CITY_TEX.roofSlate, 'stand-in recordCount reflects later vendor registration');
    assert.deepEqual(uploaded, [`${CITY_ART_ARCHIVE}_${CITY_TEX.roofSlate}`]);
    const staticUploaded = [];
    const n = await uploadStaticPictures(
      [[mesh([369, 0]), null, false, null, 'slate']],
      () => () => `${CITY_ART_ARCHIVE}_${CITY_TEX.roofSlate}`,
      { getTexture: async () => standIn, uploadRecord: (a, r) => staticUploaded.push(`${a}_${r}`), has: () => false },
    );
    assert.equal(n, 1);
    assert.deepEqual(staticUploaded, [`${CITY_ART_ARCHIVE}_${CITY_TEX.roofSlate}`]);
    assert.equal(addCityTextures(), 0, 'addCityTextures stays idempotent once registered');
  } finally {
    clearVendorTextures();
  }
});
