// @ts-check
// BUNNYFALL: reads the world into the situation flags the skin rules match on.
import { TRANSPORT_MODES } from '../travel/transport.js';

/** @typedef {import('./skinResolve.js').Situation} Situation */

/**
 * @param {{ beast: boolean, swim: boolean, riding: boolean, transport: string, drawn: boolean, rest: boolean,
 *   mode: string, town: boolean, night: boolean }} d plain values the caller reads from the world this moment
 * @returns {Situation}
 */
export function readSkinSituation(d) {
  return {
    beast: !!d.beast,
    swim: !!d.swim,
    // `riding` is only ever horse or cart (boats do not set it); a cart is a seat, not a saddle.
    ride: !!d.riding && d.transport !== TRANSPORT_MODES.Cart,
    drawn: !!d.drawn,
    rest: !!d.rest,
    inside: d.mode === 'interior',
    dungeon: d.mode === 'dungeon',
    town: !!d.town,
    night: !!d.night,
  };
}
