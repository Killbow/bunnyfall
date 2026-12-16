import { EnemyAI } from '../characters/enemyMotor.js';
import { findPath } from './navmesh.js';

export const REPATH_INT = 0.4;
export const REPATH_FAIL = 0.5;
export const STUCK_T = 0.6;
export const STUCK_EPS2 = 0.02 * 0.02;
export const STUCK_NUDGE = 0.35;
export const WP_REACH = 0.45;
export const PATH_BUDGET_PER_FRAME = 3;

export const PROJECT_MARGIN = 0.05;

export function navWalkable(chf, x, z) {
  const ix = Math.floor((x - chf.xmin) / chf.cs), iz = Math.floor((z - chf.zmin) / chf.cs);
  if (ix < 0 || iz < 0 || ix >= chf.nx || iz >= chf.nz) return false;
  const i = ix + iz * chf.nx;
  if (chf.walkmask) return (chf.walkmask[i >> 3] & (1 << (i & 7))) !== 0;
  for (const s of chf.spans[i]) if (s.walkable && s.reg) return true;
  return false;
}

export function makeNavWorld() {
  return { pathBudget: PATH_BUDGET_PER_FRAME, budgetPerFrame: PATH_BUDGET_PER_FRAME, navEpoch: 0 };
}

export class EnhancedEnemyAI extends EnemyAI {
  constructor(collider, feet, yawRad, opts = {}) {
    super(collider, feet, yawRad, opts);
    this.nav = opts.nav ?? (() => null);
    this.navWorld = opts.navWorld ?? makeNavWorld();
    this.navSeed = (opts.navSeed ?? 0) >>> 0;
    this.navGoal = opts.navGoal ?? null;
    this.path = null; this.pathI = 1; this.repathT = 0; this.pathEpoch = undefined;
    this.stuckT = 0; this.lastX = feet[0]; this.lastZ = feet[2];
    this.navBroken = false;
    this._wasFollowing = false;
    this.navStats = { repaths: 0, fails: 0, stuckFires: 0, offMesh: 0 };
  }

  _repathToward(chf, goal, dt) {
    const world = this.navWorld;
    if (this.path && world.navEpoch !== undefined && this.pathEpoch !== world.navEpoch) { this.path = null; this.repathT = 0; }
    if ((this.repathT -= dt) > 0) return false;
    if (world.pathBudget-- <= 0) return false;
    const np = findPath(chf, this.feet, goal) ?? this._routeOffMesh(chf, goal);
    this.navStats.repaths++;
    if (np) { this.path = np; this.pathI = 1; this.repathT = REPATH_INT; this.pathEpoch = world.navEpoch; }
    else { this.path = null; this.repathT = REPATH_FAIL; this.navStats.fails++; }
    return true;
  }

  _routeOffMesh(chf, goal) {
    const on = this.navGoal?.(goal);
    const p = on ? findPath(chf, this.feet, on) : null;
    if (!p) return null;
    this.navStats.offMesh++;
    p.push([goal[0], goal[1], goal[2]]);
    return p;
  }

  _stuckWatch(chf, hx, hz, dt) {
    const dx = this.feet[0] - this.lastX, dz = this.feet[2] - this.lastZ;
    this.lastX = this.feet[0]; this.lastZ = this.feet[2];
    if (dx * dx + dz * dz > STUCK_EPS2) { this.stuckT = 0; return false; }
    if ((this.stuckT += dt) < STUCK_T) return false;
    this.stuckT = 0;
    const hl = Math.hypot(hx, hz) || 1, side = ((this.navSeed >>> 7) & 1) ? 1 : -1;
    for (const s of [side, -side]) {
      const ox = (-hz / hl) * s, oz = (hx / hl) * s;
      const nx = this.feet[0] + ox * STUCK_NUDGE, nz = this.feet[2] + oz * STUCK_NUDGE;
      if (!navWalkable(chf, nx, nz)) continue;
      // _fallCheck returns no fall when obstacleDetected, foundUpwardSlope, or foundDoor is set, so the probe
      // clears them and restores them.
      const od = this.obstacleDetected, us = this.foundUpwardSlope, fd = this.foundDoor;
      this.obstacleDetected = false; this.foundUpwardSlope = false; this.foundDoor = false;
      this._fallCheck([ox, 0, oz]);
      const drop = this.fallDetected;
      this.obstacleDetected = od; this.foundUpwardSlope = us; this.foundDoor = fd; this.fallDetected = false;
      if (drop) continue;
      // The nudge moves through collider.move, never by writing the position.
      const moveResult = this.collider.move(this.feet, nx - this.feet[0], 0, nz - this.feet[2], this.controllerHeight);
      this.isGrounded = moveResult.grounded;
      this.collidedSides = !!moveResult.sides;
      break;
    }
    this.path = null; this.repathT = 0;
    this.navStats.stuckFires++;
    return true;
  }

