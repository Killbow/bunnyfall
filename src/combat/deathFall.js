// @ts-check
// DEATH FALL (FEEL2): a slain enemy falls over instead of turning into its corpse picture on the spot. At the kill the
// pool hands startDeathFall the body's living batch; a copy of that picture (same record, frame, size and flip) tips
// over about its feet, away from the killer and to one side, as the felled tree does (the billboard shader's uTip,
// PROF4), and lands with a puff of dust. The corpse the pool mints meanwhile waits unseen (holdCorpse) until the body
// lands. The copies draw with the host's own flats (deathFallBatches: the street pool's batches(), the dungeon's mobile
// list); the dust draws in the sprite effects pass (meleeHitFx registerSpriteFxLayer), which also lends the camera's
// right. Off with combat impact (combatFeelOn), which leaves the classic swap.
import { registerSpriteFxLayer } from './meleeHitFx.js';
import { combatFeelOn } from './combatFeel.js';
import { playerDoor } from '../player/playerDoor.js';

export const DEATH_FALL = Object.freeze({
  /** The beat the body stands before it goes, the fall itself, and how long it lies before the corpse takes over. */
  HOLD_S: 0.05, FALL_S: 0.4, LIE_S: 0.07,
  /** How far it tips (radians): nearly flat. */
  ANGLE: 84 * Math.PI / 180,
  /** The fall's way: this much to the screen's side, this much away from the killer. */
  SIDE: 0.75, AWAY: 0.65,
  /** The hit flash the body carries into the fall fades over this. */
  FLASH_S: 0.25,
  /** Dust: the puff's width in metres per sheet pixel, and at most this many falls at once (a sweep through a pack). */
  DUST_M: 0.035, MAX_LIVE: 12,
});

const nowS = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

/** The tip angle `t` seconds after the kill: a beat, then a fall under gravity, then lying flat. @param {number} t */
export function fallAngle(t, hold = DEATH_FALL.HOLD_S, fall = DEATH_FALL.FALL_S) {
  if (!(t > hold)) return 0;
  const u = Math.min(1, (t - hold) / fall);
  return DEATH_FALL.ANGLE * u * u;
}

/** The way a body falls (unit xz): mostly to the screen's side, partly away from the killer. */
export function fallWay(away, camRight, side) {
  let x = camRight[0] * side * DEATH_FALL.SIDE + away[0] * DEATH_FALL.AWAY;
  let z = camRight[2] * side * DEATH_FALL.SIDE + away[1] * DEATH_FALL.AWAY;
  const l = Math.hypot(x, z);
  if (!(l > 1e-6)) { x = camRight[0]; z = camRight[2]; } else { x /= l; z /= l; }
  return [x, z];
}

/** @type {{ renderer: any, batch: any, t0: number, end: number, away: number[], side: number, flash: number, at: number[], k: number }[]} */
const live = [];
/** @type {{ at: number[], t0: number, flip: boolean }[]} */
const dust = [];
let _side = 1;

/**
 * Start a body's fall from its living batch. Returns the time (performance seconds) its corpse may show, or 0 when no
 * fall started (combat impact off, no picture, a body the Morrowind lane stands in 3D).
 * @param {any} renderer @param {any} src the living batch @param {ArrayLike<number> | null} [from] the killer's feet
 * @param {{ dur?: number, ground?: ((at: number[]) => ArrayLike<number> | null) | null }} [o] dur stretches the whole fall
 * (a probe's slow look); ground finds the floor under the body, so one slain mid-leap or a flyer falls from the floor
 */
export function startDeathFall(renderer, src, from = null, o = {}) {
  if (!src?.record || !src.size || src.castOnly || !renderer?.createBillboardBatch || !combatFeelOn()) return 0;
  const at = src.origin ? [src.origin[0], src.origin[1], src.origin[2]] : null;
  if (!at) return 0;
  const g = o.ground?.(at);
  if (g && g[1] < at[1]) at[1] = g[1];   // only ever down, as the corpse lands (corpseMarker floorLanding)
  if (live.length >= DEATH_FALL.MAX_LIVE) finish(live.shift(), false);
  const k = o.dur > 0 ? o.dur / (DEATH_FALL.HOLD_S + DEATH_FALL.FALL_S + DEATH_FALL.LIE_S) : 1;
  const b = renderer.createBillboardBatch(src.archive, src.record, { w: src.size.w, h: src.size.h }, [[0, 0, 0]]);
  b.record = src.record; b.frame = src.frame;
  b.origin = at; b.noShadow = true;
  b.conceal = src.conceal ?? undefined; b.tint = src.tint; b.dye = src.dye;
  const killer = from ?? playerDoor()?.feet?.() ?? null;
  let ax = killer ? at[0] - killer[0] : 0, az = killer ? at[2] - killer[2] : 0;
  const al = Math.hypot(ax, az);
  if (al > 1e-6) { ax /= al; az /= al; } else { ax = 0; az = 0; }
  _side = -_side;
  const t0 = nowS();
  const end = t0 + (DEATH_FALL.HOLD_S + DEATH_FALL.FALL_S + DEATH_FALL.LIE_S) * k;
  live.push({ renderer, batch: b, t0, end, away: [ax, az], side: _side, flash: src.hitFlash || 0.85, at, k });
  return end;
}

