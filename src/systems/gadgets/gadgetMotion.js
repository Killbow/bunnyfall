// @ts-check
// The movement toys, run as a step owner (player/stepOverride.js) ahead of the motor: the glider cloak, spring boots,
// slope board, rolling barrel and zipline riding. Each mode moves the body itself and hands its momentum back to the
// motor's air step when it ends. Numbers: gadgetIds.js. Card: tools/codex/cards/gadgets.md.
import { GRAVITY, GROUNDED_JUMP_GATE_S } from '../../player/motor.js';
import { capsuleFits } from '../../player/parkour.js';
import { SOUND } from '../../audio/soundClips.js';
import { t } from '../../ui/textManager.js';
import { GADGET, GLIDE, SPRING, BOARD, BARREL, ZIP, SHRINK } from './gadgetIds.js';
import { W, allZips, gadgetFx, gadgetSound, gadgetSay, onGadgetShift } from './gadgetWorld.js';

const S = {
  /** @type {null | 'glide' | 'board' | 'barrel' | 'zip'} */ mode: null,
  speed: 0, vy: 0, v: [0, 0], silk: false,
  /** @type {any} */ zip: null,
  jumpWas: false, wound: 0, thunder: false, springCd: 0, apex: false,
  airTop: -Infinity, shrinkLeft: 0, wake: 0, zipCd: 0,
};
export const gadgetMode = () => S.mode;
export const shrunk = () => S.shrinkLeft > 0;
export const springWound = () => S.wound > 0;

const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const look = (/** @type {number} */ yaw) => [Math.sin(yaw), Math.cos(yaw)];

/** Whether the body is its own: not riding, swimming, climbing, held, or in a scripted move. */
function bodyFree(/** @type {any} */ m) {
  return !(m.riding || m.swimming || m.sunk || m.levitating || m.climb?.isClimbing || m._wall || m._pkMove || m.paralyzed || m.freezeMotor > 0 || m.travelling?.());
}
const outdoors = (/** @type {any} */ m) => Number.isFinite(m.collider?.heightAt?.(m.pos[0], m.pos[2]));

function airUnder(/** @type {any} */ m, /** @type {number} */ d) {
  const c = m.collider, p = m.pos;
  const ray = c?.surfaceHit ? c.surfaceHit([p[0], p[1] + 0.1, p[2]], [0, -1, 0], d + 0.1).dist : c?.raycast?.([p[0], p[1] + 0.1, p[2]], [0, -1, 0], d + 0.1);
  if (Number.isFinite(ray)) return false;
  const h = c?.heightAt?.(p[0], p[2]);
  return !(Number.isFinite(h) && p[1] - h < d);
}

/** Hands the mode's momentum back to the motor's air step. */
function release(/** @type {any} */ m, /** @type {number[]} */ v3) {
  m._airVelX = v3[0]; m._airVelZ = v3[2]; m.velY = v3[1];
  m.jumping = true; m.falling = true; m.grounded = false; m.fallStart = m.pos[1];
  S.apex = true;
}

export function endGadgetMode(/** @type {any} */ m, keep = true) {
  const was = S.mode;
  if (!was) return;
  S.mode = null;
  if (was === 'barrel') m.bodyScale = S.shrinkLeft > 0 ? SHRINK.scale : 1;
  if (!keep) return;
  if (was === 'glide') release(m, [S.v[0], S.vy, S.v[1]]);
  else if (was === 'board' || was === 'barrel') release(m, [S.v[0], m.grounded ? 0 : S.vy, S.v[1]]);
}

// Landing from one of these modes is billed as a fall from the highest point since leaving the ground, as the motor bills
// its own landings, so a dive into the ground still hurts.
function landed(/** @type {any} */ m) {
  if (Number.isFinite(S.airTop)) m.landedFallDistance = Math.max(m.landedFallDistance ?? 0, S.airTop - m.pos[1]);
  S.airTop = -Infinity;
}

function bodyMove(/** @type {any} */ m, /** @type {number} */ dx, /** @type {number} */ dy, /** @type {number} */ dz, /** @type {boolean} */ snap) {
  const x0 = m.pos[0], z0 = m.pos[2];
  const r = m.collider.move(m.pos, dx, dy, dz, m.height, snap);
  const plan = Math.hypot(dx, dz), got = Math.hypot(m.pos[0] - x0, m.pos[2] - z0);
  return { r, blocked: plan > 1e-3 && got < plan * 0.4 };
}

