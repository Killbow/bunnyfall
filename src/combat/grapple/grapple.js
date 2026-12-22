// The Grappling Hook. Any character with one (item 565) in the pack throws it on the GrapplingHook key. The weapon rig
// starts the throw (grappleClick) and draws its frames (grappleFrame); the player motor runs the flight and the rope
// (grappleStep). The rope is physical: gravity and momentum stay on, the reel pulls in, and the rope only pulls, so the
// body swings. Holding the key holds the rope's length; Jump or a second press lets go with the momentum kept.

import { t } from '../../ui/textManager.js';
import { capsuleFits, wallContact, parkourRefusal, PARKOUR_GRIP_MIN } from '../../player/parkour.js';
import {
  GRAPPLE_RANGE, HOOK_SPEED, PULL_SPEED, GRAPPLE_COOLDOWN_S, GRAPPLE_MISS_COOLDOWN_S, PULL_ARRIVE, FLOOR_NORMAL_Y,
  LEDGE_REACH, REEL_ACCEL, ROPE_MIN, ROPE_STEER, ROPE_DRAG, ROPE_JUMP_KICK, ROPE_ARRIVE, ROPE_LIFT,
} from '../../characters/heavyGearIds.js';

export const GRAPPLE_FRAME_MS = Object.freeze([200, 70, 60, 40, 60, 80, 120]);
export const GRAPPLE_THROW_FRAME = 3;
const THROW_AT = GRAPPLE_FRAME_MS.slice(0, GRAPPLE_THROW_FRAME).reduce((a, b) => a + b, 0) / 1000;
const ANIM_END = GRAPPLE_FRAME_MS.reduce((a, b) => a + b, 0) / 1000;
const REEL_S = 0.35;
const BODY_RADIUS = 0.35;
const UP = Object.freeze([0, 1, 0]);
const GRAVITY = 20;
const TOP_SPEED = 40;
const GROUND_FRICTION = 6;
const CEILING_NORMAL_Y = 0.3;
const CATCH_S = 0.6;

// The clock advances only in grappleStep, so a paused game does not count the rest down.
const G = {
  clock: 0,
  readyAt: 0,
  restLen: 0,
  anim: -1,
  released: false,
  wanted: false,
  hook: null,
  rope: null,
  pull: null,
  fling: null,
  catchLeft: 0,
  holdKey: false,
  letGo: false,
  say: null,
};

export function bindGrappleSay(say) { G.say = typeof say === 'function' ? say : null; }
const say = (line) => { try { G.say?.(line); } catch { } };

export const grappleThrowing = () => G.anim >= 0;
export const grappleCooldownLeft = () => Math.max(0, G.readyAt - G.clock);
export const grappleCooldownTotal = () => G.restLen;
const busy = () => !!(G.hook || G.rope || G.pull);

export function grappleClick(pressed) {
  if (!pressed) return false;
  if (G.rope) { G.letGo = true; return false; }
  if (G.anim >= 0 || busy()) return false;
  if (grappleCooldownLeft() > 0) { say(t('grapple.coiling', 'The rope is still being coiled.')); return false; }
  G.anim = 0; G.released = false;
  return true;
}

export function grappleFrame(dt) {
  if (G.anim < 0) return 0;
  G.anim += Math.max(0, dt || 0);
  if (!G.released && G.anim >= THROW_AT) { G.released = true; G.wanted = true; }
  if (G.anim >= ANIM_END) { G.anim = -1; G.released = false; return 0; }
  let ms = G.anim * 1000;
  for (let i = 0; i < GRAPPLE_FRAME_MS.length; i++) { if (ms < GRAPPLE_FRAME_MS[i]) return i; ms -= GRAPPLE_FRAME_MS[i]; }
  return 0;
}

export function grappleView() {
  return {
    held: G.anim >= 0 || busy() || grappleCooldownLeft() > 0,
    hook: G.hook ? G.hook.pos : G.rope ? G.rope.anchor : G.pull ? G.pull.anchor : null,
    pulling: !!(G.rope || G.pull),
    cooldownLeft: grappleCooldownLeft(),
    cooldownTotal: G.restLen,
  };
}

// Held down after the catch, the key stops the reel and the rope keeps its length, for swinging.
export function grappleHold(down) { G.holdKey = !!down; }
export const grappleOnRope = () => !!G.rope;
// True while the hook flies, the rope holds, or the finishing pull runs: other movers leave the body alone then.
export const grappleBusy = () => busy();
export function stopGrappleWindup() { if (!G.released) G.anim = -1; }
export function cancelGrapple() {
  G.hook = null; G.rope = null; G.pull = null; G.fling = null; G.catchLeft = 0; G.letGo = false; G.wanted = false; G.anim = -1; G.released = false;
}

