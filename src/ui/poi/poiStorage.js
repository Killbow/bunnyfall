// @ts-check
export function pageStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}
