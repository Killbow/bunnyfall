// @ts-check
// BUNNYFALL: What the Sentinel envoy sells for garrison tokens: unique imprinted pieces and Welkynd Shards. The tokens
// are a balance the account service keeps (server-account/src/sentinel.js).
// Notes: docs/notes/items.md.
import { setItemFields, mintCondition } from './itemTemplates.js';
import { applyRarity, legendaryById } from './lootRarity.js';
import { createWeapon } from '../combat/enemyEquipment.js';
import { createCrossbow } from './crossbow.js';
import { welkyndShards } from '../worldEvents/gateSpoils.js';
import { SENTINEL_GEAR } from './lawShopRows.js';
import { sentinelOfferById } from '../net/sentinelLaw.js';

// The gear's records register in lawShopRows.js, so the account service's item law knows them too.
export { SENTINEL_GEAR };

/** A piece of the gear, minted: the make, its Legendary tier from its own record alone, known and bound. */
function mintGear(/** @type {any} */ g) {
  const m = g.make;
  const base = m.kind === 'weapon' ? { group: 'Weapons', ...createWeapon(m.templateIndex, m.material) }
    : m.kind === 'crossbow' ? createCrossbow({ material: m.material })
      : m.kind === 'armor' ? mintCondition(setItemFields({ group: 'Armor', templateIndex: m.templateIndex, material: m.material }))
        : mintCondition(setItemFields({ group: 'Jewellery', templateIndex: m.templateIndex }));
  const rec = legendaryById(g.id);
  const item = applyRarity(base, 'legendary', Math.random, rec ? [rec] : []);
  item.isIdentified = true;
  item.bound = true;
  return item;
}

/** The pack's piece for an offer id (net/sentinelLaw.js): the shards' stack or the gear, minted - or null for an id with none.
 *  Nothing is taken or added here: the host makes it, asks the pack's gate, has the service take the price, then adds it. */
export function sentinelPiece(/** @type {string} */ id) {
  const offer = sentinelOfferById(id);
  if (!offer) return null;
  if ('shards' in offer && offer.shards) return welkyndShards(offer.shards);
  const g = SENTINEL_GEAR.find((x) => x.id === id);
  return g ? mintGear(g) : null;
}
