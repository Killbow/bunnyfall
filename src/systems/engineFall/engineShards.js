// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the Orrery Heart's shards on screen and on the local player. Every client draws
// every live cast the relay announced (net/engineFall/enginePatterns.js shardsAt, warningOf), for watchers too, and
// judges only its own player's hits, and only while enrolled: someone watching from outside the circle is never hurt.
// One shard (or one slam) hurts once, and overlapping shards in one moment count as one hit (EF_SHARD_GRACE_MS).
import { APP_ROOT } from '../../platform/appRoot.js';
import { shardsAt, warningOf, dangersAt, castEndMs, castFireAt, EF_SHARD_R, EF_SHARD_Y } from '../../net/engineFall/enginePatterns.js';
import { ENGINE_FX_SHEETS } from './engineFxSheets.js';
import { sheetUv } from './engineBoss.js';

export const EF_SHARD_GRACE_MS = 350; // after a hit, touching shards are spent without hurting
export const EF_SAMPLE_MS = 40; // a long frame is judged in steps this short...
export const EF_SAMPLE_GAP_MS = 160; // ...up to this gap; past it (a stalled tab) only the frame's own moment counts
export const EF_SHARD_M = 0.018; // m per art pixel of a flying shard
export const EF_WARN_LIFT = 0.06; // m above the ground: the warnings lie on it

/** A cast's stable key (the relay sends each cast once per sky, the host keeps them by this). @param {any} c */
export const engineCastKey = (c) => `${c.key}:${c.at}:${c.seed}:${c.node}`;

/** A judge's memory: which shards already hurt, the last frame judged, the last hit. */
export const newShardJudge = () => ({ spent: /** @type {Map<string, { end: number, ids: Set<number> }>} */ (new Map()), lastT: /** @type {number | null} */ (null), hitAt: -Infinity });

/**
 * Judge one frame for the local player, in circle metres; `enrolled` is the relay's `me` and not out. A hit means the
 * host takes EF_SHARD_HIT of maximum health.
 * @param {any[]} casts @param {number} now @param {{ x: number, z: number, enrolled: boolean, alive: boolean } | null} me
 * @param {ReturnType<typeof newShardJudge>} [J]
 * @returns {{ hit: boolean }}
 */
export function engineShardsTick(casts, now, me, J = defaultJudge) {
  const from = J.lastT;
  J.lastT = now;
  for (const [k, s] of J.spent) if (s.end < now - 1000) J.spent.delete(k);
  if (!me || !me.enrolled || !me.alive || !Number.isFinite(me.x) || !Number.isFinite(me.z) || !casts?.length) return { hit: false };
  const times = [];
  if (from != null && now > from && now - from <= EF_SAMPLE_GAP_MS) for (let s = from + EF_SAMPLE_MS; s < now; s += EF_SAMPLE_MS) times.push(s);
  times.push(now);
  let hit = false;
  for (const c of casts) {
    if (now < castFireAt(c) - EF_SAMPLE_GAP_MS || (from ?? now) > castEndMs(c)) continue;
    const key = engineCastKey(c);
    for (const s of times) {
      for (const id of touching(c, s, me)) {
        let rec = J.spent.get(key);
        if (!rec) { rec = { end: castEndMs(c), ids: new Set() }; J.spent.set(key, rec); }
        if (rec.ids.has(id)) continue;
        rec.ids.add(id);
        if (s - J.hitAt >= EF_SHARD_GRACE_MS) { hit = true; J.hitAt = s; }
      }
    }
  }
  return { hit };
}
const defaultJudge = newShardJudge();

/** The ids of a cast's dangers touching `p` at `tMs`: a shard's index, or -1 for a slam. */
function touching(/** @type {any} */ c, /** @type {number} */ tMs, /** @type {{ x: number, z: number }} */ p) {
  if (c.key === 'slam') return dangersAt(c, tMs).some((d) => (p.x - d.x) ** 2 + (p.z - d.z) ** 2 <= d.r * d.r) ? [-1] : [];
  const out = [];
  for (const s of shardsAt(c, tMs)) if ((p.x - s.x) ** 2 + (p.z - s.z) ** 2 <= EF_SHARD_R * EF_SHARD_R) out.push(s.i);
  return out;
}

const fxUrl = (/** @type {string} */ name) => new URL(`art/bunnyfall-engine/fx/${name}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;
const SHARD_URL = fxUrl('shard'), WARNING_URL = fxUrl('warning'); // built once

/**
 * The quads for every live shard and ground warning (render/engineHeartPass.js), seen by everyone near.
 * @param {any[]} casts @param {number} now @param {number[]} heart @param {ArrayLike<number>} view
 * @param {(x: number, z: number) => number} groundAt world ground height, NaN when unknown
 */
export function engineShardQuads(casts, now, heart, view, groundAt) {
  const out = [];
  if (!casts?.length || !heart) return out;
  const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]];
  const S = ENGINE_FX_SHEETS.shard, W = ENGINE_FX_SHEETS.warning;
  const hw = (S.cell[0] / 2) * EF_SHARD_M, hh = (S.cell[1] / 2) * EF_SHARD_M;
  const ground = groundCache(heart, groundAt);
  const wf = Math.floor((now / 1000) * W.fps) % W.frames, wuv = sheetUv(W, wf), wk = W.cell[0] / 2 / 30; // the disc's rim is 30 px out
  for (const c of casts) {
    if (now < c.at || now > castEndMs(c) + 200) continue;
    for (const w of warningOf(c, now) ?? []) {
      const y = ground(w.x, w.z) + EF_WARN_LIFT, r = w.r * wk;
      out.push({ url: WARNING_URL, c: [heart[0] + w.x, y, heart[2] + w.z], ax: [r, 0, 0], ay: [0, 0, -r], uv: wuv, mode: 'alpha' });
    }
    for (const s of shardsAt(c, now)) {
      const f = (Math.floor((now / 1000) * S.fps) + s.i * 7) % S.frames, y = ground(s.x, s.z) + EF_SHARD_Y;
      out.push({ url: SHARD_URL, c: [heart[0] + s.x, y, heart[2] + s.z], ax: [right[0] * hw, right[1] * hw, right[2] * hw], ay: [up[0] * hh, up[1] * hh, up[2] * hh], uv: sheetUv(S, f), mode: 'alpha' });
    }
  }
  return out;
}

/** Ground heights round the heart, read once per metre cell. */
function groundCache(/** @type {number[]} */ heart, /** @type {(x: number, z: number) => number} */ groundAt) {
  const key = `${heart[0]},${heart[1]},${heart[2]}`;
  if (cache.key !== key) { cache.key = key; cache.map.clear(); }
  return (/** @type {number} */ x, /** @type {number} */ z) => {
    const ix = Math.round(x), iz = Math.round(z), k = ix * 1000 + iz;
    let y = cache.map.get(k);
    if (y === undefined) {
      const g = groundAt(heart[0] + ix, heart[2] + iz);
      y = Number.isFinite(g) ? g : heart[1];
      if (Number.isFinite(g)) cache.map.set(k, y);
    }
    return y;
  };
}
const cache = { key: '', map: /** @type {Map<number, number>} */ (new Map()) };
