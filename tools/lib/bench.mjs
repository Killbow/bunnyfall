// The game's player in node: the real test character, motor, weapon rig and combat code, stepped on a fake clock with
// scripted input. No browser and no GL, so a check that needs exact timing (a double tap, a swing's recovery) runs in
// milliseconds and gives the same answer every time. See docs/archive/renaissance/TESTING.md.
// The clock replaces performance.now for the whole process, and the player entity is the game's singleton, so use
// one bench per test file (node --test runs each file in its own process).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ARENA2 = process.env.ARENA2_PATH ?? '/home/claude/dfdata/arena2';
export const hasArena2 = () => existsSync(join(ARENA2, 'CLASS16.CFG'));

const DIRS = ['forwards', 'backwards', 'left', 'right'];

export async function createBench({ preset = 'nord-warrior', fps = 60, ground = () => 0, canvas = null } = {}) {
  let ms = 0;
  performance.now = () => ms;
  const { playerEntity } = await import('../../src/characters/playerEntity.js');
  const { applyTestCharacter, testPresetById } = await import('../../src/characters/testRoom.js');
  const { motorStats } = await import('../../src/scenes/shared.js');
  const { PlayerMotor, EYE_HEIGHT } = await import('../../src/player/motor.js');
  const { Collider } = await import('../../src/player/collider.js');
  const { createWeaponRig } = await import('../../src/combat/weaponRig.js');
  const { makeEnemyEntity } = await import('../../src/characters/enemyEntity.js');
  const { ENEMY_BASICS } = await import('../../src/characters/enemyBasics.js');
  const { meleeSight } = await import('../../src/combat/meleeSight.js');

  const fetchBytes = async (name) => {
    const p = join(ARENA2, name);
    return existsSync(p) ? new Uint8Array(readFileSync(p)) : new Uint8Array(0);
  };
  const entry = testPresetById(preset);
  if (!entry) throw new Error(`no test preset ${preset}`);
  await applyTestCharacter(playerEntity, entry, { fetchBytes, spellsByIndex: new Map() });

  const sounds = [];
  // Every clip the rig plays (audio.playOneShot), apart from `sounds`, which holds the motor's dodge.
  const clips = [];
  const stats = motorStats(playerEntity);
  const heard = stats.dodged;
  stats.dodged = (...a) => { sounds.push({ at: ms / 1000, what: 'dodge' }); heard?.(...a); };
  const motor = new PlayerMotor(new Collider(ground), stats);
  motor.grounded = true;
  const rig = createWeaponRig({ renderer: null, canvas, fetchBytes, palette: null, audio: { playOneShot: (clip, volume, pitch) => { clips.push({ at: ms / 1000, clip, volume, pitch }); } }, entity: playerEntity,
    // A bound action is held when its name is in `held` (bench.hold('Guard')), as the hosts' held(keys, action).
    actionDown: (action) => held.has(action) });
  const weapon = rig.playerWeapon;

  const dt = 1 / fps;
  const held = new Set();
  const events = [];
  let yaw = 0;

  const input = () => {
    const directions = Object.fromEntries(DIRS.map((d) => [d, held.has(d)]));
    const forward = (held.has('forwards') ? 1 : 0) - (held.has('backwards') ? 1 : 0);
    const strafe = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    return { directions, forward, strafe, back: held.has('backwards') };
  };

  const bench = {
    entity: playerEntity, motor, rig, weapon, stats, sounds, clips, events, dt,
    get machine() { return weapon.machine; },
    now: () => ms / 1000,
    set yaw(v) { yaw = v; },
    // One frame in the order the exterior runs it: the motor, then the weapon rig.
    step(n = 1) {
      for (let i = 0; i < n; i++) {
        ms += dt * 1000;
        motor.update(dt, input(), yaw);
        for (const ev of rig.frame(dt, {})) events.push({ at: ms / 1000, ev });
      }
      return bench;
    },
    run(seconds) { return bench.step(Math.round(seconds / dt)); },
    // Steps until pred(bench) holds; the seconds it took, or null after maxSeconds.
    until(pred, maxSeconds = 5) {
      const start = ms;
      for (let i = 0; i < Math.round(maxSeconds / dt); i++) {
        if (pred(bench)) return (ms - start) / 1000;
        bench.step();
      }
      return pred(bench) ? (ms - start) / 1000 : null;
    },
    hold(dir) { held.add(dir); return bench; },
    release(dir) { held.delete(dir); return bench; },
    tap(dir, frames = 2) { bench.hold(dir).step(frames); return bench.release(dir); },
    // Two taps inside the motor's window: a dodge when the motor allows one.
    doubleTap(dir = 'forwards', frames = 2) { bench.tap(dir, frames).step(frames); return bench.tap(dir, frames); },
    // The mouse button as the hosts feed it (rig.attackInput); `canvas` must be given for the rig to read it.
    press() { rig.attackInput(0, 0, true); return bench; },
    unpress() { rig.attackInput(0, 0, false); return bench; },
    // A click attack through the rig; true when it started a swing.
    attack() {
      if (weapon.machine.state !== 'Idle') return false;
      rig.clickAttack();
      return weapon.machine.state !== 'Idle';
    },
    blowLanded: () => weapon.machine.state !== 'Idle' && weapon.machine.frame >= (weapon.machine.hitFrame ?? 2),
    // Foes on open, flat ground: a real enemy entity of `mobileType` standing at `at` (metres from the player's feet).
    foes: /** @type {any[]} */ ([]),
    foe(mobileType, { at = [0, 0, 1.5], level = 1, health = null } = {}) {
      const entity = makeEnemyEntity(mobileType, ENEMY_BASICS[mobileType], null, level, () => 0.5);
      entity.mobileType = mobileType;
      if (health != null) entity.maxHealth = entity.health = health;
      const e = motor.eye, feet = [e[0], e[1] - EYE_HEIGHT, e[2]];
      const f = { mobileType, entity, dead: false, ai: { feet: [feet[0] + at[0], feet[1] + at[1], feet[2] + at[2]], height: 1.8, yaw: Math.PI, isHostile: true } };
      bench.foes.push(f);
      return f;
    },
    // The swing's hit through the real PlayerWeapon.resolveHit, with the shared melee sight over open ground: what is
    // within 60 degrees of the look is in view, and no wall stands anywhere. The host applies the damage; this does not.
    strike({ rolls = () => 0, backstab = () => 0 } = {}) {
      const eye = [...motor.eye];
      const look = [Math.sin(yaw), Math.cos(yaw)];
      const inView = (p) => { const dx = p[0] - eye[0], dz = p[2] - eye[2], l = Math.hypot(dx, dz) || 1; return (dx * look[0] + dz * look[1]) / l >= Math.cos(Math.PI / 3); };
      const canSee = (f) => meleeSight(eye, [f.ai.feet[0], f.ai.feet[1] + f.ai.height / 2, f.ai.feet[2]], { height: f.ai.height, inView, raycast: () => Infinity, quality: false });
      return weapon.resolveHit(bench.foes.filter((f) => !f.dead), playerEntity, canSee, rolls, backstab);
    },
  };
  // One quiet frame so the rig binds the worn weapon before the first check.
  bench.step();
  return bench;
}
