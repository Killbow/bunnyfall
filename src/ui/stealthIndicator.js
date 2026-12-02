import { foeHostile } from '../characters/encounters.js';
import { t } from './textManager.js';

export const STEALTH_HIDDEN = 'hidden';
export const STEALTH_DETECTED = 'detected';

export function foeDetectsLocalPlayer(foe) {
  return foeHostile(foe)
    && foe.ai.targetIsLocalPlayer !== false
    && foe.ai.detected === true;
}

export function stealthIndicatorState({ sneaking = false, crouching = false, foes = [] } = {}) {
  if (!sneaking && !crouching) return null;
  return (foes ?? []).some(foeDetectsLocalPlayer) ? STEALTH_DETECTED : STEALTH_HIDDEN;
}

export function stealthIndicatorLabel(state) {
  if (state === STEALTH_HIDDEN) return t('hud.stealth.hidden', 'Hidden');
  if (state === STEALTH_DETECTED) return t('hud.stealth.detected', 'Detected');
  return '';
}
