// @ts-check
// A hidden boss's frames on the wire, both ways. Pure; net/wire.js's parseClient admits them and the relay sends only
// what validBossOut keeps. Card: tools/codex/cards/bestiary-boss-receipts.md.
import { BOSS_RECEIPT_MAX } from './bossReceipt.js';

//   client -> relay  bw { s, w: 0 look | 1 wake | 2 stood, c?: the arena's centre in the room's pose frame (a
//                    dungeon's), i?: the boss's foe number (w 2) }
//                    bk { s }                                   the owner's kill
//   relay -> client  bw { s, ok: true, owner, ag }               woken (to the room), or a look's answer while awake
//                    bw { s, why: 'awake', owner, ag }           a wake refused: already awake
//                    bw { s, why: 'off'|'far'|'asleep' }          refused, or asleep
//                    bk { s, rc }                                a credited character's receipt

export const BOSS_RELAY_MIN = 293;
export const BOSS_HZ_MAX = 4;
export const BOSS_RELAY_BURST = 8;
export const BOSS_WHY = Object.freeze(['awake', 'off', 'far', 'asleep']);
const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;
const PEER_RE = /^[A-Za-z0-9_-]{4,40}$/;
const RC_RE = /^z1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const COORD_MAX = 1e6;
const fin = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= COORD_MAX;

/** Whether a relay version speaks the boss frames. @param {unknown} v */
export const relaySupportsBosses = (v) => { const m = /^world(\d+)$/.exec(typeof v === 'string' ? v : ''); return !!m && Number(m[1]) >= BOSS_RELAY_MIN; };

/** A client's boss frame, normalized, or null. @param {any} m */
export function validBossIn(m) {
  if (!m || typeof m !== 'object' || typeof m.s !== 'string' || !SLUG_RE.test(m.s)) return null;
  if (m.t === 'bk') return { t: 'bk', s: m.s };
  if (m.t !== 'bw' || ![0, 1, 2].includes(m.w)) return null;
  const out = { t: 'bw', s: m.s, w: m.w };
  if (m.c !== undefined) {
    if (!Array.isArray(m.c) || m.c.length !== 3 || !m.c.every(fin)) return null;
    out.c = [m.c[0], m.c[1], m.c[2]];
  }
  if (m.w === 2) {
    if (!Number.isInteger(m.i) || m.i < 0 || m.i > 0x7fffffff) return null;
    out.i = m.i;
  }
  return out;
}

/** A relay's boss frame, normalized, or null. @param {any} m */
export function validBossOut(m) {
  if (!m || typeof m !== 'object' || typeof m.s !== 'string' || !SLUG_RE.test(m.s)) return null;
  if (m.t === 'bk') return typeof m.rc === 'string' && m.rc.length <= BOSS_RECEIPT_MAX && RC_RE.test(m.rc) ? { t: 'bk', s: m.s, rc: m.rc } : null;
  if (m.t !== 'bw') return null;
  const owned = typeof m.owner === 'string' && PEER_RE.test(m.owner) && Number.isSafeInteger(m.ag) && m.ag >= 0;
  if (m.ok === true) return owned ? { t: 'bw', s: m.s, ok: true, owner: m.owner, ag: m.ag } : null;
  if (!BOSS_WHY.includes(m.why)) return null;
  if (m.why === 'awake') return owned ? { t: 'bw', s: m.s, why: 'awake', owner: m.owner, ag: m.ag } : null;
  return { t: 'bw', s: m.s, why: m.why };
}
