import assert from 'node:assert/strict';
import test from 'node:test';
import { Collider } from '../src/player/collider.js';
import { PlayerMotor } from '../src/player/motor.js';
import { grappleClick, grappleFrame, grappleHold, grappleOnRope, grappleBusy, cancelGrapple } from '../src/combat/grapple/grapple.js';

const DT = 1 / 60;
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function box(c, key, [x0, y0, z0], [x1, y1, z1]) {
  const p = [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1];
  const f = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  c.addMesh(key, p, f, I);
}

// A 6 m tower 12 m ahead, a 30 m cliff to the left, and a beam 10 m up to swing from.
function rig({ parkour = false, climb = false, at = [0, 0, 0] } = {}) {
  const c = new Collider(() => 0);
  box(c, 'tower', [-5, 0, 12], [5, 6, 16]);
  box(c, 'cliff', [-40, 0, -5], [-12, 30, 5]);
  box(c, 'beam', [-5, 10, 4], [5, 10.5, 6]);
  const opts = {};
  if (parkour) opts.parkour = { enabled: () => true, leap: () => true, inputs: () => ({ climbing: 50, jumping: 50, fatigue: 1, load: 0 }) };
  // The motor builds its ClimbingState from these deps; rolls of 0 pass every skill check.
  if (climb) opts.climbing = { inputs: () => ({ climbing: 50, luck: 50 }), rolls: () => 0 };
  const m = new PlayerMotor(c, { speed: 50, running: 30, swimming: 30 }, opts);
  m.pos[0] = at[0]; m.pos[1] = at[1]; m.pos[2] = at[2];
  cancelGrapple();
  grappleHold(false);
  // The rope coils for GRAPPLE_COOLDOWN_S after each throw, and its clock only runs in the motor step.
  for (let i = 0; i < 400; i++) m.update(DT, { forward: 0, strafe: 0 }, 0);
  return m;
}

function aim(m, at) {
  const e = m.eye, d = [at[0] - e[0], at[1] - e[1], at[2] - e[2]];
  return { yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) };
}

// Throws at the point, then runs frames; each frame's input comes from fn(frame, motor).
function throwAt(m, at, frames, fn = () => ({})) {
  const { yaw, pitch } = aim(m, at);
  assert.equal(grappleClick(true), true);
  const seen = [];
  for (let i = 0; i < frames; i++) {
    grappleFrame(DT);
    const extra = fn(i, m) ?? {};
    grappleHold(!!extra.hold);
    if (extra.press) grappleClick(true);
    m.update(DT, { forward: 0, strafe: 0, ...extra }, extra.yaw ?? yaw, pitch);
    seen.push({ pos: [...m.pos], vy: m.velY, rope: grappleOnRope(), land: m.landedFallDistance, wall: m.onWall });
  }
  return seen;
}

test('the reel pulls along a curve under gravity and still lands the body on the ledge it hooked', () => {
  const m = rig();
  const seen = throwAt(m, [0, 5.5, 12], 240);
  const roped = seen.filter((s) => s.rope);
  assert.ok(roped.length > 10);
  // The path bends: the body rises faster near the wall than at the start, so it is not one straight line.
  const early = roped[Math.floor(roped.length * 0.25)], late = roped[roped.length - 2];
  assert.ok(late.vy > early.vy + 2, `vy ${early.vy} -> ${late.vy}`);
  assert.ok(Math.abs(m.pos[1] - 6) < 0.1 && m.pos[2] > 12, `ends on top: ${m.pos}`);
  assert.ok(seen.every((s) => s.land < 1));
  assert.equal(grappleBusy(), false);
});

test('Jump lets go with the rope speed kept, so the body carries on in an upward arc', () => {
  const m = rig();
  let let_ = -1;
  const seen = throwAt(m, [0, 5.5, 12], 120, (i, mm) => {
    if (let_ < 0 && grappleOnRope() && mm.pos[2] > 8) { let_ = i; return { jump: true }; }
    return {};
  });
  assert.ok(let_ > 0);
  const at = seen[let_];
  assert.equal(at.rope, false);
  assert.ok(m._airVelZ > 5 || seen[let_ + 1].pos[2] - at.pos[2] > 0.05, 'forward speed kept');
  assert.ok(seen[let_ + 5].pos[1] > at.pos[1] + 0.3, 'still rising after the let-go');
  const apex = Math.max(...seen.slice(let_).map((s) => s.pos[1]));
  assert.ok(apex > at.pos[1] + 1);
});

