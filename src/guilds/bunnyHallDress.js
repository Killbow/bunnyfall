// @ts-check
import { crownHallPlan } from '../world/crownHall.js';
import { heraldryOf } from '../net/heraldryLaw.js';
import { bunnyHallArms, bunnyGuildOfKey } from './bunnyGuilds.js';
import { bannerKeyOf } from './hallBanners.js';

/**
 * @param {any[]} people
 * @param {string | null | undefined} key
 * @param {(o: number[], d: number[], max: number) => number} ray
 */
export function bunnyHallInterior(people, key, ray) {
  const guild = key ? bunnyGuildOfKey(key) : null;
  const clerk = guild ? (people ?? []).find((pn) => pn?.bunnyClerk === key) : null;
  const heraldry = guild ? heraldryOf(bunnyHallArms(guild.factionId)) : null;
  if (!clerk || !heraldry) return [];
  const plan = crownHallPlan(clerk, ray);
  return (plan?.banners ?? []).map((b, i) => ({ ...b, key: bannerKeyOf(heraldry), heraldry, phase: i * 1.7 }));
}
