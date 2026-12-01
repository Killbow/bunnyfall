// ABL audit harness: drives the PRODUCTION ability rig (src/combat/abilities/rig.js), engine and PlayerWeapon machine
// frame by frame in node, against one stationary dummy enemy, and records when each beat lands and when the player
// can act again. It changes nothing at runtime; it only imports production modules.
// Used by abilityCatalogue.mjs and abilityDps.mjs. Run alone for a quick self-check:
//   node tools/combatAudit/ablRig.mjs
globalThis.location = { search: '?abilities' };

// The game's installs, in boot order: PCAAO (worldTick.js, evaluated first), then scenes/shared.js:733-734
// installRoleplayRealismItems() (RRI templates and template patches, weapon damage override, melee anim time) and
// installRoleplayRealism() (RR hooks and its melee anim-time wrapper, which defers to RRI's while weaponBalance is on).
// Before 2026-11-30 the rig registered only RRI's templates, so swings ran on the classic anim time.
const { installPcaao } = await import('../../src/combat/pcaao.js');
const { installRoleplayRealismItems } = await import('../../src/mods/rriInstall.js');
const { installRoleplayRealism } = await import('../../src/mods/rrInstall.js');
const { installHeavyGear } = await import('../../src/systems/heavyGear.js');
const { installCrossbowLoot } = await import('../../src/items/crossbow.js');
installPcaao();
installRoleplayRealismItems();
installRoleplayRealism();
installHeavyGear();
installCrossbowLoot();

const { PlayerWeapon } = await import('../../src/combat/playerWeapon.js');
const rigMod = await import('../../src/combat/abilities/rig.js');
const { setPlayerDoor } = await import('../../src/player/playerDoor.js');
const { equipTableOf, EQUIP_SLOTS } = await import('../../src/characters/equip.js');
const { weaponTypeForItem } = await import('../../src/combat/fpsWeapon.js');
const { liveStat } = await import('../../src/characters/statMods.js');
const { createWeapon } = await import('../../src/combat/enemyEquipment.js');
const { syncAbilityUnlocks, restoreAbilityProgress } = await import('../../src/combat/abilities/progress.js');
await import('../../src/combat/meleeRework.js');
await import('../../src/combat/swingLaw.js');

export const mulberry = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function makeHero({ rank = 100, stats = {}, race = 'Nord', level = 30 } = {}) {
  return {
    isPlayer: true, race, raceId: 3, level, health: 300, maxHealth: 300, reflexes: 2, fatigue: 1e9,
    stats: { strength: 100, intelligence: 100, willpower: 100, agility: 100, endurance: 100, personality: 50, speed: 100, luck: 75, ...stats },
    skills: Array(35).fill(rank), career: {}, items: [], activeEffects: [],
  };
}

export function makeWeapon(template, material = 9) {
  if (template === 'bare' || template == null) return null;
  return createWeapon(template, material, mulberry(42));
}

// A flat floor at y = 0: rays that point down meet it, everything else is open.
const collider = {
  raycast(o, d, max) { if (d[1] < -1e-6) { const t = o[1] / -d[1]; return t >= 0 && t <= max ? t : Infinity; } return Infinity; },
};

/**
 * One fight scene. The foe stands `foeDist` m ahead (+z) facing the player.
 * Returns helpers that step the real rig.
 */
