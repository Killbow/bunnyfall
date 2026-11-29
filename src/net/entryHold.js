// @ts-check
import { FOES_STALE_MS } from './wire.js';

export const ENTRY_HOLD_MAX_MS = FOES_STALE_MS;

export function createEntryHold(maxMs = ENTRY_HOLD_MAX_MS) {
  /** @type {number|null} */
  let since = null;
  return {
    get held() { return since != null; },
    /** @param {number} now */
    begin(now) { since = now; },
    end() { since = null; },
    /** @param {{ now: number, shared: boolean, joined: boolean, mine: boolean, synced: boolean }} s */
    step({ now, shared, joined, mine, synced }) {
      if (since == null) return false;
      if (!shared || now - since >= maxMs || (joined && (mine || synced))) since = null;
      return since != null;
    },
  };
}
