// @ts-check
// A Festival's music, banners, and lanterns, staged by each client from its own seat list; nothing goes to the
// relay or service.
import { hallBannerAnchors, BANNER_REFRESH_MS } from './hallBanners.js';
import { boardPennantAnchor } from './seatBanners.js';
import { festivalRules } from '../net/townSeatLaw.js';
import { MUSIC_ENV } from '../audio/songManager.js';

export const FESTIVAL_BANNERS_MAX = 6;
export const FESTIVAL_LANTERN_DROP_M = 0.4;
export const FESTIVAL_LANTERN_OUT_M = 0.6;

export function festivalBannerAnchors({ frames = null, tavernKeys = [], boards = [], bounty = new Set() } = {}) {
  const out = [];
  for (const k of tavernKeys) {
    const two = hallBannerAnchors(frames?.get?.(k));
    if (two && out.length + 2 <= FESTIVAL_BANNERS_MAX) out.push(...two);
  }
  boards.forEach((b, i) => {
    const a = bounty.has(i) ? boardPennantAnchor(b) : null;
    if (a && out.length < FESTIVAL_BANNERS_MAX) out.push(a);
  });
  return out;
}

export const festivalLanternsOf = (anchors) => (anchors ?? []).map((a) => [
  a.top[0] + a.out[0] * FESTIVAL_LANTERN_OUT_M, a.top[1] - FESTIVAL_LANTERN_DROP_M, a.top[2] + a.out[2] * FESTIVAL_LANTERN_OUT_M,
]);

export const festivalEnvironment = (environment, festival) => (festival === true && environment === MUSIC_ENV.City ? MUSIC_ENV.Tavern : environment);

export function createFestivalStage({ seatAt, now = () => Date.now(), version = () => 0 }) {
  /** @type {Map<any, boolean>} */
  const rules = new Map();
  let at = -Infinity, seen = -1;
  const festive = (mapId) => {
    const v = version(), t = now();
    if (v !== seen || t - at >= BANNER_REFRESH_MS) { rules.clear(); seen = v; at = t; }
    let r = rules.get(mapId);
    if (r === undefined) { r = mapId != null && festivalRules(seatAt(mapId)); rules.set(mapId, r); }
    return r;
  };
  return {
    festive,
    lanterns: (p) => (p?.festivalLanterns?.length && festive(p.homeTown) ? p.festivalLanterns : null),
  };
}
