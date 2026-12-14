// @ts-check
// BUNNYFALL consent (RP2): one answer to "may this account ask me this?" for every request, prompt and touch effect
// another player can put on my screen. A block refuses everything (chatSafetyHost.js keeps the list); each kind can
// also be taken from everyone, from friends only, or from nobody (the pref `reachPrefs`); and while my RP status is
// Busy or AFK a request that would be allowed is held: not shown, and named in one line when the status ends
// (reachHost.js). Refusals are silent to the sender, whose ask lapses on its own clock, as a block's does.

// The kinds a player can choose about, in the order the settings list them.
export const REACH_KINDS = Object.freeze(['trade', 'duel', 'wed', 'party', 'friend', 'contest', 'touch', 'page']);
export const REACH_CHOICES = Object.freeze(['all', 'friends', 'none']);
export const REACH_PREF = 'reachPrefs';
// RP statuses that hold requests: Busy (4) and AFK (5) in rpProfileLaw.js RP_STATUSES.
export const REACH_HOLD_STATUSES = Object.freeze([4, 5]);

/** The player's choice for one kind; anything unknown reads as everyone. @param {unknown} prefs @param {string} kind */
export function reachChoice(prefs, kind) {
  const v = prefs && typeof prefs === 'object' ? /** @type {any} */ (prefs)[kind] : undefined;
  return REACH_CHOICES.includes(v) ? v : 'all';
}

/** The prefs with one kind set, keeping only known kinds and choices. @param {unknown} prefs @param {string} kind @param {string} choice */
export function withReachChoice(prefs, kind, choice) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const k of REACH_KINDS) { const c = k === kind ? choice : reachChoice(prefs, k); if (REACH_CHOICES.includes(c) && c !== 'all') out[k] = c; }
  return out;
}

/**
 * The answer for one request. `yes` shows it; `blocked` and `declined` drop it; `held` drops it and names it later.
 * @param {string} kind a REACH_KINDS entry, or a kind only a block can refuse (such as 'card')
 * @param {string|null} sub the sender's account as the relay stamped it, or null when nobody named one
 * @param {{ hears?: ((sub: string|null) => boolean)|null, isFriend?: ((sub: string) => boolean)|null, prefs?: unknown, status?: number }} me
 * @returns {'yes'|'blocked'|'declined'|'held'}
 */
export function mayReach(kind, sub, me) {
  const s = typeof sub === 'string' && sub ? sub : null;
  if (me.hears && !me.hears(s)) return 'blocked';
  if (!REACH_KINDS.includes(kind)) return 'yes';
  const choice = reachChoice(me.prefs, kind);
  if (choice === 'none') return 'declined';
  if (choice === 'friends' && !(s && me.isFriend?.(s))) return 'declined';
  if (REACH_HOLD_STATUSES.includes(Number(me.status))) return 'held';
  return 'yes';
}

/** Whether a directed frame asks something of me, rather than carrying a session I already took up. @param {string} kind @param {any} d */
export function askOf(kind, d) {
  if (!d || typeof d !== 'object') return false;
  if (kind === 'trade' || kind === 'duel' || kind === 'wed') return d.k === 'ask';
  return kind === 'page';
}
