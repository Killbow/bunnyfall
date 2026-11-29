import { QuestJournalWindow, preloadQuestJournalArt } from './questJournal.js';
import { PlayerHistoryWindow, preloadPlayerHistoryArt } from './playerHistory.js';

/**
 * @param {object} deps
 * @returns
 */
export function charSheetHooks({
  entity, inventory = null, spellbook = null, questMessages = null, notebook = null, artDeps = null,
  currentLocationName = null, canFindPlace = null, gotoPlace = null,
  rows = null,
} = {}) {
  if (artDeps) { preloadQuestJournalArt(artDeps); preloadPlayerHistoryArt(artDeps); }
  return {
    inventory: inventory ?? undefined,
    spellbook: spellbook ?? undefined,
    logbook: (questMessages || notebook)
      ? () => new QuestJournalWindow({
        questMessages: questMessages ?? (() => []),
        notebook: notebook ?? (() => null),
        currentLocationName: currentLocationName ?? undefined,
        canFindPlace: canFindPlace ?? undefined,
        gotoPlace: gotoPlace ?? undefined,
      })
      : undefined,
    history: () => new PlayerHistoryWindow(entity),
    rows: rows ?? undefined,
  };
}
