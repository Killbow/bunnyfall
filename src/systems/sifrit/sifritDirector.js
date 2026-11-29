// @ts-check
// SIFRIT'S DIRECTOR: plays the script (sifritScript.js) in her court. While a living Sifrit has someone in sight, it starts each
// mechanic in turn, shows its zones with the ground telegraph the foes' blows use, lands them on the local player, and plays her
// pixel effects where they fall. Every client in the court plays its own copy from the moment it first sees her, and judges only
// its own player.
import { setLiveBlow } from '../../ai/foeBlows.js';
import { tacticsNow } from '../../ai/tacticsClock.js';
import { sifritFxSpawn } from './sifritFx.js';
import { SIFRIT_ID } from './sifritLaw.js';
import { ARENA_R } from './sifritArenaLaw.js';
import { inZone, scriptStep, SIFRIT_GAP_S } from './sifritScript.js';

const RED = Object.freeze([0.66, 0.22, 0.98]);

/** The telegraph a zone stands as on the floor: the foe blows' own shapes. @param {any} z @param {number} y @param {number} start @param {number} land */
export function zoneBlow(z, y, start, land) {
  const base = { origin: [z.at[0], y, z.at[1]], yaw: z.yaw ?? 0, start, land, mult: 1, color: z.color ?? RED, guard: 'poise' };
  if (z.shape === 'circle') return { ...base, kind: 'slam', technique: true, r: z.r, ahead: 0 };
  if (z.shape === 'arena') return { ...base, kind: 'slam', technique: true, r: ARENA_R + 1, ahead: 0, origin: [z.at[0], y, z.at[1]] };
  if (z.shape === 'donut') return { ...base, kind: 'ring', dim: { rIn: z.rIn, rOut: Math.min(z.rOut, ARENA_R * 1.6) } };
  if (z.shape === 'cone') return { ...base, kind: 'sweep', dim: { r: z.r, halfArc: z.halfArc } };
  return { ...base, kind: 'lunge', dim: { len: z.len, halfW: z.halfW } };
}

/** The pixel effects where a zone lands: [kind, [x, y, z], scale, delay]. @param {any} z @param {number} y */
export function zoneFx(z, y) {
  /** @type {[string, number[], number, number][]} */ const out = [];
  const kind = z.fx ?? 'blast', P = (/** @type {number} */ x, /** @type {number} */ q) => [x, y, q];
  if (z.shape === 'circle') out.push([kind, P(z.at[0], z.at[1]), Math.max(0.3, z.r / 7), 0]);
  else if (z.shape === 'arena') { out.push([kind, P(z.at[0], z.at[1]), 0.5, 0]); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; out.push([kind, P(z.at[0] + Math.cos(a) * 13, z.at[1] + Math.sin(a) * 13), 0.4, 0.05 * k]); } }
  else if (z.shape === 'donut') for (const r of [9, 15, 21]) for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + r; out.push([kind, P(z.at[0] + Math.cos(a) * r, z.at[1] + Math.sin(a) * r), 0.3, 0.04 * k]); }
  else if (z.shape === 'cone') for (const f of [0.45, 0.85]) out.push([kind === 'blast' ? 'hands' : kind, P(z.at[0] + Math.sin(z.yaw) * z.r * f, z.at[1] + Math.cos(z.yaw) * z.r * f), 0.35, f * 0.2]);
  else for (let d = 3; d < z.len; d += 6) out.push(['tendrils', P(z.at[0] + Math.sin(z.yaw) * d, z.at[1] + Math.cos(z.yaw) * d), 0.34, d * 0.012]);
  return out;
}

/**
 * @param {{ foes: () => any[], feet: () => number[] | null, others?: () => number[][], hurt: (share: number, magic: boolean) => void, say: (text: string) => void, now?: () => number, rng?: () => number }} deps
 */
