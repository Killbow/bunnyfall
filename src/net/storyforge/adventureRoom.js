// @ts-check
// Storyforge adventure rooms (docs/archive/renaissance/STORYFORGE.md): one relay room a run, `adv:` and a 16-hex run id, the
// way Elite Breach keys its rooms (eliteGates/egLaw.js). Location rooms are keyed by map id and isolate nothing, so a
// run needs its own key, and a player enters only with an order the account service signed for that run.
// Until the adventure room brain exists, ADV_ROOMS_LIVE is false and the relay refuses every adv: key, so a well-formed
// key can never fall through to a plain Room that admits anyone.

export const ADV_ROOMS_LIVE = false;
export const ADV_RUN_RE = /^[0-9a-f]{16}$/;
export const ADV_ROOM = /^adv:[0-9a-f]{16}$/;
export const ADV_ADMIT_ORDER = 'advadmit';

export const advRoomKey = (/** @type {string} */ run) => (ADV_RUN_RE.test(run) ? `adv:${run}` : null);
export const isAdvRoom = (/** @type {unknown} */ key) => typeof key === 'string' && ADV_ROOM.test(key);
export const advRunOfRoom = (/** @type {unknown} */ key) => (isAdvRoom(key) ? /** @type {string} */ (key).slice(4) : null);

/** Whether the relay lets this key through: only well-formed run keys, and only once the rooms are live. */
export const advRoomOpen = (/** @type {unknown} */ key, live = ADV_ROOMS_LIVE) => live && isAdvRoom(key);

/**
 * Why a verified admission order does not let this account into this run's room, or null when it does. The signature
 * and expiry are verifyOrder's job (identityToken.js); this checks what the order says against who asks and where.
 * @param {any} claims @param {{ sub: unknown, key: unknown }} at
 */
export function advAdmitRefusal(claims, { sub, key }) {
  if (!claims || claims.o !== ADV_ADMIT_ORDER) return 'not-an-admission';
  const run = advRunOfRoom(key);
  if (!run) return 'no-such-room';
  if (typeof sub !== 'string' || !sub || claims.s !== sub) return 'not-yours';
  if (claims.ar !== run) return 'another-run';
  return null;
}
