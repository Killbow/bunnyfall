// @ts-check
import { isEconTown, townKeyOf, townProsperity, townShopFactor, townTipOf, townDayOf, townBandOf, townExchangeFactors, TOWN_SALE_MODES } from '../net/townEconLaw.js';
import { bailiwickOf, seatTipOf } from '../net/townSeatLaw.js';

/** @param {{ online: () => boolean, townOf: (mapId: number) => ({ name: string, px: number, py: number, region: number, type: number }|null|undefined), seatAt: (mapId: number) => any, seats: () => (any[]|null), raidedAt: (px: number, py: number) => boolean, nowMs?: () => number, players?: (mapId: number) => number, patronsIn?: (region: number) => any[], lanesAt?: (px: number, py: number) => number }} host */
export function createTownEcon(host) {
  const nowMs = host.nowMs ?? (() => Date.now());
  /** @param {unknown} mapId */
  const readingOf = (mapId) => {
    if (!host.online() || mapId == null || !Number.isFinite(Number(mapId))) return null;
    const id = Number(mapId) >>> 0;
    const town = host.townOf(id);
    if (!town || !isEconTown(town.type)) return null;
    const key = townKeyOf(town.px, town.py);
    const seat = host.seatAt(id) ?? null;
    const raided = host.raidedAt(town.px, town.py) === true;
    const players = host.players?.(id) ?? 0;
    const lanes = host.lanesAt?.(town.px, town.py) ?? 0;
    const day = townDayOf(nowMs());
    const at = (d) => townProsperity({ key, type: town.type, day: d, seat, raided, players, lanes });
    return { id, town, key, seat, raided, players, lanes, p: at(day), prevOf: () => at(day - 1) };
  };
  /** @type {Map<number, () => any>} */
  const tipFns = new Map();
  return {
    /** @param {unknown} mapId */
    prosperityOf: (mapId) => readingOf(mapId)?.p ?? null,
    /** @param {unknown} mapId */
    bandOf(mapId) { const r = readingOf(mapId); return r ? townBandOf(r.p) : null; },
    /** @param {unknown} mapId */
    exchangeOf(mapId) { const r = readingOf(mapId); return r ? townExchangeFactors(r.p) : null; },
    shopFactor(/** @type {any} */ b, /** @type {string} */ mode, seatFactor = 1) {
      const r = readingOf(b?.townMapId);
      if (r) return townShopFactor(r.p, mode, seatFactor);
      if (TOWN_SALE_MODES.includes(mode)) return Math.min(1, seatFactor);
      return mode === 'Buy' || mode === 'Repair' ? seatFactor : 1;
    },
    /** @param {unknown} mapId */
    tipAt(mapId) {
      const r = readingOf(mapId);
      if (!r) {
        const seat = host.online() && mapId != null && Number.isFinite(Number(mapId)) ? host.seatAt(Number(mapId) >>> 0) : null;
        return seat ? seatTipOf(seat, nowMs()) : null;
      }
      const seats = host.seats();
      const area = r.seat || seats == null ? undefined : bailiwickOf(seats, r.town.region, [r.town.px, r.town.py]);
      return townTipOf({ name: r.town.name, p: r.p, prev: r.prevOf(), raided: r.raided, players: r.players, seat: r.seat, area, patrons: host.patronsIn?.(r.town.region) ?? [], lanes: r.lanes }, nowMs());
    },
    /** @param {unknown} mapId */
    tipFnAt(mapId) {
      if (!host.online() || mapId == null || !Number.isFinite(Number(mapId))) return null;
      const id = Number(mapId) >>> 0;
      if (!isEconTown(host.townOf(id)?.type) && !host.seatAt(id)) return null;
      let f = tipFns.get(id);
      if (!f) tipFns.set(id, (f = () => this.tipAt(id)));
      return f;
    },
  };
}
