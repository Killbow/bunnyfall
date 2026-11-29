// @ts-check
export const FOES_FRAME_OWN = Object.freeze(['n', 'k', 'full']);

export function quietFoesFrame(frame) {
  if (!frame || typeof frame !== 'object' || Array.isArray(frame)) return false;
  for (const key of Object.keys(frame)) {
    if (FOES_FRAME_OWN.includes(key)) continue;
    const v = frame[key];
    if (v == null || (Array.isArray(v) && v.length === 0)) continue;
    return false;
  }
  return true;
}

export function quietFoesGate() {
  let saidIn = null;
  return {
    skip(frame, { full, cell, room }) { return !!(cell && full && room != null && saidIn === room && quietFoesFrame(frame)); },
    sent(frame, { full, room }, ok = true) { saidIn = ok && full && room != null && quietFoesFrame(frame) ? room : null; },
  };
}