export function createSifritDirector(deps) {
  const now = deps.now ?? tacticsNow, rng = deps.rng ?? Math.random;
  /** @type {{ z: any, show: number, land: number, y: number, shown: boolean, done: boolean }[]} */
  let live = [];
  /** @type {{ at: number, fn: () => void }[]} */
  let later = [];
  let step = 0, nextAt = /** @type {number | null} */ (null);

  const clear = () => { for (const l of live) setLiveBlow(l.z, null); live = []; later = []; step = 0; nextAt = null; };
  const cue = (/** @type {any} */ c, /** @type {number} */ y, /** @type {number} */ t) => {
    const P = (/** @type {number} */ x, /** @type {number} */ q) => [x, y, q];
    if (c.kind === 'ring') for (const dt of [0, 0.9]) later.push({ at: t + dt, fn: () => { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; sifritFxSpawn('hands', P(c.at2[0] + Math.cos(a) * 4.5, c.at2[1] + Math.sin(a) * 4.5), { scale: 0.3 }); } } });
    else if (c.kind === 'half') for (const dt of [0, 0.5, 1]) later.push({ at: t + dt, fn: () => { for (let k = 0; k < 5; k++) { const a = (k / 4) * Math.PI - Math.PI / 2 + (c.yaw ?? 0); sifritFxSpawn('hands', P(c.at2[0] + Math.sin(a) * 4.5, c.at2[1] + Math.cos(a) * 4.5), { scale: 0.3 }); } } });
    else if (c.kind === 'tendril') sifritFxSpawn('portal', P(c.at2[0], c.at2[1]), { scale: 0.75, delay: 0 });
    else if (c.kind === 'void') sifritFxSpawn('portal', P(c.at2[0], c.at2[2] ?? c.at2[1]), { scale: 0.6 });
  };

  return {
    /** @param {boolean} inCourt */
    frame(inCourt) {
      const boss = inCourt ? deps.foes().find((f) => f && !f.dead && f.mobileType === SIFRIT_ID && f.entity?.sifrit && f.ai?.feet) : null;
      const me = deps.feet();
      if (!boss || !me) { if (live.length || nextAt != null) clear(); return; }
      if (!boss.ai.target && !boss.ai.inSight && nextAt == null) return;
      boss.entity.sifritStill = true;   // in her court she holds her ground: the script is the fight
      const t = now(), y = boss.ai.feet[1], hurt = (boss.entity.health ?? 1) / Math.max(1, boss.entity.maxHealth ?? 1) < 0.5;
      if (nextAt == null) nextAt = t + 2;
      if (t >= nextAt) {
        const m = scriptStep(step++)({ boss: [...boss.ai.feet], me: [me[0], me[2]], others: deps.others?.() ?? [], rng, hurt });
        for (const z of m.zones) live.push({ z, show: t + z.show, land: t + z.land, y, shown: false, done: false });
        for (const s of m.says) later.push({ at: t + s.at, fn: () => deps.say(s.text) });
        for (const c of m.cues) cue(c, y, t + c.at);
        nextAt = t + m.dur + SIFRIT_GAP_S * (hurt ? 0.7 : 1);
      }
      for (const l of live) {
        if (!l.shown && t >= l.show) { l.shown = true; if (!l.z.hidden) setLiveBlow(l.z, zoneBlow(l.z, l.y, l.show, l.land)); }
        if (!l.done && t >= l.land) {
          l.done = true;
          if (l.z.dmg > 0 && inZone(l.z, me[0], me[2])) deps.hurt(l.z.dmg, !!l.z.magic);
          if (l.z.dmg > 0) for (const [kind, at, scale, delay] of zoneFx(l.z, l.y)) sifritFxSpawn(/** @type {any} */ (kind), at, { scale, delay });
        }
      }
      live = live.filter((l) => !(l.done && t > l.land + 1));
      later = later.filter((q) => { if (t < q.at) return true; q.fn(); return false; });
    },
    clear,
    zones: () => live.map((l) => l.z),
  };
}