/** Keep a freshly minted corpse unseen until its body has landed. @param {any} batch @param {number | null | undefined} until */
export function holdCorpse(batch, until) {
  const wait = (Number(until) || 0) - nowS();
  if (!batch?.size || !(wait > 0)) return;
  const size = batch.size;
  batch.size = { w: 0, h: 0 };
  setTimeout(() => { if (batch.size?.w === 0 && batch.size?.h === 0) batch.size = size; }, Math.ceil(wait * 1000));
}

function finish(f, landed = true) {
  try { f.renderer.destroyBillboardBatch(f.batch); } catch { }
  if (landed && dust.length < DEATH_FALL.MAX_LIVE) dust.push({ at: f.at, t0: nowS(), flip: f.side < 0 });
}

// ---- the dust: a pixel puff painted once into a sheet (8 frames), drawn through the sprite effects pass ----
const DUST_CELL = [40, 24], DUST_FRAMES = 8, DUST_FPS = 16;
const DUST_RAMP = ['#4a4238', '#70675a', '#968b78', '#bdb29c'];
let _dustUrl = /** @type {string | null} */ (null);

/** The dust sheet as a data URL (painted once), or '' with no canvas. */
export function dustSheet() {
  if (_dustUrl !== null || typeof document === 'undefined') return _dustUrl;
  const [cw, ch] = DUST_CELL;
  const c = document.createElement('canvas');
  c.width = cw * DUST_FRAMES; c.height = ch;
  const g = c.getContext('2d');
  if (!g) { _dustUrl = ''; return _dustUrl; }
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const puffs = Array.from({ length: 9 }, (_, i) => ({ dir: (i % 2 ? 1 : -1) * (0.25 + rnd()), up: 0.15 + rnd() * 0.5, r: 3 + rnd() * 3, delay: rnd() * 0.15 }));
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let f = 0; f < DUST_FRAMES; f++) {
    const t = f / (DUST_FRAMES - 1);
    for (const p of puffs) {
      const u = Math.max(0, Math.min(1, (t - p.delay) / (1 - p.delay)));
      const out = 1 - (1 - u) ** 3;   // fast out, slow settle
      const cx = cw / 2 + p.dir * out * cw * 0.42, cy = ch - 2 - p.up * out * ch * 0.7;
      const r = p.r * (0.7 + out * 0.9), fade = 1 - u;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        if (d > 1 || x < 0 || y < 0 || x >= cw || y >= ch) continue;
        if ((bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16 > fade ** 0.6 * (1.45 - d * 0.75)) continue;   // solid at first, dithers away as it settles
        const lit = (y < cy - r * 0.25 ? 1 : 0) + (x < cx ? 1 : 0) + (d < 0.55 ? 1 : 0);
        g.fillStyle = DUST_RAMP[Math.min(3, lit)];
        g.fillRect(f * cw + x, y, 1, 1);
      }
    }
  }
  _dustUrl = c.toDataURL('image/png');
  return _dustUrl;
}

let _rx = 1, _rz = 0;   // the camera's right, flattened, as the last sprite effects pass saw it

/**
 * The falling bodies to draw this frame with the host's own flats (exteriorFoes batches(), the dungeon's mobile list):
 * steps each fall and retires the landed ones. Only one list a mode asks, so a body draws once.
 * @param {any} renderer
 */
export function deathFallBatches(renderer) {
  if (!live.length) return [];
  const now = nowS(), out = [];
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i];
    if (f.renderer !== renderer) continue;
    if (now >= f.end) { live.splice(i, 1); finish(f); continue; }
    const t = (now - f.t0) / f.k;
    const [wx, wz] = fallWay(f.away, [_rx, 0, _rz], f.side);
    f.batch.tip = [wx, wz, Math.max(1e-4, fallAngle(t))];
    f.batch.hitFlash = f.flash * Math.max(0, 1 - t / DEATH_FALL.FLASH_S);
    out.push(f.batch);
  }
  return out;
}

registerSpriteFxLayer((renderer) => {
  const view = renderer?._view;
  if (view) { const rx = -view[0], rz = -view[8], rl = Math.hypot(rx, rz); if (rl > 1e-6) { _rx = rx / rl; _rz = rz / rl; } }
  if (!dust.length) return;
  const now = nowS(), url = dustSheet(), out = [];
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i], frame = Math.floor((now - d.t0) * DUST_FPS);
    if (frame >= DUST_FRAMES) { dust.splice(i, 1); continue; }
    if (url) out.push({ url, cell: DUST_CELL, cols: DUST_FRAMES, rows: 1, frame, pivot: [DUST_CELL[0] / 2, DUST_CELL[1] - 1], m: DEATH_FALL.DUST_M, at: d.at, flip: d.flip });
  }
  if (out.length) renderer.drawSpriteFx?.(out);
});

export const deathFallLive = () => ({ falls: live.length, dust: dust.length });
