// @ts-check
// BUNNYFALL consent (RP2): the game's half of reachLaw.js. chatSafetyHost.js makes one and hands `reach` to every
// online link (directed asks, online.js `_directedIn`), the social state (party invites, friend requests), dice
// contests (rp/rolls/rpRolls.js) and touch effects (scenes/touchFx.js). Requests held while Busy or AFK are named in
// one chat line when the status ends (`check`, also called by rp/rpProfileHost.js when the status is set).
import { getPref } from '../ui/uiPrefs.js';
import { t } from '../ui/textManager.js';
import { mayReach, REACH_PREF, REACH_HOLD_STATUSES } from './reachLaw.js';

export const REACH_HELD_MAX = 12;

const heldText = (/** @type {string} */ kind, /** @type {string} */ name) => {
  switch (kind) {
    case 'trade': return t('reach.held.trade', '{name} asked to trade', { name });
    case 'duel': return t('reach.held.duel', '{name} challenged you to a duel', { name });
    case 'wed': return t('reach.held.wed', '{name} asked to marry you', { name });
    case 'party': return t('reach.held.party', '{name} invited you to a party', { name });
    case 'friend': return t('reach.held.friend', '{name} asked to be your friend', { name });
    case 'contest': return t('reach.held.contest', '{name} challenged you to a contest', { name });
    case 'touch': return t('reach.held.touch', '{name} made a gesture at you', { name });
    case 'page': return t('reach.held.page', '{name} handed you a page', { name });
    default: return '';
  }
};

/**
 * @param {{ hears: (sub: string|null) => boolean, friends?: () => any, status: () => number, prefs?: () => unknown,
 *   say: (text: string) => void }} o
 */
export function createReach({ hears, friends = () => null, status, prefs = () => getPref(REACH_PREF), say }) {
  /** @type {Map<string, { kind: string, name: string }>} */
  const held = new Map();
  let holding = false;
  const isFriend = (/** @type {string} */ sub) => { const f = friends(); return !!f && typeof f.has === 'function' && f.has(sub); };

  /** Names what was held once the status no longer holds. True when it said something. */
  const check = () => {
    holding = REACH_HOLD_STATUSES.includes(Number(status()));
    if (holding || !held.size) return false;
    const rows = [...held.values()];
    held.clear();
    const list = rows.slice(0, REACH_HELD_MAX).map((r) => heldText(r.kind, r.name)).filter(Boolean).join('; ');
    const more = rows.length - Math.min(rows.length, REACH_HELD_MAX);
    say(more > 0
      ? t('reach.held.lineMore', 'While you were busy or away: {list}; and {n} more.', { list, n: more })
      : t('reach.held.line', 'While you were busy or away: {list}.', { list }));
    return true;
  };

  /**
   * @param {string} kind @param {string|null|undefined} sub @param {string} [name]
   * @param {{ quiet?: boolean }} [opt] quiet: only asking, as when a list is shown again; nothing is noted as held
   */
  const reach = (kind, sub, name = '', opt = {}) => {
    if (holding) check();
    const v = mayReach(kind, sub ?? null, { hears, isFriend, prefs: prefs(), status: Number(status()) });
    if (v === 'held' && !opt.quiet) {
      holding = true;
      const key = `${kind}|${sub || name}`;
      if (!held.has(key) && held.size < 4 * REACH_HELD_MAX) held.set(key, { kind, name: String(name || t('reach.someone', 'Someone')) });
    }
    return v;
  };

  return { reach, check, held: () => held.size };
}
