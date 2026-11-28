// @ts-check
export const TITLE_HELD = 'held';

/** @param {Document | undefined} [doc] */
export const titleHeld = (doc = globalThis.document) => doc?.documentElement?.dataset?.introTitle === TITLE_HELD;

/** @param {boolean} on @param {Document | undefined} [doc] */
export function holdTitle(on, doc = globalThis.document) {
  const data = doc?.documentElement?.dataset;
  if (!data) return;
  if (on) data.introTitle = TITLE_HELD;
  else delete data.introTitle;
}
