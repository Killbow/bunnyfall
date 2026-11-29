// @ts-check
import { forgetLater } from '../assets/loadCache.js';

const cache = new Map();
let palettePromise = null;

async function artPalette() {
  if (!palettePromise) {
    palettePromise = (async () => {
      const [{ DFPalette }, { getBytes }] = await Promise.all([
        import('../formats/dfPalette.js'), import('../scenes/dataSource.js'),
      ]);
      const pal = new DFPalette();
      pal.load(await getBytes('ART_PAL.COL'), 'ART_PAL.COL');
      return { pal, rgb: (i) => { const c = pal.get(i); return [c.r, c.g, c.b]; } };
    })().catch((e) => {
      console.warn('[face] ART_PAL.COL is unavailable; no portraits', e?.message ?? e);
      palettePromise = null;
      return null;
    });
  }
  return palettePromise;
}

/**
 * @param {string} raceKey
 * @param {string} gender
 * @param {{scale?: number}} [opts]
 * @returns {Promise<HTMLCanvasElement[]>}
 */
export async function loadFaceCanvases(raceKey, gender, { scale = 2 } = {}) {
  const classic = await classicFaceCanvases(raceKey, gender, { scale });
  const races = await import('../characters/races.js');
  const set = [];
  for (let i = 0; i < Math.max(classic.length, races.FACES_PER_RACE); i++) set.push(await headFace(raceKey, gender, scale, i, classic[i] ?? null));
  const { facesFor, CLASSIC_FACES } = await import('../characters/roxArgonians.js');
  if (facesFor(raceKey) > CLASSIC_FACES) {
    const { roxFaceCanvases } = await import('./roxArgonianArt.js');
    set.length = CLASSIC_FACES;
    set.push(...(await roxFaceCanvases(gender, { scale })));
  }
  return set;
}

async function classicFaceCanvases(raceKey, gender, { scale = 2 } = {}) {
  const key = `${raceKey}|${gender}|${scale}`;
  const have = cache.get(key);
  if (have?.canvases) return have.canvases;
  if (have?.pending) return have.pending;

  const pending = (async () => {
    const palette = await artPalette();
    if (!palette) return [];
    const [{ CifRciFile }, races, { bitmapCanvas }, { getBytes }] = await Promise.all([
      import('../formats/cifRciFile.js'), import('../characters/races.js'),
      import('./bitmapCanvas.js'), import('../scenes/dataSource.js'),
    ]);
    const name = races.raceArt(raceKey, gender).heads;
    const cif = new CifRciFile();
    cif.load(await getBytes(name), name, palette.pal);
    const set = [];
    for (let i = 0; i < races.FACES_PER_RACE; i++) set.push(bitmapCanvas(cif.getDFBitmap(i, 0), palette.rgb, { scale }));
    return set;
  })().then((set) => {
    cache.set(key, { canvases: set });
    return set;
  }).catch((e) => {
    console.warn('[face] the FACE CIF would not load', e?.message ?? e);
    const empty = { canvases: [] };
    cache.set(key, empty);
    forgetLater(cache, key, empty);
    return [];
  });
  cache.set(key, { pending });
  return pending;
}

/**
 * @param {{race?: string, gender?: string, faceIndex?: number}} who
 * @param {{scale?: number, copy?: boolean}} [opts]
 * @returns {Promise<HTMLCanvasElement|null>}
 */
export async function loadFace(who, { scale = 2, copy = false } = {}) {
  if (!who) return null;
  const raceKey = who.race ?? 'Breton', gender = who.gender === 'female' ? 'female' : 'male';
  const set = await classicFaceCanvases(raceKey, gender, { scale });
  const i = Number.isInteger(who.faceIndex) ? who.faceIndex : 0;
  const art = set[i] ?? set[0] ?? null;
  const face = await headFace(raceKey, gender, scale, set[i] ? i : 0, art);
  if (!face || !copy) return face;
  const c = document.createElement('canvas');
  c.width = face.width; c.height = face.height;
  c.getContext('2d')?.drawImage(face, 0, 0);
  return c;
}

export function _resetFacesForTests() { cache.clear(); heads.clear(); palettePromise = null; }

const heads = new Map();

async function headFace(raceKey, gender, scale, i, classic) {
  const [{ morrowindDataCount, morrowindDataGeneration }, { portraitRenderer }] = await Promise.all([
    import('../scenes/dataSource.js'), import('../render/portraitRenderer.js'),
  ]);
  if (!(morrowindDataCount() > 0) || !portraitRenderer() || !globalThis.document) return classic;
  const key = `${raceKey}|${gender}|${scale}|${i}|${morrowindDataGeneration()}`;
  const have = heads.get(key);
  if (have?.canvas) return have.canvas;
  if (have?.pending) return have.pending;
  const pending = (async () => {
    const { playerHeadImage, headCanvas } = await import('../characters/headPortraits.js');
    const w = classic?.width || 64 * scale, h = classic?.height || 64 * scale;
    const img = await playerHeadImage({ race: raceKey, gender, faceIndex: i }, { px: w * 2, ph: h * 2 });
    return img ? headCanvas(img, { w, h }) : null;
  })().catch((e) => {
    console.warn('[face] the Morrowind head would not draw', e?.message ?? e);
    return null;
  }).then((canvas) => {
    if (canvas) heads.set(key, { canvas }); else heads.delete(key);
    return canvas ?? classic;
  });
  heads.set(key, { pending });
  return pending;
}
