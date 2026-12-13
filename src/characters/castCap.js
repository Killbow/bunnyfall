// @ts-check
// A leaf the boss doors read. S2.5's per-cast caps lived here; R4.4's per-fighter budget (balance/foes.js) replaced
// them, so only the cast key a peer's spell write carries on the wire stays.

/**
 * The cast key of a peer's spell write on a hit frame (`q`, the striker's cast id), named by the striker so it can
 * never meet one of this client's own ids. Null for a frame without one (an older client).
 * @param {string} from
 * @param {any} data
 */
export const peerCastOf = (from, data) => (Number.isSafeInteger(data?.q) && data.q > 0 && typeof from === 'string' ? `${from}:${data.q}` : null);
