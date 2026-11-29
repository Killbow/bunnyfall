// @ts-check
import { CLIMB_SOUND, climbClip, installClimbSounds } from '../player/climbSounds.js';
import { POSE, peerLipY, floorGapAt } from '../player/climbPose.js';
import { CLIMB_MOVE_KINDS } from './wire.js';
import { PARKOUR_UP_GAP } from '../player/parkour.js';
import { FEEL } from '../player/climbFeel.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { peerHeard } from './peerFx.js';

export const PEER_CLIMB = Object.freeze({ HANG: 1, FACE: 2, MOVE: 3 });

export const peerClimbing = (shown) => (shown?.cl | 0) > 0;
export function peerBodyYaw(shown) {
  return peerClimbing(shown) && Number.isFinite(shown.cw) ? shown.cw : shown?.yaw;
}
export const peerMoving = (shown) => !!shown?.mv && !peerClimbing(shown) && !shown?.st;

/**
 * @param {number} was
 * @param {number} now
 * @returns {Array<[string, number]>}
 */
export function peerClimbCues(was, now) {
  const C = CLIMB_SOUND, { HANG, FACE, MOVE } = PEER_CLIMB;
  if (was === now) return [];
  if (!was) return now === HANG ? [['catch', C.CATCH_BASE + 0.1]] : [['grab', C.GRAB * (now === FACE ? 0.75 : 0.7)]];
  if (!now) return was === MOVE ? [] : [['step', C.LET_GO]];
  if (now === MOVE) return [['pull', C.PULL * (was === HANG ? 1 : 0.7)]];
  if (was === MOVE) return [['grab', C.GRAB * (now === HANG ? 1 : 0.8)]];
  return [['grab', C.GRAB * 0.75]];
}

export const PEER_CUE_MS = 150;
export const PEER_RHYTHM_MS = 100;

export class PeerClimbSounds {
  /** @param {{ audio?: any, profile?: any, on?: () => boolean, rand?: () => number, install?: boolean, now?: () => number }} [opts] */
  constructor({ audio = null, profile = null, on = enhancedSoundsOn, rand = Math.random, install = true, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) } = {}) {
    this.audio = audio;
    this.now = now;
    this.profile = profile;
    this.on = on;
    this.rand = rand;
    this.install = install;
    this.peers = new Map();
    this.last = new Map();
  }

  update(id, shown, at, heard = true) {
    const cl = shown?.cl | 0;
    const s = this.peers.get(id);
    if (!s) { this.peers.set(id, { cl, at: at ? [at[0], at[1], at[2]] : null, climb: 0, shimmy: 0 }); return; }
    const on = this.on() && !!this.audio?.play3d;
    if (on && this.install) installClimbSounds(this.audio);
    // Cues are floored by PEER_CUE_MS and PEER_RHYTHM_MS, so a hostile pose stream cannot force a cue per frame.
    const t = this.now();
    const cueOk = t - (s.cueAt ?? -Infinity) >= PEER_CUE_MS;
    if (on && heard && at && cueOk) {
      const cues = peerClimbCues(s.cl, cl);
      for (const [sound, vol] of cues) this._play(sound, vol, 1, at);
      if (cues.length) s.cueAt = t;
    }
    const rhythmOk = () => { if (t - (s.rhythmAt ?? -Infinity) < PEER_RHYTHM_MS) return false; s.rhythmAt = t; return true; };
    if (cl !== s.cl) { s.climb = 0; s.shimmy = 0; }
    if (at && s.at && cl === s.cl && (cl === PEER_CLIMB.FACE || cl === PEER_CLIMB.HANG)) {
      const dx = at[0] - s.at[0], dy = at[1] - s.at[1], dz = at[2] - s.at[2];
      const d = cl === PEER_CLIMB.FACE ? Math.hypot(dx, dy, dz) : Math.hypot(dx, dz);
      // A step of a meter or more in one frame is a snap (recenter, placement), not a climb.
      if (d > 1e-5 && d < 1) {
        if (cl === PEER_CLIMB.FACE) {
          const was = s.climb;
          s.climb += d / FEEL.REACH;
          if (on && heard && Math.floor(s.climb) > Math.floor(was) && rhythmOk()) this._play('step', CLIMB_SOUND.STEP, 1, at);
          if (on && heard && Math.floor(s.climb - 0.5) > Math.floor(was - 0.5) && rhythmOk()) this._play('step', CLIMB_SOUND.FOOT, CLIMB_SOUND.FOOT_PITCH, at);
        } else {
          const was = s.shimmy;
          s.shimmy += d / FEEL.SHIMMY_SPAN;
          if (on && heard && Math.floor(s.shimmy) > Math.floor(was) && rhythmOk()) this._play('step', CLIMB_SOUND.SHIMMY, CLIMB_SOUND.SHIMMY_PITCH, at);
        }
      }
    }
    s.cl = cl;
    s.at = at ? [at[0], at[1], at[2]] : null;
  }

  forget(id) { this.peers.delete(id); }
  rebase() { for (const s of this.peers.values()) s.at = null; }

  _play(sound, vol, pitch, at) {
    const c = climbClip(sound, this.last.get(sound), this.rand, pitch);
    if (!c) return;
    this.last.set(sound, c.key);
    peerHeard(() => this.audio.play3d(c.key, at, Math.min(1, vol), { ...(this.profile ?? {}), pitch: c.pitch }));
  }
}

