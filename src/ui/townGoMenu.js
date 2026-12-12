// @ts-check
// The small menu a building's name opens on the town map (TOWN-GO, travel/townGo.js): walk there, track it, or stop
// tracking it.
import { openMenu } from './kit/kit.js';

/** @param {number|null} m */
export const distanceWords = (m) => (m == null || !Number.isFinite(m) ? '' : m < 20 ? `${Math.round(m)} m` : `${Math.round(m / 10) * 10} m`);

/**
 * @param {{ name: string, metres: number|null, tracked: boolean, at: { x: number, y: number }|null,
 *   walk: () => void, track: () => void, stop: () => void, doc?: Document|null }} o
 */
export function townGoMenuItems(o) {
  const far = distanceWords(o.metres);
  return [
    { label: `Walk to ${o.name}`, note: far || undefined, onPress: o.walk },
    o.tracked ? { label: 'Stop tracking', onPress: o.stop } : { label: `Track ${o.name}`, onPress: o.track },
  ];
}

/** @param {Parameters<typeof townGoMenuItems>[0]} o */
export function openTownGoMenu(o) {
  return openMenu({ items: townGoMenuItems(o), at: o.at, label: o.name, doc: o.doc ?? null });
}
