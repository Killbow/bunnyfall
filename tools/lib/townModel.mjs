// GRAND CITIES: a real town from the game's data in node (the town packs included, as online), measured as the pixel
// build measures it: every placed model, and each building's home frame (box, walled footprint rects, type and the
// parts it is made of). tools/cityPlan.mjs draws it; tools/towerLaw.test.mjs checks the tower law on it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openTownData } from '../townQuestMarkers.mjs';

const { layoutLocation } = await import('../../src/world/locationLayout.js');
const { localAabb, transformedAabb } = await import('../../src/render/frustum.js');
const { modelFootRects, footRectsAt } = await import('../../src/homes/homeYards.js');
const { makeBuildingKey } = await import('../../src/talk/talkTopics.js');
const { applyClimate, SEASON } = await import('../../src/world/climateSwaps.js');
const { TextureFile, texName } = await import('../../src/formats/textureFile.js');
const { DFPalette } = await import('../../src/formats/dfPalette.js');
const { Arch3dFile } = await import('../../src/formats/arch3dFile.js');
const { dfMeshToModel } = await import('../../src/world/meshReader.js');
const { patchSeams } = await import('../../src/world/arch3dSeams.js');
const { customModelFor, customAliasFor } = await import('../../src/world/customModels.js');
const { CITY_ART_ARCHIVE, cityPainting } = await import('../../src/world/city/cityArt.js');
const { PROP_ART_ARCHIVE, propPainting } = await import('../../src/world/city/propArt.js');
const { dfLook, lookSeed, setDfLookPalette } = await import('../../src/world/dfLook.js');
const { planStoreys, townBuildingCount } = await import('../../src/world/city/storeys.js');
const { townRank } = await import('../../src/world/city/towerLaw.js');

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

/** Runs `f` with the world data's notes (block overrides found, and the like) kept off the console. */
export function quietly(f) {
  const warn = console.warn, log = console.log;
  console.warn = () => {}; console.log = () => {};
  try { return f(); } finally { console.warn = warn; console.log = log; }
}

/** The world's data, opened once: the town packs, the models and the pictures. @param {string} A the ARENA2 folder */
export async function openWorld(A) {
  const warn = console.warn, log = console.log;
  console.warn = () => {}; console.log = () => {};
  let data;
  try { data = await openTownData(A); } finally { console.warn = warn; console.log = log; }
  const { blocks, maps } = data;
  const bytes = (f) => new Uint8Array(readFileSync(join(A, f)));
  const palette = new DFPalette(); palette.load(readFileSync(join(A, 'ART_PAL.COL')), 'ART_PAL.COL'); setDfLookPalette(palette);
  const texFiles = new Map();
  const texFile = (a) => {
    if (!texFiles.has(a)) { let t = null; try { t = new TextureFile(); if (!t.load(bytes(texName(a)), texName(a), palette)) t = null; } catch { t = null; } texFiles.set(a, t); }
    return texFiles.get(a);
  };
  const textureSize = (a, r) => { const t = texFile(a), bm = t?.getDFBitmap?.(r, 0); return bm?.width ? { width: bm.width, height: bm.height } : { width: 64, height: 64 }; };
  const arch = new Arch3dFile(); arch.load(bytes('ARCH3D.BSA'));
  const models = new Map();
  const modelOf = (id) => {
    if (models.has(id)) return models.get(id);
    const classicModel = (cid) => { const i = arch.getRecordIndex(cid); return i === -1 ? null : dfMeshToModel(arch.getMesh(i), textureSize); };
    let m = customModelFor(id, { classicModel });
    if (!m) { const cid = customAliasFor(id)?.model ?? id, i = arch.getRecordIndex(cid); m = i === -1 ? null : dfMeshToModel(patchSeams(cid, arch.getMesh(i)), textureSize); }
    models.set(id, m);
    return m;
  };
  /** Pictures top-down: classic records through a climate, the city art through dfLook as the game uploads it. */
  const picturesIn = (climate) => {
    const pics = new Map();
    return (archive, record) => {
      const k = `${archive}_${record}`;
      if (pics.has(k)) return pics.get(k);
      let pic = null;
      if (archive === CITY_ART_ARCHIVE || archive === PROP_ART_ARCHIVE) { const p = archive === CITY_ART_ARCHIVE ? cityPainting(record) : propPainting(record); pic = p && dfLook(p, lookSeed(archive, record)); }
      else {
        const a = applyClimate(archive, record, climate, SEASON.Summer), t = texFile(a) ?? texFile(archive), bm = t?.getDFBitmap?.(record, 0);
        if (bm?.width) {
          const { width: w, height: h, colors } = t.getColor32(bm, -1), data = new Uint8Array(w * h * 4);
          for (let y = 0; y < h; y++) data.set(colors.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);   // bottom-up to top-down
          pic = { width: w, height: h, data };
        }
      }
      pics.set(k, pic);
      return pic;
    };
  };

  /**
   * A town, laid out in its own frame: its models and its buildings' home frames, as pixelBuild.js records them.
   * @returns {null | { loc: any, layout: any, climate: number, placed: { mesh: any, local: number[] }[],
   *   frames: Map<number, { key: number, type: number|null, box: number[], rects: number[][], parts: [any, number[], string][] }>,
   *   pictureOf: (archive: number, record: number) => any }}
   */
  /** `storeys`: raise the houses as the game does (world/city/storeys.js). */
  const openTown = (regionName, locName, { storeys = false } = {}) => {
    const loc = maps.getLocationByName(regionName, locName);
    if (!loc) return null;
    const climate = loc.climate?.climateType ?? 300, layout = quietly(() => layoutLocation(loc, maps, blocks, { enhanced: true }));
    const placed = [], frames = new Map(), feet = new Map();
    const raised = storeys ? planStoreys(layout, { rank: townRank({ buildings: townBuildingCount(layout) }), town: (loc.mapTableData?.mapId ?? 0) >>> 0, modelOf, keyOf: (b, r) => makeBuildingKey(b.x, b.y, r) }) : new Map();
    for (const b of layout.blocks) {
      const origin = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, b.originX, 0, b.originZ, 1];
      for (let index = 0; index < b.layout.models.length; index++) {
        const p = b.layout.models[index], classic = modelOf(p.modelIdNum), mesh = raised.get(p) ?? classic;
        if (!mesh?.positions?.length) continue;
        const local = mul(origin, p.matrix);
        // `id` as the raised ground names it (terraces.js modelId).
        placed.push({ mesh, local, id: `${b.x},${b.y},${index}` });
        if (!Number.isSafeInteger(p.recordIndex)) continue;
        const key = makeBuildingKey(b.x, b.y, p.recordIndex), box = transformedAabb(localAabb(mesh.positions), local);
        if (!feet.has(p.modelIdNum)) feet.set(p.modelIdNum, modelFootRects(classic.positions, classic.indices));
        const rects = footRectsAt(feet.get(p.modelIdNum), local);
        const type = b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList?.[p.recordIndex]?.buildingType ?? null;
        const f = frames.get(key);
        if (!f) frames.set(key, { key, type, box: [...box], rects, parts: [[mesh, local, `${b.x},${b.y},${index}`]] });
        else { for (let i = 0; i < 3; i++) { f.box[i] = Math.min(f.box[i], box[i]); f.box[i + 3] = Math.max(f.box[i + 3], box[i + 3]); } f.rects.push(...rects); f.parts.push([mesh, local, `${b.x},${b.y},${index}`]); }
      }
    }
    return { loc, layout, climate, placed, frames, raised, pictureOf: picturesIn(climate) };
  };
  return { maps, modelOf, openTown };
}
