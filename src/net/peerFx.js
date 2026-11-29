// @ts-check
// The pose carries blow and hurt counters `hk` and `hu`, omitted at 0; a count first seen on a peer plays nothing.

export const HIT_CLIP_FIRST = 108;
export const HIT_CLIP_LAST = 112;
const U16 = 65535;
const DEDUPE_M = 1.2, DEDUPE_S = 0.6;
const FX_DELAY_S = 0.18;
export const FX_MIN_GAP_S = 0.25;

// Every peer sound plays through `peerHeard`, so a place can turn all of them down with one scope.
/** @type {((run: () => any) => any) | null} */
let _peerScope = null;
export function setPeerSoundScope(fn) { _peerScope = typeof fn === 'function' ? fn : null; }
export function peerSoundScope() { return _peerScope; }
export function peerHeard(run) {
  if (!_peerScope) return run();
  try { return _peerScope(run); } catch { return undefined; }
}

const mine = { hk: 0, hp: null, hb: 0, hq: 0, hu: 0, uq: 0 };

export function noteMyBlow(pos, bloodIndex, hit, toWire) {
  if (!pos || typeof toWire !== 'function') return;
  const w = toWire(pos);
  if (!Array.isArray(w) || !w.every(Number.isFinite)) return;
  mine.hk = (mine.hk + 1) % (U16 + 1) || 1;
  mine.hp = [w[0], w[1], w[2]];
  mine.hb = Math.max(0, Math.min(63, bloodIndex | 0));
  const share = hit && hit.maxHealth > 0 ? hit.damage / hit.maxHealth : 0.25;
  mine.hq = Math.max(0, Math.min(100, Math.round(share * 100)));
}
export function noteMyHurt(share = null) {
  mine.hu = (mine.hu + 1) % (U16 + 1) || 1;
  mine.uq = Number.isFinite(share) ? Math.max(0, Math.min(100, Math.round(share * 100))) : 20;
}
export const isHurtClip = (clip, volume, playerHitVolume = 1) => clip >= HIT_CLIP_FIRST && clip <= HIT_CLIP_LAST && volume === playerHitVolume;

export function poseFx() {
  const out = {};
  if (mine.hk && mine.hp) { out.hk = mine.hk; out.hp = mine.hp.slice(); out.hb = mine.hb; out.hq = mine.hq; }
  if (mine.hu) { out.hu = mine.hu; out.uq = mine.uq; }
  return out;
}
export function _resetPeerFxForTests() { mine.hk = 0; mine.hp = null; mine.hb = 0; mine.hq = 0; mine.hu = 0; mine.uq = 0; }

/** @param {{play?: {blow?: (fx: any) => void, hurt?: (fx: any) => void, flinch?: (id: string) => void}, toScene?: (p: {x: number, y: number, z: number}) => any, now?: () => number}} [opts] */
export function createPeerFxPlayer({ play, toScene, now = () => performance.now() / 1000 } = {}) {
  const seen = new Map();
  const queue = [];
  const recent = [];
  let tick = 0;
  return {
    update(id, pose, feet, height = 0) {
      if (!pose || !id) return;
      const hk = pose.hk | 0, hu = pose.hu | 0;
      const s = seen.get(id);
      // A peer unseen for over a frame counts as first seen again, so a returning peer's old blow is not replayed.
      if (!s || s.tick < tick - 1) { seen.set(id, { hk, hu, tick }); return; }
      s.tick = tick;
      const t = now();
      if (hk && hk !== s.hk) {
        s.hk = hk;
        const hp = Array.isArray(pose.hp) && pose.hp.length === 3 && pose.hp.every(Number.isFinite) ? pose.hp : null;
        const at = hp ? toScene?.({ x: hp[0], y: hp[1], z: hp[2] }) : null;
        // Plays are spaced by FX_MIN_GAP_S, since a modified client can send a new count on every pose.
        if (at && !(t - (s.bt ?? -Infinity) < FX_MIN_GAP_S)) {
          s.bt = t;
          queue.push({ due: t + FX_DELAY_S, at, bloodIndex: pose.hb | 0, share: Math.max(0, Math.min(100, pose.hq | 0)) / 100 });
        }
      }
      if (hu && hu !== s.hu && !(t - (s.ut ?? -Infinity) < FX_MIN_GAP_S)) {
        s.hu = hu;
        s.ut = t;
        play?.flinch?.(id);
        if (feet) queue.push({ due: t + FX_DELAY_S, at: [feet[0], feet[1] + (height > 0 ? height / 2 : 0.9), feet[2]], bloodIndex: 0, share: Math.max(0, Math.min(100, (pose.uq ?? 20) | 0)) / 100, hurt: true });
      }
    },
    forget(id) { seen.delete(id); },
    splashed(pos) {
      if (!pos) return;
      recent.push({ t: now(), pos: [pos[0], pos[1], pos[2]] });
      if (recent.length > 32) recent.shift();
    },
    frame() {
      tick++;
      if (seen.size > 64) for (const [id, s] of seen) if (s.tick < tick - 1) seen.delete(id);
      if (!queue.length) return;
      const t = now();
      while (recent.length && t - recent[0].t > DEDUPE_S + FX_DELAY_S) recent.shift();
      for (let i = queue.length - 1; i >= 0; i--) {
        const q = queue[i];
        if (q.due > t) continue;
        queue.splice(i, 1);
        const dup = recent.some((r) => t - r.t <= DEDUPE_S + FX_DELAY_S && Math.hypot(r.pos[0] - q.at[0], r.pos[1] - q.at[1], r.pos[2] - q.at[2]) <= DEDUPE_M);
        if (!dup) peerHeard(() => (q.hurt ? play?.hurt : play?.blow)?.({ at: q.at, bloodIndex: q.bloodIndex, share: q.share }));
      }
    },
  };
}
