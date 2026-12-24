// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the Orrery Heart's part of the Engine Fall host (engineFallHost.js), one step
// and one draw a frame. It draws the Heart (engineBoss.js) and the shards and warnings (engineShards.js) for everyone
// near; judges the shards on this player only while enrolled; slides an enrolled player out to the circle's edge on
// the arrival slam; lets blows reach the Heart (engineBossHits.js) only while enrolled, inside and the relay takes
// them; shows the relay's health on the boss bar; and plays the fight's theme (audio/engineAudio.js) near the circle.
import { EF_CIRCLE_R } from '../../net/engineFall/engineFallLaw.js';
import { drawGateBossBar } from '../../ui/gateBossBar.js';
import { engineAudioWarm, engineThemeStart, engineThemeStop, engineThemePlaying } from '../../audio/engineAudio.js';
import { EngineHeartPass } from '../../render/engineHeartPass.js';
import {
  createEngineBoss, engineBossPhase, engineSlamAt, engineSlamPush, enginePushAt, engineThemeWanted, engineBossBarModel, EF_PUSH_MS,
} from './engineBoss.js';
import { engineShardsTick, newShardJudge, engineShardQuads } from './engineShards.js';
import { setEngineTarget, engineShardHurts, engineSpellRounds, engineShareOf } from './engineBossHits.js';
import { registerBossFight } from '../../combat/bossFight.js';

// While this player fights the Heart (enrolled, alive, the Heart standing), resting and loitering are refused.
let heartFight = false;
registerBossFight('engineHeart', () => heartFight);
import { sendEngine, EF_OUT_SLACK_M, EF_WATCH_M } from './engineFallClient.js';
import { EF_SHARD_HIT } from '../../net/engineFall/enginePatterns.js';
import { localAllies, hurtAllyShare } from '../../combat/bossAllyHarm.js';
import { engineAllyGate } from '../../net/wire.js';

export const EF_DRAW_M = 400; // the Heart and its shards are drawn within this of the circle
const THEME_RETRY_MS = 2000;

/**
 * @param {{ renderer: any, groundAt: (x: number, z: number) => number, audio: any, player: () => any, collider: () => any,
 *   hitEffects: () => any, session: () => any, hidden: () => boolean, now: () => number, allies?: () => any }} o
 */
