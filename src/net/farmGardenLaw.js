// @ts-check
import { farmProgress, validFarmProgress, farmToolArea, FARM_CROP_TYPES, FARM_SOIL, FARM_UPGRADE_MAX } from './farmProgressLaw.js';
import { FARM_SEEDS, farmSeed, seedGrowsIn, seasonGrowth } from './farm/cropLaw.js';
import { CARE_MAX, WATER_CARE_S, clampCare, gradeOf, gradedYield, bedWeedy, birdsNow, birdsUnchased, BIRD_KEEP } from './farm/careLaw.js';
import { GAMES, gameForOp, validGame, validPlays, recordPlay, careBonus } from './farm/farmGameLaw.js';
import { validHerd, kindContent } from './farm/herdLaw.js';
import { QUICK_SHARE, crossChance, crossRoll, addStrain, strainOf, validStrains, validBedStrain } from './farm/strainLaw.js';
import { settleThreats, stepFarmProwl as stepProwl, validThreats, bedBlighted, rotAfter, blightYield } from './farm/threatLaw.js';
import { validWorkshops } from './farm/workshopLaw.js';
import { laySacks, validHaul } from './farm/haulLaw.js';
import { validStations, birdsWarded, guanoCare, glassRoom, harvestExtras, ploughReady, PLOUGH_BEDS } from './farm/stationLaw.js';
export const FARM_BEDS = 65536;
export const FARM_BED_SPACING = 2;
export const FARM_BED_SIZE = 1.65;
export const FARM_WORK_REACH = 3.5;
export const FARM_WATER_S = 24 * 3600;
export { FARM_SEEDS, farmSeed };
export const emptyGarden = () => ({ beds: {} });
export function gardenGrowth(bed, nowS) {
  if (!bed?.crop) return 0;
  const from = bed.tick ?? nowS, to = Math.min(nowS, bed.wetUntil ?? 0);
  return Math.max(0, (bed.grown ?? 0) + (to > from ? (bed.glass === 1 ? to - from : seasonGrowth(farmSeed(bed.crop), from, to, !!bed.traits?.includes('hardy'))) : 0) * (bed.rate ?? 1));
}
export function bedSeconds(bed) {
  const s = farmSeed(bed?.crop)?.seconds ?? Infinity;
  return bed?.traits?.includes('quick') ? s * QUICK_SHARE : s;
}
export function gardenStage(bed, nowS) {
  if (!bed) return 'wild';
  if (!bed.crop) return 'tilled';
  const seed = farmSeed(bed.crop);
  const progress = seed ? gardenGrowth(bed, nowS) / bedSeconds(bed) : 0;
  return progress >= 1 ? 'ripe' : progress >= .5 ? 'growing' : 'seedling';
}
export function validGarden(value) {
  const okInt = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (value && value.chased !== undefined && !(Array.isArray(value.chased) && value.chased.length <= BIRD_KEEP && value.chased.every((h) => okInt(h, 2 ** 31)))) return false;
  if (value && !validPlays(value.plays)) return false;
  if (value && !validStrains(value, FARM_SEEDS.map((x) => x.id))) return false;
  if (value && !validHerd(value)) return false;
  if (value && !validThreats(value)) return false;
  if (value && !validWorkshops(value)) return false;
  if (value && !validStations(value)) return false;
  return !!value && validFarmProgress(value.progress) && validHaul(value) && value.beds && typeof value.beds === 'object' && (!Array.isArray(value.beds) || value.beds.length === 16) && Object.entries(value.beds).length <= FARM_BEDS && Object.entries(value.beds).every(([id,b]) => /^(0|[1-9]\d*)$/.test(id) && Number(id) < FARM_BEDS && (b === null ||
    (b && typeof b === 'object' && (b.crop === null || !!farmSeed(b.crop)) &&
      ['grown', 'tick', 'wetUntil'].every((k) => Number.isFinite(b[k]) && b[k] >= 0) &&
      (b.quality === undefined || FARM_SOIL.some((l,i) => i === b.quality)) && (b.rate === undefined || FARM_SOIL.some(l => l.rate === b.rate)) &&
      (b.care === undefined || okInt(b.care, CARE_MAX)) && (b.glass === undefined || b.glass === 1) && validBedStrain(b) && ['sown', 'weeded'].every((k) => b[k] === undefined || (Number.isFinite(b[k]) && b[k] >= 0)))));
}
export function stepFarmGarden(garden, { op, bed: index, crop = 'grain', strain, climate, mapId = 0, bonus = 0 }, nowS) {
  if (!validGarden(garden) || !Number.isFinite(nowS) || nowS < 0 || !Number.isInteger(index) || index < 0 || index >= FARM_BEDS) return { error: 'farm-bed-bad' };
  const next = { ...structuredClone(garden), beds: structuredClone({ ...garden.beds }) }, bed = next.beds[index] ?? null;
  const progress = farmProgress(garden), { irrigation, soil } = progress.upgrades;
  const planted = (id, care = 0) => ({ crop:id, grown:0, tick:nowS, wetUntil:irrigation ? nowS+FARM_WATER_S : 0, quality:FARM_SOIL[soil].extra, rate:FARM_SOIL[soil].rate, sown:nowS, care:clampCare(care) });
  if (op === 'hoe' && bed === null) next.beds[index] = { crop: null, grown: 0, tick: nowS, wetUntil: 0 };
  else if (op === 'plant' && bed && !bed.crop && farmSeed(crop)) {
    const glass = !seedGrowsIn(farmSeed(crop), climate);
    if (glass && !glassRoom(next)) return { error: 'farm-seed-climate' };
    const st = strain === undefined ? null : strainOf(garden, strain);
    if (strain !== undefined && (!st || st.crop !== crop)) return { error: 'farm-strain-bad' };
    const manured = (next.manure ?? 0) > 0;
    if (manured) next.manure -= 1;
    Object.assign(bed, planted(crop, bonus + (manured ? 1 : 0) + guanoCare(garden) + (bed.care ?? 0)), st ? { strain: st.id, traits: [...st.traits] } : {}, glass ? { glass: 1 } : {});
  }
  else if (op === 'water' && bed?.crop && gardenStage(bed, nowS) !== 'ripe' && bed.wetUntil <= nowS + FARM_WATER_S - 60) {
    const kept = bed.wetUntil > nowS && bed.wetUntil - nowS <= WATER_CARE_S;
    Object.assign(bed, { grown: gardenGrowth(bed, nowS), tick: nowS, wetUntil: nowS + FARM_WATER_S, ...(kept ? { care: clampCare((bed.care ?? 0) + 1) } : {}) });
  } else if (op === 'pull' && bed?.crop && bedBlighted(bed)) {
    next.rot = { ...(garden.rot ?? {}), [index]: rotAfter(garden.rot?.[index], bed.crop) };
    next.beds[index] = { crop: null, grown: 0, tick: nowS, wetUntil: 0 };
  } else if (op === 'weed' && bed?.crop && bedWeedy(bed, nowS, gardenStage(bed, nowS) === 'ripe')) {
    Object.assign(bed, { weeded: nowS, care: clampCare((bed.care ?? 0) + 1 + bonus) });
  } else if (op === 'harvest' && bed?.crop && gardenStage(bed, nowS) === 'ripe') {
    const seed = farmSeed(bed.crop);
    const toll = birdsUnchased(mapId, garden.chased, bed.sown ?? bed.tick ?? nowS, nowS, birdsWarded(garden) ? 0 : kindContent(garden, 'dog', nowS) ? 1 : undefined);
    const grade = bedBlighted(bed) ? 0 : gradeOf(clampCare((bed.care ?? 0) + bonus - toll));
    const sick = bedBlighted(bed);
    const qty = sick ? blightYield(gradedYield(seed.yield, bed.quality ?? 0, 0) + (bed.traits?.includes('heavy') ? 1 : 0)) : gradedYield(seed.yield, bed.quality ?? 0, grade) + (bed.traits?.includes('heavy') ? 1 : 0);
    next.rot = { ...(garden.rot ?? {}), [index]: rotAfter(garden.rot?.[index], seed.id) };
    next.beds[index] = irrigation === FARM_UPGRADE_MAX.irrigation ? { ...planted(seed.id), ...(bed.strain ? { strain: bed.strain, traits: [...(bed.traits ?? [])] } : {}), ...(bed.glass === 1 ? { glass: 1 } : {}) } : { crop: null, grown: 0, tick: nowS, wetUntil: 0 };
    next.progress = structuredClone(progress);
    if (FARM_CROP_TYPES.includes(seed.id)) next.progress.harvested[seed.id] = Math.min(2147483647, next.progress.harvested[seed.id] + qty);
    return { garden: next, harvest: { crop: seed.id, material: seed.material, qty, grade, care: clampCare((bed.care ?? 0) + bonus - toll), traits: bed.traits ?? [], ...(sick ? { blight: true } : {}) } };
  } else return { error: 'farm-bed-action' };
  return { garden: next, harvest: null };
}
export function stepFarmGardenAction(garden, body, nowS) {
  garden = settleGarden(garden, body.mapId ?? 0, nowS);
  const ids = body.beds ?? [body.bed];
  if (!Array.isArray(ids) || !ids.length || ids.length > farmToolArea(garden) || new Set(ids).size !== ids.length || ids.some(i => !Number.isInteger(i) || i < 0 || i >= FARM_BEDS)) return { error:'farm-bed-bad' };
  const kind = gameForOp(body.op), day = Math.floor(nowS / 86400), who = String(body.who ?? 'local');
  if (body.game !== undefined && (!kind || !validGame(body.game, body.op))) return { error: 'farm-game-bad' };
  const full = body.game !== undefined && ((garden.plays?.day === day ? garden.plays.by?.[who]?.[kind] ?? 0 : 0) < GAMES[kind].cap);
  const bonus = full ? careBonus(body.game.score) : 0;
  let next = garden, climateRefused = /** @type {string|false} */ (false); const harvests = [], worked = [];
  for (const bed of ids) {
    const step = stepFarmGarden(next, { ...body, bed, bonus }, nowS);
    if ('error' in step) { if (step.error === 'farm-seed-climate' || step.error === 'farm-strain-bad') climateRefused = step.error; continue; }
    next = step.garden; worked.push(bed); if (step.harvest) harvests.push({ ...step.harvest, bed });
  }
  for (const h of harvests) { const extra = harvestExtras(garden, h, body.mapId ?? 0, h.bed, nowS); if (extra.length) h.extra = extra; }
  if (harvests.length) { next = next === garden ? structuredClone(garden) : next; laySacks(next, harvests, nowS); }
  if (!worked.length) return { error: climateRefused || 'farm-bed-action' };
  const played = body.game !== undefined ? { kind, full: recordPlay(next, who, kind, day) } : null;
  let strain = null, crossLost = false;
  const partner = Number.isInteger(body.partner) ? garden.beds[body.partner] : null, first = garden.beds[ids[0]];
  if (body.op === 'harvest' && partner && first && body.partner !== ids[0] && partner.crop === first.crop && gardenStage(partner, nowS) === 'ripe' && harvests.length
    && crossRoll(body.mapId ?? 0, ids[0], nowS) < crossChance(harvests[0].care, partner.care ?? 0)) {
    strain = addStrain(next, first.crop, [...(first.traits ?? []), ...(partner.traits ?? [])]);
    crossLost = !strain;
  }
  return { garden:next, harvests, worked, played, strain, crossLost };
}

