// @ts-check
// One seam where a mechanism can take over the walking player's step for a while (Dungeon Systems' ladder and
// ballista seat): the owner returns true to say it moved the body itself this frame. Several Dungeon Systems hosts can
// be open at once (a fort's ballistas and its traps), so owners stack: the newest is asked first, and the first that
// says it moved the body wins the frame. An owner only says so while it holds the player (on a ladder, in a seat).

/** @type {Array<(motor: any, dt: number, input: any, yaw: number, pitch: number) => boolean>} */
const owners = [];

/** Adds a step owner (null adds nothing); returns a function that removes it again. */
export function setStepOverride(fn) {
  if (!fn) return () => {};
  owners.push(fn);
  return () => { const i = owners.lastIndexOf(fn); if (i >= 0) owners.splice(i, 1); };
}

/** Called by PlayerMotor._step before its own movement. */
export function stepOverride(motor, dt, input, yaw, pitch) {
  for (let i = owners.length - 1; i >= 0; i--) if (owners[i](motor, dt, input, yaw, pitch) === true) return true;
  return false;
}
