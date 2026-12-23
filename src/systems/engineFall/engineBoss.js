// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the Orrery Heart on screen, drawn from the relay's state (`st`: bp, ba, sky,
// sp, ha, hp, mx). Its layers (public/art/bunnyfall-engine/, made by tools/engineBossArt.mjs) are quads in
// render/engineHeartPass.js: the core and its cage face the camera, the two rings turn in 3D around it carrying the
// red nodes. It bursts out of the crater and slams (`arrive`), hangs out of reach throwing patterns (`sky`), crashes
// with its rings laid on the ground and its cage open (`crash`), hops between four ground spots folding its rings to a
// point (`ground`) and cools into cinders (`fallen`). Effects are pixelfx sheets (public/art/bunnyfall-engine/fx/).
// The pure pieces (look, slam push, theme, bar) are exported for tools/engineClient.test.mjs.
import { APP_ROOT } from '../../platform/appRoot.js';
import { EF_BOSS_PHASES, EF_ARRIVE_MS, EF_HOP_MS, EF_RISE_AT } from '../../net/engineFall/engineBossLaw.js';
import { EF_CIRCLE_R } from '../../net/engineFall/engineFallLaw.js';
import { nodeAt, castFireAt, dangersAt, EF_SHARD_Y, EF_NODES } from '../../net/engineFall/enginePatterns.js';
import { ENGINE_FX_SHEETS } from './engineFxSheets.js';
import { t } from '../../ui/textManager.js';

export const EF_SKY_LIFT = 6.5; // m: the core's centre above the ground in the sky
export const EF_LOW_LIFT = 1.7; // m: on the ground (crash, ground)
export const EF_SPOT_R = 10; // m: the four ground spots, spot k towards node 2k
export const EF_RISE_MS = 1200;
export const EF_DROP_MS = 600; // the crash's fall before it lands
export const EF_FOLD_MS = 450; // the rings fold this long before a hop and open this long after it
export const EF_FELL_MS = 3500; // the fallen Heart sinks and fades
export const EF_THEME_M = 120; // the music is heard within this
export const EF_PUSH_MS = 450; // the slam's push slides the player out over this
export const EF_BAR_KEEP_MS = 4000;
export const EF_CORE_M = 1.6; // half the core picture, m
export const EF_RING_M = 2.6; // half a ring picture, m
export const EF_BODY = Object.freeze({ height: 3.4, radius: 1.4 });
const NODE_ON_RING = 0.86; // a node sits this share of the ring picture's half out (tools/engineBossArt.mjs ring band)

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const smooth = (v) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
const easeOut = (v) => 1 - (1 - clamp01(v)) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;

/** Where ground spot `sp` stands, in circle metres. @param {number} sp */
export function engineSpotAt(sp) {
  const a = ((((sp | 0) % 4) + 4) % 4) * (Math.PI / 2);
  return { x: EF_SPOT_R * Math.cos(a), z: EF_SPOT_R * Math.sin(a) };
}

/** The phase name of a state's `bp`, or null while there is no boss. @param {any} st */
export const engineBossPhase = (st) => (st && Number.isInteger(st.bp) ? EF_BOSS_PHASES[st.bp] ?? null : null);

/** When the arrival slam lands, or null if this state cannot say (it is past). @param {any} st */
export function engineSlamAt(st) {
  const ph = engineBossPhase(st);
  if (ph === 'arrive') return st.ba + EF_ARRIVE_MS;
  if (ph === 'sky' && st.sky === 1) return st.ba; // the first sky starts on the slam
  return null;
}

/**
 * How the Heart looks at `now`. `memo` is the drawer's own: where it last stood (`x`, `z`) and when it was first seen
 * fallen (`fellAt`, set here). Positions are circle metres; `lift` the core's centre above the ground; `cage` 0 shut to
 * 1 open; `flat` 0 upright rings to 1 laid down; `fold` 1 whole to 0 folded to a point; `alpha` 1 to 0 as it fades.
 * @param {any} st
 * @param {number} now
 * @param {{ x?: number, z?: number, fellAt?: number | null }} [memo]
 */
