// @ts-check
// Dungeon Traps (GoatBoy-11's Daggerfall Unity mod, 1.2.1, vendor/dungeon-traps/): traps laid on a dungeon's random
// monster and treasure markers each time it is entered, the same every visit and for every player in the room. Hidden
// triggers are noticed with Stealth and Luck, pressed in Grab mode, disarmed in Steal mode and described in Info mode.
// Each client runs its own copy for its own player: a trap one player springs or disarms stays as it was for the rest.
// Wired by scenes/dungeonContext.js; the rules are trapLaw.js, the pictures and models trapArt.js.
import {
  TRAP_MAX, PLATE_SIZE, DETECT_RANGE, GLYPH_SPELLS, GASES, DART_VENOMS, BEAR_HOLD_S, ALARM_RADIUS, BLIND_SECONDS,
  trapRng, rollRange, detectChance, disarmResult, trapDamage, pickSites, chooseKind,
} from './trapLaw.js';
import { TRAP_ARCHIVE, trapPictures, trapModels, trapMatrix, glyphRecord, SPIKE_HEIGHT, BLADE_RADIUS } from './trapArt.js';
import { SKILLS } from '../../characters/skills.js';
import { RAY_DISTANCE } from '../../player/activate.js';
import { t } from '../../ui/textManager.js';

const S = Object.freeze({
  ArrowShoot: 3, ArrowHit: 4, ActivateGrind: 40, SpellImpactMagic: 86, SpellImpactPoison: 87, SpellImpactShock: 88,
  SpellImpactFire: 89, SpellImpactCold: 90, Bells: 107, Hit2: 109, Hit5: 112, ActivateLockUnlock: 316, ActivateRatchet: 328,
  SwingMediumPitch: 347, Burning: 420, Parry1: 428,
});
/** The classic spell billboards by element, for the bursts. */
const ELEMENT_ARCHIVE = Object.freeze({ fire: 375, frost: 376, poison: 377, shock: 378, magic: 379 });
const ELEMENT_SOUND = Object.freeze({ fire: S.SpellImpactFire, frost: S.SpellImpactCold, poison: S.SpellImpactPoison, shock: S.SpellImpactShock, magic: S.SpellImpactMagic });
const STATIC = Object.freeze({ only: ['dungeon'] });
const PLAYER_R = 0.35, PLAYER_H = 1.8;
const ARROW_SPEED = 22, ARROW_RANGE = 30, SHOT_HEIGHT = 1.1, FLAME_HEIGHT = 1.0, FLAME_REACH = 4.5, FLAME_S = 1.3;
const GAS_RADIUS = 2.2, GAS_S = 6, ROCK_AREA = 1.3, BLADE_HUB = 1.0;
const WALKED_SPACING = 4;
export const TRAP_REACH = 3.2;

const WORDS = Object.freeze({
  spikes: () => ({ trigger: t('dungeonTraps.spikes.trigger', 'spike trap'), info: t('dungeonTraps.spikes.info', 'Small round holes pock the floor here.') }),
  arrows: () => ({ trigger: t('dungeonTraps.plate.trigger', 'pressure plate'), info: t('dungeonTraps.arrows.info', 'A flagstone sits a little loose in the floor. A narrow slot is cut into a nearby wall.') }),
  dart: () => ({ trigger: t('dungeonTraps.plate.trigger', 'pressure plate'), info: t('dungeonTraps.dart.info', 'A flagstone sits a little loose in the floor. A tiny hole is bored into a nearby wall.') }),
  rockfall: () => ({ trigger: t('dungeonTraps.plate.trigger', 'pressure plate'), info: t('dungeonTraps.rockfall.info', 'A flagstone sits loose in the floor. Cracks run across the ceiling above it.') }),
  alarm: () => ({ trigger: t('dungeonTraps.alarm.trigger', 'alarm plate'), info: t('dungeonTraps.alarm.info', 'A flagstone sits a little loose in the floor. A thin chain runs from it into a crack in the wall.') }),
  flame: () => ({ trigger: t('dungeonTraps.plate.trigger', 'pressure plate'), info: t('dungeonTraps.flame.info', 'A flagstone sits a little loose in the floor. The wall beside it is scorched black around an iron nozzle.') }),
  glyph: () => ({ trigger: t('dungeonTraps.glyph.trigger', 'glowing glyph'), info: t('dungeonTraps.glyph.info', 'Faint runes are traced into the floor in a circle, glimmering with magic.') }),
  gas: () => ({ trigger: t('dungeonTraps.gas.trigger', 'vent'), info: t('dungeonTraps.gas.info', 'An iron vent is set into the floor. Something hisses faintly beneath it.') }),
  bear: () => ({ trigger: t('dungeonTraps.bear.trigger', 'bear trap'), info: t('dungeonTraps.bear.info', 'Toothed iron jaws lie open on the floor, half hidden in the grime.') }),
  blade: () => ({ trigger: t('dungeonTraps.blade.trigger', 'swinging blade'), info: t('dungeonTraps.blade.info', 'A heavy blade swings from the ceiling on an iron arm.') }),
});
const SIZE_OF = Object.freeze({ bear: 0.75, gas: 1.2 });
const sizeOf = (kind) => SIZE_OF[kind] ?? PLATE_SIZE;
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const yawOf = (d) => Math.atan2(d[0], d[2]);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const AXES = Object.freeze([[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]]);

/**
 * @param {{
 *   renderer: any, audio?: any, collider: () => any, dynamicDraws: any[], fx?: any,
 *   blocks: any[], seed: number, waterAt?: (x: number, z: number) => (number | null),
 *   settings: () => { enabled: boolean, density: number, damage: number, hidden: boolean },
 *   level: () => number, luck: () => number, skill: (id: number) => number, tally: (id: number) => void,
 *   hurt: (n: number) => void, say: (line: string) => void, poison: (type: number) => boolean, firePercent: () => number,
 *   cast: (names: readonly string[]) => boolean, teleport?: (feet: number[]) => void,
 *   foes?: () => any[], hold?: (fn: (() => boolean) | null) => void, rolls?: () => number,
 * }} deps
 */
