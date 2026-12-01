// @ts-check
// A leaf with no imports: the boss doors (exteriorFoes.js, dungeonContext.js) read it.
//
// S2.5 (ENM-16) held a boss's per-hit cap per CAST through this module. R4.4 (13 C6) replaced those caps with a
// per-fighter, per-second budget (balance/foes.js bossBudgetTake), which does not care how a cast splits its damage,
// so only the cast key stays: a peer's spell writes still carry it on the wire and through the door's options.

/**
 * The cast key of a peer's spell write on a hit frame (`q`, the striker's cast id), named by the striker so it can
 * never meet one of this client's own ids. Null for a frame without one (an older client).
 * @param {string} from
 * @param {any} data
 */
export const peerCastOf = (from, data) => (Number.isSafeInteger(data?.q) && data.q > 0 && typeof from === 'string' ? `${from}:${data.q}` : null);
