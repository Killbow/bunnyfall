// @ts-check
// BUNNYFALL CHALK: words players chalk on walls and floors, seen by everyone in the room. A mark is kept on the account
// service by the relay room its writer stood in, its spot in that room's wire frame, and drawn here as a decal on the surface
// through the same wire-to-scene mapping the peers use. Made and ticked by writtenWorld.js; drawn by drawChalk.
import { writeDecalQuad, DECAL_FLOATS } from '../combat/bloodDecals.js';
import { toColor32 } from '../formats/color32Order.js';
import { chalkImage } from './chalkArt.js';

export const CHALK_REFRESH_MS = 10_000;
export const CHALK_DRAW_M = 60;
export const CHALK_DRAWN_MAX = 60;
const LIFT = 0.012;
const UP = [0, 1, 0];

const sub = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (/** @type {number[]} */ v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : null; };

/** Which way is up on the writing: the world's up on a wall; on a floor away from the writer, on a ceiling toward them. */
export function chalkFrame(/** @type {number[]} */ n, /** @type {number} */ turn) {
  const fwd = [Math.sin(turn), 0, Math.cos(turn)];
  const hint = Math.abs(n[1]) < 0.7 ? UP : n[1] > 0 ? fwd : [-fwd[0], 0, -fwd[2]];
  // The scene is left-handed as the eye sees it: n x hint is the reader's right (checked on screen in a live client).
  const right = unit(cross(n, hint)) ?? unit(cross(n, [0, 0, 1])) ?? [1, 0, 0];
  return { right, up: cross(right, n) };
}

/** The distance along a ray to a mark's quad, or null. */
export function rayQuad(/** @type {number[]} */ eye, /** @type {number[]} */ dir, /** @type {{ centre: number[], n: number[], right: number[], up: number[], w: number, h: number }} */ q) {
  const den = dot(dir, q.n);
  if (Math.abs(den) < 1e-6) return null;
  const t = dot(sub(q.centre, eye), q.n) / den;
  if (!(t > 0)) return null;
  const p = sub([eye[0] + dir[0] * t, eye[1] + dir[1] * t, eye[2] + dir[2] * t], q.centre);
  return Math.abs(dot(p, q.right)) <= q.w / 2 && Math.abs(dot(p, q.up)) <= q.h / 2 ? t : null;
}

