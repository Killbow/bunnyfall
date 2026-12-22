// @ts-check
// BUNNYFALL: the Long Shadow's fight in a Breach run (rules: shadowLaw.js). On the client that runs the boss the
// director marks players and throws each strike as the boss's own lunge: it moves the boss to the far end of the
// marked shadow, winds the lane up through the brain's state (ai/tactics.js reads it as any wind-up) and, once it
// lands, runs the boss down the lane. Peers get the move and the lunge through the foe stream; every client then
// plays the same look from the lunge it sees (the sink, the rise, the lines) and judges its own player. No state is
// kept outside the boss, so a client that takes the boss over starts from its health. Wired in systems/duty/dutyHost.js.
import { makeBlow, setLiveBlow, liveBlows, fitBlowToGround, bossifyBlow, inBlow } from '../../ai/foeBlows.js';
import { targetKey } from '../../ai/tactics.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { legendFx } from '../legend/legendFx.js';
import { t } from '../../ui/textManager.js';
import {
  SHADOW_BOSS_SLUG, SHADOW_SHADE_ID, SHADOW_SHADES_MAX, SHADOW_ROOM_M, SHADOW_SECOND_S, SHADOW_DASH_S, SHADOW_COLOR,
  shadowPhase, shadowWindup, shadowOf, shadowLane, shadowFightStart, shadowPlan,
} from './shadowLaw.js';

export const SHADOW_TEXT = Object.freeze({
  light: () => t('breach.shadow.light', 'A cold light hangs over this room, and your shadow stretches away from it. The nearer the light you stand, the shorter it is.'),
  marked: () => t('breach.shadow.marked', 'Your shadow is moving on its own. Step aside!'),
  sinks: () => t('breach.shadow.sinks', 'The Long Shadow sinks into the dark and rises in someone\'s shadow.'),
  two: () => t('breach.shadow.two', 'The Long Shadow splits: it hunts two shadows at once now, and shades climb out of the dark.'),
  dim: () => t('breach.shadow.dim', 'The cold light gutters. Every shadow in the room grows longer, and the strikes come faster.'),
});

const FREE = new Set(['wait', 'engage', 'backoff', 'recover']);   // brain states a strike may begin from
const WALL_GAP_M = 0.7, SHORTEST_M = 1.5, STOP_SHORT_M = 0.8, LIGHT_SEEN_M = 40;
const LIGHT_TINT = Object.freeze([0.7, 0.85, 1]), DIM_TINT = Object.freeze([0.36, 0.42, 0.62]);
const DARK_TINT = Object.freeze([0.42, 0.26, 0.82]);
// The cold light as a real point light, so the room reads around it: its reach and colour, full and dimmed (below 25%).
export const SHADOW_LIGHT = Object.freeze({ up: 2.2, range: 15, dimRange: 9, color: Object.freeze([0.62, 0.8, 1]), dim: Object.freeze([0.34, 0.4, 0.75]) });

/** The cold light: where the boss's layout spot stands (every client reads the same list), else where it was first seen.
 *  @param {any} ctx @param {any} f */
function lightOf(ctx, f) {
  const e = (ctx?.enemies ?? []).find((/** @type {any} */ x) => x?.dutyBoss === SHADOW_BOSS_SLUG);
  return e && Number.isFinite(e.x) ? [e.x, e.y ?? f.ai.feet[1], e.z] : [f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]];
}

/** The lunge a strike throws, set into the brain as its wind-up. Its target is whoever the boss hunts when it lands
 *  (a getter), so a change of target never breaks it; the lane's dims say `every`, so everyone in it is struck.
 *  @param {any} ai @param {any} ent @param {{ origin: number[], yaw: number, len: number }} lane @param {number} windup @param {number} now */
export function beginShadowBlow(ai, ent, lane, windup, now) {
  const s = ai?._tac;
  if (!s || s.puppet) return null;
  const b = /** @type {any} */ (makeBlow('lunge', lane.origin, lane.yaw, now, SHADOW_COLOR, 'poise', windup));
  b.ahead = lane.len;
  fitBlowToGround(b, ai.collider);
  bossifyBlow(b, ent.mobileType);
  b.chain = 0; b.trackedAt = now;
  b.n = ai._blowN = ((ai._blowN ?? 0) + 1) & 255;
  Object.defineProperty(b, 'key', { get: () => targetKey(ai), enumerable: true });
  if (s.kc) { s.kc.combo = null; s.kc.step = 0; }
  s.blow = b; s.dash = null; s.stalkFrom = null; s.state = 'windup';
  setLiveBlow(ai, b);
  ai._blowHold = true; ai._blowWind = true;
  return b;
}

/**
 * @param {{ say: (text: string) => void, peers?: () => any[] | null, rng?: () => number, clock?: () => number,
 *   wall?: () => number, fx?: typeof legendFx }} deps
 */