export function createEngineHeart(o) {
  const boss = createEngineBoss({ groundAt: o.groundAt });
  const J = newShardJudge();
  // each of this page's allies (companions, summons) has its own judge: shards hurt them inside the circle as they hurt
  // an enrolled fighter, while their player fights there
  /** @type {WeakMap<object, ReturnType<typeof newShardJudge>>} */ let allyJudges = new WeakMap();
  function hurtAllies(/** @type {any} */ f, /** @type {number[]} */ heart) {
    for (const a of localAllies(o.allies?.())) {
      const x = a.ai.feet[0] - heart[0], z = a.ai.feet[2] - heart[2];
      if (Math.hypot(x, z) > EF_CIRCLE_R) continue;
      let judge = allyJudges.get(a);
      if (!judge) allyJudges.set(a, judge = newShardJudge());
      if (engineShardsTick(f.casts, f.t, { x, z, enrolled: true, alive: true }, judge).hit) hurtAllyShare(a, EF_SHARD_HIT, [0, 1, 0]);
    }
  }
  /** @type {EngineHeartPass | null} */ let pass = null;
  let passTried = false, barUp = false, themeAskedAt = -Infinity, warmed = false, key = '';
  /** @type {{ from: { x: number, z: number }, to: { x: number, z: number }, t0: number } | null} */ let push = null;
  const pushed = new Set();
  /** @type {any} */ let frame = null; // what the last step saw, for the draw
  /** @type {any} */ let live = null; // the fall blows go to, while they may
  /** @type {any} */ let allyBucket = null; // the allies' own gate (net/wire.js engineAllyGate)
  const target = {
    body: () => (live ? boss.body(live.st, o.now(), live.heart) : null),
    land: (/** @type {number} */ n) => !!live && sendEngine(o.session(), { k: 'hit', n: live.site.n, px: live.site.px, py: live.site.py, d: n }, live.site.cell),
    // the player's companions and summons: an `ah` word, only to a relay that keeps their own purse (net/wire.js)
    landAlly: (/** @type {number} */ n) => {
      if (!live || !o.session()?.engineAllyOk) return false;
      const gate = engineAllyGate(allyBucket, o.now());
      allyBucket = gate.bucket;
      return gate.pass && sendEngine(o.session(), { k: 'ah', n: live.site.n, px: live.site.px, py: live.site.py, d: n }, live.site.cell);
    },
    // the crash (its cage open after a sky) is the one window its back is everywhere (engineBossHits.js foeBody)
    open: () => !!live && engineBossPhase(live.st) === 'crash',
    share: () => engineShareOf(live?.st), collider: o.collider, audio: () => o.audio, hitEffects: o.hitEffects,
  };

  function ensurePass() {
    if (pass || passTried || !o.renderer?.gl) return;
    passTried = true;
    try { pass = new EngineHeartPass(o.renderer.gl); } catch (e) { console.warn('[ef] the heart pass would not build', e?.message ?? e); }
  }

  /** The pass and its sheets go with the fall; the next fall builds them again. */
  function freePass() { pass?.dispose(); pass = null; passTried = false; }

  /** Slide the player along the push this frame; the collider keeps them out of rocks. */
  function pushStep(t, heart) {
    const P = o.player(), col = o.collider();
    if (!push || !P?.pos || !heart) { push = null; return; }
    const k = (t - push.t0) / EF_PUSH_MS, at = enginePushAt(push.from, push.to, Math.min(1, k));
    const dx = heart[0] + at.x - P.pos[0], dz = heart[2] + at.z - P.pos[2];
    if (Math.hypot(dx, dz) > 1e-3) {
      const to = [P.pos[0], P.pos[1], P.pos[2]];
      if (col?.move) col.move(to, dx, 0, dz, P.height, !!P.grounded);
      else { to[0] += dx; to[2] += dz; }
      P.carryBy?.(to[0] - P.pos[0], to[1] - P.pos[1], to[2] - P.pos[2]);
    }
    if (k >= 1) push = null;
  }

  function hide() {
    live = null; setEngineTarget(null); heartFight = false;
    if (barUp) { drawGateBossBar(null); barUp = false; }
    engineThemeStop(); // always: a start still waiting on the audio must not begin after this (it is idempotent)
    push = null;
  }

  return {
    /**
     * One frame. `phase` is the fall's ledger phase as this client sees it; `me` the relay's word that this player is in
     * (and not out); `feet` the player's feet (world) or null.
     * @param {{ t: number, site: any, st: any, phase: string, casts: any[], heart: number[] | null, feet: number[] | null,
     *   me: boolean, alive: boolean, yaw: number }} f
     */
    step(f) {
      const { t, site, st, heart } = f;
      const k = site ? site.key : '';
      if (k !== key) { key = k; boss.reset(); pushed.clear(); J.spent.clear(); J.lastT = null; allyJudges = new WeakMap(); }
      // the Heart stands while the fall's boss phase runs; once fallen it cools where it fell; a lost fall takes it away
      const bp = engineBossPhase(st) && (f.phase === 'boss' || engineBossPhase(st) === 'fallen') ? engineBossPhase(st) : null;
      const d = heart && f.feet ? Math.hypot(f.feet[0] - heart[0], f.feet[2] - heart[2]) : Infinity;
      frame = bp && heart && d <= EF_DRAW_M ? { st, casts: f.casts, heart } : null;
      if (!bp || !heart || !site) { hide(); return; }
      if (!warmed && d <= EF_DRAW_M) { warmed = true; engineAudioWarm(); }
      const x = f.feet ? f.feet[0] - heart[0] : NaN, z = f.feet ? f.feet[2] - heart[2] : NaN;
      const held = d <= EF_CIRCLE_R + EF_OUT_SLACK_M, enrolled = f.me && held;
      heartFight = enrolled && f.alive && bp !== 'fallen';
      // the shards hurt only an enrolled fighter, never a watcher, and nothing hurts once the Heart has fallen
      if (engineShardsTick(f.casts, t, { x, z, enrolled: enrolled && bp !== 'fallen', alive: f.alive }, J).hit) engineShardHurts(o.audio);
      if (enrolled && f.alive && bp !== 'fallen') hurtAllies(f, heart);
      // the arrival slam throws every enrolled fighter back to the edge
      const slamAt = engineSlamAt(st);
      if (slamAt != null && t >= slamAt && t - slamAt < 1000 && !pushed.has(slamAt)) {
        pushed.add(slamAt);
        const to = enrolled && f.alive ? engineSlamPush(x, z, EF_CIRCLE_R - 1, f.yaw) : null;
        if (to) push = { from: { x, z }, to, t0: t };
      }
      if (push) pushStep(t, heart);
      // blows reach the Heart only from an enrolled, living fighter inside, while the relay takes them
      const look = boss.look(st, t);
      if (enrolled && f.alive && look?.hurt) { live = { st, heart, site }; setEngineTarget(target); } else { live = null; setEngineTarget(null); }
      engineSpellRounds(f.alive && enrolled);
      // the bar, for fighters and those watching near
      const model = f.me || d <= EF_WATCH_M ? engineBossBarModel(st, t, boss.fellAt()) : null;
      if (model || barUp) { drawGateBossBar(model, { hidden: o.hidden() }); barUp = !!model; }
      // the theme, from the slam until the fall is decided, near the circle
      if (engineThemeWanted({ st, phase: f.phase, now: t, d, slamAt })) {
        if (!engineThemePlaying() && t - themeAskedAt >= THEME_RETRY_MS) { themeAskedAt = t; void engineThemeStart(); }
      } else engineThemeStop();
    },
    /** The world's translucent pass: the Heart, its shards and warnings. */
    draw(/** @type {any} */ proj, /** @type {any} */ view, /** @type {any} */ eye, /** @type {number} */ t) {
      if (!frame || !eye) return false;
      ensurePass();
      if (!pass) return false;
      const quads = [...boss.quads(frame.st, t, frame.heart, view, frame.casts), ...engineShardQuads(frame.casts, t, frame.heart, view, o.groundAt)];
      return pass.draw(quads, proj, view, eye) > 0;
    },
    /** Indoors: no bar, no theme, no blows; the Heart is picked up again outside. */
    pause() { hide(); frame = null; },
    /** Stop everything (the fall left, the world closing). */
    drop() { hide(); frame = null; boss.reset(); key = ''; freePass(); },
    dispose() { hide(); frame = null; freePass(); },
    state: () => ({ boss: boss.state(), push: !!push, theme: engineThemePlaying(), bar: barUp, judge: J.spent.size }),
  };
}
