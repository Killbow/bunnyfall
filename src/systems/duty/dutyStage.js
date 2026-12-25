// @ts-check
// BUNNYFALL: a Duty Finder run's staging on each client (world/duty/dutyHall.js): the arena gates, the boss fights'
// show (letterbox, title card, bar, song, phase cards: legend/legendShow.js), the arena hazards (dutyHazards.js,
// scripted per boss in dutyScripts.js) and the way out at the far end. Everything is read from the boss as every
// client sees it (alive, wounded, its phase), so no state crosses the wire: the gate ahead stays shut while its boss
// stands, the gate behind shuts while a fight is on and someone is inside, and each client judges its own player.
// Wired by systems/duty/dutyHost.js. Card: tools/codex/cards/duty-finder.md.
import { createLegendShow, SHOW_WIN_MS } from '../legend/legendShow.js';
import { createLegendZones } from '../legend/legendZones.js';
import { legendFx, LEGEND_TINT } from '../legend/legendFx.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { sifritCrackOpen, sifritCrackClose } from '../sifrit/sifritFx.js';
import { createMeshKit } from '../../world/eliteGates/meshKit.js';
import { dutyHall } from '../../world/duty/dutyHall.js';
import { dutyOf } from '../../net/duty/dutyLaw.js';
import { registry } from '../../bestiary/registry.js';
import { dutyStageOf, DUTY_STAGE_TEXT } from './dutyScripts.js';
import { hazardZones, hazardRand, hazardSeed } from './dutyHazards.js';

export const GATE_BUCKET = 'duty:gate';
export const GATE_SPEED = 0.9;            // of a gate's travel a second
export const GATE_SHUT_DELAY_S = 2.5;     // the gate behind shuts this long after a fight begins, for anyone a step behind
export const HAZARD_FIRST_S = 6;          // the first hazard of a fight, after the title card
export const HAZARD_PHASE_S = 3;          // the first hazard of a new phase
export const PORTAL_REACH_M = 1.8;
export const LAVA_TICK_S = 0.5;          // the Ember Vault's lava river burns this often
export const LAVA_HURT = 0.04;            // of top health a burn
const GATE_TEX = 120 * 100 + 3;           // the hall's corridor stone, darker ceiling picture, as iron
const SEAL_INSET_M = 0.4;                 // a gate stands this far into the corridor from the arena's wall

/** A portcullis across an opening `w` wide and `h` high, in its own frame (x across the way, z along the opening). */
export function gateModel(/** @type {number} */ w, /** @type {number} */ h) {
  const kit = createMeshKit();
  const bar = 0.07, n = Math.max(3, Math.round(w / 0.32));
  for (let i = 0; i <= n; i++) {
    const z = -w / 2 + (i * w) / n;
    kit.box(GATE_TEX, [-bar, 0, z - bar], [bar, h, z + bar], { uvScale: 1 / 3.2 });
  }
  for (const y of [0.35, h * 0.5, h - 0.25]) kit.box(GATE_TEX, [-bar * 1.4, y - 0.08, -w / 2], [bar * 1.4, y + 0.08, w / 2], { uvScale: 1 / 3.2 });
  const m = kit.pack(0);
  return { ...m, subMeshes: m.subMeshes.map((/** @type {any} */ s) => ({ ...s, textureArchive: Math.floor(s.textureRecord / 100), textureRecord: s.textureRecord % 100 })), doors: [] };
}

/** A point in an opening's plane, `at` across the way and `t` along the opening. */
const inPlane = (/** @type {{ axis: string }} */ o, /** @type {number} */ at, /** @type {number} */ t, /** @type {number} */ y) => (o.axis === 'x' ? [at, y, t] : [t, y, at]);

/** The collider's wall for a shut gate: one quad across the opening, both faces. */
function gateWall(/** @type {number} */ at, /** @type {{ axis: string, lo: number, hi: number, y: number, h: number }} */ o) {
  const a = inPlane(o, at, o.lo, o.y), b = inPlane(o, at, o.hi, o.y), c = inPlane(o, at, o.hi, o.y + o.h), d = inPlane(o, at, o.lo, o.y + o.h);
  return { tris: new Float32Array([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]), seq: Uint32Array.from({ length: 12 }, (_, k) => k) };
}

/**
 * @param {{ renderer?: any, say: (text: string) => void, hurt?: (share: number) => void, shake?: (k: number) => void,
 *   hidden?: () => boolean, peers?: () => Array<number[] | null | undefined>, leave?: () => void, nameOf: (slug: string) => string,
 *   now?: () => number, show?: (o: any) => any, zones?: (o: any) => any }} deps
 */