export function scene({ hero, weapon, foeDist = 1.8, foeEntity = null, castLog = [], foeAware = true, foeFacing = true, foeHealthShare = 1, backstab = null } = {}) {
  const entity = hero;
  const slots = equipTableOf(entity);
  slots[EQUIP_SLOTS.RightHand] = weapon ?? null;
  const pw = new PlayerWeapon({ liveSpeed: () => liveStat(entity, 'speed') });
  pw.weapon = weapon;
  pw.currentRightHandWeapon = weapon;
  pw.sheathed = false;
  pw.animCtx = () => ({ entity, weaponType: weaponTypeForItem(pw.weapon), usingRightHand: true });
  const target = foeEntity ?? { level: 30, health: 1e7, maxHealth: 1e7, stats: { strength: 60, willpower: 60, agility: 55, speed: 50, endurance: 60, luck: 50, intelligence: 50, personality: 50 },
    skills: Array(35).fill(35), armorValues: Array(7).fill(30), career: {}, items: [], activeEffects: [] };
  const foe = { entity: target, ai: { feet: [0, 0, foeDist], yaw: foeFacing ? Math.PI : 0, height: 1.7, detected: foeAware, isHostile: true }, radius: 0.45 };
  target.health = Math.max(1, Math.round(target.maxHealth * foeHealthShare));
  const feet = new Float64Array([0, 0, 0]);
  const motor = {
    grounded: true, techFlight: false, flight: null,
    techniqueLaunch(dir, along, up) { this.flight = { dir, along, vy: up, y: 0 }; this.grounded = false; this.techFlight = true; return true; },
    step(dt) {
      const f = this.flight; if (!f) return;
      feet[0] += f.dir[0] * f.along * dt; feet[2] += f.dir[2] * f.along * dt;
      f.vy -= 20 * dt; f.y += f.vy * dt;
      if (f.y <= 0 && f.vy < 0) { this.flight = null; this.grounded = true; this.techFlight = false; }
    },
  };
  const cam = { get feet() { return feet; }, get pos() { return [feet[0], feet[1] + 1.6, feet[2]]; }, yaw: 0, pitch: 0,
    move: { grounded: true, crouching: false } };
  const bleeds = [];
  const shots = [];
  const door = {
    player: () => entity, foes: () => [foe], castOnPlayer: (b, o) => { castLog.push(b); }, face() {}, fx() {},
    motor: () => motor, hurtFoe: (f, n) => bleeds.push(n), drainFatigue() {},
    fireArrow: (from, dir, opts) => { shots.push({ at: t, technique: opts?.technique ?? null }); },
  };
  setPlayerDoor(door);
  restoreAbilityProgress(entity, null, true);
  syncAbilityUnlocks(entity);
  const tc = {
    entity, pw, rig: {}, ready: true, cam: null, collider, door, say: () => {}, holding: false,
    startSwing: (s, off) => pw.techniqueStrike(s, off),
  };
  let t = 0;
  let lastStrike = 'StrikeRight';
  const canSee = (f) => {
    const dist = Math.hypot(f.ai.feet[0] - feet[0], f.ai.feet[2] - feet[2]);
    return { dist, inView: true, losClear: true };
  };
  // Live view: a fresh cam snapshot the rig can read.
  const snap = () => ({ pos: cam.pos, feet, yaw: Math.atan2(foe.ai.feet[0] - feet[0], foe.ai.feet[2] - feet[2]), pitch: 0, move: cam.move });
  function step(dt, rolls, { swing = false } = {}) {
    t += dt;
    motor.step(dt);
    tc.cam = snap();
    const busy = rigMod.stepAbilityRig(dt, tc);
    let swung = null;
    if (swing && !busy && pw.machine.state === 'Idle' && !pw.techniqueBlow) swung = pw.clickAttack(rolls);
    const evs = pw.update(dt);
    const hits = [];
    if (pw.machine.state !== 'Idle') lastStrike = pw.machine.state;
    const blows = [];
    if (evs.includes('hit')) {
      const tb = pw.techniqueBlow;
      const left = rigMod.claimAbilityEvents(evs, tc);
      if (left.includes('hit')) {
        const snapBlow = tb ? { id: tb.id, mult: tb.mult, armorPierce: tb.armorPierce, toHit: tb.toHit, beatShare: tb.beatShare,
          counterBonus: tb.counterBonus, rearBonus: tb.rearBonus, unawareBonus: tb.unawareBonus, lowHealthBonus: tb.lowHealthBonus,
          targetCap: tb.targetCap, single: tb.single, arc: tb.arc, reach: tb.reach, opening: tb.opening, exploit: tb.exploit,
          tempo: tb.tempo, cancelled: !!tb.cancelled } : { mult: 1 };
        const res = pw.resolveHit([foe], entity, canSee, rolls, backstab ?? (() => 0));
        for (const r of res) hits.push(r.damage);
        blows.push({ ...snapBlow, strike: lastStrike, landed: res.length > 0 });
      }
    }
    return { busy, swung, hits, evs, blows };
  }
  return { entity, pw, tc, foe, target, step, get t() { return t; }, bleeds, shots, feet, motor, request: (id) => rigMod.requestHotbarAbility(entity, id), cooldown: (id) => rigMod.abilityCooldown(entity, id) };
}

/**
 * Times one ability through the real rig. Returns hit times (s from press), damages, when the rig frees the
 * player (lockS) and, with `chain`, the earliest a second ability press is accepted (cancel of recovery).
 */
