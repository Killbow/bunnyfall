// @ts-check
// BUNNYFALL: the Legend host. Holds the seated character's Legend rank (from the token mint, legendAdopt), starts
// the next chapter's quest file once its gate is reached, and claims a finished chapter's rank from the account
// service (/v1/legend/chapter). Online only; installed once by the online world (src/net/onlineWorld.js).

import { t } from '../../ui/textManager.js';
import { LEGEND_MAX, legendChapterOpen, legendRankOf, legendTitlesFor } from '../../net/legendLaw.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { TITLE_TEXT } from '../../ui/playerBadge.js';
import { questFileFor } from '../../quests/index.js';
import { setLegendFinished, setLegendRoomKey } from './legendBus.js';

export const LEGEND_CHECK_MS = 60_000;

/** The quest file slug of chapter n: LG01 to LG10. */
export const legendQuestSlug = (/** @type {number} */ n) => `LG${String(n).padStart(2, '0')}`;

/** @type {{ character: string|null, legend: number|null }} */
const _held = { character: null, legend: null };
/** @type {(() => string|null)|null} */
let _characterOf = null;
/** @type {(() => void)|null} */
let _check = null;

/** The seated character's rank as the last token mint said it; null until one has. */
export function legendHeld() {
  const c = _characterOf?.() ?? null;
  return c && _held.character === c ? _held.legend : null;
}

/** Called with each token mint's answer (`legend`), for the character the mint named. */
export function legendAdopt(/** @type {unknown} */ legend) {
  if (!Number.isSafeInteger(legend)) return;
  const c = _characterOf?.() ?? null;
  if (!c) return;
  const n = legendRankOf(legend);
  // A rank only rises for the same character: a mint minted before a claim must not take it back.
  if (_held.character === c && _held.legend !== null && n <= _held.legend) return;
  _held.character = c;
  _held.legend = n;
  _check?.();
}

/**
 * @param {{ chapter: (character: string, n: number) => Promise<any>, character: () => string|null,
 *   xp: () => number|null, machine: () => any, questLists?: () => any, say: (text: string) => void,
 *   online: () => boolean, room?: () => string|null, every?: (fn: () => void, ms: number) => any }} o
 */
export function installLegendHost({ chapter, character, xp, machine, say, online, room = () => null, every = (fn, ms) => globalThis.setInterval?.(fn, ms) }) {
  _characterOf = character;
  setLegendRoomKey(room);

  /** A finished chapter whose claim did not reach the service, tried again on each check. @type {number|null} */
  let pending = null;

  // The account service's rank decides which chapter is next, not the quest log: a helper who finished a chapter
  // below its gate, or a chapter replayed after a lost claim, starts again from the top once the gate is reached.
  const running = (/** @type {any} */ m, /** @type {string} */ slug) => [...(m?.quests?.values?.() ?? [])]
    .some((q) => q.questName === slug && !q.questComplete && !q.questTombstoned);

  // A running chapter keeps the script it was saved with, so a copy older than its quest file is ended here and the
  // file starts again from the top. A copy is older when it casts a guide as a Questor (chapters 1 to 3 first did,
  // and a Questor binds to whichever NPC the player clicked last) or lacks a message the file has: a message added to
  // a chapter file therefore restarts every running copy of it.
  const retireStale = (/** @type {any} */ m, /** @type {string} */ slug) => {
    const said = Object.keys(questFileFor(slug)?.messages ?? {});
    for (const q of [...(m?.quests?.values?.() ?? [])]) {
      if (q.questName !== slug || q.questComplete || q.questTombstoned) continue;
      const questor = [...(q.resources?.values?.() ?? [])].some((r) => r?.isPerson && (r.isQuestor || /^questor$/i.test(String(r.factionTableKey ?? ''))));
      const held = new Set([...(q.messages?.keys?.() ?? [])].map(String));
      const stale = questor || (held.size > 0 && said.some((id) => !held.has(id)));
      if (!stale) continue;
      try { m.tombstoneQuest(q); } catch (e) { console.warn(`[legend] ${slug} could not be retired: ${/** @type {any} */ (e)?.message ?? e}`); }
    }
  };

  // Starts the next chapter's quest once its gate is reached, if that chapter has a quest file switched on and is not
  // already running.
  const check = () => {
    if (!online()) return;
    if (pending !== null) { const n = pending; pending = null; void claim(n); return; }
    const held = legendHeld();
    const total = xp();
    if (held === null || !Number.isSafeInteger(total)) return;
    const n = legendChapterOpen(/** @type {number} */ (total), held);
    if (!n) return;
    const slug = legendQuestSlug(n);
    const m = machine();
    if (!m || !questFileFor(slug)) return;
    retireStale(m, slug);
    if (running(m, slug)) return;
    try {
      m.startQuestByName(slug);
    } catch (e) { console.warn(`[legend] ${slug} did not start: ${/** @type {any} */ (e)?.message ?? e}`); }
  };
  _check = check;
  every(check, LEGEND_CHECK_MS);

  const claim = async (/** @type {number} */ n) => {
    const c = character();
    if (!online() || !c) { say(t('legend.offline', 'Legend ranks are earned online. Finish this chapter while signed in.')); return; }
    const r = await chapter(c, n);
    if (!r?.ok) {
      say(accountRefusalText(r?.error));
      // Only a refusal that may pass later is tried again; a gate or order refusal means this chapter was played early.
      if (!String(r?.error ?? '').startsWith('legend-') && r?.error !== 'progress-seat') pending = n;
      return;
    }
    const rank = legendRankOf(r.data?.legend);
    if (_held.character !== c || (_held.legend ?? 0) < rank) { _held.character = c; _held.legend = rank; }
    if (r.data?.rose !== true) return;
    const title = legendTitlesFor(rank).filter((id) => !legendTitlesFor(rank - 1).includes(id)).map((id) => /** @type {Record<string, string>} */ (TITLE_TEXT)[id] ?? id)[0];
    say(title
      ? t('legend.roseTitled', 'Legend {n} of {max}. You may now wear the title {title}.', { n: rank, max: LEGEND_MAX, title })
      : t('legend.rose', 'Legend {n} of {max}.', { n: rank, max: LEGEND_MAX }));
    check();
  };
  setLegendFinished((n) => { void claim(n); });
}