function holdAirFlags(/** @type {any} */ m) {
  m.falling = false; m.fallStart = m.pos[1]; m.standing = m.grounded;
  m.jumping = !m.grounded;
}

// Glider: speed is gained by pointing down and spent by pointing up; under the stall speed the cloak stops holding you.
function glideStep(/** @type {any} */ m, /** @type {number} */ dt, /** @type {any} */ input, /** @type {number} */ yaw, /** @type {number} */ pitch, /** @type {boolean} */ jumpFresh) {
  if (jumpFresh) { endGadgetMode(m); return false; }
  const g = S.silk ? { ...GLIDE, ...GLIDE.silkwing } : GLIDE;
  const p = clamp(pitch, GLIDE.pitchMin, GLIDE.pitchMax);
  S.speed = clamp(S.speed + (-GRAVITY * Math.sin(p) - g.drag * S.speed * S.speed) * dt, 0, g.maxSpeed);
  const lift = clamp((S.speed - GLIDE.stall) / 4, 0, 1);
  const [fx, fz] = look(yaw);
  S.v = [fx * Math.cos(p) * S.speed, fz * Math.cos(p) * S.speed];
  S.vy = lift * (Math.sin(p) * S.speed - g.sink) + (1 - lift) * (S.vy - GRAVITY * dt);
  const { r, blocked } = bodyMove(m, S.v[0] * dt, S.vy * dt, S.v[1] * dt, false);
  S.airTop = Math.max(m.pos[1] + Math.max(0, -S.vy) ** 2 / (2 * GRAVITY), m.pos[1]);
  if (r.hitCeiling && S.vy > 0) S.vy = 0;
  m.grounded = !!r.grounded; m.groundKey = r.grounded ? (r.groundKey ?? null) : null;
  m.velY = S.vy; m._airVelX = S.v[0]; m._airVelZ = S.v[1]; m.moveSpeed = Math.hypot(S.v[0], S.v[1]);
  m.falling = true; m.jumping = true; m.standing = false; m.fallStart = m.pos[1];
  if ((S.wake += dt) > 0.05) { S.wake = 0; gadgetFx('glide', [m.pos[0] - fx * 0.6, m.pos[1] + m.height * 0.7, m.pos[2] - fz * 0.6]); }
  if (m.grounded) { S.mode = null; m.velY = 0; m._airVelX = 0; m._airVelZ = 0; m.jumping = false; landed(m); return true; }
  if (blocked) {
    S.mode = null;
    release(m, [0, Math.min(0, S.vy), 0]);
    if (input.forward > 0) grabWall(m, yaw);
    return true;
  }
  return true;
}

/** After a glide or ride into a wall with forward held: take hold of it, as a jump into it would. */
function grabWall(/** @type {any} */ m, /** @type {number} */ yaw) {
  const pk = m.parkour;
  if (pk?.enabled?.() && typeof m._pkGrab === 'function') { try { m._pkGrab([Math.sin(yaw), 0, Math.cos(yaw)], pk); } catch { } }
}

function tryGlide(/** @type {any} */ m, /** @type {any} */ input, /** @type {number} */ yaw, /** @type {any} */ has) {
  const silk = has(GADGET.SilkwingGlider);
  if (!silk && !has(GADGET.GliderCloak)) return false;
  if (m.grounded || m.velY > 1.5 || !airUnder(m, GLIDE.minDrop)) return false;
  // A wall just ahead is left to a climb or a catch.
  const eye = m.eye, ahead = m.collider?.raycast?.(eye, [Math.sin(yaw), 0, Math.cos(yaw)], 1);
  if (input.forward > 0 && Number.isFinite(ahead)) return false;
  S.mode = 'glide'; S.silk = silk;
  S.speed = Math.max(8, Math.hypot(m._airVelX ?? 0, m._airVelZ ?? 0, m.velY ?? 0));
  S.vy = m.velY ?? 0; S.airTop = m.pos[1];
  gadgetSound(SOUND.SwingLowPitch, m.pos);
  return true;
}

