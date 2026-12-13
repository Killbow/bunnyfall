// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): ROPE SHORTCUTS. Whoever first stands in a cavern hall (on any of its floors:
// within MINE_ROPE_IN_M of one in height, inside the hall's ellipse for its main floor or the floor's disc for the
// others - a terrace's tier, a chimney's shelf) tells the relay (`reach`); from then until the mine turns over (a week, or a
// collapse) a rope hangs at the mouth for that hall - a row along the mouth tunnel's first metres, pairs on either side
// - and one in the hall, at its landing, that goes back up. Pressing a rope moves the body (`moveTo`, the host's
// action teleport). Rope spots stand on the rock field's floor (cavernField.js).
// BUNNYFALL (2026-12-09): a hall's rope back up hangs from the roof over its spot (`up`, the line's height above the
// floor, found in the rock field), so the den's rope reads as the way up it is; the rope still takes the body to the
// mouth tunnel's start, as before.
import { t } from '../../ui/textManager.js';
import { cavernField, cavernFloorAt } from '../../world/mine/cavernField.js';
import { MINE_START_UP_M } from '../../world/mine/mineLocation.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { mineDenShaft } from '../../net/mine/mineTiers.js';

export const MINE_ROPE_IN_M = 3;
// a hall's rope up looks for its roof this far over the floor, in these steps
export const MINE_ROPE_ROOF = Object.freeze({ most: 48, step: 0.25 });
export const MINE_ROPE_ROW = Object.freeze({ from: 1.5, apart: 0.8, side: 0.5 });
export const MINE_ROPE_TEXT = Object.freeze({
  ropeDown: (/** @type {number} */ n, /** @type {number} */ depth) => t('mine.ropeDown', 'Rope down to cavern {n} ({depth} m down)', { n, depth }),
  ropeUp: () => t('mine.ropeUp', 'Rope up to the mouth'),
  // BUNNYFALL (2026-12-03, cavern boss): the den's rope (the plan's last hall) is named for Vaskarra
  ropeDen: (/** @type {number} */ depth) => t('mine.ropeDen', "Rope down to Vaskarra's den ({depth} m down)", { depth }),
  ropeDenFallen: () => t('mine.ropeDenFallen', 'Rope down to the den (Vaskarra has fallen)'),
  // BUNNYFALL (2026-12-12, depth tiers): the old Society shaft from the last Upper hall into the den (mineTiers.js)
  ropeShaft: () => t('mine.ropeShaft', "Old Society shaft down to Vaskarra's den"),
});
// how far from a hall's rope up the shaft's rope hangs
const SHAFT_APART_M = 2.5;
const KEY_RE = /^mine:rope:(down|up|shaft):(\d{1,2})$/;

/**
 * @param {{ layout: any, send: (k: string, f: any) => boolean, moveTo: (feet: number[]) => boolean, widowDead?: () => boolean }} deps
 *   `widowDead`: whether Vaskarra has fallen in this mine (the den rope's name says so)
 */
