// @ts-check
import { fortificationStone, minedMaterial } from './professionLaw.js';

export const FORT_TIER_DAYS = Object.freeze([2, 4, 7]);
const need = (...pairs) => Object.freeze(pairs.map(([k, n]) => Object.freeze([k, n])));
const tier = (marks, ...pairs) => Object.freeze({ marks, needs: need(...pairs) });

export const FORT_WORKS = Object.freeze([
  Object.freeze({ id: 'walls', name: 'Walls', where: 'any', tiers: Object.freeze([
    tier(1000, ['stone:cut', 400], ['plank:oak', 100]), tier(3000, ['stone:cut', 800], ['ingot:iron', 200]), tier(8000, ['stone:cut', 1600], ['ingot:steel', 200])]) }),
  Object.freeze({ id: 'gatehouse', name: 'Gatehouse', where: 'gate', tiers: Object.freeze([
    tier(2000, ['stone:cut', 300], ['ingot:iron', 200]), tier(5000, ['stone:cut', 600], ['ingot:steel', 200]), tier(12000, ['stone:cut', 1000], ['ingot:mithril', 100])]) }),
  Object.freeze({ id: 'watchtowers', name: 'Watchtowers', where: 'any', tiers: Object.freeze([
    tier(800, ['stone:cut', 200], ['plank:pine', 200]), tier(2000, ['stone:cut', 400], ['ingot:iron', 100])]) }),
  Object.freeze({ id: 'barracks', name: 'Barracks', where: 'any', tiers: Object.freeze([
    tier(1500, ['plank:oak', 300], ['ingot:iron', 100]), tier(4000, ['plank:oak', 600], ['ingot:steel', 200]), tier(9000, ['plank:teak', 800], ['ingot:mithril', 100])]) }),
  Object.freeze({ id: 'market', name: 'Market Hall', where: 'any', tiers: Object.freeze([
    tier(1000, ['plank:oak', 200], ['stone:cut', 100]), tier(2500, ['plank:cherry', 400], ['stone:cut', 200]), tier(6000, ['plank:mahogany', 400], ['metal:gold', 50])]) }),
  Object.freeze({ id: 'shrine', name: 'Shrine', where: 'any', tiers: Object.freeze([
    tier(1000, ['stone:cut', 100], ['metal:silver', 20]), tier(3000, ['stone:cut', 200], ['gem:pearl', 10])]) }),
  Object.freeze({ id: 'forge', name: 'Forge', where: 'any', tiers: Object.freeze([
    tier(1000, ['stone:cut', 200], ['ingot:iron', 100]), tier(2500, ['stone:cut', 300], ['ingot:steel', 100])]) }),
  Object.freeze({ id: 'workshop', name: 'Workshop', where: 'any', tiers: Object.freeze([
    tier(1000, ['plank:oak', 200], ['ingot:iron', 50]), tier(2500, ['plank:teak', 300], ['ingot:steel', 50])]) }),
  Object.freeze({ id: 'apothecary', name: 'Apothecary', where: 'any', tiers: Object.freeze([
    tier(1000, ['stone:cut', 100], ['plank:oak', 100]), tier(2500, ['stone:cut', 200], ['gem:pearl', 20])]) }),
  Object.freeze({ id: 'harbour', name: 'Harbor', where: 'coast', tiers: Object.freeze([
    tier(2000, ['plank:oak', 400], ['stone:cut', 200]), tier(5000, ['plank:teak', 800], ['stone:cut', 400])]) }),
]);
const BY_ID = new Map(FORT_WORKS.map((w) => [/** @type {string} */ (w.id), w]));
export const FORT_MATERIALS = Object.freeze([...new Set(FORT_WORKS.flatMap((w) => w.tiers.flatMap((t) => t.needs.map(([k]) => k))))].sort());
export const fortMaterialOk = (key) => FORT_MATERIALS.includes(key);
export const fortWork = (id) => (typeof id === 'string' ? BY_ID.get(id) ?? null : null);
export const fortMaxTier = (id) => fortWork(id)?.tiers.length ?? 0;
export const fortTierRow = (id, t) => (Number.isSafeInteger(t) && t >= 1 ? fortWork(id)?.tiers[t - 1] ?? null : null);

export const APOTHECARY_OPEN = true;
export function fortMayRaise(id, seat) {
  const w = fortWork(id);
  if (!w) return false;
  if (id === 'apothecary' && !APOTHECARY_OPEN) return false;
  if (w.where === 'gate') return seat?.tier === 'crown' || (seat?.tier === 'palace' && Number(seat?.walls ?? 0) >= 3);
  if (w.where === 'coast') return !!seat?.coastal;
  return true;
}