export const PEER_MOVE_DUR = 0.9;
const PEER_SPLIT = Object.freeze({ mantle: 0.6, vault: 0.4 });

export class PeerClimbTrack {
  constructor() { this.move = null; this.moveKey = null; this.moveStart = 0; }

  input(shown, feet, yaw, now, collider = null) {
    const cl = (shown?.cl | 0);
    if (!cl || !feet) { this.move = null; this.moveKey = null; return null; }
    const cw = Number.isFinite(shown.cw) ? shown.cw : yaw;
    const fwd = [Math.sin(cw), 0, Math.cos(cw)], normal = [-fwd[0], 0, -fwd[2]];
    const base = { feet: [feet[0], feet[1], feet[2]], yaw, grip: 1, floorGap: floorGapAt(collider, feet), flight: null };
    if (cl !== 3) {
      this.move = null; this.moveKey = null;
      return cl === 1 ? { ...base, mode: 'hang', normal, lipY: peerLipY(feet[1]), move: null } : { ...base, mode: 'climb', normal, lipY: null, move: null };
    }
    const kind = CLIMB_MOVE_KINDS[(shown.ck | 0) - 1] ?? null;
    if (!kind) return { ...base, mode: null, normal: null, lipY: null, move: null };
    const key = `${kind}:${shown.cy ?? ''}:${shown.cd ?? ''}`;
    if (key !== this.moveKey || !this.move) {
      this.moveKey = key;
      this.moveStart = now;
      this.move = peerMove(kind, base.feet, fwd, Number.isFinite(shown.cy) ? shown.cy / 100 : null, shown.cd ? shown.cd / 100 : PEER_MOVE_DUR);
    }
    this.move.t = Math.min(1, Math.max(0, (now - this.moveStart) / 1000 / this.move.dur));
    return { ...base, mode: null, normal: null, lipY: null, move: this.move };
  }
}

export function peerMove(kind, from, fwd, rise, dur) {
  const lip = from[1] + (Number.isFinite(rise) ? rise : 1.8);
  const back = POSE.FACE_BACK;
  const m = { kind, from: [...from], up: null, to: null, split: 1, arc: 0, dur: Math.max(0.05, dur), exit: null, t: 0, hang: null, wall: null };
  if (kind === 'mantle' || kind === 'vault') {
    m.up = [from[0], lip + PARKOUR_UP_GAP, from[2]];
    m.to = [from[0] + fwd[0] * (back + 0.4), lip, from[2] + fwd[2] * (back + 0.4)];
    m.split = PEER_SPLIT[kind];
  } else if (kind === 'wallrun' && !Number.isFinite(rise)) {
    m.wall = { normal: [-fwd[0], 0, -fwd[2]] };
  } else {
    m.hang = { normal: [-fwd[0], 0, -fwd[2]], lipY: lip };
    if (kind === 'lower') m.to = [from[0], lip - 1.8, from[2]];
  }
  return m;
}
