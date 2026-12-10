// @ts-check
import { dfmodGroundLayers, groundSource } from '../mods/dfmodTextures.js';
import { grassRecordsOf, floorRecordsOf, tileMeanColour } from '../render/labGrass.js';
import { markPuddleWaterSteps, carryPuddleMaskSteps, stepsBreathing } from './puddleMask.js';
import { twinKey, twinLayers } from '../weather/snowCoverHost.js';
import { withTownPavingSteps, withTownMeans } from './city/pavingArt.js';

/** @param {{ renderer: any, getTexture: (archive: number) => Promise<any>, labGrass: any, breathe: () => Promise<void>, grassRecords: Map<number, any>, floorRecords: Map<number, any>, groundPuddles: Map<number, any>, groundMeanColour: Map<number, any>, groundDrawnMeans: Map<number, any> }} deps */
export function createGroundSets({ renderer, getTexture, labGrass, breathe, grassRecords, floorRecords, groundPuddles, groundMeanColour, groundDrawnMeans }) {
  /** `pairedWith` is the summer archive when this set is the snow lane twin's winter half (dfmodTextures.js twinWinterArray). */
  const groundLayersOf = async (archive, tex, pairedWith = null) => {
    const modLayers = await dfmodGroundLayers(archive, tex, { pairedWith }), classic = [];
    for (let r = 0; r < tex.recordCount; r++) classic.push(tex.getColor32(tex.getDFBitmap(r, 0), 0));
    const marked = await stepsBreathing(markPuddleWaterSteps(classic), breathe);
    if (!groundPuddles.has(archive)) groundPuddles.set(archive, marked);
    const layers = modLayers ? await stepsBreathing(carryPuddleMaskSteps(modLayers, marked), breathe) : marked;
    // GRAND CITIES: every set 64 deep, the towns' paving after Daggerfall's records (city/pavingArt.js).
    return { modLayers, layers: await stepsBreathing(withTownPavingSteps(layers), breathe) };
  };
  const _loading = new Map();
  const makeSet = async (key, groundArchive, groundTex, winter) => {
    // The winter half is made beside the summer one, so their downloads overlap. It takes the summer pack's winter
    // tiles only when the summer half is that pack's array as it is looked up now, so both halves share one grain. A
    // summer half looked up before the texture packs are ready is Daggerfall's own records, and its winter half keeps
    // DFU's lookup.
    const pairedWith = winter != null && groundSource(groundArchive)?.kind === 'array' ? groundArchive : null;
    const winterTex = winter == null ? null : getTexture(winter);
    const twin = winterTex?.then((tex) => groundLayersOf(winter, tex, pairedWith));
    twin?.catch(() => {});
    const own = await groundLayersOf(groundArchive, groundTex);
    // The pack's summer set can still fail to load, which leaves Daggerfall's own records: the winter half then goes
    // back to DFU's lookup too.
    const unpaired = pairedWith != null && !own.modLayers;
    const winterSet = twin == null ? null : unpaired ? await groundLayersOf(winter, await winterTex) : await twin;
    const layers = winterSet == null ? own.layers : twinLayers(own.layers, winterSet.layers);
    await stepsBreathing(renderer.uploadTileArraySteps(key, layers), breathe);
    // Take the means from these drawn layers; a second mod lookup can decode different tiles when a mod is indexed
    // mid-session.
    if (labGrass) groundDrawnMeans.set(groundArchive, own.modLayers ? own.modLayers.map(tileMeanColour) : null);
  };
  const loadGroundSet = async (groundArchive, hold, winter = null) => {
    // On the snow lane the twin is one array, summer records then winter ones (`twinLayers`), held and uploaded
    // once under `twinKey`.
    const key = winter == null ? groundArchive : twinKey(groundArchive);
    // Hold the tile array before awaiting the texture, so no cache sweep during the await frees what this pixel
    // will draw.
    hold.tileArray(key); const groundTex = await getTexture(groundArchive);
    if (!renderer.tileArrays.has(key)) {
      let loading = _loading.get(key);
      if (!loading) {
        loading = makeSet(key, groundArchive, groundTex, winter).finally(() => _loading.delete(key));
        _loading.set(key, loading);
      }
      await loading;
    }
    renderer.applyGroundSharpness();
    // Learned whenever missing, even on a tile-cache hit: the renderer keeps tile arrays across scenes.
    const drawnMeans = grassRecords.has(groundArchive) ? null
      : groundDrawnMeans.has(groundArchive) ? groundDrawnMeans.get(groundArchive)
      : (await dfmodGroundLayers(groundArchive, groundTex))?.map(tileMeanColour) ?? null;
    if (!grassRecords.has(groundArchive) && !groundPuddles.has(groundArchive)) {
      const classic = [];
      for (let r = 0; r < groundTex.recordCount; r++) classic.push(groundTex.getColor32(groundTex.getDFBitmap(r, 0), 0));
      const marked = await stepsBreathing(markPuddleWaterSteps(classic), breathe);
      if (!groundPuddles.has(groundArchive)) groundPuddles.set(groundArchive, marked);
    }
    if (!grassRecords.has(groundArchive)) {
      const layers = [];
      for (let r = 0; r < groundTex.recordCount; r++) layers.push(groundTex.getColor32(groundTex.getDFBitmap(r, 0), 0));
      grassRecords.set(groundArchive, grassRecordsOf(layers)); floorRecords.set(groundArchive, floorRecordsOf(layers));
      // Means come from the drawn tiles when a texture mod dresses the archive; which records are grass still comes
      // from the classic texels.
      groundMeanColour.set(groundArchive, withTownMeans(drawnMeans ?? layers.map(tileMeanColour)));
    }
  };
  return { groundLayersOf, loadGroundSet, get loading() { return _loading.size; } };
}
