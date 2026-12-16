// @ts-check
// RP5 ground poses: sitting on the ground and kneeling, started by the /sit and /kneel gestures and ridden on the pose
// as `gp` (absent when standing). Pure: no DOM, no network, no clock. The cancel set follows the chair's
// (worldModes.js SIT1): a step, a jump or fall, a swing, a cast, a shot, a blow taken, death, a room left, a mount,
// a climb or a seat all stand the body up. Others draw it lowered (2D dolls and sprites) or crouched/seated (3D rigs).

export const GROUND_POSES = Object.freeze({ sit: 1, kneel: 2 });
export const GROUND_POSE_MAX = 2;
/** How far a 2D doll or sprite is lowered, by code (metres). */
export const GROUND_SINK = Object.freeze([0, 0.75, 0.45]);
/** 3D sitting on the ground: the seat solver's pelvis drop and where hands and feet go (player/seatPose.js). */
export const GROUND_SIT_SHAPE = Object.freeze({ drop: 0.9, top: 0.05, handAhead: -0.2, footAhead: 0.62 });
/** Moving the feet further than this, or the height by more than GROUND_RISE_M, stands the body up. */
export const GROUND_MOVE_M = 0.08;
export const GROUND_RISE_M = 0.25;

/** @param {unknown} verb */
export const groundPoseOfVerb = (verb) => (typeof verb === 'string' && Object.hasOwn(GROUND_POSES, verb) ? GROUND_POSES[/** @type {'sit'|'kneel'} */ (verb)] : 0);
/** @param {unknown} gp */
export const groundPoseCode = (gp) => (Number.isInteger(gp) && /** @type {number} */ (gp) >= 1 && /** @type {number} */ (gp) <= GROUND_POSE_MAX ? /** @type {number} */ (gp) : 0);
/** The pose's field: `{ gp }` when posed, else nothing, so a standing pose keeps its old bytes. @param {unknown} gp */
export const groundPoseWire = (gp) => { const c = groundPoseCode(gp); return c ? { gp: c } : {}; };
/** How far to lower a peer's 2D body for its ground pose. @param {any} shown */
export const groundSink = (shown) => GROUND_SINK[groundPoseCode(shown?.gp)] ?? 0;

/**
 * @typedef {{ pos: number[], an: number, cn: number, ar: number, hp: number, room: string|null,
 *   riding?: boolean, climbing?: boolean, seated?: boolean }} GroundSample
 */

/** Why a pose may not start here, or null. @param {GroundSample} s */
export function groundPoseRefusal(s) {
  if (!(s.hp > 0)) return 'dead';
  if (s.riding) return 'riding';
  if (s.climbing) return 'climbing';
  if (s.seated) return 'seated';
  return null;
}

/** Why a held pose ends on this sample, or null to keep it. `at` is the sample taken when it started.
 *  @param {GroundSample} at @param {GroundSample} now */
export function groundPoseEnds(at, now) {
  if (!(now.hp > 0)) return 'dead';
  if (now.hp < at.hp) return 'hurt';
  if (now.room !== at.room) return 'room';
  if (now.riding || now.climbing || now.seated) return 'busy';
  if (now.an !== at.an || now.cn !== at.cn || now.ar !== at.ar) return 'act';
  if (Math.abs(now.pos[1] - at.pos[1]) > GROUND_RISE_M) return 'rise';
  if (Math.hypot(now.pos[0] - at.pos[0], now.pos[2] - at.pos[2]) > GROUND_MOVE_M) return 'move';
  return null;
}