const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const groundAt = (c, x, z) => { const h = c?.heightAt?.(x, z); return Number.isFinite(h) ? h : -Infinity; };

// The mesh ray never sees bare ground, so the terrain is found by a march along the throw.
export function castHook(c, eye, dir, range = GRAPPLE_RANGE) {
  let best = null;
  const out = { dist: Infinity, key: null, normal: [0, 0, 0] };
  const h = c?.raycastHit?.(eye, dir, range, null, out);
  if (h && Number.isFinite(h.dist) && h.dist <= range) best = { dist: h.dist, normal: [...h.normal] };
  if (Number.isFinite(groundAt(c, eye[0], eye[2]))) {
    const lim = best ? best.dist : range;
    let prev = 0;
    for (let s = 0.5; s <= lim + 1e-6; s += 0.5) {
      const p = add(eye, dir, s);
      if (p[1] <= groundAt(c, p[0], p[2])) {
        let lo = prev, hi = s;
        for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; const q = add(eye, dir, mid); if (q[1] <= groundAt(c, q[0], q[2])) hi = mid; else lo = mid; }
        const at = add(eye, dir, hi);
        best = { dist: hi, normal: c.groundNormal ? c.groundNormal(at[0], at[2]) : [0, 1, 0] };
        break;
      }
      prev = s;
    }
  }
  return best;
}

function insideWorld(c, p) {
  if (Number.isFinite(groundAt(c, p[0], p[2]))) return true;
  const b = c?.bounds?.();
  if (!b) return true;
  for (let k = 0; k < 3; k++) if (p[k] < b.min[k] - 1 || p[k] > b.max[k] + 1) return false;
  return true;
}

function fitNear(c, p, height, back) {
  const fits = (q) => insideWorld(c, q) && (!c?.penetrationAt || capsuleFits(c, q, height));
  for (let up = 0; up <= 3; up++) {
    for (let k = 0; k <= 6; k++) {
      const q = [p[0] + back[0] * 0.3 * k, p[1] + 0.25 * up, p[2] + back[2] * 0.3 * k];
      if (fits(q)) return q;
    }
  }
  return null;
}

export function pullPlan(c, feet, height, hit, n, dir) {
  const back = unit([-dir[0], 0, -dir[2]]);
  if (n[1] >= FLOOR_NORMAL_Y) {
    const dest = fitNear(c, [hit[0], hit[1] + 0.02, hit[2]], height, back);
    if (!dest) return null;
    return dest[1] > feet[1] + 0.3 ? [add(dest, UP, 0.35), dest] : [dest];
  }
  // The underside of a ceiling or overhang has no footing to reach: the rope only hangs from it. Probing above it
  // would find the inside of the rock and plan a pull into it.
  if (n[1] <= -CEILING_NORMAL_Y) return null;
  const nh = unit([n[0], 0, n[2]]);
  const probe = [hit[0] - nh[0] * (BODY_RADIUS + 0.15), hit[1] + LEDGE_REACH + 0.3, hit[2] - nh[2] * (BODY_RADIUS + 0.15)];
  const down = c?.surfaceHit?.(probe, [0, -1, 0], LEDGE_REACH + 0.8) ?? c?.raycastHit?.(probe, [0, -1, 0], LEDGE_REACH + 0.8);
  if (down && Number.isFinite(down.dist)) {
    const top = [probe[0], probe[1] - down.dist + 0.02, probe[2]];
    const flat = !down.normal || down.normal[1] >= FLOOR_NORMAL_Y;
    if (flat && top[1] >= hit[1] - 0.3 && c?.penetrationAt && capsuleFits(c, top, height)) {
      const lip = [hit[0] + nh[0] * (BODY_RADIUS + 0.1), top[1] + 0.3, hit[2] + nh[2] * (BODY_RADIUS + 0.1)];
      return [lip, top];
    }
  }
  const hang = [hit[0] + nh[0] * (BODY_RADIUS + 0.08), Math.max(hit[1] - (height - 0.2), groundAt(c, hit[0], hit[2])), hit[2] + nh[2] * (BODY_RADIUS + 0.08)];
  const dest = fitNear(c, hang, height, nh);
  return dest ? [dest] : null;
}

function bodyFree(m) {
  return !(m.riding || m.swimming || m.levitating || m.climb?.isClimbing || m._wall || m._pkMove || m.freezeMotor > 0 || m._downLeft > 0);
}

