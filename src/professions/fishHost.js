// @ts-check
import { haulKey, parseNodeKey, schoolSpots, SCHOOLS_PER_PIXEL, SCHOOL_R, pixelKey } from '../net/nodeLaw.js';
import { FISH_KEY, actBand, PEARL, storesFullIn, goneIn, fullWordsIn } from '../net/professionLaw.js';
import { goodsWhere } from '../net/bagLaw.js';
import { createFishAct } from './fishAct.js';
import { FT, attributeAverage } from './foragingLaw.js';
import { foragingActRefusal, actChecksRefusal, foragingToolIn, foragingHost } from './foragingInstall.js';
import { materialCountLabel } from './profItems.js';
import { liveStat, maxFatigue } from '../characters/statMods.js';
import { getPref } from '../ui/uiPrefs.js';
import { PASSIVE_FISH_SPECIES, pickSpecies } from '../world/passiveFish.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { groundAt } from '../world/terrainNature.js';
import { isOutdoorWaterTile } from '../world/terrainSurface.js';
import { WORLD_MAP_TILE_DIM } from '../world/terrainTiles.js';
import { TERRAIN_SIZE } from '../world/terrainSampler.js';
import { sceneCompassWord } from '../ui/compassWords.js';
import { noteGathered } from '../systems/hunt/gatheredLog.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const CAST_AHEAD_M = 3;
export const CAST_REACH_M = 6;
export const CAST_RISE_M = 4.5;
export const CAST_OVER_WATER_M = 5.5;
export const castOverWater = (at, surfaceY) => surfaceY != null && Number.isFinite(surfaceY) && at[1] - surfaceY > CAST_OVER_WATER_M;
export const SCHOOL_SAID_M = 40;
export const SCHOOL_FLATS = 3;
export const SCHOOL_SCALE = 0.5;
export const SCHOOL_MARK = Object.freeze({ w: 4.4, h: 0.8 });
export const SCHOOL_PICTURE = Object.freeze([211, 9]);
const schoolPicture = () => { const t = templateByIndex(FT.Fish); return t?.worldTextureArchive ? [t.worldTextureArchive, t.worldTextureRecord ?? 0] : SCHOOL_PICTURE; };
export const NET_WHERE = Object.freeze(['inside', 'town']);
export const NET_WHERE_WORDS = Object.freeze({ inside: 'not in here', town: 'not in a settlement' });
export const NET_TIRED_SHARE = 0.25;
export const NET_TIRED_WORDS = 'too tired to fish in the water: get out and rest';
export function tooTiredForTheWater(entity) {
  if (!entity || !foragingHost()?.world?.()?.swimming) return false;
  return (entity.fatigue ?? 0) < maxFatigue(entity) * NET_TIRED_SHARE;
}

export function haulId(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 12; i++) s += Math.floor(rand() * 16).toString(16);
  return s;
}
export function keyRng(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const speciesOfHaul = (key, climate) => pickSpecies(PASSIVE_FISH_SPECIES, Number(climate) || 0, 0.5, keyRng(String(key)));

export function haulLine(d, species) {
  const n = Number(d.qty) || 1;
  const fish = species ? `${n} ${species.itemName}, as ${materialCountLabel(FISH_KEY, n)}` : `${n} ${materialCountLabel(FISH_KEY, n)}`;
  const goods = [fish];
  if (d.gem) goods.push(d.gem === PEARL.key ? 'a Pearl' : `a ${materialCountLabel(d.gem, 1)}`);
  if (d.extra) goods.push(materialCountLabel(d.extra, Number(d.extraQty) || 1));
  const said = goods.length > 1 ? `${goods.slice(0, -1).join(', ')} and ${goods[goods.length - 1]}` : goods[0];
  return `+${said} ${goodsWhere(d)}`;
}

/** @param {{ taken: boolean, counting: boolean, rank: number, storesFull: boolean, where?: string|null, school?: string, fullWords?: string }} o */
export function fishPlan({ taken, counting, rank, storesFull, where = null, school = '', fullWords = 'Stores full' }) {
  const harvest = 'fish';
  const verb = 'Cast the net';
  if (taken || counting) return { harvest, verb, rest: 'being counted', ready: false };
  if (where) return { harvest, verb, rest: where, ready: false };
  if (storesFull) return { harvest, verb, rest: `${fullWords} - ${materialCountLabel(FISH_KEY, 2)}`, ready: false };
  return { harvest, verb, rest: `Fishing ${rank}${school ? ` - ${school}` : ''}`, ready: true };
}

/** @param {{ pos: ArrayLike<number>, dir: ArrayLike<number> }} eye */
export function castAt({ pos, dir }) {
  const l = Math.hypot(dir[0], dir[2]);
  if (!(l > 1e-6)) return [pos[0], pos[1] + (dir[1] > 0 ? CAST_RISE_M : -CAST_RISE_M), pos[2]];
  const rise = Math.max(-CAST_RISE_M, Math.min(CAST_RISE_M, (dir[1] / l) * CAST_AHEAD_M));
  return [pos[0] + (dir[0] / l) * CAST_AHEAD_M, pos[1] + rise, pos[2] + (dir[2] / l) * CAST_AHEAD_M];
}

export const bearingWord = (dx, dz) => sceneCompassWord(dx, dz);

/** @param {{ px: number, py: number, day: number, samples: Float32Array, tilemap: Uint8Array }} p */
export function standSchools({ px, py, day, samples, tilemap }) {
  const out = [];
  if (!samples || !tilemap) return out;
  const scale = TERRAIN_SIZE / WORLD_MAP_TILE_DIM;
  for (let k = 0; k < SCHOOLS_PER_PIXEL; k++) {
    for (const { u, v } of schoolSpots(px, py, day, k)) {
      const tx = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(u * WORLD_MAP_TILE_DIM));
      const ty = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(v * WORLD_MAP_TILE_DIM));
      if (!isOutdoorWaterTile(tilemap[ty * WORLD_MAP_TILE_DIM + tx])) continue;
      const x = (tx + 0.5) * scale, z = (ty + 0.5) * scale;
      out.push({ key: `school:${px}:${py}:${day}:${k}`, k, school: true, local: [x, groundAt(samples, x, z), z] });
      break;
    }
  }
  return out;
}

