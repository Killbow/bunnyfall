// @ts-check
// Pose fields `ga`, `gm`, and `gb` carry the act, the net throw, and the beat count; absent until a player gathers.
import { actBeats, GATHER_SAY, GATHER_SOUND, gatherClip, installGatherSounds } from '../professions/gatherSounds.js';
import { PROF_CUES } from '../professions/profSounds.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { MELEE_HIT_SHARE } from '../characters/weaponStates.js';
import { CHOP_ACT, MINE_ACT } from './professionLaw.js';
import { POSE_GATHER_THROW_MAX } from './wire.js';

const f = Object.freeze;

export const GATHER_POSE_ACTS = f(['chop', 'mine', 'hand', 'steady', 'basket', 'trace', 'wind', 'fly', 'wait', 'tug', 'haul']);
export const GATHER_POSE_BEATS = f(['blow', 'clean', 'bruise', 'pluck', 'find', 'miss', 'knife', 'slice', 'tear', 'peel', 'out', 'stop']);
const POSE_BEAT_OF = f({ chop: 'blow', chopClean: 'clean', pick: 'blow', pickGlint: 'clean', bruise: 'bruise', pluck: 'pluck', find: 'find', miss: 'miss', knife: 'knife', slice: 'slice', tear: 'tear', peel: 'peel', netOut: 'out' });

export function gatherActCode(st) {
  if (!st || st.cancelled) return 0;
  const i = GATHER_POSE_ACTS.indexOf(st.kind === 'fish' ? st.phase : st.kind);
  return i < 0 ? 0 : i + 1;
}

export function createGatherPose() {
  let heard = null, prev = {}, n = 0, gb = 0;
  const count = (kind) => { n = (n % 255) + 1; gb = n * 16 + GATHER_POSE_BEATS.indexOf(kind); };
  return {
    frame(act) {
      if (act !== heard) { heard = act; prev = {}; }
      if (!act?.state) return;
      for (const b of actBeats(prev, act.state, 0)) {
        const kind = POSE_BEAT_OF[/** @type {keyof typeof POSE_BEAT_OF} */ (b.name)];
        if (kind !== undefined) count(kind);
      }
    },
    stop() { count('stop'); },
    fields(act) {
      const out = /** @type {{ ga?: number, gb?: number, gm?: number }} */ ({});
      const ga = gatherActCode(act?.state);
      if (ga) {
        out.ga = ga;
        const st = act.state;
        if (st.kind === 'fish' && st.phase !== 'wind' && Number(st.throwM) > 0) out.gm = Math.max(1, Math.min(POSE_GATHER_THROW_MAX, Math.round(st.throwM)));
      }
      if (gb) out.gb = gb;
      return out;
    },
  };
}

export const gatherActOf = (shown) => GATHER_POSE_ACTS[(shown?.ga | 0) - 1] ?? null;
export const gatherBeatOf = (gb) => ((gb | 0) > 0 ? GATHER_POSE_BEATS[(gb | 0) & 15] ?? null : null);
const KNEELS = new Set(['hand', 'steady', 'basket', 'trace']);
export const peerKneeling = (shown) => KNEELS.has(/** @type {string} */ (gatherActOf(shown)));
// Duplicated from the gathering hosts on purpose: the peer layer does not import them.
// chop is AXE_HAND (src/professions/treeHost.js), mine PICK_HAND (mineHost.js), steady SICKLE_HAND (herbHost.js),
// and trace KNIFE_HAND (huntHost.js); the basket, net, and bare hand hold no weapon.
export const GATHER_POSE_TOOLS = f({
  chop: f({ group: 'Weapons', templateIndex: 128, material: 0 }),
  mine: f({ group: 'Weapons', templateIndex: 126, material: 0 }),
  steady: f({ group: 'Weapons', templateIndex: 114, material: 0 }),
  trace: f({ group: 'Weapons', templateIndex: 113, material: 0 }),
});
export const peerGatherTool = (shown) => GATHER_POSE_TOOLS[/** @type {keyof typeof GATHER_POSE_TOOLS} */ (gatherActOf(shown))] ?? null;
export const GATHER_POSE_STRIKES = f({ chop: 'StrikeDownRight', mine: 'StrikeDown' });

/**
 * @param {{ init?: boolean, ga?: number, gb?: number }} seen
 * @param {any} shown
 * @returns {'blow'|'throw'|null}
 */
