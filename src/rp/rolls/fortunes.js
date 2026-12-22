// @ts-check
// BUNNYFALL RP-ROLLS: fortunes. "Have your fortune read" at a temple's service popup and in the tavern keeper's rows;
// FORTUNE_PRICE gold, one spread per in-game day per character (kept in the character's save), shown in the parchment
// window (ui/rp/fortuneWindow.js) and, online, shared to local chat with a button or /fortune share. No effect on play.
import { registerModSaveData } from '../../saves/modSaveData.js';
import { worldMinutes } from '../../world/worldTick.js';
import { MINUTES_PER_DAY } from '../../world/gameDate.js';
import { addGoldPieces, goldPiecesOf } from '../../items/inventory.js';
import { contentOn } from '../../mods/contentOff.js';
import { t } from '../../ui/textManager.js';
import { arcanumOf, drawSpread, SPREAD_SIZE } from './arcana.js';
import { openFortuneWindow } from '../../ui/rp/fortuneWindow.js';

export const FORTUNE_PRICE = 10;
export const FORTUNE_VENDOR = 'RpFortunes';
export const FORTUNE_ROW_CODE = 'KeyO';

/** @typedef {{ day: number, cards: string[], where: 'tavern'|'temple' }} Spread */
/** @type {Spread|null} */
let last = null;

/** @param {any} rec @returns {Spread|null} */
export function spreadOf(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.day) || !Array.isArray(rec.cards)) return null;
  const cards = rec.cards.filter((/** @type {unknown} */ id) => typeof id === 'string' && arcanumOf(id));
  if (cards.length !== SPREAD_SIZE || new Set(cards).size !== SPREAD_SIZE) return null;
  return { day: rec.day, cards, where: rec.where === 'temple' ? 'temple' : 'tavern' };
}

registerModSaveData(FORTUNE_VENDOR, {
  newSaveData: () => ({}),
  getSaveData: () => (last ? { ...last, cards: [...last.cards] } : {}),
  restoreSaveData: (rec) => { last = spreadOf(rec); },
});

export const fortunesOn = () => contentOn('fortunes');
export const fortuneDay = () => Math.floor(worldMinutes() / MINUTES_PER_DAY);
/** Today's spread, or null when none has been read today. */
export const todaysSpread = () => (last && last.day === fortuneDay() ? last : null);

/** @type {((text: string) => boolean)|null} */
let shareHook = null;
/** Online, rpRolls.js gives the window a way to post the spread to local chat. @param {((text: string) => boolean)|null} fn */
export function setFortuneShare(fn) { shareHook = fn; }

/** The one line the spread is shared as, an action line (`/me`) in local chat. @param {Spread} s */
export function spreadShareText(s) {
  const [a, b, c] = s.cards.map((id) => arcanumOf(id)?.name() ?? '?');
  return t('rp.fortune.shareLine', 'has their fortune read: {past} for the past, {present} for the present, {future} for the future.', { past: a, present: b, future: c });
}

/** @returns {string|null} the reason sharing failed, or null when it went */
export function shareSpread() {
  const s = todaysSpread();
  if (!s) return t('rp.fortune.noneToday', 'You have not had your fortune read today. A temple priest or a tavern keeper will read the cards for {price} gold.', { price: FORTUNE_PRICE });
  if (!shareHook) return t('rp.fortune.shareOffline', 'Your fortune can be shared only when you are online.');
  return shareHook(spreadShareText(s)) ? null : t('rp.fortune.shareFailed', "Couldn't post that to chat. Try again in a moment.");
}

/** Opens the reading: today's spread if there is one, else the offer to draw (paid from `entity`'s purse).
 *  @param {{ entity: any, where: 'tavern'|'temple', rand?: () => number }} o */
export function openFortune({ entity, where, rand = Math.random }) {
  if (!fortunesOn()) return null;
  return openFortuneWindow({
    where,
    price: FORTUNE_PRICE,
    spread: () => todaysSpread(),
    canShare: () => !!shareHook,
    share: () => shareSpread(),
    draw: () => {
      if (todaysSpread()) return null;
      if (goldPiecesOf(entity) < FORTUNE_PRICE) return t('rp.fortune.poor', 'You cannot pay the {price} gold the reader asks.', { price: FORTUNE_PRICE });
      addGoldPieces(entity, -FORTUNE_PRICE);
      last = { day: fortuneDay(), cards: drawSpread(rand), where };
      return null;
    },
  });
}

/** The tavern keeper's row, beside guilds/bunnyServices.js bunnyTavernRows. The tavern window has closed by the time
 *  the row runs. @param {{ entity: any }} o */
export function fortuneTavernRows({ entity }) {
  if (!fortunesOn()) return [];
  const label = todaysSpread()
    ? t('rp.fortune.rowRead', 'O - Your fortune (read today)')
    : t('rp.fortune.row', 'O - Have your fortune read ({price} gold)', { price: FORTUNE_PRICE });
  return [{ code: FORTUNE_ROW_CODE, label, action: () => { Promise.resolve().then(() => openFortune({ entity, where: 'tavern' })).catch(() => {}); } }];
}

/** The temple popup's row (ui/guildServiceWindow.js `fortune` hook): a dispatch that opens the reading. Null when the
 *  piece is off. @param {{ entity: any }} o */
export function fortuneTempleHook({ entity }) {
  if (!fortunesOn()) return null;
  return () => (openFortune({ entity, where: 'temple' }) ? { dispatched: true } : null);
}
export const fortuneTempleLabel = () => t('rp.fortune.templeRow', 'Have your fortune read');

/** /fortune [share]: opens today's reading (or says there is none), or shares it; answers lines for the chat.
 *  @param {string} rest */
export function fortuneCommand(rest) {
  if (!fortunesOn()) return [t('rp.fortune.off', 'Fortunes are switched off on this server.')];
  const word = String(rest ?? '').trim().toLowerCase();
  if (word === 'share') { const why = shareSpread(); return why ? [why] : []; }
  const s = todaysSpread();
  if (!s) return [t('rp.fortune.noneToday', 'You have not had your fortune read today. A temple priest or a tavern keeper will read the cards for {price} gold.', { price: FORTUNE_PRICE })];
  if (openFortuneWindow({ where: s.where, price: FORTUNE_PRICE, spread: () => todaysSpread(), draw: null, canShare: () => !!shareHook, share: () => shareSpread() })) return [];
  const names = s.cards.map((id) => arcanumOf(id)?.name() ?? '?');
  return [t('rp.fortune.todayLine', "Today's cards: {past} (past), {present} (present), {future} (future). /fortune share posts them to local chat.", { past: names[0], present: names[1], future: names[2] })];
}

/** @param {Spread|null} s */
export function _setFortuneForTests(s) { last = s; }
