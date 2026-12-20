// @ts-check
// Phase 2: the click swing modes pick the cut from the movement keys held at the press, so the player chooses it
// instead of the dice. Forward is the overhead chop, back the thrust, a side key that side's cut, forward and a side
// the diagonal. With no key held, plain clicks alternate the side cuts and swing with neutral mods (not chosen).
// Long Blade's Edge builds from changing direction (kits/longBlade.js), so the directions stay. Pure, no imports.

/** @typedef {{ forwards?: boolean, backwards?: boolean, left?: boolean, right?: boolean }} MoveKeys */

/**
 * The strike for a click press, and whether the player chose it.
 * @param {MoveKeys | null | undefined} keys @param {string | null} [last] the previous click strike
 * @returns {{ strike: string, chosen: boolean }}
 */
export function intentStrike(keys, last = null) {
  const f = !!keys?.forwards && !keys?.backwards, b = !!keys?.backwards && !keys?.forwards;
  const l = !!keys?.left && !keys?.right, r = !!keys?.right && !keys?.left;
  if (f && l) return { strike: 'StrikeDownLeft', chosen: true };
  if (f && r) return { strike: 'StrikeDownRight', chosen: true };
  if (l) return { strike: 'StrikeLeft', chosen: true };
  if (r) return { strike: 'StrikeRight', chosen: true };
  if (f) return { strike: 'StrikeDown', chosen: true };
  if (b) return { strike: 'StrikeUp', chosen: true };
  return { strike: last === 'StrikeRight' ? 'StrikeLeft' : 'StrikeRight', chosen: false };
}

/** The strike a released charge swings: the held direction, else the overhead chop. @param {MoveKeys | null | undefined} keys */
export function heavyStrike(keys) {
  const i = intentStrike(keys);
  return i.chosen ? i.strike : 'StrikeDown';
}
