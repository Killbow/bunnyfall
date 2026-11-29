// @ts-check
// One entry per host, so a later host cannot replace an earlier host's answer.
const _arms = new Set();
/** @type {any} */
let _installed = null;

/**
 * @param {() => boolean} atRisk
 * @param {any} [win]
 * @returns {() => void}
 */
export function armUnloadGuard(atRisk, win = (typeof globalThis !== 'undefined' ? globalThis : null)) {
  _arms.add(atRisk);
  if (win?.addEventListener && _installed !== win) {
    _installed = win;
    win.addEventListener('beforeunload', (e) => {
      if (!unloadGuardWouldAsk()) return;
      // Both preventDefault and returnValue are set because engines differ on which one raises the prompt.
      e.preventDefault();
      e.returnValue = '';
      return '';
    });
  }
  return () => { _arms.delete(atRisk); };
}

export function releaseUnloadGuard() {
  _arms.clear();
}

export const unloadGuardArmed = () => _arms.size > 0;
export const unloadGuardWouldAsk = () => {
  for (const atRisk of _arms) if (atRisk()) return true;
  return false;
};

export function resetUnloadGuard() {
  _arms.clear();
  _installed = null;
}