function trySpring(/** @type {any} */ m, /** @type {any} */ input, /** @type {number} */ yaw) {
  if (!(S.wound > 0) || !m.grounded || (m.groundedTime ?? 1) < GROUNDED_JUMP_GATE_S || m.crouching) return false;
  const k = S.thunder ? { ...SPRING, ...SPRING.thunder } : SPRING;
  const [fx, fz] = look(yaw);
  const f = input.forward > 0 ? 1 : 0, s = input.strafe || 0;
  const dx = fx * f + fz * s, dz = fz * f - fx * s, l = Math.hypot(dx, dz);
  m._airVelX = l > 0 ? dx / l * k.forward : 0; m._airVelZ = l > 0 ? dz / l * k.forward : 0;
  m.velY = k.up; m.grounded = false; m.groundedTime = 0; m.jumping = true; m.jumped = true; m.falling = false;
  S.wound = 0; S.springCd = k.cooldownS; S.apex = true;
  gadgetFx('dust', m.pos); gadgetSound(SOUND.SwingHighPitch, m.pos);
  return true;
}

/** Winds the spring boots: the next jump launches. Returns a refusal line or null. */
export function windSprings(/** @type {boolean} */ thunder) {
  if (S.springCd > 0) return t('gadget.springs.cool', 'The springs are still settling.');
  S.wound = SPRING.windS; S.thunder = thunder;
  return null;
}

// Board and barrel share a ground rider: slopes pull, friction slows, Jump hops (the barrel's Jump climbs out).
function rideStep(/** @type {any} */ m, /** @type {number} */ dt, /** @type {any} */ input, /** @type {number} */ yaw, /** @type {boolean} */ jumpFresh) {
  const barrel = S.mode === 'barrel', k = barrel ? BARREL : BOARD, c = m.collider;
  if (barrel && jumpFresh) { endGadgetMode(m, false); m.velY = BARREL.jump; m.jumping = true; m.grounded = false; gadgetSay(t('gadget.barrel.out', 'You climb out of the barrel.')); return false; }
  const [fx, fz] = look(yaw);
  let [vx, vz] = S.v;
  if (m.grounded) {
    const n = c.groundNormal?.(m.pos[0], m.pos[2]) ?? [0, 1, 0];
    vx += GRAVITY * k.gravity * n[1] * n[0] * dt; vz += GRAVITY * k.gravity * n[1] * n[2] * dt;
    let sp = Math.hypot(vx, vz);
    if (barrel) {
      const f = input.forward || 0, s = input.strafe || 0;
      if ((f || s) && sp < BARREL.pushMax) { const dx = fx * f + fz * s, dz = fz * f - fx * s, l = Math.hypot(dx, dz); vx += dx / l * BARREL.push * dt; vz += dz / l * BARREL.push * dt; }
    } else {
      if (sp > 0.5) {
        const want = Math.atan2(fx, fz), now = Math.atan2(vx, vz);
        const d = Math.atan2(Math.sin(want - now), Math.cos(want - now));
        const turn = clamp(d, -BOARD.turn * dt, BOARD.turn * dt), keep = 1 - 0.12 * Math.abs(turn);
        const a = now + turn;
        vx = Math.sin(a) * sp * keep; vz = Math.cos(a) * sp * keep;
      }
      if (input.forward > 0 && sp < BOARD.kickMax) { vx += fx * BOARD.kick * dt; vz += fz * BOARD.kick * dt; }
      if (input.forward < 0) { const cut = Math.max(0, sp - BOARD.brake * dt) / (sp || 1); vx *= cut; vz *= cut; }
    }
    sp = Math.hypot(vx, vz);
    const left = Math.max(0, sp * (1 - k.friction * dt) - k.rolling * dt);
    vx *= sp > 0 ? left / sp : 0; vz *= sp > 0 ? left / sp : 0;
    S.vy = -0.5;
    if (!barrel && jumpFresh) { S.vy = BOARD.jump; m.grounded = false; S.airTop = m.pos[1]; }
  } else S.vy -= GRAVITY * dt;
  const sp = Math.hypot(vx, vz);
  if (sp > k.maxSpeed) { vx *= k.maxSpeed / sp; vz *= k.maxSpeed / sp; }
  const wasGrounded = m.grounded;
  const { r, blocked } = bodyMove(m, vx * dt, S.vy * dt, vz * dt, m.grounded && S.vy <= 0);
  if (blocked) {
    if (barrel) { vx *= -BARREL.bounce; vz *= -BARREL.bounce; gadgetSound(SOUND.BodyFall, m.pos); }
    else if (sp > BOARD.crash) { S.v = [0, 0]; endGadgetMode(m, false); gadgetSay(t('gadget.board.crash', 'You tumble off your board.')); gadgetSound(SOUND.BodyFall, m.pos); return true; }
    else { vx = 0; vz = 0; }
  }
  m.grounded = !!r.grounded; m.groundKey = r.grounded ? (r.groundKey ?? null) : null;
  if (!m.grounded) S.airTop = Math.max(S.airTop, m.pos[1]);
  if (m.grounded && !wasGrounded) { landed(m); gadgetFx('dust', m.pos); }
  if (m.grounded) S.airTop = -Infinity;
  if (r.hitCeiling && S.vy > 0) S.vy = 0;
  S.v = [vx, vz];
  m.velY = 0; m._airVelX = vx; m._airVelZ = vz; m.moveSpeed = Math.hypot(vx, vz);
  holdAirFlags(m);
  if (m.grounded && m.moveSpeed > 6 && (S.wake += dt) > 0.12) { S.wake = 0; gadgetFx('dust', m.pos); }
  return true;
}