export function peerGatherSwing(seen, shown) {
  const ga = shown?.ga | 0, gb = shown?.gb | 0;
  if (!seen.init) { seen.init = true; seen.ga = ga; seen.gb = gb; return null; }
  let out = /** @type {'blow'|'throw'|null} */ (null);
  if (gb > 0 && gb !== seen.gb) { const k = gatherBeatOf(gb); if (k === 'blow' || k === 'clean') out = 'blow'; }
  if (!out && ga !== seen.ga && GATHER_POSE_ACTS[ga - 1] === 'fly') out = 'throw';
  seen.ga = ga;
  if (gb > 0) seen.gb = gb;
  return out;
}

// The least time between two of one peer's beats, since a modified client can flip its pose fields every pose.
export const PEER_GATHER_CUE_MS = 75;
export const PEER_ACT_REACH_M = 1;
export const PEER_ACT_HIGH_M = 0.8;
export const PEER_BLOW_DELAY_S = Object.freeze({ chop: CHOP_ACT.swingS * MELEE_HIT_SHARE, mine: MINE_ACT.swingS * MELEE_HIT_SHARE });
const BLOW_SAYS = f({ chop: f({ blow: 'chop', clean: 'chopClean' }), mine: f({ blow: 'pick', clean: 'pickGlint' }) });
const BEAT_SAYS = f({ bruise: 'bruise', pluck: 'pluck', find: 'find', miss: 'miss', knife: 'knife', slice: 'slice', tear: 'tear', peel: 'peel', out: 'netOut' });

export const peerActAt = (feet, yaw, reach = PEER_ACT_REACH_M, high = PEER_ACT_HIGH_M) => [feet[0] + Math.sin(yaw) * reach, feet[1] + high, feet[2] + Math.cos(yaw) * reach];
const NET_OUT = new Set(['wait', 'tug', 'haul']);
const peerNetAt = (shown, feet, yaw) => (feet && (shown?.gm | 0) > 0 ? [feet[0] + Math.sin(yaw) * shown.gm, feet[1], feet[2] + Math.cos(yaw) * shown.gm] : null);

