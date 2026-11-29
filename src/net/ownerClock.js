// @ts-check
// `tm` is an integer inside POSE_TS_MOD, the same wrap as the pose time `ts` in net/wire.js.
import { POSE_TS_MOD, poseTsDiff } from './wire.js';

export const OWNER_TM_MOD = POSE_TS_MOD;

export function createOwnerClock() {
  let at = null;
  return {
    mark(ms) { if (Number.isFinite(ms)) at = ms; },
    tm() { return at == null ? null : ((Math.round(at) % OWNER_TM_MOD) + OWNER_TM_MOD) % OWNER_TM_MOD; },
  };
}

export const ownerClock = createOwnerClock();

export const ownerTmOf = (data) => {
  const tm = data && typeof data === 'object' ? data.tm : undefined;
  return Number.isInteger(tm) && tm >= 0 && tm < OWNER_TM_MOD ? tm : null;
};

export const ownerTmDiffS = (a, b) => poseTsDiff(a, b) / 1000;

// A frame the stamp would carry past max goes without tm, since the relay refuses a frame over its cap.
export function stampedFrameText(t, data, tm, max) {
  if (tm != null) {
    const s = JSON.stringify({ t, data: { ...data, tm } });
    if (s.length <= max) return s;
  }
  const s = JSON.stringify({ t, data });
  return s.length <= max ? s : null;
}

let _applying = null;
export function applyingOwnerTm(data, apply) {
  const was = _applying;
  _applying = ownerTmOf(data);
  try { return apply(); } finally { _applying = was; }
}
export const appliedOwnerTm = () => _applying;
