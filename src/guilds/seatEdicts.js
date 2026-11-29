// @ts-check
// Seat effects run on this client's own play; what moves Drakes is bounded by the service.
import { seatShopFactor, seatArrivalNews, bailiwickOf, bountySitePixel, CURFEW, FESTIVE } from '../net/townSeatLaw.js';
import { isNight } from '../world/worldClock.js';

export const FESTIVE_FOLD = 'seat-festive';
export const FESTIVE_TEXT = 'The town is at Festival. You feel Festive.';
export const bountyPaidText = (n) => `The Bounty pays you ${n} Imperial Argents for the camp.`;
const MINUTES_A_DAY = 1440;

export const festiveMods = (keys) => ({ stats: Object.fromEntries(keys.map((k) => [k, FESTIVE.attributes])) });

export const ORC_CAMP_TEXT = 'The Orc Raids: your guild gains 50 influence at its seat in the region.';
/**
 * @param {{ seatAt: (mapId: any) => any, here: () => any, seats: () => any[], guildId: () => (string|null),
 *   minutes: () => number, regionAt: (px: number, py: number) => number, say?: (line: string, s?: number) => void,
 *   claim?: (site: string, region: number) => Promise<{ paid: number }>, onFestive?: () => void,
 *   tideAt?: (region: number) => string, orcCamp?: (site: string, region: number) => Promise<{ counted: boolean }> }} host
 */
export function createSeatEdicts(host) {
  let festiveUntil = -Infinity;
  const edictAt = (mapId) => host.seatAt(mapId)?.holder?.edict ?? null;
  const curfew = () => edictAt(host.here()) === 'curfew';
  const bailiwick = (region, pixel) => bailiwickOf(host.seats() ?? [], region, pixel);
  const bountyAt = (region, pixel) => bailiwick(region, pixel)?.holder?.edict === 'bounty';
  return {
    shopFactor: (b) => seatShopFactor(host.seatAt(b?.townMapId), host.guildId()),
    arrived(seat) {
      const news = seatArrivalNews(seat);
      if (news) host.say?.(news, 5);
      if (seat?.holder?.edict === 'festival') {
        festiveUntil = host.minutes() + FESTIVE.gameDays * MINUTES_A_DAY;
        host.say?.(FESTIVE_TEXT, 5);
        host.onFestive?.();
      }
    },
    festive: () => host.minutes() < festiveUntil,
    guardLevelBonus: (minuteOfDay) => (curfew() && isNight(((minuteOfDay % MINUTES_A_DAY) + MINUTES_A_DAY) % MINUTES_A_DAY) ? CURFEW.guardLevels : 0),
    crimeFactor: () => (curfew() ? CURFEW.crimeFactor : 1),
    bountyAt: (px, py) => bountyAt(host.regionAt(px, py), [px, py]),
    orcsAt: (px, py) => (host.tideAt?.(host.regionAt(px, py)) ?? 'calm') === 'orcs',
    async campCleared(site) {
      const pixel = typeof site === 'string' ? bountySitePixel(site) : null;
      if (!pixel || !host.claim) return 0;
      const region = host.regionAt(pixel[0], pixel[1]);
      if ((host.tideAt?.(region) ?? 'calm') === 'orcs' && host.orcCamp) {
        host.orcCamp(site, region).then((r) => { if (r?.counted) host.say?.(ORC_CAMP_TEXT, 4); }).catch(() => {});
      }
      if (!bountyAt(region, pixel)) return 0;
      const r = await host.claim(site, region).catch(() => ({ paid: 0 }));
      if (r.paid > 0) host.say?.(bountyPaidText(r.paid), 4);
      return r.paid;
    },
  };
}
