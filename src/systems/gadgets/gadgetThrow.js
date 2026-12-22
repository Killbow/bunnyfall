// @ts-check
// The thrown toys and the rocket: the blink stone (you land where it lands), the gust bomb (a gale that throws bodies
// away, you included), the decoy doll (dances where it lands) and fireworks. Throws fly on a plain arc and stop on the
// first wall, floor or body; they step with the player's motor. Numbers: gadgetIds.js.
import { capsuleFits } from '../../player/parkour.js';
import { playerDoor } from '../../player/playerDoor.js';
import { throwFoe, holdFoe, localFoe } from '../../combat/kits/kitCore.js';
import { gustFields } from './gadgetOwner.js';
import { SOUND } from '../../audio/soundClips.js';
import { t } from '../../ui/textManager.js';
import { THROW, GUST, FIREWORK, ZIP } from './gadgetIds.js';
import { W, EVENT, gadgetFx, gadgetSound, gadgetSay, gadgetFlat, noteEvent, placeDecoy, addZip } from './gadgetWorld.js';

/** The art each throw flies as: [archive, record, scale]. */
const ART = Object.freeze({ blink: [254, 2, 0.6], gust: [205, 3, 0.8], decoy: [211, 20, 0.35], rocket: [210, 6, 0.5] });
const FOE_HIT = 0.6;