const isStone = (key) => minedMaterial(key)?.family === 'stone';
export function fortNeeds(id, t, { builder = false } = {}) {
  const row = fortTierRow(id, t);
  if (!row) return null;
  return { marks: row.marks, needs: row.needs.map(([k, n]) => [k, isStone(k) ? fortificationStone(n, builder) : n]) };
}
export const SIEGEWRIGHT_DAYS = 1;
export const fortStandsAt = (lastDeliveryS, t, { siegewright = false } = {}) => (Number.isFinite(lastDeliveryS) && t >= 1 && t <= 3
  ? lastDeliveryS + (FORT_TIER_DAYS[t - 1] - (siegewright ? SIEGEWRIGHT_DAYS : 0)) * 86400 : null);
export const fortWanting = (needs, held) => (needs ?? []).map(([k, n]) => [k, Math.max(0, n - Math.max(0, Number(held?.get?.(k) ?? held?.[k] ?? 0)))]);
export const fortMet = (needs, held) => fortWanting(needs, held).every(([, n]) => n === 0);

export const fortDropped = (t) => Math.max(0, Math.floor(Number(t) || 0) - 1);
export function fortsAfterCapture(forts, { fortifier = false } = {}) {
  const out = {};
  for (const [id, t] of Object.entries(forts ?? {})) out[id] = id === 'walls' && fortifier ? Math.max(0, Number(t) || 0) : fortDropped(t);
  return out;
}
export const fortsAfterSeason = (forts) => Object.fromEntries(Object.entries(forts ?? {}).map(([id, t]) => [id, fortDropped(t)]));

export const WALLS_WAVE_STEP_MS = 3000;
export const WALLS_WAVE_MIN_MS = 5000;
export const defendersWaveMs = (baseMs, walls) => Math.max(WALLS_WAVE_MIN_MS, baseMs - WALLS_WAVE_STEP_MS * Math.max(0, Math.min(3, Number(walls) || 0)));
export const GATEHOUSE = Object.freeze({ vitality: 20000, perTier: 0.5, blowShare: 0.1 });
export const gatehouseVitality = (t) => Math.round(GATEHOUSE.vitality * (1 + GATEHOUSE.perTier * Math.max(0, Math.min(3, Number(t) || 0))));
export const RAM = Object.freeze({ vitality: 3000, damage: 500, everyMs: 10000, crew: 2, crewM: 3, siegewright: 0.5 });
export const ramVitality = (siegewright = false) => Math.round(RAM.vitality * (siegewright ? 1 + RAM.siegewright : 1));
export const watchtowerShare = (t) => (t >= 2 ? 0.25 : t === 1 ? 0.5 : null);
export function towersSee(standings, { holder, defence, t }) {
  const share = watchtowerShare(t);
  if (share == null || !(Number(defence) > 0)) return [];
  const line = Number(defence) * share;
  return (standings ?? []).filter((s) => s && s.guild !== holder && Number(s.influence) >= line)
    .map((s) => ({ guild: s.guild, influence: Number(s.influence), share }))
    .sort((a, b) => b.influence - a.influence || (a.guild < b.guild ? -1 : 1));
}
export const towersText = (seatName, guildName, share) => `The Watchtowers of ${seatName} see ${guildName} past ${share <= 0.25 ? 'a quarter' : 'half'} of our defense.`;
export const barracksGuards = (t) => [0, 2, 4, 6][Math.max(0, Math.min(3, Number(t) || 0))];
export const marketHallListings = (base, t) => Math.floor(base * (1 + 0.25 * Math.max(0, Math.min(3, Number(t) || 0))) + 1e-9);
export const marketHallTitheCap = (baseCap, t) => baseCap + Math.max(0, Math.min(3, Number(t) || 0));
export const SHRINE_GATE_INFLUENCE = 50;
export const shrineStanding = (t) => Math.max(0, Math.min(2, Number(t) || 0));
export const shrineGateInfluence = (t) => SHRINE_GATE_INFLUENCE * shrineStanding(t);
export const STATION_PROFESSIONS = Object.freeze({
  forge: Object.freeze(['smithing']),
  workshop: Object.freeze(['carpentry', 'outfitting', 'masonry']),
  apothecary: Object.freeze(['alchemy', 'cooking', 'jewelcrafting']),
});
export function stationSteps(profession, forts) {
  let steps = 0;
  for (const [id, profs] of Object.entries(STATION_PROFESSIONS)) if (profs.includes(profession)) steps += Math.max(0, Number(forts?.[id] ?? 0) || 0);
  return steps;
}
export function hallStepsFor(seat, guild, profession) {
  const steps = !!guild && seat?.holder?.guild?.id === guild ? stationSteps(profession, seat.forts ?? {}) : 0;
  return { steps, seat: steps > 0 ? seat.key ?? null : null };
}
export const harbourPort = (t) => Number(t) >= 1;
export function coastalAt(px, py, isWater, port = false) {
  if (port) return true;
  if (!Number.isFinite(px) || !Number.isFinite(py) || typeof isWater !== 'function') return false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isWater(px + dx, py + dy)) return true;
  return false;
}
export const SEA_RING = 2;
export function seaBears(px, py, isSea) {
  if (typeof isSea !== 'function') return false;
  for (let dy = -SEA_RING; dy <= SEA_RING; dy++) for (let dx = -SEA_RING; dx <= SEA_RING; dx++) if (isSea(px + dx, py + dy)) return true;
  return false;
}
export const harbourPortFor = (seat, guild) => !!guild && seat?.holder?.guild?.id === guild && harbourPort(seat?.forts?.harbour ?? 0);

