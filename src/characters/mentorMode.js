import { partyThreatLevel } from './encounterLevel.js';

// Party level: in a party, enemies and loot are built for the party's level. The player is never scaled: the old
// mentor profile (stats, skills, gear, health and damage taken cut to a partner's level) was never switched on and is
// gone (fix plan R7, STA-09). `_mentor` stays null; a few gates that still read it never close.

export function groupReferenceLevel(levels) {
  const ls = (levels ?? []).map(Number).filter((l) => Number.isFinite(l) && l >= 1);
  if (!ls.length) return null;
  return ls.length / ls.reduce((a, l) => a + 1 / l, 0);
}

export function partyLevel(ownLevel, partnerLevels) {
  return partyThreatLevel([ownLevel, ...(partnerLevels ?? [])]);
}

export function refreshMentor(entity, partnerLevels, enabled = true) {
  if (!entity) return null;
  entity._mentor = null;
  const was = entity._partyLevel ?? null;
  const next = enabled ? partyLevel(entity.level ?? 1, partnerLevels) : null;
  entity._partyLevel = next;
  if (next != null && was !== next) return 'on';
  if (was != null && next == null) return 'off';
  return null;
}

export const effectiveLevel = (entity) => entity?._partyLevel ?? entity?.level ?? 1;

export function mentorStatusText(entity) {
  const p = entity?._partyLevel;
  if (p == null) return 'No party level. Enemies and loot are built for your own level.';
  return `Party level ${p}: enemies and loot are built for the party level. Your own character is unchanged.`;
}
