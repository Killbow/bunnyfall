// @ts-check
// Written combat barks: talking foes (human classes, orcs, vampires, liches, daedra) say a line over their heads when
// they spot you, take a blow, run low, get talked down, see you nearly beaten, or fall. Lines are in foeBarkLines.js.
//
// The two hooks live in combat/hostCombat.js, the one home every pool already goes through: tryLanguagePacification
// (the first-encounter edge) calls `spotted`, enemyPainVoice (every landed blow) calls `hurt`. The motor's
// first-encounter edge is skipped while a foe's armed targeting holds another candidate, so `step` also walks the
// scene's foe pool and meets any hostile foe that has sensed you. The rest - low health, mid-fight taunts, last words -
// is read each frame in `step` too, so it needs no hook at the many death sites.
// The lines go on the overhead speech layer (ui/navalHud.js drawCrewLines) through foeBarkHud.js.
import { FOE_BARKS, barkVoiceOf } from './foeBarkLines.js';

export const BARK_S = 3.2;
export const BARK_GAP_S = 1.4;
export const FOE_REST_S = 7;
export const TAUNT_MIN_S = 12;
export const TAUNT_MAX_S = 24;
export const TAUNT_REACH_M = 16;
export const SPOT_CHANCE = 0.75;
export const HURT_CHANCE = 0.3;
export const LOW_CHANCE = 0.85;
export const DEATH_CHANCE = 0.6;
export const FOE_LOW = 0.3;
export const PLAYER_LOW = 0.3;
export const FORGET_S = 90;
export const SPOT_WAIT_S = 4;
export const SPOT_REACH_M = 24;
export const MAX_FOES = 32;

/** @typedef {import('./foeBarkLines.js').BarkEvent} BarkEvent */
/** @typedef {{ ai: any, entity: any, mobileType: number, companion?: any, dead?: boolean }} BarkFoe */
/** @typedef {{ foe: BarkFoe, voice: import('./foeBarkLines.js').BarkVoice, rest: number, taunt: number, seen: number, low: boolean, gone: boolean, text: string | null, until: number, spotBy: number }} BarkRow */

/** @param {BarkFoe | null | undefined} f */
function talks(f) {
  const e = f?.entity;
  if (!f?.ai?.feet || !e || f.companion != null) return false;
  // Revenants and Legend staff bosses have their own written lines.
  if (e.revenant || e.staffBoss) return false;
  return barkVoiceOf(f.mobileType ?? e.mobileType) != null;
}

