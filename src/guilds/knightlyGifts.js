// Armor is once per rank: armorMask = ArmorFlagStart << rank, so rank 0 owns bit 2 and rank 9 owns bit 11, and bit
// 1 is the house's.

import { ARMOR_MATERIAL } from '../items/armorMaterials.js';
import { ARMOR_ENUM } from '../combat/enemyEquipment.js';
import { localizedText, t } from '../ui/textManager.js';
import { SEAT_RANK } from '../net/npcChapterLaw.js';

export const HOUSE_FLAG_MASK = 2;
export const ARMOR_FLAG_START = 4;
export const LEGACY_ARMOR_FLAG_MASK = 1;
export const ARMOR_FLAG_ANY_MASK = 4092;

// A membership with no per-rank armor bit gets one for each rank below its own, plus its own rank bit when the
// legacy boolean flag is set.
export function restoreKnightlyOrderFlags(membership) {
  if (!membership) return membership;
  const flags = membership.flags ?? 0;
  if ((flags & ARMOR_FLAG_ANY_MASK) !== 0) return membership;
  const rank = membership.rank ?? 0;
  let out = flags;
  for (let i = 0; i < rank; i++) out |= ARMOR_FLAG_START << i;
  if ((out & LEGACY_ARMOR_FLAG_MASK) > 0) out |= ARMOR_FLAG_START << rank;
  membership.flags = out;
  return membership;
}

export const armorMaskForRank = (rank) => ARMOR_FLAG_START << rank;
export const hasClaimedArmor = (membership, rank = membership?.rank ?? 0) =>
  ((membership?.flags ?? 0) & armorMaskForRank(rank)) > 0;

export const ARMOR_TEXT_ID = 463;
export const NO_ARMOR_TEXT_ID = 461;
export const NO_HOUSE_TEXT_ID = 460;
export const SPYMASTER_GREETING_TEXT_ID = 402;

export const GIFT_ARMOR_PIECES = Object.freeze([
  ARMOR_ENUM.Cuirass, ARMOR_ENUM.Gauntlets, ARMOR_ENUM.Greaves,
  ARMOR_ENUM.Left_Pauldron, ARMOR_ENUM.Right_Pauldron, ARMOR_ENUM.Helm, ARMOR_ENUM.Boots,
]);

// The material is Iron + rank over the ten metals 0x0200 to 0x0209, so the gift never reaches leather or chain.
export const giftArmorMaterial = (rank) =>
  ARMOR_MATERIAL.Iron + Math.max(0, Math.min(9, rank ?? 0));

export function receiveArmorDecision(membership, { rolls = Math.random, makeArmor = null } = {}) {
  const rank = membership?.rank ?? 0;
  const mask = armorMaskForRank(rank);
  if (hasClaimedArmor(membership, rank)) return { kind: 'refuse', textId: NO_ARMOR_TEXT_ID };
  const material = giftArmorMaterial(rank);
  // Random.Range(3, 7) draws 3 to 6 and the loop runs i + 1 times, so four to seven pieces are offered.
  const count = 3 + Math.floor(rolls() * 4) + 1;
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const piece = GIFT_ARMOR_PIECES[Math.floor(rolls() * GIFT_ARMOR_PIECES.length)];
    pieces.push(makeArmor ? makeArmor(piece, material) : { group: 'Armor', templateIndex: piece, material });
  }
  return { kind: 'offer', textId: ARMOR_TEXT_ID, pieces, mask };
}

export const HOUSE_TEXT_ID = 462;
export const RECEIVE_HOUSE_RANK = 9;
export const ALREADY_GIVEN_HOUSE = 'You have already received your house.';
export const alreadyGivenHouseText = () => localizedText('serviceReceiveHouseAlready', ALREADY_GIVEN_HOUSE);

// Four refusals come before a grant, in this order: rank below 9, house flag set, already owning a house, nothing
// for sale. The grant picks uniformly from the houses on the market.
export function receiveHouseDecision(membership, {
  ownsHouse = false, housesForSale = [], rolls = Math.random,
  alreadyOwnResult = null, noneForSaleResult = null, rankCeiling = null,
} = {}) {
  if (Number.isInteger(rankCeiling) && rankCeiling < RECEIVE_HOUSE_RANK) {
    return { kind: 'refuse', line: ((membership?.flags ?? 0) & HOUSE_FLAG_MASK) > 0 ? alreadyGivenHouseText()
      : t('knight.seatHouse', 'In online play, ranks {officer} and {master} are chapter seats held by winning Merit. Those ranks do not grant a house.', { officer: SEAT_RANK.officer, master: SEAT_RANK.master }) };
  }
  if ((membership?.rank ?? -1) < RECEIVE_HOUSE_RANK) return { kind: 'refuse', textId: NO_HOUSE_TEXT_ID };
  if (((membership?.flags ?? 0) & HOUSE_FLAG_MASK) > 0) return { kind: 'refuse', line: alreadyGivenHouseText() };
  if (ownsHouse) return { kind: 'refuse', result: alreadyOwnResult };
  if (!housesForSale.length) return { kind: 'refuse', result: noneForSaleResult };
  return {
    kind: 'grant',
    textId: HOUSE_TEXT_ID,
    house: housesForSale[Math.floor(rolls() * housesForSale.length)],
    mask: HOUSE_FLAG_MASK,
  };
}

// A separate bit from the armor: the house is once per order, where the armor re-opens at every new rank.
export function claimHouse(membership) {
  if (!membership) return 0;
  membership.flags = (membership.flags ?? 0) | HOUSE_FLAG_MASK;
  return membership.flags;
}

// The gift is claimed by taking: the flag is set from the take callback, so closing the window empty-handed leaves
// it open.
export function claimArmor(membership, mask) {
  if (!membership) return 0;
  membership.flags = (membership.flags ?? 0) | mask;
  return membership.flags;
}
