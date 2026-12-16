// @ts-check
// The profile's "Stars held" line, read from the account service's stars_held count. Starfall is retired
// (D-6 b); the count is kept as a record of the stars players held.
import { t } from '../ui/textManager.js';

export function starRecordText(rec) {
  if (!rec || typeof rec !== 'object' || !Number.isSafeInteger(rec.held) || rec.held < 0) return null;
  return rec.held > 0 ? String(rec.held) : t('starfall.claim.noneYet', 'None yet');
}
