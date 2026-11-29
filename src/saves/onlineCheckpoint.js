// @ts-check
export const ONLINE_CHECKPOINT_MS = 300_000;

/** @param {{ online?: boolean, spawned?: boolean, seatOut?: boolean, duel?: boolean, walkWaiting?: boolean, realm?: boolean }} at */
export function checkpointAllowed({ online = false, spawned = false, seatOut = false, duel = false, walkWaiting = false, realm = false } = {}) {
  // A realm character saves from a tab out of the seat, since the service checks the lease; a slot save does not.
  const seatAllows = !seatOut || realm;
  // No checkpoint while a time raise waits for its walk, or the load would re-anchor the clock and skip that span.
  return !!online && !!spawned && seatAllows && !duel && !walkWaiting;
}

export const checkpointDue = (/** @type {number} */ nowMs, /** @type {number} */ lastMs) => Number.isFinite(nowMs) && nowMs - lastMs >= ONLINE_CHECKPOINT_MS;

/**
 * @param {number} nowMs
 * @param {number} lastMs
 * @param {{ idle?: (run: () => unknown) => unknown } | null} session
 * @param {() => unknown} checkpoint
 */
export function checkpointWhenDue(nowMs, lastMs, session, checkpoint) {
  if (!checkpointDue(nowMs, lastMs)) return false;
  if (session?.idle) session.idle(checkpoint);
  else checkpoint();
  return true;
}

// take checkpoints before the commit frame is queued, so the giver's loss is saved before the goods are sent.
/**
 * @param {any} pack
 * @param {(why: string) => unknown} checkpoint
 */
export function checkpointedTradePack(pack, checkpoint) {
  return {
    ...pack,
    take(/** @type {any} */ entries, /** @type {number} */ gold) {
      const handle = pack.take(entries, gold);
      if (handle) checkpoint('trade');
      return handle;
    },
    restore(/** @type {any} */ handle) { pack.restore(handle); checkpoint('trade'); },
    give(/** @type {any} */ received, /** @type {number} */ gold) { pack.give(received, gold); checkpoint('trade'); },
  };
}

/** @param {(run: () => void) => unknown} [schedule] */
export function createSaveSoon(schedule = (run) => setTimeout(run, 0)) {
  let due = false;
  let queued = false;
  /** @type {null | (() => unknown)} */
  let save = null;
  const run = () => {
    queued = false;
    if (!save) return;
    due = false;
    save();
  };
  const ask = () => { if (!queued) { queued = true; schedule(run); } };
  return {
    changed() { due = true; ask(); },
    ready(/** @type {() => unknown} */ fn) { save = fn; if (due) ask(); },
    get due() { return due; },
  };
}
