// @ts-check
// The kit's runtime for what lands beyond the one target: a blow's bullet pattern (bestiary/patterns.js), fired at
// its landing on the owner and on every puppet from the same seed, and a move that strikes every target (a cleave)
// landing on the local player when it was aimed at someone else (or a blow whose dims say `every`, as the Long
// Shadow's lane, systems/breach/shadowLaw.js). Each machine judges only its own player.
// Hosts reach it through the Cromwark runtime's lifecycle (world/wild/cromwarkCombat.js) or `createKitShots`.
// Card: tools/codex/cards/bestiary-moves-and-combos.md.
import { patternShots, shotPosition, shotHits, patternDuration, PATTERN_ORB_RADIUS } from './patterns.js';
import { strikesEvery } from './moves.js';
import { inBlow } from '../ai/blowShapes.js';
import { LOCAL_TARGET } from '../ai/tactics.js';
import { kitDrawBatches } from './kitDraws.js';

/** A bystander's share of their health a cleave takes, times the move's mult (the target's blow is the enemy's own). */
export const KIT_BYSTANDER_SHARE = 0.06;
export const KIT_SHOT_ARCHIVE = 9947;   // the Cromwark orb
const HIT_GAP_S = 0.4;
const MAX_LIVE = 6;

/**
 * @param {{ collider: any, hurt: (share: number, f: any) => boolean|void, renderer?: any, getTexture?: (a: number) => Promise<any>,
 *   uploadRecordFrame?: (a: number, r: number, f: number) => void }} door
 */
export function createKitShots({ collider, hurt, renderer = null, getTexture = null, uploadRecordFrame = null }) {
  const live = new Set();
  let now = 0, orbs = [], batches = [], orbReady = false, orbPending = false;
  const warm = () => {
    if (orbReady || orbPending || !getTexture) return;
    orbPending = true;
    getTexture(KIT_SHOT_ARCHIVE).then((tex) => {
      orbPending = false;
      if (!(tex?.getSize?.(0)?.width > 1)) return;
      uploadRecordFrame?.(KIT_SHOT_ARCHIVE, 0, 0);
      orbReady = !!renderer?.textures?.has?.(`${KIT_SHOT_ARCHIVE}_0#0`);
    }).catch(() => { orbPending = false; });
  };
  const clear = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz);
    const hit = d > .01 && collider?.raycast ? collider.raycast(a, [dx / d, dy / d, dz / d], d) : Infinity;
    return !Number.isFinite(hit) || hit >= d - .05;
  };

  function begin(dt, foes) {
    now += dt > 0 && dt < 1 ? dt : 0;
    orbs = [];
    for (const s of live) if (s.f.dead || !foes.includes(s.f) || now - s.at > s.duration) live.delete(s);
  }

  /** One foe's frame: a fresh landing fires its pattern, and a cleave aimed elsewhere is judged on my feet.
   *  @param {any} f @param {number[]} feet @param {number} [height] @param {boolean} [alive] */
  function frame(f, feet, height = 1.8, alive = true) {
    const t = f?.ai?._tac, l = t?.landed, b = l?.blow;
    if (t?.blow?.pattern) warm();   // the orb loads during the wind-up, so the pattern's first shots are drawn
    if (b && f._kitLanded !== b && !f.dead) {
      f._kitLanded = b;
      const mine = t.puppet ? !!l.mine : b.key === LOCAL_TARGET;
      if (alive && feet && !mine && (strikesEvery(b.kind) || b.dim?.every === true) && inBlow(b, feet[0], feet[2])) hurt(KIT_BYSTANDER_SHARE * (b.mult ?? 1), f);
      if (b.pattern && live.size < MAX_LIVE) {
        const shots = patternShots(b.pattern, { origin: b.origin, yaw: b.yaw, seed: b.seed, colour: b.color ?? undefined });
        for (const shot of shots) {
          const free = collider?.raycast?.(shotPosition(shot, shot.start), [Math.sin(shot.yaw), 0, Math.cos(shot.yaw)], shot.speed * shot.life);
          if (Number.isFinite(free)) shot.life = Math.max(0, (free - shot.r) / shot.speed);
        }
        live.add({ f, at: now, shots, duration: patternDuration(shots), previous: 0, hit: new Set(), nextHit: 0 });
      }
    }
    for (const s of live) {
      if (s.f !== f) continue;
      const age = now - s.at;
      warm();
      for (let i = 0; i < s.shots.length; i++) {
        const shot = s.shots[i];
        if (age < shot.start || age > shot.start + shot.life || s.hit.has(i)) continue;
        const pos = shotPosition(shot, age);
        // An orb that cannot be drawn never hurts: no invisible projectiles.
        if (!orbReady) continue;
        orbs.push(pos);
        if (alive && feet && now >= s.nextHit && shotHits(shot, Math.max(s.previous, shot.start), age, feet, height)
          && clear([pos[0], pos[1], pos[2]], [feet[0], feet[1] + .8, feet[2]])) {
          s.hit.add(i); s.nextHit = now + HIT_GAP_S;
          hurt(shot.damage, f);
        }
      }
      s.previous = age;
    }
  }

  function drawBatches() {
    const extra = kitDrawBatches();   // a hidden boss's arena edge (bestiary/bossHost.js)
    if (!renderer || !orbs.length || !orbReady) return extra;
    uploadRecordFrame?.(KIT_SHOT_ARCHIVE, 0, 0);
    while (batches.length < orbs.length) {
      const b = renderer.createBillboardBatch(KIT_SHOT_ARCHIVE, '0#0', { w: 2 * PATTERN_ORB_RADIUS, h: 2 * PATTERN_ORB_RADIUS }, [[0, 0, 0]]);
      b.noShadow = true; batches.push(b);
    }
    for (let i = 0; i < orbs.length; i++) batches[i].origin = [orbs[i][0], orbs[i][1] - PATTERN_ORB_RADIUS, orbs[i][2]];
    return [...batches.slice(0, orbs.length), ...extra];
  }
  function offset(delta) {
    for (const s of live) for (const shot of s.shots) for (let i = 0; i < 3; i++) shot.origin[i] += delta[i];
  }
  function destroy() {
    live.clear(); orbs = [];
    for (const b of batches) renderer?.destroyBatch?.(b);
    batches = [];
  }
  return { begin, frame, batches: drawBatches, offset, destroy, live: () => live.size };
}
