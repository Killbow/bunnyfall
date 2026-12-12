// Lazy texture and mesh caches shared by every scene that hosts transitions, so a scene can load models and
// archives it never preloaded. Caches are per scene. What a place asks for through its hold is freed when no
// place holds it; every other ask stays for good.

import { TextureFile, LAST_CLASSIC_TEXTURE_ARCHIVE } from '../formats/textureFile.js'; import { changeMask } from '../formats/baseImageFile.js';
import { FlatsFile } from '../formats/flatsFile.js';
import { isExteriorWindow } from '../world/climateSwaps.js';
import { isInteriorGlassArchive, interiorGlassMask } from '../world/interiorGlass.js';
import { isEmissive, FIRE_WALLS_ARCHIVE, FIRE_WALL_COLOR, FIRE_WALL_SCALE } from '../world/emissiveTextures.js';
import { dfMeshToModel } from '../world/meshReader.js'; import { patchSeams } from '../world/arch3dSeams.js';
import { fetchBytes, texName } from './shared.js';
import { decodedTexture, preloadTextureArchive, isVendorArchive, vendorTextureStandIn, setTextureDeriveContext, textureTierEpoch, textureTiersSettled } from '../render/textureReplacement.js';
import { classicRecordRgba } from '../formats/derivedTexture.js';
import { setDfLookPalette } from '../world/dfLook.js';
import { customModelBuilt, customAliasFor, aliasSubMeshes, customModelNeeds } from '../world/customModels.js';
import { dyeToken, changeDyeBitmap } from '../characters/dyes.js';
import { ROTOR, MACHINERY, MACHINERY_MODEL_ID, MACHINERY_CHILDREN, PLANK_GEAR, ROLLER } from '../world/windmillMesh.js';
import { skinnedBody } from '../world/windmills.js';
import { flatFaceOverride } from '../characters/staticNpc.js';
import { createPlaceHolds } from '../world/placeHolds.js';
import { pseudoArchiveOwner } from '../world/eliteGates/pseudoArchives.js';

/** @param deps {{renderer, arch: Arch3dFile, palette: DFPalette, fetch?: (name: string) => Promise<Uint8Array>}} */
export { LAST_CLASSIC_TEXTURE_ARCHIVE };

