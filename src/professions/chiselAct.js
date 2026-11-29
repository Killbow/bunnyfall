// @ts-check
import { CHISEL_ACT } from '../net/recipeLaw.js';
import { PRESS_LEAD_MAX_S } from './stitchAct.js';

/** @param {{ strikes?: number, markS?: number, gentle?: boolean, rng?: () => number }} [opts] */
export function createChiselAct({ strikes = CHISEL_ACT.strikes, markS = CHISEL_ACT.markS, gentle = false, rng = Math.random } = {}) {
  const lines = CHISEL_ACT.lines;
  const other = (not) => {
    const u = Math.max(0, Math.min(0.999999, Number(rng()) || 0));
    if (not < 0) return Math.floor(u * lines);
    const g = Math.floor(u * (lines - 1));
    return g >= not ? g + 1 : g;
  };
  const st = {
    kind: 'chisel', t: 0, lines, need: Math.max(1, strikes | 0), markS,
    mark: -1, next: -1, markLeft: markS,
    at: Math.floor(lines / 2),
    strikes: /** @type {boolean[]} */ ([]), lastAt: -Infinity, done: false,
  };
  const moveMark = (from) => {
    if (gentle) return;
    st.mark = other(from);
    st.next = other(st.mark);
    st.markLeft = st.markS;
  };
  moveMark(-1);
  /** @param {number} i */
  function aim(i) { if (!st.done && Number.isInteger(i)) st.at = Math.max(0, Math.min(lines - 1, i)); }
  return {
    state: st,
    get mark() { return st.mark; },
    get onMark() { return !gentle && st.mark >= 0 && st.at === st.mark; },
    tick(dt) {
      if (st.done || !Number.isFinite(dt) || dt <= 0) return;
      st.t += dt;
      if (gentle) return;
      st.markLeft -= dt;
      while (st.markLeft <= 0) { const left = st.markLeft; st.mark = st.next; st.next = other(st.mark); st.markLeft = left + st.markS; }
    },
    aim,
    move(d) { if (Number.isInteger(d)) aim(st.at + d); },
    strike(lead = 0) {
      const l = Math.max(0, Math.min(PRESS_LEAD_MAX_S, Number(lead) || 0));
      const at = st.t + l;
      if (st.done || at - st.lastAt < CHISEL_ACT.gapS) return null;
      const marked = l >= st.markLeft ? st.next : st.mark;
      const hit = st.at === marked;
      st.strikes.push(hit);
      st.lastAt = at;
      if (st.strikes.length >= st.need) st.done = true;
      else moveMark(marked);
      return hit;
    },
    cancel() { st.done = true; },
    report() {
      const hits = st.strikes.filter(Boolean).length;
      return { strikes: st.strikes.length, hits, clean: st.strikes.length >= st.need && hits === st.strikes.length };
    },
  };
}
