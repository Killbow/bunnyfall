// Matches the classic ground aligns. A ray goes down from 0.2 above the center, and on a hit
// the center moves to the hit plus 0.52 of the height (billboard size.y or controller height).

/**
 * @param {number} centreY
 * @param {?number} hitDist
 * @param {number} sizeY
 * @param {number} [distance]
 * @returns {number}
 */
export function alignBillboardToGround(centreY, hitDist, sizeY, distance = 2) {
  if (hitDist == null || !(hitDist <= distance)) return centreY;
  return centreY + 0.2 - hitDist + sizeY * 0.52;
}

/**
 * @param {number} centreY
 * @param {?number} hitDist
 * @param {number} controllerHeight
 * @param {number} [distance]
 * @returns {number}
 */
export function alignControllerToGround(centreY, hitDist, controllerHeight, distance = 3) {
  if (hitDist == null || !(hitDist <= distance)) return centreY;
  return centreY + 0.2 - hitDist + controllerHeight * 0.52;
}