const unit = (/** @type {number[]} */ v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** The first thing on the segment from `a` along unit `dir` for `len` metres: { dist, normal } or null. */
export function castSegment(/** @type {any} */ c, /** @type {number[]} */ a, /** @type {number[]} */ dir, /** @type {number} */ len) {
  let best = null;
  const out = { dist: Infinity, key: null, normal: [0, 0, 0] };
  const h = c?.raycastHit?.(a, dir, len, null, out);
  if (h && Number.isFinite(h.dist) && h.dist <= len) best = { dist: h.dist, normal: h.normal ? [...h.normal] : [0, 1, 0] };
  const ground = (/** @type {number} */ x, /** @type {number} */ z) => { const g = c?.heightAt?.(x, z); return Number.isFinite(g) ? g : -Infinity; };
  const lim = best ? best.dist : len;
  for (let s = Math.min(0.5, lim); s <= lim + 1e-6; s += 0.5) {
    const p = [a[0] + dir[0] * s, a[1] + dir[1] * s, a[2] + dir[2] * s];
    if (p[1] <= ground(p[0], p[2])) {
      best = { dist: s, normal: c.groundNormal ? c.groundNormal(p[0], p[2]) : [0, 1, 0] };
      break;
    }
  }
  return best;
}

/** Throws `kind` from the eye along the look. */
export function launchThrow(/** @type {'blink' | 'gust' | 'decoy'} */ kind, /** @type {number[]} */ eye, /** @type {number[]} */ look, extra = {}) {
  const pos = [eye[0] + look[0] * 0.5, eye[1] + look[1] * 0.5 - 0.1, eye[2] + look[2] * 0.5];
  const vel = [look[0] * THROW.speed, look[1] * THROW.speed + THROW.lift, look[2] * THROW.speed];
  const [archive, record, scale] = ART[kind];
  W.shots.push({ kind, pos, vel, age: 0, flat: gadgetFlat(archive, record, pos, scale), ...extra });
  gadgetSound(SOUND.SwingMediumPitch, pos);
}

/** Sends a rocket up from the feet; it bursts after its fuse or at a ceiling. `mine` notes the event for peers. */
export function launchRocket(/** @type {number[]} */ feet, colour = Math.floor(Math.random() * 6), mine = true) {
  const pos = [feet[0], feet[1] + 1, feet[2]];
  W.shots.push({ kind: 'rocket', pos, vel: [0, FIREWORK.speed, 0], age: 0, colour, flat: gadgetFlat(ART.rocket[0], ART.rocket[1], pos, ART.rocket[2]) });
  gadgetSound(SOUND.Ignite, pos);
  if (mine) noteEvent(EVENT.rocket, feet, colour);
}

function landBlink(/** @type {any} */ m, /** @type {number[]} */ at, /** @type {number[]} */ n, /** @type {number[]} */ dir) {
  const c = m.collider;
  const floor = n[1] >= 0.6;
  const base = floor ? [at[0], at[1] + 0.02, at[2]] : [at[0] + n[0] * 0.45, at[1] - m.height * 0.5, at[2] + n[2] * 0.45];
  const fits = (/** @type {number[]} */ q) => !c?.penetrationAt || capsuleFits(c, q, m.height);
  let dest = null;
  for (let up = 0; up <= 6 && !dest; up++) for (let back = 0; back <= 6 && !dest; back++) {
    const q = [base[0] - dir[0] * 0.3 * back, base[1] + 0.25 * up, base[2] - dir[2] * 0.3 * back];
    if (fits(q)) dest = q;
  }
  if (!dest) { gadgetSay(t('gadget.blink.noRoom', 'The stone lands where you cannot fit.')); gadgetFx('blink', at); return; }
  gadgetFx('blink', m.pos);
  m.spawn(dest[0], dest[1], dest[2]);
  gadgetFx('blink', dest);
  gadgetSound(SOUND.SpellImpactMagic, dest);
  noteEvent(EVENT.blink, dest);
}

/** A gale at `at`: bodies near it are thrown away from it, and the player too, upward. */
export function gustAt(/** @type {any} */ m, /** @type {number[]} */ at, mine = true) {
  gadgetFx('gust', at, { r: GUST.radius, ground: m?.collider?.heightAt?.(at[0], at[2]) });
  gadgetSound(SOUND.SpellImpactMagic, at);
  if (!mine) return;
  noteEvent(EVENT.gust, at);
  const door = playerDoor();
  for (const f of door?.foes?.() ?? []) {
    const feet = f?.ai?.feet;
    if (!feet) continue;
    const mid = [feet[0], feet[1] + (f.ai.height ?? 1.8) / 2, feet[2]];
    const d = Math.hypot(mid[0] - at[0], mid[1] - at[1], mid[2] - at[2]);
    if (d > GUST.radius || (door?.clear && !door.clear(at, mid))) continue;
    const away = [mid[0] - at[0], 0, mid[2] - at[2]], l = Math.hypot(away[0], away[2]) || 1;
    const dir = [away[0] / l, 0, away[2] / l], speed = GUST.foeSpeed * (1 - 0.5 * d / GUST.radius);
    if (localFoe(f)) { throwFoe(f, [dir[0], 0.55, dir[2]], speed); holdFoe(f, GUST.daze); }
    else door?.toFoeOwner?.(f, gustFields(dir, speed));   // a foe another client runs: its owner pushes it (gadgetOwner.js)
  }
  if (!m?.pos) return;
  const me = [m.pos[0], m.pos[1] + m.height / 2, m.pos[2]];
  const d = Math.hypot(me[0] - at[0], me[1] - at[1], me[2] - at[2]);
  if (d > GUST.selfRadius) return;
  const k = 1 - 0.5 * d / GUST.selfRadius;
  const away = [me[0] - at[0], 0, me[2] - at[2]], l = Math.hypot(away[0], away[2]);
  m._airVelX = (l > 0.2 ? away[0] / l : 0) * GUST.selfOut * k + (m._airVelX ?? 0) * 0.5;
  m._airVelZ = (l > 0.2 ? away[2] / l : 0) * GUST.selfOut * k + (m._airVelZ ?? 0) * 0.5;
  m.velY = Math.max(m.velY ?? 0, 0) + GUST.selfUp * k;
  m.grounded = false; m.groundedTime = 0; m.jumping = true; m.falling = false;
  return true;
}

function landDecoy(/** @type {any} */ m, /** @type {number[]} */ at, /** @type {number[]} */ n) {
  let p = [at[0] + n[0] * 0.3, at[1] + 0.05, at[2] + n[2] * 0.3];
  if (n[1] < 0.6) {
    const down = castSegment(m.collider, p, [0, -1, 0], 30);
    if (down) p = [p[0], p[1] - down.dist + 0.02, p[2]];
  }
  placeDecoy(p, gadgetFlat(ART.decoy[0], ART.decoy[1], p, 1));
  gadgetFx('dust', p);
  gadgetSound(SOUND.BodyFall, p);
  gadgetSay(t('gadget.decoy.dance', 'The doll begins to dance.'));
}

function bodyNear(/** @type {number[]} */ p) {
  for (const f of playerDoor()?.foes?.() ?? []) {
    const feet = f?.ai?.feet;
    if (!feet) continue;
    const h = f.ai.height ?? 1.8;
    const y = Math.max(feet[1], Math.min(feet[1] + h, p[1]));
    if (Math.hypot(p[0] - feet[0], p[1] - y, p[2] - feet[2]) < (f.ai.radius ?? 0.4) + FOE_HIT) return true;
  }
  return false;
}

/** Steps every throw and rocket. @param {any} m @param {number} dt */
export function throwsStep(m, dt) {
  const c = m?.collider;
  for (let i = W.shots.length - 1; i >= 0; i--) {
    const s = W.shots[i];
    s.age += dt;
    const rocket = s.kind === 'rocket';
    s.vel[1] -= (rocket ? 4 : THROW.gravity) * dt;
    const step = [s.vel[0] * dt, s.vel[1] * dt, s.vel[2] * dt], len = Math.hypot(...step);
    const dir = unit(step);
    const hit = len > 0 ? castSegment(c, s.pos, dir, len) : null;
    const at = hit ? [s.pos[0] + dir[0] * hit.dist, s.pos[1] + dir[1] * hit.dist, s.pos[2] + dir[2] * hit.dist] : [s.pos[0] + step[0], s.pos[1] + step[1], s.pos[2] + step[2]];
    s.pos = at;
    s.flat?.move?.(at);
    if (rocket) {
      gadgetFx('rocket', at);
      if (!hit && s.age < FIREWORK.fuseS) continue;
      gadgetFx('burst', at, { c: s.colour, n: FIREWORK.sparks });
      gadgetSound(SOUND.SpellImpactFire, at);
    } else {
      gadgetFx('spark', at);
      const struck = s.kind === 'gust' && bodyNear(at);
      if (!hit && !struck && s.age < THROW.lifeS) continue;
      const n = hit?.normal ?? [-dir[0], -dir[1], -dir[2]];
      if (s.kind === 'blink' && hit && m) landBlink(m, at, n, dir);
      else if (s.kind === 'blink') gadgetSay(t('gadget.blink.lost', 'The stone flies out of reach and fades.'));
      else if (s.kind === 'gust') gustAt(m, at);
      else if (s.kind === 'decoy' && m) landDecoy(m, at, n);
      if (s.kind === 'blink' && s.homing) s.homing();
    }
    s.flat?.retire?.();
    W.shots.splice(i, 1);
  }
}

/** Fires a zipline from the hands to where the player looks. Returns a refusal line or null. */
export function fireZipline(/** @type {any} */ m, /** @type {number[]} */ look) {
  const c = m?.collider;
  if (!c) return t('gadget.zip.nowhere', 'There is nothing here to fix a line to.');
  const from = [m.pos[0], m.pos[1] + m.height + ZIP.hang, m.pos[2]];
  const eye = m.eye;
  const hit = castSegment(c, eye, look, ZIP.range);
  if (!hit) return t('gadget.zip.far', 'The line finds nothing to catch within forty metres.');
  const at = [eye[0] + look[0] * hit.dist + hit.normal[0] * 0.3, eye[1] + look[1] * hit.dist + hit.normal[1] * 0.3 + (hit.normal[1] >= 0.6 ? m.height * 0.6 : 0), eye[2] + look[2] * hit.dist + hit.normal[2] * 0.3];
  if (Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]) < ZIP.minLength) return t('gadget.zip.short', 'That is too close for a line.');
  addZip(from, at);
  gadgetSound(SOUND.ArrowShoot, from);
  return null;
}
