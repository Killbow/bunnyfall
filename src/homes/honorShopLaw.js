export const HONOR_MAP_TABLE_MODEL = 991820;
export const HONOR_LANTERN_ARCHIVE = 99181;
export const HONOR_MAID_ARCHIVE = 99182;
export const HONOR_AURA = 'hearthfire';

export const HONOR_REWARDS = Object.freeze([
  { id: 'wayfarer-lantern', name: 'Wayfarer Lantern', cost: 16, flat: [HONOR_LANTERN_ARCHIVE, 0], light: { color: [1, 0.72, 0.34], range: 5, intensity: 0.85 } },
  { id: 'party-map-table', name: 'Party Map Table', cost: 15, model: HONOR_MAP_TABLE_MODEL },
  { id: 'hearthfire', name: 'Hearthfire Aura', cost: 25, aura: HONOR_AURA },
  { id: 'fox-tea-maid', name: 'Fox Tea Maid', cost: 30, flat: [HONOR_MAID_ARCHIVE, 0], portrait: 'fox', drink: 'tea' },
  { id: 'lungaris-coffee-maid', name: 'Lungaris Coffee Maid', cost: 30, flat: [HONOR_MAID_ARCHIVE, 1], portrait: 'lungaris', drink: 'coffee' },
].map((reward) => Object.freeze(reward)));

const HONOR_SHOP_KINDS = Object.freeze(['home', 'caravan', 'house', 'ship']);
/** Rooms whose decorator shows the Honor Shop: an online home or hall, a caravan room, a bought house or a ship; never a
 *  yard or a template. Houses, ships and caravans keep honor pieces in the save. @param {any} room */
export const honorShopRoom = (room) => HONOR_SHOP_KINDS.includes(room?.kind) && !room.yard && !room.template;

export const honorRewardOf = (id) => HONOR_REWARDS.find((reward) => reward.id === id);
export const honorRewardForPiece = (piece) => piece && HONOR_REWARDS.find((reward) => reward.flat
  ? piece.flat?.[0] === reward.flat[0] && piece.flat?.[1] === reward.flat[1]
  : reward.model != null && piece.model === reward.model);
export const honorAvailable = (earned, unlocks) => Math.max(0,
  earned - HONOR_REWARDS.reduce((cost, reward) => cost + (unlocks?.[reward.id] ? reward.cost : 0), 0));
export const honorProofShape = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{86}$/.test(value);

export function honorUnlocksOf(raw) {
  return Object.fromEntries(HONOR_REWARDS.flatMap(({ id }) => honorProofShape(raw?.[id]) ? [[id, raw[id]]] : []));
}
