// @ts-check
// BUNNYFALL: Legend ranks (src/net/legendLaw.js). A character earns Legend 1 to 10 one at a time, by finishing that
// chapter of The Legend of the Bay once its gate is reached. The rank lives on the character's Renown track
// (renown_tracks.legend); players.legend_best is the highest rank any of the account's characters reached, which grants
// the Legend titles (titles.js titlesHeld). Migration 0262.

import { LEGEND_MAX, legendGateXp, legendRankOf } from '../../src/net/legendLaw.js';
import { renownCharacterOk } from './renownTracks.js';
import { progressRefusal } from './progress.js';

const int = (/** @type {unknown} */ v) => (Number.isSafeInteger(Number(v)) ? Number(v) : 0);

/**
 * Raises the seated character's Legend rank to `chapter`, only when it holds chapter - 1 and its Renown XP has reached
 * the chapter's gate.
 * @param {{ db: any }} ctx @param {any} player @param {{ character?: unknown, chapter?: unknown }} ask
 */
export async function claimLegendChapter({ db }, player, { character, chapter } = {}) {
  if (!player?.handle) return { error: 'legend-guest' };
  if (typeof character !== 'string' || !renownCharacterOk(character)) return { error: 'legend-character' };
  if (!Number.isSafeInteger(chapter) || /** @type {number} */ (chapter) < 1 || /** @type {number} */ (chapter) > LEGEND_MAX) return { error: 'legend-chapter' };
  const n = /** @type {number} */ (chapter);
  const seat = await progressRefusal(db, player.id, { named: true, character });
  if (seat) return seat;
  // Both statements read the track as it stands: the rank moves only from n - 1 with the gate met, and the account's
  // best follows only when this batch moved it.
  const [moved] = await db.batch([
    db.prepare('UPDATE renown_tracks SET legend = ?3 WHERE player = ?1 AND char_id = ?2 AND legend = ?3 - 1 AND xp >= ?4 RETURNING legend')
      .bind(player.id, character, n, legendGateXp(n)),
    db.prepare('UPDATE players SET legend_best = MAX(legend_best, ?2) WHERE id = ?1 AND (SELECT legend FROM renown_tracks WHERE player = ?1 AND char_id = ?3) = ?2')
      .bind(player.id, n, character),
  ]);
  if (moved?.results?.length) return { character, legend: n, rose: true };
  const row = await db.prepare('SELECT xp, legend FROM renown_tracks WHERE player = ?1 AND char_id = ?2').bind(player.id, character).first();
  const held = legendRankOf(int(row?.legend));
  if (held >= n) return { character, legend: held, rose: false, repeat: true };
  if (held !== n - 1) return { error: 'legend-order', legend: held };
  return { error: 'legend-gate', legend: held };
}

export const LEGEND_STATUS = Object.freeze({ 'legend-guest': 403, 'legend-character': 400, 'legend-chapter': 400, 'legend-order': 409, 'legend-gate': 409, 'progress-seat': 403, 'trade-held': 403 });