/** Steps onto the board or into the barrel, or off it. Returns a line to show. */
export function toggleRide(/** @type {any} */ m, /** @type {'board' | 'barrel'} */ kind) {
  if (!m?.collider) return t('gadget.ride.nowhere', 'There is no room for that here.');
  if (S.mode === kind) { endGadgetMode(m); return kind === 'board' ? t('gadget.board.off', 'You step off your board.') : t('gadget.barrel.out', 'You climb out of the barrel.'); }
  if (S.mode || !bodyFree(m) || !m.grounded) return t('gadget.ride.busy', 'You need your feet on the ground for that.');
  if (kind === 'board' && !outdoors(m)) return t('gadget.board.indoors', 'There is no slope to ride in here.');
  S.mode = kind; S.v = [m._airVelX ?? 0, m._airVelZ ?? 0]; S.vy = 0; S.airTop = -Infinity;
  if (kind === 'barrel') m.bodyScale = Math.min(m.bodyScale ?? 1, BARREL.scale);
  gadgetFx('dust', m.pos);
  return kind === 'board' ? t('gadget.board.on', 'You step onto your board. Slopes take you; look where you want to go.') : t('gadget.barrel.in', 'You climb into the barrel. Push to roll, and Jump to climb out.');
}

// Zipline: the body hangs a little under the rope and slides along it, faster downhill.
function nearestZip(/** @type {any} */ m) {
  const h = [m.pos[0], m.pos[1] + m.height + ZIP.hang, m.pos[2]];
  let best = null;
  for (const z of allZips()) {
    const d = [z.b[0] - z.a[0], z.b[1] - z.a[1], z.b[2] - z.a[2]], len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-3) continue;
    const u = [d[0] / len, d[1] / len, d[2] / len];
    const s = clamp((h[0] - z.a[0]) * u[0] + (h[1] - z.a[1]) * u[1] + (h[2] - z.a[2]) * u[2], 0, len);
    const q = [z.a[0] + u[0] * s, z.a[1] + u[1] * s, z.a[2] + u[2] * s];
    const gap = Math.hypot(q[0] - h[0], q[1] - h[1], q[2] - h[2]);
    if (gap <= ZIP.grab && (!best || gap < best.gap)) best = { z, u, len, s, gap };
  }
  return best;
}
function startZip(/** @type {any} */ m, /** @type {any} */ hit) {
  S.mode = 'zip';
  const v = [m._airVelX ?? 0, m.velY ?? 0, m._airVelZ ?? 0];
  S.zip = { z: hit.z, u: hit.u, len: hit.len, s: hit.s, speed: v[0] * hit.u[0] + v[1] * hit.u[1] + v[2] * hit.u[2] };
  gadgetSound(SOUND.SwingMediumPitch, m.pos);
}
function zipStep(/** @type {any} */ m, /** @type {number} */ dt, /** @type {any} */ input, /** @type {number} */ yaw, /** @type {boolean} */ jumpFresh) {
  const Z = S.zip, u = Z.u;
  const off = () => { S.mode = null; S.zip = null; S.zipCd = 0.6; release(m, [u[0] * Z.speed, u[1] * Z.speed + (jumpFresh ? 3 : 0), u[2] * Z.speed]); };
  if (jumpFresh || !allZips().includes(Z.z)) { off(); return false; }
  Z.speed += -GRAVITY * u[1] * dt;
  if (input.forward) { const [fx, fz] = look(yaw); Z.speed += Math.sign(fx * u[0] + fz * u[2] || 1) * Math.sign(input.forward) * ZIP.push * dt; }
  Z.speed = clamp(Z.speed * (1 - ZIP.friction * dt), -ZIP.maxSpeed, ZIP.maxSpeed);
  Z.s += Z.speed * dt;
  if (Z.s < 0 || Z.s > Z.len) { Z.s = clamp(Z.s, 0, Z.len); off(); return true; }
  const hang = [Z.z.a[0] + u[0] * Z.s, Z.z.a[1] + u[1] * Z.s, Z.z.a[2] + u[2] * Z.s];
  const want = [hang[0], hang[1] - m.height - ZIP.hang, hang[2]];
  const d = [want[0] - m.pos[0], want[1] - m.pos[1], want[2] - m.pos[2]];
  const { r } = bodyMove(m, d[0], d[1], d[2], false);
  m.grounded = !!r.grounded;
  // Grabbed from a roof or a slope, the feet slide on it until the line lifts them: on the ground only the
  // sideways miss counts, and touching down ends the ride once the rider has hung free or is at the far end.
  const miss = Math.hypot(want[0] - m.pos[0], m.grounded && want[1] < m.pos[1] ? 0 : want[1] - m.pos[1], want[2] - m.pos[2]);
  if (!m.grounded) Z.free = true;
  if (miss > 0.6 || (m.grounded && (Z.free || Z.s > Z.len - 2))) { Z.speed = 0; off(); return true; }
  m.velY = 0; m._airVelX = 0; m._airVelZ = 0; m.moveSpeed = Math.abs(Z.speed);
  holdAirFlags(m);
  return true;
}

