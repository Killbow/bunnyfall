// @ts-check
// A kit enemy's name in the player's language: one t() line per file (the catalog's `bestiary.enemy.*`), else the
// file's own English name. tools/bestiary.test.mjs checks every file has its line. Card: tools/codex/cards/bestiary-kit-overview.md.
import { t } from '../ui/textManager.js';
import { registry } from './registry.js';

/** @type {Readonly<Record<string, () => string>>} */
export const KIT_NAME_TEXT = Object.freeze({
  'magebreaker-sentinel': () => t('bestiary.enemy.magebreakerSentinel', 'Magebreaker Sentinel'),
  rattler: () => t('bestiary.enemy.rattler', 'Rattler'),
  'sir-aldric-the-drowned': () => t('bestiary.enemy.sirAldric', 'Sir Aldric the Drowned'),
});

/** A kit enemy's name by id, slug or file; null for an id that is no kit file. @param {number|string|any} of */
export function kitEnemyName(of) {
  const f = typeof of === 'number' ? registry.byId(of) : typeof of === 'string' ? registry.bySlug(of) : of;
  return f ? (KIT_NAME_TEXT[f.slug]?.() ?? f.name) : null;
}
