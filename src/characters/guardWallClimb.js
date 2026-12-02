import { EnhancedEnemyAI } from '../ai/enhancedMotor.js';
import { releaseTactics } from '../ai/tactics.js';
import { CAPSULE_RADIUS, FALL_DAMAGE_THRESHOLD, FALL_HP_PER_METRE } from '../player/motor.js';
import { moveClear, movePoint, offsetMove, PARKOUR_AIR_LOW, PARKOUR_EAVE_OUT, PARKOUR_FIT_EPS, PARKOUR_TOP_MIN_NY, PARKOUR_WALL_REACH, planMantle, senseLedge } from '../player/parkour.js';
import { EnemyAI, FALL_CHECK_AHEAD, MOVE_YAW_GATE_DEG, OBSTACLE_CAST_RADIUS, OBSTACLE_CHECK_DISTANCE, turnTowards, withinYaw } from './enemyMotor.js';
import { advanceGuardRoofJump, planGuardRoofJump } from './guardRoofJump.js';
import { beginGuardSearch, GUARD_SEARCH_REACH, nextGuardSearchGoal, offsetGuardSearch } from './guardSearch.js';

export const GUARD_CLIMB_SPEED_SCALE = 0.4;
export const GUARD_CLIMB_MIN_RISE = 0.6;
export const GUARD_CLIMB_WALL_REACH = OBSTACLE_CAST_RADIUS + OBSTACLE_CHECK_DISTANCE + 0.05;
export const GUARD_CLIMB_MAX_NORMAL_Y = 0.5;
const LEDGE_RETRY_SECONDS = 0.12;
const MANTLE_SKILL = 50;
const DOWN = [0, -1, 0];

function wallDirection(ai, heading) {
  if (typeof ai.collider.raycastHit !== 'function') return heading;
  for (const y of [ai.height * 0.35, ai.height * 0.75]) {
    const hit = ai.collider.raycastHit([ai.feet[0], ai.feet[1] + y, ai.feet[2]], heading, GUARD_CLIMB_WALL_REACH);
    if (!Number.isFinite(hit?.dist) || ai.isActionDoor(hit.key)) continue;
    const n = hit.normal;
    if (!n) return heading;
    const l = Math.hypot(n[0], n[2]);
    if (l > 1e-4 && Math.abs(n[1]) <= GUARD_CLIMB_MAX_NORMAL_Y) return [-n[0] / l, 0, -n[2] / l];
  }
  return null;
}

function roofMantle(ai, heading) {
  const { collider, feet, height, predictedTargetPos: target } = ai;
  if (!collider.surfaceHit || !collider.penetrationAt) return null;
  const high = height + 0.65;
  if (Number.isFinite(collider.raycast([feet[0], feet[1] + high, feet[2]], heading, CAPSULE_RADIUS + PARKOUR_WALL_REACH))) return null;
  const geometry = { low: PARKOUR_AIR_LOW, high, radius: CAPSULE_RADIUS, stand: height, crouch: height };
  // An overhang can require a step away from the wall before the guard can pull up.
  for (const back of [0, PARKOUR_EAVE_OUT / 2, PARKOUR_EAVE_OUT]) {
    const start = [feet[0] - heading[0] * back, feet[1], feet[2] - heading[2] * back];
    const ledge = senseLedge(collider, start, heading, geometry);
    if (!ledge.mantle || ai.isActionDoor(ledge.faceKey) || ledge.lipY > target[1] + CAPSULE_RADIUS) continue;
    const mantle = planMantle(start, ledge, MANTLE_SKILL);
    if (back === 0) return mantle;
    const retreat = { from: feet.slice(), up: start, to: start.slice(), split: 1, arc: 0, t: 0, dur: back / ai.speed, next: mantle };
    if (moveClear(collider, retreat, height)) return retreat;
  }
  return null;
}

