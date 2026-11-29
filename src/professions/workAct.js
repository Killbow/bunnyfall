// @ts-check
// The Bench's minigame: `tick(dt)` moves it, `strike()` acts, and `report()` says how it went.
// The service reads only `clean`.

export const WORK_ACT = Object.freeze({
  hitsPer: 2,
  speed: 150,
  accel: 1.18,
  widthMin: 16, widthMax: 46,
  trueShare: 1 / 3,
  missesMax: 3,
  missesClean: 1,
  lapsMax: 2,
  gapS: 0.12,
});

export function workWidth(margin, band = 1, suit = 0.6) {
  const base = 18 + Math.max(0, Math.min(40, margin)) * 0.45;
  const w = base * (Number.isFinite(band) ? band : 1) * (0.75 + 0.5 * Math.max(0, Math.min(1, suit)));
  return Math.max(WORK_ACT.widthMin, Math.min(WORK_ACT.widthMax, w));
}

const wrap = (/** @type {number} */ d) => ((d % 360) + 360) % 360;
const apart = (/** @type {number} */ a, /** @type {number} */ b) => { const d = Math.abs(wrap(a) - wrap(b)); return Math.min(d, 360 - d); };

/**
 * @param {{ parts: { label: string, material?: string, width: number }[], rand?: () => number }} o
 */
export function createWorkAct({ parts, rand = Math.random }) {
  const list = (Array.isArray(parts) && parts.length ? parts : [{ label: 'The work', width: 24 }]).map((p) => ({ label: String(p.label), material: p.material ?? '', width: Math.max(WORK_ACT.widthMin, Math.min(WORK_ACT.widthMax, Number(p.width) || 24)) }));
  const state = {
    parts: list, part: 0, hits: 0, misses: 0, angle: 0, speed: WORK_ACT.speed, target: 0, swept: 0, since: 1,
    /** @type {('true'|'hit'|'miss')[]} */ results: [], done: false, spoiled: false, cancelled: false,
    last: /** @type {null|{ kind: string, n: number }} */ (null),
    need: list.length * WORK_ACT.hitsPer,
  };
  let n = 0;
  const spawn = () => { state.target = wrap(state.angle + 110 + rand() * 140); state.swept = 0; };
  spawn();
  const note = (/** @type {string} */ kind) => { state.last = { kind, n: ++n }; };
  const miss = () => {
    state.misses++;
    state.results.push('miss');
    note('miss');
    if (state.misses > WORK_ACT.missesMax) { state.done = true; state.spoiled = true; }
  };
  return {
    state,
    get width() { return state.parts[state.part]?.width ?? 0; },
    get onArc() { return apart(state.angle, state.target) <= (state.parts[state.part]?.width ?? 0) / 2; },
    tick(/** @type {number} */ dt) {
      if (state.done) return;
      const step = state.speed * Math.max(0, dt);
      state.angle = wrap(state.angle + step);
      state.swept += step;
      state.since += dt;
      if (state.swept > 360 * WORK_ACT.lapsMax + 180) { miss(); if (!state.done) spawn(); }
    },
    strike() {
      if (state.done || state.since < WORK_ACT.gapS) return null;
      state.since = 0;
      const half = (state.parts[state.part]?.width ?? 0) / 2;
      const d = apart(state.angle, state.target);
      if (d > half) { miss(); return 'miss'; }
      const kind = d <= half * WORK_ACT.trueShare ? 'true' : 'hit';
      state.results.push(kind);
      note(kind);
      state.hits++;
      if (state.hits >= WORK_ACT.hitsPer) {
        state.hits = 0;
        state.part++;
        state.speed *= WORK_ACT.accel;
        note('part');
        if (state.part >= state.parts.length) { state.done = true; return kind; }
      }
      spawn();
      return kind;
    },
    cancel() { state.done = true; state.cancelled = true; },
    report() {
      const trues = state.results.filter((r) => r === 'true').length;
      return { clean: !state.cancelled && !state.spoiled && state.part >= state.parts.length && state.misses <= WORK_ACT.missesClean, trues, misses: state.misses, spoiled: state.spoiled };
    },
  };
}
