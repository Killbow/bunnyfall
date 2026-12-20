// @ts-check
// BUNNYFALL (2026-12-03, cavern boss): VASKARRA IN THE WORLD (docs/archive/superpowers/specs/2026-12-03-cavern-boss-design.md).
// The relay runs her (src/net/mine/mineWidowLaw.js); this draws and hears her on one page. Each state carries the
// relay's clock (`boss.now`), so the page keeps an offset and poses her at relay time: everyone in the den sees the
// same charge. Her charge hurts the local player once when it catches them; her spit lands where it was aimed at its
// phase end, wherever the player has gone since. Weapons glance off her; her parts are pointed at only while she is
// stuck (src/systems/mine/widowMining.js mines them). `brood:n` stands n spiderlings about her (the room's authority stands them, as
// a wave's foes).
import { widowDen, widowPose, widowCoreOpen, widowChargeEnd, WIDOW, WIDOW_PARTS } from '../../net/mine/mineWidowLaw.js';
import { setLiveBlow, IRON_COLOR } from '../../ai/foeBlows.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { WIDOW_RECORDS, WIDOW_BODY, widowBodyModel, widowLegModel, widowPartModel, widowLegPose, widowPartAt, widowSegMatrix, widowPictures, widowPartGlows } from '../../world/mine/widowModel.js';
import { widowDollTexture } from '../../world/mine/widowDoll.js';
import { MINE_ART_ARCHIVE } from '../../world/mine/mineArt.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { trs, transformPoint as tp } from '../../world/mat4.js';
import { t } from '../../ui/textManager.js';
import { localAllies, hurtAllyShare } from '../../combat/bossAllyHarm.js';

// her blows as shares of the player's health (the world turns a share into damage, as Sifrit's): a charge takes near half,
// so two in a row put a careless player down whatever their level
export const WIDOW_HURT = Object.freeze({ charge: 0.45, spit: 0.15 });
export const WIDOW_HOST = Object.freeze({
  // her charge catches a player this close to her middle
  catchM: WIDOW.bodyR + 0.6,
  // her spit splashes this far about where it lands
  splashM: 1.5,
  // a weapon reaches her body from this far (from the eye to her shell)
  glanceReachM: 3.2,
  // a pick points at a part from this far, and a part is this big to point at
  partReachM: 4, partR: 0.5,
  // her theme plays within this far of her den's edge
  themeNearM: 10,
  // the den's height above its floor, for standing in it
  denUpM: 8,
  // her shell, for weapons: a sphere about her middle
  shell: Object.freeze({ c: Object.freeze([0, 1.35, -0.25]), r: 1.7 }),
  glanceEveryMs: 1500,
  // spiderlings stand this far about her
  brood: Object.freeze([2.5, 6]),
});
export const WIDOW_LINES = Object.freeze({
  wake: () => t('mine.widow.wake', 'Something vast unfolds in the dark. "Who digs in MY den?"'),
  stuck: () => t('mine.widow.stuck', '"My legs! Not the rock again!"'),
  part: () => t('mine.widow.part', 'A piece of her crust cracks away. She shrieks.'),
  dead: () => t('mine.widow.dead', 'Vaskarra rolls over, legs curled to the roof, and is still.'),
  glance: () => t('mine.widow.glance', 'Your blade skids off her shell. Only a pick will bite.'),
});

/**
 * FOES-07: her blow as the ground telegraph the foes' blows use (iron: it cannot be interrupted, so the Danger colors
 * palette paints it as iron). The wind-up and the charge: a lane from where she stands along her charge, as wide as she
 * catches, to the wall (`widowChargeEnd`; toward the aim itself when the relay will turn a charge out of a doorway).
 * The spit: a circle of its splash at its aim. Null in any other phase. Times are the tactics clock's seconds.
 * @param {any} b the boss state @param {any} den @param {number} y the den floor @param {number} rNow relay ms @param {number} tNow tactics s
 */
export function widowBlowOf(b, den, y, rNow, tNow) {
  if (!b || !den || !(b.ph === 'windup' || b.ph === 'charge' || b.ph === 'spit')) return null;
  const start = tNow - (rNow - b.a) / 1000, land = tNow + (b.u - rNow) / 1000;
  const base = { start, land, mult: 1, color: IRON_COLOR, guard: 'iron', widow: b.ph };
  if (b.ph === 'spit') return { ...base, kind: 'slam', origin: [b.tx, y, b.tz], yaw: 0, dim: { r: WIDOW_HOST.splashM, ahead: 0 } };
  const from = b.ph === 'charge' ? [b.fx, b.fz] : [b.x, b.z];
  const end = b.ph === 'charge' ? [b.tx, b.tz] : (widowChargeEnd(den, from, [b.tx, b.tz], WIDOW.bodyR) ?? [b.tx, b.tz]);
  const dx = end[0] - from[0], dz = end[1] - from[1];
  return { ...base, kind: 'lunge', origin: [from[0], y, from[1]], yaw: Math.atan2(dx, dz), dim: { len: Math.hypot(dx, dz) + WIDOW_HOST.catchM, halfW: WIDOW_HOST.catchM } };
}

