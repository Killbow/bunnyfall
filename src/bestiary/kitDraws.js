// @ts-check
// Billboards the kit draws besides its shots (a hidden boss's arena edge), handed to both hosts through the kit's
// shots pass (bestiary/kitShots.js batches), so no host grows for them. Card: tools/codex/cards/bestiary-hidden-bosses.md.

/** @type {Set<() => any[]>} */
const _draws = new Set();

/** Adds a source of billboard batches; returns its removal. @param {() => any[]} fn */
export function addKitDraw(fn) {
  _draws.add(fn);
  return () => { _draws.delete(fn); };
}

/** Every added source's batches this frame (a throwing source draws nothing). */
export function kitDrawBatches() {
  const out = [];
  for (const fn of _draws) { try { out.push(...(fn() ?? [])); } catch { /* a source's failure draws nothing */ } }
  return out;
}
