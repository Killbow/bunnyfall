// @ts-check
import { RSC, TOKEN_TEXT } from '../formats/textRsc.js';
import { createBookReaderWindow } from './bookDoor.js';

export const CHAPTER_ROLL_AUTHOR = 'the chapter\'s clerk';
const TITLE_FONT = 5;
const text = (/** @type {string} */ t) => ({ formatting: TOKEN_TEXT, text: t });
const nl = () => ({ formatting: RSC.NewLine });

/** @param {{ title: string, lines: string[] }} roll */
export function chapterRollTokens(roll) {
  /** @type {any[]} */
  const out = [{ formatting: RSC.JustifyCenter }, { formatting: RSC.FontPrefix, x: TITLE_FONT }, text(roll.title), nl(), nl(), { formatting: RSC.JustifyLeft }];
  for (const line of roll.lines) out.push(text(line), nl(), nl());
  return out;
}

/** @param {{ title: string, lines: string[] }} roll */
export function chapterRollBook(roll) {
  const tokens = chapterRollTokens(roll);
  return { title: roll.title, author: CHAPTER_ROLL_AUTHOR, pageCount: 1, getPageTokens: () => tokens };
}

export const chapterRollWindow = (/** @type {{ title: string, lines: string[] }} */ roll) => createBookReaderWindow(chapterRollBook(roll));
