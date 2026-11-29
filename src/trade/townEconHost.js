// @ts-check
import { createTownEcon } from './townEcon.js';
import { createTownEconBook, parseTownCommand, townAuditLines } from '../net/townEconBook.js';
import { dayTurnMs } from '../net/dayTurn.js';
import { isEconTown } from '../net/townEconLaw.js';
import { accountTowns, accountRefusalText } from '../net/accountClient.js';
import { appStorage } from '../platform/appStorage.js';

export const MARKET_BANDS_MAX = 4096;

/** @param {{ online: () => boolean, townOf: (mapId: number) => any, seatAt: (mapId: number) => any, seats: () => (any[]|null), raidedAt: (px: number, py: number) => boolean, nowMs: () => number, locAt?: (x: number, y: number) => any, portLanes?: () => (ReadonlyArray<{ a: { px: number, py: number }, b: { px: number, py: number } }> | null), door?: any, storage?: any, chapters?: any, clockHeard?: () => boolean, seatsHeard?: () => boolean, onBandsReady?: () => void, regionHere?: () => (number|null) }} host */
export function createTownEconHost({ locAt = () => null, portLanes = () => null, storage = appStorage(), door = undefined, chapters = null,
  clockHeard = () => true, seatsHeard = () => true, onBandsReady = () => {}, regionHere = () => null, ...reading }) {
  const towns = door !== undefined ? door : reading.online() ? accountTowns({ fetch: (u, i) => globalThis.fetch(u, i), storage }) : null;
  const book = towns ? createTownEconBook({ door: towns, storage, me: towns.me, isTownPixel: (x, y) => isEconTown(locAt(x, y)?.locationType), relayNowS: () => (clockHeard() ? Math.floor(reading.nowMs() / 1000) : null), turnMs: dayTurnMs() }) : null;
  let laneCounts = null;
  const lanesAt = (/** @type {number} */ px, /** @type {number} */ py) => {
    if (!laneCounts) {
      let lanes = null;
      try { lanes = portLanes(); } catch { lanes = null; }
      if (!lanes?.length) return 0;
      laneCounts = new Map();
      for (const l of lanes) for (const p of [l.a, l.b]) { const k = `${p.px},${p.py}`; laneCounts.set(k, (laneCounts.get(k) ?? 0) + 1); }
    }
    return laneCounts.get(`${px},${py}`) ?? 0;
  };
  const econ = createTownEcon({ ...reading, players: (mapId) => book?.shareOf(mapId) ?? 0, patronsIn: (region) => chapters?.patronsIn(region) ?? [], lanesAt });
  /** @param {any} port */
  const portTown = (port) => {
    if (!port || port.ether || !Number.isSafeInteger(port.px) || !Number.isSafeInteger(port.py)) return null;
    const id = locAt(port.px, port.py)?.mapId;
    return id == null ? null : id >>> 0;
  };
  /** @type {Map<string, string|null>} */
  const marketBands = new Map();
  let bandsReady = false;
  const ready = () => {
    if (bandsReady) return true;
    if (!book || !book.heard || !seatsHeard()) return !book;
    bandsReady = true;
    marketBands.clear();
    setTimeout(() => { try { onBandsReady(); } catch { } }, 0);
    return true;
  };
  return Object.assign(econ, {
    book,
    /**
     * @param {any} town
     * @param {number} day
     */
    marketBandOf(town, day) {
      if (!ready()) return econ.bandOf(town?.mapId);
      const k = `${town?.mapId >>> 0}:${day}`;
      if (!marketBands.has(k)) {
        if (marketBands.size >= MARKET_BANDS_MAX) marketBands.delete(/** @type {string} */ (marketBands.keys().next().value));
        marketBands.set(k, econ.bandOf(town?.mapId));
      }
      return marketBands.get(k) ?? null;
    },
    /**
     * @param {unknown} text
     * @param {(line: string) => void} say
     */
    command(text, say) {
      const cmd = parseTownCommand(text);
      if (!cmd) return false;
      if ('error' in cmd) { say(cmd.error); return true; }
      if (!towns?.strike) { say(accountRefusalText('towns-closed')); return true; }
      if (cmd.op === 'strike') {
        towns.strike(cmd.key).then((r) => say(r?.ok ? `Town ${cmd.key} is struck from the registry (${r.data?.reports ?? 0} reports).` : accountRefusalText(r?.error)), () => say(accountRefusalText('server')));
        return true;
      }
      towns.audit(regionHere()).then((r) => {
        if (!r?.ok) { say(accountRefusalText(r?.error)); return; }
        for (const line of townAuditLines(r.data, (x, y) => locAt(x, y)?.mapId)) say(line);
      }, () => say(accountRefusalText('server')));
      return true;
    },
    /** @param {any} port */
    exchangeAt: (port) => { const id = portTown(port); return id == null ? null : econ.exchangeOf(id); },
    /** @param {any} port */
    bandAt: (port) => { const id = portTown(port); return id == null ? null : econ.bandOf(id); },
    /** @param {any} port */
    seaDeal: (port) => (book && portTown(port) != null ? book.seaDeal(port.px, port.py) : false),
    /** @param {unknown} r */
    keepWatch: (r) => book?.keepWatch(r) ?? false,
    /** @param {unknown} mapId */
    witness(mapId) {
      if (!book || !reading.online() || mapId == null || !Number.isFinite(Number(mapId))) return false;
      const id = Number(mapId) >>> 0;
      const t = reading.townOf(id);
      if (!t || !isEconTown(t.type)) return false;
      book.witness({ map: id, px: t.px, py: t.py, region: t.region, location: t.location });
      return true;
    },
  });
}