  _step(dt, playerFeet, senses = null, paralyzed = false, paused = false) {
    super._step(dt, playerFeet, senses, paralyzed, paused);
    if (this.navBroken) return;
    const chf = this.nav();
    if (!chf) { this.path = null; return; }
    try {
      if (this._following !== this._wasFollowing) { this._wasFollowing = this._following; this.path = null; this.repathT = 0; }
      if (this._following) {
        if (this.path && this.moving) this._stuckWatch(chf, Math.sin(this.yaw), Math.cos(this.yaw), dt);
        else { this.stuckT = 0; this.lastX = this.feet[0]; this.lastZ = this.feet[2]; }
        return;
      }
      const pursuing = this.canAct && this.giveUpTimer > 0 && this.predictedTargetPos !== null;
      if (!pursuing) { this.path = null; this.stuckT = 0; this.lastX = this.feet[0]; this.lastZ = this.feet[2]; return; }
      this._repathToward(chf, this.predictedTargetPos, dt);
      if (this.path && this.moving) {
        this._stuckWatch(chf, Math.sin(this.yaw), Math.cos(this.yaw), dt);
      } else { this.stuckT = 0; this.lastX = this.feet[0]; this.lastZ = this.feet[2]; }
    } catch (e) {
      // A throw in the route logic marks the motor broken, so the enemy stays classic from then on.
      this.navBroken = true; this.path = null;
      console.warn('[enhanced-ai] motor fell back to classic:', e?.message ?? e);
    }
  }

  // The route reaches the motor only through _getDestination; everything after the classic tick keys off
  // this.destination.
  _getDestination(targetFeet) {
    if (this.avoidObstaclesTimer > 0 || !this.path || this.pathI >= this.path.length || this.nav() == null) {
      return super._getDestination(targetFeet);
    }
    let wp = this.path[this.pathI];
    while (this.pathI < this.path.length - 1 && Math.hypot(wp[0] - this.feet[0], wp[2] - this.feet[2]) <= WP_REACH) wp = this.path[++this.pathI];
    const last = this.pathI === this.path.length - 1;
    const p = this.predictedTargetPos;
    // In sight and inside stopDistance of the target, the destination is the target, so a stopped enemy faces it. A
    // ranged enemy (a bow, or magicka to cast) in sight takes the target too, as the classic _getDestination does:
    // the ranged branch stands it still and turns it toward the destination, and its shot and cast gates ask for the
    // target, so a route corner off to one side left it standing without ever shooting or casting.
    const ranged = this.hasBowAttack || this.hasMagickaToCast();
    if (!last && p && this.inSight && (this._dist <= this.stopDistance || ranged)) { this.destination = [p[0], this._aimY(p[1]), p[2]]; return; }
    // The route supplies x and z only; a corner takes the enemy's own y and the goal takes classic's aim y.
    const y = last ? this._aimY(this.predictedTargetPos[1]) : this.feet[1];
    const dx = wp[0] - this.feet[0], dz = wp[2] - this.feet[2];
    const d = Math.hypot(dx, dz);
    // The destination is the waypoint's direction extended to stopDistance, so the stop check cannot fire on a
    // corner.
    // The final point is never extended.
    const reach = this.stopDistance + PROJECT_MARGIN;
    if (last || d <= 1e-6 || d >= reach) { this.destination = [wp[0], y, wp[2]]; return; }
    const k = reach / d;
    this.destination = [this.feet[0] + dx * k, y, this.feet[2] + dz * k];
  }

  _followGoal(leader, dt) {
    const trail = this._trailGoal(leader, dt);
    if (trail) return trail;
    if (this.navBroken || this.avoidObstaclesTimer > 0) return leader;
    const chf = this.nav();
    if (!chf) { this.path = null; return this._nearestCrumb() ?? leader; }
    try {
      this._repathToward(chf, leader, dt);
      if (!this.path) return this._nearestCrumb() ?? leader;
      if (this.pathI >= this.path.length - 1) return leader;
      let wp = this.path[this.pathI];
      while (this.pathI < this.path.length - 1 && Math.hypot(wp[0] - this.feet[0], wp[2] - this.feet[2]) <= WP_REACH) wp = this.path[++this.pathI];
      return this.pathI === this.path.length - 1 ? leader : wp;
    } catch (e) {
      this.navBroken = true; this.path = null;
      console.warn('[enhanced-ai] follow fell back to classic:', e?.message ?? e);
      return leader;
    }
  }

  standAt(feet) {
    this.feet[0] = feet[0]; this.feet[1] = feet[1]; this.feet[2] = feet[2];
    this._standAfresh();
    this.path = null; this.pathI = 1; this.repathT = 0; this.stuckT = 0; this.lastX = feet[0]; this.lastZ = feet[2];
  }

  resumeLive() {
    super.resumeLive();
    this.path = null; this.pathI = 1; this.repathT = 0; this.pathEpoch = undefined;
  }
}
