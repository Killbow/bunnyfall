import { RACES } from '../characters/races.js';
import { maxBreath } from '../characters/statMods.js';
import { hasActiveEffect } from '../magic/effects.js';
import { templeOf } from '../guilds/guildVariants.js';
import { activeMemberships } from '../guilds/guilds.js';

// The one guild whose DeepBreath override is not the identity.
const KYNARETH = templeOf('Kynareth').name;

// The math is on doubles, as DFU's runtime widens float arithmetic to double, so rank 4 with duration 45 gives 62,
// not the 63 of float32.
export function deepBreath(memberships, duration) {
  let d = duration;
  for (const m of Object.values(memberships ?? {})) {
    if (m.guild === KYNARETH) d = Math.trunc(((10 + m.rank) / 10) * d);
  }
  return d;
}

let _waterBreathingRule = null;
export function setWaterBreathingRule(fn) {
  const prev = _waterBreathingRule;
  _waterBreathingRule = typeof fn === 'function' ? fn : null;
  return prev;
}
export const isWaterBreathing = (entity) => hasActiveEffect(entity, 'waterBreathing') || !!_waterBreathingRule?.(entity);

// The 20th classic update drains one point, and an Argonian regains it on a roll of 1.
export function breathStep(entity, submerged, state, roll = () => Math.floor(Math.random() * 2)) {
  if (submerged && !isWaterBreathing(entity)) {
    // Also true for an old save that has no currentBreath field.
    if (!entity.currentBreath) {
      entity.currentBreath = deepBreath(activeMemberships(entity), maxBreath(entity));
    }
    if (state.tally > 18) {
      --entity.currentBreath;
      if (entity.raceId === RACES.Argonian && roll() === 1) ++entity.currentBreath;
      state.tally = 0;
    } else {
      ++state.tally;
    }
    if (entity.currentBreath <= 0) {
      entity.currentBreath = 0;
      return 'drowned';
    }
  } else {
    entity.currentBreath = 0;
  }
  return null;
}
