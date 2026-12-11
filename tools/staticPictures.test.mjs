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

test('StaticBatchBuilder skipShadow strips emitter triangles from shadowCells and renderer marks emitters before shadow recording', async () => {
  const { StaticBatchBuilder, SHADOW_CELL_SIZE } = await import('../src/render/staticBatch.js');
  const { Renderer } = await import('../src/render/renderer.js');
  const { CITY_PROPS } = await import('../src/world/city/props/index.js');
  const { propEmitter, PROP_ART_ARCHIVE, PROP_TEX } = await import('../src/world/city/propArt.js');
  const lamp = CITY_PROPS.lanternPost.build('temperate');
  const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const b = new StaticBatchBuilder({ shadowCell: SHADOW_CELL_SIZE, skipShadow: propEmitter });
  b.add(lamp, I, (a, r) => `${a}_${r}`);
  const merged = b.finish();
  assert.ok(merged.shadowCells?.length > 0, 'shadowCells built for batched prop mesh');
  assert.equal(merged.shadowCellsNoEmit, true, 'shadowCells marked emitter-free');
  const emitTris = merged.subMeshes.filter((sm) => propEmitter(sm.textureArchive, sm.textureRecord)).reduce((n, sm) => n + sm.primitiveCount, 0);
  assert.ok(emitTris > 0, 'lamp has emitter triangles');
  assert.equal(merged.shadowIndices.length / 3, merged.triangles - emitTris, 'emitter triangles removed from shadowIndices');
  // Renderer cache hit with emitter: true marks the cached texture and recordShadowMesh syncs _evEmit before recording.
  const tex = {};
  const recorded = [];
  const fake = {
    textures: new Map([[`${PROP_ART_ARCHIVE}_${PROP_TEX.glass}#opaque`, tex]]),
    _texGen: 1,
    _casting: true,
    _dissolve: 1,
    _worldHit: (t) => t,
    _markCutout: Renderer.prototype._markCutout,
    _markEmitter: Renderer.prototype._markEmitter,
    _syncShadowFlags: Renderer.prototype._syncShadowFlags,
    _shadows: { recordMesh: (m) => recorded.push({ anyEmit: m._evAnyEmit, smEmit: m.subMeshes[0]._evEmit }) },
  };
  Renderer.prototype.uploadTexture.call(fake, PROP_ART_ARCHIVE, PROP_TEX.glass, { width: 1, height: 1, colors: new Uint8Array(4) }, { opaque: true, emitter: true });
  assert.equal(fake._emitterArt.has(tex), true, 'cache hit uploadTexture marks emitter');
  const fakeMesh = { vao: {}, subMeshes: [{ textureArchive: PROP_ART_ARCHIVE, textureRecord: PROP_TEX.glass, startIndex: 0, primitiveCount: 2 }] };
  Renderer.prototype.recordShadowMesh.call(fake, fakeMesh, I, null);
  assert.deepEqual(recorded, [{ anyEmit: true, smEmit: true }], 'recordShadowMesh resolves emitter flags before first draw');
});

test('the shadow flag cache and the shadow pass origin shift keep separate stamps on one mesh', async () => {
  const { Renderer } = await import('../src/render/renderer.js');
  const { ShadowPass } = await import('../src/render/shadowPass.js');
  let lookups = 0;
  const textures = new Map([['5_0', {}]]);
  const fake = {
    textures: { get: (k) => { lookups++; return textures.get(k); } },
    _texGen: 7, _cutoutArt: new Set(), _emitterArt: new Set(),
  };
  const sp = { _shiftGen: 1, _shiftNow: [0, 0, 0], _shiftD: [0, 0, 0], frameNo: 1, _shiftDelta: ShadowPass.prototype._shiftDelta,
    _shiftSeen: ShadowPass.prototype._shiftSeen, _movedFiled: ShadowPass.prototype._movedFiled };
  const mesh = { vao: {}, subMeshes: [{ textureArchive: 5, textureRecord: 0, startIndex: 0, primitiveCount: 2 }] };
  const M = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 0, 4, 1]);
  const record = () => { Renderer.prototype._syncShadowFlags.call(fake, mesh, null); ShadowPass.prototype._moved.call(sp, mesh, M); };
  record();
  const firstLookups = lookups;
  record();
  assert.equal(lookups, firstLookups, 'a second record reuses the flags');
  sp._shiftGen = 2; sp._shiftNow = [10, 0, 0];
  record(); record();
  assert.equal(lookups, firstLookups, 'an origin shift does not drop the flag cache');
  assert.equal(mesh._shInst[0].m[12], 13, 'the placement shifts once, by the origin move');
  assert.equal(mesh._shGen, 2, 'the shadow pass keeps its own generation');
});
