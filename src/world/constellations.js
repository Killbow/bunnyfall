// @ts-check
// Twelve original constellations, one per birth sign (indexed like birthSignNames(), by month).
// Each is { stars: [[x, y, mag]], lines: [[i, j]] }: x and y inside the unit disc (y grows downward), mag 1..3
// (1 brightest). The lines join the stars into one figure. Decorative only.

/** @typedef {{ readonly stars: readonly (readonly number[])[], readonly lines: readonly (readonly number[])[] }} Constellation */

/** @param {number[][]} stars @param {number[][]} lines @returns {Constellation} */
const fig = (stars, lines) => Object.freeze({
  stars: Object.freeze(stars.map((s) => Object.freeze(s))),
  lines: Object.freeze(lines.map((l) => Object.freeze(l))),
});

/** @type {readonly Constellation[]} */
export const CONSTELLATIONS = Object.freeze([
  // The Ritual: a ring of candles around a centre
  fig([[0, -0.7, 1], [0.6, -0.35, 2], [0.6, 0.35, 2], [0, 0.7, 1], [-0.6, 0.35, 2], [-0.6, -0.35, 2], [0, 0, 3]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6]]),
  // The Lover: two stars bound by a looped ribbon
  fig([[-0.6, 0.1, 1], [-0.3, -0.35, 2], [0, -0.1, 2], [0.3, -0.35, 2], [0.6, 0.1, 1], [0, 0.6, 3]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]]),
  // The Lord: a crown of points on a band
  fig([[-0.65, 0.4, 2], [-0.65, -0.35, 1], [-0.3, 0, 3], [0, -0.55, 1], [0.3, 0, 3], [0.65, -0.35, 1], [0.65, 0.4, 2]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]]),
  // The Mage: a staff with a spark and a drifting orbit
  fig([[0.1, 0.8, 3], [0.1, 0.3, 2], [0.1, -0.2, 2], [0.1, -0.65, 1], [-0.4, -0.55, 3], [0.55, -0.45, 3], [-0.45, 0.05, 3]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [2, 6]]),
  // The Shadow: a hooded, tapering drape
  fig([[0, -0.75, 1], [-0.3, -0.35, 2], [0.3, -0.35, 2], [-0.5, 0.2, 3], [0.5, 0.2, 3], [0, 0.75, 2]],
    [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]]),
  // The Steed: head, arched neck, and a running line of legs
  fig([[-0.7, -0.4, 1], [-0.4, -0.55, 2], [-0.1, -0.2, 2], [0.3, -0.05, 1], [0.7, 0.1, 3], [0.2, 0.6, 2], [-0.25, 0.55, 3], [0.55, 0.55, 3]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [2, 6], [3, 7]]),
  // The Apprentice: a small lamp above a rising stair
  fig([[-0.65, 0.55, 3], [-0.35, 0.3, 2], [0, 0.0, 2], [0.35, -0.3, 2], [0.65, -0.6, 1], [0.1, -0.7, 3]],
    [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]]),
  // The Warrior: a sword upright between two quillons
  fig([[0, -0.85, 1], [0, -0.4, 2], [0, 0.05, 2], [-0.4, 0.05, 2], [0.4, 0.05, 2], [0, 0.45, 3], [0, 0.8, 2]],
    [[0, 1], [1, 2], [3, 2], [2, 4], [2, 5], [5, 6]]),
  // The Lady: a long gown, a spreading hem, a single bright brooch
  fig([[0, -0.75, 2], [0, -0.35, 1], [-0.25, 0.15, 3], [0.25, 0.15, 3], [-0.55, 0.65, 2], [0.55, 0.65, 2], [0, 0.75, 3]],
    [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [6, 5]]),
  // The Tower: stacked blocks and a leaning pennant
  fig([[-0.3, 0.8, 2], [0.3, 0.8, 2], [-0.25, 0.1, 3], [0.25, 0.1, 3], [0, -0.45, 1], [0.5, -0.7, 3]],
    [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5]]),
  // The Atronach: a many-pointed figure with raised arms
  fig([[0, -0.6, 1], [-0.7, -0.5, 3], [0.7, -0.5, 3], [-0.35, -0.05, 2], [0.35, -0.05, 2], [-0.4, 0.7, 2], [0.4, 0.7, 2], [0, 0.2, 2]],
    [[0, 3], [0, 4], [1, 3], [2, 4], [3, 7], [4, 7], [7, 5], [7, 6]]),
  // The Thief: a key with a notched bit and a crooked bow
  fig([[-0.65, -0.1, 1], [-0.4, -0.45, 3], [-0.15, -0.1, 2], [0.2, -0.05, 2], [0.7, 0, 2], [0.7, 0.4, 3], [0.4, 0.4, 3]],
    [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [3, 6]]),
]);