export function createDutyStage(deps) {
  const now = deps.now ?? tacticsNow;
  const makeShow = deps.show ?? ((/** @type {any} */ o) => createLegendShow(o));
  const makeZones = deps.zones ?? ((/** @type {any} */ o) => createLegendZones(o));
  /** @type {any} */ let st = null;

  function teardown() {
    if (!st) return;
    const s = st;
    st = null;
    for (const a of s.arenas) {
      a.show?.close();
      for (const g of [a.entry, a.exit]) if (g?.gpu) { try { deps.renderer?.destroyMesh?.(g.gpu); } catch { } }
    }
    s.zones.clear();
    try { s.ctx.collider?.removeBucket?.(GATE_BUCKET); } catch { }
    if (s.crack) sifritCrackClose(s.crack);
  }

  /** The gates, the arenas' state and the zones of a run's built dungeon. @param {any} ctx @param {any} loc */
  function stand(ctx, loc) {
    const hall = dutyHall(loc.duty.key);
    if (!hall) return null;
    const zones = makeZones({ now, onLand: (/** @type {any} */ z, /** @type {boolean} */ inside) => landed(z, inside) });
    const gate = (/** @type {any} */ o, /** @type {number} */ x, /** @type {boolean} */ shut) => {
      if (!o) return null;
      const w = o.hi - o.lo, model = gateModel(w, o.h), [px, , pz] = inPlane(o, x, (o.lo + o.hi) / 2, 0);
      // The model's frame has the opening along z: an opening in a z plane turns it a quarter.
      const turn = o.axis === 'x' ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] : [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0];
      let gpu = null;
      try { gpu = deps.renderer?.createMesh?.(model) ?? null; } catch { gpu = null; }
      const g = { o, x, shut, open: shut ? 0 : 1, gpu, solid: false, draw: /** @type {any} */ (null) };
      if (gpu) { g.draw = { gpu, object: { matrix: [...turn, px, o.y, pz, 1] }, hidden: false, noShadow: false, texRemap: null }; ctx.dynamicDraws?.push(g.draw); }
      return g;
    };
    const arenas = hall.arenas.map((a) => ({
      a, script: dutyStageOf(a.slug),
      entry: gate(a.entry, a.entry.at - a.entry.dir * SEAL_INSET_M, false),
      exit: a.exit ? gate(a.exit, a.exit.at + a.exit.dir * SEAL_INSET_M, true) : null,
      introduced: false, show: /** @type {any} */ (null), showUntil: 0, phase: 0, wasAlive: false, everAlive: false, fightAt: 0, fallen: false,
      beats: /** @type {Map<string, { next: number, n: number }>} */ (new Map()), phaseAt: 0,
    }));
    ctx.addTeardown?.(() => { if (st?.ctx === ctx) teardown(); });
    return { ctx, loc, hall, arenas, zones, crack: null, portal: false, walked: false };
  }

  function landed(/** @type {any} */ z, /** @type {boolean} */ inside) {
    const y = st?.floorY ?? 0;
    if (z.fx && st) legendFx(z.fx, [z.at[0], y, z.at[1]], { scale: z.fx === 'blast' ? 1.4 : 1, tint: LEGEND_TINT[/** @type {keyof typeof LEGEND_TINT} */ (st.tint)] ?? null });
    if (inside && z.harm > 0) deps.hurt?.(z.harm);
    if (z.id === 'haven' || z.id === 'out' || z.id?.startsWith('quarter')) deps.shake?.(1.6);
  }

  const bossOf = (/** @type {any} */ ctx, /** @type {string} */ slug) => (ctx.foes ?? []).find((/** @type {any} */ f) => f?.entity?.dutyBoss === slug) ?? null;
  const feetOf = (/** @type {any} */ f) => f?.ai?.feet ?? f?.feet ?? null;
  // Inside the arena's square and at least `margin` past the doorway the players came in by.
  const insideArena = (/** @type {any} */ a, /** @type {number[] | null | undefined} */ p, margin = 1.5) => {
    if (!p) return false;
    const e = a.a.entry, past = ((e.axis === 'x' ? p[0] : p[2]) - e.at) * e.dir;
    return past > margin && Math.abs(p[0] - a.a.centre[0]) < a.a.half[0] - 0.2 && Math.abs(p[2] - a.a.centre[2]) < a.a.half[1] - 0.2;
  };

  /** A gate's travel this frame, its drawing and its wall in the collider. */
  function moveGate(/** @type {any} */ g, /** @type {boolean} */ shut, /** @type {number} */ dt, /** @type {any} */ ctx) {
    if (!g) return;
    const goal = shut ? 0 : 1;
    g.open = goal > g.open ? Math.min(goal, g.open + dt * GATE_SPEED) : Math.max(goal, g.open - dt * GATE_SPEED * 2.2);
    if (g.draw) g.draw.object.matrix[13] = g.o.y + g.open * (g.o.h + 0.3);
    const solid = g.open < 0.6;
    if (solid !== g.solid) {
      g.solid = solid;
      syncWalls(ctx);
    }
  }

  function syncWalls(/** @type {any} */ ctx) {
    const col = ctx.collider;
    if (!col?.addMesh) return;
    try { col.removeBucket?.(GATE_BUCKET); } catch { }
    for (const a of st.arenas) for (const g of [a.entry, a.exit]) {
      if (!g?.solid) continue;
      const w = gateWall(g.x, g.o);
      try { col.addMesh(GATE_BUCKET, w.tris, w.seq, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); } catch { }
    }
  }

  /** The way out at the end of the hall, once the last boss is down: a rift to walk into, and an exit door. */
  function openPortal(/** @type {any} */ ctx) {
    if (st.portal) return;
    st.portal = true;
    const [x, y, z] = st.hall.portal, [nx, , nz] = st.hall.portalNormal;
    st.crack = sifritCrackOpen([x, y, z], Math.atan2(nx, nz), { w: 3, h: 4.2 });
    const size = nx ? { x: 0.6, y: 4.2, z: 3 } : { x: 3, y: 4.2, z: 0.6 };
    ctx.exitDoors?.push({ matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], centre: { x: 0, y: 2.1, z: 0 }, size, normal: { x: nx, y: 0, z: nz }, dutyPortal: true });
    ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: DUTY_STAGE_TEXT.wayOut() } : null));
  }

  /** @param {any} a @param {any} boss @param {number[] | null} me @param {number} t */
  function runShow(a, boss, me, t) {
    const e = boss?.entity, alive = !!e && e.health > 0 && !boss.dead;
    const file = registry.bySlug(a.a.slug);
    const name = deps.nameOf(a.a.slug);
    if (!a.show && alive && insideArena(a, me, 2.5)) {
      // The title card plays the first time a player walks in; coming back in later brings the bar back alone.
      a.show = makeShow({ chapter: 0, name, epithet: a.script.epithet(), theme: a.script.theme, ring: a.script.ring, kicker: dutyOf(st.loc.duty.key)?.name ?? '', line: '', shake: deps.shake, hidden: deps.hidden });
      if (!a.introduced) a.show.open(t);
      a.introduced = true;
    }
    if (!a.show) return;
    const phase = e?.kitPhase ?? 0;
    if (alive && phase > a.phase) {
      const line = a.script.phases[phase]?.line?.();
      if (line) a.show.moment(t, { main: line, flash: a.script.ring, shake: 1.2 });
    }
    if (a.wasAlive && !alive && !a.fallen) {
      a.fallen = true;
      a.show.win(t, a.a.last ? { main: DUTY_STAGE_TEXT.complete(), sub: DUTY_STAGE_TEXT.completeSub() } : { main: DUTY_STAGE_TEXT.falls(name), sub: DUTY_STAGE_TEXT.fallsSub() });
      a.showUntil = t + SHOW_WIN_MS;
    }
    const ticks = (file?.boss?.phases ?? []).map((/** @type {any} */ p) => p.below).slice(0, 2);
    const fightOn = alive && a.fightAt > 0;
    a.show.frame(t, { frac: e && e.maxHealth > 0 ? Math.max(0, e.health) / e.maxHealth : 0, ticks: ticks.length === 2 ? ticks : undefined, song: fightOn ? a.script.song : null, fallen: !alive, barOff: !alive && !a.fallen });
    const away = !insideArena(a, me, -6);
    if ((a.fallen && t >= a.showUntil) || (!a.fallen && away && !fightOn) || (!alive && !a.fallen)) { a.show.close(); a.show = null; }
  }

  /** The hazards of a fight this client stands in: each beat of the phase on its own clock. */
  function runHazards(/** @type {any} */ a, /** @type {any} */ boss, /** @type {number[]} */ me, /** @type {number} */ t) {
    const phase = boss.entity.kitPhase ?? 0;
    if (phase !== a.phase) { a.phase = phase; a.beats.clear(); a.phaseAt = t; }
    const list = a.script.phases[Math.min(phase, a.script.phases.length - 1)]?.hazards ?? [];
    const start = a.phaseAt + (phase === 0 ? HAZARD_FIRST_S : HAZARD_PHASE_S);
    list.forEach(([pattern, every], k) => {
      const key = `${pattern}:${k}`;
      let b = a.beats.get(key);
      if (!b) { b = { next: start + k * 1.7, n: 0 }; a.beats.set(key, b); }
      if (t < b.next) return;
      b.next = t + every; b.n++;
      const rand = hazardRand(hazardSeed(st.loc.duty.run, a.a.slug, phase, b.n, pattern));
      const zs = hazardZones(pattern, a.a, feetOf(boss) ?? a.a.boss, { me, peers: (deps.peers?.() ?? []).filter((p) => insideArena(a, p, 0)) }, rand);
      for (const z of zs) st.zones.add(z, a.a.centre[1] + 0.02);
      if (pattern === 'haven') deps.say(a.script.phases[phase]?.line?.() ?? '');
    });
  }

  return {
    /** Every frame inside a run. @param {any} loc @param {any} ctx @param {number[] | null} me @param {number} dt */
    frame(loc, ctx, me, dt = 1 / 60) {
      if (!loc?.duty?.hall || !ctx) { teardown(); return; }
      if (!st || st.ctx !== ctx) { teardown(); st = stand(ctx, loc); if (!st) return; }
      const t = now();
      let fighting = false;
      const peers = deps.peers?.() ?? [];
      st.arenas.forEach((/** @type {any} */ a) => {
        const boss = bossOf(ctx, a.a.slug);
        const e = boss?.entity;
        const listed = registry.on(registry.bySlug(a.a.slug));
        const alive = boss ? e.health > 0 && !boss.dead : false;
        const pulled = alive && (e.health < e.maxHealth || boss.ai?.target != null);
        const someoneIn = insideArena(a, me) || peers.some((p) => insideArena(a, p));
        if (pulled && someoneIn) { if (!a.fightAt) a.fightAt = t; } else if (!alive || !someoneIn) a.fightAt = 0;
        const fightOn = a.fightAt > 0;
        const behindShut = fightOn && t - a.fightAt >= GATE_SHUT_DELAY_S && !!me && insideArena(a, me);
        // The gate ahead: shut while its boss stands (or while it has not stood yet, if its file is on).
        const loaded = (ctx.foes ?? []).length > 0;
        const aheadShut = alive || (!boss && listed && !loaded);
        const before = a.entry?.solid;
        moveGate(a.entry, behindShut, dt, ctx);
        moveGate(a.exit, aheadShut, dt, ctx);
        if (a.entry && !before && a.entry.solid && behindShut) deps.say(DUTY_STAGE_TEXT.sealed());
        runShow(a, boss, me, t);
        if (fightOn && me && alive && insideArena(a, me, 0)) { fighting = true; st.floorY = a.a.centre[1]; st.tint = a.script.tint; runHazards(a, boss, me, t); }
        if (a.wasAlive && !alive) {
          deps.say(DUTY_STAGE_TEXT.opened());
          if (a.a.last) { openPortal(ctx); deps.say(DUTY_STAGE_TEXT.portal()); }
        }
        // A run come back to after its last boss fell: the way out stands open.
        if (a.a.last && loaded && !alive && !a.everAlive) openPortal(ctx);
        a.wasAlive = alive;
        if (alive) a.everAlive = true;
      });
      if (!fighting && st.zones.count) st.zones.clear();
      // Lava burns a share of top health every half second while you stand in it.
      if (me && st.hall.burns?.some((/** @type {number[]} */ [x0, x1, z0, z1, top]) => me[0] > x0 && me[0] < x1 && me[2] > z0 && me[2] < z1 && me[1] < top)) {
        st.burnT = (st.burnT ?? 0) + dt;
        if (st.burnT >= LAVA_TICK_S) { st.burnT -= LAVA_TICK_S; deps.hurt?.(LAVA_HURT); }
      } else st.burnT = 0;
      st.zones.frame(me);
      if (st.portal && me && !st.walked) {
        const [x, , z] = st.hall.portal;
        if (Math.hypot(me[0] - x, me[2] - z) <= PORTAL_REACH_M) { st.walked = true; deps.leave?.(); }
      }
    },
    /** Tests and probes: the arenas as this client sees them. */
    state: () => (st ? st.arenas.map((/** @type {any} */ a) => ({ slug: a.a.slug, entry: a.entry ? { open: a.entry.open, solid: a.entry.solid } : null, exit: a.exit ? { open: a.exit.open, solid: a.exit.solid } : null, fightAt: a.fightAt, introduced: a.introduced, phase: a.phase, fallen: a.fallen })) : null),
    portalOpen: () => !!st?.portal,
    dispose: teardown,
  };
}
