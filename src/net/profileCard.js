// @ts-check
// The card carries no name, title, or glyphs: the relay supplies those from the signed identity token.
// Nothing on the card is vouched for; it is the answering player's own word about their character.
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { liveStat, maxFatigue, FATIGUE_MULTIPLIER } from '../characters/statMods.js';
import { composeLook } from './remotePlayers.js';
import { validCard, CARD_LEVEL_MAX, CARD_STAT_MAX, CARD_VITAL_MAX } from './wire.js';

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(Number.isFinite(v) ? v : lo)));

export function composeCard(entity) {
  const e = entity ?? {};
  return validCard({
    level: clampInt(e.level ?? 1, 1, CARD_LEVEL_MAX),
    attrs: STAT_KEYS_ORDER.map((k) => clampInt(liveStat(e, k), 0, CARD_STAT_MAX)),
    vitals: [
      clampInt(e.maxHealth ?? 0, 0, CARD_VITAL_MAX),
      clampInt(maxFatigue(e) / FATIGUE_MULTIPLIER, 0, CARD_VITAL_MAX),
      clampInt(e.maxMagicka ?? 0, 0, CARD_VITAL_MAX),
    ],
    look: composeLook(e),
  });
}

export const CARD_WAIT_MS = 3000;
export const CARD_ANSWER_MS = 2000;
export const CARD_ANSWER_ASKERS_MAX = 64;

export function createCardAnswerGate({ intervalMs = CARD_ANSWER_MS, max = CARD_ANSWER_ASKERS_MAX } = {}) {
  const last = new Map();
  return {
    pass(askerId, now) {
      if (typeof askerId !== 'string' || !askerId || !Number.isFinite(now)) return false;
      const at = last.get(askerId);
      if (at != null && now - at < intervalMs) return false;
      last.delete(askerId);
      if (last.size >= max) last.delete(last.keys().next().value);
      last.set(askerId, now);
      return true;
    },
    size: () => last.size,
  };
}