function shrinkStep(/** @type {any} */ m, /** @type {number} */ dt) {
  if (!(S.shrinkLeft > 0)) return;
  S.shrinkLeft -= dt;
  if (S.shrinkLeft > 0) { if (S.mode !== 'barrel') m.bodyScale = SHRINK.scale; return; }
  // Growing back waits for headroom.
  if (m.collider?.penetrationAt && !capsuleFits(m.collider, m.pos, 1.8)) { S.shrinkLeft = 0.5; return; }
  S.shrinkLeft = 0;
  if (S.mode !== 'barrel') m.bodyScale = 1;
  gadgetSay(t('gadget.shrink.end', 'You grow back to your full height.'));
}
export function drinkShrink() { S.shrinkLeft = SHRINK.lifeS; }

/** The step owner. @param {any} m @param {number} dt @param {any} input @param {number} yaw @param {number} pitch @param {{ has: (t: number) => boolean, hookBusy: () => boolean }} ctx */
export function gadgetMotionStep(m, dt, input, yaw, pitch, ctx) {
  const jumpFresh = !!input.jump && !S.jumpWas;
  S.jumpWas = !!input.jump;
  S.wound = Math.max(0, S.wound - dt); S.springCd = Math.max(0, S.springCd - dt); S.zipCd = Math.max(0, S.zipCd - dt);
  shrinkStep(m, dt);
  if (S.apex) { if (m.grounded) S.apex = false; else if (m.pos[1] > m.fallStart) m.fallStart = m.pos[1]; }
  if (ctx.hookBusy()) { if (S.mode) endGadgetMode(m); return false; }
  if (!bodyFree(m)) { if (S.mode) endGadgetMode(m, false); return false; }
  if (S.mode === 'glide') return glideStep(m, dt, input, yaw, pitch, jumpFresh);
  if (S.mode === 'board' || S.mode === 'barrel') {
    if ((S.mode === 'board' && !ctx.has(GADGET.SlopeBoard)) || (S.mode === 'barrel' && !ctx.has(GADGET.RollingBarrel))) { endGadgetMode(m); return false; }
    return rideStep(m, dt, input, yaw, jumpFresh);
  }
  if (S.mode === 'zip') return zipStep(m, dt, input, yaw, jumpFresh);
  if (jumpFresh && trySpring(m, input, yaw)) return false;
  if ((!m.grounded || jumpFresh) && S.zipCd <= 0) {
    const hit = nearestZip(m);
    if (hit && (jumpFresh || !m.grounded)) { startZip(m, hit); return zipStep(m, dt, input, yaw, false); }
  }
  if (jumpFresh && !m.grounded && tryGlide(m, input, yaw, ctx.has)) return glideStep(m, dt, input, yaw, pitch, false);
  return false;
}

/** Clears every mode at once (death, a new character). */
export function resetGadgetMotion(/** @type {any} */ m) {
  if (m) { endGadgetMode(m, false); m.bodyScale = 1; }
  S.mode = null; S.zip = null; S.wound = 0; S.springCd = 0; S.shrinkLeft = 0; S.apex = false;
}
onGadgetShift((o) => { if (Number.isFinite(S.airTop)) S.airTop += o[1]; });
export { W as _gadgetWorldForTests };
