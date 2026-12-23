// @ts-check
// "Read the Stars": the sign of the date, the moons' phases, and three quiet lines of reading. Pure and decorative;
// the same for everyone on the same game date.
import { t } from '../../ui/textManager.js';
import { dateFromClassicMinutes, birthSignName, dayName, monthName, dayOfYear, lunarPhaseFractionsFromMinutes } from '../../world/gameDate.js';

/**
 * How much of a moon is lit. `fraction` runs 0..8 with 0 new and 4 full; waxing lights the right, waning the left.
 * @param {number} fraction
 * @returns {{ lit: number, side: 'right' | 'left' | 'none' }}
 */
export function moonLit(fraction) {
  const f = ((fraction % 8) + 8) % 8;
  const lit = (1 - Math.cos((f / 8) * 2 * Math.PI)) / 2;
  if (f === 0 || f === 4) return { lit, side: 'none' };
  return { lit, side: f < 4 ? 'right' : 'left' };
}

/** The sign's line, by month. */
const SIGN_LINES = [
  () => t('royal.read.sign0', 'The candles stand in their ring, and the old words wait to be spoken.'),
  () => t('royal.read.sign1', 'Two lights lean together, and a kindness comes by the long road.'),
  () => t('royal.read.sign2', 'The crown keeps its watch; what is asked of you is steadiness.'),
  () => t('royal.read.sign3', 'A small spark climbs the staff, and a question wants answering.'),
  () => t('royal.read.sign4', 'The hood is drawn; much is kept quiet, and it is well kept.'),
  () => t('royal.read.sign5', 'The Steed runs the dark road, and the road is longer than it looks.'),
  () => t('royal.read.sign6', 'The stair climbs gently; one step is enough for tonight.'),
  () => t('royal.read.sign7', 'The blade stands upright and unbloodied, and that is its finest hour.'),
  () => t('royal.read.sign8', 'The gown spreads like river light; grace is owed and will be repaid.'),
  () => t('royal.read.sign9', 'The Tower leans toward the wind and does not fall.'),
  () => t('royal.read.sign10', 'The many arms rise; something old stirs, and it is not unfriendly.'),
  () => t('royal.read.sign11', 'The key turns without a sound, and a door you forgot stands open.'),
];

/** Masser's line, by its phase bucketed into 8 (0 new, 4 full). */
const MASSER_LINES = [
  () => t('royal.read.masser0', 'Masser is dark tonight; begin nothing loud.'),
  () => t('royal.read.masser1', 'Masser shows a thin silver rim, a promise only just begun.'),
  () => t('royal.read.masser2', 'Masser rises half-bright; courage comes easily to those who walk.'),
  () => t('royal.read.masser3', 'Masser swells toward the full, and small hopes grow with it.'),
  () => t('royal.read.masser4', 'Masser burns full and plain; nothing hides from it.'),
  () => t('royal.read.masser5', 'Masser begins to wane; set down what you carried too long.'),
  () => t('royal.read.masser6', 'Masser hangs half-spent, and the evening is for mending.'),
  () => t('royal.read.masser7', 'Masser is a last pale thread; rest, and let it pass.'),
];

/** Secunda's lines: three wordings for each of the 8 phases, chosen by the day of the year. */
const SECUNDA_LINES = [
  [
    () => t('royal.read.secunda00', 'Secunda is unseen, and the small hours keep their counsel.'),
    () => t('royal.read.secunda01', 'Secunda has hidden her face; the stars do the talking.'),
    () => t('royal.read.secunda02', 'No Secunda tonight; even the shadows rest.'),
  ],
  [
    () => t('royal.read.secunda10', 'Secunda is a sliver of rose-gold, new on the horizon.'),
    () => t('royal.read.secunda11', 'A fine curve of Secunda; a promise kept will soon bear fruit.'),
    () => t('royal.read.secunda12', 'Secunda lifts her thin lamp, and the night forgives a little.'),
  ],
  [
    () => t('royal.read.secunda20', "Secunda stands half-lit, a lantern held at arm's length."),
    () => t('royal.read.secunda21', 'Half of Secunda shines, and half is for tomorrow.'),
    () => t('royal.read.secunda22', 'Secunda divides the sky evenly, as a fair judge would.'),
  ],
  [
    () => t('royal.read.secunda30', 'Secunda gathers light, almost whole and almost glad.'),
    () => t('royal.read.secunda31', 'Secunda grows round; what you planted is taking root.'),
    () => t('royal.read.secunda32', 'Nearly full, Secunda leans over the rooftops to see.'),
  ],
  [
    () => t('royal.read.secunda40', 'Secunda is full, and the road is bright enough to read by.'),
    () => t('royal.read.secunda41', 'A full Secunda: say the thing you have been saving.'),
    () => t('royal.read.secunda42', 'Secunda is round and rose, and every window shines back at her.'),
  ],
  [
    () => t('royal.read.secunda50', 'Secunda wanes, and a fond thing is let go gently.'),
    () => t('royal.read.secunda51', 'Her light thins on the right; the tide of the night goes out.'),
    () => t('royal.read.secunda52', 'Secunda slips from fullness, unhurried and unashamed.'),
  ],
  [
    () => t('royal.read.secunda60', 'Secunda is half gone, a door left ajar.'),
    () => t('royal.read.secunda61', 'A waning half of Secunda; the lamp is turned low.'),
    () => t('royal.read.secunda62', 'Secunda keeps only half her glow, and keeps it well.'),
  ],
  [
    () => t('royal.read.secunda70', 'Secunda is a last curved thread, soon to be mended.'),
    () => t('royal.read.secunda71', 'A faint Secunda, hardly more than a held breath.'),
    () => t('royal.read.secunda72', 'Secunda fades toward her dark; the cycle starts again.'),
  ],
];

const bucket = (/** @type {number} */ f) => Math.floor((((f % 8) + 8) % 8) + 0.5) % 8;

/**
 * The reading for a game date. The same for everyone on the same date.
 * @param {number} gameMinutes
 */
export function skyReading(gameMinutes) {
  const date = dateFromClassicMinutes(gameMinutes);
  const { masser, secunda } = lunarPhaseFractionsFromMinutes(gameMinutes);
  const sign = ((date.month % 12) + 12) % 12;
  const pick = ((dayOfYear(date) % 3) + 3) % 3;
  // The date is the day, not the hour; the phase in the lines is the one at dawn so the whole day reads alike.
  const dawn = lunarPhaseFractionsFromMinutes(Math.floor(gameMinutes / 1440) * 1440);
  return {
    sign,
    signName: birthSignName(date),
    date: t('royal.read.date', '{day}, {n} {month}, 3E{year}', { day: dayName(date), n: date.day + 1, month: monthName(date), year: date.year }),
    masser: { fraction: masser, ...moonLit(masser) },
    secunda: { fraction: secunda, ...moonLit(secunda) },
    lines: [SIGN_LINES[sign](), MASSER_LINES[bucket(dawn.masser)](), SECUNDA_LINES[bucket(dawn.secunda)][pick]()],
  };
}