function planKind(n, plan) {
  if (!plan) return null;
  if (n[1] >= FLOOR_NORMAL_Y) return 'floor';
  return plan.length > 1 ? 'ledge' : 'wall';
}

function launch(m, yaw, pitch) {
  if (!bodyFree(m)) { say(t('grapple.cannot', 'You cannot throw the hook now.')); return; }
  const c = m.collider;
  const eye = m.eye;
  const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const from = add(eye, dir, 0.5);
  const hit = castHook(c, eye, dir);
  const plan = hit ? pullPlan(c, m.pos, m.height, add(eye, dir, hit.dist), hit.normal, dir) : null;
  const to = hit ? add(eye, dir, hit.dist) : add(eye, dir, GRAPPLE_RANGE * 0.8);
  // Anything solid holds the hook now: a surface with no footing is still a point to swing from.
  const caught = !!hit;
  G.restLen = caught ? GRAPPLE_COOLDOWN_S : GRAPPLE_MISS_COOLDOWN_S;
  G.readyAt = G.clock + G.restLen;
  G.hook = { pos: [...from], from, to, dir, dist: Math.max(0.5, dist(from, to)), travelled: 0, caught, path: plan,
    kind: hit ? planKind(hit.normal, plan) : null, normal: hit ? [...hit.normal] : null, reel: -1, body: m, last: [...m.pos] };
  if (!hit) say(t('grapple.nothing', 'The hook finds nothing to catch.'));
}

const pivotOf = (m) => [m.pos[0], m.pos[1] + m.height, m.pos[2]];

function catchRope(m, h) {
  const vel = [m._airVelX || 0, m.grounded ? Math.max(0, m.velY || 0) : (m.velY || 0), m._airVelZ || 0];
  // Yanked from the ground toward a hook above the head, the body leaves the floor instead of being dragged along it.
  if (m.grounded && h.to[1] > m.pos[1] + m.height) vel[1] = Math.max(vel[1], ROPE_LIFT);
  G.rope = { anchor: [...h.to], normal: h.normal, kind: h.kind, plan: h.path, len: dist(pivotOf(m), h.to), reel: 0, vel,
    body: m, t: 0, last: [...m.pos], stuck: 0, jumpWas: null };
}

function hookStep(m, dt) {
  const h = G.hook;
  if (h.body !== m || dist(m.pos, h.last) > 1) { G.hook = null; return; }
  h.last = [...m.pos];
  if (h.reel >= 0) {
    h.reel += dt;
    const k = Math.min(1, h.reel / REEL_S);
    const hand = add(m.eye, h.dir, 0.5);
    h.pos = add(h.to, [hand[0] - h.to[0], hand[1] - h.to[1], hand[2] - h.to[2]], k);
    if (k >= 1) G.hook = null;
    return;
  }
  h.travelled = Math.min(h.dist, h.travelled + HOOK_SPEED * dt);
  h.pos = add(h.from, unit([h.to[0] - h.from[0], h.to[1] - h.from[1], h.to[2] - h.from[2]]), h.travelled);
  if (h.travelled < h.dist) return;
  if (!h.caught) { h.reel = 0; return; }
  G.hook = null;
  if (bodyFree(m)) catchRope(m, h);
}

function startPull(m, path, anchor) {
  const total = dist(m.pos, path[path.length - 1]);
  G.rope = null;
  G.pull = { path, i: 0, t: 0, limit: total / PULL_SPEED * 1.8 + 0.8, stuck: 0, last: [...m.pos], anchor: [...anchor], body: m };
}

function endPull(m) {
  G.pull = null;
  m.velY = 0; m._airVelX = 0; m._airVelZ = 0;
  m.falling = false; m.fallStart = m.pos[1];
}

// Letting go keeps the rope's velocity, so a swing or a reel carries on as a throw through the air.
function letGo(m, kick) {
  const v = G.rope.vel;
  G.rope = null;
  m._airVelX = v[0]; m._airVelZ = v[2];
  m.velY = v[1] + (kick ? ROPE_JUMP_KICK : 0);
  m.grounded = false; m.groundKey = null;
  m.jumping = true; m.falling = true; m.fallStart = m.pos[1];
  // A fresh Jump this frame reaches the parkour catch as a press.
  m._pkJumpWas = false;
  G.fling = m;
}

const parkourOn = (m) => !!m.parkour?.enabled?.();

