// @ts-check
// How far a quest's place lies from the player, for the Quests window: the travel map's own reckoning (careful
// travel, as the map's default) on foot and on horseback, and the compass heading. The world host builds one with
// makeQuestTravel and hands it to the window as `questTravel`.

import { calculateTravelTime, travelDays } from '../../travel/travel.js';
import { t } from '../textManager.js';

const MINUTES_PER_HOUR = 60;

/** Compass heading in degrees, 0 north and clockwise, from map pixels (y grows southward). */
export function headingDeg(from, to) {
  const deg = Math.atan2(to.x - from.x, -(to.y - from.y)) * 180 / Math.PI;
  return (deg + 360) % 360;
}

const POINTS = () => [t('quest.travel.n', 'north'), t('quest.travel.ne', 'north-east'), t('quest.travel.e', 'east'), t('quest.travel.se', 'south-east'),
  t('quest.travel.s', 'south'), t('quest.travel.sw', 'south-west'), t('quest.travel.w', 'west'), t('quest.travel.nw', 'north-west')];
export const compassWord = (deg) => POINTS()[Math.round(deg / 45) % 8];

/** A span of travel in plain words: "3 hours", "2 days". */
export function spanWords(minutes) {
  if (minutes < 24 * MINUTES_PER_HOUR) {
    const hrs = Math.max(1, Math.round(minutes / MINUTES_PER_HOUR));
    return t('quest.travel.hours', '{h, plural, one {# hour} other {# hours}}', { h: hrs });
  }
  return t('quest.travel.days', '{d, plural, one {# day} other {# days}}', { d: travelDays(minutes) });
}

/**
 * @param {{ placePixel: (regionName: string, name: string) => ({ x: number, y: number } | null),
 *   playerPixel: () => ({ x: number, y: number } | null), climateAt: (x: number, y: number) => number }} o
 * @returns {(find: { regionName: string, locationName: string }) => ({ words: string, short: string, deg: number, footMinutes: number, horseMinutes: number } | null)}
 */
export function makeQuestTravel({ placePixel, playerPixel, climateAt }) {
  const memo = new Map();
  return (find) => {
    if (!find?.locationName) return null;
    const from = playerPixel();
    const to = placePixel(find.regionName, find.locationName);
    if (!from || !to) return null;
    const key = `${from.x},${from.y}>${to.x},${to.y}`;
    if (memo.has(key)) return memo.get(key);
    if (from.x === to.x && from.y === to.y) { memo.set(key, null); return null; }
    const foot = calculateTravelTime(from, to, { speedCautious: true }, climateAt).minutes;
    const horse = calculateTravelTime(from, to, { speedCautious: true, hasHorse: true }, climateAt).minutes;
    const deg = headingDeg(from, to);
    const dir = compassWord(deg);
    const out = {
      deg, footMinutes: foot, horseMinutes: horse,
      short: t('quest.travel.short', '{span} {dir}', { span: spanWords(horse), dir }),
      words: t('quest.travel.long', 'About {horse} {dir} by horse, {foot} on foot', { horse: spanWords(horse), dir, foot: spanWords(foot) }),
    };
    if (memo.size > 200) memo.clear();
    memo.set(key, out);
    return out;
  };
}
