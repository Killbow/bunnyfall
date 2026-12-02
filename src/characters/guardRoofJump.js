import { CAPSULE_RADIUS, GRAVITY, JUMP_SPEED } from '../player/motor.js';
import { capsuleFits, PARKOUR_TOP_MIN_NY } from '../player/parkour.js';

const DOWN = [0, -1, 0];
const PROBE_STEP = 0.25;
const RUNUP_REACH = 2;
const TAKEOFF_INSET = 0.14;
const LANDING_INSET = CAPSULE_RADIUS + 0.12;
const MIN_GAP = 0.6;
const MAX_GAP = 5;
const MAX_ROOF_RISE = 1.4;
const MAX_ROOF_DROP = 0.8;
const LAUNCH_UP_SPEED = JUMP_SPEED * 1.4;
export const ROOF_JUMP_CATCH_DROP = 1.65;

function roofY(collider, x, z, top, bottom) {
  const hit = collider.surfaceHit([x, top, z], DOWN, top - bottom);
  return hit.key != null && Number.isFinite(hit.dist) && hit.normal?.[1] >= PARKOUR_TOP_MIN_NY ? top - hit.dist : null;
}

export function planGuardRoofJump(ai, target) {
  const { collider, feet: [x, y, z], speed } = ai;
  if (!ai.isGrounded || !collider.surfaceHit || !collider.penetrationAt || speed <= 0) return null;
  const dx = target[0] - x, dz = target[2] - z;
  const distance = Math.hypot(dx, dz);
  if (distance <= MIN_GAP || target[1] < y - MAX_ROOF_DROP || target[1] > y + MAX_ROOF_RISE + ROOF_JUMP_CATCH_DROP) return null;
  const dir = [dx / distance, 0, dz / distance];
  const targetY = roofY(collider, target[0], target[2], target[1] + 0.25, Math.max(y - MAX_ROOF_DROP, target[1] - ROOF_JUMP_CATCH_DROP));
  if (targetY === null || targetY > y + MAX_ROOF_RISE) return null;

  const at = (d, top, bottom) => roofY(collider, x + dir[0] * d, z + dir[2] * d, top, bottom);
  const onNearRoof = (d) => at(d, y + 0.3, y - 0.45) !== null;
  if (!onNearRoof(0)) return null;
  let edge = PROBE_STEP;
  while (edge <= RUNUP_REACH && onNearRoof(edge)) edge += PROBE_STEP;
  if (edge > RUNUP_REACH) return null;
  let lastRoof = edge - PROBE_STEP;
  for (let i = 0; i < 4; i++) {
    const mid = (lastRoof + edge) / 2;
    if (onNearRoof(mid)) lastRoof = mid;
    else edge = mid;
  }
  if (at(edge + MIN_GAP / 2, y + MAX_ROOF_RISE, y - MAX_ROOF_DROP) !== null) return null;

  const runup = Math.max(0, lastRoof - TAKEOFF_INSET);
  const airSpeed = speed * 1.25;
  for (let front = edge + MIN_GAP; front <= Math.min(distance, edge + MAX_GAP); front += PROBE_STEP) {
    const farY = at(front, targetY + 0.3, targetY - 0.45);
    if (farY === null) continue;
    const wallAt = front - runup;
    const timeToWall = Math.max(0, wallAt - CAPSULE_RADIUS) / airSpeed;
    const yAtWall = y + LAUNCH_UP_SPEED * timeToWall - 0.5 * GRAVITY * timeToWall ** 2;
    if (yAtWall < farY - ROOF_JUMP_CATCH_DROP) return null;
    const land = front + LANDING_INSET;
    const landY = at(land, farY + 0.3, farY - 0.45);
    if (landY === null || !capsuleFits(collider, [x + dir[0] * land, landY + 0.04, z + dir[2] * land], ai.height)) return null;
    return {
      dir, runup, airSpeed, landingDistance: land - runup, catchAfter: wallAt - CAPSULE_RADIUS - PROBE_STEP,
      traveled: 0, elapsed: 0, roofY: farY, airborne: false,
    };
  }
  return null;
}

export function advanceGuardRoofJump(ai, jump, dt) {
  const { dir } = jump;
  const [x, y, z] = ai.feet;
  if (jump.runup > 0) {
    const step = Math.min(jump.runup, ai.speed * dt);
    const result = ai.collider.move(ai.feet, dir[0] * step, -0.05, dir[2] * step, ai.controllerHeight, true, true, false, true);
    ai.isGrounded = result.grounded;
    ai.collidedSides = !!result.sides;
    ai._trackFall(result.grounded);
    const progress = (ai.feet[0] - x) * dir[0] + (ai.feet[2] - z) * dir[2];
    jump.runup = jump.runup - progress > 1e-4 ? jump.runup - progress : 0;
    return result.grounded && progress >= step * 0.5;
  }

  if (!jump.airborne) {
    jump.airborne = true;
    ai.velY = LAUNCH_UP_SPEED;
    ai.lastGroundedY = y;
  }
  const vertical = (ai.velY - 0.5 * GRAVITY * dt) * dt;
  ai.velY -= GRAVITY * dt;
  const step = Math.min(jump.airSpeed * dt, Math.max(0, jump.landingDistance - jump.traveled));
  const result = ai.collider.move(ai.feet, dir[0] * step, vertical, dir[2] * step, ai.controllerHeight, false, true, true);
  jump.traveled += (ai.feet[0] - x) * dir[0] + (ai.feet[2] - z) * dir[2];
  jump.elapsed += dt;
  const landed = result.grounded && ai.velY <= 0;
  ai.isGrounded = landed;
  ai.collidedSides = !!result.sides;
  if (landed || result.hitCeiling && ai.velY > 0) ai.velY = 0;
  ai._trackFall(landed);
  return !landed && jump.elapsed < 1.2 && ai.feet[1] >= jump.roofY - ROOF_JUMP_CATCH_DROP;
}
