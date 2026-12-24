// @ts-check
// What the Dusk Dungeons say (systems/dusk/duskWiring.js). English is the literal in each t() call.
import { t } from '../../ui/textManager.js';

export const DUSK_TEXT = Object.freeze({
  row: (/** @type {number} */ price) => t('dusk.row', 'Dusk Amulet ({price} tokens)', { price }),
  offer: (/** @type {number} */ price, /** @type {number} */ held) => [
    t('dusk.offer1', 'A Dusk Amulet costs {price} Dusk Tokens. You have {held}.', { price, held }),
    t('dusk.offer2', 'Burn it inside a dungeon and that dungeon becomes a Dusk Dungeon for you and your party. Expect harder foes, better loot and Duskglass to mine.'),
    t('dusk.offer3', 'Buy one?'),
  ],
  short: (/** @type {number} */ price) => t('dusk.short', 'You need {price} Dusk Tokens for a Dusk Amulet.', { price }),
  bought: () => t('dusk.bought', 'The Dusk Amulet is in your pack. Use it from the pack inside a dungeon.'),
  cold: () => t('dusk.cold', 'The amulet stays cold here. Burn it inside a dungeon.'),
  offline: () => t('dusk.offline', 'Dusk Dungeons only open online.'),
  made: () => t('dusk.made', 'This place was made by magic, so the amulet cannot take hold. Burn it in a dungeon from the map, or one you find along the roads.'),
  small: () => t('dusk.small', 'This dungeon is too small to hold a Dusk Dungeon. Burn the amulet in a medium or large one.'),
  story: () => t('dusk.story', 'Something older already holds this dungeon. The amulet will not take hold here.'),
  busy: () => t('dusk.busy', 'The amulet is already burning.'),
  burning: () => t('dusk.burning', 'The amulet burns with a cold blue light...'),
  turned: () => t('dusk.turned', 'The dungeon darkens around you. This is a Dusk Dungeon now, and its three Duskglass veins are marked for you.'),
  spent: (/** @type {number} */ max) => t('dusk.spent', 'You have burned {max} amulets today. The next one will take hold after midnight (UTC).', { max }),
  failed: () => t('dusk.failed', 'The amulet would not take hold. It is still in your pack.'),
  joinAsk: () => t('dusk.joinAsk', 'Your party opened a Dusk Dungeon here. Go in with them?'),
  joinGo: () => t('dusk.joinGo', 'Go in'),
  joinStay: () => t('dusk.joinStay', 'Stay'),
  joinFar: () => t('dusk.joinFar', 'Your party opened a Dusk Dungeon. Go into the dungeon they are in to join them.'),
  backAsk: () => t('dusk.backAsk', 'Your Dusk Dungeon here is still open. Go back in?'),
  left: () => t('dusk.left', 'Your Dusk Dungeon stays open for two hours after the burn. Walk back into this dungeon to return to it.'),
  joinGone: () => t('dusk.joinGone', 'That Dusk Dungeon has closed.'),
  cores: (/** @type {number} */ n) => t('dusk.cores', '{n, plural, one {You take a Dusk Core.} other {You take # Dusk Cores.}}', { n }),
  label: () => t('dusk.label', 'Dusk Dungeon'),
  mapMark: (/** @type {number} */ min) => t('dusk.mapMark', 'Dusk Dungeon, {min} min left', { min }),
});

/** The words for a refusal from duskBurnRefusal (world/dusk/duskLocation.js) or the account service. @param {string} why @param {number} max */
export function duskRefusalText(why, max) {
  if (why === 'made') return DUSK_TEXT.made();
  if (why === 'story') return DUSK_TEXT.story();
  if (why === 'small') return DUSK_TEXT.small();
  if (why === 'none') return DUSK_TEXT.cold();
  if (why === 'offline') return DUSK_TEXT.offline();
  if (why === 'dusk-spent') return DUSK_TEXT.spent(max);
  if (why === 'dusk-old' || why === 'dusk-run' || why === 'dusk-not-yours') return DUSK_TEXT.joinGone();
  return DUSK_TEXT.failed();
}