test('a second press of the hook key also lets go, without the jump kick', () => {
  const letGoBy = (how) => {
    const m = rig();
    let before = null, after = null;
    throwAt(m, [0, 5.5, 12], 80, (i, mm) => {
      if (before == null && grappleOnRope() && mm.pos[1] > 1) { before = mm.velY; return how; }
      if (before != null && after == null) after = mm.velY;
      return {};
    });
    assert.equal(grappleOnRope(), false);
    return after - before;
  };
  const pressed = letGoBy({ press: true }), jumped = letGoBy({ jump: true });
  assert.ok(pressed < 0.5, `press ${pressed}`);
  assert.ok(jumped > pressed + 2, `jump ${jumped}`);
});

test('with parkour on, Jump near the ledge in flight catches it instead of dropping', () => {
  const m = rig({ parkour: true });
  let at = -1;
  const seen = throwAt(m, [0, 5.5, 12], 200, (i, mm) => {
    if (at < 0 && grappleOnRope() && mm.pos[1] > 2) { at = i; return { jump: true, forward: 1 }; }
    return at >= 0 && i < at + 30 ? { jump: true, forward: 1 } : {};
  });
  assert.ok(at > 0);
  assert.ok(seen.slice(at).some((s) => s.wall) || m.climbMove || m.pos[1] > 5.9, `caught: ${m.pos}`);
  assert.ok(seen.every((s) => s.land < 1));
});

test('holding the key keeps the rope length, and the body swings through under the beam and up the far side', () => {
  const m = rig({ at: [0, 8, -3] });
  // The body starts on nothing: hold it there until the hook catches, as if it had just stepped off a ledge.
  m.pos[1] = 7;
  const seen = throwAt(m, [0, 10, 4.2], 200, (i, mm) => {
    if (!grappleOnRope() && i < 40) { mm.pos[1] = 7; mm.velY = 0; mm._airVelX = 0; mm._airVelZ = 0; }
    return { hold: true };
  });
  const roped = seen.filter((s) => s.rope);
  assert.ok(roped.length > 60, `on the rope ${roped.length}`);
  const low = roped.reduce((a, s) => (s.pos[1] < a.pos[1] ? s : a));
  const after = roped.filter((s) => s.pos[2] > low.pos[2] + 1);
  assert.ok(after.length > 0, 'swings past the low point');
  assert.ok(Math.max(...after.map((s) => s.pos[1])) > low.pos[1] + 1, 'rises on the far side');
  assert.ok(seen.every((s) => s.land < 1));
});

test('with parkour on, a hook in a bare wall ends holding the wall', () => {
  const m = rig({ parkour: true, at: [-4, 0, 0] });
  const seen = throwAt(m, [-12, 6, 0], 200);
  assert.ok(seen.some((s) => s.rope));
  assert.equal(m.onWall, true);
  assert.equal(grappleOnRope(), false);
});

test('with classic climbing, Jump and Forward on the rope by a wall start the climb, even pressed a little early', () => {
  const m = rig({ climb: true, at: [-4, 0, 0] });
  let grabbed = -1;
  const look = Math.atan2(-1, 0);
  throwAt(m, [-12, 6, 0], 200, (i, mm) => {
    const near = grappleOnRope() && mm.pos[0] < -10.6 && mm.pos[1] > 1.5;
    if (near && grabbed < 0) { grabbed = i; return { jump: true, forward: 1, yaw: look }; }
    return grabbed >= 0 ? { forward: 1, yaw: look } : {};
  });
  assert.ok(grabbed > 0, 'reached the wall on the rope');
  assert.equal(m.climb.isClimbing, true);
  assert.equal(grappleOnRope(), false);
});

test('a hook in a thick ceiling hangs the body from it instead of planning a pull into the rock', () => {
  const c = new Collider(() => 0);
  box(c, 'roof', [-20, 8, -20], [20, 40, 20]);
  const m = new PlayerMotor(c, { speed: 50, running: 30, swimming: 30 });
  cancelGrapple();
  for (let i = 0; i < 400; i++) m.update(DT, { forward: 0, strafe: 0 }, 0);
  const seen = throwAt(m, [0, 8, 5], 400);
  assert.equal(grappleOnRope(), true);
  const late = seen.slice(-120);
  assert.ok(late.every((s) => s.pos[1] > 4 && s.pos[1] + m.height < 8.01), `hanging under the roof: ${m.pos}`);
  assert.ok(seen.every((s) => s.land < 1));
});
