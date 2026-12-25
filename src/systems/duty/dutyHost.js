// @ts-check
// BUNNYFALL: the Duty Finder on the client (net/duty/dutyLaw.js). It asks the account service for the player's state
// while they wait, offers a matched run, takes them into its dungeon, and inside the run plays each boss's phases on
// the client that runs it and hands each fighter their own drops when a boss falls. The game is reached only through
// `deps` (systems/duty/dutyWiring.js). Card: tools/codex/cards/duty-finder.md.
import { registry } from '../../bestiary/registry.js';
import { phaseAt } from '../../bestiary/arena.js';
import {
  dutyOf, dutyBossHealth, DUTY_POLL_QUEUED_MS, DUTY_POLL_PARTY_MS, DUTY_LOOT_REACH_M, DUTY_PARTY_MAX,
} from '../../net/duty/dutyLaw.js';
import { DUTY_TEXT } from './dutyWords.js';
import { longShadowDirector } from '../breach/longShadow.js';

export const DUTY_ADDS_R = 3;            // m from the boss its adds stand
export const DUTY_MEET_M = 18;           // a boss this near is announced
export const DUTY_SPOILS_KEEP = 64;      // runs whose rewarded bosses are remembered

/**
 * @typedef {{ id: number, duty: string, members: string[], at: number, entered?: boolean, offered?: boolean }} DutyRun
 * @typedef {{ api: any, me: () => string|null, party: () => { leads: boolean, members: string[] } | null,
 *   say: (text: string) => void, toast?: (text: string) => void, ask: (run: DutyRun) => void,
 *   enter: (run: DutyRun) => boolean, leave: () => boolean, inRun: () => any, ctx: () => any,
 *   feet: () => number[]|null, present?: () => number, spoils: (duty: any, last: boolean) => number, store: { get: (k: string) => string|null, set: (k: string, v: string) => void },
 *   nameOf: (slug: string) => string, now?: () => number, on?: () => boolean, peers?: () => any[] | null,
 *   director?: { frame: (f: any, slug: string, ctx: any, me: number[]|null, puppet: boolean) => void, lights?: () => any[] },
 *   stage?: { frame: (loc: any, ctx: any, me: number[]|null, dt: number) => void, dispose?: () => void } }} DutyDeps
 */

