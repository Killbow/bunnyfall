// @ts-check
// With another player in the room, a pool is stepped again within the frame, spending at most OWNER_CATCHUP_SHARE.
// Otherwise a pool takes the host's one call, so offline play is unchanged.
import { FOE_MAX_FRAME_DT, foeFrameDt } from '../characters/enemyMotor.js';
import { tickTactics } from '../ai/tacticsClock.js';
import { ownerClock } from './ownerClock.js';

export const OWNER_CATCHUP_MAX_S = 0.3;
export const OWNER_CATCHUP_SHARE = 0.1;
export const OWNER_CATCHUP_STEPS_MAX = Math.round(OWNER_CATCHUP_MAX_S / FOE_MAX_FRAME_DT);

export const FRAME_MS_MAX = 2000;

export function catchUpPlan(foeDt, extraMax = OWNER_CATCHUP_STEPS_MAX) {
  if (!(foeDt > FOE_MAX_FRAME_DT)) return { n: 1, dt: foeDt };
  const n = Math.min(OWNER_CATCHUP_STEPS_MAX, Math.ceil(foeDt / FOE_MAX_FRAME_DT - 1e-9), 1 + Math.max(0, Math.floor(extraMax) || 0));
  return n < 2 ? { n: 1, dt: foeDt } : { n, dt: Math.min(FOE_MAX_FRAME_DT, foeDt / n) };
}

export const extrasAfforded = (rawMs, perCall) => (rawMs <= FRAME_MS_MAX && perCall > 0 ? (rawMs * OWNER_CATCHUP_SHARE) / perCall : 0);

/** @param {{ shared?: () => boolean, clock?: () => number, tick?: (dt: number) => void, mark?: (ms: number) => void }} [o] */
export function createOwnerCatchUp({ shared = () => false, clock = () => performance.now(), tick = tickTactics, mark = (ms) => ownerClock.mark(ms) } = {}) {
  const price = new WeakMap();
  let stepped = new Set(), before = new Set();
  let open = false, frameAt = null, caught = false, extraMax = 0, ticked = 0, shareMs = 0, spent = 0;
  const opens = (at, dt) => {
    const rawMs = frameAt == null ? 0 : at - frameAt;
    frameAt = at;
    before = stepped; stepped = new Set();
    let cost = 0;
    for (const k of before) cost += price.get(k);
    caught = shared();
    extraMax = extrasAfforded(rawMs, cost);
    // The host has already ticked the tactics clock by the capped step before any pool moves.
    ticked = foeFrameDt(dt);
    shareMs = rawMs * OWNER_CATCHUP_SHARE; spent = 0; open = true;
  };
  const catchUp = {
    frame() { open = false; },
    step(key, dt, call, mine = true) {
      const at = clock();
      if (!open || stepped.has(key)) opens(at, dt);
      stepped.add(key);
      mark(at);
      const plan = caught && mine && before.has(key) ? catchUpPlan(dt, extraMax) : { n: 1, dt };
      let out, cost = 0, extrasFrom = null;
      for (let i = 1; i <= plan.n; i++) {
        if (i === 2) { if (spent >= shareMs) break; extrasFrom = clock(); }
        else if (i > 2 && spent + clock() - extrasFrom >= shareMs) break;
        const want = i * plan.dt;
        if (i > 1 && want > ticked) { tick(want - ticked); ticked = want; }
        const t0 = clock();
        out = call(plan.dt);
        cost = Math.max(cost, clock() - t0);
      }
      if (extrasFrom !== null) spent += clock() - extrasFrom;
      price.set(key, cost);
      return out;
    },
    /** @param {...{ update: (dt: number, ...rest: any[]) => any }} list */
    pools(...list) {
      for (const p of list) {
        const update = p.update;
        // update is called on its pool, so a method keeps its own `this`.
        p.update = (dt, ...rest) => catchUp.step(p, dt, (d) => update.call(p, d, ...rest));
      }
    },
  };
  return catchUp;
}

export function catchUpOwnerFoes(pool, o = {}) {
  createOwnerCatchUp(o).pools(pool);
  return pool;
}

let _pageShared = () => false;
export const ownerFoes = createOwnerCatchUp({ shared: () => _pageShared() });

export function markModalSteps(modes, { mark = (ms) => ownerClock.mark(ms), frame = () => {} } = {}) {
  const inner = modes.frame;
  modes.frame = (dt, now) => {
    frame();
    const ran = inner(dt, now);
    if (ran) mark(now);
    return ran;
  };
  return modes;
}

export function wireOwnerClock(pools, modes, shared) {
  _pageShared = shared;
  ownerFoes.pools(...pools);
  markModalSteps(modes, { frame: () => ownerFoes.frame() });
}
