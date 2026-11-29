/**
 * @param {*} err
 * @param {ErrorEvent} [event]
 * @returns {string}
 */
export function crashText(err, event = null) {
  const isObj = err !== null && typeof err === 'object';
  const name = isObj ? (err.name ?? '') : '';
  const message = isObj ? (err.message ?? '') : (err == null ? (event?.message ?? '') : String(err));
  const head = name && message ? `${name}: ${message}` : (message || name || 'unknown error');
  const stack = typeof err?.stack === 'string' ? err.stack : '';
  // V8 stacks start with the head line and Firefox stacks do not, so the head is stripped only when present.
  const frames = stack.startsWith(head) ? stack.slice(head.length).trim() : stack;
  const where = event?.filename ? `\nat ${event.filename}:${event.lineno}:${event.colno}` : '';
  return frames ? `${head}\n${frames}${where}` : `${head}${where}`;
}
