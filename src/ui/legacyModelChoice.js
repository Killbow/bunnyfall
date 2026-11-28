// @ts-check
import { LevelingChoiceScreen } from './levelingChoice.js';
import { MODELS, NO_LINEAGE } from '../systems/legacy/family.js';
import { legacySettings } from '../systems/legacy/settings.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { t } from './textManager.js';

export const LEGACY_MODEL_TEXT = Object.freeze({ title: 'HOW WILL YOUR LINE ENDURE?', lines: Object.freeze(['Choose your family’s way with death.', 'It cannot be changed later.']) });
export const LEGACY_MODEL_FACE = Object.freeze({
  eyebrow: 'A new house',
  title: 'How will your line endure?',
  lead: 'Your character founds a family. Choose its way with death. It cannot be changed later.',
  pick: 'Choose',
  hint: 'Click one · up/down and Enter · 1 or 2',
});
export const LEGACY_CHOICE_FACE = Object.freeze({
  eyebrow: 'A new character',
  title: 'Will your line endure?',
  lead: 'Found a house and choose how it meets death, or play without one. It cannot be changed later.',
  pick: 'Choose',
  hint: 'Click one · up/down and Enter · 1, 2 or 3',
});
export const LEGACY_CHOICE_TEXT = Object.freeze({ title: 'WILL YOUR LINE ENDURE?', lines: Object.freeze(['Found a house and choose its way with death,', 'or play without one. It cannot be changed later.']) });
export const LEGACY_MODEL_TAGS = Object.freeze({ [MODELS.enduring]: 'Not permadeath', [MODELS.bloodline]: 'Permadeath', [NO_LINEAGE]: 'Classic' });

export const BLOODLINE_ONLINE_LINE = 'Online, a death is final on every device.';

export function legacyModelOptions({ online = isOnlinePage(), tollShare = legacySettings().tollShare } = {}) {
  const pct = Math.round(tollShare * 100);
  return Object.freeze([
    Object.freeze({ id: MODELS.enduring, title: 'Enduring', locked: false, lockNote: null, lines: Object.freeze([
      t('legacy.model.enduring.cost', 'A death is not the end, but it costs years.'),
      `Arkay takes ${pct}% of a lifespan for every road back,`,
      t('legacy.model.enduring.passOn', 'and when the span is spent the mantle passes on'),
      t('legacy.model.enduring.heir', 'to an heir. Elders may pass it on at any time.'),
    ]) }),
    Object.freeze({ id: MODELS.bloodline, title: 'Bloodline', locked: false, lockNote: null, lines: Object.freeze([
      t('legacy.model.bloodline.final', 'A death is final. An heir takes your place:'),
      t('legacy.model.bloodline.kin', 'a sibling, a child or a newborn of your blood.'),
      t('legacy.model.bloodline.recover', 'They may recover what you lost from your remains.'),
      t('legacy.model.bloodline.ends', 'With no one left, the line ends.'),
      ...(online ? [BLOODLINE_ONLINE_LINE] : []),
    ]) }),
    ...(online ? [Object.freeze({ id: NO_LINEAGE, title: t('legacy.model.noLineage', 'No lineage'), locked: false, lockNote: null, lines: Object.freeze([
      t('legacy.model.none.always', 'No house, no heirs: death works as it always has.'),
    ]) })] : []),
  ]);
}

export const legacyModelScreen = (onAnswer, { online = isOnlinePage() } = {}) => new LevelingChoiceScreen(onAnswer, {
  options: legacyModelOptions({ online }), text: online ? LEGACY_CHOICE_TEXT : LEGACY_MODEL_TEXT,
  faceText: online ? LEGACY_CHOICE_FACE : LEGACY_MODEL_FACE, faceTags: LEGACY_MODEL_TAGS, stacked: online,
});
