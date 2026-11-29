// @ts-check
import { RSC, TOKEN_TEXT } from '../formats/textRsc.js';
import { createBookReaderWindow } from './bookDoor.js';
import { hallOfRecordsChapters, hallOfRecordsTitle, HALL_OF_RECORDS_EMPTY, chronicleLine, guildWords } from '../net/townSeatLaw.js';
import { heraldryOf, heraldryText } from '../net/heraldryLaw.js';
import { chapterChronicleLine } from '../net/npcChapterLaw.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { t } from './textManager.js';

export const HALL_OF_RECORDS_AUTHOR = 'the Chronicle of the Seats';
const TITLE_FONT = 5;
const text = (t) => ({ formatting: TOKEN_TEXT, text: t });
const nl = () => ({ formatting: RSC.NewLine });
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function hallOfRecordsTokens(seat, rows, zero = null, armsOf = null, chapterBook = null) {
  /** @type {any[]} */
  const out = [{ formatting: RSC.JustifyCenter }, { formatting: RSC.FontPrefix, x: TITLE_FONT }, text(hallOfRecordsTitle(seat)), nl(), nl()];
  const chapters = hallOfRecordsChapters(rows, seat, zero);
  const said = hallOfRecordsChapterLines(chapterBook);
  if (!chapters.length && !said.length) return [...out, text(HALL_OF_RECORDS_EMPTY), nl()];
  if (!chapters.length) out.push(text(HALL_OF_RECORDS_EMPTY), nl(), nl());
  for (const c of chapters) {
    if (c.heading) out.push({ formatting: RSC.JustifyCenter }, text(upper(c.heading)), nl(), nl());
    out.push({ formatting: RSC.JustifyLeft });
    for (const line of c.lines) out.push(text(line), nl(), nl());
  }
  const roll = hallOfRecordsRoll(rows, seat, armsOf);
  if (roll.length) {
    out.push({ formatting: RSC.JustifyCenter }, text(HALL_OF_RECORDS_ROLL), nl(), nl(), { formatting: RSC.JustifyLeft });
    for (const line of roll) out.push(text(line), nl(), nl());
  }
  if (said.length) {
    out.push({ formatting: RSC.JustifyCenter }, text(hallOfRecordsChaptersTitle(seat)), nl(), nl(), { formatting: RSC.JustifyLeft });
    for (const line of said) out.push(text(line), nl(), nl());
  }
  return out;
}

export const hallOfRecordsChaptersTitle = (/** @type {any} */ seat) => `The Chapters of ${REGION_NAMES[seat?.region] ?? t('hall.chapters.regionFallback', 'the Region')}`;
export function hallOfRecordsChapterLines(/** @type {any} */ chapters) {
  if (!Array.isArray(chapters?.rows)) return [];
  return chapters.rows.map((/** @type {any} */ r) => chapterChronicleLine(r, chapters.zero ?? null)).filter(Boolean);
}

export const HALL_OF_RECORDS_ROLL = 'The Roll of Arms';
export function hallOfRecordsRoll(rows, seat, armsOf = null) {
  if (typeof armsOf !== 'function') return [];
  const out = [], seen = new Set();
  for (const r of rows ?? []) {
    const line = chronicleLine(r, seat);
    if (!line) continue;
    const named = Object.values(r?.data ?? {})
      .filter((g) => g && typeof g === 'object' && typeof g.tag === 'string' && typeof g.name === 'string' && line.includes(guildWords(g)))
      .sort((a, b) => line.indexOf(guildWords(a)) - line.indexOf(guildWords(b)));
    for (const g of named) {
      const now = g.now && typeof g.now.tag === 'string' && typeof g.now.name === 'string' ? g.now : null;
      const tag = now?.tag ?? g.tag;
      if (seen.has(tag)) continue;
      seen.add(tag);
      const h = heraldryOf(armsOf(tag, now?.name ?? g.name));
      if (h) out.push(`${upper(guildWords(g))}${now ? ` (now ${guildWords(now)})` : ''}: ${heraldryText(h)}.`);
    }
  }
  return out;
}

export function hallOfRecordsBook(seat, rows, zero = null, armsOf = null, chapters = null) {
  const tokens = hallOfRecordsTokens(seat, rows, zero, armsOf, chapters);
  return { title: hallOfRecordsTitle(seat), author: HALL_OF_RECORDS_AUTHOR, pageCount: 1, getPageTokens: () => tokens };
}

export const hallOfRecordsWindow = (seat, rows, zero = null, armsOf = null, chapters = null) => createBookReaderWindow(hallOfRecordsBook(seat, rows, zero, armsOf, chapters));
