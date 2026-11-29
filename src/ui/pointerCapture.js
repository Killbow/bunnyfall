// @ts-check
export function capturePointer(/** @type {any} */ el, /** @type {number} */ id) {
  try { el?.setPointerCapture?.(id); return true; } catch { return false; }
}

export function releasePointer(/** @type {any} */ el, /** @type {number} */ id) {
  try { el?.releasePointerCapture?.(id); return true; } catch { return false; }
}