// The wall in front takes the body from the rope: the parkour hold, or the classic climb when parkour is off.
function grabWall(m, dir) {
  const c = wallContact(m.collider, m.pos, dir, m.height, BODY_RADIUS);
  if (!c) return false;
  if (parkourOn(m)) {
    if (parkourRefusal() || (m.grip ?? 1) < PARKOUR_GRIP_MIN || typeof m._wallBegin !== 'function') return false;
    G.rope = null; G.fling = null;
    m._wallBegin('climb', c.normal, null, c.key);
    return true;
  }
  if (!m.climb) return false;
  G.rope = null; G.fling = null;
  m.climb.hold();
  m.velY = 0; m._airVelX = 0; m._airVelZ = 0; m.jumping = false;
  m.falling = false; m.fallStart = m.pos[1];
  return true;
}

function lookOf(yaw) { return [Math.sin(yaw), 0, Math.cos(yaw)]; }

function ropeStep(m, dt, input, yaw) {
  const r = G.rope;
  if (r.body !== m) { G.rope = null; return false; }
  const v = r.vel;
  // A body moved by something else (a door, a teleport, or an origin shift) lets go.
  if (dist(m.pos, r.last) > Math.hypot(v[0], v[1], v[2]) * dt * 2 + 1 || !bodyFree(m)) { G.rope = null; return false; }
  const jump = !!input?.jump;
  const jumpFresh = jump && r.jumpWas === false;
  r.jumpWas = jump;
  if (G.letGo) { G.letGo = false; letGo(m, false); return false; }
  if (jumpFresh) {
    // With parkour on, the let-go frame goes on to the parkour air catch, which also takes ledges.
    if (!parkourOn(m) && input.forward > 0 && grabWall(m, lookOf(yaw))) return true;
    letGo(m, true);
    // A Jump a moment before the wall still counts: Forward catches it for CATCH_S after the let-go.
    if (input.forward > 0) G.catchLeft = CATCH_S;
    return false;
  }
  if (dt <= 0) return true;
  r.t += dt;
  const hold = G.holdKey;
  // The ground carries the body's weight; gravity working against the floor would turn into speed along the rope.
  const floor = m.grounded || r.floor;
  if (!floor) v[1] -= GRAVITY * dt;
  else if (v[1] < 0) v[1] = 0;
  const f = input?.forward || 0, s = input?.strafe || 0;
  if (f || s) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const ax = sin * f + cos * s, az = cos * f - sin * s, l = Math.hypot(ax, az) || 1;
    v[0] += ax / l * ROPE_STEER * dt; v[2] += az / l * ROPE_STEER * dt;
  }
  const keep = Math.max(0, 1 - ROPE_DRAG * dt);
  v[0] *= keep; v[1] *= keep; v[2] *= keep;
  if (floor) { const g = Math.max(0, 1 - GROUND_FRICTION * dt); v[0] *= g; v[2] *= g; }
  const piv = pivotOf(m);
  const d = [piv[0] - r.anchor[0], piv[1] - r.anchor[1], piv[2] - r.anchor[2]];
  const dl = Math.hypot(d[0], d[1], d[2]) || 1e-6;
  const u = [d[0] / dl, d[1] / dl, d[2] / dl];
  // The reel takes in slack at once and pulls the rest in at up to PULL_SPEED; held, the rope keeps its length.
  r.len = Math.min(r.len, dl);
  if (hold) r.parked = false;
  if (hold || r.parked) r.reel = 0;
  else { r.reel = Math.min(PULL_SPEED, r.reel + REEL_ACCEL * dt); r.len = Math.max(ROPE_MIN, r.len - r.reel * dt); }
  // The rope only pulls: outward speed is cut to what keeps the body inside the rope's length next step.
  const vr = dot(v, u);
  const allow = (r.len - dl) / dt;
  const pre = Math.hypot(v[0], v[1], v[2]);
  if (vr > allow) { v[0] += u[0] * (allow - vr); v[1] += u[1] * (allow - vr); v[2] += u[2] * (allow - vr); }
  // The reel never drives the body past PULL_SPEED, though a swing may already be going faster.
  const top = Math.min(TOP_SPEED, Math.max(pre, PULL_SPEED));
  const sp = Math.hypot(v[0], v[1], v[2]);
  if (sp > top) { v[0] *= top / sp; v[1] *= top / sp; v[2] *= top / sp; }
  const before = [...m.pos];
  const want = [v[0] * dt, v[1] * dt, v[2] * dt];
  const res = m.collider.move(m.pos, want[0], want[1], want[2], m.height, false);
  m.grounded = !!res?.grounded;
  m.groundKey = m.grounded ? (res?.groundKey ?? null) : null;
  // Whatever the world stopped is gone from the velocity, so the body slides along walls and floors.
  r.floor = want[1] < 0 && m.pos[1] - before[1] > want[1] * 0.5;
  for (let k = 0; k < 3; k++) {
    const got = m.pos[k] - before[k];
    if (Math.abs(got) + 1e-4 < Math.abs(want[k])) v[k] = got / dt;
  }
  if (res?.hitCeiling && v[1] > 0) v[1] = 0;
  m._airVelX = v[0]; m._airVelZ = v[2]; m.velY = v[1];
  m.jumping = false; m.standing = m.grounded;
  // The rope itself never deals falling damage.
  m.falling = false; m.fallStart = m.pos[1];
  r.last = [...m.pos];
  const ask = Math.hypot(want[0], want[1], want[2]);
  r.stuck = !hold && ask > 1e-3 && dist(m.pos, before) < ask * 0.3 ? r.stuck + dt : 0;
  if (hold) return true;
  const end = r.plan?.[r.plan.length - 1];
  const near = dist(pivotOf(m), r.anchor) <= ROPE_MIN + ROPE_ARRIVE || (end && dist(m.pos, end) < ROPE_ARRIVE);
  if (!near && r.stuck <= 0.3) return true;
  if (r.plan && r.kind !== 'wall') { startPull(m, r.plan, r.anchor); return true; }
  // On a bare wall, parkour takes hold of it; classic climbing waits on the rope for Jump and Forward.
  if (r.plan && parkourOn(m) && r.normal && grabWall(m, unit([-r.normal[0], 0, -r.normal[2]]))) return true;
  // Reeled in as far as it goes: the rope stops pulling the body into the rock and simply holds it.
  if (r.stuck > 0.3) { r.parked = true; r.len = Math.max(ROPE_MIN, dl); }
  r.stuck = 0;
  return true;
}

