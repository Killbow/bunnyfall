// @ts-check
// BUNNYFALL: the Duty Finder on the client (net/duty/dutyLaw.js). It asks the account service for the player's state
// while they wait, offers a matched run, takes them into its dungeon, and inside the run plays each boss's phases on
// the client that runs it and hands each fighter their own drops when a boss falls. The game is reached only through
// `deps` (systems/duty/dutyWiring.js). Card: tools/codex/cards/duty-finder.md.
import { registry } from '../../bestiary/registry.js';
import { phaseAt } from '../../bestiary/arena.js';
import {
  dutyOf, DUTY_POLL_QUEUED_MS, DUTY_POLL_PARTY_MS, DUTY_LOOT_REACH_M, DUTY_PARTY_MAX,
} from '../../net/duty/dutyLaw.js';
import { DUTY_TEXT } from './dutyWords.js';

export const DUTY_ADDS_R = 3;            // m from the boss its adds stand
export const DUTY_MEET_M = 18;           // a boss this near is announced
export const DUTY_SPOILS_KEEP = 64;      // runs whose rewarded bosses are remembered

/**
 * @typedef {{ id: number, duty: string, members: string[], at: number, entered?: boolean, offered?: boolean }} DutyRun
 * @typedef {{ api: any, me: () => string|null, party: () => { leads: boolean, members: string[] } | null,
 *   say: (text: string) => void, toast?: (text: string) => void, ask: (run: DutyRun) => void,
 *   enter: (run: DutyRun) => boolean, leave: () => boolean, inRun: () => any, ctx: () => any,
 *   feet: () => number[]|null, spoils: (duty: any, last: boolean) => number, store: { get: (k: string) => string|null, set: (k: string, v: string) => void },
 *   nameOf: (slug: string) => string, now?: () => number, on?: () => boolean }} DutyDeps
 */

/** @param {DutyDeps} deps */
export function createDutyHost(deps) {
  const now = deps.now ?? (() => Date.now());
  /** @type {any} */ let state = null;
  let nextAsk = 0, asking = false, lastOffer = 0;
  /** @type {Set<() => void>} */ const watchers = new Set();
  const seen = new Map();   // per boss slug in the current run: { alive, met }
  let seenRun = 0;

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
        if (!ctx.isPuppetFoe?.(f)) phaseStep(f, slug, duty, at, ctx);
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

  /** A boss this client runs: its phase by its health, and its adds stood beside it as a phase begins. */
  function phaseStep(/** @type {any} */ f, /** @type {string} */ slug, /** @type {any} */ duty, /** @type {number[]|null} */ at, /** @type {any} */ ctx) {
    const file = registry.bySlug(slug), e = f.entity;
    if (!file?.boss) return;
    const n = phaseAt(file.boss, e.maxHealth > 0 ? e.health / e.maxHealth : 1);
    if (!(n > (e.kitPhase ?? 0))) return;
    e.kitPhase = n;
    deps.say(DUTY_TEXT.phase(deps.nameOf(slug)));
    const adds = duty.bosses.find((/** @type {any} */ b) => b.slug === slug)?.adds?.[n - 1];
    if (!adds || !at) return;
    const [type, count] = adds;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + n;
      void Promise.resolve(ctx.spawnLooseFoe?.(type, [at[0] + Math.sin(a) * DUTY_ADDS_R, at[1] + 0.5, at[2] + Math.cos(a) * DUTY_ADDS_R])).catch(() => {});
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
    /** Tests: the bosses seen this run. */
    seen: () => new Map(seen),
    exteriorSim() { tick(); },
    indoorFrame() { tick(); },
    dispose() { watchers.clear(); },
  };
}
