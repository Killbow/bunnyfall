import { capsuleFits, PARKOUR_TOP_MIN_NY } from '../player/parkour.js';

export const GUARD_SEARCH_REACH = 0.75;
const STEP_SECONDS = 2.5;
const PROGRESS = 0.3;
const MAX_FLOOR_CHANGE = 0.65;
const SWEEP_SPOKES = 6;
const TURN_STEP = 2 * Math.PI / SWEEP_SPOKES;
const SWEEP_RADII = [3.5, 5.5, 1.75];
const DOWN = [0, -1, 0];

export function beginGuardSearch(ai, origin, heading) {
  const dx = origin[0] - ai.feet[0], dz = origin[2] - ai.feet[2];
  const toward = Math.hypot(dx, dz) > GUARD_SEARCH_REACH ? Math.atan2(dx, dz) : ai.yaw;
  return {
    anchor: origin.slice(), goal: origin.slice(), heading: heading ?? toward,
    look: ai.yaw, leg: 0, sweeping: false, closest: Infinity, progressAt: ai._clock, retryAt: 0,
  };
}

function sweepPoint(ai, search) {
  const { collider, height } = ai;
  const [x, y, z] = search.anchor;
  for (let i = 0; i < SWEEP_SPOKES; i++) {
    const leg = search.leg++;
    const yaw = search.heading + TURN_STEP * leg * ai._guardSearchSide;
    const radius = SWEEP_RADII[Math.floor(leg / SWEEP_SPOKES) % SWEEP_RADII.length];
    const px = x + Math.sin(yaw) * radius, pz = z + Math.cos(yaw) * radius;
    if (Math.hypot(px - ai.feet[0], pz - ai.feet[2]) <= GUARD_SEARCH_REACH) continue;
    const hit = collider.surfaceHit?.([px, y + MAX_FLOOR_CHANGE, pz], DOWN, 2 * MAX_FLOOR_CHANGE);
    if (!Number.isFinite(hit?.dist) || !(hit.normal?.[1] >= PARKOUR_TOP_MIN_NY)) continue;
    const point = [px, y + MAX_FLOOR_CHANGE - hit.dist, pz];
    if (capsuleFits(collider, [px, point[1] + 0.04, pz], height)) return point;
  }
  return null;
}

export function nextGuardSearchGoal(ai, search) {
  const now = ai._clock;
  if (search.goal) {
    const [x, y, z] = search.goal;
    const distance = Math.hypot(x - ai.feet[0], y - ai.feet[1], z - ai.feet[2]);
    const arrived = distance <= GUARD_SEARCH_REACH;
    if (distance < search.closest - PROGRESS) {
      search.closest = distance;
      search.progressAt = now;
    }
    if (!arrived && (now - search.progressAt < STEP_SECONDS || ai.guardClimbing || ai._roofJump)) return search.goal;
    if (!search.sweeping && !arrived) search.anchor = ai.feet.slice();
    search.sweeping = true;
  } else if (now < search.retryAt) return null;

  search.goal = sweepPoint(ai, search);
  search.closest = Infinity;
  search.progressAt = now;
  if (!search.goal) {
    search.look += TURN_STEP * ai._guardSearchSide;
    search.retryAt = now + 0.6;
  }
  return search.goal;
}

export function offsetGuardSearch(search, offset) {
  for (const point of [search.anchor, search.goal]) {
    if (point) for (let axis = 0; axis < 3; axis++) point[axis] += offset[axis];
  }
}
