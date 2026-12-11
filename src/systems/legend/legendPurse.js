// @ts-check
// BUNNYFALL: names the player's Dusk Tokens (world/wild/nyxShop.js) as the purse a Legend chapter's quest takes them
// from (legendBus.js setLegendPurse; `legend weave` in legendActions.js). Imported by legendArenaHosts.js, which only
// the world loads, so the quest rules stay free of the inventory.
import { setLegendPurse } from './legendBus.js';
import { nyxCoinsHeld, spendNyxCoins } from '../../world/wild/nyxShop.js';
import { playerEntity } from '../../characters/playerEntity.js';

setLegendPurse({
  held: () => nyxCoinsHeld(playerEntity.items ?? []),
  spend: (n) => spendNyxCoins((playerEntity.items ??= []), n),
});
