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
  'duty-grave-warden': () => t('bestiary.enemy.dutyGraveWarden', 'Morrow the Grave-Warden'),
  'duty-weeping-bride': () => t('bestiary.enemy.dutyWeepingBride', 'The Weeping Bride'),
  'duty-ossric-unburied': () => t('bestiary.enemy.dutyOssricUnburied', 'Ossric the Unburied'),
  'duty-gutrak-ironjaw': () => t('bestiary.enemy.dutyGutrakIronjaw', 'Gutrak Ironjaw'),
  'duty-shaman-vrask': () => t('bestiary.enemy.dutyShamanVrask', 'Shaman Vrask'),
  'duty-warlord-brugash': () => t('bestiary.enemy.dutyWarlordBrugash', 'Warlord Brugash'),
  'duty-cinder-matron': () => t('bestiary.enemy.dutyCinderMatron', 'The Cinder Matron'),
  'duty-ashen-seducer': () => t('bestiary.enemy.dutyAshenSeducer', 'The Ashen Seducer'),
  'duty-kragh-lord-of-embers': () => t('bestiary.enemy.dutyKraghLordOfEmbers', 'Kragh, Lord of Embers'),
  'shadow-hunter-ysolde': () => t('bestiary.enemy.shadowHunterYsolde', 'Ysolde the Lampkiller'),
  'shadow-hunter-harrow': () => t('bestiary.enemy.shadowHunterHarrow', 'Harrow Greycoat'),
  'shadow-hunter-maudrey': () => t('bestiary.enemy.shadowHunterMaudrey', 'Sister Maudrey'),
  'lightless-shade': () => t('bestiary.enemy.lightlessShade', 'Lightless Shade'),
  'breach-wall-warden': () => t('bestiary.enemy.breachWallWarden', 'The Wall Warden'),
  'breach-lampless-abbess': () => t('bestiary.enemy.breachLamplessAbbess', 'The Lampless Abbess'),
  'breach-long-shadow': () => t('bestiary.enemy.breachLongShadow', 'The Long Shadow'),
});

/** A kit enemy's name by id, slug or file; null for an id that is no kit file. @param {number|string|any} of */
export function kitEnemyName(of) {
  const f = typeof of === 'number' ? registry.byId(of) : typeof of === 'string' ? registry.bySlug(of) : of;
  return f ? (KIT_NAME_TEXT[f.slug]?.() ?? f.name) : null;
}