export function engineBossLook(st, now, memo = {}) {
  const ph = engineBossPhase(st);
  if (!ph) return null;
  const since = now - st.ba;
  const base = { phase: ph, x: 0, z: 0, lift: EF_SKY_LIFT, cage: 0, flat: 0, fold: 1, alpha: 1, spin: 1, hurt: false, landAt: /** @type {number | null} */ (null) };
  if (ph !== 'fallen') memo.fellAt = null;
  if (ph === 'arrive') {
    const k = since / EF_ARRIVE_MS, top = EF_SKY_LIFT + 2;
    // out of the crater fast, a breath at the top, then down onto the ground: the slam
    base.lift = k < 0.55 ? lerp(-1.5, top, easeOut(k / 0.55)) : lerp(top, EF_LOW_LIFT, clamp01((k - 0.55) / 0.45) ** 2);
    base.spin = 2.2; base.landAt = st.ba + EF_ARRIVE_MS;
  } else if (ph === 'sky') {
    const from = st.sky > 1 ? engineSpotAt(st.sp) : { x: 0, z: 0 }, k = smooth(since / EF_RISE_MS);
    base.x = lerp(from.x, 0, k); base.z = lerp(from.z, 0, k);
    base.lift = lerp(EF_LOW_LIFT, EF_SKY_LIFT, k);
    base.spin = 1.6;
    if (st.sky === 1) base.landAt = st.ba; // the arrival slam, if the sky's state came before the clock reached it
  } else if (ph === 'crash') {
    const k = since / EF_DROP_MS;
    base.lift = k < 1 ? lerp(EF_SKY_LIFT, EF_LOW_LIFT, clamp01(k) ** 2) : EF_LOW_LIFT;
    base.flat = smooth((since - EF_DROP_MS) / 400);
    base.cage = smooth((since - EF_DROP_MS - 150) / 500);
    base.spin = 0.25; base.hurt = true; base.landAt = st.ba + EF_DROP_MS;
  } else if (ph === 'ground') {
    const at = engineSpotAt(st.sp);
    base.x = at.x; base.z = at.z; base.lift = EF_LOW_LIFT; base.cage = 1; base.spin = 0.5; base.hurt = true;
    const opening = (now - st.ha) / EF_FOLD_MS, closing = (st.ha + EF_HOP_MS - now) / EF_FOLD_MS;
    base.fold = Math.min(smooth(opening), smooth(closing));
  } else {
    memo.fellAt ??= now;
    const k = (now - memo.fellAt) / EF_FELL_MS;
    base.x = memo.x ?? 0; base.z = memo.z ?? 0;
    base.lift = lerp(EF_LOW_LIFT, 0.4, smooth(k)); base.cage = 1; base.flat = 1; base.spin = 0;
    base.alpha = 1 - smooth((k - 0.4) / 0.6);
  }
  if (ph !== 'fallen') { memo.x = base.x; memo.z = base.z; }
  return base;
}

/**
 * The slam's push: straight out from the centre to `r`, for a fighter nearer than that. Null when nothing moves. A
 * fighter on the very centre goes out along `yaw`.
 * @param {number} x @param {number} z @param {number} [r] @param {number} [yaw]
 */
export function engineSlamPush(x, z, r = EF_CIRCLE_R - 1, yaw = 0) {
  const d = Math.hypot(x, z);
  if (!(d < r)) return null;
  const ux = d > 1e-3 ? x / d : Math.sin(yaw), uz = d > 1e-3 ? z / d : Math.cos(yaw);
  return { x: ux * r, z: uz * r };
}
/** Where a push from `from` to `to` has the body at `k` (0..1 of EF_PUSH_MS): fast out, slow in. */
export const enginePushAt = (/** @type {{x:number,z:number}} */ from, /** @type {{x:number,z:number}} */ to, /** @type {number} */ k) => ({ x: lerp(from.x, to.x, easeOut(k)), z: lerp(from.z, to.z, easeOut(k)) });

/**
 * Whether the fight's theme should play: from the arrival slam until the Heart falls or the fall is decided, within
 * EF_THEME_M of the circle.
 * @param {{ st: any, phase: string, now: number, d: number, slamAt: number | null }} s
 */
export function engineThemeWanted({ st, phase, now, d, slamAt }) {
  const ph = engineBossPhase(st);
  if (phase !== 'boss' || !ph || ph === 'fallen' || !(d <= EF_THEME_M)) return false;
  if (ph === 'arrive') return slamAt != null && now >= slamAt;
  return true;
}