function pullStep(m, dt, input) {
  const p = G.pull;
  if (p.body !== m) { G.pull = null; return false; }
  if (dist(m.pos, p.last) > 1 || !bodyFree(m)) { endPull(m); return false; }
  if (input?.jump) { endPull(m); return false; }
  p.t += dt;
  const wp = p.path[p.i];
  const d = [wp[0] - m.pos[0], wp[1] - m.pos[1], wp[2] - m.pos[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  if (len < PULL_ARRIVE) {
    if (++p.i >= p.path.length) { endPull(m); return true; }
    p.last = [...m.pos];
    return true;
  }
  const s = Math.min(len, PULL_SPEED * dt);
  const before = [...m.pos];
  const r = m.collider.move(m.pos, d[0] / len * s, d[1] / len * s, d[2] / len * s, m.height, false);
  m.grounded = !!r?.grounded;
  m.velY = 0; m._airVelX = 0; m._airVelZ = 0; m.jumping = false; m.standing = false;
  // Resetting the fall start every step keeps the pull itself from dealing falling damage.
  m.falling = false; m.fallStart = m.pos[1];
  p.stuck = dist(m.pos, before) < s * 0.3 ? p.stuck + 1 : 0;
  p.last = [...m.pos];
  if (p.stuck >= 8 || p.t > p.limit) endPull(m);
  return true;
}

// After letting go, falling damage and the parkour catch count from the top of the arc, not from the release.
function flingStep(m) {
  const f = G.fling;
  if (f !== m || m.grounded || m._wall || m.climb?.isClimbing || G.rope || G.pull || !(m.velY > 0)) { G.fling = null; return; }
  m.fallStart = Math.max(m.fallStart ?? m.pos[1], m.pos[1]);
}

function catchStep(m, dt, input, yaw) {
  G.catchLeft = Math.max(0, G.catchLeft - dt);
  if (m.grounded || !bodyFree(m) || G.rope || G.pull) { G.catchLeft = 0; return false; }
  return input?.forward > 0 && grabWall(m, lookOf(yaw));
}

export function grappleStep(m, dt, input, yaw, pitch) {
  G.clock += dt;
  if (!m?.collider) return false;
  if (G.fling) flingStep(m);
  if (G.catchLeft > 0 && catchStep(m, dt, input, yaw)) { G.catchLeft = 0; return true; }
  if (G.wanted) { G.wanted = false; if (!busy()) launch(m, yaw, pitch); }
  if (G.hook) hookStep(m, dt);
  if (G.rope) return ropeStep(m, dt, input, yaw);
  if (!G.rope) G.letGo = false;
  return G.pull ? pullStep(m, dt, input) : false;
}
