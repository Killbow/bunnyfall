// @ts-check
// The overland trade host: builds the desk's ctx from the live world when a Wagonwright's "Trade goods" row is pressed,
// hears the nearby cities' rumors and opens the Trade window. The Wagonwright doubles as the Trade Manager in every
// yard town and, in cities, as the Trade Administrator.
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { YARD_TOWN_TYPES } from '../../world/merchantYards/merchantYards.js';
import { STORAGE_CONTEXT } from '../../travel/horseCartLaw.js';
import { wagonKgFor } from '../../travel/wagonKinds.js';
import { worldMinutes } from '../../world/worldTick.js';
import { hudRenown } from '../../ui/hudRenown.js';
import { goldPiecesOf } from '../../items/inventory.js';
import { createTradeWindow, levelUpText } from '../../ui/tradeWindow.js';
import { t } from '../../ui/textManager.js';
import { climateKeyOf } from './landGoods.js';
import { buildRegionGraph, regionCost } from './regionGraph.js';
import { rumorsOf, RUMOR_REACH_PX } from './tradeMarket.js';
import { rumorForTown } from './townRumors.js';
import { tradeBook, pointsEarned } from './tradeBook.js';
import { buyGoods, sellGoods } from './tradeDesk.js';
import { setWagonReach } from './cargoLock.js';
import { tradeView } from './tradeView.js';

const PROSPERITY_DEFAULT = 50;

/** The live host's rumor reader, set by createTradeHost, so a town's residents can reach it. @type {{ rumorFor: (town: { mapId: number, px: number, py: number }, day: number) => any, hear: (r: { city: number, goodId: string, demand: number, day: number }) => void } | null} */
let current = null;
/** @param {{ mapId: number, px: number, py: number }} town @param {number} day */
export const townRumorFor = (town, day) => current ? current.rumorFor(town, day) : undefined;
/** @param {{ city: number, goodId: string, demand: number, day: number }} r */
export const hearTownRumor = (r) => current?.hear(r);

/**
 * @typedef {{ name: string, px: number, py: number, region: number, type: number }} TownRow
 * @param {{
 *   politicAt: (x: number, y: number) => number,
 *   climateAt: (px: number, py: number) => number,
 *   towns: () => Map<number, TownRow>,
 *   entity: () => any,
 *   wagon: () => any,
 *   prosperityOf?: (mapId: number) => (number|null),
 *   show: (win: any) => void,
 *   say?: (text: string) => void,
 * }} deps `wagon` is the Horse Cart and Cargo runtime while the mod is on (hccRuntimeOn), else null.
 */
