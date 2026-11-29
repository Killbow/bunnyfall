// @ts-check
// A made level's room records a raise itself, so a Resurrect is said to that room; anywhere else nothing is sent.
import { isSdRoom } from './sdLaw.js';
import { isEgRoom } from './eliteGates/egLaw.js';
import { isKetchRoom } from './ketch/ketchLaw.js';

/**
 * @param {any} online
 * @param {string} to
 */
export function sendRaiseWord(online, to) {
  const room = online?.room;
  if (!room || typeof to !== 'string' || !to) return false;
  if (isSdRoom(room)) return !!online.sendSdRaise?.(to);
  if (isEgRoom(room)) return !!online.sendEg?.('rz', { to });
  if (isKetchRoom(room)) return !!online.sendKetch?.('rz', { to });
  return false;
}
