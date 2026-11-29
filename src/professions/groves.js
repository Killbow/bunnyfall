// @ts-check
export const GROVE_SIZE = 6;

export const groveOf = (/** @type {number} */ slot) => Math.floor(slot / GROVE_SIZE);

/**
 * @param {Array<{ slot: number, u: number, v: number }>} law
 * @param {{ slot: number, u: number, v: number }} tree
 * @returns {{ u: number, v: number }}
 */
export function groveHeart(law, tree) {
  const first = law.find((t) => groveOf(t.slot) === groveOf(tree.slot));
  return first ?? tree;
}
