// @ts-check
// SIFRIT'S DIRECTOR: plays the script (sifritScript.js) in her court. While a living Sifrit has someone in sight, it starts each
// mechanic in turn, shows its zones with the ground telegraph the foes' blows use, lands them on the local player, and plays her
// pixel effects where they fall. The client that owns her copy leads and writes each step's beat on her record (sifritBeat.js);
// the others play that step from its start on the shared clock, so the court sees one fight. Each client judges only its own player.
import { setLiveBlow } from '../../ai/foeBlows.js';
import { vanishedFrom } from '../../combat/shortBlades/vanish.js';
import { registerBossFight } from '../../combat/bossFight.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { sifritFxSpawn } from './sifritFx.js';
import { SIFRIT_ID, sifritHpFor, SIFRIT_COURT_REACH_M } from './sifritLaw.js';
import { ARENA_R, ARENA_CENTRE } from './sifritArenaLaw.js';
import { inZone, scriptStep, mIron, mTendrils, mRaid, mTangles, SIFRIT_GAP_S } from './sifritScript.js';
import { stepRng, stepAims, beatTime, beatAgo, BEAT_FRESH_S, BEAT_GRACE_S, BEAT_FIRST_WAIT_S, BEAT_RESYNC_S, BEAT_IRON, BEAT_HURT } from './sifritBeat.js';

const RED = Object.freeze([0.66, 0.22, 0.98]);

/** The telegraph a zone stands as on the floor: the foe blows' own shapes. @param {any} z @param {number} y @param {number} start @param {number} land */
export function zoneBlow(z, y, start, land) {
  const base = { origin: [z.at[0], y, z.at[1]], yaw: z.yaw ?? 0, start, land, mult: 1, color: z.color ?? RED, guard: 'poise' };
  if (z.shape === 'circle') return { ...base, kind: 'slam', technique: true, r: z.r, ahead: 0 };
  if (z.shape === 'arena') return { ...base, kind: 'slam', technique: true, r: (z.R ?? ARENA_R) + 1, ahead: 0, origin: [z.at[0], y, z.at[1]] };
  if (z.shape === 'donut') return { ...base, kind: 'ring', dim: { rIn: z.rIn, rOut: Math.min(z.rOut, ARENA_R * 1.6) } };
  if (z.shape === 'cone') return { ...base, kind: 'sweep', dim: { r: z.r, halfArc: z.halfArc } };
  return { ...base, kind: 'lunge', dim: { len: z.len, halfW: z.halfW } };
}

const BEAM_M = 23.8;   // metres one arcane beam runs at scale 1 (238 px of its sheet at 0.1 m a pixel)

/** @typedef {[string, number[], { scale?: number, delay?: number, yaw?: number, flip?: boolean }]} FxCall */

/**
 * What a zone shows while it charges, so its warning is more than a fill on the floor: a rune circle under a marked spot, a spell
 * gathering on her. [kind, point, options] each.
 * @param {any} z @param {number} y @param {number[]} boss her feet
 * @returns {FxCall[]}
 */
export function zoneTell(z, y, boss) {
  const P = (/** @type {number} */ x, /** @type {number} */ q) => [x, y, q];
  if (z.id === 'void') return [['circle', boss, { scale: 1.7 }], ['charge', boss, { scale: 1.5 }]];
  if (z.id === 'iron') return [['circle', boss, { scale: 1.6 }], ['charge', boss, { scale: 1.8 }]];
  if (z.id.startsWith('tcone')) return [['rune', P(z.at[0], z.at[1]), { scale: z.r / 5 }]];
  if (z.id === 'tendril' || z.id.startsWith('spray')) return [['rune', P(z.at[0], z.at[1]), { scale: z.r / 5 }]];
  if (z.id === 'donut') return [['circle', boss, { scale: 2.6 }]];
  if (z.id === 'line') return [['charge', P(z.at[0], z.at[1]), { scale: 1.2 }]];
  if (z.id.startsWith('safe')) return [['rune', P(z.at[0], z.at[1]), { scale: z.r / 5 }]];
  if (z.id === 'raid') return [['charge', boss, { scale: 1.6 }]];
  if (z.id === 'breeze00') return [['charge', boss, { scale: 1.3 }]];
  return [];
}