export function longShadowDirector(deps) {
  const rng = deps.rng ?? Math.random, clock = deps.clock ?? tacticsNow, fx = deps.fx ?? legendFx;
  const wall = deps.wall ?? (() => (globalThis.performance?.now?.() ?? Date.now()) / 1000);
  /** @type {WeakMap<any, any>} */ const fights = new WeakMap();
  /** @type {WeakMap<any, any>} */ const looks = new WeakMap();
  /** @type {Map<any, any>} */ const shown = new Map();   // the looks drawn lately, for the light channel

  /** Players the boss can mark: me, the peers (when the host passes them), and the boss's own target, near the light.
   *  @param {number[]} light @param {number[]|null} me @param {any} ai */
  function markable(light, me, ai) {
    const out = me ? [{ id: '.', feet: me }] : [];
    for (const q of deps.peers?.() ?? []) if (q && typeof q.id === 'string' && Array.isArray(q.feet) && !q.vn) out.push({ id: q.id, feet: q.feet });
    const tg = ai?.target;
    if (tg?.isPeer && typeof tg.id === 'string' && Array.isArray(tg.feet) && !out.some((p) => p.id === tg.id)) out.push({ id: tg.id, feet: tg.feet });
    return out.filter((p) => Math.hypot(p.feet[0] - light[0], p.feet[2] - light[2]) <= SHADOW_ROOM_M && Math.abs(p.feet[1] - light[1]) < 6);
  }

  /** @param {any} f @param {any} ctx @param {any} st @param {{ id?: string, feet: number[] }} mark @param {number} phase @param {number} now */
  function strike(f, ctx, st, mark, phase, now) {
    const ai = f.ai, sh = shadowOf(st.light, mark.feet, phase, ai.yaw);
    const hit = ai.collider?.raycast?.([mark.feet[0], mark.feet[1] + 0.9, mark.feet[2]], [sh.dir[0], 0, sh.dir[1]], sh.len);
    const len = Number.isFinite(hit) ? Math.max(SHORTEST_M, Math.min(sh.len, hit - WALL_GAP_M)) : sh.len;
    const lane = shadowLane(mark.feet, sh.dir, len);
    const floor = ctx.floorAt?.(lane.origin[0], mark.feet[1], lane.origin[2]);
    if (Array.isArray(floor) && Math.abs(floor[1] - mark.feet[1]) < 2) lane.origin[1] = floor[1];
    ai.feet[0] = lane.origin[0]; ai.feet[1] = lane.origin[1]; ai.feet[2] = lane.origin[2];
    ai.yaw = lane.yaw; ai.moving = false; ai._tacDir = null;
    const who = ctx.shadowTarget?.(mark.id);   // the marked player takes the strike's full blow; others caught take a bystander's share
    if (who) ai.target = who;
    const b = beginShadowBlow(ai, f.entity, lane, shadowWindup(phase), now);
    st.strike = b ? { blow: b, lane, phase, from: null, at: 0, stop: [mark.feet[0] + sh.dir[0] * STOP_SHORT_M, mark.feet[1], mark.feet[2] + sh.dir[1] * STOP_SHORT_M] } : null;
  }

  /** The strike in flight: wait for its landing, then run the boss down the lane (a shade rises at the lane's end). */
  function follow(/** @type {any} */ f, /** @type {any} */ ctx, /** @type {any} */ st, /** @type {number} */ now) {
    const k = st.strike, ai = f.ai, s = ai._tac;
    if (!k.from) {
      if (s?.landed?.blow === k.blow) {
        k.from = [ai.feet[0], ai.feet[1], ai.feet[2]]; k.at = now;
        const shades = (ctx.foes ?? []).filter((/** @type {any} */ x) => x && !x.dead && x.mobileType === SHADOW_SHADE_ID).length;
        if (k.phase >= 1 && shades < SHADOW_SHADES_MAX) void Promise.resolve(ctx.spawnLooseFoe?.(SHADOW_SHADE_ID, [k.lane.origin[0], k.lane.origin[1] + 0.5, k.lane.origin[2]])).catch(() => {});
      } else if (s?.blow !== k.blow) { st.strike = null; st.queueAt = now + SHADOW_SECOND_S; }   // broken: a knock, a stagger
      return;
    }
    const u = Math.min(1, (now - k.at) / SHADOW_DASH_S);
    for (let i = 0; i < 3; i++) ai.feet[i] = k.from[i] + (k.stop[i] - k.from[i]) * u;
    if (u >= 1) { st.strike = null; st.queueAt = now + SHADOW_SECOND_S; }
  }

  /** The boss this client runs. @param {any} f @param {any} ctx @param {number[]|null} me */
  function run(f, ctx, me) {
    const e = f.entity, ai = f.ai, s = ai?._tac;
    if (!s || s.puppet || e.dutyN == null || !(e.maxHealth > 0)) return;
    const now = clock(), phase = shadowPhase(e.health / e.maxHealth);
    let st = fights.get(f);
    if (!st) fights.set(f, st = { ...shadowFightStart(now), light: lightOf(ctx, f), strike: null, queue: [], queueAt: 0 });
    if (st.strike) { follow(f, ctx, st, now); return; }
    if (s.blow || !FREE.has(s.state) || ai.canAct === false) return;
    const players = markable(st.light, me, ai);
    if (st.queue.length) {
      if (now < st.queueAt) return;
      const id = st.queue.shift(), p = players.find((x) => x.id === id);
      if (p) strike(f, ctx, st, p, phase, now);
      return;
    }
    const marks = shadowPlan(st, { now, phase, players, rng });
    if (!marks?.length) return;
    st.queue = marks.slice(1);
    strike(f, ctx, st, /** @type {any} */ (players.find((x) => x.id === marks[0])), phase, now);
  }

  /** Every client: the cold light, the sink and rise read from the lunge it sees, and the lines.
   *  @param {any} f @param {any} ctx @param {number[]|null} me */
  function look(f, ctx, me) {
    let lk = looks.get(f);
    if (!lk) looks.set(f, lk = { light: lightOf(ctx, f), blow: null, phase: f.entity.kitPhase ?? 0, lightAt: 0, told: false, feet: [...f.ai.feet] });
    const now = wall(), phase = f.entity.kitPhase ?? 0, near = !!me && Math.hypot(me[0] - lk.light[0], me[2] - lk.light[2]) <= LIGHT_SEEN_M;
    if (near && now >= lk.lightAt) {
      lk.lightAt = now + 4;
      fx('engine-shard', [lk.light[0], lk.light[1] + 1.9, lk.light[2]], { tint: phase >= 2 ? DIM_TINT : LIGHT_TINT, scale: phase >= 2 ? 1.4 : 2.4, hold: 4.3 });
    }
    if (near && !lk.told && Math.hypot(me[0] - lk.light[0], me[2] - lk.light[2]) <= 18) { lk.told = true; deps.say(SHADOW_TEXT.light()); }
    if (phase > lk.phase) {
      if (lk.phase < 1 && phase >= 1) deps.say(SHADOW_TEXT.two());
      if (lk.phase < 2 && phase >= 2) deps.say(SHADOW_TEXT.dim());
      lk.phase = phase;
    }
    const b = liveBlows().get(f.ai);
    if (b && b !== lk.blow && b.kind === 'lunge' && b.dim?.every) {
      lk.blow = b;
      f.portalFx = { dir: 'in', at: Date.now(), delay: 0, ms: Math.max(300, (b.land - b.start) * 800), tint: DARK_TINT };
      fx('tendrils', lk.feet, { tint: DARK_TINT, scale: 0.8 });
      fx('tendrils', b.origin, { tint: DARK_TINT });
      if (me) deps.say(inBlow(b, me[0], me[2]) ? SHADOW_TEXT.marked() : SHADOW_TEXT.sinks());
    }
    lk.feet[0] = f.ai.feet[0]; lk.feet[1] = f.ai.feet[1]; lk.feet[2] = f.ai.feet[2];
    lk.seen = now;
    shown.set(f, lk);
  }

  /** The cold light of every Long Shadow drawn in the last few seconds (a slow frame must not blink it), standing and
   *  alive; it pulses slowly. */
  function lights() {
    const now = wall(), out = [];
    for (const [f, lk] of shown) {
      if (f.dead || !(f.entity?.health > 0) || now - lk.seen > 3) { shown.delete(f); continue; }
      const dim = (f.entity.kitPhase ?? 0) >= 2, pulse = 1 + Math.sin(now * 1.7) * 0.06;
      out.push({ x: lk.light[0], y: lk.light[1] + SHADOW_LIGHT.up, z: lk.light[2], range: (dim ? SHADOW_LIGHT.dimRange : SHADOW_LIGHT.range) * pulse, color: dim ? SHADOW_LIGHT.dim : SHADOW_LIGHT.color });
    }
    return out;
  }

  return {
    /** A duty boss's frame (systems/duty/dutyHost.js): anything but the Long Shadow passes.
     *  @param {any} f @param {string} slug @param {any} ctx @param {number[]|null} me @param {boolean} puppet */
    frame(f, slug, ctx, me, puppet) {
      if (slug !== SHADOW_BOSS_SLUG || !f?.ai?.feet) return;
      if (puppet) fights.delete(f);
      else run(f, ctx, me);
      look(f, ctx, me);
    },
    lights,
    /** Tests: the fight this client runs for a boss. @param {any} f */
    fight: (f) => fights.get(f) ?? null,
  };
}
