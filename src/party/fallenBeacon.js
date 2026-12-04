// @ts-check
// FALLEN BEACON: a fallen party member who can still be raised stands under a golden column of light with a skull
// over the body, so the party can find them. The marks are the same bodies the Resurrect pick aims at
// (remotePlayers.corpseMarks), less any mate whose pose says no spell can raise them (`fg`).
import { FallenBeaconPass } from '../render/fallenBeaconPass.js';

export const FALLEN_FADE_IN_S = 0.6;

/**
 * The bodies to mark: party mates' corpses on this screen that a spell could still raise.
 * @param {ReadonlyArray<{ id?: any, acct?: string|null, feet: number[] }>} corpses
 * @param {ReadonlyArray<{ acct: string, p?: { fg?: number } | null }>} mates
 * @param {(id: any) => string|null} [accountOfPeer]
 * @returns {{ key: string, feet: number[] }[]}
 */
export function fallenBeaconMarks(corpses, mates, accountOfPeer = () => null) {
  const out = [];
  const seen = new Set();
  for (const c of corpses ?? []) {
    if (!Array.isArray(c?.feet) || c.feet.length !== 3 || !c.feet.every(Number.isFinite)) continue;
    const acct = c.acct ?? (c.id != null ? accountOfPeer(c.id) : null);
    if (!acct || seen.has(acct)) continue;
    const mate = mates?.find((m) => m.acct === acct);
    if (!mate || mate.p?.fg === 1) continue;
    seen.add(acct);
    out.push({ key: acct, feet: c.feet });
  }
  return out;
}

/** @param {{ marks: () => ReadonlyArray<{ key: string, feet: number[] }>, now?: () => number }} deps */
export function createFallenBeacon({ marks, now = () => performance.now() / 1000 }) {
  /** @type {FallenBeaconPass|null|undefined} */
  let pass;
  /** @type {Map<string, number>} */
  const born = new Map();
  return {
    /** @param {any} renderer */
    draw(renderer) {
      const list = marks() ?? [];
      if (!list.length) { born.clear(); return 0; }
      const t = now();
      const live = new Set();
      const out = [];
      for (const m of list) {
        live.add(m.key);
        if (!born.has(m.key)) born.set(m.key, t);
        const fade = Math.min(1, (t - /** @type {number} */ (born.get(m.key))) / FALLEN_FADE_IN_S);
        out.push({ feet: m.feet, fade, seed: hashKey(m.key) });
      }
      for (const k of [...born.keys()]) if (!live.has(k)) born.delete(k);
      if (pass === undefined) {
        try { pass = renderer?.gl ? new FallenBeaconPass(renderer.gl) : null; } catch (e) { console.warn('[fallen-beacon] the pass would not build', /** @type {any} */ (e)?.message ?? e); pass = null; }
      }
      if (!pass) return 0;
      try { return pass.draw(renderer, out, t); } catch (e) { console.warn('[fallen-beacon] draw', /** @type {any} */ (e)?.message ?? e); return 0; }
    },
    dispose() { try { pass?.dispose(); } catch { /* a lost context */ } pass = undefined; born.clear(); },
  };
}

/** @param {string} s */
function hashKey(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
}