export function createMineRopes({ layout, send, moveTo, widowDead = () => false }) {
  const halls = /** @type {Array<{ s: number, c: number, at: number[], den?: boolean }>} */ (layout?.halls ?? []);
  const field = halls.length ? cavernField(layout) : null;
  const mouthWay = layout?.tunnels?.find((/** @type {any} */ q) => q.from === 'mouth') ?? null;
  const way = mouthWay?.pts ?? [layout?.mouth?.at ?? [0, 0, 0]];
  const second = way[Math.min(1, way.length - 1)];
  const start = [second[0], second[1] + MINE_START_UP_M, second[2]];
  const settle = (/** @type {number[]} */ p) => {
    const y = field ? cavernFloorAt(field, p[0], p[1] + 1.5, p[2]) : null;
    return y === null ? null : [p[0], y, p[2]];
  };
  /** The spot `along` metres down the mouth tunnel, `side` of its middle (in tunnel radii). */
  const onWay = (/** @type {number} */ along, /** @type {number} */ side) => {
    let run = 0;
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], b = way[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (run + l < along && i < way.length - 1) { run += l; continue; }
      const f = l > 0 ? Math.min(1, (along - run) / l) : 0, hx = b[0] - a[0], hz = b[2] - a[2], hl = Math.hypot(hx, hz) || 1;
      const r = (mouthWay?.r ?? 2.4) * side;
      const p = [a[0] + (b[0] - a[0]) * f + (-hz / hl) * r, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + (hx / hl) * r];
      return settle(p) ?? settle([p[0] - (-hz / hl) * r * 0.5, p[1], p[2] - (hx / hl) * r * 0.5]) ?? settle([a[0] + (b[0] - a[0]) * f, p[1], a[2] + (b[2] - a[2]) * f]);
    }
    return settle(way[0]);
  };
  const chamberOf = (/** @type {{ s: number, c: number }} */ h) => layout.sections[h.s]?.chambers[h.c] ?? null;
  const hallSpots = halls.map((h) => settle(h.at) ?? h.at);
  /** The rock's underside over floor spot `p`: how far up it is, or 0 (no field, or no roof within reach). */
  const roofOver = (/** @type {number[]} */ p) => {
    if (!field) return 0;
    for (let d = 0.5; d <= MINE_ROPE_ROOF.most; d += MINE_ROPE_ROOF.step) if (field.sample(p[0], p[1] + d, p[2]) >= 0) return d - MINE_ROPE_ROOF.step / 2;
    return 0;
  };
  const hallUps = halls.map(() => /** @type {number|null} */ (null));
  const upOf = (/** @type {number} */ h) => (hallUps[h] ??= roofOver(hallSpots[h]));

  /** Whether feet stand on one of the hall's floors (see the head). */
  const onFloors = (/** @type {any} */ ch, /** @type {number[]} */ feet) => (ch.floors ?? [{ at: ch.c }]).some((/** @type {any} */ f, /** @type {number} */ k) => {
    if (Math.abs(feet[1] - f.at[1]) > MINE_ROPE_IN_M) return false;
    if (k === 0) return ((feet[0] - ch.c[0]) / ch.rx) ** 2 + ((feet[2] - ch.c[2]) / ch.rz) ** 2 <= 1;
    return Math.hypot(feet[0] - f.at[0], feet[2] - f.at[2]) <= f.r;
  });

  let reached = /** @type {number[]} */ ([]);
  let gone = false;
  const sent = new Set();
  /** @type {Array<{ key: string, kind: 'down'|'up'|'shaft', h: number, at: number[], up?: number }>} */
  let shown = [];
  const shaft = mineDenShaft(layout);
  /** The shaft rope's spot in its hall: beside the rope up, on the floor. */
  const shaftSpot = () => {
    if (!shaft) return null;
    const p = hallSpots[shaft.from];
    return settle([p[0] + SHAFT_APART_M, p[1], p[2]]) ?? settle([p[0] - SHAFT_APART_M, p[1], p[2]]) ?? settle([p[0], p[1], p[2] + SHAFT_APART_M]) ?? p;
  };
  const restand = () => {
    shown = [];
    reached.forEach((h, k) => {
      const at = onWay(MINE_ROPE_ROW.from + MINE_ROPE_ROW.apart * Math.floor(k / 2), MINE_ROPE_ROW.side * (k % 2 ? -1 : 1));
      if (at) shown.push({ key: `mine:rope:down:${h}`, kind: 'down', h, at });
    });
    for (const h of reached) shown.push({ key: `mine:rope:up:${h}`, kind: 'up', h, at: hallSpots[h], up: upOf(h) });
    const sat = shaft && reached.includes(shaft.from) ? shaftSpot() : null;
    if (shaft && sat) shown.push({ key: `mine:rope:shaft:${shaft.from}`, kind: 'shaft', h: shaft.from, at: sat, up: roofOver(sat) });
  };
  const parse = (/** @type {string} */ key) => { const m = KEY_RE.exec(String(key ?? '')); return m ? { kind: m[1], h: Number(m[2]) } : null; };

  return {
    /** Each frame, the body's feet: a hall stood in for the first time is told to the relay. */
    frame(/** @type {number[]} */ feet) {
      if (gone || !Array.isArray(feet)) return;
      halls.forEach((h, i) => {
        if (sent.has(i) || reached.includes(i)) return;
        const ch = chamberOf(h);
        if (!ch || !onFloors(ch, feet)) return;
        if (send('reach', { h: i })) sent.add(i);
      });
    },
    /** The mine is left: nothing more is sent from this set. */
    dispose() { gone = true; shown = []; },
    /** The relay's reached halls. */
    state(/** @type {number[]|undefined} */ r) {
      const next = Array.isArray(r) ? r.filter((h) => Number.isInteger(h) && h >= 0 && h < halls.length) : [];
      if (next.length === reached.length && next.every((h, k) => h === reached[k])) return;
      // A turnover empties it: what was sent belongs to the old mine.
      if (next.length < reached.length) sent.clear();
      reached = next;
      restand();
    },
    shown: () => shown.map((r) => ({ ...r, at: [...r.at] })),
    targets: () => shown.map((r) => ({ key: r.key, aabb: { min: [r.at[0] - 0.5, r.at[1], r.at[2] - 0.5], max: [r.at[0] + 0.5, r.at[1] + 2.4, r.at[2] + 0.5] }, distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE })),
    name(/** @type {string} */ key) {
      const p = parse(key);
      if (!p || !reached.includes(p.h)) return null;
      const depth = Math.max(0, Math.round((layout.mouth?.at?.[1] ?? 0) - halls[p.h].at[1]));
      if (p.kind === 'up') return { title: MINE_ROPE_TEXT.ropeUp() };
      if (p.kind === 'shaft') return shaft?.from === p.h ? { title: MINE_ROPE_TEXT.ropeShaft() } : null;
      if (halls[p.h].den) return { title: widowDead() ? MINE_ROPE_TEXT.ropeDenFallen() : MINE_ROPE_TEXT.ropeDen(depth) };
      return { title: MINE_ROPE_TEXT.ropeDown(p.h + 1, depth) };
    },
    press(/** @type {string} */ key) {
      const p = parse(key);
      if (!p || !reached.includes(p.h)) return false;
      if (p.kind === 'shaft') return !!shaft && shaft.from === p.h && moveTo([...(hallSpots[shaft.to] ?? halls[shaft.to].at)]);
      return moveTo(p.kind === 'up' ? [...start] : [...halls[p.h].at]);
    },
  };
}
