import { ABILITIES, PHYSICAL_SKILLS, abilityById } from './registry.js';
import { utilityProfile } from './utilityProfiles.js';
import { racialKey } from './racialProfiles.js';
import { pageHas, pageParam } from '../../platform/pageQuery.js';
import { isOnlinePage } from '../../platform/onlineLane.js';
import { contentOn } from '../../mods/contentOff.js';

export const COMBAT_PREVIEW_PRESET = 'combat-preview';
// R6.4 (D14e): abilities run online behind the `combatAbilities` content switch; offline they stay a preview (?abilities
// or the Combat Preview test character).
export const abilitiesEnabled = () => contentOn('combatAbilities')
  && (isOnlinePage() || pageHas('abilities') || pageParam('test') === COMBAT_PREVIEW_PRESET);

const VERSION = 1;
const loads = new WeakMap();
export const abilityLoad = (entity) => loads.get(entity) ?? 0;
// The save block's size bound (R6.5): at most MAX_LEARNED ids of at most 128 characters (about 66 KB), far inside the
// account service's SAVE_MAX_BYTES (4 MB); the save judge reads nothing else of the block.
export const MAX_LEARNED = 512;
const ID = /^(?:weapon|combination|racial|utility)(?:\.[a-z0-9-]+){2,5}$|^utility\.[a-z0-9-]+$/;

function trainedFor(entity, ability) {
  if (ability.category === 'utility') return !!utilityProfile(ability.id)
    && PHYSICAL_SKILLS.some(id => Number.isFinite(entity?.skills?.[id]) && entity.skills[id] >= ability.rank);
  if (ability.race) return racialKey(entity) === ability.race;
  return ability.skills.every(id => Number.isFinite(entity?.skills?.[id]) && entity.skills[id] >= ability.rank);
}

function savedIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.slice(0, MAX_LEARNED).filter(id => id !== 'utility.skyward-ascent' && typeof id === 'string' && id.length <= 128 && ID.test(id)))];
}

/** The saved ids a character's skills (and race) reach today: what an online save may keep (R6.5). */
const trainedIds = (entity, ids) => ids.filter(id => { const ability = abilityById(id); return !!ability && trainedFor(entity, ability); });

// R6.5: online, the learned set is recomputed from the character's skills (and race) on every restore: a saved id the
// skills do not reach is dropped, so a forged list unlocks nothing and a lowered skill (Skill Swap, a reset) relocks.
// Offline the saved list stands as before (the preview keeps what it learned). The restore runs after the skills.
export function restoreAbilityProgress(entity, block, enabled = abilitiesEnabled(), online = isOnlinePage()) {
  loads.set(entity, abilityLoad(entity) + 1);
  if (block?.version === VERSION) {
    const ids = savedIds(block.learned);
    entity.combatAbilities = { version: VERSION, learned: online ? trainedIds(entity, ids) : ids };
  } else delete entity.combatAbilities;
  if (enabled) syncAbilityUnlocks(entity);
}

export function syncAbilityUnlocks(entity) {
  if (!entity) return [];
  const block = entity.combatAbilities;
  const learned = new Set(block?.learned ?? []);
  const added = [];
  for (const ability of ABILITIES) {
    if (learned.has(ability.id) || !trainedFor(entity, ability)) continue;
    learned.add(ability.id);
    added.push(ability.id);
  }
  if (added.length) entity.combatAbilities = { version: VERSION, learned: [...learned].slice(-MAX_LEARNED) };
  return added;
}

export function saveAbilityProgress(entity, online = isOnlinePage()) {
  if (abilitiesEnabled()) syncAbilityUnlocks(entity);
  const block = entity?.combatAbilities;
  if (block?.version !== VERSION) return null;
  const ids = savedIds(block.learned);
  return { version: VERSION, learned: online ? trainedIds(entity, ids) : ids };
}

export const learnedAbility = (entity, id) => entity?.combatAbilities?.learned.includes(id) === true;
