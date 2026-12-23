// @ts-check
// BUNNYFALL: Devotion put into the world: the Pray row at a temple's priest and at a Witches' Coven, the household
// shrine, the altar window and temple work. One line in bootWorld (scenes/world.js) creates it.
import { bindDevotion, devotionState, devotionNow, prayTo, workFor, hallWorkFor } from './devotionState.js';
import { HALL_WORK } from '../../net/hallWorkLaw.js';
import { hallWorkRowLabel, hallWorkWords, hallWorkGained, hallWorkLow, hallWorkDayFull } from './hallWorkWords.js';
import { DIVINES, PRINCES } from '../../net/devotionLaw.js';
import { contentOn } from '../../mods/contentOff.js';
import { devotionWords as W } from './devotionWords.js';
import { openDevotionWindow } from '../../ui/devotionWindow.js';
import { openTempleWork } from '../../ui/templeWorkWindow.js';
import { MORE_DECOR_PIECES } from '../../world/homeDecorMore.js';

export const SHRINE_MODEL = MORE_DECOR_PIECES.find((p) => p.id === 'shrine')?.model ?? -1;

/** @param {{ playerEntity: any, say?: (line: string) => void, saved?: () => void, now?: () => number }} w */
export function createDevotionWiring(w) {
  bindDevotion(w.playerEntity, w.now);
  /** @type {any} */
  let open = null;
  const said = (line) => w.say?.(line);
  const finish = (god, score) => {
    const r = workFor(god, score);
    w.saved?.();
    open?.redraw?.();
    if (r.why === 'counted') return W.workGained(score, r.gained);
    if (r.why === 'notPatron') return W.workNoPatron(score);
    if (r.why === 'dayFull') return W.workDayFull(score);
    return W.workLow(score);
  };
  const altar = (gods, title, tend) => {
    if (!contentOn('devotion')) return;
    open?.close?.('replaced');
    open = openDevotionWindow({
      gods, title, state: devotionState, now: devotionNow, said,
      pray: (god) => { const r = prayTo(god); if (r.ok) w.saved?.(); return r; },
      tend: tend ? (god) => { openTempleWork({ god, finish: (score) => finish(god, score) }); } : null,
      onClose: () => { open = null; },
    });
  };
  const row = (gods, title, tend) => (contentOn('devotion') ? {
    label: () => W.row(),
    open: () => { altar(gods, title, tend); return { dispatched: true }; },
  } : null);
  const hallWork = (kind) => {
    openTempleWork({ game: HALL_WORK[kind].game, words: hallWorkWords(kind), finish: (score) => {
      const r = hallWorkFor(kind, score);
      w.saved?.();
      if (r.why === 'counted') return hallWorkGained(score, r.uses, /** @type {number} */ (r.skill));
      if (r.why === 'dayFull') return hallWorkDayFull(score);
      return hallWorkLow(score);
    } });
  };
  return {
    /** A Fighters or Mages Guild's work row (scenes/worldModes.js guild window hooks). @param {'fighters' | 'mages' | null} kind */
    hallRow: (kind) => (kind && HALL_WORK[kind] && contentOn('devotion') ? { label: () => hallWorkRowLabel(kind), open: () => { hallWork(kind); return { dispatched: true }; } } : null),
    /** A shopkeeper's work row (trade/shopRows.js), as the shop rows take it. */
    shopRow: () => (contentOn('devotion') ? { label: hallWorkRowLabel('shop'), onOpen: () => hallWork('shop') } : null),
    /** A temple priest's row for its Divine (scenes/worldModes.js guild window hooks). @param {string | null | undefined} divine */
    templeRow: (divine) => (divine && DIVINES.includes(divine) ? row([divine], W.templeTitle(divine), true) : null),
    /** A Witches' Coven's row: the Princes. */
    covenRow: () => row([...PRINCES], W.covenTitle(), false),
    /** A placed household shrine opens the Princes' altar; true when the piece was one. @param {any} piece */
    useShrine: (piece) => {
      if (!contentOn('devotion') || piece?.storage || Number(piece?.model) !== SHRINE_MODEL) return false;
      altar([...PRINCES], W.shrineTitle(), false);
      return true;
    },
  };
}
