// @ts-check
// RP17: when a craft lands and its piece fills open commissions for its maker (the craft's answer names them,
// server-account/src/commissionFills.js), the game says whose and where to deliver it. The speaker is set where the
// town's talk lives (marketWorld.js); without one, nothing is said.
import { t } from '../ui/textManager.js';
import { marksText } from '../net/marksLaw.js';
import { goldText } from '../net/marketLaw.js';
import { REGION_NAMES } from '../formats/mapsFile.js';

const regionOf = (/** @type {number} */ r) => REGION_NAMES[r] ?? t('prof.fills.itsRegion', 'its region');

/** @type {null | ((line: string) => void)} */
let _say = null;
export function setFillSay(/** @type {unknown} */ fn) { _say = typeof fn === 'function' ? /** @type {any} */ (fn) : null; }

/** The lines for the commissions a new piece fills: one each, then where to deliver. */
export function fillLines(/** @type {unknown} */ fills, /** @type {(r: number) => string} */ regionName = regionOf) {
  const list = Array.isArray(fills) ? fills.filter((f) => f && typeof f.id === 'string').slice(0, 5) : [];
  return list.map((f) => t('prof.fills.line', 'This piece fills {poster}\'s commission ({pay}). Deliver it on the work board in {region}.', {
    poster: f.poster ?? t('prof.fills.someone', 'a patron'), pay: f.currency === 'gold' ? goldText(f.pay) : marksText(f.pay), region: regionName(f.region),
  }));
}

export function noticeFills(/** @type {unknown} */ fills, /** @type {(r: number) => string} */ regionName = regionOf) {
  if (!_say) return 0;
  const lines = fillLines(fills, regionName);
  for (const l of lines) _say(l);
  return lines.length;
}
