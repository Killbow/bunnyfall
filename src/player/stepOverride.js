// @ts-check
// One seam where a mechanism can take over the walking player's step for a while (Dungeon Systems' ladder and
// ballista seat): the owner returns true to say it moved the body itself this frame. One owner at a time.

/** @type {null | ((motor: any, dt: number, input: any, yaw: number, pitch: number) => boolean)} */
let owner = null;

/** Sets (or, with null, clears) the step owner; returns a function that clears it if it is still this one. */
export function setStepOverride(fn) {
  owner = fn;
  return () => { if (owner === fn) owner = null; };
}

/** Called by PlayerMotor._step before its own movement. */
export function stepOverride(motor, dt, input, yaw, pitch) {
  return !!owner && owner(motor, dt, input, yaw, pitch) === true;
}
