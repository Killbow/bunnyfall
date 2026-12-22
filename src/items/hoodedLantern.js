// @ts-check
// The Hooded Lantern: the one lantern of Chapter III. A classic Lantern (it lights through the usual light-source path),
// named, keyed `hooded-lantern` and bound. The shadow hunts lure a hunter to whoever holds it lit at its spot by night
// (systems/shadowHunts/), and Nyx sells it. Anything else that gives the lantern mints it here, so a player has one
// kind of lantern, not two. Card: tools/codex/cards/shadow-hunts.md.
import { setItemFields, mintCondition } from './itemTemplates.js';
import { TEMPLATES } from './itemKinds.js';

export const HOODED_LANTERN_KEY = 'hooded-lantern';
export const HOODED_LANTERN_NAME = 'Hooded Lantern';

/** Whether an item is the Hooded Lantern. @param {any} item */
export const isHoodedLantern = (item) => item?.bestiaryKey === HOODED_LANTERN_KEY && item?.templateIndex === TEMPLATES.Lantern;

/** A new Hooded Lantern, known and bound. */
export function mintHoodedLantern() {
  const item = /** @type {any} */ (mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: TEMPLATES.Lantern, name: HOODED_LANTERN_NAME })));
  item.bestiaryKey = HOODED_LANTERN_KEY;
  item.isIdentified = true;
  item.bound = true;
  return item;
}
