// @ts-check
// The Great Cannon's law: the game reads it to draw the build window and the account service reads it to keep and
// pay for the build (server-account/src/cannon.js).

export const CANNON_NEED = Object.freeze({
  'ingot:iron': 300, 'ingot:steel': 200, 'ingot:silver': 100, 'ingot:dwarven': 50, 'ingot:mithril': 30, 'ingot:ebony': 15,
  'plank:pine': 300, 'plank:oak': 200, 'plank:cherry': 100, 'plank:teak': 50, 'plank:mahogany': 30, 'plank:ironwood': 15,
});
export const CANNON_KEYS = Object.freeze(Object.keys(CANNON_NEED));

export const CANNON_VALUE = Object.freeze({
  'ingot:iron': 1, 'ingot:steel': 2, 'ingot:silver': 4, 'ingot:dwarven': 6, 'ingot:mithril': 9, 'ingot:ebony': 14,
  'plank:pine': 1, 'plank:oak': 2, 'plank:cherry': 4, 'plank:teak': 6, 'plank:mahogany': 9, 'plank:ironwood': 14,
});
export const CANNON_POINTS_PER_COIN = 20;
export const CANNON_GIVE_MAX = 100;
export const CANNON_NYX_BONUS = 500;

export function cannonMaterialName(/** @type {string} */ key) {
  const [kind, wood] = String(key).split(':');
  const word = (wood ?? '').charAt(0).toUpperCase() + (wood ?? '').slice(1);
  return kind === 'ingot' ? `${word} Ingots` : kind === 'plank' ? `${word} Planks` : String(key);
}

export function cleanGot(/** @type {any} */ got) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const k of CANNON_KEYS) out[k] = Math.max(0, Math.min(CANNON_NEED[k], Math.trunc(Number(got?.[k]) || 0)));
  return out;
}
export const cannonWhole = (/** @type {any} */ got) => CANNON_KEYS.every((k) => (Number(got?.[k]) || 0) >= CANNON_NEED[k]);
export function cannonShare(/** @type {any} */ got) {
  let have = 0, need = 0;
  for (const k of CANNON_KEYS) { need += CANNON_NEED[k]; have += Math.min(CANNON_NEED[k], Number(got?.[k]) || 0); }
  return need ? have / need : 0;
}
export function cannonCoins(/** @type {number} */ points) {
  const p = Math.max(0, Math.trunc(points) || 0);
  return { coins: Math.floor(p / CANNON_POINTS_PER_COIN), rest: p % CANNON_POINTS_PER_COIN };
}