export function createDungeonTraps(deps) {
  const { renderer, audio = null, dynamicDraws, fx = null, rolls = Math.random } = deps;
  const traps = [];
  const shots = [];
  const rocks = [];
  const walked = [];
  let meshes = null, laid = false, time = 0, nextDetect = 0, heldUntil = 0, blindUntil = 0, blindEl = null;
  let report = 'No traps laid yet.';

  const col = () => deps.collider?.();
  const play = (clip, pos, volume = 1, pitch = 1) => { try { audio?.play3d?.(clip, pos, volume, { maxDistance: 30, pitch }); } catch { } };
  const burst = (element, pos, scale = 1) => { try { fx?.showImpactFlash?.(ELEMENT_ARCHIVE[element] ?? 379, pos, scale); } catch { } };
  const words = (trap) => WORDS[trap.kind]();

  function ensureMeshes() {
    if (meshes || !renderer?.createMesh) return meshes;
    for (const [record, albedo, glow] of /** @type {Array<[number, any, any]>} */ (trapPictures())) {
      const cutout = record >= 16;
      renderer.uploadTexture(TRAP_ARCHIVE, record, albedo, cutout ? { cutout: true } : undefined);
      if (glow) renderer.uploadEmissionTexture?.(TRAP_ARCHIVE, record, glow, { white: true });
    }
    const m = /** @type {Record<string, any>} */ (trapModels());
    const gpu = (x) => renderer.createMesh(x);
    meshes = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, k === 'glyphs' ? v.map((row) => row.map(gpu)) : k === 'rocks' ? v.map(gpu) : gpu(v)]));
    return meshes;
  }

  /** A mesh in the level's dynamic draws, moved by its matrix; shown or not. */
  function part(gpu, shown = true) {
    const d = { gpu, object: { matrix: new Float32Array(16) }, noShadow: true, _shown: false };
    if (shown) show(d, true);
    return d;
  }
  function show(d, on) {
    if (!d || d._shown === on) return;
    d._shown = on;
    if (on) dynamicDraws.push(d);
    else { const i = dynamicDraws.indexOf(d); if (i >= 0) dynamicDraws.splice(i, 1); }
  }

  // ── Layout ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const hitDown = (p, len) => { const h = col()?.raycastHit?.(p, [0, -1, 0], len, STATIC); return h && Number.isFinite(h.dist) ? h : null; };
  const rayLen = (p, d, len) => { const v = col()?.raycast?.(p, d, len, STATIC); return Number.isFinite(v) ? v : Infinity; };

  /** The floor under a marker, if a whole plate fits there: level, flat under each corner, no wall in it, head room. */
  function floorAt(m) {
    const h = hitDown([m[0], m[1] + 0.5, m[2]], 6);
    if (!h || (h.normal && h.normal[1] < 0.95)) return null;
    const f = [m[0], m[1] + 0.5 - h.dist, m[2]];
    const r = PLATE_SIZE / 2;
    for (const [cx, cz] of [[r, r], [r, -r], [-r, r], [-r, -r]]) {
      const c = hitDown([f[0] + cx, f[1] + 0.5, f[2] + cz], 1);
      if (!c || Math.abs(f[1] + 0.5 - c.dist - f[1]) > 0.1) return null;
    }
    for (const y of [0.3, 1.0, 1.7]) for (const d of AXES) if (rayLen([f[0], f[1] + y, f[2]], d, r) < r) return null;
    if (rayLen([f[0], f[1] + 0.1, f[2]], [0, 1, 0], 1.9) < 1.9) return null;
    return f;
  }

  /** A wall minD to maxD away at this height along one of the dungeon's axes, facing back square across the spot. */
  function findWall(floor, rng, minD, maxD, height) {
    const origin = [floor[0], floor[1] + height, floor[2]];
    const ok = [];
    for (const d of AXES) {
      const h = col()?.raycastHit?.(origin, d, maxD, STATIC);
      if (!h || !Number.isFinite(h.dist) || h.dist < minD) continue;
      if (h.normal && -(h.normal[0] * d[0] + h.normal[1] * d[1] + h.normal[2] * d[2]) <= 0.8) continue;
      ok.push({ point: add(origin, d, h.dist), dir: [-d[0], 0, -d[2]] });
    }
    return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
  }

  /** A ceiling high enough for a blade's arm and the widest clear swing (30-55 degrees) along one axis. */
  function findSwing(floor) {
    const up = rayLen([floor[0], floor[1] + 0.1, floor[2]], [0, 1, 0], 8);
    if (!Number.isFinite(up)) return null;
    const pivot = [floor[0], floor[1] + 0.1 + up, floor[2]];
    const arm = pivot[1] - floor[1] - BLADE_HUB;
    if (arm < 1.2) return null;
    let best = null;
    for (const d of [AXES[0], AXES[1]]) {
      let a = 55;
      while (a >= 30 && !swingClear(pivot, arm, d, a)) a -= 5;
      if (a >= 30 && (!best || a > best.amp)) best = { pivot, dir: d, amp: a, arm };
    }
    return best;
  }
  function swingClear(pivot, arm, d, amp) {
    const reach = arm + BLADE_RADIUS;
    for (const sgn of [-1, 1]) {
      // From the hub at full swing, sideways along the swing: nothing within the blade's reach of its arc.
      const a = sgn * amp * Math.PI / 180;
      const tip = [pivot[0] + d[0] * Math.sin(a) * reach, pivot[1] - Math.cos(a) * reach, pivot[2] + d[2] * Math.sin(a) * reach];
      const dir = [tip[0] - pivot[0], tip[1] - pivot[1], tip[2] - pivot[2]], l = Math.hypot(...dir);
      if (rayLen(pivot, [dir[0] / l, dir[1] / l, dir[2] / l], l) < l) return false;
      const side = [d[2], 0, -d[0]];
      for (const s of [1, -1]) if (rayLen(tip, [side[0] * s, 0, side[2] * s], 0.15) < 0.15) return false;
    }
    return true;
  }

  /** A ceiling 2.4 to 7 m up over the whole spot, for rocks to fall from. */
  function findRockCeiling(floor) {
    const up = rayLen([floor[0], floor[1] + 0.1, floor[2]], [0, 1, 0], 7);
    if (!Number.isFinite(up) || up + 0.1 < 2.4) return null;
    for (const [cx, cz] of [[ROCK_AREA, 0], [-ROCK_AREA, 0], [0, ROCK_AREA], [0, -ROCK_AREA]]) {
      if (!Number.isFinite(rayLen([floor[0] + cx, floor[1] + 0.5, floor[2] + cz], [0, 1, 0], 7))) return null;
    }
    return floor[1] + 0.1 + up;
  }

  function layout(feet) {
    laid = true;
    clear();
    const st = deps.settings();
    if (!st.enabled || !(st.density > 0) || !ensureMeshes()) { report = 'Dungeon traps are off here.'; return; }
    const candidates = [], safe = [], clearPts = [];
    let markers = 0;
    for (const b of deps.blocks ?? []) {
      for (const m of b.layout?.markers ?? []) {
        if (m.archive) continue;   // the fixed treasure flats (216) share this list; only editor markers here
        const p = [m.x + b.originX, m.y, m.z + b.originZ];
        if (m.record === 8 || m.record === 10) { safe.push(p); continue; }
        if (m.record !== 15 && m.record !== 19) { clearPts.push(p); continue; }
        markers++;
        const f = floorAt(p);
        if (!f) continue;
        const w = deps.waterAt?.(f[0], f[2]);
        if (w != null && Number.isFinite(w) && f[1] < w + 0.1) continue;
        candidates.push(f);
      }
    }
    if (feet) safe.push([feet[0], feet[1], feet[2]]);
    // Doors, levers and lifts stay clear: the middle and the edges of each, where it rests (a door a peer left open
    // must not move anyone's traps).
    for (const d of dynamicDraws) {
      const bx = d?.object?.aabb;
      if (bx?.min) {
        const cy = (bx.min[1] + bx.max[1]) / 2;
        clearPts.push([(bx.min[0] + bx.max[0]) / 2, cy, (bx.min[2] + bx.max[2]) / 2]);
        for (const x of [bx.min[0], bx.max[0]]) for (const z of [bx.min[2], bx.max[2]]) clearPts.push([x, cy, z]);
        continue;
      }
      const m = d?.object?.base ?? d?.object?.matrix, s = d?.gpu?.bounds;
      if (!m || !s || s.length < 4) continue;
      const c = [m[0] * s[0] + m[4] * s[1] + m[8] * s[2] + m[12], m[1] * s[0] + m[5] * s[1] + m[9] * s[2] + m[13], m[2] * s[0] + m[6] * s[1] + m[10] * s[2] + m[14]];
      clearPts.push(c, [c[0] + s[3], c[1], c[2]], [c[0] - s[3], c[1], c[2]], [c[0], c[1], c[2] + s[3]], [c[0], c[1], c[2] - s[3]]);
    }
    const seed = deps.seed >>> 0;
    const sites = pickSites(seed, candidates, safe, clearPts, st.density);
    const rng = trapRng(seed ^ 0x5eed);
    const counts = Object.fromEntries(Object.keys(TRAP_MAX).map((k) => [k, 0]));
    for (const i of sites) {
      const floor = candidates[i];
      const shoot = findWall(floor, rng, 2.5, 9, SHOT_HEIGHT);
      const swing = findSwing(floor);
      const rockY = findRockCeiling(floor);
      const jet = findWall(floor, rng, 1.5, FLAME_REACH, FLAME_HEIGHT);
      const fits = { spikes: true, arrows: !!shoot, blade: !!swing, rockfall: rockY != null, glyph: true, gas: true, bear: true, dart: !!shoot, alarm: true, flame: !!jet };
      const allowed = Object.fromEntries(Object.keys(fits).map((k) => [k, fits[k] && counts[k] < TRAP_MAX[k]]));
      const kind = chooseKind(rng, allowed);
      if (!kind) continue;
      counts[kind]++;
      const trapSeed = Math.floor(rng() * 0x7fffffff);
      traps.push(makeTrap(traps.length, kind, floor, trapSeed, { shoot, swing, rockY, jet }, st.hidden));
    }
    report = `${traps.length} traps (${Object.entries(counts).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}) on ${candidates.length} spots of ${markers} markers, density ${st.density}%.`;
  }

  function makeTrap(id, kind, floor, seed, fit, hiddenSetting) {
    const tr = /** @type {any} */ ({
      id, kind, pos: floor, size: sizeOf(kind), rng: trapRng(seed), detected: false, disarmed: false, busy: false, phase: null, phaseT: 0,
      occupied: false, polled: false, rolledNear: false, fired: 0, parts: {}, trigger: [],
    });
    const M = meshes;
    const at = (d, pos, yaw = 0, o = undefined) => { trapMatrix(d.object.matrix, pos, yaw, o); return d; };
    const trig = (d) => { tr.trigger.push(d); return d; };
    const yaw = 0;
    if (kind === 'spikes') {
      tr.parts.holes = trig(at(part(M.holes, false), floor));
      tr.parts.spikes = at(part(M.spikes, false), add(floor, [0, -SPIKE_HEIGHT, 0]));
    } else if (kind === 'glyph') {
      tr.spell = Math.floor(trapRng(seed)() * GLYPH_SPELLS.length);
      tr.parts.glyph = trig(at(part(M.glyphs[tr.spell][0], false), floor));
    } else if (kind === 'gas') {
      tr.gas = Math.floor(trapRng(seed)() * GASES.length);
      tr.parts.pit = trig(at(part(M.pit, false), floor));
      tr.parts.vent = trig(at(part(M.vent, false), floor));
    } else if (kind === 'bear') {
      tr.parts.pan = trig(at(part(M.pan, false), floor));
      tr.parts.jawA = trig(part(M.jaw, false));
      tr.parts.jawB = trig(part(M.jaw, false));
      tr.shut = 0;
      poseJaws(tr);
    } else if (kind === 'blade') {
      const s = fit.swing;
      Object.assign(tr, { pivot: s.pivot, dir: s.dir, amp: s.amp, arm: s.arm, period: 2 * Math.PI * Math.sqrt((s.arm + BLADE_RADIUS / 2) / 9.81), phaseOff: trapRng(seed)() * 2 * Math.PI, lastSign: 0, lastHit: -Infinity });
      tr.parts.mount = at(part(M.mount), s.pivot, yaw);
      tr.parts.arm = part(M.bladeArm);
      tr.parts.blade = part(M.blade);
      tr.detected = true;
      poseBlade(tr);
    } else {
      tr.parts.plate = trig(at(part(M.plate, false), floor));
      if (kind === 'arrows' || kind === 'dart') {
        tr.wall = fit.shoot.point; tr.dir = fit.shoot.dir;
        tr.launch = add(tr.wall, tr.dir, 0.3);
        tr.parts.slot = at(part(kind === 'dart' ? M.dartSlot : M.slot), add(tr.wall, tr.dir, 0.005), yawOf(tr.dir));
        if (kind === 'dart') tr.venom = DART_VENOMS[Math.floor(trapRng(seed)() * DART_VENOMS.length)];
      } else if (kind === 'flame') {
        tr.wall = fit.jet.point; tr.dir = fit.jet.dir;
        tr.nozzle = add(tr.wall, tr.dir, 0.1);
        tr.length = Math.hypot(floor[0] - tr.wall[0], floor[2] - tr.wall[2]) + PLATE_SIZE;
        tr.parts.soot = at(part(M.soot), add(tr.wall, tr.dir, 0.002), yawOf(tr.dir));
        tr.parts.nozzle = at(part(M.nozzle), tr.wall, yawOf(tr.dir));
      } else if (kind === 'rockfall') {
        tr.ceilingY = fit.rockY;
      }
    }
    if (kind !== 'blade') tr.detected = !hiddenSetting;
    showTrigger(tr);
    return tr;
  }

  function showTrigger(tr) { for (const d of tr.trigger) show(d, tr.detected); }
  function reveal(tr) { if (tr.detected) return; tr.detected = true; showTrigger(tr); }

  function poseJaws(tr) {
    const a = -80 * tr.shut * Math.PI / 180, p = add(tr.pos, [0, 0.02, 0]);
    trapMatrix(tr.parts.jawA.object.matrix, p, 0, { pitch: a });
    trapMatrix(tr.parts.jawB.object.matrix, p, Math.PI, { pitch: a });
  }
  const bladeAngle = (tr) => tr.amp * Math.PI / 180 * Math.sin(2 * Math.PI * time / tr.period + tr.phaseOff);
  // The blade swings in the plane of its axis and the vertical: local x along `dir`.
  const bladeYaw = (tr) => Math.atan2(-tr.dir[2], tr.dir[0]);
  function poseBlade(tr) {
    const roll = bladeAngle(tr), yaw = bladeYaw(tr);
    trapMatrix(tr.parts.arm.object.matrix, tr.pivot, yaw, { roll, scale: 1, sy: tr.arm });
    const down = [Math.sin(roll) * tr.arm, -Math.cos(roll) * tr.arm];   // the hub, in the swing plane (x along dir, y up)
    const hub = [tr.pivot[0] + tr.dir[0] * down[0], tr.pivot[1] + down[1], tr.pivot[2] + tr.dir[2] * down[0]];
    trapMatrix(tr.parts.blade.object.matrix, hub, yaw, { roll });
    tr.hub = hub;
    return roll;
  }

  // ── Who stands where ───────────────────────────────────────────────────────────────────────────────────────────
  /** The player's capsule touches the box centred over `c` (half sizes hx, hz; from c.y + y0 to c.y + y1). */
  function playerIn(feet, c, hx, hz, y0, y1) {
    if (!feet) return false;
    return Math.abs(feet[0] - c[0]) <= hx + PLAYER_R && Math.abs(feet[2] - c[2]) <= hz + PLAYER_R
      && feet[1] + PLAYER_H >= c[1] + y0 && feet[1] <= c[1] + y1;
  }
  const onPlate = (tr, feet) => playerIn(feet, tr.pos, tr.size / 2, tr.size / 2, -0.3, 0.7);

  function hurt(tr, percent = 100) {
    const st = deps.settings();
    const n = Math.max(1, Math.trunc(trapDamage(tr.kind, deps.level(), st.damage, tr.rng) * percent / 100));
    deps.hurt(n);
    play(S.Hit2, lastFeet ?? tr.pos, 1);
    return n;
  }
  function burn(tr) {
    const pct = deps.firePercent();
    if (pct > 0) hurt(tr, pct);
  }

  // ── Firing ─────────────────────────────────────────────────────────────────────────────────────────────────────
  function fire(tr) {
    if (tr.busy || tr.disarmed || tr.kind === 'blade') return;
    tr.busy = true;
    tr.fired++;
    reveal(tr);
    tr.phase = 'start';
    tr.phaseT = 0;
    tr.hitDone = false;
    play(S.ActivateLockUnlock, tr.pos, 1, 0.8);
  }
  const done = (tr, cool) => { tr.phase = 'cool'; tr.phaseT = 0; tr.cool = cool; };

  let lastFeet = null;
  function step(tr, dt, feet) {
    if (tr.kind === 'blade') { stepBlade(tr, feet); return; }
    if (!tr.phase) return;
    tr.phaseT += dt;
    const T = tr.phaseT;
    switch (tr.kind) {
      case 'spikes': {
        const sp = tr.parts.spikes;
        if (tr.phase === 'start' && T >= 0.4) { tr.phase = 'up'; tr.phaseT = 0; show(sp, true); play(S.Parry1, tr.pos); }
        else if (tr.phase === 'up') {
          const k = Math.min(1, T / 0.08);
          trapMatrix(sp.object.matrix, add(tr.pos, [0, -SPIKE_HEIGHT * (1 - k), 0]));
          if (k >= 1) { if (playerIn(feet, tr.pos, PLATE_SIZE / 2, PLATE_SIZE / 2, 0, 1.2)) hurt(tr); tr.phase = 'hold'; tr.phaseT = 0; }
        } else if (tr.phase === 'hold' && T >= 1.2) { tr.phase = 'down'; tr.phaseT = 0; play(S.ActivateRatchet, tr.pos, 0.6); }
        else if (tr.phase === 'down') {
          const k = Math.min(1, T / 0.5);
          trapMatrix(sp.object.matrix, add(tr.pos, [0, -SPIKE_HEIGHT * k, 0]));
          if (k >= 1) { show(sp, false); done(tr, 1.5); }
        }
        break;
      }
      case 'arrows': case 'dart': {
        const wait = tr.kind === 'dart' ? 0.1 : 0.15;
        if (tr.phase === 'start' && T >= wait) {
          play(S.ArrowShoot, tr.launch, tr.kind === 'dart' ? 0.6 : 1);
          shoot(tr);
          done(tr, 1.5);
        }
        break;
      }
      case 'rockfall': {
        if (tr.phase === 'start') { play(S.ActivateGrind, [tr.pos[0], tr.ceilingY, tr.pos[2]]); tr.phase = 'crack'; tr.phaseT = 0; }
        else if (tr.phase === 'crack' && T >= 0.6) { dropRocks(tr); tr.phase = 'fall'; tr.phaseT = 0; }
        else if (tr.phase === 'fall' && T >= Math.sqrt(2 * Math.max(0.3, tr.ceilingY - tr.pos[1] - 1.8) / 9.81)) {
          if (playerIn(feet, tr.pos, ROCK_AREA, ROCK_AREA, 0, 2)) hurt(tr);
          play(S.Hit5, tr.pos);
          tr.disarmed = true;   // one ceiling, one fall
          done(tr, 0.25);
        }
        break;
      }
      case 'glyph': {
        const g = GLYPH_SPELLS[tr.spell];
        if (tr.phase === 'start') {
          glyphLook(tr, 1);
          play(ELEMENT_SOUND[g.element], tr.pos);
          burst(g.element, add(tr.pos, [0, 0.5, 0]), 1.2);
          if (playerIn(feet, tr.pos, PLATE_SIZE / 2, PLATE_SIZE / 2, 0, 2)) castGlyph(tr);
          tr.phase = 'flare'; tr.phaseT = 0;
        } else if (tr.phase === 'flare' && T >= 0.6) { glyphLook(tr, tr.disarmed ? 2 : 0); done(tr, 3.4); }
        break;
      }
      case 'gas': {
        const gas = GASES[tr.gas];
        if (tr.phase === 'start') { play(S.SpellImpactPoison, tr.pos); tr.phase = 'cloud'; tr.phaseT = 0; tr.puffAt = 0; tr.breathAt = 0; tr.breathed = false; }
        else if (tr.phase === 'cloud') {
          if (T >= tr.puffAt && T < GAS_S - 1.5) {
            tr.puffAt = T + 0.35;
            const a = rolls() * 2 * Math.PI, r = rolls() * GAS_RADIUS * 0.8;
            burst(gas.id === 'sleep' ? 'magic' : 'poison', add(tr.pos, [Math.cos(a) * r, 0.4 + rolls() * 1.2, Math.sin(a) * r]), 1.6);
          }
          if (T >= tr.breathAt) {
            tr.breathAt = T + 0.3;
            if (!tr.breathed && playerIn(feet, tr.pos, GAS_RADIUS, GAS_RADIUS, 0, 2)) {
              tr.breathed = true;
              deps.say(gas.id === 'sleep' ? t('dungeonTraps.gas.sleepBreath', 'You breathe in sleeping gas!') : t('dungeonTraps.gas.poisonBreath', 'You breathe in poison gas!'));
              deps.poison(gas.poison);
            }
          }
          if (T >= GAS_S) done(tr, 2);
        }
        break;
      }
      case 'bear': {
        if (tr.phase === 'start') { play(S.Parry1, tr.pos, 1, 1.2); tr.phase = 'shut'; tr.phaseT = 0; }
        if (tr.phase === 'shut') {
          tr.shut = Math.min(1, T / 0.08);
          poseJaws(tr);
          if (tr.shut >= 1) {
            play(S.Hit2, tr.pos);
            if (onPlate(tr, feet)) {
              hurt(tr);
              heldUntil = Math.max(heldUntil, time + BEAR_HOLD_S);
              deps.say(t('dungeonTraps.bear.caught', 'The jaws of a bear trap clamp onto your leg!'));
            }
            tr.disarmed = true;   // the jaws stay shut
            done(tr, 0);
          }
        }
        break;
      }
      case 'alarm': {
        if (tr.phase === 'start') {
          play(S.Bells, tr.pos, 1);
          if (feet && Math.hypot(feet[0] - tr.pos[0], feet[1] - tr.pos[1], feet[2] - tr.pos[2]) < ALARM_RADIUS) deps.say(t('dungeonTraps.alarm.rings', 'A bell clangs somewhere in the dark...'));
          alert(tr.pos);
          done(tr, 4);
        }
        break;
      }
      case 'flame': {
        if (tr.phase === 'start' && T >= 0.2) { play(S.SpellImpactFire, tr.nozzle); play(S.Burning, tr.nozzle, 0.8); tr.phase = 'jet'; tr.phaseT = 0; tr.puffAt = 0; tr.hitAt = 0; }
        else if (tr.phase === 'jet') {
          if (T >= tr.puffAt) {
            tr.puffAt = T + 0.06;
            burst('fire', add(add(tr.nozzle, tr.dir, rolls() * tr.length), [0, (rolls() - 0.5) * 0.3, 0]), 0.55);
          }
          if (T >= tr.hitAt && inJet(tr, feet)) { tr.hitAt = T + 0.5; burn(tr); }
          if (T >= FLAME_S) done(tr, 1.5);
        }
        break;
      }
    }
    if (tr.phase === 'cool' && tr.phaseT >= tr.cool) { tr.phase = null; tr.busy = false; }
  }

  function inJet(tr, feet) {
    if (!feet) return false;
    const rel = [feet[0] - tr.nozzle[0], feet[2] - tr.nozzle[2]];
    const along = rel[0] * tr.dir[0] + rel[1] * tr.dir[2];
    const side = Math.abs(rel[0] * tr.dir[2] - rel[1] * tr.dir[0]);
    return along >= -PLAYER_R && along <= tr.length + PLAYER_R && side <= 0.6 + PLAYER_R
      && feet[1] + PLAYER_H >= tr.nozzle[1] - 0.7 && feet[1] <= tr.nozzle[1] + 0.7;
  }

  function stepBlade(tr, feet) {
    const roll = poseBlade(tr);
    const sign = Math.sign(roll);
    const near = feet && Math.hypot(feet[0] - tr.pos[0], feet[2] - tr.pos[2]) < 15;
    if (tr.lastSign && sign && sign !== tr.lastSign && near) play(S.SwingMediumPitch, tr.hub, 0.6);
    if (sign) tr.lastSign = sign;
    if (!feet || time - tr.lastHit < tr.period / 2) return;
    // The blade's middle, and the player's axis sampled up its height, in the blade's own frame.
    const c = add(tr.hub, [tr.dir[0] * Math.sin(roll) * BLADE_RADIUS / 2, -Math.cos(roll) * BLADE_RADIUS / 2, tr.dir[2] * Math.sin(roll) * BLADE_RADIUS / 2]);
    const ux = [tr.dir[0] * Math.cos(roll), Math.sin(roll), tr.dir[2] * Math.cos(roll)];
    const uy = [-tr.dir[0] * Math.sin(roll), Math.cos(roll), -tr.dir[2] * Math.sin(roll)];
    const uz = [tr.dir[2], 0, -tr.dir[0]];
    for (let h = 0.2; h <= PLAYER_H; h += 0.3) {
      const p = [feet[0] - c[0], feet[1] + h - c[1], feet[2] - c[2]];
      const lx = Math.abs(p[0] * ux[0] + p[1] * ux[1] + p[2] * ux[2]);
      const ly = Math.abs(p[0] * uy[0] + p[1] * uy[1] + p[2] * uy[2]);
      const lz = Math.abs(p[0] * uz[0] + p[2] * uz[2]);
      if (lx <= BLADE_RADIUS + PLAYER_R * 0.6 && ly <= BLADE_RADIUS / 2 + 0.1 && lz <= 0.12 + PLAYER_R) {
        tr.lastHit = time;
        tr.fired++;
        hurt(tr);
        return;
      }
    }
  }

  function glyphLook(tr, state) {
    const d = tr.parts.glyph, was = d._shown;
    show(d, false);
    d.gpu = meshes.glyphs[tr.spell][state];
    if (was) show(d, true);
  }

  function castGlyph(tr) {
    const g = GLYPH_SPELLS[tr.spell];
    if (g.id === 'blindness') {
      blindUntil = time + BLIND_SECONDS;
      deps.say(t('dungeonTraps.glyph.blind', 'A black flash: you are blinded!'));
      return;
    }
    if (g.id === 'teleport') {
      const moved = teleportAway(tr.pos);
      deps.say(moved ? t('dungeonTraps.glyph.teleported', 'The glyph flares and the world lurches around you!') : t('dungeonTraps.glyph.fizzles', 'The glyph flares, then fizzles.'));
      return;
    }
    if (!deps.cast(g.names) && tr.spell < 3) hurt(tr);   // no such spell in this game: plain damage
  }

  /** Somewhere the player has walked, at least 15 m away and clear of traps. */
  function teleportAway(from) {
    if (!deps.teleport || !walked.length) return false;
    for (let i = 0; i < 30; i++) {
      const p = walked[Math.floor(rolls() * walked.length)];
      if (Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) < 15) continue;
      if (traps.some((o) => Math.hypot(o.pos[0] - p[0], o.pos[2] - p[2]) < 3 && Math.abs(o.pos[1] - p[1]) < 2)) continue;
      deps.teleport([p[0], p[1] + 0.05, p[2]]);
      return true;
    }
    return false;
  }

  /** Hostile monsters within earshot that cannot see their target go to look at the plate. */
  function alert(at) {
    for (const f of deps.foes?.() ?? []) {
      const ai = f?.ai;
      if (!ai || f.dead || !(f.entity?.health > 0) || !ai.isHostile || !ai.feet) continue;
      if (Math.hypot(ai.feet[0] - at[0], ai.feet[1] - at[1], ai.feet[2] - at[2]) > ALARM_RADIUS) continue;
      if (ai.target && ai.inSight) continue;
      try { ai.makeHostileToPlayer?.(200, at); } catch { }
    }
  }

  // ── Arrows and rocks ───────────────────────────────────────────────────────────────────────────────────────────
  function shoot(tr) {
    const scale = tr.kind === 'dart' ? 0.45 : 1;
    const s = { trap: tr, pos: [...tr.launch], dir: tr.dir, travelled: 0, stuck: -1, scale,
      shaft: part(meshes.arrow), head: part(meshes.arrowHead) };
    poseShot(s);
    shots.push(s);
  }
  function poseShot(s) {
    const y = yawOf(s.dir);
    trapMatrix(s.shaft.object.matrix, s.pos, y, { scale: s.scale });
    trapMatrix(s.head.object.matrix, s.pos, y, { scale: s.scale });
  }
  function endShot(s) { show(s.shaft, false); show(s.head, false); shots.splice(shots.indexOf(s), 1); }
  function stepShots(dt, feet) {
    for (const s of [...shots]) {
      if (s.stuck >= 0) { s.stuck += dt; if (s.stuck > 4) endShot(s); continue; }
      const len = ARROW_SPEED * dt;
      // The player first: the shaft's path within the capsule's reach, at its height.
      if (feet) {
        const rel = [feet[0] - s.pos[0], feet[2] - s.pos[2]];
        const along = rel[0] * s.dir[0] + rel[1] * s.dir[2];
        const side = Math.abs(rel[0] * s.dir[2] - rel[1] * s.dir[0]);
        if (along >= 0 && along <= len && side <= PLAYER_R + 0.08 && s.pos[1] >= feet[1] && s.pos[1] <= feet[1] + PLAYER_H) {
          hurt(s.trap);
          if (s.trap.kind === 'dart') deps.poison(s.trap.venom);
          play(S.ArrowHit, s.pos, 1);
          endShot(s);
          continue;
        }
      }
      const wall = col()?.raycast?.(s.pos, s.dir, len);
      if (Number.isFinite(wall) && wall < len) {
        s.pos = add(s.pos, s.dir, wall + 0.05);
        s.stuck = 0;
        play(S.ArrowHit, s.pos, 0.5);
        poseShot(s);
        continue;
      }
      s.pos = add(s.pos, s.dir, len);
      s.travelled += len;
      poseShot(s);
      if (s.travelled > ARROW_RANGE) endShot(s);
    }
  }

  function dropRocks(tr) {
    const r = trapRng((tr.id * 7919 + tr.fired) >>> 0);
    const top = [tr.pos[0], tr.ceilingY - 0.45, tr.pos[2]];
    for (let i = 0; i < 12; i++) {
      const size = 0.15 + 0.25 * r();
      const p = add(top, [(r() * 2 - 1) * ROCK_AREA, -r() * 0.2, (r() * 2 - 1) * ROCK_AREA]);
      rocks.push({ p, v: [(r() - 0.5) * 1.5, -1, (r() - 0.5) * 1.5], size, floor: tr.pos[1] + size * 0.3, spin: [r(), r(), r()], ang: 0, rest: -1,
        d: part(meshes.rocks[Math.floor(r() * meshes.rocks.length)]) });
    }
  }
  function stepRocks(dt) {
    for (let i = rocks.length - 1; i >= 0; i--) {
      const k = rocks[i];
      if (k.rest >= 0) {
        k.rest += dt;
        if (k.rest > 6) { show(k.d, false); rocks.splice(i, 1); continue; }
        const shrink = k.rest > 5 ? Math.max(0.01, 1 - (k.rest - 5)) : 1;
        trapMatrix(k.d.object.matrix, k.p, k.ang, { pitch: k.ang * 0.7, scale: k.size * shrink });
        continue;
      }
      k.v[1] -= 9.81 * dt;
      k.p = add(k.p, k.v, dt);
      k.ang += dt * 6;
      if (k.p[1] <= k.floor) { k.p[1] = k.floor; k.rest = 0; }
      trapMatrix(k.d.object.matrix, k.p, k.ang, { pitch: k.ang * 0.7, scale: k.size });
    }
  }

  // ── Noticing ───────────────────────────────────────────────────────────────────────────────────────────────────
  function detect(feet, eye, sneaking) {
    const st = deps.settings();
    if (!st.hidden || !feet) return;
    for (const tr of traps) {
      if (tr.detected) continue;
      const dist = Math.hypot(feet[0] - tr.pos[0], feet[1] - tr.pos[1], feet[2] - tr.pos[2]);
      if (dist > DETECT_RANGE) { tr.rolledNear = false; continue; }
      if (tr.rolledNear) continue;
      const from = eye ?? add(feet, [0, 1.6, 0]);
      const to = add(tr.pos, [0, 0.2, 0]);
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d);
      if (l > 0.01) { const w = col()?.raycast?.(from, [d[0] / l, d[1] / l, d[2] / l], l, STATIC); if (Number.isFinite(w) && w < l - 0.15) continue; }
      tr.rolledNear = true;
      const chance = detectChance(deps.skill(SKILLS.Stealth), deps.luck(), !!sneaking);
      if (rollRange(rolls, 1, 100) > chance) continue;
      reveal(tr);
      deps.tally(SKILLS.Stealth);
      deps.say(t('dungeonTraps.noticed', 'You notice a {trigger}.', { trigger: words(tr).trigger }));
    }
  }

  function recordWalked(feet) {
    if (!feet) return;
    if (walked.length && walked.some((w) => Math.hypot(w[0] - feet[0], w[1] - feet[1], w[2] - feet[2]) < WALKED_SPACING)) return;
    walked.push([feet[0], feet[1], feet[2]]);
  }

  function blindOverlay() {
    const a = Math.max(0, Math.min(1, blindUntil - time)) * 0.95;
    if (!a && !blindEl) return;
    const doc = globalThis.document;
    if (!doc) return;
    if (!blindEl) {
      blindEl = doc.createElement('div');
      blindEl.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;z-index:40;opacity:0;transition:none';
      doc.body.appendChild(blindEl);
    }
    blindEl.style.opacity = String(time < blindUntil ? (blindUntil - time > 1 ? 0.95 : a) : 0);
  }

  deps.hold?.(() => time < heldUntil);

  // ── The host's doors ───────────────────────────────────────────────────────────────────────────────────────────
  function tick(dt, { feet = null, eye = null, sneaking = false } = {}) {
    time += dt;
    lastFeet = feet;
    if (!laid) { if (!feet || !col()) return; layout(feet); }
    if (!traps.length && !shots.length && !rocks.length) { blindOverlay(); return; }
    recordWalked(feet);
    for (const tr of traps) {
      if (tr.kind !== 'blade' && !tr.disarmed) {
        const on = onPlate(tr, feet);
        // Whoever already stands on a trap when it appears must step off it first.
        if (on && !tr.occupied && !tr.busy && tr.polled) fire(tr);
        tr.occupied = on;
        tr.polled = true;
      }
      step(tr, dt, feet);
    }
    stepShots(dt, feet);
    stepRocks(dt);
    if (time >= nextDetect) { nextDetect = time + 0.5; detect(feet, eye, sneaking); }
    blindOverlay();
  }

  const keyOf = (tr) => `trap:${tr.id}`;
  const byKey = (key) => {
    const m = /^trap:(\d+)$/.exec(String(key ?? ''));
    return m ? traps[Number(m[1])] ?? null : null;
  };

  function targets() {
    const out = [];
    for (const tr of traps) {
      if (!tr.detected || tr.disarmed || tr.kind === 'blade') continue;
      const h = tr.size / 2;
      out.push({ key: keyOf(tr), aabb: { min: [tr.pos[0] - h, tr.pos[1], tr.pos[2] - h], max: [tr.pos[0] + h, tr.pos[1] + 0.2, tr.pos[2] + h] }, distance: RAY_DISTANCE, reach: TRAP_REACH });
    }
    return out;
  }

  function hoverName(key) {
    const tr = byKey(key);
    return tr && tr.detected ? { title: capital(words(tr).trigger) } : null;
  }

  /** Grab presses the trigger, Steal tries to disarm it, Info and Talk describe it. */
  function activate(key, mode) {
    const tr = byKey(key);
    if (!tr || !tr.detected) return false;
    const w = words(tr);
    if (mode === 'info' || mode === 'dialogue') {
      deps.say(tr.disarmed && tr.kind === 'bear' ? t('dungeonTraps.bear.shut', 'A bear trap, its jaws shut.') : w.info);
      return true;
    }
    if (tr.disarmed || tr.busy) return false;
    if (mode === 'grab') {
      deps.say(t('dungeonTraps.press', 'You press the {trigger}.', { trigger: w.trigger }));
      fire(tr);
      return true;
    }
    if (mode === 'steal') {
      const skill = tr.kind === 'glyph' ? SKILLS.Mysticism : SKILLS.Lockpicking;
      deps.tally(skill);
      const r = disarmResult(deps.skill(skill), rollRange(rolls, 1, 100));
      if (r === 'disarmed') {
        tr.disarmed = true;
        if (tr.kind === 'glyph') glyphLook(tr, 2);
        if (tr.kind === 'bear') { tr.shut = 1; poseJaws(tr); }
        deps.say(t('dungeonTraps.disarmed', 'You disarm the {trigger}.', { trigger: w.trigger }));
      } else if (r === 'triggered') {
        deps.say(t('dungeonTraps.fumbled', 'You fumble and set off the {trigger}!', { trigger: w.trigger }));
        fire(tr);
      } else {
        deps.say(t('dungeonTraps.failed', 'You cannot disarm the {trigger}.', { trigger: w.trigger }));
      }
      return true;
    }
    return false;
  }

  function clear() {
    for (const tr of traps) for (const d of Object.values(tr.parts)) show(d, false);
    for (const s of [...shots]) endShot(s);
    for (const k of rocks) show(k.d, false);
    traps.length = 0;
    rocks.length = 0;
    walked.length = 0;
    heldUntil = 0;
    blindUntil = 0;
  }

  /** Forgets this visit's traps: the next frame lays them again, as entering anew does (a load in the same dungeon). */
  function reset() { clear(); laid = false; blindOverlay(); }

  function dispose() {
    clear();
    deps.hold?.(null);
    if (blindEl) { blindEl.remove(); blindEl = null; }
    for (const g of meshes ? Object.values(meshes).flat(2) : []) { try { renderer.destroyMesh?.(g); } catch { } }
    meshes = null;
  }

  /** A floating-origin recenter moves every trap with the level. */
  function offsetAll(o) {
    const mv = (p) => { p[0] += o[0]; p[1] += o[1]; p[2] += o[2]; };
    const mvM = (d) => { d.object.matrix[12] += o[0]; d.object.matrix[13] += o[1]; d.object.matrix[14] += o[2]; };
    for (const tr of traps) {
      for (const p of [tr.pos, tr.pivot, tr.wall, tr.launch, tr.nozzle, tr.hub]) if (p) mv(p);
      if (tr.ceilingY != null) tr.ceilingY += o[1];
      for (const d of Object.values(tr.parts)) mvM(d);
    }
    for (const s of shots) { mv(s.pos); mvM(s.shaft); mvM(s.head); }
    for (const k of rocks) { mv(k.p); k.floor += o[1]; mvM(k.d); }
    for (const w of walked) mv(w);
  }

  return {
    tick, targets, hoverName, activate, reset, dispose, offsetAll,
    get traps() { return traps; },
    get report() { return report; },
    /** Probe seam: set a trap off as if stepped on. */
    fireAt(i) { const tr = traps[i]; if (tr) fire(tr); return !!tr; },
    nearest(feet) {
      let best = null, bd = Infinity;
      for (const tr of traps) { const d = Math.hypot(tr.pos[0] - feet[0], tr.pos[1] - feet[1], tr.pos[2] - feet[2]); if (d < bd) { bd = d; best = tr; } }
      return best ? { kind: best.kind, distance: bd, pos: best.pos, detected: best.detected, disarmed: best.disarmed } : null;
    },
  };
}