const guardWallClimber = (Base) => class extends Base {
  constructor(collider, feet, yawRad, opts = {}) {
    super(collider, feet, yawRad, opts);
    this.canClimbWalls = typeof opts.canClimbWalls === 'function' ? opts.canClimbWalls : () => !!opts.canClimbWalls;
    this.guardClimbing = false;
    this._guardLedgeRetryAt = 0;
    this._roofJumpProbeAt = 0;
    this._guardSearchSide = opts.navSeed & 1 ? -1 : 1;
  }

  _guardHasTrail() {
    return this.canClimbWalls() && this.isHostile && this.targetIsLocalPlayer && this.giveUpTimer > 0 && this.lastKnownTargetPos !== null;
  }

  get searchingLastKnownPlayer() { return this._guardHasTrail() && !this.detected; }

  _guardPursuing() {
    return this.canClimbWalls() && this.isHostile && this.canAct && !this._guardPaused && !this.fleeLeft && !this.walkGoal
      && this.giveUpTimer > 0 && this.targetIsLocalPlayer && this.predictedTargetPos && !this._guardSearch?.sweeping;
  }

  _listenForTarget(senses) {
    return this._guardHasTrail() ? !senses.movingLessThanHalfSpeed : super._listenForTarget(senses);
  }

  _stealthCheck(senses) { return !this._guardHasTrail() && super._stealthCheck(senses); }

  _senses(playerFeet, senses, rays) {
    const previous = this.lastKnownTargetPos;
    const tracked = this.detected;
    // Cached sight can stamp the player's new position after they round a corner.
    super._senses(playerFeet, senses, rays || this._guardHasTrail());
    if (!this._guardHasTrail()) return;
    if (!this.detected) {
      this.inSight = false;
      this.doorKey = null;
      return;
    }
    const next = this.lastKnownTargetPos;
    if (tracked && previous && next !== previous) {
      const dx = next[0] - previous[0], dz = next[2] - previous[2];
      if (Math.hypot(dx, dz) > 0.01) this._guardTrailYaw = Math.atan2(dx, dz);
    }
    if (this._guardSearch) this._clearGuardSearch();
  }

  _clearGuardSearch() {
    this._guardSearch = null;
    this._guardTrailYaw = null;
    this._resetGuardSearchRoute();
  }

  _resetGuardSearchRoute() {
    this.avoidObstaclesTimer = 0;
    if (this.nav) { this.path = null; this.repathT = 0; }
  }

  _repathToward(chf, goal, dt) {
    const searchGoal = this._guardSearch ? this._guardSearch.goal : goal;
    return searchGoal ? super._repathToward(chf, searchGoal, dt) : false;
  }

  _classicTick(playerFeet, paused) {
    if (paused || !this.searchingLastKnownPlayer) return super._classicTick(playerFeet, paused);
    if (!this._guardSearch) {
      if (this._tac) releaseTactics(this);
      this._guardSearch = beginGuardSearch(this, this.lastKnownTargetPos, this._guardTrailYaw);
      this._resetGuardSearchRoute();
    }
    const search = this._guardSearch;
    const previous = search.goal;
    const goal = nextGuardSearchGoal(this, search);
    if (goal !== previous) this._resetGuardSearchRoute();
    this.stopDistance = GUARD_SEARCH_REACH;
    this._tacDir = null;
    if (!goal) {
      this.moving = false;
      this.yaw = turnTowards(this.yaw, Math.sin(search.look), Math.cos(search.look));
      return;
    }
    if (this.avoidObstaclesTimer > 0) this.destination = this.detourDestination;
    else if (this.path && this.pathI < this.path.length && this.nav?.()) super._getDestination(goal);
    else this.destination = goal.slice();
    const dx = this.destination[0] - this.feet[0], dz = this.destination[2] - this.feet[2];
    this.moving = withinYaw(this.yaw, dx, dz, MOVE_YAW_GATE_DEG);
    if (!this.moving) this.yaw = turnTowards(this.yaw, dx, dz);
  }

  _step(dt, playerFeet, senses, paralyzed = false, paused = false) {
    this._guardPaused = paused;
    if (paused || paralyzed || this.knockbackSpeed > 0 || this.levitating || this.fleeLeft || this.walkGoal) {
      this._releaseGuardClimb();
      this._roofJump = null;
    }
    super._step(dt, playerFeet, senses, paralyzed, paused);
    if (this._guardSearch && !this.searchingLastKnownPlayer) this._clearGuardSearch();
  }

  _fallCheck(dir) {
    super._fallCheck(dir);
    if (!this.fallDetected || !this._guardPursuing() || !this.collider.surfaceHit) return;
    const [x, y, z] = this.feet;
    const [tx, ty, tz] = this.predictedTargetPos;
    const dx = tx - x, dz = tz - z;
    if (ty >= y - GUARD_CLIMB_MIN_RISE || dx * dir[0] + dz * dir[2] <= Math.hypot(dx, dz) * 0.9) return;
    const health = this.vitals?.()?.health ?? 1;
    const maxDrop = FALL_DAMAGE_THRESHOLD + Math.max(0, (health - 1) / FALL_HP_PER_METRE);
    const landing = this.collider.surfaceHit([x + dir[0] * FALL_CHECK_AHEAD, y, z + dir[2] * FALL_CHECK_AHEAD], DOWN, maxDrop);
    if (Number.isFinite(landing.dist) && landing.normal?.[1] >= PARKOUR_TOP_MIN_NY) this.fallDetected = false;
  }

  _guardClimbStep(dt, pace) {
    if (!this._guardPursuing()) return false;
    const target = this.predictedTargetPos;
    if (this._guardMantle) {
      if (target[1] + CAPSULE_RADIUS < (this._guardMantle.next ?? this._guardMantle).to[1]) return false;
      return this._guardMantleStep(dt);
    }
    if (target[1] - this.feet[1] < GUARD_CLIMB_MIN_RISE || this.speed <= 0) return false;
    const heading = this._guardWall ?? [Math.sin(this.yaw), 0, Math.cos(this.yaw)];
    if (!this._guardWall) {
      if (this.avoidObstaclesTimer > 0 || this._tacDir) return false;
      this._obstacleCheck(heading);
      if (!this.obstacleDetected || this.foundDoor) return false;
    }
    if (this._guardWall && this._clock >= this._guardLedgeRetryAt) {
      this._guardLedgeRetryAt = this._clock + LEDGE_RETRY_SECONDS;
      this._guardMantle = roofMantle(this, heading);
      if (this._guardMantle) return this._guardMantleStep(dt);
    }
    const wall = wallDirection(this, heading);
    if (!wall) return false;
    const beforeY = this.feet[1];
    const speed = this.speed * pace;
    const r = this.collider.move(this.feet,
      wall[0] * speed * dt, speed * GUARD_CLIMB_SPEED_SCALE * dt, wall[2] * speed * dt,
      this.controllerHeight, false);
    this._holdGuardClimb(wall, r.grounded);
    if (this.feet[1] > beforeY + 1e-4 && !r.hitCeiling) return true;
    this._releaseGuardClimb();
    this._findDetour(heading);
    return true;
  }

  _guardMantleStep(dt) {
    const move = this._guardMantle;
    move.t = Math.min(1, move.t + dt / move.dur);
    const next = movePoint(move, move.t);
    const [x, y, z] = this.feet;
    const r = this.collider.move(this.feet, next[0] - x, next[1] - y, next[2] - z, this.height, false, false, true);
    if (r.hitCeiling || Math.hypot(this.feet[0] - next[0], this.feet[1] - next[1], this.feet[2] - next[2]) > PARKOUR_FIT_EPS) return false;
    this._holdGuardClimb(this._guardWall, r.grounded);
    if (move.t === 1) {
      this._guardMantle = move.next ?? null;
      if (!this._guardMantle) this._releaseGuardClimb();
    }
    return true;
  }

  _holdGuardClimb(heading, grounded) {
    this._guardWall = heading;
    this.guardClimbing = true;
    this.isGrounded = !!grounded;
    this.collidedSides = false;
    this.velY = 0;
    this._restGrounded = false;
    this._airborne = false;
    this.lastGroundedY = this.feet[1];
    this.yaw = Math.atan2(heading[0], heading[2]);
    this.moving = true;
    this.avoidObstaclesTimer = 0;
  }

  _releaseGuardClimb() {
    this._guardWall = null;
    this._guardMantle = null;
    this.guardClimbing = false;
  }

  _roofJumpStep(dt) {
    const chasing = this._guardPursuing();
    const target = this.lastKnownTargetPos ?? this.predictedTargetPos;
    if (!this._roofJump?.airborne && (!chasing || this.guardClimbing || this._blowHold === true)) {
      this._roofJump = null;
      return false;
    }
    if (!this._roofJump && this.isGrounded && this._clock >= this._roofJumpProbeAt) {
      this._roofJumpProbeAt = this._clock + LEDGE_RETRY_SECONDS;
      this._roofJump = planGuardRoofJump(this, target);
    }
    const jump = this._roofJump;
    if (!jump) return false;
    if (!jump.airborne && target[1] < jump.roofY - GUARD_CLIMB_MIN_RISE) {
      this._roofJump = null;
      return false;
    }

    this.yaw = Math.atan2(jump.dir[0], jump.dir[2]);
    this.moving = true;
    this._restGrounded = false;
    this.avoidObstaclesTimer = 0;
    const active = advanceGuardRoofJump(this, jump, dt);
    if (active && chasing && jump.airborne && this.velY <= 0 && jump.traveled >= jump.catchAfter
      && jump.roofY - this.feet[1] >= GUARD_CLIMB_MIN_RISE) {
      const wall = wallDirection(this, jump.dir);
      if (wall) {
        this._holdGuardClimb(wall, false);
        this._roofJump = null;
      }
    } else if (!active) {
      this._roofJump = null;
      this._roofJumpProbeAt = this._clock + 0.5;
    }
    return true;
  }

  _walkStep(dt, pace = 1) {
    if (this._roofJumpStep(dt)) return;
    if (this._guardClimbStep(dt, pace)) return;
    this._releaseGuardClimb();
    super._walkStep(dt, pace);
  }

  _standAfresh() {
    super._standAfresh();
    this._releaseGuardClimb();
    this._guardLedgeRetryAt = 0;
    this._roofJump = null;
    this._roofJumpProbeAt = 0;
    this._clearGuardSearch();
  }

  offsetOrigin(offset) {
    super.offsetOrigin(offset);
    if (this._guardMantle) offsetMove(this._guardMantle, offset);
    if (this._roofJump) this._roofJump.roofY += offset[1];
    if (this._guardSearch) offsetGuardSearch(this._guardSearch, offset);
  }

  _stuckWatch(...args) {
    if (!this.guardClimbing && !this._roofJump) return super._stuckWatch?.(...args) ?? false;
    this.stuckT = 0;
    this.lastX = this.feet[0];
    this.lastZ = this.feet[2];
    return false;
  }
};

export class GuardEnemyAI extends guardWallClimber(EnemyAI) {}
export class EnhancedGuardEnemyAI extends guardWallClimber(EnhancedEnemyAI) {}
