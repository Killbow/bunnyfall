// @ts-check
// THE LEGEND FIGHTS' GROUND WARNINGS: a boss's area moves drawn on the floor with the same telegraph the foes' blows and
// Sifrit's script use (ai/foeBlows.js setLiveBlow, sifritDirector.js zoneBlow), filling from the moment they show to the
// moment they land, and judged on the local player only when they land (sifritScript.js inZone). A host adds zones in
// its own fight's terms; this keeps the clock, the drawing and the landing. Times are on the tactics clock (seconds).
import { setLiveBlow } from '../../ai/foeBlows.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { zoneBlow } from '../sifrit/sifritDirector.js';
import { inZone } from '../sifrit/sifritScript.js';

/**
 * A zone, as sifritScript.js writes one, plus what it does when it lands on the local player.
 * @typedef {{ id?: string, shape: 'circle'|'donut'|'cone'|'line', at: number[], yaw?: number, r?: number, rIn?: number, rOut?: number,
 *   halfArc?: number, len?: number, halfW?: number, color?: number[], show: number, land: number, hidden?: boolean }} LegendZone
 */

/**
 * @param {{ now?: () => number, onLand?: (z: LegendZone, inside: boolean) => void }} o
 */
export function createLegendZones({ now = tacticsNow, onLand = () => {} } = {}) {
  /** @type {{ z: LegendZone, y: number, show: number, land: number, shown: boolean, done: boolean }[]} */
  let live = [];
  return {
    /** Adds a zone at height `y`; its `show` and `land` are seconds from now. */
    add(/** @type {LegendZone} */ z, /** @type {number} */ y) {
      const t = now();
      live.push({ z, y, show: t + z.show, land: t + z.land, shown: false, done: false });
    },
    /** Every frame: shows the zones whose time has come, and lands the ones due on the feet `me` (or none). */
    frame(/** @type {number[] | null} */ me) {
      const t = now();
      for (const l of live) {
        if (!l.shown && t >= l.show) { l.shown = true; if (!l.z.hidden) setLiveBlow(l.z, zoneBlow(l.z, l.y, l.show, l.land)); }
        if (!l.done && t >= l.land) {
          l.done = true;
          onLand(l.z, !!me && inZone(/** @type {any} */ (l.z), me[0], me[2]));
        }
      }
      live = live.filter((l) => { if (l.done && t > l.land + 0.4) { setLiveBlow(l.z, null); return false; } return true; });
    },
    /** How many zones still show or wait. */
    get count() { return live.length; },
    clear() { for (const l of live) setLiveBlow(l.z, null); live = []; },
  };
}
