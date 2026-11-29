// Electron raises did-start-navigation before will-navigate, so only a navigation that loads the game switches.
'use strict';

// Must equal the game origin app/main.cjs handleDagger serves.
const GAME_PAGES = 'dagger://game/';

/**
 * @param {{ isMainFrame?: boolean, isSameDocument?: boolean, url?: string } | null | undefined} navigation
 * @returns {boolean}
 */
function switchesReadyGame(navigation) {
  if (!navigation?.isMainFrame) return false;
  if (navigation.isSameDocument) return false;
  return typeof navigation.url === 'string' && navigation.url.startsWith(GAME_PAGES);
}

module.exports = { GAME_PAGES, switchesReadyGame };