const RAD2DEG = 180 / Math.PI;
const tp3 = (/** @type {ArrayLike<number>} */ m, /** @type {number[]} */ v) => tp(m, v[0], v[1], v[2]);

/** How far along the ray (`eye`, unit `dir`) it meets the sphere `c`, `r`, or null. */
function raySphere(/** @type {number[]} */ eye, /** @type {number[]} */ dir, /** @type {number[]} */ c, /** @type {number} */ r) {
  const ox = eye[0] - c[0], oy = eye[1] - c[1], oz = eye[2] - c[2];
  const b = ox * dir[0] + oy * dir[1] + oz * dir[2], q = ox * ox + oy * oy + oz * oz - r * r;
  if (q <= 0) return 0;
  const disc = b * b - q;
  if (disc < 0 || b > 0) return null;
  return -b - Math.sqrt(disc);
}
const unit = (/** @type {number[]} */ d) => { const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; };

/**
 * @param {{ renderer: any, ctx: any, layout: any, say: (s: string) => void, hurt: (share: number, dir: number[], kind: 'charge'|'spit') => void,
 *   audio: { start: () => void, stop: () => void, playing: () => boolean }, clock?: () => number, bar?: { set: (boss: any, show: boolean) => void, dispose: () => void } | null,
 *   deps?: any, dollTexture?: typeof widowDollTexture, sound?: ((kind: 'windup'|'charge'|'spit'|'splat') => void) | null }} o
 */