export const RAM_KIT_KEY = 'work:ram';
export function campSpent(camp, { won = false, gated = false } = {}) {
  let rams = 0;
  const burnt = [];
  for (const [k, n] of camp ?? []) {
    const u = Math.max(0, Math.floor(Number(n) || 0));
    if (!u) continue;
    if (k === RAM_KIT_KEY && won && gated) rams += u;
    else burnt.push([k, u]);
  }
  return { rams, burnt };
}

export const REVOLT = Object.freeze({ captainRenown: 50, rebels: 12, windowMs: 2 * 3600 * 1000 });
export const revoltDue = (standing) => Number(standing) <= 0;

export const FORT_EFFECT_WORDS = Object.freeze({
  walls: (t) => `the defenders' wave ${(WALLS_WAVE_STEP_MS / 1000) * t} s faster`,
  gatehouse: (t) => `its vitality ${gatehouseVitality(t).toLocaleString('en-US')}`,
  watchtowers: (t) => `the holder is warned when a challenger gets past ${t >= 2 ? 'a quarter' : 'half'} of its defense`,
  barracks: (t) => `${barracksGuards(t)} town guards fight for the holder`,
  market: (t) => `the town's boards list ${25 * t}% more, the Tithe's cap ${t} ${t === 1 ? 'point' : 'points'} higher`,
  shrine: (t) => `Standing +${shrineStanding(t)} a week, +${shrineGateInfluence(t)} influence for each gate felled in the region`,
  forge: (t) => `members smithing here ${t === 1 ? 'a quality step' : `${t} quality steps`} better`,
  workshop: (t) => `members' carpentry, outfitting and masonry here ${t === 1 ? 'a quality step' : `${t} quality steps`} better`,
  apothecary: (t) => `members' jewelry here ${t === 1 ? 'a quality step' : `${t} quality steps`} better, their dishes ${t === 1 ? 'half again' : t === 2 ? 'twice' : `${(2 + t) / 2} times`} the XP, their brews +${10 * t}% Potent chance`,
  harbour: () => 'a port for the holder\'s members',
});
export function fortWorkLine(id, w, { nameOf = (k, n) => `${k}`, whenOf = (ms) => new Date(ms).toISOString(), seatTier = null } = {}) {
  const work = fortWork(id);
  if (!work) return '';
  const t = Math.max(0, Number(w?.tier ?? 0) || 0);
  const head = t > 0 ? `${work.name}: tier ${t} - ${FORT_EFFECT_WORDS[id](t)}.`
    : id === 'gatehouse' && seatTier === 'crown' ? `${work.name}: standing - ${FORT_EFFECT_WORDS.gatehouse(0)}.` : `${work.name}: none raised.`;
  if (w?.building == null) return head;
  if (w.standsAt != null) return `${head} Tier ${w.building} stands ${whenOf(Number(w.standsAt) * 1000)}.`;
  const held = new Map(w.held ?? []);
  const wanted = fortWanting(w.needs ?? [], held).filter(([, n]) => n > 0).map(([k, n]) => `${n.toLocaleString('en-US')} ${nameOf(k, n)}`);
  return `${head} Raising tier ${w.building}: ${wanted.length ? `${wanted.join(', ')} still wanted` : 'every need met'}.`;
}