export const EF_BOSS_TEXT = Object.freeze({
  name: () => t('engineFall.boss.name', 'The Orrery Heart'),
  arrive: () => t('engineFall.boss.arrive', 'It bursts from the star'),
  sky: () => t('engineFall.boss.sky', 'Out of reach. Dodge the shards'),
  crash: () => t('engineFall.boss.crash', 'The cage is open. Strike!'),
  ground: () => t('engineFall.boss.ground', 'It hops around the circle. Strike!'),
  fallen: () => t('engineFall.boss.fallen', 'The Heart is still'),
  reach: () => t('engineFall.boss.reach', 'Out of reach'),
  fighters: (n) => t('engineFall.tracker.fighters', '{n, plural, =0 {Nobody in the circle} one {1 fighter in the circle} other {# fighters in the circle}}', { n }),
});

/**
 * The health bar (ui/gateBossBar.js) from the relay's state; null once it has faded after the fall.
 * @param {any} st @param {number} now @param {number | null} fellAt
 */
export function engineBossBarModel(st, now, fellAt = null) {
  const ph = engineBossPhase(st);
  if (!ph) return null;
  const fallen = ph === 'fallen', gone = fallen && fellAt != null ? now - fellAt : 0;
  if (gone > EF_BAR_KEEP_MS) return null;
  const frac = fallen ? 0 : st.mx > 0 ? clamp01(st.hp / st.mx) : 1;
  const hurts = ph === 'crash' || ph === 'ground';
  return {
    theme: '', ringCss: '#ff5a3c', name: EF_BOSS_TEXT.name(), title: EF_BOSS_TEXT[/** @type {'sky'} */ (ph)](), epithet: '', epithetColor: null, marksView: null, trials: '',
    frac, marks: [...EF_RISE_AT], phase: 1 + EF_RISE_AT.filter((m) => frac <= m).length, spent: EF_RISE_AT.map((m) => frac <= m),
    warded: !fallen && !hurts, wardedText: EF_BOSS_TEXT.reach(), fallen, fallenText: EF_BOSS_TEXT.fallen(), callout: null, wrath: null, wrathNear: false,
    fighters: st.nf | 0, fightersLine: EF_BOSS_TEXT.fighters(st.nf | 0), host: null, reckonIn: null,
    alpha: fallen ? Math.round(clamp01(1 - (gone - EF_BAR_KEEP_MS * 0.7) / (EF_BAR_KEEP_MS * 0.3)) * 20) / 20 : 1, now, low: frac > 0 && frac < 0.2,
  };
}

/** Is node `k` lit by a cast at `now`: from its cast's start until a little after it fires. @param {any[]} casts @param {number} now */
export function engineLitNodes(casts, now) {
  const lit = new Array(EF_NODES).fill(false);
  for (const c of casts ?? []) if (now >= c.at && now < castFireAt(c) + 300) lit[((c.node | 0) % EF_NODES + EF_NODES) % EF_NODES] = true;
  return lit;
}

// ---- drawing --------------------------------------------------------------------------------------------------------