export function stepFarmBirds(garden, { mapId = 0, who = 'local', game }, nowS) {
  if (!validGarden(garden)) return { error: 'farm-bed-bad' };
  const w = birdsNow(mapId, nowS);
  if (!w) return { error: 'farm-birds-none' };
  if ((garden.chased ?? []).includes(w.id)) return { error: 'farm-birds-gone' };
  if (!validGame(game, 'birds')) return { error: 'farm-game-bad' };
  const next = structuredClone(garden), day = Math.floor(nowS / 86400);
  const played = { kind: 'birds', full: recordPlay(next, String(who), 'birds', day) }, chased = game.score >= .5;
  if (chased) next.chased = [...(garden.chased ?? []).filter((h) => h > w.id - BIRD_KEEP), w.id].slice(-BIRD_KEEP);
  return { garden: next, harvests: [], worked: [], played, chased };
}

export function stepFarmBurn(garden, strainId) {
  if (!validGarden(garden)) return { error: 'farm-bed-bad' };
  if (!strainOf(garden, strainId)) return { error: 'farm-strain-bad' };
  const next = structuredClone(garden);
  next.strains = next.strains.filter((s) => s.id !== strainId);
  return { garden: next, harvests: [], worked: [] };
}

export const settleGarden = (garden, mapId, nowS) => (validGarden(garden) ? settleThreats(garden, mapId, nowS, (bed, at) => gardenStage(bed, at) === 'ripe') : garden);