/**
 * What lands where a zone does. Each mechanic has its own effect: a burst of mana for the raidwide, a falling star on a circle, a
 * ring of bursts for a donut, an arcane beam down a line or a cone, a fan of beams for the Raid.
 * @param {any} z @param {number} y
 * @returns {FxCall[]}
 */
export function zoneFx(z, y) {
  /** @type {FxCall[]} */ const out = [];
  const P = (/** @type {number} */ x, /** @type {number} */ q) => [x, y, q];
  const ring = (/** @type {number[]} */ c, /** @type {number} */ r, /** @type {number} */ n, /** @type {string} */ kind, /** @type {number} */ scale, /** @type {number} */ phase = 0) => {
    for (let k = 0; k < n; k++) { const a = phase + (k * Math.PI * 2) / n; out.push([kind, P(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r), { scale, delay: 0.03 * (k % 4) }]); }
  };
  if (z.id === 'iron') { out.push(['star', P(z.at[0], z.at[1]), { scale: 1.3 }]); ring(z.at, 4.5, 6, 'burst', 0.45); ring(z.at, 8, 8, 'burst', 0.5, 0.4); }
  else if (z.id === 'void') { out.push(['burst', P(z.at[0], z.at[1]), { scale: 0.8 }]); ring(z.at, 12, 6, 'burst', 0.6); ring(z.at, 21, 8, 'star', 0.35, 0.3); }
  else if (z.id === 'raid') {
    const w = z.safe ? [(z.safe[0][0] + z.safe[1][0]) / 2, (z.safe[0][1] + z.safe[1][1]) / 2] : z.at;
    const base = Math.atan2(z.at[0] - w[0], z.at[1] - w[1]);
    for (let k = -2; k <= 2; k++) out.push(['beam', P(w[0], w[1]), { scale: 2.1, yaw: base + k * 0.28, delay: Math.abs(k) * 0.06 }]);
    ring(z.at, 10, 5, 'burst', 0.5, 0.6);
  } else if (z.id === 'tendril') { out.push(['star', P(z.at[0], z.at[1]), { scale: z.r / 6 }]); ring(z.at, z.r * 0.6, 3, 'tendrils', 0.4); }
  else if (z.id.startsWith('spray')) out.push(['burst', P(z.at[0], z.at[1]), { scale: z.r / 6 }]);
  else if (z.shape === 'donut') { for (const [r, n] of [[10, 8], [16, 10], [22, 12]]) ring(z.at, r, n, 'burst', 0.5, r); }
  else if (z.id === 'line') { out.push(['beam', P(z.at[0], z.at[1]), { scale: z.len / BEAM_M, yaw: z.yaw }]); out.push(['burst', P(z.at[0] + Math.sin(z.yaw) * z.len, z.at[1] + Math.cos(z.yaw) * z.len), { scale: 0.6 }]); }
  else if (z.shape === 'cone') out.push(['beam', P(z.at[0], z.at[1]), { scale: z.r / BEAM_M, yaw: z.yaw, delay: 0.02 }]);
  else if (z.shape === 'line' || z.id === 'twist') for (let d = 3; d < z.len; d += 6) out.push(['tendrils', P(z.at[0] + Math.sin(z.yaw) * d, z.at[1] + Math.cos(z.yaw) * d), { scale: 0.34, delay: d * 0.012 }]);
  return out;
}

