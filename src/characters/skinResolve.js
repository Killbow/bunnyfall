// @ts-check
// BUNNYFALL: which paperdoll skin a character wears right now. Pure: the caller gathers the situation.
import { SKIN_SITUATIONS } from '../net/skinLaw.js';

/** @typedef {import('../net/skinLaw.js').SkinSituation} SkinSituation */
/** @typedef {{ beast: boolean, swim: boolean, ride: boolean, drawn: boolean, rest: boolean, inside: boolean, dungeon: boolean, town: boolean, night: boolean }} Situation */

/** First true key in the global order (beast first), whether or not a rule is set for it. @param {Situation} s @returns {'beast'|SkinSituation|null} */
export function matchedSituation(s) {
  if (s.beast) return 'beast';
  for (const k of SKIN_SITUATIONS) if (s[k]) return k;
  return null;
}

/**
 * Beast form never maps to a skin. Otherwise: a hand pick, the first matching rule, the default look, the
 * account's worn skin, the usual paperdoll. Ids no longer in `approved` are skipped.
 * @param {{ situation: Situation, rules: Record<string, string>, defaultSkin: string|null, accountWorn: string|null, approved: Set<string>, hand?: string|null }} a
 * @returns {{ id: string|null, why: 'beast'|SkinSituation|'hand'|'default'|'account'|'usual' }}
 */
export function resolveSkin({ situation, rules, defaultSkin, accountWorn, approved, hand }) {
  if (situation.beast) return { id: null, why: 'beast' };
  if (hand !== undefined) return { id: hand, why: 'hand' };
  for (const k of SKIN_SITUATIONS) {
    const id = rules[k];
    if (situation[k] && id && approved.has(id)) return { id, why: k };
  }
  if (defaultSkin && approved.has(defaultSkin)) return { id: defaultSkin, why: 'default' };
  if (accountWorn && approved.has(accountWorn)) return { id: accountWorn, why: 'account' };
  return { id: null, why: 'usual' };
}