// Every picture's URL, built once.
const artUrl = (/** @type {string} */ name) => new URL(`art/bunnyfall-engine/${name}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;
const ART_URLS = Object.freeze(Object.fromEntries(['core', 'cage-open', 'cage-closed', 'ring-a', 'ring-b', 'node-dim', 'node-lit'].map((n) => [n, artUrl(n)])));
const FX_URLS = Object.freeze(Object.fromEntries(Object.keys(ENGINE_FX_SHEETS).map((n) => [n, artUrl(`fx/${n}`)])));
const ART = (/** @type {string} */ name) => ART_URLS[name];
const FX = (/** @type {string} */ name) => FX_URLS[name];
const GLOW_TINT = Object.freeze([1, 0.35, 0.25, 1]);

/** The picture rectangle of frame `f` of a sheet. @param {{ cell: number[], cols: number, frames: number }} d @param {number} f */
export function sheetUv(d, f) {
  const rows = Math.ceil(d.frames / d.cols), col = f % d.cols, row = Math.floor(f / d.cols);
  return [col / d.cols, row / rows, (col + 1) / d.cols, (row + 1) / rows];
}

/**
 * The Heart's drawer: keeps its effects and memory, and lays out its quads for the pass each frame.
 * @param {{ groundAt: (x: number, z: number) => number }} o
 */
export function createEngineBoss({ groundAt }) {
  const memo = { x: 0, z: 0, fellAt: /** @type {number | null} */ (null) };
  /** @type {Array<{ name: string, at: number[], t0: number, m: number, mode: 'alpha' | 'add' }>} */ const fx = [];
  const said = new Set();
  let last = /** @type {any} */ (null), lastSpot = /** @type {{x:number,z:number} | null} */ (null), cooled = false;

  /** A one-shot sheet at a world point. @param {string} name @param {number[]} at @param {number} m @param {number} t0 @param {'alpha'|'add'} [mode] */
  function play(name, at, m, t0, mode = 'alpha') { if (fx.length < 48) fx.push({ name, at: [...at], t0, m, mode }); }
  const once = (/** @type {string} */ key) => { if (said.has(key)) return false; said.add(key); if (said.size > 256) said.clear(); return true; };

  /** Upright billboard axes for a sheet cell, its pivot on `at`. */
  function sheetQuad(/** @type {string} */ name, /** @type {number[]} */ at, /** @type {number} */ m, /** @type {number} */ f, /** @type {number[]} */ right, /** @type {'alpha'|'add'} */ mode) {
    const d = ENGINE_FX_SHEETS[/** @type {'slam'} */ (name)], hw = (d.cell[0] / 2) * m, hh = (d.cell[1] / 2) * m;
    const ox = (d.cell[0] / 2 - d.pivot[0]) * m, oy = (d.pivot[1] - d.cell[1] / 2) * m;
    return { url: FX(name), c: [at[0] + right[0] * ox, at[1] + oy, at[2] + right[2] * ox], ax: [right[0] * hw, 0, right[2] * hw], ay: [0, hh, 0], uv: sheetUv(d, f), mode };
  }

  return {
    memo,
    /** Forget everything (a new fall, or the boss gone). */
    reset() { fx.length = 0; said.clear(); last = null; lastSpot = null; cooled = false; memo.x = 0; memo.z = 0; memo.fellAt = null; },
    /** Where the Heart is now, its body for blows (world), or null. */
    look: (/** @type {any} */ st, /** @type {number} */ now) => engineBossLook(st, now, memo),
    /**
     * The quads for this frame.
     * @param {any} st @param {number} now @param {number[]} heart @param {ArrayLike<number>} view @param {any[]} casts
     */
    quads(st, now, heart, view, casts) {
      const out = [];
      const L = engineBossLook(st, now, memo);
      const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]];
      const rl = Math.hypot(right[0], right[2]) || 1, flatRight = [right[0] / rl, 0, right[2] / rl];
      const gy = (/** @type {number} */ x, /** @type {number} */ z) => { const y = groundAt(heart[0] + x, heart[2] + z); return Number.isFinite(y) ? y : heart[1]; };
      if (L) {
        const ph = L.phase, g = gy(L.x, L.z), C = [heart[0] + L.x, g + L.lift, heart[2] + L.z];
        // the moments: the arrival slam, the crash landing, a hop's fold and opening, the cooling
        if (L.landAt != null && now >= L.landAt && now - L.landAt < 1500 && once(`land:${L.landAt}`)) play('slam', [C[0], g, C[2]], ph === 'crash' ? 0.05 : 0.075, L.landAt);
        if (ph === 'ground') {
          const hop = st.ha + EF_HOP_MS;
          if (now >= hop - EF_FOLD_MS && once(`fold:${hop}`)) play('fold', [C[0], C[1] - 1, C[2]], 0.03, now, 'add');
          if (lastSpot && (lastSpot.x !== L.x || lastSpot.z !== L.z) && once(`open:${st.ha}`)) play('fold', [C[0], C[1] - 1, C[2]], 0.03, now, 'add');
        }
        if (ph === 'fallen' && !cooled) {
          cooled = true;
          for (let k = 0; k < EF_NODES; k++) {
            const a = (k / EF_NODES) * Math.PI * 2;
            play('cinders', [C[0] + Math.cos(a) * 2.2, gy(L.x + Math.cos(a) * 2.2, L.z + Math.sin(a) * 2.2), C[2] + Math.sin(a) * 2.2], 0.03, now + k * 120);
          }
        }
        if (ph !== 'fallen') cooled = false;
        lastSpot = ph === 'ground' ? { x: L.x, z: L.z } : null;
        if (L.alpha > 0.02 && L.fold > 0.02) {
          const s = L.fold, tint = [1, 1, 1, L.alpha], mode = L.alpha < 0.99 ? /** @type {'alpha'} */ ('alpha') : undefined;
          // the core and its cage face the camera
          out.push({ url: ART('core'), c: C, ax: scale(right, EF_CORE_M * s), ay: scale(up, EF_CORE_M * s), tint, mode });
          out.push({ url: ART(L.cage >= 0.5 ? 'cage-open' : 'cage-closed'), c: C, ax: scale(right, EF_CORE_M * s * (1 + 0.08 * L.cage)), ay: scale(up, EF_CORE_M * s), tint, mode });
          out.push({ url: ART('node-lit'), c: C, ax: scale(right, (1.2 + 0.8 * L.cage) * s), ay: scale(up, (1.2 + 0.8 * L.cage) * s), tint: [GLOW_TINT[0], GLOW_TINT[1], GLOW_TINT[2], (0.45 + 0.25 * Math.sin(now / 180)) * L.alpha], mode: 'add' });
          // two crossed rings, spinning; laid down they lie on the ground round it, wider
          const lit = engineLitNodes(casts, now);
          for (const r of [0, 1]) {
            const th = (r ? -0.8 : 1) * L.spin * (now / 1000) + (r ? Math.PI / 2 : 0);
            const tilt = lerp(r ? -0.5 : 0.5, Math.PI / 2, L.flat);
            const u = [Math.cos(th), 0, Math.sin(th)], side = [-Math.sin(th), 0, Math.cos(th)];
            const v = [side[0] * Math.sin(tilt), Math.cos(tilt), side[2] * Math.sin(tilt)];
            const R = EF_RING_M * s * (1 + 0.35 * L.flat), c = [C[0], lerp(C[1], g + 0.12, L.flat), C[2]];
            out.push({ url: ART(r ? 'ring-b' : 'ring-a'), c, ax: scale(u, R), ay: scale(v, R), tint, mode });
            for (let j = 0; j < EF_NODES / 2; j++) {
              const k = j * 2 + r, a = (j / (EF_NODES / 2)) * Math.PI * 2 + (r ? Math.PI / 4 : 0), rr = R * NODE_ON_RING;
              const p = [c[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * rr, c[1] + v[1] * Math.sin(a) * rr, c[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * rr];
              const n = lit[k] && ph !== 'fallen' ? 0.32 : 0.2;
              out.push({ url: ART(lit[k] && ph !== 'fallen' ? 'node-lit' : 'node-dim'), c: p, ax: scale(right, n * s), ay: scale(up, n * s), tint, mode: lit[k] && ph !== 'fallen' ? 'add' : mode });
            }
          }
          // a lit node also burns where its shards leave from, low across the ground
          for (let k = 0; k < EF_NODES; k++) {
            if (!lit[k] || ph === 'fallen') continue;
            const n = nodeAt(k), y = gy(n.x, n.z) + EF_SHARD_Y, pulse = 0.45 + 0.15 * Math.sin(now / 60);
            out.push({ url: ART('node-lit'), c: [heart[0] + n.x, y, heart[2] + n.z], ax: scale(right, pulse), ay: scale(up, pulse), tint: [1, 1, 1, 1], mode: 'add' });
          }
        }
      }
      // each slam lands with a shockwave where its warning lay
      for (const c of casts ?? []) {
        if (c.key !== 'slam') continue;
        const fire = castFireAt(c), disc = dangersAt(c, fire)[0];
        if (disc && now >= fire && now - fire < 1000 && once(`slam:${c.at}:${c.seed}`)) play('slam', [heart[0] + disc.x, gy(disc.x, disc.z), heart[2] + disc.z], (2 * disc.r) / 200, fire);
      }
      // the effects, each its sheet's frame at this moment
      for (let i = fx.length - 1; i >= 0; i--) {
        const e = fx[i], d = ENGINE_FX_SHEETS[/** @type {'slam'} */ (e.name)], f = Math.floor(((now - e.t0) / 1000) * d.fps);
        if (f >= d.frames) { fx.splice(i, 1); continue; }
        if (f < 0) continue;
        out.push(sheetQuad(e.name, e.at, e.m, f, flatRight, e.mode));
      }
      last = L;
      return out;
    },
    /** The body a blow meets (world), while the relay takes blows; null otherwise. @param {any} st @param {number} now @param {number[] | null} heart */
    body(st, now, heart) {
      const L = engineBossLook(st, now, memo);
      if (!L || !L.hurt || L.fold < 0.3 || !heart) return null;
      const y = groundAt(heart[0] + L.x, heart[2] + L.z), g = Number.isFinite(y) ? y : heart[1];
      return { feet: [heart[0] + L.x, g, heart[2] + L.z], height: EF_BODY.height, radius: EF_BODY.radius };
    },
    fellAt: () => memo.fellAt,
    state: () => ({ look: last, fx: fx.length }),
  };
}

const scale = (/** @type {number[]} */ v, /** @type {number} */ k) => [v[0] * k, v[1] * k, v[2] * k];
