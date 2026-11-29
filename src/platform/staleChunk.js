export const STALE_CHUNK_MESSAGES = Object.freeze([
  'Failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'Importing a module script failed',
  'Unable to preload CSS',
]);

export function isStaleChunk(err) {
  const text = String(err?.message ?? err ?? '');
  return STALE_CHUNK_MESSAGES.some((m) => text.toLowerCase().includes(m.toLowerCase()));
}

export const RELOAD_KEY = 'dagger:stale-chunk-reload';

export const STALE_CHUNK_TEXT =
  'This page is from an older version of the game. '
  + 'Reloading did not load the new one. Try a hard refresh (Ctrl-Shift-R, or Cmd-Shift-R on a Mac).';

export const STALE_CHUNK_IN_PLAY_TEXT = 'The game was updated. Reload to see the enemies.';
export const STALE_CHUNK_IN_PLAY_SECONDS = 12;

export function staleChunkAction(err, { reloaded = false } = {}) {
  if (!isStaleChunk(err)) return 'rethrow';
  return reloaded ? 'explain' : 'reload';
}
