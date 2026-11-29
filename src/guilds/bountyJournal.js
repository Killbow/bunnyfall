// @ts-check
// Imports nothing, so any lazy chunk can reach it without an import cycle.

/** @type {{ abandon: (id:string) => boolean, share: (id:string) => boolean, canShare: (id:string) => boolean } | null} */
let _journal = null;
export function setBountyJournal(j) { _journal = j && typeof j === 'object' ? j : null; }

export const BOUNTY_QUEST_PREFIX = 'bounty:';
export const isBountyQuestId = (id) => typeof id === 'string' && id.startsWith(BOUNTY_QUEST_PREFIX);
const bare = (id) => String(id).slice(BOUNTY_QUEST_PREFIX.length);

export function abandonBountyQuest(id) {
  if (!isBountyQuestId(id) || !_journal) return false;
  try { return !!_journal.abandon(bare(id)); } catch { return false; }
}
export function shareBountyQuest(id) {
  if (!isBountyQuestId(id) || !_journal) return false;
  try { return !!_journal.share(bare(id)); } catch { return false; }
}
export function bountyQuestShareable(id) {
  if (!isBountyQuestId(id) || !_journal) return false;
  try { return !!_journal.canShare(bare(id)); } catch { return false; }
}