/** @param {{ renderer: any, api: any, now?: () => number, art?: typeof chalkImage }} deps */
export function createChalk({ renderer, api, now = () => Date.now(), art = chalkImage }) {
  /** @type {Array<any>} */
  let marks = [];
  let roomKey = '', fetchedAt = -Infinity, fetching = false, staff = false, gen = 0;
  /** @type {string[]} */
  let rooms = [];

  const free = (/** @type {any} */ m) => {
    if (m.batch) { try { renderer?.destroyDecalBatch?.(m.batch); } catch { } m.batch = null; }
    if (m.tex) { try { renderer?.releaseTexture?.('chalk', m.id); } catch { } m.tex = null; }
    m.drawn = null; m.asked = false;
  };
  const clear = () => { for (const m of marks) free(m); marks = []; };

  async function fetchHere(/** @type {number[]|null} */ at) {
    if (fetching || !rooms.length) return;
    fetching = true;
    const g = gen;
    try {
      const r = await api.chalkHere(rooms, at ?? [0, 0, 0]);
      if (g !== gen) return;
      fetchedAt = now();
      if (!r?.ok) return;
      staff = !!r.data.staff;
      const keep = new Map(marks.map((m) => [m.id, m]));
      const next = [];
      for (const d of r.data.marks ?? []) {
        if (!Number.isSafeInteger(d?.id) || !Array.isArray(d.pos) || !Array.isArray(d.n) || typeof d.text !== 'string') continue;
        const was = keep.get(d.id);
        keep.delete(d.id);
        if (was && was.text === d.text) { Object.assign(was, { hidden: d.hidden, mine: d.mine, name: d.name }); next.push(was); continue; }
        if (was) free(was);
        next.push({ ...d, batch: null, tex: null, size2: null, asked: false, quad: null, drawn: null, near: false });
      }
      for (const m of keep.values()) free(m);
      marks = next;
    } finally { fetching = false; }
  }

  function paint(/** @type {any} */ m) {
    if (m.asked || !renderer?.uploadTexture) return;
    m.asked = true;
    void art({ text: m.text, colour: m.colour, size: m.size, seed: m.id }).then((pic) => {
      if (!pic || !marks.includes(m)) return;
      try {
        m.tex = renderer.uploadTexture('chalk', m.id, toColor32(pic.image), { mips: false, smooth: true, variant: '' });
        m.size2 = { w: pic.w, h: pic.h };
      } catch { m.tex = null; }
    }, () => { m.asked = false; });
  }

  function place(/** @type {any} */ m, /** @type {(p: number[]) => number[]} */ toScene) {
    const at = toScene(m.pos);
    if (!Array.isArray(at) || !at.every(Number.isFinite)) return null;
    // The normal and the turn are kept in the scene's axes: every room's wire frame is the scene's shifted and scaled.
    const n = m.n;
    const { right, up } = chalkFrame(n, m.turn);
    return { centre: [at[0] + n[0] * LIFT, at[1] + n[1] * LIFT, at[2] + n[2] * LIFT], n, right, up };
  }

  // `rise` lifts a mark on the ground over the snow layer, which writes depth (as the foes' telegraphs are lifted).
  function draw1(/** @type {any} */ m, /** @type {any} */ q, rise = 0) {
    if (!m.tex || !m.size2) return;
    if (!m.batch) { try { m.batch = renderer.createDecalBatch(1); } catch { m.batch = null; return; } }
    const lift = q.n[1] > 0.7 ? rise : 0;
    const key = `${q.centre.map((v) => v.toFixed(3)).join(',')}:${lift.toFixed(3)}`;
    if (m.drawn === key) return;
    m.drawn = key;
    const floats = new Float32Array(DECAL_FLOATS);
    const at = [q.centre[0], q.centre[1] + lift, q.centre[2]];
    writeDecalQuad(floats, 0, { pos: at, size: m.size2.h, stretch: m.size2.w / m.size2.h, right: q.right, up: q.up, wet: 0 });
    renderer.writeDecalSlot?.(m.batch, 0, floats);
  }

  /**
   * Each frame: follow the rooms, refresh now and then, lay the nearest marks.
   * @param {string[]} here the rooms whose marks show (the first is the one written to) @param {(p: number[]) => number[]} toScene
   * @param {number[]|null} eye @param {number[]|null} wireAt the reader's place in the wire frame
   */
  function sync(here, toScene, eye, wireAt) {
    const key = here.join('|');
    if (key !== roomKey) { gen++; clear(); roomKey = key; rooms = here.slice(); fetchedAt = -Infinity; staff = false; }
    if (!rooms.length) return;
    if (now() - fetchedAt > CHALK_REFRESH_MS) void fetchHere(wireAt);
    const near = [];
    for (const m of marks) {
      m.quad = place(m, toScene);
      if (m.quad && m.size2) Object.assign(m.quad, m.size2);
      const d = m.quad && eye ? Math.hypot(m.quad.centre[0] - eye[0], m.quad.centre[1] - eye[1], m.quad.centre[2] - eye[2]) : Infinity;
      if (d <= CHALK_DRAW_M) near.push({ m, d }); else if (m.batch || m.tex) free(m);
    }
    near.sort((a, b) => a.d - b.d);
    for (const m of marks) m.near = false;
    near.forEach(({ m }, i) => { if (i >= CHALK_DRAWN_MAX) { free(m); return; } paint(m); m.near = true; });
  }

  function draw(/** @type {any} */ r) {
    const rise = Number(r._snowRise) > 0 ? Number(r._snowRise) : 0;   // this frame's snow layer (renderer.js drawSnow)
    let n = 0;
    for (const m of marks) {
      if (!m.near || !m.quad) continue;
      draw1(m, m.quad, rise);
      if (m.batch && m.tex && m.drawn) { (r.drawDecalPicture ?? r.drawDecals).call(r, m.batch, m.tex); n++; }
    }
    return n;
  }

  /** The mark under the crosshair within reach, nearer than any wall. */
  function pick(/** @type {number[]} */ eye, /** @type {number[]} */ dir, /** @type {number} */ reach, /** @type {(e: number[], d: number[], m: number) => number} */ wall) {
    let best = null, bestD = reach;
    for (const m of marks) {
      if (!m.quad?.w) continue;
      const d = rayQuad(eye, dir, m.quad);
      if (d != null && d <= bestD) { best = m; bestD = d; }
    }
    if (!best) return null;
    const w = wall(eye, dir, bestD);
    return Number.isFinite(w) && w < bestD - 0.1 ? null : best;
  }

  return {
    sync, draw, pick, refresh: () => { fetchedAt = -Infinity; }, staff: () => staff, list: () => marks.slice(), rooms: () => rooms.slice(),
    forget: (/** @type {number} */ id) => { const m = marks.find((x) => x.id === id); if (m) { free(m); marks = marks.filter((x) => x !== m); } },
    destroy: () => { gen++; clear(); rooms = []; roomKey = ''; },
  };
}

/** @type {Set<any>} */
const live = new Set();
/** Registers a chalk store for the hosts' decal pass; returns the unregister. */
export const showChalk = (/** @type {any} */ c) => { live.add(c); return () => live.delete(c); };
/** Called by each host beside its blood marks: draws the room's chalk. */
export function drawChalk(/** @type {any} */ renderer) {
  if (!renderer?.drawDecals) return 0;
  let n = 0;
  for (const c of live) { try { n += c.draw(renderer); } catch { } }
  return n;
}
