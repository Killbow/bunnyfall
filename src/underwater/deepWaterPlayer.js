const state = { inWater: false, swimming: false, headSubmerged: false, underwater: false };
let pending = false;
const stateListeners = new Set();
const suppressors = new Set();
let suppressionFailureLogged = false;
let columnSource = null;

export const deepWaterPlayer = {
  get isInWater() { return state.inWater; },
  get isSwimming() { return state.swimming; },
  get isHeadSubmerged() { return state.headSubmerged; },
  get isUnderwater() { return state.underwater; },

  onStateChanged(fn) { stateListeners.add(fn); return () => stateListeners.delete(fn); },

  shouldSuppressOutdoorSwimming(fn) {
    suppressors.add(fn);
    return () => { suppressors.delete(fn); if (!suppressors.size) suppressionFailureLogged = false; };
  },

  tryGetWaterColumn() { return columnSource ? columnSource() : null; },
};

export function evaluateSwimmingSuppression() {
  let flag = false;
  for (const fn of [...suppressors]) {
    try { flag = !!fn() || flag; } catch (e) {
      if (!suppressionFailureLogged) { suppressionFailureLogged = true; console.warn('[DeepWaters.Player] ShouldSuppressOutdoorSwimming subscriber threw:', e?.message ?? e); }
    }
  }
  return flag;
}

export function publishState(inWater, swimming, headSubmerged, underwater) {
  if (state.inWater !== inWater || state.swimming !== swimming || state.headSubmerged !== headSubmerged || state.underwater !== underwater) {
    state.inWater = inWater; state.swimming = swimming; state.headSubmerged = headSubmerged; state.underwater = underwater;
    pending = true;
  }
}

export const clearState = () => publishState(false, false, false, false);

export function flushStateChange() {
  if (!pending) return;
  pending = false;
  for (const fn of [...stateListeners]) {
    try { fn(); } catch (e) { console.warn('[DeepWaters.Player] OnStateChanged subscriber threw:', e?.message ?? e); }
  }
}

export function setColumnSource(fn) { columnSource = fn; }