export function createWidowHost({ renderer, ctx, layout, say, hurt, audio, clock = () => Date.now(), bar = null, deps = null, dollTexture = widowDollTexture, sound = null }) {
  const den = widowDen(layout), floorY = den ? den.c[1] : 0;
  /** @type {any} */ let boss = null;
  let offset = 0, chargeHit = -1, glancedAt = -Infinity, themeOn = false, gone = false;
  // the charge each of this page's allies was last caught by (companions and summons take her blows as the player does)
  /** @type {WeakMap<object, number>} */ const allyCaught = new WeakMap();
  /** @type {{ key: number, x: number, z: number, at: number } | null} */ let spit = null;
  /** @type {{ x: number, z: number, yaw: number, ph: string, t: number } | null} */ let pose = null;
  /** @type {any} */ let meshes = null, doll = null;
  /** @type {any[]} */ const draws = [];
  // FOES-07: her live blow's key in the telegraph pass, the phase it was made for, and the phase last heard
  const markKey = {};
  let markFor = '', heardPh = '';

  const relayNow = (/** @type {number} */ local) => local + offset;
  const poseAt = (/** @type {number} */ local) => (boss ? widowPose(boss, relayNow(local)) : null);
  // her local space (origin on the floor at her middle, facing +z) to the world
  const toWorld = (/** @type {any} */ p, /** @type {number[]} */ v) => tp3(trs(p.x, floorY, p.z, 0, p.yaw * RAD2DEG, 0), v);

  function build() {
    if (meshes || !renderer?.createMesh) return;
    try {
      const pics = widowPictures(), glows = widowPartGlows();
      for (const [rec, pic] of Object.entries(pics)) renderer.uploadTexture?.(MINE_ART_ARCHIVE, Number(rec), pic);
      for (const [rec, pic] of Object.entries(glows)) renderer.uploadEmissionTexture?.(MINE_ART_ARCHIVE, Number(rec), pic);
      meshes = { body: renderer.createMesh(widowBodyModel()), leg: renderer.createMesh(widowLegModel()), parts: WIDOW_PARTS.map((p) => renderer.createMesh(widowPartModel(p.id))) };
      const mk = (/** @type {any} */ gpu) => ({ gpu, object: { matrix: trs(0, 0, 0, 0, 0, 0) }, hidden: true, noShadow: false, texRemap: null });
      draws.push(mk(meshes.body), ...Array.from({ length: 16 }, () => mk(meshes.leg)), ...meshes.parts.map(mk));
      ctx?.dynamicDraws?.push(...draws);
      if (deps && renderer.createBillboardBatch) void dollTexture(deps, renderer).then((d) => {
        if (!d || gone) return;
        const batch = renderer.createBillboardBatch(d.archive, d.rec, { w: d.w, h: d.h }, [[0, 0, 0]]);
        batch.origin = [0, 0, 0];
        doll = { batch, d };
      }, (e) => console.warn('[widow] her top would not draw', e?.message ?? e));
    } catch (e) { console.warn('[widow] her body would not build', /** @type {any} */ (e)?.message ?? e); meshes = null; }
  }

  function draw(/** @type {any} */ p) {
    if (!meshes) return;
    if (!p) { for (const d of draws) d.hidden = true; return; }
    const dead = p.ph === 'dead';
    // dead, she lies on her back
    const body = dead ? trs(p.x, floorY + 2.6, p.z, 180, p.yaw * RAD2DEG, 0) : trs(p.x, floorY, p.z, 0, p.yaw * RAD2DEG, 0);
    draws[0].object.matrix = body; draws[0].hidden = false;
    for (let i = 0; i < 8; i++) {
      const L = widowLegPose(p.ph, p.t, i, WIDOW.speed);
      const [hip, knee, foot] = [L.hip, L.knee, L.foot].map((v) => tp3(body, v));
      draws[1 + 2 * i].object.matrix = widowSegMatrix(hip, knee); draws[1 + 2 * i].hidden = false;
      draws[2 + 2 * i].object.matrix = widowSegMatrix(knee, foot); draws[2 + 2 * i].hidden = false;
    }
    const open = widowCoreOpen(boss);
    for (const part of WIDOW_PARTS) {
      const d = draws[17 + part.id], at = tp3(body, widowPartAt(part.id, p.ph, p.t));
      d.hidden = dead || !(boss.hp[part.id] > 0);
      d.object.matrix = trs(at[0], at[1], at[2], 0, p.yaw * RAD2DEG, 0, ...(part.kind === 'core' && !open ? [0.6, 0.6, 0.6] : [1, 1, 1]));
    }
    if (doll) {
      const w = tp3(body, [...WIDOW_BODY.waist]);
      doll.batch.origin[0] = w[0]; doll.batch.origin[1] = dead ? floorY + 0.2 : w[1]; doll.batch.origin[2] = w[2];
    }
  }

  const near = (/** @type {number[]} */ feet) => !!den && Math.hypot(feet[0] - den.c[0], feet[2] - den.c[2]) <= den.r + WIDOW_HOST.themeNearM && Math.abs(feet[1] - floorY) <= WIDOW_HOST.denUpM + WIDOW_HOST.themeNearM;
  const awake = () => !!boss && boss.ph !== 'sleep' && boss.ph !== 'dead';

  const host = {
    /** Each mine state's boss (or null). */
    state(/** @type {any} */ b) {
      boss = b ?? null;
      if (!boss) return;
      if (Number.isFinite(boss.now)) offset = boss.now - clock();
      if (boss.ph === 'spit' && spit?.key !== boss.a) spit = { key: boss.a, x: boss.tx, z: boss.tz, at: boss.u };
    },
    /** @param {number[]} feet the local player's feet @param {number} [nowMs] this page's clock */
    frame(feet, nowMs = clock()) {
      if (gone) return;
      if (boss) build();
      pose = poseAt(nowMs);
      draw(pose);
      const rNow = relayNow(nowMs), inside = host.inDen(feet);
      if (pose && pose.ph === 'charge' && chargeHit !== boss.a && inside) {
        const dx = feet[0] - pose.x, dz = feet[2] - pose.z;
        if (Math.hypot(dx, dz) <= WIDOW_HOST.catchM) {
          chargeHit = boss.a;
          const s = Math.sin(pose.yaw), c = Math.cos(pose.yaw);
          hurt(WIDOW_HURT.charge, unit([s + dx * 0.3, 0.4, c + dz * 0.3]), 'charge');
        }
      }
      const allies = pose && (pose.ph === 'charge' || (spit && rNow >= spit.at)) ? localAllies(ctx?.foes).filter((f) => host.inDen(f.ai.feet)) : [];
      if (pose && pose.ph === 'charge') {
        const s = Math.sin(pose.yaw), c = Math.cos(pose.yaw);
        for (const f of allies) {
          const dx = f.ai.feet[0] - pose.x, dz = f.ai.feet[2] - pose.z;
          if (allyCaught.get(f) === boss.a || Math.hypot(dx, dz) > WIDOW_HOST.catchM) continue;
          allyCaught.set(f, boss.a);
          hurtAllyShare(f, WIDOW_HURT.charge, unit([s + dx * 0.3, 0.4, c + dz * 0.3]));
        }
      }
      if (spit && rNow >= spit.at) {
        const s = spit;
        spit = null;
        if (near(feet)) sound?.('splat');
        if (inside && Math.hypot(feet[0] - s.x, feet[2] - s.z) <= WIDOW_HOST.splashM) hurt(WIDOW_HURT.spit, [0, 1, 0], 'spit');
        for (const f of allies) if (Math.hypot(f.ai.feet[0] - s.x, f.ai.feet[2] - s.z) <= WIDOW_HOST.splashM) hurtAllyShare(f, WIDOW_HURT.spit, [0, 1, 0]);
      }
      // FOES-07: her blow on the ground before it lands, and its cue once a phase (to a player near the den)
      const phKey = boss ? `${boss.ph}:${boss.a}` : '';
      if (phKey !== markFor) {
        markFor = phKey;
        const b = widowBlowOf(boss, den, floorY, rNow, tacticsNow());
        setLiveBlow(markKey, b);
        if (b && phKey !== heardPh && near(feet)) { heardPh = phKey; sound?.(/** @type {any} */ (boss.ph)); }
      }
      const want = awake() && near(feet);
      if (want && !themeOn) { themeOn = true; audio.start(); } else if (!want && themeOn) { themeOn = false; audio.stop(); }
      bar?.set(boss, inside);
    },
    /** Her events, from each fanned state. */
    heard(/** @type {string[]} */ events) {
      for (const e of events ?? []) {
        if (e === 'w:wake') say(WIDOW_LINES.wake());
        else if (e === 'w:stuck') say(WIDOW_LINES.stuck());
        else if (e === 'w:dead') say(WIDOW_LINES.dead());
        else if (/^part:[0-4]$/.test(e)) say(WIDOW_LINES.part());
        else {
          const m = /^brood:(\d)$/.exec(e);
          const p = m && (pose ?? poseAt(clock()));
          if (!m || !p) continue;
          for (let i = 0; i < Math.min(WIDOW.broodMost, Number(m[1])); i++) {
            try { void Promise.resolve(ctx?.spawnFoeNear?.(MOBILE_TYPES.Spider, [p.x, floorY, p.z], WIDOW_HOST.brood[0], WIDOW_HOST.brood[1])).catch(() => null); }
            catch (err) { console.warn('[widow] a spiderling', /** @type {any} */ (err)?.message ?? err); }
          }
        }
      }
    },
    /** A weapon swing's ray: true (and her line, now and then) when it meets her shell within reach. */
    glance(/** @type {number[]} */ eye, /** @type {number[]} */ dir) {
      const p = pose ?? poseAt(clock());
      if (!p || boss.ph === 'dead') return false;
      const c = toWorld(p, [...WIDOW_HOST.shell.c]), s = raySphere(eye, unit(dir), c, WIDOW_HOST.shell.r);
      if (s == null || s > WIDOW_HOST.glanceReachM) return false;
      const now = clock();
      if (now - glancedAt >= WIDOW_HOST.glanceEveryMs) { glancedAt = now; say(WIDOW_LINES.glance()); }
      return true;
    },
    /** The whole part a pick's ray points at while she is stuck, else null. */
    part(/** @type {number[]} */ eye, /** @type {number[]} */ dir) {
      const u = unit(dir);
      let best = null, bestS = Infinity;
      for (const q of host.parts()) {
        const s = raySphere(eye, u, q.at, WIDOW_HOST.partR);
        if (s != null && s <= WIDOW_HOST.partReachM && s < bestS) { best = q.id; bestS = s; }
      }
      return best;
    },
    /** Her parts a pick can bite now (whole, she stuck, the core once open), where they stand in the world. */
    parts() {
      const p = boss ? widowPose(boss, relayNow(clock())) : null;
      if (!p || p.ph !== 'stuck') return [];
      const open = widowCoreOpen(boss);
      return WIDOW_PARTS.filter((part) => boss.hp[part.id] > 0 && (part.kind !== 'core' || open)).map((part) => ({ id: part.id, at: toWorld(p, widowPartAt(part.id, p.ph, p.t)) }));
    },
    /** Whether `feet` stand in her den. */
    inDen(/** @type {number[]} */ feet) {
      return !!den && Math.hypot(feet[0] - den.c[0], feet[2] - den.c[2]) < den.r && feet[1] > floorY - 1.5 && feet[1] < floorY + WIDOW_HOST.denUpM;
    },
    /** Her top's billboard, for the dungeon's billboard pass (none while she lies dead). */
    batches: () => (doll && pose && pose.ph !== 'dead' ? [doll.batch] : []),
    /** Her pose now (relay time), or null. */
    pose: () => (boss ? widowPose(boss, relayNow(clock())) : null),
    dispose() {
      if (gone) return;
      gone = true;
      if (themeOn) { themeOn = false; audio.stop(); }
      setLiveBlow(markKey, null);
      for (const d of draws) { const k = ctx?.dynamicDraws?.indexOf(d) ?? -1; if (k >= 0) ctx.dynamicDraws.splice(k, 1); }
      if (doll) { renderer?.destroyBillboardBatch?.(doll.batch); renderer?.releaseTexture?.(doll.d.archive, doll.d.rec); doll = null; }
      bar?.dispose();
    },
  };
  return host;
}