/** @param {DutyDeps} deps */
export function createDutyHost(deps) {
  const now = deps.now ?? (() => Date.now());
  /** @type {any} */ let state = null;
  let nextAsk = 0, asking = false, lastOffer = 0;
  /** @type {Set<() => void>} */ const watchers = new Set();
  const seen = new Map();   // per boss slug in the current run: { alive, met }
  let seenRun = 0, lastFrame = 0;
  // A boss with a fight of its own beyond phases and adds (the Breach's Long Shadow): its frame on every client.
  const director = deps.director ?? longShadowDirector({ say: deps.say, peers: () => deps.peers?.() ?? null });

  const spoilsKey = 'bunnyfall.duty.spoils';
  const rewarded = () => { try { return JSON.parse(deps.store.get(spoilsKey) ?? '{}') ?? {}; } catch { return {}; } };
  const wasRewarded = (/** @type {number} */ run, /** @type {string} */ slug) => (rewarded()[run] ?? []).includes(slug);
  function markRewarded(/** @type {number} */ run, /** @type {string} */ slug) {
    const all = rewarded();
    all[run] = [...new Set([...(all[run] ?? []), slug])];
    const keys = Object.keys(all).sort((a, b) => Number(b) - Number(a)).slice(0, DUTY_SPOILS_KEEP);
    deps.store.set(spoilsKey, JSON.stringify(Object.fromEntries(keys.map((k) => [k, all[k]]))));
  }

  const changed = () => { for (const fn of watchers) { try { fn(); } catch { } } };
  /** @param {any} r */
  function took(r) {
    if (!r?.ok) return r;
    state = r.data;
    const run = state?.run;
    if (run?.offered && run.id !== lastOffer) { lastOffer = run.id; deps.ask(run); }
    changed();
    return r;
  }

  /** Ask the service now (the window's open, a button). */
  async function refresh() {
    if (asking) return state;
    asking = true;
    try { took(await deps.api.state()); } finally { asking = false; nextAsk = now() + pollGap(); }
    return state;
  }

  function pollGap() {
    if (state?.ticket || state?.run?.offered) return DUTY_POLL_QUEUED_MS;
    const p = deps.party();
    return p && p.members.length > 1 ? DUTY_POLL_PARTY_MS : Infinity;
  }

  /** The members a queue names: the party (its leader alone may queue it), or the player alone. */
  function members() {
    const me = deps.me();
    if (!me) return { error: 'no-session' };
    const p = deps.party();
    if (!p || p.members.length <= 1) return { list: [me] };
    if (!p.leads) return { error: 'not-leader' };
    if (p.members.length > DUTY_PARTY_MAX) return { error: 'too-many' };
    return { list: [me, ...p.members.filter((m) => m !== me)] };
  }

  async function queue(/** @type {string} */ key, /** @type {boolean} */ fill) {
    const m = members();
    if (m.error) return { ok: false, error: m.error };
    return took(await deps.api.queue(key, m.list, fill));
  }

  /** Enter a run: the service counts it, then the world takes the player in. @param {DutyRun} run */
  async function enter(run) {
    const r = await deps.api.enter(run.id);
    if (!r?.ok) return r;
    const d = r.data;
    const ok = deps.enter({ id: d.run, duty: d.duty, members: d.members, at: d.at });
    if (ok && d.counted) deps.say(DUTY_TEXT.counted(d.left));
    void refresh();
    return { ok, data: d };
  }

  /** Inside a run, every frame: the bosses this client runs move through their phases; a fall pays its drops. */
  function runFrame() {
    const loc = deps.inRun(), ctx = deps.ctx();
    if (!loc || !ctx) return;
    const run = loc.duty.run, duty = dutyOf(loc.duty.key);
    if (!duty) return;
    if (seenRun !== run) { seen.clear(); seenRun = run; }
    const feet = deps.feet();
    // The hall's gates, the fights' show and hazards, and the way out (systems/duty/dutyStage.js).
    const t = now(), dt = lastFrame ? Math.min(0.25, Math.max(0, (t - lastFrame) / 1000)) : 1 / 60;
    lastFrame = t;
    deps.stage?.frame(loc, ctx, feet, dt);
    for (const f of ctx.foes ?? []) {
      const e = f?.entity, slug = e?.dutyBoss;
      if (!slug) continue;
      const at = f.ai?.feet ?? f.feet ?? null;
      const near = !!(feet && at) && Math.hypot(feet[0] - at[0], feet[2] - at[2]) <= DUTY_LOOT_REACH_M;
      const s = seen.get(slug) ?? { alive: false, met: false };
      seen.set(slug, s);
      const alive = e.health > 0 && !f.dead;
      if (alive) {
        s.alive = true;
        if (!s.met && feet && at && Math.hypot(feet[0] - at[0], feet[2] - at[2]) <= DUTY_MEET_M) { s.met = true; deps.say(DUTY_TEXT.meet(deps.nameOf(slug))); }
        const puppet = !!ctx.isPuppetFoe?.(f);
        lockStrength(f, slug, puppet);
        if (!puppet) phaseStep(f, slug, duty, at, ctx);
        else trackPhase(f, slug);
        director.frame(f, slug, ctx, feet, puppet);
        continue;
      }
      if (!s.alive) continue;   // it was dead before this client saw it stand: no drops for walking in late
      s.alive = false;
      const last = duty.bosses[duty.bosses.length - 1]?.slug === slug;
      deps.say(DUTY_TEXT.falls(deps.nameOf(slug)));
      if (near && !wasRewarded(run, slug)) {
        markRewarded(run, slug);
        const n = deps.spoils(duty, last);
        if (n > 0) deps.say(DUTY_TEXT.spoils(n));
      }
      if (last) { deps.say(DUTY_TEXT.complete(duty.key)); deps.toast?.(DUTY_TEXT.complete(duty.key)); }
    }
  }

  /**
   * A boss's health follows the players inside the run when it is pulled (it takes a target or a first wound), and
   * stays there for the fight. Before that it stands at the run's matched size. A copy another client runs only marks
   * the lock, so a copy handed over mid-fight keeps the health the fight started with.
   * @param {any} f @param {string} slug @param {boolean} puppet
   */
  function lockStrength(f, slug, puppet) {
    const e = f.entity;
    if (e.dutyN != null) return;
    const wounded = e.health < e.maxHealth;
    if (puppet) { if (wounded) e.dutyN = 0; return; }
    if (!wounded && f.ai?.target == null) return;
    const file = registry.bySlug(slug);
    if (!file) { e.dutyN = 0; return; }
    const n = Math.max(1, Math.min(DUTY_PARTY_MAX, Math.floor(deps.present?.() ?? 1)));
    const lost = Math.max(0, e.maxHealth - e.health);
    e.maxHealth = dutyBossHealth(file.body.health[1], n);
    e.health = Math.max(1, e.maxHealth - lost);
    e.dutyN = n;
  }

  /** A copy another client runs follows the boss's phase without its adds, so a hand-over does not replay them.
   *  @param {any} f @param {string} slug */
  function trackPhase(f, slug) {
    const file = registry.bySlug(slug), e = f.entity;
    if (!file?.boss) return;
    e.kitPhase = Math.max(e.kitPhase ?? 0, phaseAt(file.boss, e.maxHealth > 0 ? e.health / e.maxHealth : 1));
  }

  /** A boss this client runs: its phase by its health, and the adds of every phase it entered, even several at once. */
  function phaseStep(/** @type {any} */ f, /** @type {string} */ slug, /** @type {any} */ duty, /** @type {number[]|null} */ at, /** @type {any} */ ctx) {
    const file = registry.bySlug(slug), e = f.entity;
    if (!file?.boss) return;
    const n = phaseAt(file.boss, e.maxHealth > 0 ? e.health / e.maxHealth : 1);
    const from = e.kitPhase ?? 0;
    if (!(n > from)) return;
    e.kitPhase = n;
    deps.say(DUTY_TEXT.phase(deps.nameOf(slug)));
    if (!at) return;
    const lists = duty.bosses.find((/** @type {any} */ b) => b.slug === slug)?.adds ?? [];
    for (let p = from + 1; p <= n; p++) {
      const adds = lists[p - 1];
      if (!adds) continue;
      const [type, count] = adds;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + p;
        void Promise.resolve(ctx.spawnLooseFoe?.(type, [at[0] + Math.sin(a) * DUTY_ADDS_R, at[1] + 0.5, at[2] + Math.cos(a) * DUTY_ADDS_R])).catch(() => {});
      }
    }
  }

  function tick() {
    if (deps.on && !deps.on()) return;
    runFrame();
    if (now() >= nextAsk && !asking) void refresh();
  }

  return {
    tick,
    refresh,
    queue,
    enter,
    leaveQueue: async () => took(await deps.api.leave()),
    goNow: async () => took(await deps.api.goNow()),
    leaveRun: () => deps.leave(),
    state: () => state,
    members,
    inRun: () => !!deps.inRun(),
    watch: (/** @type {() => void} */ fn) => { watchers.add(fn); return () => { watchers.delete(fn); }; },
    /** Lights a boss's fight adds to the run's dungeon (the Long Shadow's cold light). */
    lights: () => (deps.inRun() ? director.lights?.() ?? [] : []),
    /** Tests: the bosses seen this run. */
    seen: () => new Map(seen),
    exteriorSim() { tick(); },
    indoorFrame() { tick(); },
    dispose() { watchers.clear(); deps.stage?.dispose?.(); },
  };
}
