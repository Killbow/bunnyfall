// @ts-check
// The client gate (`call` in accountClient.js) and the service shed (server-account/src/service.js) both read this
// list, so they agree on which reads wait while the database is overloaded. It imports nothing: the account
// Worker and the client bundle it.

export const BUSY_READS = new Map([
  ['/v1/homes/town', 'POST'],
  ['/v1/homes/towns', 'POST'],
  ['/v1/homes/yards', 'POST'],
  ['/v1/homes/layouts', 'POST'],
  ['/v1/homes/mine', 'POST'],
  ['/v1/homes/rooms', 'POST'],
  ['/v1/homes/decor', 'POST'],
  ['/v1/prof/pixels', 'POST'],
  ['/v1/seats/list', 'POST'],
  ['/v1/market/vendors', 'POST'],
  ['/v1/marks/balance', 'POST'],
  ['/v1/guilds/invites', 'POST'],
  ['/v1/realm/lineages', 'POST'],
  ['/v1/realm/unions', 'POST'],
  ['/v1/saves', 'GET'],
  ['/v1/heartbeat', 'POST'],
  ['/v1/prof/motherlodes', 'POST'],
  ['/v1/towns/econ', 'POST'],
  ['/v1/festival/town', 'POST'],
]);

export const busyRead = (/** @type {string} */ path, /** @type {string} */ method) => BUSY_READS.get(path) === method;

export const BUSY_RETRY_AFTER_S = 5;
export const BUSY_SHED_MS = 10_000;
export const BUSY_BASE_MS = BUSY_RETRY_AFTER_S * 1000;
export const BUSY_MAX_MS = 60_000;
export const BUSY_HOLD_MS = 250;

export function busyWaitMs(/** @type {number} */ n, /** @type {number} */ r) {
  const w = Math.min(BUSY_MAX_MS, BUSY_BASE_MS * 2 ** Math.max(0, n - 1));
  return Math.round(w / 2 + (w / 2) * Math.min(1, Math.max(0, r)));
}

export const busyAnswer = (/** @type {number} */ status, /** @type {unknown} */ error) => status === 503 && (error === 'server' || error === 'queue');

export function retryAfterMs(/** @type {unknown} */ header) {
  const s = typeof header === 'string' && /^\d{1,6}$/.test(header.trim()) ? Number(header.trim()) : 0;
  return Math.min(BUSY_MAX_MS, s * 1000);
}
