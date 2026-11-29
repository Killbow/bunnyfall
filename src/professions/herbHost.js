// @ts-check
import { fallingWeather } from '../weather/weatherSim.js';
import { herbPatches, nodeKey, HERB_TABLES } from '../net/nodeLaw.js';
import { tierOpen, TIER_RANKS, actBand, PROF_RANK_MAX, herbKey, storesFullIn, goneIn, fullWordsIn, GROUND_WHERE, GROUND_WHERE_WORDS } from '../net/professionLaw.js';
import { natureStandsAt, insideRocks } from '../world/terrainNature.js';
import { createHerbAct } from './herbAct.js';
import { FT } from './foragingLaw.js';
import { foragingActRefusal, foragingToolIn, actChecksRefusal } from './foragingInstall.js';
import { materialLabel } from './profItems.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { liveStat } from '../characters/statMods.js';
import { getPref } from '../ui/uiPrefs.js';
import { WORLD_MAP_TILE_DIM } from '../world/terrainTiles.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const HERB_FLAT_ARCHIVE = 254;
export const PATCH_FLATS = 5;
export const PATCH_SPREAD = 0.7;
export const PATCH_SCALE = 1.6;
export const PATCH_MARK = Object.freeze({ w: 2.2, h: 1.3 });

/** @param {{ px: number, py: number, day: number, climate: number, confirmed?: boolean, seasonalEye?: boolean, samples: Float32Array, tilemap: Uint8Array, locationRect?: any, rocks?: number[][], verge?: ((x: number, z: number, reach: number) => boolean)|null, beach?: ?Float32Array }} p */
export function standPatches({ px, py, day, climate, confirmed = false, seasonalEye = false, samples, tilemap, locationRect = null, rocks = [], verge = null, beach = null }) {
  const out = [];
  if (!HERB_TABLES[climate]) return out;
  const clear = verge ? (x, z) => verge(x, z, PATCH_MARK.w / 2) : null;
  for (const p of herbPatches({ x: px, y: py, day, climate, confirmed, seasonalEye })) {
    const tx = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(p.u * WORLD_MAP_TILE_DIM));
    const ty = Math.min(WORLD_MAP_TILE_DIM - 1, Math.floor(p.v * WORLD_MAP_TILE_DIM));
    const base = natureStandsAt(samples, tilemap, locationRect, tx, ty, clear, beach);
    if (!base || insideRocks(rocks, base.x, base.z)) continue;
    out.push({ key: nodeKey({ kind: 'herb', x: px, y: py, day, slot: p.slot }), slot: p.slot, herb: p.herb, tier: p.tier, offSeason: p.offSeason, local: [base.x, base.y, base.z] });
  }
  return out;
}
export function patchFlats(patch) {
  const [x, y, z] = patch.local;
  const out = [[x, y, z]];
  for (let i = 1; i < PATCH_FLATS; i++) {
    const a = (patch.slot * 1.3) + (i * 2 * Math.PI) / (PATCH_FLATS - 1);
    const r = PATCH_SPREAD * (i % 2 ? 1 : 0.6);
    out.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  return out;
}

/** @param {{ patch: any, taken: (k: string) => boolean, counting: (k: string) => boolean, basket: boolean, rank: number, sickle: boolean, basketTool: boolean, storesFull: (key: string) => boolean, herbKeyOf: (t: number) => string, only?: boolean, fullWords?: string }} o */
export function patchPlan({ patch, taken, counting, basket, rank, sickle, basketTool, storesFull, herbKeyOf, only = false, fullWords = 'Stores full' }) {
  const herbsLeft = !taken('herbs') && !counting('herbs');
  const foodLeft = !taken('food') && !counting('food');
  let kind = basket ? 'food' : 'herbs';
  if (!only && kind === 'herbs' && !herbsLeft && foodLeft) kind = 'food';
  if (!only && kind === 'food' && !foodLeft && herbsLeft) kind = 'herbs';
  const both = herbsLeft && foodLeft;
  const name = templateByIndex(patch.herb)?.name ?? 'the herb';
  const rankWord = `Herbalism ${rank}`;
  if (!herbsLeft && !foodLeft) return { kind, verb: `${name} · gathered today`, rest: counting('herbs') || counting('food') ? 'being counted' : '', ready: false, both: false };
  if (!(kind === 'food' ? foodLeft : herbsLeft)) return { kind, verb: kind === 'food' ? 'Search with the Basket' : `Pick ${name}`, rest: counting(kind) ? 'being counted' : 'gathered today', ready: false, both };
  if (kind === 'food') {
    if (!basketTool) return { kind, verb: 'Search with the Basket', rest: 'needs a Basket', ready: false, both };
    return { kind, verb: 'Search with the Basket', rest: rankWord, ready: true, both };
  }
  if (!tierOpen(rank, patch.tier)) return { kind, verb: `Pick ${name}`, rest: `needs Herbalism ${TIER_RANKS[patch.tier - 1]}`, ready: false, both, needsRank: TIER_RANKS[patch.tier - 1] };
  if (patch.tier > 1 && !sickle) return { kind, verb: `Pick ${name}`, rest: 'needs a Sickle', ready: false, both };
  const key = herbKeyOf(patch.herb);
  if (key && storesFull(key)) return { kind, verb: `Pick ${name}`, rest: `${fullWords} - ${materialLabel(key)}`, ready: false, both };
  return { kind, verb: `Pick ${name}`, rest: rankWord, ready: true, both };
}

export const SICKLE_HAND = Object.freeze({ group: 'Weapons', templateIndex: 114, material: 0 });

export const herbsWet = (weather = fallingWeather().word) => weather === 'rain' || weather === 'thunder';

/**
 * @param {{ book: any }} deps
 * @returns {import('./gatherHost.js').GatherKind}
 */
export function herbKind({ book }) {
  const gone = (p) => goneIn(book, p.key, 'herbs') && goneIn(book, p.key, 'food');
  const planOf = (p, { entity, info, rank }, basket, only) => {
    const plan = patchPlan({
      patch: p, taken: (k) => book.taken(p.key, k), counting: (k) => book.counting(p.key, k), basket, only,
      rank: rank('herbalism'), sickle: !!foragingToolIn(entity, FT.Sickle), basketTool: !!foragingToolIn(entity, FT.Basket),
      storesFull: (key) => storesFullIn(book, key), fullWords: fullWordsIn(book), herbKeyOf: (h) => herbKey(h, info?.region ?? 0),
    });
    return { ...plan, harvest: plan.kind, profession: 'herbalism' };
  };
  return {
    id: 'herb',
    professions: Object.freeze(['herbalism']),
    nodesOf({ px, py, day, info, confirmed, specs, entry, near }) {
      if (!HERB_TABLES[info.climate]) return [];
      return standPatches({
        px, py, day, climate: info.climate, confirmed, seasonalEye: specs('herbalism')[100] === 'seasonal-eye',
        samples: entry.samples, tilemap: entry.tilemap, locationRect: entry.locationRect ?? entry.wodSite ?? null,
        rocks: [...(entry.rocks ?? []), ...(near ?? [])],
        verge: entry.verge ?? null,
        beach: entry.beach ?? null,
      });
    },
    flatsOf(p) {
      const record = templateByIndex(p.herb)?.worldTextureRecord;
      return Number.isInteger(record) ? [{ archive: HERB_FLAT_ARCHIVE, record, scale: PATCH_SCALE, centers: patchFlats(p) }] : [];
    },
    gone,
    mark: (p) => (gone(p) ? null : PATCH_MARK),
    tools: Object.freeze([FT.Sickle, FT.Basket]),
    where: () => actChecksRefusal(GROUND_WHERE, GROUND_WHERE_WORDS),
    nodeName: (p) => templateByIndex(p.herb)?.name ?? 'Herbs',
    plan(p, { entity, info, rank, tool = null }) {
      const only = tool === FT.Sickle ? 'herbs' : tool === FT.Basket ? 'food' : null;
      return planOf(p, { entity, info, rank }, only ? only === 'food' : false, !!only);
    },
    rows(p, ctx) {
      const herbs = planOf(p, ctx, false, true), food = planOf(p, ctx, true, true);
      if (!herbs.both && !herbs.ready && !food.ready && herbs.verb === food.verb) return [{ ...herbs, id: 'herbs' }];
      return [{ ...herbs, id: 'herbs' }, { ...food, id: 'food' }];
    },
    start(p, plan, { entity, rank, keyLabel = () => 'E', tool: usedTool = null, byPress = false }) {
      const used = usedTool ?? (byPress || null);
      const common = plan.harvest === 'herbs' && p.tier === 1;
      const refusal = foragingActRefusal(plan.harvest === 'food' ? FT.Basket : FT.Sickle);
      if (refusal) return { refused: refusal };
      const kind = plan.harvest === 'food' ? 'basket' : common ? 'hand' : 'steady';
      const tool = plan.harvest === 'food' ? foragingToolIn(entity, FT.Basket) : common ? null : foragingToolIn(entity, FT.Sickle);
      const r = rank('herbalism');
      return {
        act: createHerbAct({ kind, band: actBand(liveStat(entity, 'intelligence')), botanist: book.track('herbalism').specs?.[50] === 'botanist', master: r >= PROF_RANK_MAX, gentle: getPref('gentleActs') === true, wet: herbsWet() }),
        harvest: plan.harvest, tool, profession: 'herbalism', label: plan.harvest === 'food' ? 'click the glint' : kind === 'steady' && !used ? keyLabel('Interact') : '',
        hand: (a) => (a.harvest === 'herbs' && a.tool ? SICKLE_HAND : null),
        heldByUse: !!used && kind === 'steady',
        ...(plan.harvest === 'herbs' ? { material: (info) => herbKey(p.herb, info?.region ?? 0) } : {}),
      };
    },
    cleanNote: (a) => (a.harvest === 'food' ? ' (every find)' : ' (unbruised)'),
    answered() { noteAct('herb-gathered'); },
    title: () => 'Herbalist',
  };
}
