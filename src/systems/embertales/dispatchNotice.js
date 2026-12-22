// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): THE HOLIDAY DISPATCH. The featured note at the top of Notices of the
// Realm (ui/realmFeatured.js) that opens the chapter: what the courier brought back from Cromwark, where to find him, and
// when Sentinel's garrison decides. It names no winner while the vote runs. Shown only while `quests.embertales` is on.
import { registerFeaturedNotice } from '../../ui/realmFeatured.js';
import { t } from '../../ui/textManager.js';

export const DISPATCH_ID = 'embertales-3-dispatch';

/** The deadline in the reader's own words: a day and month, from the account service's end time in seconds. */
export const dispatchDate = (/** @type {number} */ endsAt, locale = undefined) => (endsAt > 0
  ? new Date(endsAt * 1000).toLocaleDateString(locale, { day: 'numeric', month: 'long' }) : '');

/** The line under the dispatch: the vote's deadline while it runs, a pointer to the envoy once it is over. */
export function dispatchLine(/** @type {any} */ sentinel, locale = undefined) {
  if (!sentinel) return null;
  if (sentinel.over) return t('dispatch.voteOver', "Sentinel's garrison has made its choice. Ask the envoy at the post.");
  const date = dispatchDate(Number(sentinel.endsAt) || 0, locale);
  if (!date) return null;
  return t('dispatch.voteOpen', "Sentinel's garrison decides on {date} whether to stay at the edge of Cromwark. Until then, nobody knows.", { date });
}

registerFeaturedNotice({
  id: DISPATCH_ID,
  order: 10,
  content: 'quests.embertales',
  kicker: () => t('dispatch.kicker', 'Chapter III'),
  heading: () => t('dispatch.heading', 'The Night We Looked Up'),
  body: () => [
    t('dispatch.body1', "The shell the Great Cannon fired on Cromwark never came down. It hangs in the sky, and its shadow moves on the ground."),
    t('dispatch.body2', "A wounded courier made it back to Sentinel's post at the edge of the reach. He keeps watching the ground, not the sky."),
  ],
  line: (world) => dispatchLine(world?.sentinel ?? null),
});