/** @param {{ rolls?: () => number }} [o] */
export function createFoeBarks({ rolls = Math.random } = {}) {
  /** @type {Map<any, BarkRow>} */
  const rows = new Map();
  /** @type {Map<string, number>} */
  const lastPick = new Map();
  let now = 0;
  let quietUntil = 0;
  let scene = null;

  /** @param {BarkFoe} f */
  function rowOf(f) {
    let r = rows.get(f.ai);
    if (r) { r.foe = f; return r; }
    if (rows.size >= MAX_FOES) {
      let old = null;
      for (const x of rows.values()) if (!old || x.seen < old.seen) old = x;
      if (old) rows.delete(old.foe.ai);
    }
    r = { foe: f, voice: /** @type {any} */ (barkVoiceOf(f.mobileType ?? f.entity.mobileType)), rest: 0, taunt: now + TAUNT_MIN_S + rolls() * (TAUNT_MAX_S - TAUNT_MIN_S), seen: now, low: false, gone: false, text: null, until: 0, spotBy: 0 };
    rows.set(f.ai, r);
    return r;
  }

  /** @param {BarkRow} r @param {BarkEvent} ev */
  function pickLine(r, ev) {
    const pool = FOE_BARKS[r.voice][ev];
    if (!pool?.length) return null;
    const k = `${r.voice}:${ev}`;
    let i = Math.floor(rolls() * pool.length) % pool.length;
    if (pool.length > 1 && i === lastPick.get(k)) i = (i + 1) % pool.length;
    lastPick.set(k, i);
    return pool[i];
  }

  /** @param {BarkRow} r @param {BarkEvent} ev @param {{ force?: boolean }} [o] */
  function say(r, ev, { force = false } = {}) {
    if (!force && (now < quietUntil || now < r.rest)) return false;
    const text = pickLine(r, ev);
    if (!text) return false;
    r.text = text;
    r.until = now + BARK_S;
    r.rest = now + FOE_REST_S;
    quietUntil = now + BARK_GAP_S;
    return true;
  }

  /** @type {WeakSet<object>} */
  let met = new WeakSet();

  /** @param {BarkFoe} f */
  function meet(f) {
    met.add(f.ai);
    const r = rowOf(f);
    r.seen = now;
    if (!f.ai.isHostile || rolls() >= SPOT_CHANCE) return false;
    if (say(r, 'spot')) return true;
    // Another foe has the floor: this one answers after it, while the meeting is still fresh.
    r.spotBy = now + SPOT_WAIT_S;
    return false;
  }

  const health = (/** @type {any} */ e) => (e?.maxHealth > 0 ? Math.max(0, e.health ?? 0) / e.maxHealth : 1);

  return {
    /** First sight of the player. @param {BarkFoe} f @param {boolean} pacified */
    spotted(f, pacified) {
      if (!talks(f)) return false;
      if (pacified) { met.add(f.ai); const r = rowOf(f); r.seen = now; r.spotBy = 0; return say(r, 'pacified', { force: true }); }
      return met.has(f.ai) ? false : meet(f);
    },
    /** A landed blow. @param {BarkFoe} f @param {number} damage */
    hurt(f, damage) {
      if (!(damage > 0) || !talks(f) || !f.ai.isHostile) return false;
      const r = rowOf(f);
      r.seen = now;
      if (health(f.entity) <= 0 || rolls() >= HURT_CHANCE) return false;
      return say(r, 'hurt');
    },
    /**
     * @param {number} dt
     * @param {{ eye?: number[] | null, playerShare?: number, scene?: any, pool?: Iterable<any> | null }} [o]
     */
    step(dt, { eye = null, playerShare = 1, scene: at = null, pool = null } = {}) {
      if (at !== scene) { rows.clear(); met = new WeakSet(); scene = at; }
      now += dt > 0 ? dt : 0;
      if (pool && eye) {
        for (const f of pool) {
          const ai = f?.ai;
          if (!ai?.feet || met.has(ai) || f.dead || !ai.isHostile || !ai.detected) continue;
          if (Math.hypot(ai.feet[0] - eye[0], ai.feet[2] - eye[2]) > SPOT_REACH_M || !talks(f)) continue;
          meet(f);
        }
      }
      for (const [key, r] of rows) {
        const { ai, entity } = r.foe;
        const share = health(entity);
        if (share <= 0 || r.foe.dead || entity?.dead) {
          if (!r.gone) { r.gone = true; if (rolls() < DEATH_CHANCE) say(r, 'death', { force: true }); }
          if (now >= r.until) rows.delete(key);
          continue;
        }
        const near = eye && ai.feet ? Math.hypot(ai.feet[0] - eye[0], ai.feet[2] - eye[2]) <= TAUNT_REACH_M : false;
        const fighting = ai.isHostile && ai.detected && near;
        if (fighting) r.seen = now;
        else if (now - r.seen > FORGET_S && now >= r.until) { rows.delete(key); continue; }
        if (!fighting) continue;
        if (r.spotBy > now) { if (say(r, 'spot')) { r.spotBy = 0; continue; } } else r.spotBy = 0;
        if (!r.low && share <= FOE_LOW) { r.low = true; if (rolls() < LOW_CHANCE && say(r, 'low', { force: true })) continue; }
        if (now >= r.taunt) {
          r.taunt = now + TAUNT_MIN_S + rolls() * (TAUNT_MAX_S - TAUNT_MIN_S);
          say(r, playerShare <= PLAYER_LOW ? 'winning' : 'taunt');
        }
      }
    },
    /** @returns {{ foe: BarkFoe, text: string }[]} */
    lines() {
      const out = [];
      for (const r of rows.values()) if (r.text && now < r.until) out.push({ foe: r.foe, text: r.text });
      return out;
    },
    clear() { rows.clear(); met = new WeakSet(); },
    get size() { return rows.size; },
  };
}

export const foeBarks = createFoeBarks();