export function createDataPipeline({ renderer, arch, palette, fetch = fetchBytes }) {
  const textureFiles = new Map();
  const texturePromises = new Map();

  let flats = null;
  let flatsPromise = null;
  const loadFlats = () => (flatsPromise ??= (async () => {
    try {
      flats = new FlatsFile().load(await fetch('FLATS.CFG'), 'FLATS.CFG');
    } catch (e) {
      console.warn('[flats] FLATS.CFG unavailable; flats keep no caption and people no portrait', e);
      flats = new FlatsFile();
    }
    return flats;
  })());
  const flatCaption = (archive, record) => flats?.caption(archive, record) ?? null;
  const flatFaceIndex = (archive, record) => flatFaceOverride(archive, record) ?? flats?.faceIndex(archive, record) ?? -1;
  // An archive's pictures are tied to the texture-tier epoch they were decoded under; after a change the next ask
  // decodes them again.
  const preloadedAt = new Map();
  const refreshing = new Map();
  const refresh = (archive) => {
    if (!refreshing.has(archive)) {
      const epoch = textureTierEpoch();
      refreshing.set(archive, preloadTextureArchive(archive).catch(() => {})
        .then(() => { preloadedAt.set(archive, epoch); refreshing.delete(archive); }));
    }
    return refreshing.get(archive);
  };
  const freshen = (archive) => { if (preloadedAt.get(archive) !== textureTierEpoch()) refresh(archive); };
  async function getTexture(archive) {
    const held = textureTiersSettled();
    if (held) await held;
    if (textureFiles.has(archive)) {
      if (preloadedAt.get(archive) !== textureTierEpoch()) await refresh(archive);
      return textureFiles.get(archive);
    }
    if (!texturePromises.has(archive)) {
      const asked = (async () => {
        if (isVendorArchive(archive)) {
          const epoch = textureTierEpoch();
          await preloadTextureArchive(archive).catch(() => {});
          preloadedAt.set(archive, epoch);
          const v = vendorTextureStandIn(archive);
          textureFiles.set(archive, v);
          return v;
        }
        if (pseudoArchiveOwner(archive)?.kind === 'port') {
          const v = vendorTextureStandIn(archive);
          textureFiles.set(archive, v);
          return v;
        }
        // An archive past the last classic TEXTURE file is a mod's: an empty shell stands in and the miss logs.
        // A classic archive that will not load still throws.
        let bytes;
        try {
          bytes = await fetch(texName(archive));
        } catch (e) {
          if (archive <= LAST_CLASSIC_TEXTURE_ARCHIVE) throw e;
          console.warn(`[texture] ${texName(archive)}: no such archive and no mod picture for it - its billboards stand invisible, as in DFU`);
          const v = vendorTextureStandIn(archive);
          textureFiles.set(archive, v);
          return v;
        }
        const t = new TextureFile();
        t.load(bytes, texName(archive), palette);
        // Replacement PNGs decode here, before any synchronous upload, so uploadRecord finds them ready.
        const epoch = textureTierEpoch();
        await preloadTextureArchive(archive).catch(() => {});
        preloadedAt.set(archive, epoch);
        textureFiles.set(archive, t);
        return t;
      })();
      texturePromises.set(archive, asked);
      // A failed read is forgotten so the next ask reads again instead of failing for the rest of the session.
      asked.catch(() => { if (texturePromises.get(archive) === asked) texturePromises.delete(archive); });
    }
    return texturePromises.get(archive);
  }
  setTextureDeriveContext({
    classicRgba: async (archive, record, frame = 0) => {
      const t = await getTexture(archive);
      if (!t || t.vendor) return null;
      const bm = t.getDFBitmap(record, frame);
      return bm?.width ? classicRecordRgba(bm, palette) : null;
    },
    classicScale: async (archive, record) => {
      const t = await getTexture(archive);
      return !t || t.vendor ? null : t.getScale(record);
    },
  });
  setDfLookPalette(palette);
  const classicArt = new Set();
  const markClassicArt = (archive) => { classicArt.add(Number(archive)); };
  const isClassicArt = (archive) => classicArt.has(Number(archive));
  const getTextureSize = (archive, record) => {
    const t = textureFiles.get(archive);
    return { width: t.getWidth(record), height: t.getHeight(record) };
  };
  const _standInMisses = new Set();
  const uploadRecord = (archive, record, { opaque = false, mips, removeMask = false, dye = null, dyeTarget = null, cutout = false, emitter = false } = {}) => {
    const t = textureFiles.get(archive); freshen(archive);
    const bitmap = t.getDFBitmap(record, 0);
    if (TextureFile.isSpectralArchive(archive)) {
      const spec = { ...bitmap, data: bitmap.data.slice() };
      t.setSpectral(spec);
      const albedo = t.getColor32(spec, 0, 0, TextureFile.SPECTRAL_EYES_PATCHED, TextureFile.SPECTRAL_ALPHA);
      renderer.uploadTexture(archive, record, albedo);
      renderer.uploadEmissionTexture(archive, record,
        t.getSpectralEmissionColors32(spec, albedo, 0, TextureFile.SPECTRAL_EYES_PATCHED, [255, 0, 0], [0, 0, 0]));
      return;
    }
    // Below the spectral arm, which builds its albedo and emission together from one remap.
    // With a dye the ask is the dyed name alone: classic has no bare fallback for it.
    const token = dyeToken(dye);
    const swap = decodedTexture(archive, record, 0, 'Albedo', dye);
    const dyed = mips === false && !swap && dyeTarget != null && dye != null && dye !== '';
    const variant = mips === false ? (swap && token ? `#ui_${token}` : dyed ? `#ui_dye${dye}_${dyeTarget}` : '#ui') : undefined;
    // Model textures are opaque in classic; only the billboard path makes palette index 0 transparent.
    // A mod-only archive can lack a record, so a clear pixel stands in and the miss is logged once.
    if (!swap && t.vendor) {
      if (!_standInMisses.has(`${archive}_${record}`)) { _standInMisses.add(`${archive}_${record}`); console.warn(`[texture] ${archive}_${record}: no mod picture and no stand-in - nothing drawn, as in DFU`); }
      renderer.uploadTexture(archive, record, { width: 1, height: 1, colors: new Uint8ClampedArray(4) }, variant !== undefined ? { opaque, mips, variant, replacement: true, placeholder: true } : { opaque, mips, replacement: true, placeholder: true });
      return variant;
    }
    const masked = swap ? null : removeMask ? changeMask(bitmap) : bitmap;
    const color32 = swap ?? t.getColor32(dyed ? changeDyeBitmap(masked, dye, dyeTarget) : masked, opaque ? -1 : 0);
    const replacement = !!swap && !classicArt.has(Number(archive));
    renderer.uploadTexture(archive, record, color32, variant !== undefined ? { opaque, mips, variant, replacement, cutout, emitter } : { opaque, mips, replacement, cutout, emitter });
    if (isExteriorWindow(archive, record) && !t.vendor) {
      renderer.uploadEmissionTexture(archive, record, t.getWindowColors32(bitmap), { replacement, window: true });
    } else if (isEmissive(archive, record)) {
      if (archive === FIRE_WALLS_ARCHIVE) { if (!t.vendor) { const classic = swap ? t.getColor32(bitmap, opaque ? -1 : 0) : color32; renderer.uploadEmissionTexture(archive, record, t.getFireWallColors32(classic.colors, classic.width, classic.height, FIRE_WALL_COLOR, FIRE_WALL_SCALE), { white: true, replacement }); } }
      else renderer.uploadEmissionTexture(archive, record, color32, { white: true, replacement });
    } else if (!t.vendor && isInteriorGlassArchive(archive) && renderer.uploadGlassMask) {
      const glass = interiorGlassMask(archive, record, bitmap, (r) => (r < t.recordCount ? t.getDFBitmap(r, 0) : null));
      if (glass) renderer.uploadGlassMask(archive, record, glass, { replacement });
    }
    return variant;
  };
  const _noPicture = new Set();
  const uploadRecordFrame = (archive, record, frame) => {
    const key = `${record}#${frame}`;
    const t = textureFiles.get(archive); freshen(archive);
    if (!t) return;
    if (!TextureFile.isSpectralArchive(archive) && !isEmissive(archive, record) && renderer.heldTexture?.(archive, key)) return;
    const bitmap = t.getDFBitmap(record, frame);
    if (TextureFile.isSpectralArchive(archive)) {
      const spec = { ...bitmap, data: bitmap.data.slice() };
      t.setSpectral(spec);
      const albedo = t.getColor32(spec, 0, 0, TextureFile.SPECTRAL_EYES_PATCHED, TextureFile.SPECTRAL_ALPHA);
      renderer.uploadTexture(archive, key, albedo);
      renderer.uploadEmissionTexture(archive, key,
        t.getSpectralEmissionColors32(spec, albedo, 0, TextureFile.SPECTRAL_EYES_PATCHED, [255, 0, 0], [0, 0, 0]));
      return;
    }
    const swapFrame = decodedTexture(archive, record, frame);
    const color32 = swapFrame ?? (bitmap ? t.getColor32(bitmap, 0) : null);
    // A frame with no picture (a stand-in archive asked for a frame its art does not carry) is skipped and named, never a crash of the whole frame.
    if (!color32) { const k = `${archive}:${record}:${frame}`; if (!_noPicture.has(k)) { _noPicture.add(k); console.warn(`[texture] no picture for ${archive} record ${record} frame ${frame}`); } return; }
    const replacement = !!swapFrame;
    renderer.uploadTexture(archive, key, color32, { replacement });
    const lit = swapFrame ? decodedTexture(archive, record, frame, 'Emission') : null;
    if (lit) {
      renderer.uploadEmissionTexture(archive, key, lit, { white: true, replacement: true });
    } else if (isEmissive(archive, record) && archive !== FIRE_WALLS_ARCHIVE) {
      renderer.uploadEmissionTexture(archive, key, color32, { white: true, replacement });
    } else if (isEmissive(archive, record) && !t.vendor) {
      const classic = swapFrame ? t.getColor32(bitmap, 0) : color32;
      renderer.uploadEmissionTexture(archive, key, t.getFireWallColors32(classic.colors, classic.width, classic.height, FIRE_WALL_COLOR, FIRE_WALL_SCALE), { white: true, replacement });
    }
  };
  const gpuMeshes = new Map();
  const meshPromises = new Map();
  const cpuModels = new Map();
  const holds = createPlaceHolds({
    free: {
      mesh: (key) => {
        const gpu = gpuMeshes.get(key);
        if (!gpu) return false;
        gpuMeshes.delete(key);
        cpuModels.delete(key);
        renderer.destroyMesh?.(gpu);
        gpu.vao = null;
        return true;
      },
      tex: (k) => (k[0] === 'e' ? renderer.evictEmissionTexture?.(k.slice(2)) : renderer.evictTexture?.(k.slice(2))),
      tile: (archive) => renderer.releaseTileArray?.(archive),
    },
  });
  function uploadsOf(fn) {
    const keys = [], outer = renderer._uploadSink;
    renderer._uploadSink = (emission, key) => { keys.push(`${emission ? 'e' : 't'}:${key}`); outer?.(emission, key); };
    try { return { value: fn(), keys }; } finally { renderer._uploadSink = outer; }
  }
  const remakes = new Map();
  const learnRemake = (keys, recipe) => { for (const k of keys) if (k[0] === 't') remakes.set(k, recipe); };
  const missedBefore = renderer.textureMiss;
  renderer.textureMiss = (key) => {
    const r = remakes.get(`t:${key}`);
    if (r) {
      remakes.delete(`t:${key}`);
      try {
        const { keys } = uploadsOf(() => (r[3] === undefined ? uploadRecord(r[0], r[1], r[2]) : uploadRecordFrame(r[0], r[1], r[3])));
        for (const k of keys) holds.pin('tex', k);
      } catch (e) { console.warn(`[place-lru] ${key} could not be made again:`, e?.message ?? e); }
      const tex = renderer.textures?.get?.(key);
      if (tex) return tex;
    }
    return missedBefore ? missedBefore(key) : null;
  };
  const meshPicture = (pictures, sm, upload) => {
    const heard = uploadsOf(upload).keys;
    learnRemake(heard, [sm.textureArchive, sm.textureRecord, { opaque: true }]);
    pictures.push(...heard);
  };
  // In-flight builds are cached too, so two cold callers for one model share one build instead of leaking a mesh.
  async function cachedMesh(key, build) {
    if (gpuMeshes.has(key)) return gpuMeshes.get(key);
    if (!meshPromises.has(key)) {
      meshPromises.set(key, build().finally(() => meshPromises.delete(key)));
    }
    return meshPromises.get(key);
  }
  const getGpuMesh = (modelIdNum, breathe = null) => cachedMesh(modelIdNum, () => buildGpuMesh(modelIdNum, breathe));
  async function buildGpuMesh(modelIdNum, breathe = null) {
    if (modelIdNum === MACHINERY_MODEL_ID) {
      const gpu = await uploadModel(modelIdNum, MACHINERY);
      cpuModels.set(modelIdNum, { modelIdNum, positions: MACHINERY.positions, indices: MACHINERY.indices, subMeshes: MACHINERY.subMeshes, doors: [] });
      return gpu;
    }
    for (const id of customModelNeeds(modelIdNum)) {
      const i = arch.getRecordIndex(id);
      if (i !== -1) for (const sm of arch.getMesh(i).subMeshes) await getTexture(sm.textureArchive);
    }
    const custom = await customModelBuilt(modelIdNum, { classicModel: classicModelOf }, breathe);
    if (custom) {
      const gpu = await uploadModel(modelIdNum, custom);
      cpuModels.set(modelIdNum, { modelIdNum, positions: custom.positions, indices: custom.indices, subMeshes: custom.subMeshes, doors: custom.doors ?? [], normals: custom.normals, uvs: custom.uvs });
      return gpu;
    }
    const alias = customAliasFor(modelIdNum);
    if (alias) return buildAliasMesh(modelIdNum, alias);
    const index = arch.getRecordIndex(modelIdNum);
    if (index === -1) {
      gpuMeshes.set(modelIdNum, null);
      return null;
    }
    const dfMesh = patchSeams(modelIdNum, arch.getMesh(index));
    for (const sm of dfMesh.subMeshes) await getTexture(sm.textureArchive);
    const model = dfMeshToModel(dfMesh, getTextureSize);
    const pictures = [];
    for (const sm of model.subMeshes) meshPicture(pictures, sm, () => uploadRecord(sm.textureArchive, sm.textureRecord, { opaque: true }));
    const gpu = renderer.createMesh(model);
    cpuModels.set(modelIdNum, { modelIdNum, positions: model.positions, indices: model.indices, subMeshes: model.subMeshes, doors: model.doors, normals: model.normals, uvs: model.uvs });
    gpuMeshes.set(modelIdNum, gpu);
    holds.meshBuilt(modelIdNum, pictures);
    return gpu;
  }
  function classicModelOf(id) {
    const i = arch.getRecordIndex(id);
    return i === -1 ? null : dfMeshToModel(arch.getMesh(i), getTextureSize);
  }
  async function buildAliasMesh(modelIdNum, alias) {
    const index = arch.getRecordIndex(alias.model);
    if (index === -1) { gpuMeshes.set(modelIdNum, null); return null; }
    const dfMesh = patchSeams(alias.model, arch.getMesh(index));
    for (const sm of dfMesh.subMeshes) await getTexture(sm.textureArchive);
    const classic = dfMeshToModel(dfMesh, getTextureSize);
    const model = { ...classic, subMeshes: aliasSubMeshes(classic.subMeshes, alias.remap) };
    const gpu = await uploadModel(modelIdNum, model);
    cpuModels.set(modelIdNum, { modelIdNum, positions: model.positions, indices: model.indices, subMeshes: model.subMeshes, doors: model.doors, normals: model.normals, uvs: model.uvs });
    return gpu;
  }
  const ROTOR_KEY = -41600;
  const bodyKey = (climateBase, isWinter) => -(50000 + climateBase * 2 + (isWinter ? 1 : 0));
  const uploadPart = (key, model) => { holds.pin('mesh', key); return cachedMesh(key, () => uploadModel(key, model)); };
  async function uploadModel(key, model) {
    for (const sm of model.subMeshes) await getTexture(sm.textureArchive);
    // The uploads, the mesh, and its holds run in one synchronous step so a sweep cannot free a picture first.
    const pictures = [];
    for (const sm of model.subMeshes) meshPicture(pictures, sm, () => uploadRecord(sm.textureArchive, sm.textureRecord, { opaque: true }));
    const gpu = renderer.createMesh(model);
    gpuMeshes.set(key, gpu);
    holds.meshBuilt(key, pictures);
    return gpu;
  }

  async function getWindmillMeshes(climateBase = 300, isWinter = false) {
    return {
      body: await uploadPart(bodyKey(climateBase, isWinter), skinnedBody(climateBase, isWinter)),
      rotor: await uploadPart(ROTOR_KEY, ROTOR),
    };
  }

  const CHILD_MESHES = { PLANK_GEAR, ROLLER };
  async function getMachineryParts() {
    const parts = [];
    for (let i = 0; i < MACHINERY_CHILDREN.length; i++) {
      const child = MACHINERY_CHILDREN[i];
      const model = CHILD_MESHES[child.mesh];
      if (!model) throw new Error(`machinery child ${child.name} names mesh ${child.mesh}, which the bake did not emit`);
      parts.push({
        child,
        gpu: await uploadPart(-(MACHINERY_MODEL_ID * 10 + i + 1), model),
        cpu: { positions: model.positions, indices: model.indices, subMeshes: model.subMeshes, doors: [] },
      });
    }
    return parts;
  }

  // Doors handed to a host pin what they return; a place's build asks through holdPlace, which can free it later.
  const pinnedUpload = (archive, record, opts) => {
    const { value, keys } = uploadsOf(() => uploadRecord(archive, record, opts));
    for (const k of keys) holds.pin('tex', k);
    return value;
  };
  const pinnedUploadFrame = (archive, record, frame) => {
    const { keys } = uploadsOf(() => uploadRecordFrame(archive, record, frame));
    for (const k of keys) holds.pin('tex', k);
  };
  const pinnedGpuMesh = (modelIdNum, breathe = null) => { holds.pin('mesh', modelIdNum); return getGpuMesh(modelIdNum, breathe); };
  function holdPlace(kind, key) {
    const h = holds.place(kind, key);
    return {
      getGpuMesh: (modelIdNum, breathe = null) => { h.hold('mesh', modelIdNum); return getGpuMesh(modelIdNum, breathe); },
      uploadRecord: (archive, record, opts) => {
        const { value, keys } = uploadsOf(() => uploadRecord(archive, record, opts));
        for (const k of keys) h.hold('tex', k);
        learnRemake(keys, [archive, record, opts]);
        return value;
      },
      uploadRecordFrame: (archive, record, frame) => {
        const { keys } = uploadsOf(() => uploadRecordFrame(archive, record, frame));
        for (const k of keys) h.hold('tex', k);
        learnRemake(keys, [archive, record, undefined, frame]);
      },
      tileArray: (archive) => h.hold('tile', archive),
      release: () => h.release(),
      settle: () => h.settle(),
    };
  }

  loadFlats();
  return { textureFiles, getTexture, getTextureSize, uploadRecord: pinnedUpload, uploadRecordFrame: pinnedUploadFrame, getGpuMesh: pinnedGpuMesh, getWindmillMeshes, getMachineryParts, gpuMeshes, cpuModels, palette,
    markClassicArt, isClassicArt,
    holdPlace, keepPlaces: (kind, n) => holds.keep(kind, n), placeStats: () => holds.stats(),
    loadFlats, flatCaption, flatFaceIndex, flatsFile: () => flats };
}