/**
 * @param {{ book: any, host: { pixel: () => ({ x: number, y: number }|null), ground: () => ({ climate: number, region: number }|null), eye: () => ({ pos: number[], dir: number[] }), feet: () => number[], hour: () => number, storm: () => boolean, climateAt: (x: number, y: number) => number|null, trophy: (species: any) => boolean, day: () => number, rand?: () => number, tug?: () => void, busy?: () => boolean, waterAt?: (pos: ArrayLike<number>) => boolean|null, waterY?: (pos: ArrayLike<number>) => number|null } }} deps
 * @returns {import('./gatherHost.js').GatherKind}
 */
export function fishKind({ book, host }) {
  const rand = host.rand ?? Math.random;
  let cast = /** @type {{ key: string, x: number, y: number, day: number }|null} */ (null);
  const schools = new Map();
  let translation = /** @type {((e: any) => number[]|null)|null} */ (null);
  // Haul answers repeat, so each trophy goes into the pack once per haul.
  const trophied = new Set();
  const logged = new Set();
  const climates = new Map();
  let live = /** @type {{ act: any, entity: any }|null} */ (null);

  function castNow() {
    const px = host.pixel();
    const day = host.day();
    if (!px) return null;
    if (!cast || cast.x !== px.x || cast.y !== px.y || cast.day !== day || book.taken(cast.key, 'fish') || book.counting(cast.key, 'fish')) {
      const id = haulId(rand);
      cast = { key: haulKey({ x: px.x, y: px.y, day, id }), x: px.x, y: px.y, day };
    }
    return cast;
  }
  const inWater = () => actChecksRefusal(['water'], { water: 'no water' }) === null;
  function schoolPlaces() {
    const out = [];
    if (!translation) return out;
    for (const { entry, nodes } of schools.values()) {
      const tr = translation(entry);
      if (!tr) continue;
      for (const n of nodes) out.push({ k: n.k, x: n.local[0] + tr[0], z: n.local[2] + tr[2] });
    }
    return out;
  }
  function schoolAt(m) {
    const { pos, dir } = host.eye();
    const l = Math.hypot(dir[0], dir[2]) || 1;
    const at = [pos[0] + (dir[0] / l) * m, pos[2] + (dir[2] / l) * m];
    for (const s of schoolPlaces()) if (Math.hypot(s.x - at[0], s.z - at[1]) <= SCHOOL_R) return /** @type {0|1} */ (s.k);
    return null;
  }
  function schoolWords() {
    const f = host.feet();
    let best = null, bestD = SCHOOL_SAID_M;
    for (const s of schoolPlaces()) {
      const d = Math.hypot(s.x - f[0], s.z - f[2]);
      if (d <= bestD) { bestD = d; best = s; }
    }
    return best ? `a school rises ${Math.round(bestD)} m ${bearingWord(best.x - f[0], best.z - f[2])}` : '';
  }
  const climateOf = (key) => climates.get(key) ?? (() => { const n = parseNodeKey(key); return n?.kind === 'haul' ? host.climateAt(n.x, n.y) : null; })();

  return {
    id: 'haul',
    professions: Object.freeze(['fishing']),
    nodesOf: ({ entry, px, py, day }) => standSchools({ px, py, day, samples: entry.samples, tilemap: entry.tilemap }),
    stood(entry, nodes) { schools.set(pixelKey(entry.px, entry.py), { entry, nodes }); },
    // The schools of a torn-down pixel are dropped here, since each holds the whole entry for that pixel.
    dropped(entry) { const k = pixelKey(entry.px, entry.py); if (schools.get(k)?.entry === entry) schools.delete(k); },
    flatsOf: () => [],
    goneFlatsOf: (n) => (n.school ? [{
      archive: schoolPicture()[0], record: schoolPicture()[1], scale: SCHOOL_SCALE,
      centers: Array.from({ length: SCHOOL_FLATS }, (_, i) => [n.local[0] + Math.cos(i * 2.1 + n.k) * i, n.local[1] + 0.3, n.local[2] + Math.sin(i * 2.1 + n.k) * i]),
    }] : []),
    looseNodesOf: ({ entity, dungeon }) => {
      if (dungeon || host.busy?.() || !foragingToolIn(entity, FT.FishingNet) || !inWater()) return [];
      const acting = !!live && !live.act.state.done && !live.act.state.cancelled && live.act.state.phase !== 'wind';
      // Once the net is thrown the water check is skipped, so a look swung onto the bank does not lose the haul.
      if (!acting && host.waterAt?.(castAt(host.eye())) === false) return [];
      if (!acting && host.waterY && castOverWater(castAt(host.eye()), host.waterY(castAt(host.eye())))) return [];
      const c = castNow();
      if (!c) return [];
      return [{ key: c.key, at: () => castAt(host.eye()), lift: 0, reach: CAST_REACH_M, yields: true }];
    },
    gone: (n) => !!n.school || goneIn(book, n.key, 'fish'),
    mark: (n) => (n.school ? SCHOOL_MARK : null),
    tools: Object.freeze([FT.FishingNet]),
    frame(_dt, { translation: t }) {
      translation = t;
      if (live && !live.act.state.done && tooTiredForTheWater(live.entity)) { live.act.cancel(); live = null; }
    },
    nodeName: () => 'Open Water',
    plan(n, { rank, entity }) {
      const plan = fishPlan({
        taken: book.taken(n.key, 'fish'), counting: book.counting(n.key, 'fish'),
        rank: rank('fishing'), storesFull: storesFullIn(book, FISH_KEY), fullWords: fullWordsIn(book), where: actChecksRefusal(NET_WHERE, NET_WHERE_WORDS) ?? (tooTiredForTheWater(entity) ? NET_TIRED_WORDS : null), school: schoolWords(),
      });
      return { ...plan, profession: 'fishing' };
    },
    start(n, plan, { entity, rank, specs, keyLabel }) {
      const refusal = foragingActRefusal(FT.FishingNet);
      if (refusal) return { refused: refusal };
      const g = host.ground();
      const parsed = parseNodeKey(n.key);
      if (!g || parsed?.kind !== 'haul') return { refused: 'There is no water here to fish.' };
      climates.set(n.key, g.climate);
      const act = createFishAct({
        rank: rank('fishing'), angler: specs('fishing')[50] === 'angler', hour: host.hour(), storm: host.storm(),
        band: actBand(attributeAverage(liveStat(entity, 'intelligence'), liveStat(entity, 'agility'))),
        gentle: getPref('gentleActs') === true, schoolAt, onTug: host.tug ?? null,
      });
      live = { act, entity };
      return {
        act,
        harvest: plan.harvest, tool: foragingToolIn(entity, FT.FishingNet), profession: 'fishing', label: keyLabel('Interact'),
        ask: { climate: g.climate, region: g.region },
        material: FISH_KEY,
        hand: () => null,
      };
    },
    tally: () => ({ n: book.state.hauls ?? 0 }),
    cleanNote: () => ' (a full net)',
    actNote: (rep) => {
      if (!rep) return '';
      if (rep.clean) return ' (a full net)';
      if (rep.why === 'missed') return ' (the tug missed: a plain haul)';
      if (rep.why === 'slipped') return ' (the net slipped: a plain haul)';
      if (rep.why === 'slow') return ' (hauled in slowly: a plain haul)';
      return '';
    },
    storesLine: (d) => haulLine(d, speciesOfHaul(d.node, climateOf(d.node))),
    haulName: (d) => speciesOfHaul(d.node, climateOf(d.node))?.itemName ?? null,
    answered(d, toast) {
      noteAct('fish-caught');
      if (d?.node && !logged.has(d.node)) {
        logged.add(d.node);
        const kind = speciesOfHaul(d.node, climateOf(d.node));
        if (kind) noteGathered('fish', kind.templateIndex, parseNodeKey(d.node)?.day ?? Math.floor(Date.now() / 86_400_000));
      }
      if (!d?.trophy || trophied.has(d.node)) return;
      trophied.add(d.node);
      const species = speciesOfHaul(d.node, climateOf(d.node));
      if (species && host.trophy(species)) toast(`A trophy ${species.itemName}. It is in your pack.`);
    },
    title: () => 'Angler',
  };
}