export const stepFarmProwl = (garden, { mapId = 0 }, nowS) => (validGarden(garden) ? stepProwl(garden, { mapId }, nowS, (bed, at) => gardenStage(bed, at) === 'ripe') : { error: 'farm-bed-bad' });

export function stepFarmPlough(garden, { beds, game, who = 'local' }, nowS) {
  if (!validGarden(garden) || !Number.isFinite(nowS) || nowS < 0) return { error: 'farm-bed-bad' };
  if (!Array.isArray(beds) || !beds.length || beds.length > PLOUGH_BEDS || new Set(beds).size !== beds.length || beds.some((i) => !Number.isInteger(i) || i < 0 || i >= FARM_BEDS)) return { error: 'farm-bed-bad' };
  if (!ploughReady(garden)) return { error: 'farm-plough-none' };
  if (!validGame(game, 'plough')) return { error: 'farm-game-bad' };
  const todo = beds.filter((i) => (garden.beds[i] ?? null) === null);
  if (!todo.length) return { error: 'farm-bed-action' };
  const next = { ...structuredClone(garden), beds: structuredClone({ ...garden.beds }) }, day = Math.floor(nowS / 86400);
  const full = (garden.plays?.day === day ? garden.plays.by?.[String(who)]?.plough ?? 0 : 0) < GAMES.plough.cap;
  const care = clampCare(1 + (full ? careBonus(game.score) : 0));
  for (const i of todo) next.beds[i] = { crop: null, grown: 0, tick: nowS, wetUntil: 0, care };
  const played = { kind: 'plough', full: recordPlay(next, String(who), 'plough', day) };
  return { garden: next, harvests: [], worked: todo, played };
}
