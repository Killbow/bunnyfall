// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): the expedition's crafted pieces, minted from their recipes
// (net/recipeLaw.js, kind 'expedition'). The Cart Brace braces the broken supply cart in The Last Watch
// (systems/embertales/lastWatchHost.js); the Hooded Lantern is minted by its own module, so there is one lantern.
import { CART_BRACE_TEMPLATE } from '../net/recipeLaw.js';
import { setItemFields, mintCondition } from '../items/itemTemplates.js';
import { mintHoodedLantern } from '../items/hoodedLantern.js';
import { mintGadgetPiece } from '../systems/gadgets/gadgetItems.js';

export const CART_BRACE_NAME = 'Cart Brace';
/** Whether an item is a Cart Brace. @param {any} item */
export const isCartBrace = (item) => item?.templateIndex === CART_BRACE_TEMPLATE && item?.group === 'UselessItems2';

/** An expedition piece for recipe `r`, or null for a recipe of another kind. @param {any} r @param {string} provenance @param {string|null} mark */
export function mintExpeditionPiece(r, provenance, mark = null) {
  if (r?.kind !== 'expedition') return null;
  const gadget = mintGadgetPiece(r, provenance, mark);
  if (gadget) return gadget;
  /** @type {any} */
  const item = r.product === 'hoodedlantern' ? mintHoodedLantern()
    : mintCondition(setItemFields({ group: 'UselessItems2', templateIndex: CART_BRACE_TEMPLATE, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  if (r.product !== 'hoodedlantern') item.name = CART_BRACE_NAME;
  item.recipe = r.id;
  item.provenance = provenance;
  if (mark) item.maker = mark;
  return item;
}