/**
 * @param {{ foes: () => any[], feet: () => number[] | null, hurt: (share: number, magic: boolean, blow?: boolean) => void, push?: (vx: number, vz: number) => void, freeze?: (seconds: number) => void, drag?: (dx: number, dz: number) => void, peers?: () => number[][], sound?: (kind: 'start' | 'call' | 'laugh' | 'laugh2') => void, theme?: (on: boolean) => void, slow?: (k: number) => void, say: (text: string) => void, now?: () => number, rng?: () => number,
 *   selfId?: () => string | null, party?: () => { id: string, feet: number[] }[] | null, sharedNow?: () => number | null, runByAnother?: (f: any) => boolean }} deps  `party` the other players in the
 *   court with their ids; `sharedNow` the relay's shared clock in ms (null offline): with both, the court plays one fight (E4)
 */
export function createSifritDirector(deps) {
  const now = deps.now ?? tacticsNow, rng = deps.rng ?? Math.random, runByAnother = deps.runByAnother ?? ((/** @type {any} */ f) => !!f.puppet);
  /** @type {{ z: any, show: number, land: number, y: number, shown: boolean, done: boolean, judged?: boolean, step?: number, dropped?: boolean }[]} */
  let live = [];
  /** @type {{ at: number, fn: () => void, step?: number }[]} */
  let later = [];
  let step = 0, nextAt = /** @type {number | null} */ (null), ironDone = false, lastT = 0, calledAt = -Infinity, themeOn = false, home = /** @type {number[] | null} */ (null);
  let seed = /** @type {number | null} */ (null), played = -1;   // E4: the fight's seed, and how far it has played (stepOrder)
  let onShared = false;   // E4: the fight's clock is the relay's shared one
  let playedAt = 0, playedHurt = false, playedN = -1, playedOwn = false;   // E4: the last step played: its start, pace, number, and whether this copy chose it
  /** Steps in the order they play: Twisted Iron takes the number of the step it comes before. */
  const stepOrder = (/** @type {number} */ n, /** @type {boolean} */ iron) => n * 2 + (iron ? 0 : 1);
  /** Her callouts: a call for the tendrils, a laugh for the raid, the other laugh for the tangles, and a call for the Iron. */
  const CALLOUT = new Map(/** @type {[Function, 'call' | 'laugh' | 'laugh2'][]} */ ([[mTendrils, 'call'], [mRaid, 'laugh'], [mTangles, 'laugh2'], [mIron, 'call']]));
  /** The tangle in play: where its circles are, when it stuns and releases, which circle holds me. @type {any} */
  let tg = null;
  /** Where she lost this player to a short blade's Vanish (vanish.js), while she has: her mechanics aim there. @type {number[] | null} */
  let lostAt = null;

  const clear = () => { for (const l of live) setLiveBlow(l.z, null); live = []; later = []; step = 0; nextAt = null; ironDone = false; home = null; seed = null; played = -1; if (tg) deps.slow?.(1); tg = null; lostAt = null; if (themeOn) { themeOn = false; deps.theme?.(false); } };

  /** Teasing Tangles, every frame: stun and drag me to my circle, hold me there slowly, burn and drag me back if I leave it. @param {number} t @param {number} dt @param {number[]} me */
  function tangle(t, dt, me) {
    if (!tg) return;
    if (t < tg.start) return;
    if (!tg.mine) {
      tg.mine = [...tg.cones].sort((a, b) => Math.hypot(a[0] - me[0], a[1] - me[2]) - Math.hypot(b[0] - me[0], b[1] - me[2]))[0];
      deps.say('Teasing Tangles drags you in!');
    }
    const [mx, mz] = tg.mine, dx = mx - me[0], dz = mz - me[2], d = Math.hypot(dx, dz) || 1;
    if (t < tg.start + tg.stunS) {   // stunned, and dragged
      deps.freeze?.(0.25);
      if (d > 1.5) deps.drag?.((dx / d) * Math.min(d, 15 * dt), (dz / d) * Math.min(d, 15 * dt));
      return;
    }
    if (t >= tg.end) { deps.slow?.(1); deps.say('The tangles release you.'); tg = null; return; }
    if (!tg.slowed) { tg.slowed = true; deps.slow?.(0.45); }
    if (d > tg.r) {   // out of the circle: dragged back, and burned
      deps.drag?.((dx / d) * Math.min(d, 9 * dt), (dz / d) * Math.min(d, 9 * dt));
      if (t >= tg.nextDot) { tg.nextDot = t + 0.7; deps.hurt(0.04, true); }
    }
    if (t >= tg.nextFx) { tg.nextFx = t + 1; const yaw = Math.atan2(me[0] - mx, me[2] - mz); sifritFxSpawn('beam', [mx, me[1], mz], { scale: Math.max(0.1, Math.min(d, 40) / BEAM_M), yaw }); }
  }
  const cue = (/** @type {any} */ c, /** @type {number} */ y, /** @type {number} */ t) => {
    const P = (/** @type {number} */ x, /** @type {number} */ q) => [x, y, q];
    if (c.kind === 'ring') for (const dt of [0, 0.9]) later.push({ at: t + dt, fn: () => { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; sifritFxSpawn('hands', P(c.at2[0] + Math.cos(a) * 4.5, c.at2[1] + Math.sin(a) * 4.5), { scale: 0.3 }); } } });
    else if (c.kind === 'half') for (const dt of [0, 0.5, 1]) later.push({ at: t + dt, fn: () => { for (let k = 0; k < 5; k++) { const a = (k / 4) * Math.PI - Math.PI / 2 + (c.yaw ?? 0); sifritFxSpawn('hands', P(c.at2[0] + Math.sin(a) * 4.5, c.at2[1] + Math.cos(a) * 4.5), { scale: 0.3 }); } } });
    else if (c.kind === 'tendril') sifritFxSpawn('portal', P(c.at2[0], c.at2[1]), { scale: 0.75, delay: 0 });
    else if (c.kind === 'void') sifritFxSpawn('portal', P(c.at2[0], c.at2[2] ?? c.at2[1]), { scale: 0.6 });
  };

  /**
   * Plays step `n` (Twisted Iron when `iron`) as begun at local time `start`: its zones, words and cues, from the fight's seed
   * and the court's players in one order. A step heard late skips what already landed. Sets the next step's time.
   * @param {number} n @param {boolean} iron @param {boolean} hurt @param {number} start @param {number} t @param {any} boss @param {number[]} me @param {number} y
   */
  function play(n, iron, hurt, start, t, boss, me, y) {
    const self = deps.selfId?.() ?? 'me', aims = stepAims([{ id: self, feet: me }, ...(deps.party?.() ?? []).filter((p) => p && p.id !== self)], seed ?? 0, n);
    const at = (/** @type {any} */ p) => [p.feet[0], p.feet[2]];
    const fn = iron ? mIron : scriptStep(n);
    const m = fn({ boss: [...boss.ai.feet], me: aims.focus ? at(aims.focus) : [me[0], me[2]], others: aims.others.map(at), rng: stepRng(seed ?? 0, n), hurt, c: home ?? undefined, R: ARENA_R });
    if ('tangle' in m && m.tangle) { const g = /** @type {any} */ (m).tangle; if (!tg) tg = { cones: g.cones, r: g.r, stunS: g.stunS, start: start + g.showAt, end: start + g.showAt + g.stunS + g.holdS, mine: null, slowed: false, nextDot: 0, nextFx: 0 }; }
    const call = CALLOUT.get(fn);
    if (call && t - calledAt > 10) { calledAt = t; deps.sound?.(call); }
    const order = stepOrder(n, iron);
    for (const z of m.zones) live.push({ z, show: start + z.show, land: start + z.land, y, shown: start + z.land <= t, done: start + z.land <= t, step: order });
    for (const s of m.says) if (start + s.at >= t - 1) later.push({ at: start + s.at, fn: () => deps.say(s.text), step: order });
    for (const c of m.cues) if (start + c.at >= t - 1) cue(c, y, start + c.at);
    step = iron ? n : n + 1; played = order; playedAt = start; playedHurt = hurt; playedN = n;
    nextAt = start + m.dur + SIFRIT_GAP_S * (hurt ? 0.7 : 1);
  }

  // While her fight runs for this player, resting and loitering are refused (the game has one director).
  registerBossFight('sifrit', () => nextAt != null || live.length > 0);

  return {
    /** @param {'court' | 'open' | null} where her court, the open world (a staff event, a summons), or neither */
    frame(where) {
      const boss = where ? deps.foes().find((f) => f && !f.dead && f.mobileType === SIFRIT_ID && f.entity?.sifrit && f.ai?.feet) : null;
      const me = deps.feet();
      if (!boss || !me) { if (live.length || nextAt != null || home) clear(); return; }
      if (!home) home = where === 'court' ? [ARENA_CENTRE[0], ARENA_CENTRE[2]] : [boss.ai.feet[0], boss.ai.feet[2]];   // the room is her court's floor, or a ring where she stood
      const led = runByAnother(boss);   // her copy is driven by another client's stream: that client leads the script (E4)
      if (!led && boss.entity.maxHealth > 0) {   // her health follows the players in the court: one takes as long as four
        const n = 1 + (deps.peers?.() ?? []).filter((f) => f && Math.hypot(f[0] - boss.ai.feet[0], f[2] - boss.ai.feet[2]) <= SIFRIT_COURT_REACH_M).length, want = sifritHpFor(n);
        if (boss.entity.maxHealth !== want) { const share = (boss.entity.health ?? want) / boss.entity.maxHealth; boss.entity.sifritFree = true; boss.entity.maxHealth = want; boss.entity.health = Math.max(1, Math.round(want * share)); boss.entity.sifritFree = false; }
        if (boss.entity.bossBudget) boss.entity.bossBudget.n = n;   // R4.4: the players her health is sized for (bossBudgetTake)
      }
      boss.entity.sifritStill = true;   // in her court she holds her ground (enemyMotor.js reads it): the script is the fight
      // Online her fight runs on the relay's shared clock, the same for the whole court (it does not stop for one player's
      // window); offline on the foes' own clock, as before. A change of clock begins the fight afresh.
      const shared = deps.sharedNow?.() ?? null, local = now(), beat = boss.entity.sifritBeat;
      if ((shared != null) !== onShared) { if (nextAt != null) clear(); onShared = shared != null; }
      const t = onShared ? /** @type {number} */ (shared) / 1000 : local, y = boss.ai.feet[1], hurt = (boss.entity.health ?? 1) / Math.max(1, boss.entity.maxHealth ?? 1) < 0.5;
      const follow = led && shared != null && !!beat && beat.heard != null && local - beat.heard <= BEAT_FRESH_S;
      // A short blade's Vanish: while she has lost this player, the mechanics she starts aim at where she lost them,
      // not where they stand. Where a zone lands is still judged on where they stand (`me`).
      if (vanishedFrom(boss.ai)) lostAt ??= [...me]; else lostAt = null;
      const aim = lostAt ?? me;
      if (!boss.ai.target && !boss.ai.inSight && nextAt == null && !follow) return;   // a follower's copy sees nobody: the owner's beat starts it
      // A follower that has heard no beat yet gives the owner time to begin the fight before playing its own copy (an older owner).
      if (nextAt == null || (follow && !themeOn)) { nextAt ??= t + (led && shared != null && !follow ? BEAT_FIRST_WAIT_S : 2); deps.sound?.('start'); if (!themeOn) { themeOn = true; deps.theme?.(true); } }   // her fight begins: the start sound, and her theme
      const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      tangle(t, dt, me);
      if (follow) {   // E4: the owner's step, from its start on the shared clock, once (a new seed is a new fight)
        const iron = (beat.flags & BEAT_IRON) !== 0;
        if (beat.seed !== seed) { seed = beat.seed; played = -1; }
        const order = stepOrder(beat.n, iron), start = t - beatAgo(beat.t, shared), bHurt = (beat.flags & BEAT_HURT) !== 0;
        // The step in play, chosen by this copy (the owner's word came late) and not as the owner played it: what has not
        // landed of it is withdrawn, and the owner's is played instead. A step taken from a beat is never withdrawn.
        const again = playedOwn && beat.n === playedN && (order !== played || Math.abs(start - playedAt) > BEAT_RESYNC_S || bHurt !== playedHurt);
        if (again) {
          for (const l of live) if (l.step === played && !l.done) { setLiveBlow(l.z, null); l.done = true; l.shown = true; l.dropped = true; }
          live = live.filter((l) => !l.dropped); later = later.filter((q) => q.step !== played);
          if (played % 2 === 0) ironDone = false;   // the Iron it chose has not come
        }
        if (order > played || again) { if (iron) ironDone = true; play(beat.n, iron, bHurt, start, t, boss, aim, y); playedOwn = false; }
      }
      // The owner's next step at its time; a follower whose owner has gone quiet plays it from its own copy of the fight.
      if (t >= nextAt + (follow ? BEAT_GRACE_S : 0)) {
        const gate = !ironDone && (boss.entity.health ?? 1) / Math.max(1, boss.entity.maxHealth ?? 1) < 0.35;
        if (gate) ironDone = true;
        seed ??= Math.floor(rng() * 0x100000000) >>> 0;
        const n = step, start = nextAt;   // at its due time, even after a stall: what fell meanwhile shows as past
        if (!led && shared != null) boss.entity.sifritBeat = { n, t: beatTime(shared - (t - start) * 1000), seed, flags: (gate ? BEAT_IRON : 0) | (hurt ? BEAT_HURT : 0), heard: null };
        play(n, gate, hurt, start, t, boss, aim, y); playedOwn = !!led;
      }
      for (const l of live) {
        if (!l.shown && t >= l.show) { l.shown = true; if (!l.z.hidden) setLiveBlow(l.z, zoneBlow(l.z, l.y, l.show + local - t, l.land + local - t)); for (const [kind, at, o] of zoneTell(l.z, l.y, boss.ai.feet)) sifritFxSpawn(/** @type {any} */ (kind), at, o); }   // drawn on the foes' clock
        if (!l.done && t >= l.land) {
          l.done = true; l.judged = true;
          const inside = inZone(l.z, me[0], me[2]);
          // `magic` is advisory: the host deals every zone as a raw share of maximum health (owner decision D19, ENM-17).
          if (l.z.dmg > 0 && inside) deps.hurt(l.z.dmg, !!l.z.magic, true);   // a landed zone is a blow: an afterimage takes it
          if (l.z.knock && inside) { const ax = me[0] - l.z.at[0], az = me[2] - l.z.at[1], al = Math.hypot(ax, az) || 1; deps.push?.((ax / al) * l.z.knock, (az / al) * l.z.knock); }
          if (l.z.dmg > 0) for (const [kind, at, o] of zoneFx(l.z, l.y)) sifritFxSpawn(/** @type {any} */ (kind), at, o);
        }
      }
      live = live.filter((l) => !(l.done && t > l.land + 1));
      later = later.filter((q) => { if (t < q.at) return true; q.fn(); return false; });
    },
    clear,
    /** Whether her fight is running for this player (begun, and not cleared): resting is refused meanwhile (bossFight.js). */
    fighting: () => nextAt != null || live.length > 0,
    zones: () => live.map((l) => l.z),
    /** The zones in play with their landing (the fight's clock; `landMs` on the shared clock online) and whether they were
     *  judged here; for tests and probes. */
    timeline: () => live.map((l) => ({ id: l.z.id, shape: l.z.shape, at: [...l.z.at], yaw: l.z.yaw ?? null, land: l.land, landMs: onShared ? Math.round(l.land * 1000) : null, skipped: l.shown && l.done && !l.judged })),
  };
}