export class PeerGatherSounds {
  /** @param {{ audio?: any, profile?: any, on?: () => boolean, rand?: () => number, install?: boolean, now?: () => number }} [opts] */
  constructor({ audio = null, profile = null, on = enhancedSoundsOn, rand = Math.random, install = true, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) } = {}) {
    this.audio = audio;
    this.profile = profile;
    this.on = on;
    this.rand = rand;
    this.install = install;
    this.now = now;
    this.peers = new Map();
    this.last = new Map();
  }

  update(id, shown, feet, heard = true) {
    const ga = shown?.ga | 0, gb = shown?.gb | 0;
    const yaw = Number.isFinite(shown?.yaw) ? shown.yaw : 0;
    let s = this.peers.get(id);
    if (!s) { this.peers.set(id, { ga, gb, net: null, cueAt: -Infinity, plipAt: Infinity, thrashAt: Infinity, held: [] }); return; }
    const fresh = gb > 0 && gb !== s.gb;
    if (!ga && !s.ga && !fresh && !s.held.length) return;
    const t = this.now();
    const doing = GATHER_POSE_ACTS[ga - 1] ?? null, before = GATHER_POSE_ACTS[s.ga - 1] ?? null;
    const ok = heard && !!feet && !!this.audio?.play3d;
    if (ok && this.install && this.on()) installGatherSounds(this.audio);
    const place = feet ? peerActAt(feet, yaw) : null;
    // A `stop` beat drops the held blow counted just before it, so a taken-back blow never lands.
    if (fresh && gatherBeatOf(gb) === 'stop' && s.held.length) { const was = (((gb >> 4) + 253) % 255) + 1; s.held = s.held.filter((h) => h.n !== was); }
    if (s.held.length) {
      if (!ok) s.held.length = 0;
      else {
        const due = s.held.filter((h) => h.due <= t);
        if (due.length) { s.held = s.held.filter((h) => h.due > t); for (const h of due) this._say(h.name, h.at, h.pitch, h.gain); }
      }
    }
    const cueOk = t - s.cueAt >= PEER_GATHER_CUE_MS;
    let cued = false;
    if (ok && cueOk) {
      if (doing !== before) {
        if (doing === 'hand' || doing === 'steady' || doing === 'basket') { this._say('kneel', place); cued = true; }
        if (doing === 'fly') { this._say('throw', place); cued = true; }
        if (doing === 'wait') {
          s.net = peerNetAt(shown, feet, yaw) ?? place;
          this._say('netLand', s.net); cued = true;
        }
        if (doing === 'tug') { this._say('tug', s.net ?? place); cued = true; }
        if (doing === 'haul') { this._say('hauling', s.net ?? place); cued = true; }
      }
      if (fresh) {
        const kind = gatherBeatOf(gb);
        const tool = doing === 'chop' || doing === 'mine' ? doing : before === 'chop' || before === 'mine' ? before : null;
        const blow = (kind === 'blow' || kind === 'clean') && tool ? BLOW_SAYS[tool][kind] : null;
        if (blow && tool && place) {
          this._say('swing', place, tool === 'mine' ? GATHER_SOUND.PICK_SWING_PITCH : 1);
          s.held.push({ due: t + PEER_BLOW_DELAY_S[tool] * 1000, name: blow, at: place, pitch: 1, gain: 1, n: gb >> 4 });
          cued = true;
        } else if (kind && BEAT_SAYS[/** @type {keyof typeof BEAT_SAYS} */ (kind)]) {
          this._say(BEAT_SAYS[/** @type {keyof typeof BEAT_SAYS} */ (kind)], kind === 'out' ? peerActAt(feet, yaw, 0, PEER_ACT_HIGH_M) : place);
          cued = true;
        }
      }
    }
    if (cued) s.cueAt = t;
    if (!NET_OUT.has(/** @type {string} */ (doing))) s.net = null;
    else if (!s.net) s.net = peerNetAt(shown, feet, yaw);
    if (doing === 'wait') {
      if (before !== 'wait' || !Number.isFinite(s.plipAt)) s.plipAt = t + this._span(GATHER_SOUND.PLIP_MIN_S, GATHER_SOUND.PLIP_MAX_S);
      else if (t >= s.plipAt) { if (ok) this._say('plip', s.net ?? place); s.plipAt = t + this._span(GATHER_SOUND.PLIP_MIN_S, GATHER_SOUND.PLIP_MAX_S); }
    } else s.plipAt = Infinity;
    if (doing === 'haul') {
      if (before !== 'haul' || !Number.isFinite(s.thrashAt)) s.thrashAt = t + this._span(GATHER_SOUND.THRASH_MIN_S, GATHER_SOUND.THRASH_MAX_S);
      else if (t >= s.thrashAt) { if (ok) this._say('thrash', s.net ?? place); s.thrashAt = t + this._span(GATHER_SOUND.THRASH_MIN_S, GATHER_SOUND.THRASH_MAX_S); }
    } else s.thrashAt = Infinity;
    s.ga = ga;
    if (gb > 0) s.gb = gb;
  }

  forget(id) { this.peers.delete(id); }
  rebase(offset) {
    if (!offset) return;
    for (const s of this.peers.values()) for (const p of [s.net, ...s.held.map((h) => h.at)]) if (p) { p[0] += offset[0]; p[1] += offset[1]; p[2] += offset[2]; }
  }

  _span(lo, hi) { return (lo + this.rand() * (hi - lo)) * 1000; }

  _say(name, at, pitch = 1, gain = 1) {
    const say = GATHER_SAY[/** @type {keyof typeof GATHER_SAY} */ (name)];
    if (!say || !at) return;
    try {
      if (this.on()) {
        const key = gatherClip(say.sfx, this.last.get(say.sfx) ?? null, this.rand);
        if (!key) return;
        this.last.set(say.sfx, key);
        const jitter = say.jitter ?? GATHER_SOUND.PITCH_JITTER;
        const p = (say.pitch ?? 1) * pitch * (1 + jitter * (2 * this.rand() - 1));
        this.audio.play3d(key, at, Math.min(1, say.volume * gain), { ...(this.profile ?? {}), pitch: p });
        return;
      }
      const cue = say.classic ? PROF_CUES[/** @type {keyof typeof PROF_CUES} */ (say.classic)] : null;
      if (!cue?.clips.length) return;
      const clip = cue.clips[Math.min(cue.clips.length - 1, Math.floor(this.rand() * cue.clips.length))];
      this.audio.play3d(clip, at, cue.volume, { ...(this.profile ?? {}) });
    } catch { }
  }
}