export function timeAbility(id, { hero, weapon, foeDist = 1.8, dt = 1 / 120, seed = 7, maxS = 8, ...foeOpts } = {}) {
  const sc = scene({ hero, weapon, foeDist, ...foeOpts });
  const rolls = mulberry(seed);
  sc.step(0, rolls);
  sc.step(0, rolls); // the first update sets machine.isBow, which the rig reads for ammo
  const res = sc.request(id);
  if (!res.ok) return { ok: false, why: res.why };
  const hits = [];
  let lockS = null, firstBusy = false, readyS = null, waiting = false, shotsSeen = 0;
  const startT = sc.t;
  const machineFree = () => sc.pw.machine.state === 'Idle' && sc.pw.machine.now >= sc.pw.machine.cooldownUntil;
  while (sc.t - startT < maxS) {
    const r = sc.step(dt, rolls);
    for (const b of r.blows) hits.push({ at: sc.t - startT, damage: b.landed ? r.hits.shift() : 0, blow: b });
    if (r.blows.length || sc.shots.length > shotsSeen) { waiting = true; shotsSeen = sc.shots.length; }
    // readyS: when the weapon machine could start another strike after the latest beat (what a chained press waits for).
    if (waiting && machineFree()) { readyS = sc.t - startT; waiting = false; }
    if (r.busy) firstBusy = true;
    if (firstBusy && !r.busy && machineFree()) { lockS = sc.t - startT; break; }
  }
  const shots = sc.shots.map(x => ({ at: x.at - startT, technique: x.technique }));
  return { ok: true, hits, shots, lockS, readyS: readyS ?? lockS, bleeds: sc.bleeds.slice(), moved: Math.hypot(sc.feet[0], sc.feet[2]) };
}

/**
 * Presses `first`, then presses `second` on every frame from the moment `first` has landed `beats` beats (hits or
 * shots). requestHotbarAbility queues a press on an occupied rig until the first cast is done (ABL-04; before R6.1 it
 * interrupted the first and skipped its recovery). Returns when `second` was accepted, when its first beat landed,
 * and how many beats of `first` landed in all (a queued press must not cut them short).
 */
export function timeChain(first, second, beats, { hero, weapon, foeDist = 1.8, dt = 1 / 120, seed = 7, maxS = 8 } = {}) {
  const sc = scene({ hero, weapon, foeDist });
  const rolls = mulberry(seed);
  sc.step(0, rolls); sc.step(0, rolls);
  if (!sc.request(first).ok) return { ok: false };
  const startT = sc.t;
  let landed = 0, pressedAt = null, secondHitAt = null, lastFirstHitAt = null, firstBeats = 0;
  while (sc.t - startT < maxS) {
    const r = sc.step(dt, rolls);
    for (const b of r.blows) {
      if (b.id === second && pressedAt != null) { secondHitAt ??= sc.t - startT; continue; }
      firstBeats++;
      lastFirstHitAt = sc.t - startT;
      if (pressedAt == null) landed++;
    }
    if (pressedAt == null && landed >= beats) {
      const res = sc.request(second);
      if (res.ok) pressedAt = sc.t - startT;
    }
    if (secondHitAt != null) break;
  }
  return { ok: true, lastFirstHitAt, pressedAt, secondHitAt, landed, firstBeats };
}

/** Plain swing period through the real machine (s per swing) at the hero's live speed. */
export function swingPeriod({ hero, weapon, dt = 1 / 240, n = 12 } = {}) {
  const sc = scene({ hero, weapon });
  const rolls = mulberry(3);
  const starts = [];
  for (let i = 0; i < 240 * 20 && starts.length < n; i++) {
    const r = sc.step(dt, rolls, { swing: true });
    if (r.swung) starts.push(sc.t);
  }
  return (starts.at(-1) - starts[0]) / (starts.length - 1);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('ablRig.mjs')) {
  const hero = makeHero({ rank: 100 });
  const ls = makeWeapon(120);
  console.log('longsword swing period s', swingPeriod({ hero, weapon: ls }).toFixed(3));
  for (const id of ['weapon.longsword.extended-thrust', 'weapon.longsword.keep-away', 'weapon.longsword.kings-measure', 'combination.long-blade.short-blade.blade-weave']) {
    const r = timeAbility(id, { hero, weapon: ls });
    console.log(id, JSON.stringify({ ok: r.ok, why: r.why, lockS: r.lockS?.toFixed(3), hits: r.hits?.map(h => `${h.at.toFixed(2)}:${h.damage}`) }));
  }
  const bare = null;
  const h2 = makeHero({ rank: 100 });
  console.log('bare swing period', swingPeriod({ hero: h2, weapon: bare }).toFixed(3));
  const r = timeAbility('weapon.hand-to-hand.hundred-fist-ascension', { hero: h2, weapon: bare });
  console.log('hundred-fist', JSON.stringify({ lockS: r.lockS, hits: r.hits.map(h => `${h.at.toFixed(2)}:${h.damage}`) }));
}