export function createTradeHost(deps) {
  /** @type {{ townsIn: Map<number, number>, cities: { mapId: number, px: number, py: number, name: string }[] } | null} */
  let places = null;
  /** @type {Map<number, Set<number>> | null} */
  let graph = null;
  let win = null;

  /** Yard-town counts and cities, from the town list (cheap: a town's residents read the cities for rumors). */
  function placesOf() {
    if (places) return places;
    /** @type {Map<number, number>} */
    const townsIn = new Map();
    const cities = [];
    for (const [mapId, tw] of deps.towns()) {
      if (!/** @type {readonly number[]} */ (YARD_TOWN_TYPES).includes(tw.type)) continue;
      townsIn.set(tw.region, (townsIn.get(tw.region) ?? 0) + 1);
      if (tw.type === LOCATION_TYPES.TownCity) cities.push({ mapId, px: tw.px, py: tw.py, name: tw.name });
    }
    return (places = { townsIn, cities });
  }
  /** The region graph and the places, the graph built once on the first open of the Trade window. */
  function worldOf() {
    graph ??= buildRegionGraph(deps.politicAt);
    return { graph, ...placesOf() };
  }
  // Crates won back from a camp load straight into the wagon only while it is in reach (itemTransfer.js planTake).
  setWagonReach(() => deps.wagon()?.canAccessWagonStorage?.(STORAGE_CONTEXT.NormalInventory)?.allowed === true);
  const prosperity = (/** @type {number} */ mapId) => {
    const p = deps.prosperityOf?.(mapId);
    return Number.isFinite(p) ? /** @type {number} */ (p) : PROSPERITY_DEFAULT;
  };
  const day = () => Math.floor(worldMinutes() / 1440);

  /** @param {any} site */
  function ctxFor(site) {
    const w = worldOf();
    const mapId = Number(site?.mapId) >>> 0;
    const tw = deps.towns().get(mapId);
    if (!tw) return null;
    const entity = deps.entity();
    const rt = deps.wagon();
    const renown = hudRenown()?.level ?? null;
    return {
      entity, book: tradeBook(), graph: w.graph, day: day(),
      town: { mapId, region: tw.region, px: tw.px, py: tw.py, climate: climateKeyOf(deps.climateAt(tw.px, tw.py)), isCity: tw.type === LOCATION_TYPES.TownCity, prosperity: prosperity(mapId) },
      modOn: !!rt,
      wagonNear: rt?.canAccessWagonStorage?.(STORAGE_CONTEXT.Trade)?.allowed === true,
      persistence: rt?.physicalPersistenceEnabled === true,
      wagonKg: wagonKgFor(entity),
      earnedPoints: pointsEarned(renown, entity?.level),
      costOf: (/** @type {number} */ r) => regionCost(w.townsIn.get(r) ?? 0),
      cityName: (/** @type {number} */ id) => deps.towns().get(id)?.name ?? t('trade.city.unknown', 'a city'),
    };
  }

  /** The rumors of every city within RUMOR_REACH_PX of this town go into the book. @param {{ px: number, py: number }} town @param {number} today */
  function hearRumors(town, today) {
    const heard = [];
    for (const c of placesOf().cities) {
      if (Math.hypot(c.px - town.px, c.py - town.py) > RUMOR_REACH_PX) continue;
      for (const r of rumorsOf(c.mapId, today, prosperity(c.mapId))) heard.push({ city: c.mapId, goodId: r.goodId, demand: r.demand, day: today });
    }
    tradeBook().hearRumors(heard, today);
  }

  /** @param {any} site the Wagon Yard's site (mapId, regionIndex, keeper) */
  function open(site) {
    if (win && !win.done) return true;
    const first = ctxFor(site);
    if (!first) return false;
    hearRumors(first.town, first.day);
    const live = () => ctxFor(site) ?? first;
    const tw = deps.towns().get(first.town.mapId);
    win = createTradeWindow({
      title: t('trade.title', 'Trade goods'),
      sub: first.town.isCity
        ? t('trade.subCity', '{keeper}, Trade Manager and Administrator · {town}', { keeper: site?.keeper?.name ?? '', town: tw?.name ?? '' })
        : t('trade.subTown', '{keeper}, Trade Manager · {town}', { keeper: site?.keeper?.name ?? '', town: tw?.name ?? '' }),
      view: () => tradeView(live()),
      purse: () => goldPiecesOf(deps.entity()),
      buy: (goodId, n) => buyGoods(live(), goodId, n),
      sell: (item, n) => {
        const res = sellGoods(live(), item, n);
        if (res.ok && res.levelUp) deps.say?.(levelUpText(res.levelUp, res.unlocked));   // BUNNYFALL: said outside the window too
        return res;
      },
      invest: (region) => { const c = live(); return c.book.invest(region, { earned: c.earnedPoints, costOf: c.costOf }); },
      withdraw: (region) => tradeBook().withdraw(region),
      onClose: () => { win = null; },
    });
    if (!win) return false;
    deps.show(win);
    return true;
  }

  current = {
    rumorFor: (town, today) => rumorForTown({ cities: placesOf().cities, town, day: today, prosperityOf: prosperity }),
    hear: (r) => tradeBook().hearRumors([r], r.day),
  };

  return { open };
}
