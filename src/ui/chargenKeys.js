// Which keys the character-creation wizard takes. It listens on the window in the capture phase, ahead of the kit's
// layer stack (which listens on the document), so it must stand aside while a kit layer that does not hold the
// wizard is open (a confirm dialog from the own-paperdoll tab, a picker): that layer answers Escape and Return.
import { overlayAction, isTextEntryTarget } from './input.js';
import { topLayer } from './kit/layerStack.js';

/** The wizard's action for a key event, or null when the key is not the wizard's. */
export function chargenKeyAction(e, host, doc = globalThis.document) {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const top = doc ? topLayer(doc) : null;
  if (top && !(host && top.node.contains?.(host))) return null;
  const action = overlayAction(e);
  if (isTextEntryTarget(e.target) && action !== 'back') return null;
  return action || null;
}
