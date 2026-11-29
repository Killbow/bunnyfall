// The town bulletin board: the location name heads a message box, with the first rumor the mill considers fit
// for a sign under it.

import { MOBILE_NPC_ACTIVATION_DISTANCE, TOO_FAR_AWAY_TEXT } from '../player/activate.js';
import { RSC, TOKEN_TEXT } from '../formats/textRsc.js';

export const BULLETIN_BOARD_ACTIVATION_DISTANCE = MOBILE_NPC_ACTIVATION_DISTANCE;

// The too-far text is shared from src/player/activate.js and re-exported here.
export { TOO_FAR_AWAY_TEXT };

const text = (s) => ({ formatting: TOKEN_TEXT, text: s, x: 0, y: 0 });
const justifyCenter = () => ({ formatting: RSC.JustifyCenter, text: '', x: 0, y: 0 });
// NewLineOffset is the same byte as NewLine, which closes a row.
const newLineOffset = () => ({ formatting: RSC.NewLine, text: '', x: 0, y: 0 });

// With a rumor, a blank line separates the heading from it. With none, the box shows the location name alone.
/**
 * @param {string} locationName
 * @param {Array|null} message
 * @returns {Array}
 */
export function bulletinBoardTokens(locationName, message) {
  const tokens = [justifyCenter(), text(locationName ?? ''), justifyCenter()];
  if (message != null) {
    tokens.push(newLineOffset(), text(''), newLineOffset());
    tokens.push(...message);
  }
  return tokens;
}

// The leading row is the empty starter label, which has no height, so it is dropped.
// The blank rows the news separator makes stay.
/** @param {(tokens:Array) => Array<{text:string, center:boolean}>} rowsOf */
export function bulletinBoardRows(locationName, message, rowsOf) {
  const rows = rowsOf(bulletinBoardTokens(locationName, message));
  if (rows.length && rows[0].text === '') rows.shift();
  return rows;
}
